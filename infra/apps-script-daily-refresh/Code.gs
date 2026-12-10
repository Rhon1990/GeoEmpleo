var GEOEMPLEO_CONFIG={
  catalogUrl:'https://geoempleo360.com/data/calls.json',
  dispatchUrl:'https://api.github.com/repos/Rhon1990/GeoEmpleo/actions/workflows/daily-offers.yml/dispatches',
  tokenProperty:'GEOEMPLEO_GITHUB_TOKEN',
  lastDispatchProperty:'GEOEMPLEO_LAST_DISPATCH_AT',
  cooldownMs:60*60*1000,
  windowStartHour:7,
  windowEndHour:12,
  scheduleGraceMinutes:5,
  scheduleWindowMinutes:55,
  dailyWindows:['01:37','03:37','05:37'],
  testDate:'2026-12-10',
  testWindows:['16:30','17:30','18:30'],
};

function parseCatalogResponse(response,now){
  if(response.status===206){
    var match=/^\s*\{\s*"checkedAt"\s*:\s*"([^"]+)"\s*,/.exec(response.body);
    if(!match)throw new Error('Cabecera de catálogo inválida');
    var partialCheckedAt=Date.parse(match[1]);
    if(!Number.isFinite(partialCheckedAt)||partialCheckedAt>now+5*60*1000)throw new Error('checkedAt inválido');
    return {checkedAt:partialCheckedAt,count:null};
  }
  if(response.status!==200)throw new Error('Catálogo HTTP '+response.status);
  var catalog=JSON.parse(response.body);
  var checkedAt=Date.parse(catalog.checkedAt);
  if(!Number.isFinite(checkedAt)||checkedAt>now+5*60*1000)throw new Error('checkedAt inválido');
  if(!Array.isArray(catalog.calls)||catalog.calls.length===0)throw new Error('Catálogo vacío');
  var ids={};
  catalog.calls.forEach(function(call){
    if(!call||typeof call.id!=='string'||!call.id||ids[call.id])throw new Error('ID inválido o duplicado');
    ids[call.id]=true;
  });
  return {checkedAt:checkedAt,count:catalog.calls.length};
}

function runRefreshCheck(deps){
  var catalog=parseCatalogResponse(deps.fetchCatalog(),deps.now);
  if(deps.formatMadridDay(catalog.checkedAt)===deps.formatMadridDay(deps.now)){
    return {status:'fresh',checkedAt:catalog.checkedAt,count:catalog.count};
  }
  var last=Number(deps.getProperty(GEOEMPLEO_CONFIG.lastDispatchProperty)||0);
  if(Number.isFinite(last)&&last>0&&deps.now-last<GEOEMPLEO_CONFIG.cooldownMs){
    return {status:'cooldown',lastDispatchAt:last};
  }
  var response=deps.dispatch();
  if(response.status!==204)throw new Error('GitHub dispatch HTTP '+response.status+': '+response.body);
  deps.setProperty(GEOEMPLEO_CONFIG.lastDispatchProperty,String(deps.now));
  return {status:'dispatched',at:deps.now};
}

function madridDay(value){
  return Utilities.formatDate(new Date(value),'Europe/Madrid','yyyy-MM-dd');
}

function madridHour(value){
  return Number(Utilities.formatDate(new Date(value),'Europe/Madrid','H'));
}

function madridDateTime(value){
  return Utilities.formatDate(new Date(value),'Europe/Madrid','yyyy-MM-dd HH:mm');
}

function scheduledWindowAt(now){
  var day=madridDay(now);
  var time=madridDateTime(now).slice(11);
  var currentMinutes=Number(time.slice(0,2))*60+Number(time.slice(3));
  var windows=GEOEMPLEO_CONFIG.dailyWindows.concat(day===GEOEMPLEO_CONFIG.testDate?GEOEMPLEO_CONFIG.testWindows:[]);
  for(var index=windows.length-1;index>=0;index--){
    var window=windows[index];
    var dueMinutes=Number(window.slice(0,2))*60+Number(window.slice(3));
    if(currentMinutes>=dueMinutes+GEOEMPLEO_CONFIG.scheduleGraceMinutes&&currentMinutes<dueMinutes+GEOEMPLEO_CONFIG.scheduleWindowMinutes){
      return day+' '+window;
    }
  }
  return null;
}

