import DomainImportModal from '../../components/ui/DomainImportModal';
import { useImportRelations } from '../../hooks/useImportRelations';

export default function FinanzasImportModal({onClose}:{onClose:()=>void}) {
  const {owner,fields}=useImportRelations();
  return <DomainImportModal mode="finanzas" context={{member:!owner,choices:{campo:fields.data??[]}}} loading={fields.isPending||fields.isError} contextError={fields.isError?'No pudimos consultar los campos habilitados. Reintentá; tu archivo se conserva.':undefined} onRefreshContext={()=>fields.refetch()} onClose={onClose}/>;
}
