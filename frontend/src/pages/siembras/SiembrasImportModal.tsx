import DomainImportModal from '../../components/ui/DomainImportModal';
import type { Campania, Campo, TipoCultivo } from '../../api/types';

export default function SiembrasImportModal({onClose,campos,cultivos,campanias}:{onClose:()=>void;campos:Campo[];cultivos:TipoCultivo[];campanias:Campania[]}) {
  const lotes=campos.flatMap(campo=>(campo.lotes??[]).map(lote=>({id:lote.id,nombre:lote.nombre,aliases:[lote.nombre+' — '+campo.nombre],parentId:campo.id,parentName:campo.nombre})));
  return <DomainImportModal mode="siembras" context={{choices:{campo:campos,lote:lotes,cultivo:cultivos,campania:campanias.map(item=>({id:item.id,nombre:item.nombre,date:item.fechaInicio,endDate:item.fechaFin}))}}} onClose={onClose}/>;
}