function runScheduledFallback(deps,window){
  var property='GEOEMPLEO_SCHEDULE_FALLBACK_'+window.replace(/[- :]/g,'');
  if(deps.getProperty(property))return {status:'schedule-fallback-recorded',window:window};
  var runs=deps.fetchRuns();
  if(!Array.isArray(runs))throw new Error('Lista de ejecuciones de GitHub inválida');
  var present=runs.some(function(run){
    if(!run||typeof run.created_at!=='string')throw new Error('Ejecución de GitHub inválida');
    return deps.formatMadridDateTime(Date.parse(run.created_at))>=window&&
      (run.status!=='completed'||run.conclusion==='success');
  });
  if(present)return {status:'schedule-present',window:window};
  var response=deps.dispatch(false);
  if(response.status!==204)throw new Error('GitHub dispatch HTTP '+response.status+': '+response.body);
  deps.setProperty(property,String(deps.now));
  return {status:'schedule-fallback',window:window,at:deps.now};
}

function checkAndDispatch(){
  var now=Date.now();
  var hour=madridHour(now);
  var scheduledWindow=scheduledWindowAt(now);
  if(!scheduledWindow&&(hour<GEOEMPLEO_CONFIG.windowStartHour||hour>=GEOEMPLEO_CONFIG.windowEndHour)){
    return {status:'outside-window'};
  }
  var properties=PropertiesService.getScriptProperties();
  var token=properties.getProperty(GEOEMPLEO_CONFIG.tokenProperty);
  if(!token)throw new Error('Falta la propiedad GEOEMPLEO_GITHUB_TOKEN');
  var deps={
    now:now,
    formatMadridDay:madridDay,
    formatMadridDateTime:madridDateTime,
    getProperty:function(name){return properties.getProperty(name);},
    setProperty:function(name,value){properties.setProperty(name,value);},
    fetchRuns:function(){
      var response=UrlFetchApp.fetch('https://api.github.com/repos/Rhon1990/GeoEmpleo/actions/workflows/daily-offers.yml/runs?branch=main&per_page=30',{
        muteHttpExceptions:true,
        headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},
      });
      if(response.getResponseCode()!==200)throw new Error('GitHub runs HTTP '+response.getResponseCode());
      return JSON.parse(response.getContentText()).workflow_runs;
    },
    fetchCatalog:function(){
      var response=UrlFetchApp.fetch(GEOEMPLEO_CONFIG.catalogUrl+'?appsScriptCheck='+now,{
        muteHttpExceptions:true,
        headers:{'Cache-Control':'no-cache','Range':'bytes=0-1023','Accept-Encoding':'identity'},
      });
      return {status:response.getResponseCode(),body:response.getContentText()};
    },
    dispatch:function(forceFull){
      var response=UrlFetchApp.fetch(GEOEMPLEO_CONFIG.dispatchUrl,{
        method:'post',
        contentType:'application/json',
        muteHttpExceptions:true,
        headers:{
          Authorization:'Bearer '+token,
          Accept:'application/vnd.github+json',
          'X-GitHub-Api-Version':'2022-11-28',
        },
        payload:JSON.stringify(forceFull===false?{ref:'main',inputs:{force_full:'false'}}:{ref:'main'}),
      });
      return {status:response.getResponseCode(),body:response.getContentText()};
    },
  };
  if(scheduledWindow)return runScheduledFallback(deps,scheduledWindow);
  return runRefreshCheck(deps);
}

function installRecurringTrigger(){
  ScriptApp.getProjectTriggers()
    .filter(function(trigger){return trigger.getHandlerFunction()==='checkAndDispatch';})
    .forEach(function(trigger){ScriptApp.deleteTrigger(trigger);});
  ScriptApp.newTrigger('checkAndDispatch').timeBased().everyMinutes(5).create();
}

function installOneTimeTestTrigger(){
  ScriptApp.newTrigger('checkAndDispatch').timeBased().at(new Date(Date.now()+2*60*1000)).create();
}
