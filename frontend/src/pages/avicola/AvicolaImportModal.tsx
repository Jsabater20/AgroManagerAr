import DomainImportModal from '../../components/ui/DomainImportModal';
import type { GalponAvicola } from '../../api/avicola.api';

export default function AvicolaImportModal({mode,galpones,onClose}:{mode:'galpones'|'registros';galpones:GalponAvicola[];onClose:()=>void}) {
  return <DomainImportModal mode={mode==='galpones'?'galpones':'registros-avicolas'} context={mode==='galpones'?{existingNames:galpones.map(item=>item.nombre)}:{choices:{galpon:galpones.filter(item=>item.activo)}}} onClose={onClose}/>;
}
