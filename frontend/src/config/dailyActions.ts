const actions=[
  {section:'campos',label:'Campos y lotes',description:'Crear o consultar un campo y sus divisiones.',module:'Campos',ownerOnly:true},
  {section:'ganado',label:'Animales y rodeos',description:'Registrar animales, pesajes y movimientos del rodeo.',module:'Ganadería'},
  {section:'siembras',label:'Siembras y cosechas',description:'Elegir un lote y registrar la actividad agrícola.',module:'Siembras'},
  {section:'tareas',label:'Tareas rurales',description:'Anotar un trabajo del campo o revisar su estado.',module:'Tareas',ownerOnly:true},
  {section:'miembros/trabajos',label:'Trabajos del equipo',description:'Consultar los trabajos asignados y su avance.',module:'Tareas'},
  {section:'finanzas',label:'Ingresos y gastos',description:'Registrar una operación económica.',module:'Finanzas'},
  {section:'clima',label:'Lluvia medida',description:'Elegir un campo y anotar milímetros reales.',module:'Clima'},
  {section:'insumos',label:'Insumos',description:'Consultar o registrar productos y existencias.',module:'Insumos'},
  {section:'maquinarias',label:'Maquinarias',description:'Gestionar equipos y sus registros de uso.',module:'Maquinarias'},
  {section:'tambo',label:'Tambo',description:'Registrar ordeñes y producción de leche.',module:'Ganadería'},
  {section:'avicola',label:'Avícola',description:'Gestionar galpones y producción diaria.',module:'Ganadería'},
  {section:'frutihorticultura',label:'Frutihorticultura',description:'Gestionar cultivos y cosechas.',module:'Cultivos'},
  {section:'yerba',label:'Yerba mate',description:'Gestionar cuadros y cosechas.',module:'Cultivos'},
];
export function dailyActions(orgId:number,owner:boolean,modules:readonly string[]){
  if(!Number.isSafeInteger(orgId)||orgId<=0)return [];
  return actions.filter(item=>owner||(!item.ownerOnly&&modules.includes(item.module))).map(item=>({...item,to:`/org/${orgId}/${item.section}`}));
}
