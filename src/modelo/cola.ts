import type { Mov, Operacion, Pendiente, Resumen, Sub } from '../tipos';
import { claveSub } from '../tipos';
import { mesSiguiente, partes } from './fechas';
import { redondear } from './texto';

/**
 * Agrega una operación a la cola de pendientes, compactando cuando se puede:
 * - corregir algo que todavía no sube → se reemplaza el registro pendiente;
 * - borrar algo que todavía no sube → se quita de la cola y no se manda nada.
 */
export function encolar(cola: Pendiente[], operacion: Operacion, clave: string): Pendiente[] {
  const idDe = (o: Operacion) => (o.op === 'borrar' ? o.id : o.mov.id);
  const id = idDe(operacion);
  const previas = cola.filter((p) => idDe(p.operacion) === id);
  const resto = cola.filter((p) => idDe(p.operacion) !== id);
  const registroPendiente = previas.find((p) => p.operacion.op === 'registrar');

  if (operacion.op === 'borrar') {
    if (registroPendiente) return resto;
    return [...resto, { clave, operacion, intentos: 0 }];
  }

  if (operacion.op === 'corregir' && registroPendiente) {
    return [...resto, { clave, operacion: { op: 'registrar', mov: operacion.mov }, intentos: 0 }];
  }

  // registrar, o corregir algo que ya está en la hoja (la última corrección gana)
  return [...resto, { clave, operacion, intentos: 0 }];
}

function sumar(subs: Sub[], mov: Mov, signo: 1 | -1, anio: number, mes: number): Sub[] {
  const f = partes(mov.fecha);
  const sig = mesSiguiente(anio, mes);
  const enMes = f.anio === anio && f.mes === mes;
  const enSig = f.anio === sig.anio && f.mes === sig.mes;
  if (!enMes && !enSig) return subs;
  const clave = claveSub(mov.tipo, mov.categoria, mov.subcategoria);
  return subs.map((s) => {
    if (claveSub(s.tipo, s.categoria, s.subcategoria) !== clave) return s;
    if (enMes) return { ...s, real: redondear(s.real + signo * mov.monto) };
    return s.realSig == null ? s : { ...s, realSig: redondear(s.realSig + signo * mov.monto) };
  });
}

/**
 * Devuelve el resumen como se verá cuando suban los pendientes, para que lo
 * capturado sin conexión se refleje de inmediato en pagos y presupuesto.
 */
export function conPendientes(resumen: Resumen, cola: Pendiente[]): Resumen {
  let subs = resumen.subs;
  let movimientos = resumen.movimientos;
  const { anio, mes } = resumen;
  const delMes = (m: Mov) => {
    const f = partes(m.fecha);
    return f.anio === anio && f.mes === mes;
  };

  for (const { operacion } of cola) {
    if (operacion.op === 'registrar') {
      const mov = { ...operacion.mov, pendiente: true };
      if (movimientos.some((m) => m.id === mov.id)) continue; // ya subió y está en el resumen
      subs = sumar(subs, mov, 1, anio, mes);
      if (delMes(mov)) movimientos = [...movimientos, mov];
    } else if (operacion.op === 'corregir') {
      const mov = { ...operacion.mov, pendiente: true };
      const anterior = movimientos.find((m) => m.id === mov.id);
      if (anterior) subs = sumar(subs, anterior, -1, anio, mes);
      subs = sumar(subs, mov, 1, anio, mes);
      movimientos = movimientos.filter((m) => m.id !== mov.id);
      if (delMes(mov)) movimientos = [...movimientos, mov];
    } else {
      const anterior = movimientos.find((m) => m.id === operacion.id);
      if (anterior) subs = sumar(subs, anterior, -1, anio, mes);
      movimientos = movimientos.filter((m) => m.id !== operacion.id);
    }
  }

  return { ...resumen, subs, movimientos };
}

/** Movimientos del más reciente al más antiguo. */
export function ordenarMovs(movs: Mov[]): Mov[] {
  return [...movs].sort(
    (a, b) => b.fecha.localeCompare(a.fecha) || (b.fila ?? 1e9) - (a.fila ?? 1e9),
  );
}
