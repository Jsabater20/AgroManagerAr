import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/auth.store';
import { camposApi } from '../api/campos.api';
import { organizacionesApi } from '../api/organizaciones.api';

export function useImportRelations() {
  const {orgId}=useParams<{orgId:string}>();
  const user=useAuthStore(state=>state.usuario);
  const owner=user?.organizaciones?.some(org=>org.id===Number(orgId)&&org.propietarioId===user.id)??false;
  const fields=useQuery({
    queryKey:['campos-importacion',Number(orgId),owner],
    queryFn:async()=>owner ? camposApi.getAll() : (await organizacionesApi.obtenerMiembroActual(Number(orgId))).campos,
    enabled:!!user&&Number(orgId)>0,
    retry:false,
  });
  return {owner,fields};
}
