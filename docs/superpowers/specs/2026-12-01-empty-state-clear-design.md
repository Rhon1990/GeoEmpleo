# Acción de recuperación en búsquedas vacías

El usuario confirma que «Modificar filtros» no comunica ni produce un cambio útil y solicita sustituirlo por «Limpiar filtros». En los avisos vacíos de lista y mapa se reutilizará la función existente `clear()`: borra consulta, ubicación explícita, empresa, área, modalidad, jornada, contrato y distancia y vuelve a consultar. «Ampliar búsqueda» sigue siendo una acción separada y nunca se ejecuta sin pulsación.

La política compartida ofrecerá «Limpiar filtros» solo si hay criterios activos. Si no hay ninguno, no mostrará una acción sin efecto; mantendrá «Ampliar búsqueda» donde todavía puede cambiar el encuadre. Textos de lista y mapa describirán únicamente las acciones disponibles. El cambio no altera datos ni producción. Se verificará en los casos de cero coincidencias, coincidencias fuera de la zona, ausencia de puntos verificables y búsqueda sin criterios, además de la interacción real en la vista previa.
