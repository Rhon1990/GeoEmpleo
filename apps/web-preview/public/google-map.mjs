import {isPoint,hasMapLocation} from './geography.mjs';
import {createOriginSelection} from './map-state.mjs';
import {SPAIN_OVERVIEW_CAMERA,isSpainOverviewCamera,boundsCameraTarget,createCameraTransition,radiusBounds} from './map-camera.mjs?v=20261201-recovery-ux';

let sdkPromise;

export function viewportPoints(calls,origin) {
  const points = [];
  const seen = new Set();
  for (const point of [origin,...calls.filter(hasMapLocation).map(call => call.location?.point)]) {
    if (!isPoint(point)) continue;
    const key = `${point[0]},${point[1]}`;
    if (seen.has(key)) continue;
    seen.add(key); points.push(point);
  }
  return points;
}

export function cameraPlan(calls,origin) {
  const points = viewportPoints(calls,origin);
  if (points.length === 0) return {mode:'none',points};
  if (points.length === 1) return {mode:'focus',points};
  return {mode:'bounds',points};
}

// Screen-space groups retain a real member point; the label identifies an area, not a job address.
export function markerGroups(calls,zoom=20) {
  const groups=[];
  const buckets=new Map();
  const groupOrder=new Map();
  const threshold=80;
  const scale=256*2**zoom;
  const pixel=point=>{
    const latitude=Math.max(-85.05,Math.min(85.05,point[1]))*Math.PI/180;
    return [(point[0]+180)/360*scale,(1-Math.log(Math.tan(latitude)+1/Math.cos(latitude))/Math.PI)/2*scale];
  };
  const bucketFor=position=>[Math.floor(position[0]/threshold),Math.floor(position[1]/threshold)];
  const bucketKey=(x,y)=>`${x},${y}`;
  for(const call of calls) {
    if(!hasMapLocation(call)) continue;
    const point=call.location.point;
    const position=pixel(point);
    const [bucketX,bucketY]=bucketFor(position);
    let group;
    for(let x=bucketX-1;x<=bucketX+1;x++)for(let y=bucketY-1;y<=bucketY+1;y++)for(const candidate of buckets.get(bucketKey(x,y))??[]) {
      if(Math.hypot(candidate.pixel[0]-position[0],candidate.pixel[1]-position[1])>=threshold)continue;
      if(!group||groupOrder.get(candidate)<groupOrder.get(group))group=candidate;
    }
    if(!group){
      group={key:point.join(','),point:[...point],pixel:position,calls:[]};
      groups.push(group);groupOrder.set(group,groups.length-1);
      const key=bucketKey(bucketX,bucketY);
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(group);
    }
    group.calls.push(call);
  }
  return groups;
}

export const expandedZoom=(current,fitted)=>fitted>current?fitted:current+1;

export function popupPanDelta(mapRect,popupRect) {
  const mapCenter={x:mapRect.left+mapRect.width/2,y:mapRect.top+mapRect.height/2};
  const popupCenter={x:popupRect.left+popupRect.width/2,y:popupRect.top+popupRect.height/2};
  return {x:Math.round(popupCenter.x-mapCenter.x),y:Math.round(popupCenter.y-mapCenter.y)};
}

export function markerVisualState(ids,selectedId,previewId) {
  const selected=selectedId!==null&&ids.includes(selectedId);
  const previewed=previewId!==null&&ids.includes(previewId);
  return {selected,previewed,zIndex:selected?100:previewed?50:1};
}

export function loadSdk(key) {
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(new Error('Google Maps no respondió. Revisa conexión y clave.')),20000);
    window.geoEmpleoMapsReady = () => {clearTimeout(timer); resolve(window.google); delete window.geoEmpleoMapsReady;};
    window.gm_authFailure = () => {clearTimeout(timer); reject(new Error('Google rechazó la clave. Revisa API, facturación y restricciones.'));};
    const url = new URL('https://maps.googleapis.com/maps/api/js');
    for (const [name,value] of Object.entries({key,callback:'geoEmpleoMapsReady',loading:'async',v:'weekly',language:'es',region:'ES'})) url.searchParams.set(name,value);
    const script = document.createElement('script'); script.src = url.href; script.async = true;
    script.nonce = document.querySelector('script[nonce]')?.nonce ?? '';
    script.onerror = () => {clearTimeout(timer); reject(new Error('No se pudo cargar Google Maps.'));};
    document.head.append(script);
  }).catch(error=>{sdkPromise=undefined;throw error;});
  return sdkPromise;
}

