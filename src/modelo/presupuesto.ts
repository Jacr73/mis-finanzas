import type { Sub } from '../tipos';
import { esIngreso, redondear } from './texto';

export type Semaforo = 'verde' | 'ambar' | 'rojo' | 'neutro';

export interface Avance {
  nombre: string;
  presupuesto: number;
  real: number;
  /** 0–1 (se corta en 1 para dibujar la barra). */
  fraccion: number;
  semaforo: Semaforo;
}

export interface AvanceCategoria extends Avance {
  subs: Avance[];
}

export interface AvanceTipo extends Avance {
  tipo: string;
  categorias: AvanceCategoria[];
}

function semaforo(tipo: string, presupuesto: number, real: number): Semaforo {
  if (esIngreso(tipo)) return 'neutro';
  if (presupuesto <= 0) return real > 0 ? 'rojo' : 'neutro';
  const uso = real / presupuesto;
  if (uso > 1.0001) return 'rojo';
  // Justo en el presupuesto (p. ej. la renta ya pagada) no es una alerta.
  if (uso >= 0.8 && uso < 0.9999) return 'ambar';
  return 'verde';
}

function avance(tipo: string, nombre: string, presupuesto: number, real: number): Avance {
  const p = redondear(presupuesto);
  const r = redondear(real);
  return {
    nombre,
    presupuesto: p,
    real: r,
    fraccion: p > 0 ? Math.min(1, r / p) : r > 0 ? 1 : 0,
    semaforo: semaforo(tipo, p, r),
  };
}

/** Presupuestado vs real, agrupado tipo → categoría → subcategoría, en el orden de la hoja. */
export function avancePorTipo(subs: Sub[]): AvanceTipo[] {
  const tipos: { tipo: string; cats: { nombre: string; subs: Sub[] }[] }[] = [];
  for (const s of subs) {
    let t = tipos.find((x) => x.tipo === s.tipo);
    if (!t) tipos.push((t = { tipo: s.tipo, cats: [] }));
    let c = t.cats.find((x) => x.nombre === s.categoria);
    if (!c) t.cats.push((c = { nombre: s.categoria, subs: [] }));
    c.subs.push(s);
  }

  return tipos.map((t) => {
    const categorias = t.cats.map((c) => {
      const detalle = c.subs
        .filter((s) => s.presupuesto > 0 || s.real > 0)
        .map((s) => avance(t.tipo, s.subcategoria, s.presupuesto, s.real));
      const p = c.subs.reduce((a, s) => a + s.presupuesto, 0);
      const r = c.subs.reduce((a, s) => a + s.real, 0);
      return { ...avance(t.tipo, c.nombre, p, r), subs: detalle };
    });
    const p = categorias.reduce((a, c) => a + c.presupuesto, 0);
    const r = categorias.reduce((a, c) => a + c.real, 0);
    return { ...avance(t.tipo, t.tipo, p, r), tipo: t.tipo, categorias };
  });
}

export interface Totales {
  ingresos: number;
  salidas: number;
  balance: number;
  ingresosPresupuesto: number;
  salidasPresupuesto: number;
}

/** Ingresos contra todo lo que sale (gastos, ahorro y deudas). */
export function totales(subs: Sub[]): Totales {
  let ingresos = 0, salidas = 0, ip = 0, sp = 0;
  for (const s of subs) {
    if (esIngreso(s.tipo)) { ingresos += s.real; ip += s.presupuesto; }
    else { salidas += s.real; sp += s.presupuesto; }
  }
  return {
    ingresos: redondear(ingresos),
    salidas: redondear(salidas),
    balance: redondear(ingresos - salidas),
    ingresosPresupuesto: redondear(ip),
    salidasPresupuesto: redondear(sp),
  };
}
