import DomainImportModal from '../../components/ui/DomainImportModal';
import { siembraImportChoices } from '../../lib/siembraImportChoices';
import type { Siembra } from '../../api/types';

export default function CosechasImportModal({siembras,onClose}:{siembras:Siembra[];onClose:()=>void}) {
  return <DomainImportModal mode="cosechas" context={{choices:{siembra:siembraImportChoices(siembras)}}} onClose={onClose}/>;
}
