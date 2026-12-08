import apiClient from './apiClient';
import type {
  Alumno,
  AlumnoPayload,
  Asociacion,
  AsociacionListParams,
  AsociacionPayload,
  CiudadanoResumen,
  Paginated,
} from '@/types/asociaciones';

/**
 * Si apiClient es axios crudo, la respuesta trae { status, data, ... }.
 * Si tu apiClient ya desenvuelve el body en un interceptor, te llega directo el body.
 * Este unwrap maneja los dos casos para que no tengas que adivinar.
 */
function unwrap<T>(raw: unknown): T {
  if (typeof raw === 'object' && raw !== null && 'status' in raw && 'data' in raw) {
    return (raw as { data: T }).data;
  }

  return raw as T;
}

function buildAsociacionFormData(payload: Partial<AsociacionPayload>): FormData {
  const fd = new FormData();
  const entries: [string, string | null | undefined][] = [
    ['nit', payload.nit],
    ['nombre', payload.nombre],
    ['tipo', payload.tipo ?? ''],
    ['convenio_numero', payload.convenio_numero ?? ''],
    ['convenio_desde', payload.convenio_desde ?? ''],
    ['convenio_hasta', payload.convenio_hasta ?? ''],
    ['responsable_nombre', payload.responsable_nombre],
    ['responsable_ci', payload.responsable_ci],
    ['responsable_telefono', payload.responsable_telefono ?? ''],
  ];

  for (const [key, val] of entries) {
    if (val !== undefined) {
      fd.append(key, val ?? '');
    }
  }

  if (payload.convenio_pdf instanceof File) {
    fd.append('convenio_pdf', payload.convenio_pdf);
  }

  if (payload.eliminar_convenio_pdf) {
    fd.append('eliminar_convenio_pdf', '1');
  }

  return fd;
}

export const asociacionesService = {
  listar: async (params: AsociacionListParams = {}): Promise<Paginated<Asociacion>> => {
    const raw = await apiClient.get('/v1/asociaciones', { params });
    return unwrap<Paginated<Asociacion>>(raw);
  },

  crear: async (payload: AsociacionPayload): Promise<Asociacion> => {
    if (payload.convenio_pdf instanceof File) {
      const fd = buildAsociacionFormData(payload);
      const raw = await apiClient.post('/v1/asociaciones', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return unwrap<{ data: Asociacion }>(raw).data;
    }

    const { convenio_pdf: _p, eliminar_convenio_pdf: _e, ...jsonPayload } = payload;
    const raw = await apiClient.post('/v1/asociaciones', jsonPayload);
    return unwrap<{ data: Asociacion }>(raw).data;
  },

  actualizar: async (id: string, payload: Partial<AsociacionPayload>): Promise<Asociacion> => {
    if (payload.convenio_pdf instanceof File || payload.eliminar_convenio_pdf) {
      const fd = buildAsociacionFormData(payload);
      fd.append('_method', 'PUT');
      const raw = await apiClient.post(`/v1/asociaciones/${id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return unwrap<{ data: Asociacion }>(raw).data;
    }

    const { convenio_pdf: _p, eliminar_convenio_pdf: _e, ...jsonPayload } = payload;
    const raw = await apiClient.put(`/v1/asociaciones/${id}`, jsonPayload);
    return unwrap<{ data: Asociacion }>(raw).data;
  },

  obtenerPdfConvenioBlob: async (id: string): Promise<Blob> => {
    const res = await apiClient.get(`/v1/asociaciones/${id}/convenio`, {
      responseType: 'blob',
    });
    return unwrap<Blob>(res);
  },

  cambiarEstado: async (id: string, activo: boolean): Promise<Asociacion> => {
    const raw = await apiClient.patch(`/v1/asociaciones/${id}/estado`, { activo });
    return unwrap<{ data: Asociacion }>(raw).data;
  },

  /**
   * Pa' la ventanilla: "¿este CI es asociación vigente?".
   * El backend responde siempre 200 con { asociacion: Asociacion | null }.
   * El null no es error: significa "no es asociación".
   */
  porResponsable: async (ci: string): Promise<{ asociacion: Asociacion | null }> => {
    const raw = await apiClient.get(
      `/v1/admin/asociaciones/por-responsable/${encodeURIComponent(ci)}`,
    );

    return unwrap<{ asociacion: Asociacion | null }>(raw);
  },

  /**
   * Buscador de asociado pa' el autocompletado del pagador en ventanilla
   * (por CI o nombre del responsable, o nombre/NIT de la asociación). El
   * backend responde [] si la consulta tiene menos de 3 caracteres. Incluye
   * inactivas/sin convenio para que el operador vea su estado.
   */
  buscar: async (q: string): Promise<Asociacion[]> => {
    const raw = await apiClient.get('/v1/admin/asociaciones/buscar', {
      params: { q },
    });

    return unwrap<{ data: Asociacion[] }>(raw).data;
  },

  /**
   * [Fase 3] Alumnos ACTIVOS de una asociacion, pa' el multi-select de
   * ventanilla. Mismo unwrap que porResponsable (maneja apiClient crudo o
   * ya desenvuelto). Endpoint admin (role:admin_*), no publico: son datos de
   * terceros, potencialmente menores.
   */
  listarAlumnos: async (asociacionId: string): Promise<AlumnoVentanilla[]> => {
    const raw = await apiClient.get(`/v1/admin/asociaciones/${asociacionId}/alumnos`);
    return unwrap<{ data: AlumnoVentanilla[] }>(raw).data;
  },

  // ─── Fase 5: admin-fallback de alumnos ───
  listarAlumnosGestion: async (asociacionId: string): Promise<Alumno[]> => {
    const raw = await apiClient.get(
      `/v1/admin/asociaciones/${asociacionId}/alumnos/gestion`,
    );
    return unwrap<{ data: Alumno[] }>(raw).data;
  },

  crearAlumno: async (
    asociacionId: string,
    payload: AlumnoPayload,
  ): Promise<Alumno> => {
    const raw = await apiClient.post(
      `/v1/admin/asociaciones/${asociacionId}/alumnos`,
      payload,
    );
    return unwrap<{ data: Alumno }>(raw).data;
  },

  actualizarAlumno: async (
    asociacionId: string,
    alumnoId: string,
    payload: AlumnoPayload,
  ): Promise<Alumno> => {
    const raw = await apiClient.put(
      `/v1/admin/asociaciones/${asociacionId}/alumnos/${alumnoId}`,
      payload,
    );
    return unwrap<{ data: Alumno }>(raw).data;
  },

  cambiarEstadoAlumno: async (
    asociacionId: string,
    alumnoId: string,
    activo: boolean,
  ): Promise<Alumno> => {
    const raw = await apiClient.patch(
      `/v1/admin/asociaciones/${asociacionId}/alumnos/${alumnoId}/estado`,
      { activo },
    );
    return unwrap<{ data: Alumno }>(raw).data;
  },

  buscarCiudadanos: async (q: string): Promise<CiudadanoResumen[]> => {
    const raw = await apiClient.get('/v1/admin/asociaciones/buscar-ciudadanos', {
      params: { q },
    });

    return unwrap<{ data: CiudadanoResumen[] }>(raw).data;
  },
};

export interface AlumnoVentanilla {
  id: string;
  ci: string;
  nombre_completo: string;
}
