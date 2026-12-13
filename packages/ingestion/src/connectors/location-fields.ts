import {attribute,descendants,textOf,type HtmlElement} from './html-dom.ts';
import type {CityResolver,ResolvedCity} from './bizneo.ts';
import {canonicalSpanishProvince} from '../national-geography.ts';

const label=/^(?:ubicaci[oó]n(?: del (?:puesto|empleo))?|poblaci[oó]n|localizaci[oó]n|locaci[oó]n|localidad|municipio|ciudad|lugar de trabajo|centro de trabajo|job location|work location|location|city|town)(?=\s*:|\s*$)\s*:?\s*/iu;
const icon=/(?:^|[\s_-])(?:map-marker(?:-alt)?|map-pin|location-dot|location-pin|location_on|place)(?:$|[\s_-])/iu;
const generic=/^(?:España|Spain|ES|Remote|Remot[oa]|Teletrabajo|Worldwide|Anywhere globally|Varias ubicaciones|Sin especificar)$/iu;

/** Read job metadata, never infer a workplace from arbitrary description text. */
export function declaredLocationFields(root:Parameters<typeof descendants>[0]):string[] {
  const found=new Set<string>();
  const add=(raw:string)=>{
    const value=raw.replace(label,'').replace(/^[\s:📍]+/u,'').trim();
    if(value&&value.length<=140)found.add(value);
  };
  const excluded=(element:HtmlElement)=>{
    let node:typeof element.parentNode|HtmlElement|null=element;
    while(node){
      if('tagName' in node&&['nav','footer','header','aside'].includes(node.tagName))return true;
      node='parentNode' in node?node.parentNode:null;
    }
    return false;
  };
  for(const element of descendants(root,()=>true)){
    if(excluded(element))continue;
    if(['html','body','main','section','article','dl','table','tr','ul','ol'].includes(element.tagName))continue;
    const text=textOf(element);
    if(text.length>180)continue;
    const labelled=/^(?:.+?)\s*:\s*\S/u.test(text)&&label.test(text);
    if(labelled)add(text);
    const title=attribute(element,'title')??attribute(element,'aria-label')??attribute(element,'alt')??'';
    if(title&&label.test(title)&&title.replace(label,'').trim()==='')add(text);
    if(['dt','th','label','span','strong','b'].includes(element.tagName)&&label.test(text)&&text.replace(label,'').trim()===''){
      const siblings=element.parentNode&&'childNodes' in element.parentNode?element.parentNode.childNodes:[];
      const next=siblings.slice(siblings.indexOf(element)+1).find(node=>'tagName' in node||('value' in node&&Boolean(node.value.trim())));
      if(next&&(!('tagName' in next)||['dd','td','span','div'].includes(next.tagName)))add(textOf(next));
    }
    const marker=icon.test(attribute(element,'class')??'')||['location_on','place','📍'].includes(text)||(!text&&label.test(title));
    if(/^📍\s*\S/u.test(text))add(text);
    const parent=element.parentNode;
    if(marker&&parent&&'tagName' in parent&&!excluded(parent)){
      const value=textOf(parent).replace(text,'').trim();
      if(textOf(parent).length<=160)add(value);
    }
  }
  return [...found];
}

export function resolveLocationFields(root:Parameters<typeof descendants>[0],resolve:CityResolver):ResolvedCity[] {
  const found=new Map<string,ResolvedCity>();
  for(const raw of declaredLocationFields(root)){
    const value=raw.replace(/,\s*(?:ES|España|Spain)(?:,\s*\d{5})?\s*$/iu,'');
    if(generic.test(value))continue;
    const direct=resolve(value);
    if(direct){found.set(`${direct.city}\0${direct.province}`,direct);continue;}
    const parts=value.split(/\s*[,;|]\s*|\s+(?:y|and)\s+/iu).filter(part=>Boolean(part)&&!generic.test(part));
    const province=parts.length===2?canonicalSpanishProvince(parts[1]!):null;
    const hinted=province?resolve(parts[0]!,province.name):null;
    if(hinted){found.set(`${hinted.city}\0${hinted.province}`,hinted);continue;}
    const cities=parts.map(city=>resolve(city));
    if(cities.length&&cities.every(Boolean))for(const city of cities){
      found.set(`${city!.city}\0${city!.province}`,city!);
    }
  }
  return [...found.values()];
}
