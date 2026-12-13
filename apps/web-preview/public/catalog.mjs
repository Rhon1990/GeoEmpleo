import {matchesEmployment} from './employment.mjs?v=20261201-modality-2';
import {matchesGeography,hasMapLocation} from './geography.mjs';
import {samePlaceProvince} from './place-suggestions.mjs?v=20261118-place-hierarchy';

/**
 * @typedef {object} Call
 * @property {string} id
 * @property {string} title
 * @property {string} employer
 * @property {string} city
 * @property {string} province
 * @property {string} region
 * @property {string} category
 * @property {{modality?:string,schedule?:string,contract?:string}} [employmentHints]
 * @property {string} categoryLabel
 * @property {{point?:number[]|null}|null} location
 */
const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim();

const canonicalCategory = category => category === 'oficios' ? 'tecnico' : category;

/** @param {Call[]} calls */
export function categoryFacets(calls) {
  return [...new Map(calls.map(call=>[canonicalCategory(call.category),call.categoryLabel]))]
    .map(([id,label])=>({id,label}));
}

export function employerFacet(value, sourceId = '') {
  if(sourceId==='talentclue-mcdonalds')return {id:'mcdonalds',label:'McDonald’s'};
  const normalized=normalize(value);
  const words=normalized.replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/gu,' ').trim();
  if(/^(?:mcdonald\s*s?|mchire)(?:\s|$)/u.test(words))return {id:'mcdonalds',label:'McDonald’s'};
  if(/^randstad(?:\s|$)/u.test(words))return {id:'randstad',label:'Randstad'};
  return {id:normalized.replace(/[^\p{L}\p{N}]+/gu,'-'),label:value};
}

/** @param {Call[]} calls @param {{q?:string, city?:string, category?:string, employer?:string,modality?:string,schedule?:string,contract?:string,origin?:number[]|null,radiusKm?:number|null,bounds?:number[]|null,withoutLocation?:boolean}} filters */
export function searchCalls(calls, filters = {}) {
  const terms = normalize(filters.q ?? '').split(/\s+/).filter(Boolean);
  const territory = normalize(filters.city ?? '');
  const employer = normalize(filters.employer ?? '');
  return calls.filter(call => {
    const text = normalize([call.title, call.employer, call.city, call.province, call.region].join(' '));
    return terms.every(term => text.includes(term))
      && (!territory || [call.city, call.province, call.region].some(value => normalize(value) === territory) || samePlaceProvince(call.province,filters.city))
      && (!employer || employerFacet(call.employer,call.sourceId).id === employerFacet(employer).id)
      && (!filters.category || canonicalCategory(call.category) === canonicalCategory(filters.category))
      && matchesEmployment(call,filters)
      && (filters.withoutLocation ? !hasMapLocation(call) : matchesGeography(call,filters));
  });
}

/** Keeps every source record; only groups cards that look identical to readers.
 * @template {{title:string,employer:string,city:string}} T
 * @param {T[]} calls
 * @returns {T[][]}
 */
export function groupSimilarOffers(calls) {
  /** @type {T[][]} */
  const groups=[];
  let previousKey=null;
  for(const call of calls) {
    const key=[call.title,call.employer,call.city].map(value=>normalize(value??'')).join('\u0000');
    if(key!==previousKey)groups.push([]);
    groups.at(-1).push(call);
    previousKey=key;
  }
  return groups;
}