export class MapLibraryLoadError extends Error {
  constructor(cause) {
    super('No se pudo completar la carga del mapa. Revisa la conexión y vuelve a intentarlo.',{cause});
    this.name='MapLibraryLoadError';
  }
}

/** Un mapa por página; actualizar markers no genera una nueva instancia Map. */
export async function createGoogleMap(host,config,events,initial={}) {
  const google = await loadSdk(config.googleMapsApiKey);
  let mapLibrary,markerLibrary;
  try {
    [mapLibrary,markerLibrary] = await Promise.all([google.maps.importLibrary('maps'),google.maps.importLibrary('marker')]);
  } catch(error) {
    throw new MapLibraryLoadError(error);
  }
  const {Map:GoogleMap}=mapLibrary;
  const {AdvancedMarkerElement}=markerLibrary;
  const map = new GoogleMap(host,{center:isPoint(initial.point)?{lat:initial.point[1],lng:initial.point[0]}:{lat:39.7,lng:-3.5},zoom:initial.zoom??6,mapId:config.googleMapsMapId || 'DEMO_MAP_ID',streetViewControl:false,mapTypeControl:false,fullscreenControl:true,gestureHandling:'greedy'});
  const currentCamera=()=>{
    const center=map.getCenter();
    return {center:center?[center.lng(),center.lat()]:[-3.5,39.7],zoom:map.getZoom()??6};
  };
  const transition=createCameraTransition({
    getCurrent:currentCamera,
    apply:camera=>map.moveCamera({center:{lng:camera.center[0],lat:camera.center[1]},zoom:camera.zoom}),
    reducedMotion:()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const cameraForBounds=(bounds,padding=60,centerOverride=null)=>{
    if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite))return null;
    const {width,height}=map.getDiv().getBoundingClientRect();
    return boundsCameraTarget(bounds,{width,height},padding,centerOverride);
  };
  const animateToBounds=(bounds,padding=60,centerOverride=null)=>{
    const target=cameraForBounds(bounds,padding,centerOverride);
    if(!target)return null;
    transition.animate(target);
    return target;
  };
  const markers = new window.Map();
  let originMarker;
  let radiusCircle;
  const originSelection = createOriginSelection(point => events.onOrigin(point));
  let selectedId = null;
  let previewId = null;
  let knownCalls = [];
  let ignoreNextViewport=false;
  const infoWindow=new google.maps.InfoWindow({disableAutoPan:true});
  infoWindow.addListener('domready',()=>requestAnimationFrame(()=>{
    const popup=host.querySelector('.gm-style-iw');
    if(!popup)return;
    const delta=popupPanDelta(host.getBoundingClientRect(),popup.getBoundingClientRect());
    if(Math.abs(delta.x)<2&&Math.abs(delta.y)<2)return;
    ignoreNextViewport=true;
    map.panBy(delta.x,delta.y);
  }));
  map.addListener('click',event => {
    if (!event.latLng) return;
    originSelection.capture([event.latLng.lng(),event.latLng.lat()]);
  });
  function updateMarkerVisuals() {
    for (const item of markers.values()) {
      const state=markerVisualState(item.ids,selectedId,previewId);
      item.pin.classList.toggle('selected',state.selected);
      item.pin.classList.toggle('previewed',state.previewed);
      item.marker.zIndex=state.zIndex;
    }
  }
  function select(id,{pan=true}={}) {
    selectedId = id;
    previewId = null;
    updateMarkerVisuals();
    const call = knownCalls.find(item => item.id === id);
    if (pan&&call&&isPoint(call.location?.point)) transition.animate({center:[...call.location.point],zoom:map.getZoom()??10});
  }
  function preview(id) {previewId=id;updateMarkerVisuals();}
  function renderMarkers() {
      infoWindow.close();
      for(const item of markers.values()) item.marker.map=null;
      markers.clear();
      for(const group of markerGroups(knownCalls,map.getZoom()??6)) {
        const pin=document.createElement('div');pin.className='job-pin';
        pin.textContent=`${group.calls.length} ${group.calls.length===1?'oferta':'ofertas'}`;
        const severalLocations=new Set(group.calls.map(call=>call.location.point.join(','))).size>1;
        const title=severalLocations?`${group.calls.length} ofertas en esta zona; ampliar mapa`:`${group.calls.length} ofertas en ${group.calls[0].city} · ubicación municipal aproximada`;
        const marker=new AdvancedMarkerElement({map,position:{lng:group.point[0],lat:group.point[1]},gmpClickable:true,title,zIndex:1});
        marker.append(pin);
        marker.addEventListener('gmp-click',()=>{
          if(severalLocations){
            const points=group.calls.map(call=>call.location.point);
            const target=cameraForBounds([Math.min(...points.map(point=>point[0])),Math.min(...points.map(point=>point[1])),Math.max(...points.map(point=>point[0])),Math.max(...points.map(point=>point[1]))],40);
            if(target)transition.animate({...target,zoom:expandedZoom(map.getZoom()??6,target.zoom)});
            return;
          }
          if(group.calls.length===1){select(group.calls[0].id,{pan:false});events.onSelect(group.calls[0].id);return;}
          const panel=document.createElement('div');panel.className='map-job-group';
          const heading=document.createElement('h3');heading.textContent=`${group.calls.length} ofertas · ${group.calls[0].city}`;panel.append(heading);
          for(const call of group.calls){
            const button=document.createElement('button');button.type='button';button.textContent=call.title;
            button.addEventListener('click',()=>{infoWindow.close();select(call.id,{pan:false});events.onSelect(call.id);});panel.append(button);
          }
          infoWindow.setContent(panel);infoWindow.open({map,anchor:marker});
        });
        markers.set(group.key,{marker,pin,ids:group.calls.map(call=>call.id)});
      }
    updateMarkerVisuals();
  }
  map.addListener('idle',()=>{
    // Centering a popup must preserve both its content and its marker anchor.
    if(ignoreNextViewport){ignoreNextViewport=false;return;}
    // Camera animations can emit many zoom_changed events. Rebuilding AdvancedMarkerElement
    // instances on every frame races Google's marker internals and can leave the map blank.
    renderMarkers();
    events.onViewport?.();
  });
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{listener.remove();reject(new Error('El mapa tardó demasiado en iniciar.'));},20000);
    const listener=map.addListener('idle',()=>{clearTimeout(timer);listener.remove();events.onReady?.();resolve();});
  });
  return {
    select,
    preview,
    clearSelection() {selectedId=null;previewId=null;updateMarkerVisuals();},
    focus(point,zoom=10) {if(!isPoint(point))return;transition.animate({center:[...point],zoom});},
    fitArea(bounds) {animateToBounds(bounds,60);},
    fitRadius(origin,radiusKm) {if(!isPoint(origin)||!Number.isFinite(radiusKm)||radiusKm<=0)return;animateToBounds(radiusBounds(origin,radiusKm),60,origin);},
    overview() {transition.animate(SPAIN_OVERVIEW_CAMERA);},
    isOverview() {return isSpainOverviewCamera(currentCamera());},
    chooseOrigin() {originSelection.arm();map.setOptions({draggableCursor:'crosshair'});},
    cancelOriginSelection() {originSelection.cancel();map.setOptions({draggableCursor:null});},
    bounds() {const bounds = map.getBounds(); if (!bounds) return null; return [bounds.getSouthWest().lng(),bounds.getSouthWest().lat(),bounds.getNorthEast().lng(),bounds.getNorthEast().lat()];},
    update(calls,origin,radiusKm) {
      knownCalls = calls;
      renderMarkers();
      if (originMarker) {originMarker.map = null; originMarker = undefined;}
      if (radiusCircle) {radiusCircle.setMap(null); radiusCircle = undefined;}
      if (isPoint(origin)) {
        const position = {lat:origin[1],lng:origin[0]};
        const pin = document.createElement('div'); pin.className = 'origin-pin'; pin.textContent = 'Tu zona';
        originMarker = new AdvancedMarkerElement({map,position,title:'Origen elegido para buscar',zIndex:0}); originMarker.append(pin);
        if (radiusKm != null) radiusCircle = new google.maps.Circle({map,center:position,radius:radiusKm*1000,strokeColor:'#086071',strokeWeight:1,fillColor:'#f5b944',fillOpacity:.14,clickable:false});
      }
      updateMarkerVisuals();
      map.setOptions({draggableCursor:originSelection.isActive() ? 'crosshair' : null});
    },
    fit(calls,origin) {
      const plan = cameraPlan(calls,origin);
      if (plan.mode === 'none') return;
      if (plan.mode === 'focus') {
        transition.animate({center:[...plan.points[0]],zoom:10});
        return;
      }
      animateToBounds([Math.min(...plan.points.map(point=>point[0])),Math.min(...plan.points.map(point=>point[1])),Math.max(...plan.points.map(point=>point[0])),Math.max(...plan.points.map(point=>point[1]))],60);
    },
  };
}
