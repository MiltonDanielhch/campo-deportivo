import apiClient from './apiClient';
import type {
  ActualizarCiudadanoPayload,
  CiudadanoAdmin,
  CrearCiudadanoPayload,
  ListarCiudadanosParams,
  PaginatedCiudadanosResponse,
  ResetPasswordCiudadanoPayload,
} from '@/types/ciudadanos';

const BASE = '/v1/admin/ciudadanos';

export const ciudadanosService = {
  async listar(params?: ListarCiudadanosParams): Promise<PaginatedCiudadanosResponse> {
    const cleanParams = Object.fromEntries(
      Object.entries(params ?? {}).filter(
        ([, v]) => v !== undefined && v !== null && v !== '' && v !== 'todos',
      ),
    );
    const { data } = await apiClient.get<PaginatedCiudadanosResponse>(BASE, {
      params: cleanParams,
    });
    return data;
  },

  async obtener(id: string): Promise<CiudadanoAdmin> {
    const { data } = await apiClient.get<{ data: CiudadanoAdmin }>(`${BASE}/${id}`);
    return data.data;
  },

  async crear(payload: CrearCiudadanoPayload): Promise<CiudadanoAdmin> {
    const { data } = await apiClient.post<{ data: CiudadanoAdmin }>(BASE, payload);
    return data.data;
  },

  async actualizar(id: string, payload: ActualizarCiudadanoPayload): Promise<CiudadanoAdmin> {
    const { data } = await apiClient.put<{ data: CiudadanoAdmin }>(`${BASE}/${id}`, payload);
    return data.data;
  },

  async resetPassword(id: string, payload: ResetPasswordCiudadanoPayload): Promise<void> {
    await apiClient.post(`${BASE}/${id}/reset-password`, payload);
  },

  async cambiarEstado(id: string, activo: boolean): Promise<CiudadanoAdmin> {
    const { data } = await apiClient.patch<{ data: CiudadanoAdmin }>(`${BASE}/${id}/estado`, {
      activo,
    });
    return data.data;
  },
};
