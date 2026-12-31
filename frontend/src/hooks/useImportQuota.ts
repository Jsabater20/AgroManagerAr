import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { checkImportQuota, quotaRequest } from '../api/import-quota.api';
import type { WorkspaceImportMode } from '../lib/importWorkspace';
import { useAuthStore } from '../store/auth.store';
export function useImportQuota(mode: WorkspaceImportMode, rows: Record<string, unknown>[]) {
  const { orgId } = useParams();
  const userId = useAuthStore(state => state.usuario?.id);
  return useQuery({ queryKey: ['import-quota', userId, orgId, quotaRequest(mode, rows)], queryFn: () => checkImportQuota(mode, rows), enabled: rows.length > 0 && rows.length <= 500, retry: false, staleTime: 0 });
}
