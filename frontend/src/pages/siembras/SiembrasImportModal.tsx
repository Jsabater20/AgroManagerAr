import DomainImportModal from '../../components/ui/DomainImportModal';
import type { Campania, Campo, TipoCultivo } from '../../api/types';

export default function SiembrasImportModal({onClose,campos,cultivos,campanias,activeLotIds=[],loading=false,loadError=false,onRetry}:{onClose:()=>void;campos:Campo[];cultivos:TipoCultivo[];campanias:Campania[];activeLotIds?:number[];loading?:boolean;loadError?:boolean;onRetry?:()=>Promise<unknown>}) {
  const lotes=campos.flatMap(campo=>(campo.lotes??[]).map(lote=>({id:lote.id,nombre:lote.nombre+' — '+campo.nombre,aliases:[lote.nombre,lote.nombre+' — '+campo.nombre],parentId:campo.id,parentName:campo.nombre})));
  return <DomainImportModal mode="siembras" loading={loading||loadError} contextError={loadError?'No pudimos consultar los campos, cultivos o campañas. Reintentá; tu planilla sigue aquí.':undefined} onRefreshContext={onRetry} context={{activeSowingLotIds:activeLotIds,choices:{campo:campos,lote:lotes,cultivo:cultivos.map(item=>({...item,detail:item.descripcion})), campania:campanias.map(item=>({id:item.id,nombre:item.nombre,date:item.fechaInicio,endDate:item.fechaFin}))}}} onClose={onClose}/>;
}
