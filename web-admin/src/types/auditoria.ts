export type OrigenAuditoria = 'sireb' | 'pagos' | 'ibare' | 'web_admin' | 'mobile_app' | 'job' | string;
export type NivelAuditoria = 'info' | 'warning' | 'error' | string;

export interface RegistroAuditoria {
  id: string;
  tabla: string;
  registro_id: string | null;
  accion: string;
  origen: OrigenAuditoria | null;
  nivel: NivelAuditoria | null;
  usuario_id: string | null;
  actor_tipo: string | null;
  actor_nombre: string | null;
  datos_anteriores: Record<string, unknown> | null;
  datos_nuevos: Record<string, unknown> | null;
  ip: string | null;
  request_id: string | null;
  fecha: string;
}

export interface FiltrosAuditoria {
  tabla?: string;
  registro_id?: string;
  accion?: string;
  origen?: string;
  nivel?: string;
  actor_tipo?: string;
  request_id?: string;
  desde?: string;
  hasta?: string;
  page?: number;
  per_page?: number;
}

export interface PaginacionAuditoria {
  current_page: number;
  data: RegistroAuditoria[];
  first_page_url: string | null;
  from: number | null;
  last_page: number;
  last_page_url: string | null;
  next_page_url: string | null;
  path: string;
  per_page: number;
  prev_page_url: string | null;
  to: number | null;
  total: number;
}
