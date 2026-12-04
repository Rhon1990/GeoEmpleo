/** Explicit employment conditions shared by local search, static delivery and detail. */
export const employmentOptions={
 modality:[['remote','Teletrabajo'],['hybrid','Híbrido'],['onsite','Presencial']],
 schedule:[['full_time','Tiempo completo'],['part_time','Tiempo parcial']],
 contract:[['permanent','Indefinido'],['temporary','Temporal'],['fixed_discontinuous','Fijo discontinuo'],['internship','Prácticas'],['training','Formación'],['other','Otros']],
};
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[-_]/g,' ').trim();
const cache=new WeakMap();
const classificationVersion=4;
const patterns={
 modality:{remote:/\b(?:teletrabajo|remoto|remota|remote|telecommute)\b/,hybrid:/\b(?:hibrid[oa]|hybrid|semipresencial)\b/,onsite:/\b(?:presencial|on site|onsite)\b/},
 schedule:{full_time:/\b(?:jornada completa|tiempo completo|full time)\b/,part_time:/\b(?:jornada parcial|media jornada|medio tiempo|tiempo parcial|part time)\b/},
 contract:{fixed_discontinuous:/\bfij[oa][\s-]+discontinu[oa]\b/,permanent:/\b(?:indefinid[oa]|permanent|open ended)\b/,temporary:/\b(?:temporal|temporary|fixed term|eventual|interinidad|sustitucion|duracion determinada)\b/,internship:/\b(?:practicas|internship)\b/,training:/\b(?:formacion en alternancia|contrato de formacion|apprenticeship)\b/,other:/\b(?:autonom[oa]|freelance|mercantil)\b/},
};
/** A remote task is not a workplace mode, and a remote day is not full telework. */
function classifyModality(fragments,structured){
 const found=new Map();
 let fullRemote=false;
 for(const fragment of fragments){
  const text=normalize(fragment);
  if(!text||/\b(?:no|sin|posibilidad|posible|podria|opcional|experiencia|anterior|futuro|inicialmente|despues)\b|a partir|sexto mes/.test(text))continue;
  const hasRemote=patterns.modality.remote.test(text);
  const hasOnsite=patterns.modality.onsite.test(text);
  const hasHybrid=patterns.modality.hybrid.test(text);
  const context=/\b(?:modalidad|modelo|trabajo|trabajar|puesto|posicion)\s*(?::|de|en)?\s*(?:\d+\s*%\s*)?(?:teletrabajo|remot[oa]|hibrid[oa]|presencial)\b|\b100\s*%\s*(?:remot[oa]|teletrabajo)|\b(?:remot[oa]|teletrabajo)\s*(?:al\s*)?100\s*%|^[^|]*\|\s*(?:remot[oa]|hibrid[oa]|presencial)\b/;
  const standalone=/^(?:remoto|remota|teletrabajo|hibrido|hibrida|semipresencial|presencial|remote|hybrid|onsite|on site)$/;
  if(!structured&&!context.test(text)&&!standalone.test(text))continue;
  const fully=/100\s*%|fully remote|full remote|completamente remot|totalmente remot/.test(text)&&hasRemote;
  const partialPercent=[...text.matchAll(/(\d+)\s*%\s*(?:de\s*)?(?:teletrabajo|remot[oa])/g)].some(match=>Number(match[1])>0&&Number(match[1])<100);
  const remoteDays=hasRemote&&(/\b(?:algunos|varios|ciertos)\s+dias|(?:teletrabajo|remot[oa])\s+parcial|parcialmente\s+remot/.test(text)||/\b(?:[1-4]|un|uno|una|dos|tres|cuatro)\s+dias?\b/.test(text)||/(?:teletrabajo|remot[oa]).{0,55}\b(?:los|el)\s+(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)/.test(text)||/\b(?:con|los|el|solo)\s+(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?).{0,85}(?:teletrabajo|remot[oa])/.test(text));
  let value=null;
  if(hasHybrid||!fully&&(remoteDays||partialPercent||hasRemote&&hasOnsite))value='hybrid';
  else if(hasRemote&&!hasOnsite)value='remote';
  else if(hasOnsite&&!hasRemote)value='onsite';
  if(value){found.set(value,fragment.slice(0,240));fullRemote ||= fully;}
 }
 if(found.has('hybrid')&&!fullRemote){found.delete('remote');found.delete('onsite');}
 if(found.size!==1)return {values:[],evidence:[]};
 return {values:[...found.keys()],evidence:[...found.values()]};
}
function classify(dimension,fragments,structured=false){
 if(dimension==='modality')return classifyModality(fragments,structured);
 const found=new Map();
 for(const fragment of fragments){
  const text=normalize(fragment);
  if(!text||/\b(?:no|sin|posibilidad|posible|podria|opcional|experiencia|anterior|futuro)\b/.test(text))continue;
  if(dimension==='contract'&&!structured&&!/\bcontrat[oa]|\bindefinid[oa]\b/.test(text))continue;
  if(dimension==='schedule'&&!structured&&!/\bjornada|\btiempo|\bfull time|\bpart time/.test(text))continue;
  for(const [key,pattern]of Object.entries(patterns[dimension])){
   const match=pattern.exec(text);
   if(match)found.set(key,fragment.slice(Math.max(0,match.index-65),match.index+175).trim());
  }
 }
 if(dimension==='contract'&&found.has('fixed_discontinuous'))found.delete('permanent');
 if(dimension!=='schedule'&&found.size>1)return {values:[],evidence:[]};
 if(dimension==='schedule'&&found.has('full_time')&&found.has('part_time'))return {values:[],evidence:[]};
 return {values:[...found.keys()],evidence:[...found.values()]};
}
export function employmentConditions(job){
 if(cache.has(job))return cache.get(job);
 const result={version:classificationVersion,modality:null,schedule:[],contract:null,evidence:{}};
 const fragments=[job.title,...(job.paragraphs??[])].filter(x=>typeof x==='string').flatMap(x=>x.split(/[.!?;\n]+/));
 for(const dimension of Object.keys(employmentOptions)){
  const materialized=job.employment?.version===classificationVersion;
  const explicit=materialized?job.employment[dimension]:undefined;
  const allowed=new Set(employmentOptions[dimension].map(([value])=>value));
  const values=(Array.isArray(explicit)?explicit:[explicit]).filter(value=>allowed.has(value));
  const hint=job.employmentHints?.[dimension];
  // Legacy regime labels were sometimes inferred from incidental remote keywords.
  const candidates=dimension==='modality'?fragments:[...fragments,job.regime??''];
  const classified=hint?classify(dimension,[hint],true):materialized?{values,evidence:job.employment?.evidence?.[dimension]??[]}:classify(dimension,candidates);
  result[dimension]=dimension==='schedule'?classified.values:classified.values[0]??null;
  if(classified.evidence.length)result.evidence[dimension]=classified.evidence;
 }
 cache.set(job,result);return result;
}
export function matchesEmployment(job,filters){
 const conditions=employmentConditions(job);
 return Object.keys(employmentOptions).every(key=>{
  const selected=filters[key];if(!selected)return true;
  const values=Array.isArray(conditions[key])?conditions[key]:conditions[key]?[conditions[key]]:[];
  return selected==='unknown'?values.length===0:values.includes(selected);
 });
}
export function readEmploymentFilters(params){
 const filters={};
 for(const [key,options]of Object.entries(employmentOptions)){
  const value=params.get(key)??'';
  if(params.getAll(key).length>1||value&&!['unknown',...options.map(([id])=>id)].includes(value))throw new TypeError('Condiciones de empleo inválidas');
  filters[key]=value;
 }
 return filters;
}
export function employmentLabels(job){
 const conditions=employmentConditions(job);
 return Object.entries(employmentOptions).map(([key,options])=>[key,options.filter(([id])=>Array.isArray(conditions[key])?conditions[key].includes(id):conditions[key]===id).map(([,label])=>label).join(' · ')||'No indicado']);
}

/** Enrich full details with the exact same conditions projected into search results. */
export function withEmployment(job){return job?{...job,employment:employmentConditions(job)}:null;}
