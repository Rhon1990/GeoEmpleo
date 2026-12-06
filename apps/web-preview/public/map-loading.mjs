const moduleReloadKey='geoempleo:map-module-reload-attempted';

export function tryMapModuleReload(storage) {
  try {
    const attempts=Number(storage.getItem(moduleReloadKey)??0);
    if(!Number.isInteger(attempts)||attempts<0||attempts>=2)return false;
    storage.setItem(moduleReloadKey,String(attempts+1));
    return true;
  } catch {return false;}
}

export function resetMapModuleReload(storage) {
  try {storage.removeItem(moduleReloadKey);} catch {}
}

export function createMapLoadingState(onChange) {
  let mapReady=false;
  let firstSearchSettled=false;
  let searching=false;
  let failed=false;
  let reloadRequired=false;

  function notify() {
    const mode=failed?'hidden':!mapReady||!firstSearchSettled?'initial':searching?'refresh':'hidden';
    onChange(mode);
  }

  notify();
  return {
    mapReady(){mapReady=true;notify();},
    searchStarted(){searching=true;notify();},
    searchFinished(){firstSearchSettled=true;searching=false;notify();},
    fail({reloadRequired:needsReload=false}={}){failed=true;reloadRequired=needsReload;searching=false;notify();},
    retry(){
      if(reloadRequired)return 'reload';
      mapReady=false;firstSearchSettled=false;searching=false;failed=false;notify();
      return 'restart';
    },
  };
}
