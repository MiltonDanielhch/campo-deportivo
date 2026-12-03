import apiClient from './apiClient';
import type { FiltrosAuditoria, PaginacionAuditoria, RegistroAuditoria } from '@/types/auditoria';

export const auditoriaService = {
  /**
   * GET /api/v1/admin/auditoria
   */
  async listar(filtros: FiltrosAuditoria = {}): Promise<PaginacionAuditoria> {
    const params: Record<string, string | number> = {};

    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
        params[clave] = valor;
      }
    });

    const { data } = await apiClient.get<PaginacionAuditoria>('/v1/admin/auditoria', {
      params,
    });

    return data;
  },

  /**
   * GET /api/v1/admin/auditoria/{id}
   */
  async obtener(id: string): Promise<RegistroAuditoria> {
    const { data } = await apiClient.get<{ data: RegistroAuditoria }>(`/v1/admin/auditoria/${id}`);
    return data.data;
  },
};
