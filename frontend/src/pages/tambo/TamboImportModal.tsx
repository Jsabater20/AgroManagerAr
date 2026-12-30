import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { animalLabel } from '../../lib/animalIdentity';
import DomainImportModal from '../../components/ui/DomainImportModal';
import { ganadoApi } from '../../api/ganado.api';

export default function TamboImportModal({onClose}:{onClose:()=>void}) {
  const {orgId}=useParams();
  const animals=useQuery({queryKey:['ganado',Number(orgId),'importacion-tambo'],queryFn:ganadoApi.getAll});
  const cows=(animals.data??[]).filter(animal=>animal.especie==='BOVINO'&&animal.sexo==='HEMBRA').map(animal=>({id:animal.id,nombre:animalLabel(animal),aliases:[animal.nombre,animal.caravana].filter((value):value is string=>Boolean(value))}));
  return <DomainImportModal mode="tambo" context={{choices:{animal:cows}}} loading={animals.isPending} onClose={onClose}/>;
}
