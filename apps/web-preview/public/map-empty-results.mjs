/** Empty-search hints never move the camera; expansion requires an explicit user action. */
export function createEmptyMapRecovery() {
  let expanded=false;
  return {
    filterChanged(){expanded=false;},
    navigate(){expanded=false;},
    overviewShown(){expanded=true;},
    /** @returns {{kind:string,action?:string,label?:string,secondaryAction?:string,secondaryLabel?:string,message?:string,description?:string}} */
    resolve({visibleCount,total,mappedTotal,restricted=false,hasFilters=false,failed=false,atOverview=false}) {
      if(failed)return {kind:'hidden'};
      if(visibleCount>0)return {kind:'hidden'};
      if(restricted)return {kind:'empty',action:'expand',label:'Buscar en toda España',secondaryAction:hasFilters?'clear':undefined,secondaryLabel:hasFilters?'Limpiar filtros':undefined,message:hasFilters?'No hay ofertas en esta zona con los filtros seleccionados. Puedes buscar en toda España o limpiar los filtros.':'No hay ofertas en esta zona. Puedes buscar en toda España.',description:hasFilters?'Busca en toda España conservando los demás filtros, o límpialos para empezar de nuevo.':'Busca en toda España.'};
      if(!total)return {kind:'empty',action:hasFilters?'clear':undefined,label:hasFilters?'Limpiar filtros':undefined,message:hasFilters?'No hay ofertas con estos filtros. Puedes limpiarlos para empezar de nuevo.':'No hay ofertas disponibles ahora.',description:hasFilters?'Limpia los filtros para empezar de nuevo.':'Prueba otra búsqueda más tarde.'};
      const count=total.toLocaleString('es-ES');
      if(!mappedTotal)return {kind:'empty',action:hasFilters?'clear':undefined,label:hasFilters?'Limpiar filtros':undefined,message:`Las ${count} coincidencias no tienen ubicación verificable para mostrarlas en el mapa.${hasFilters?' Puedes limpiar los filtros.':''}`,description:`Las ${count} coincidencias no tienen ubicación verificable.${hasFilters?' Limpia los filtros para empezar de nuevo.':''}`};
      if(atOverview||expanded)return {kind:'empty',action:hasFilters?'clear':undefined,label:hasFilters?'Limpiar filtros':undefined,message:hasFilters?'No hay ofertas en la zona visible con estos filtros. Puedes limpiarlos o explorar otra zona moviendo el mapa.':'No hay ofertas en la zona visible. Explora otra zona moviendo el mapa.',description:hasFilters?'Limpia los filtros o explora otra zona moviendo el mapa.':'Explora otra zona moviendo el mapa.'};
      return {kind:'empty',action:'expand',label:'Ampliar búsqueda',secondaryAction:hasFilters?'clear':undefined,secondaryLabel:hasFilters?'Limpiar filtros':undefined,message:hasFilters?'No hay ofertas en esta zona con los filtros seleccionados. Puedes ampliar la búsqueda o limpiar los filtros.':'No hay ofertas en esta zona. Puedes ampliar la búsqueda.',description:hasFilters?'Amplía la búsqueda conservando tus filtros, o límpialos para empezar de nuevo.':'Amplía la búsqueda para ver más zonas.'};
    },
  };
}

/** Use exactly the existing Ver España camera, regardless of the matching points. */
export function frameRecoveryResults(controller) {
  controller.overview();
}
