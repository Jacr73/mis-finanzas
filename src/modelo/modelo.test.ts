import { describe, expect, it } from 'vitest';
import type { Mov, Pendiente, Resumen, Sub } from '../tipos';
import { finDeSemana, sumarDias, diasDelMes, fechaCorta, mesDeInicio } from './fechas';
import { agrupar, pagosDelMes, totalFalta } from './pagos';
import { avancePorTipo, totales } from './presupuesto';
import { conPendientes, encolar, ordenarMovs } from './cola';
import { bonito, leerMonto } from './texto';
import { leerConfig } from '../api';

function sub(p: Partial<Sub> & { subcategoria: string }): Sub {
  return {
    tipo: 'EXPENSES', categoria: 'HOGAR', presupuesto: 0, real: 0, tipoGasto: 'Fixed',
    diaPago: null, presupuestoSig: null, realSig: null, ...p,
  };
}

function mov(p: Partial<Mov> & { id: string }): Mov {
  return {
    fecha: '2026-12-10', monto: 100, tipo: 'EXPENSES', categoria: 'HOGAR', subcategoria: 'RENTA',
    tarjeta: false, descripcion: '', ...p,
  };
}

describe('fechas', () => {
  it('la semana cierra en domingo', () => {
    expect(finDeSemana('2026-12-11')).toBe('2026-12-13'); // viernes → domingo
    expect(finDeSemana('2026-12-13')).toBe('2026-12-13'); // domingo
    expect(finDeSemana('2026-12-14')).toBe('2026-12-20'); // lunes
  });
  it('suma días cruzando mes y año', () => {
    expect(sumarDias('2026-12-28', 7)).toBe('2027-01-04');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('días del mes', () => {
    expect(diasDelMes(2026, 2)).toBe(28);
    expect(diasDelMes(2028, 2)).toBe(29);
    expect(diasDelMes(2026, 12)).toBe(31);
  });
  it('fecha corta en español', () => {
    expect(fechaCorta('2026-12-11')).toBe('vie 11 dic');
  });
  it('la app abre en el mes de hoy o en el más cercano con hoja conectada', () => {
    expect(mesDeInicio('2026-12-11', [])).toEqual({ anio: 2026, mes: 12 });
    expect(mesDeInicio('2026-12-11', [2026, 2027])).toEqual({ anio: 2026, mes: 12 });
    expect(mesDeInicio('2026-12-11', [2027])).toEqual({ anio: 2027, mes: 1 });
    expect(mesDeInicio('2027-03-02', [2027])).toEqual({ anio: 2027, mes: 3 });
    expect(mesDeInicio('2028-01-05', [2027])).toEqual({ anio: 2027, mes: 12 });
  });
});

describe('pagos del mes', () => {
  const hoy = '2026-12-11'; // viernes
  const subs: Sub[] = [
    sub({ subcategoria: 'NETFLIX', presupuesto: 100, diaPago: 1 }),
    sub({ subcategoria: 'LIVERPOOL', presupuesto: 5000, diaPago: 11 }),
    sub({ subcategoria: 'GIMNASIO', presupuesto: 650, diaPago: 13 }),
    sub({ subcategoria: 'RENTA', presupuesto: 7000, diaPago: 16 }),
    sub({ subcategoria: 'AGUA', presupuesto: 160, diaPago: 25 }),
    sub({ subcategoria: 'COLEGIATURA', presupuesto: 3500, real: 3500, diaPago: 4 }),
    sub({ subcategoria: 'DESPENSA', presupuesto: 9000, real: 1850, diaPago: 28 }),
    sub({ subcategoria: 'LAVADORA', presupuesto: 0, diaPago: 13 }),
    sub({ subcategoria: 'FARMACIA', presupuesto: 800, diaPago: null }),
    sub({ tipo: 'INCOME', categoria: 'MAIN INCOME', subcategoria: 'SUELDO', presupuesto: 40000, diaPago: 15 }),
  ];
  const g = agrupar(pagosDelMes(subs, 2026, 12, hoy));
  const nombres = (l: { sub: Sub }[]) => l.map((p) => p.sub.subcategoria);

  it('separa atrasados, esta semana, próxima, después y pagados', () => {
    expect(nombres(g.atrasados)).toEqual(['NETFLIX']);
    expect(nombres(g.semana)).toEqual(['LIVERPOOL', 'GIMNASIO']);
    expect(nombres(g.proxima)).toEqual(['RENTA']);
    expect(nombres(g.resto)).toEqual(['AGUA', 'DESPENSA']);
    expect(nombres(g.pagados)).toEqual(['COLEGIATURA']);
  });
  it('marca el que vence hoy', () => {
    expect(g.semana[0].esHoy).toBe(true);
    expect(g.semana[1].esHoy).toBe(false);
  });
  it('un pago parcial sigue pendiente y dice cuánto falta', () => {
    const despensa = g.resto.find((p) => p.sub.subcategoria === 'DESPENSA')!;
    expect(despensa.pagado).toBe(1850);
    expect(despensa.falta).toBe(7150);
    expect(g.pagados.find((p) => p.sub.subcategoria === 'COLEGIATURA')!.falta).toBe(0);
    expect(totalFalta(g.resto)).toBe(160 + 7150);
  });
  it('un parcial vencido queda en atrasados; al completarse o pasarse queda pagado', () => {
    const caso = (real: number) =>
      pagosDelMes([sub({ subcategoria: 'LUZ', presupuesto: 1000, real, diaPago: 5 })], 2026, 12, hoy)[0].grupo;
    expect(caso(400)).toBe('atrasados');
    expect(caso(1000)).toBe('pagados');
    expect(caso(1200)).toBe('pagados');
  });
  it('un gasto sin presupuesto pero con movimiento cuenta como pagado', () => {
    const p = pagosDelMes([sub({ subcategoria: 'GAS', presupuesto: 0, real: 300, diaPago: 5 })], 2026, 12, hoy);
    expect(p[0].grupo).toBe('pagados');
  });
  it('omite renglones sin presupuesto, sin día de pago e ingresos', () => {
    const todos = nombres(pagosDelMes(subs, 2026, 12, hoy));
    expect(todos).not.toContain('LAVADORA');
    expect(todos).not.toContain('FARMACIA');
    expect(todos).not.toContain('SUELDO');
  });
  it('el día 31 se ajusta a meses cortos', () => {
    const p = pagosDelMes([sub({ subcategoria: 'GAS', presupuesto: 300, diaPago: 31 })], 2026, 2, '2026-02-10');
    expect(p[0].fecha).toBe('2026-02-28');
  });
  it('una semana que cruza de mes trae los pagos del mes siguiente', () => {
    const s = [
      sub({ subcategoria: 'NETFLIX', presupuesto: 100, real: 100, diaPago: 1, presupuestoSig: 120, realSig: 0 }),
      sub({ subcategoria: 'RENTA', presupuesto: 7000, real: 7000, diaPago: 16, presupuestoSig: 7000, realSig: 0 }),
    ];
    const p = pagosDelMes(s, 2026, 11, '2026-11-27'); // viernes; la próxima semana llega al 6-dic
    const dic = p.filter((x) => x.fecha.startsWith('2026-12'));
    expect(dic.map((x) => [x.sub.subcategoria, x.fecha, x.debe, x.grupo])).toEqual([['NETFLIX', '2026-12-01', 120, 'proxima']]);
  });
  it('en un mes ya pasado todo lo no pagado queda atrasado', () => {
    const p = agrupar(pagosDelMes(subs, 2026, 12, '2027-01-15'));
    expect(p.semana).toHaveLength(0);
    expect(p.atrasados).toHaveLength(6);
  });
});

describe('presupuesto', () => {
  const subs: Sub[] = [
    sub({ tipo: 'INCOME', categoria: 'MAIN INCOME', subcategoria: 'SUELDO', presupuesto: 40000, real: 10000 }),
    sub({ subcategoria: 'RENTA', presupuesto: 7000, real: 7000 }),
    sub({ subcategoria: 'LUZ', presupuesto: 1000, real: 1300 }),
    sub({ categoria: 'SALUD', subcategoria: 'FARMACIA', presupuesto: 800, real: 100 }),
    sub({ categoria: 'ADICIONALES', subcategoria: 'SIN CATEGORIA', presupuesto: 0, real: 250 }),
    sub({ tipo: 'DEBTS', categoria: 'CREDIT CARDS', subcategoria: 'BANCO', presupuesto: 2000, real: 0 }),
  ];
  it('totales: ingresos contra todo lo que sale', () => {
    expect(totales(subs)).toEqual({
      ingresos: 10000, salidas: 8650, balance: 1350, ingresosPresupuesto: 40000, salidasPresupuesto: 10800,
    });
  });
  it('semáforo por categoría', () => {
    const gastos = avancePorTipo(subs).find((t) => t.tipo === 'EXPENSES')!;
    const por = Object.fromEntries(gastos.categorias.map((c) => [c.nombre, c]));
    expect(por.HOGAR.semaforo).toBe('rojo'); // 8300 de 8000
    expect(por.HOGAR.fraccion).toBe(1);
    expect(por.SALUD.semaforo).toBe('verde');
    expect(por.ADICIONALES.semaforo).toBe('rojo'); // gasto sin presupuesto
    expect(avancePorTipo(subs)[0].semaforo).toBe('neutro'); // ingresos
  });
  it('ámbar desde 80 %; justo en el presupuesto es verde', () => {
    const a = avancePorTipo([sub({ subcategoria: 'A', presupuesto: 1000, real: 800 })])[0].categorias[0];
    const b = avancePorTipo([sub({ subcategoria: 'B', presupuesto: 1000, real: 1000 })])[0].categorias[0];
    expect(a.semaforo).toBe('ambar');
    expect(b.semaforo).toBe('verde');
  });
});

describe('cola de pendientes', () => {
  const reg = (id: string, monto = 100): Pendiente['operacion'] => ({ op: 'registrar', mov: mov({ id, monto }) });

  it('corregir algo que no ha subido reemplaza el registro', () => {
    let cola = encolar([], reg('a1234567'), 'k1');
    cola = encolar(cola, { op: 'corregir', mov: mov({ id: 'a1234567', monto: 250 }) }, 'k2');
    expect(cola).toHaveLength(1);
    expect(cola[0].operacion).toMatchObject({ op: 'registrar', mov: { monto: 250 } });
  });
  it('borrar algo que no ha subido lo quita sin mandar nada', () => {
    let cola = encolar([], reg('a1234567'), 'k1');
    cola = encolar(cola, reg('b1234567'), 'k2');
    cola = encolar(cola, { op: 'borrar', id: 'a1234567', anio: 2026 }, 'k3');
    expect(cola.map((p) => p.clave)).toEqual(['k2']);
  });
  it('borrar o corregir algo que ya está en la hoja sí se manda, y la última corrección gana', () => {
    let cola = encolar([], { op: 'corregir', mov: mov({ id: 'c1234567', monto: 1 }) }, 'k1');
    cola = encolar(cola, { op: 'corregir', mov: mov({ id: 'c1234567', monto: 2 }) }, 'k2');
    expect(cola).toHaveLength(1);
    expect(cola[0].operacion).toMatchObject({ op: 'corregir', mov: { monto: 2 } });
    cola = encolar(cola, { op: 'borrar', id: 'c1234567', anio: 2026 }, 'k3');
    expect(cola.map((p) => p.operacion.op)).toEqual(['borrar']);
  });

  const base: Resumen = {
    anio: 2026, mes: 12, quien: 'Jorge', hojaUrl: '', generado: '',
    subs: [
      sub({ subcategoria: 'RENTA', presupuesto: 7000, real: 0, diaPago: 16, presupuestoSig: 7000, realSig: 0 }),
      sub({ subcategoria: 'LUZ', presupuesto: 1000, real: 400, diaPago: 15 }),
    ],
    movimientos: [mov({ id: 'luz00001', subcategoria: 'LUZ', monto: 400, fila: 3 })],
  };
  const p = (operacion: Pendiente['operacion']): Pendiente => ({ clave: 'k', operacion, intentos: 0 });

  it('lo capturado sin conexión se refleja en pagos y lista', () => {
    const r = conPendientes(base, [p(reg('rent0001', 7000))]);
    expect(r.subs[0].real).toBe(7000);
    expect(r.movimientos).toHaveLength(2);
    expect(r.movimientos[1].pendiente).toBe(true);
    expect(agrupar(pagosDelMes(r.subs, 2026, 12, '2026-12-11')).pagados.map((x) => x.sub.subcategoria)).toEqual(['RENTA']);
    expect(base.subs[0].real).toBe(0); // no modifica el original
  });
  it('no cuenta doble si el movimiento ya viene en el resumen', () => {
    const r = conPendientes(base, [p({ op: 'registrar', mov: mov({ id: 'luz00001', subcategoria: 'LUZ', monto: 400 }) })]);
    expect(r.subs[1].real).toBe(400);
    expect(r.movimientos).toHaveLength(1);
  });
  it('corregir mueve el monto de una subcategoría a otra', () => {
    const r = conPendientes(base, [p({ op: 'corregir', mov: mov({ id: 'luz00001', subcategoria: 'RENTA', monto: 500 }) })]);
    expect(r.subs[1].real).toBe(0);
    expect(r.subs[0].real).toBe(500);
  });
  it('borrar resta y quita de la lista', () => {
    const r = conPendientes(base, [p({ op: 'borrar', id: 'luz00001', anio: 2026 })]);
    expect(r.subs[1].real).toBe(0);
    expect(r.movimientos).toHaveLength(0);
  });
  it('un movimiento con fecha del mes siguiente suma al real del mes siguiente', () => {
    const r = conPendientes(base, [p({ op: 'registrar', mov: mov({ id: 'ene00001', fecha: '2027-01-02', monto: 7000 }) })]);
    expect(r.subs[0].real).toBe(0);
    expect(r.subs[0].realSig).toBe(7000);
    expect(r.movimientos).toHaveLength(1);
  });
  it('ordena del más reciente al más antiguo', () => {
    const o = ordenarMovs([
      mov({ id: 'a', fecha: '2026-12-01', fila: 3 }),
      mov({ id: 'b', fecha: '2026-12-10', fila: 4 }),
      mov({ id: 'c', fecha: '2026-12-10', fila: 9 }),
      mov({ id: 'd', fecha: '2026-12-10' }),
    ]);
    expect(o.map((m) => m.id)).toEqual(['d', 'c', 'b', 'a']);
  });
});

describe('texto', () => {
  it('lee montos tecleados', () => {
    expect(leerMonto('350')).toBe(350);
    expect(leerMonto('1,250.50')).toBe(1250.5);
    expect(leerMonto('1250,5')).toBe(1250.5);
    expect(leerMonto('$ 2,100')).toBe(2100);
    expect(leerMonto('12.345')).toBeNaN();
    expect(leerMonto('abc')).toBeNaN();
    expect(leerMonto('')).toBeNaN();
    expect(leerMonto('-5')).toBeNaN();
  });
  it('muestra los nombres de la hoja de forma legible sin cambiarlos', () => {
    expect(bonito('SERVICIO LUZ ')).toBe('Servicio luz');
    expect(bonito(' BIZTA 5 % ')).toBe('Bizta 5 %');
    expect(bonito('Ya Mixto')).toBe('Ya Mixto');
  });
});

describe('código de conexión', () => {
  const url = 'https://script.google.com/macros/s/AKfycbx_abc-123/exec';
  it('acepta dirección#código', () => {
    expect(leerConfig(`  ${url}#0123456789abcdef0123456789abcdef \n`)).toEqual({ url, codigo: '0123456789abcdef0123456789abcdef' });
  });
  it('rechaza códigos incompletos u otras direcciones', () => {
    expect(leerConfig(url)).toBeNull();
    expect(leerConfig(`${url}#corto`)).toBeNull();
    expect(leerConfig('https://ejemplo.com/exec#0123456789abcdef0123456789abcdef')).toBeNull();
  });
  it('acepta el modo de ejemplo', () => {
    expect(leerConfig('Demo')).toEqual({ url: '', codigo: 'demo' });
  });
});
