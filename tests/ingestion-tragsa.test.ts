import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchTragsaOffers,parseTragsaListing} from '../packages/ingestion/src/connectors/tragsa.ts';

const checkedAt='2026-11-30T12:00:00.000Z';
const detail=(id:number)=>'/_layouts/15/GrupoTragsa/ficha-oferta-empleo.aspx?tipo=FTG&jobid='+id;
const row=(id:number,title:string,employer='Tragsa',date='02/12/2026')=>'<tr><td><a href="'+detail(id)+'">'+title+'</a></td><td>'+id+'</td><td>'+employer+'</td><td>2</td><td>Específica</td><td>'+date+'</td></tr>';
const listing=(rows:string[])=>'<html><table><tr><th>Oferta</th><th>Código oferta</th><th>Empresa</th><th>Nº de puestos</th><th>Tipo</th><th>Fecha límite envío de CV</th></tr>'+rows.join('')+'</table></html>';

test('lee la tabla de Tragsa con enlaces y plazos oficiales',()=>{
 const parsed=parseTragsaListing(listing([row(58985,'Administrativo/a - Gestión (Madrid)')]));
 assert.equal(parsed.length,1);
 assert.equal(parsed[0]?.id,'58985');
 assert.equal(parsed[0]?.closingDate,'2026-12-02');
 assert.equal(parsed[0]?.url,'https://www.tragsa.es'+detail(58985));
 assert.throws(()=>parseTragsaListing(listing([row(58985,'Oferta').replace('jobid=58985','jobid=999')])),/ID|enlace/i);
 assert.throws(()=>parseTragsaListing(listing([])),/vacía|incompleta/i);
});

test('filtra plazos vencidos y conserva solo hechos de la oferta',async()=>{
 const html=listing([row(58985,'Administrativo/a - Gestión (Madrid)'),row(58986,'Veterinario/a (Asturias)','Tragsatec','29/11/2026')]);
 const fetchImpl=(async()=>new Response(html,{status:200,headers:{'content-type':'text/html'}})) as typeof fetch;
 const offers=await fetchTragsaOffers(checkedAt,()=>null,fetchImpl);
 assert.equal(offers.length,1);
 assert.equal(offers[0]?.sourceId,'tragsa-oficial');
 assert.equal(offers[0]?.dateKind,'observed');
 assert.equal(offers[0]?.location,null);
 assert.ok(offers[0]?.paragraphs.every(text=>!text.includes('descripción copiada')));
});
