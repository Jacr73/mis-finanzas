import type { Sub } from '../tipos';
import { diasDelMes, finDeSemana, iso, mesSiguiente, sumarDias } from './fechas';
import { esIngreso, redondear } from './texto';

export type Grupo = 'atrasados' | 'semana' | 'proxima' | 'resto' | 'pagados';

export interface Pago {
  sub: Sub;
  /** Fecha de pago YYYY-MM-DD. */
  fecha: string;
  /** Lo presupuestado para ese pago. */
  debe: number;
  pagado: number;
  /** Lo que falta para completar lo presupuestado (0 si ya se cubrió). */
  falta: number;
  grupo: Grupo;
  /** Vence exactamente hoy. */
  esHoy: boolean;
}

export const ORDEN_GRUPOS: Grupo[] = ['atrasados', 'semana', 'proxima', 'resto', 'pagados'];

export const TITULO_GRUPO: Record<Grupo, string> = {
  atrasados: 'Atrasados',
  semana: 'Esta semana',
  proxima: 'Próxima semana',
  resto: 'Más adelante',
  pagados: 'Ya pagados',
};

function fechaDePago(anio: number, mes: number, dia: number): string {
  return iso(anio, mes, Math.min(dia, diasDelMes(anio, mes)));
}

function clasificar(fecha: string, debe: number, pagado: number, hoy: string): Grupo {
  // Un pago parcial sigue pendiente hasta cubrir lo presupuestado.
  // (La hoja lo marca PAID con cualquier movimiento; aquí se pide el monto completo.)
  if (pagado > 0 && pagado >= debe - 0.005) return 'pagados';
  if (fecha < hoy) return 'atrasados';
  const finSemana = finDeSemana(hoy);
  if (fecha <= finSemana) return 'semana';
  if (fecha <= sumarDias(finSemana, 7)) return 'proxima';
  return 'resto';
}

function armar(sub: Sub, fecha: string, debe: number, pagado: number, hoy: string): Pago {
  return {
    sub,
    fecha,
    debe,
    pagado,
    falta: redondear(Math.max(0, debe - pagado)),
    grupo: clasificar(fecha, debe, pagado, hoy),
    esHoy: fecha === hoy,
  };
}

/**
 * Pagos programados del mes (subcategorías con día de pago), más los del mes
 * siguiente que caen de aquí al final de la próxima semana, para que una semana
 * que cruza de mes no deje pagos fuera.
 * Los renglones sin presupuesto y sin movimientos se omiten.
 */
export function pagosDelMes(subs: Sub[], anio: number, mes: number, hoy: string): Pago[] {
  const pagos: Pago[] = [];
  const limite = sumarDias(finDeSemana(hoy), 7);
  const sig = mesSiguiente(anio, mes);

  for (const sub of subs) {
    if (sub.diaPago == null || esIngreso(sub.tipo)) continue;

    if (sub.presupuesto > 0 || sub.real > 0) {
      pagos.push(armar(sub, fechaDePago(anio, mes, sub.diaPago), sub.presupuesto, sub.real, hoy));
    }

    if (sub.presupuestoSig != null && sub.presupuestoSig > 0) {
      const fecha = fechaDePago(sig.anio, sig.mes, sub.diaPago);
      if (fecha >= hoy && fecha <= limite) {
        pagos.push(armar(sub, fecha, sub.presupuestoSig, sub.realSig ?? 0, hoy));
      }
    }
  }

  return pagos.sort((a, b) => a.fecha.localeCompare(b.fecha) || b.debe - a.debe);
}

export function agrupar(pagos: Pago[]): Record<Grupo, Pago[]> {
  const grupos: Record<Grupo, Pago[]> = { atrasados: [], semana: [], proxima: [], resto: [], pagados: [] };
  for (const p of pagos) grupos[p.grupo].push(p);
  return grupos;
}

/** Lo que falta por pagar de una lista (los parciales cuentan solo por su resto). */
export function totalFalta(pagos: Pago[]): number {
  return redondear(pagos.reduce((s, p) => s + (p.grupo === 'pagados' ? 0 : p.falta), 0));
}
