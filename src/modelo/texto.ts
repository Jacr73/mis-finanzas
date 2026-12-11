import { TIPO_AHORRO, TIPO_DEUDA, TIPO_GASTO, TIPO_INGRESO } from '../tipos';

const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const fmtSin = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });

export function dinero(n: number): string {
  return Number.isInteger(n) ? fmtSin.format(n) : fmt.format(n);
}

export function redondear(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Convierte lo que se teclea ("1,250.50", "1250,5") a número; NaN si no es válido. */
export function leerMonto(texto: string): number {
  const t = texto.trim().replace(/\s|\$/g, '');
  if (!t) return NaN;
  let limpio = t;
  if (t.includes(',') && t.includes('.')) limpio = t.replace(/,/g, '');
  else if (t.includes(',')) {
    const dec = t.length - t.lastIndexOf(',') - 1;
    limpio = dec === 3 ? t.replace(/,/g, '') : t.replace(',', '.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return NaN;
  return redondear(Number(limpio));
}

/** "SERVICIO LUZ " → "Servicio luz" (solo para mostrar; a la hoja se manda el nombre original). */
const FIJAS: Record<string, string> = {
  'MAIN INCOME': 'Ingreso principal',
  'SIDE INCOME': 'Ingreso extra',
  SAVINGS: 'Ahorro',
  INVESTMENTS: 'Inversiones',
  LOANS: 'Préstamos',
  'CREDIT CARDS': 'Tarjetas de crédito',
};

export function bonito(nombre: string): string {
  const t = nombre.trim().replace(/\s+/g, ' ');
  if (!t) return '';
  // Categorías que la plantilla trae en inglés y no deja renombrar.
  if (FIJAS[t.toUpperCase()]) return FIJAS[t.toUpperCase()];
  if (t !== t.toUpperCase()) return t;
  const min = t.toLowerCase();
  return min.charAt(0).toUpperCase() + min.slice(1);
}

export function nombreTipo(tipo: string): string {
  switch (tipo.trim().toUpperCase()) {
    case TIPO_INGRESO: return 'Ingreso';
    case TIPO_GASTO: return 'Gasto';
    case TIPO_AHORRO: return 'Ahorro';
    case TIPO_DEUDA: return 'Deuda';
    default: return bonito(tipo);
  }
}

export function nombreTipoPlural(tipo: string): string {
  switch (tipo.trim().toUpperCase()) {
    case TIPO_INGRESO: return 'Ingresos';
    case TIPO_GASTO: return 'Gastos';
    case TIPO_AHORRO: return 'Ahorro';
    case TIPO_DEUDA: return 'Deudas';
    default: return bonito(tipo);
  }
}

export function esIngreso(tipo: string): boolean {
  return tipo.trim().toUpperCase() === TIPO_INGRESO;
}

export function esGasto(tipo: string): boolean {
  return tipo.trim().toUpperCase() === TIPO_GASTO;
}
