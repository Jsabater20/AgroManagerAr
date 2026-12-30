import DomainImportModal from '../../components/ui/DomainImportModal';
import { siembraImportChoices } from '../../lib/siembraImportChoices';
import type { Insumo, Siembra } from '../../api/types';

export default function AplicacionesImportModal({siembras,insumos,onClose}:{siembras:Siembra[];insumos:Insumo[];onClose:()=>void}) {
  return <DomainImportModal mode="aplicaciones" context={{choices:{siembra:siembraImportChoices(siembras),insumo:insumos.map(item=>({id:item.id,nombre:item.nombre,unit:item.unidad}))}}} onClose={onClose}/>;
}
