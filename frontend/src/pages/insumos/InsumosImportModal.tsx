import DomainImportModal from '../../components/ui/DomainImportModal';
import type { Insumo } from '../../api/types';

export default function InsumosImportModal({existing,onClose}:{existing:Insumo[];onClose:()=>void}) {
  return <DomainImportModal mode="insumos" context={{existingNames:existing.map(item=>item.nombre)}} onClose={onClose}/>;
}
