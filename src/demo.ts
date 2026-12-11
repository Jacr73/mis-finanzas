/**
 * Servidor de mentiras para el modo "demo": mismos mensajes que el script de
 * Google, pero con datos de ejemplo guardados en el teléfono. Sirve para probar
 * la app sin tocar ninguna hoja.
 */
import type { Mov, Resumen, Sub } from './tipos';
import { claveSub } from './tipos';
import { hoyLocal, iso, partes } from './modelo/fechas';
import { redondear } from './modelo/texto';

const LLAVE = 'finanzas.demo.movs';

type Fila = [tipo: string, categoria: string, subcategoria: string, presupuesto: number, tipoGasto: string, dia: number | null];

const PRESUPUESTO: Fila[] = [
  ['INCOME', 'MAIN INCOME', 'SUELDO', 40000, '', null],
  ['INCOME', 'SIDE INCOME', 'OTROS', 3000, '', null],
  ['EXPENSES', 'HOGAR', 'DESPENSA', 9000, 'Variable', 28],
  ['EXPENSES', 'HOGAR', 'RENTA', 7000, 'Fixed', 16],
  ['EXPENSES', 'HOGAR', 'SERVICIO LUZ', 1200, 'Variable', 15],
  ['EXPENSES', 'HOGAR', 'SERVICIO AGUA', 180, 'Variable', 25],
  ['EXPENSES', 'HOGAR', 'INTERNET', 630, 'Fixed', 15],
  ['EXPENSES', 'HOGAR', 'CELULARES', 550, 'Fixed', 20],
  ['EXPENSES', 'SALUD', 'FARMACIA', 800, 'Variable', null],
  ['EXPENSES', 'SALUD', 'GIMNASIO', 650, 'Fixed', 7],
  ['EXPENSES', 'TRANSPORTE', 'GASOLINA', 4000, 'Variable', 28],
  ['EXPENSES', 'EDUCACION', 'COLEGIATURA', 3500, 'Fixed', 4],
  ['EXPENSES', 'ADICIONALES', 'FAMILIA', 2000, 'Variable', null],
  ['EXPENSES', 'ADICIONALES', 'SIN CATEGORIA', 0, 'Variable', null],
  ['SAVINGS/INVESTMENTS', 'SAVINGS', 'GUARDADO', 2000, '', null],
  ['DEBTS', 'CREDIT CARDS', 'TARJETA BANCO', 2500, '', 26],
  ['DEBTS', 'CREDIT CARDS', 'TIENDA DEPARTAMENTAL', 1500, '', 11],
];

function semilla(): Mov[] {
  const { anio, mes } = partes(hoyLocal());
  const m = (id: string, dia: number, monto: number, f: Fila, descripcion: string): Mov => ({
    id, fecha: iso(anio, mes, dia), monto, tipo: f[0], categoria: f[1], subcategoria: f[2], tarjeta: false, descripcion, quien: 'Demo',
  });
  return [
    m('demo-0001', 1, 10000, PRESUPUESTO[0], 'Sueldo semana 1'),
    m('demo-0002', 2, 1850, PRESUPUESTO[2], 'Mandado'),
    m('demo-0003', 4, 3500, PRESUPUESTO[11], 'Colegiatura'),
    m('demo-0004', 5, 600, PRESUPUESTO[10], 'Gasolina'),
  ];
}

function leer(): Mov[] {
  try {
    const t = localStorage.getItem(LLAVE);
    if (t) return JSON.parse(t) as Mov[];
  } catch { /* se regenera abajo */ }
  const s = semilla();
  guardar(s);
  return s;
}

function guardar(movs: Mov[]): void {
  localStorage.setItem(LLAVE, JSON.stringify(movs));
}

export function demoReiniciar(): void {
  localStorage.removeItem(LLAVE);
}

function resumen(anio: number, mes: number): Resumen {
  const movs = leer();
  const suma = (a: number, me: number) => {
    const s: Record<string, number> = {};
    for (const x of movs) {
      const f = partes(x.fecha);
      if (f.anio === a && f.mes === me) {
        const k = claveSub(x.tipo, x.categoria, x.subcategoria);
        s[k] = redondear((s[k] ?? 0) + x.monto);
      }
    }
    return s;
  };
  const reales = suma(anio, mes);
  const sig = mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 };
  const realesSig = suma(sig.anio, sig.mes);
  const subs: Sub[] = PRESUPUESTO.map(([tipo, categoria, subcategoria, presupuesto, tipoGasto, diaPago]) => {
    const k = claveSub(tipo, categoria, subcategoria);
    return { tipo, categoria, subcategoria, presupuesto, real: reales[k] ?? 0, tipoGasto, diaPago, presupuestoSig: presupuesto, realSig: realesSig[k] ?? 0 };
  });
  return {
    anio, mes, quien: 'Demo', hojaUrl: '', subs,
    movimientos: movs.filter((x) => { const f = partes(x.fecha); return f.anio === anio && f.mes === mes; }).map((x, i) => ({ ...x, fila: i + 3 })),
    generado: new Date().toISOString(),
  };
}

export async function demoLlamar(cuerpo: Record<string, unknown>): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 250));
  const accion = cuerpo.accion as string;
  if (accion === 'resumen') return { ok: true, ...resumen(cuerpo.anio as number, cuerpo.mes as number) };
  const movs = leer();
  if (accion === 'registrar') {
    const mov = cuerpo.mov as Mov;
    if (!movs.some((x) => x.id === mov.id)) guardar([...movs, { ...mov, quien: 'Demo' }]);
  } else if (accion === 'corregir') {
    const mov = cuerpo.mov as Mov;
    guardar(movs.map((x) => (x.id === mov.id ? { ...mov, quien: 'Demo' } : x)));
  } else if (accion === 'borrar') {
    guardar(movs.filter((x) => x.id !== cuerpo.id));
  }
  return { ok: true };
}
