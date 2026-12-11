/** Fechas como texto YYYY-MM-DD para no depender de zonas horarias. */

export function iso(anio: number, mes: number, dia: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function partes(fecha: string): { anio: number; mes: number; dia: number } {
  const [a, m, d] = fecha.split('-').map(Number);
  return { anio: a, mes: m, dia: d };
}

export function hoyLocal(ahora: Date = new Date()): string {
  return iso(ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate());
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

function aUTC(fecha: string): Date {
  const { anio, mes, dia } = partes(fecha);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

function deUTC(d: Date): string {
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function sumarDias(fecha: string, dias: number): string {
  const d = aUTC(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return deUTC(d);
}

/** Domingo que cierra la semana (lunes a domingo) de la fecha dada. */
export function finDeSemana(fecha: string): string {
  const dow = aUTC(fecha).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, dow === 0 ? 0 : 7 - dow);
}

export function mesSiguiente(anio: number, mes: number): { anio: number; mes: number } {
  return mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 };
}

export function mesAnterior(anio: number, mes: number): { anio: number; mes: number } {
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}

/**
 * Mes en el que abre la app: el de hoy, o el más cercano que tenga archivo
 * (enero del primer año si todavía no empieza; diciembre del último si ya pasó).
 */
export function mesDeInicio(hoy: string, anios: number[]): { anio: number; mes: number } {
  const h = partes(hoy);
  if (anios.length === 0 || anios.includes(h.anio)) return { anio: h.anio, mes: h.mes };
  const min = Math.min(...anios);
  const max = Math.max(...anios);
  if (h.anio < min) return { anio: min, mes: 1 };
  if (h.anio > max) return { anio: max, mes: 12 };
  const despues = anios.filter((a) => a > h.anio);
  return { anio: Math.min(...despues), mes: 1 };
}

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function nombreMes(mes: number): string {
  return MESES[mes - 1] ?? '';
}

/** "vie 12 dic" */
export function fechaCorta(fecha: string): string {
  const { mes, dia } = partes(fecha);
  return `${DIAS[aUTC(fecha).getUTCDay()]} ${dia} ${nombreMes(mes).slice(0, 3)}`;
}
