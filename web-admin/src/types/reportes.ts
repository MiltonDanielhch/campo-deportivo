export interface IngresoPorCampo {
  campo_id: string;
  campo_nombre: string;
  campo_codigo: string;
  total_ingresos: number;
  total_reservas: number;
}

export interface IngresosResponse {
  data: IngresoPorCampo[];
  meta: {
    desde: string;
    hasta: string;
    total_general: number;
    nota: string;
  };
}

export interface HoraPico {
  hora: number;
  total_reservas: number;
}

export interface HorasPicoResponse {
  data: HoraPico[];
  meta: {
    desde: string;
    hasta: string;
    hora_pico: number | null;
    total_reservas: number;
    nota: string;
  };
}

export interface ClienteFrecuente {
  clave_agrupacion: string;
  nombre_mas_reciente: string;
  total_reservas: number;
  monto_total_gastado: number;
}

export interface ClientesFrecuentesResponse {
  data: ClienteFrecuente[];
  meta: {
    desde: string;
    hasta: string;
    total_clientes: number;
    nota: string;
  };
}

export interface DepositanteInfo {
  nombre: string | null;
  ci_nit: string | null;
  telefono: string | null;
}

export interface ItemReporteEconomico {
  id: string;
  codigo_seguimiento: string;
  estado: string;
  codigo_liquidacion: string | null;
  referencia_recaudaciones: string | null;
  servicios_cod: string[];
  servicios_cod_texto: string;
  dependencia: string;
  cantidad_franjas: number;
  monto_total: number;
  monto_confirmado: number | null;
  monto_liquidacion: number;
  nro_boleta: string | null;
  registrado_por: string;
  fecha_deposito: string | null;
  creado_en: string | null;
  tipo_pago: string;
  depositante: DepositanteInfo;
  ip_cobrador: string | null;
}

export interface ReporteEconomicoFiltros {
  desde: string;
  hasta: string;
  campoId?: string;
  estado?: string;
  todosEstados?: boolean;
  buscar?: string;
}

export interface ReporteEconomicoResponse {
  data: ItemReporteEconomico[];
  meta: {
    desde: string;
    hasta: string;
    resumen: {
      cantidad_registros: number;
      monto_total_liquidado: number;
    };
    nota: string;
  };
}
