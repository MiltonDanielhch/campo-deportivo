export interface AsociacionResumen {
  id: string;
  nombre: string;
  tipo?: string | null;
  convenio_numero?: string | null;
  convenio_hasta?: string | null;
  vigente?: boolean;
}

export interface CiudadanoAdmin {
  id: string;
  ci: string;
  nombre_completo: string;
  telefono: string | null;
  activo: boolean;
  debe_cambiar_password: boolean;
  es_asociacion: boolean;
  asociacion_id: string | null;
  asociacion: AsociacionResumen | null;
  creado_en: string | null;
}

export interface CrearCiudadanoPayload {
  ci: string;
  nombre_completo: string;
  telefono?: string | null;
  password: string;
  asociacion_id?: string | null;
  forzar_cambio_password?: boolean;
}

export interface ActualizarCiudadanoPayload {
  ci?: string;
  nombre_completo?: string;
  telefono?: string | null;
  asociacion_id?: string | null;
}

export interface ResetPasswordCiudadanoPayload {
  password: string;
  password_confirmation: string;
  forzar_cambio?: boolean;
}

export interface ListarCiudadanosParams {
  buscar?: string;
  estado?: 'todos' | 'activos' | 'inactivos';
  vinculo?: 'todos' | 'con_asociacion' | 'sin_asociacion';
  asociacion_id?: string;
  page?: number;
  per_page?: number;
}

export interface PaginatedCiudadanosResponse {
  data: CiudadanoAdmin[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}
