/** Tipos principales de la plantilla (columna MAIN TYPE). Se usan tal cual vienen de la hoja. */
export const TIPO_INGRESO = 'INCOME';
export const TIPO_GASTO = 'EXPENSES';
export const TIPO_AHORRO = 'SAVINGS/INVESTMENTS';
export const TIPO_DEUDA = 'DEBTS';

/** Una subcategoría del presupuesto con lo presupuestado y lo real del mes consultado. */
export interface Sub {
  tipo: string;
  categoria: string;
  subcategoria: string;
  /** Presupuesto del mes consultado. */
  presupuesto: number;
  /** Suma de movimientos del mes consultado. */
  real: number;
  /** "Fixed" | "Variable" | "" */
  tipoGasto: string;
  /** Día del mes en que se paga (1–31) o null si no es un pago programado. */
  diaPago: number | null;
  /** Presupuesto y real del mes siguiente (null si cae en otro archivo/año). */
  presupuestoSig: number | null;
  realSig: number | null;
}

export interface Mov {
  /** Id de la captura hecha desde la app; null si se capturó a mano en la hoja. */
  id: string | null;
  fila?: number;
  /** YYYY-MM-DD */
  fecha: string;
  monto: number;
  tipo: string;
  categoria: string;
  subcategoria: string;
  tarjeta: boolean;
  descripcion: string;
  quien?: string | null;
  /** Solo en el teléfono: todavía no sube a la hoja. */
  pendiente?: boolean;
}

export interface Resumen {
  anio: number;
  /** 1–12 */
  mes: number;
  quien: string;
  hojaUrl: string;
  /** Años que tienen archivo conectado. */
  anios?: number[];
  subs: Sub[];
  movimientos: Mov[];
  /** ISO de cuándo se generó. */
  generado: string;
}

export type Operacion =
  | { op: 'registrar'; mov: Mov }
  | { op: 'corregir'; mov: Mov }
  | { op: 'borrar'; id: string; anio: number };

export interface Pendiente {
  /** Identificador local de la operación en la cola. */
  clave: string;
  operacion: Operacion;
  intentos: number;
  /** Último error que no se pudo resolver solo (p. ej. categoría que ya no existe). */
  error?: string;
}

export interface Config {
  url: string;
  codigo: string;
}

export function claveSub(tipo: string, categoria: string, subcategoria: string): string {
  return `${tipo}|${categoria}|${subcategoria}`;
}
