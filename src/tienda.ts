/** Estado de la app y sincronización con la hoja. */
import { useEffect, useState } from 'preact/hooks';
import type { Config, Mov, Operacion, Pendiente, Resumen } from './tipos';
import { ErrorApi, enviar, pedirResumen } from './api';
import {
  borrarResumenes, guardarAnios, guardarCola, guardarConfig, guardarResumen, leerAnios, leerCola,
  leerConfigGuardada, leerResumen, pedirPersistencia,
} from './almacen';
import { conPendientes, encolar } from './modelo/cola';
import { hoyLocal, mesAnterior, mesDeInicio, mesSiguiente, partes } from './modelo/fechas';

export type Vista = 'pagar' | 'mes' | 'movs' | 'ajustes';
export type Sync = 'ok' | 'ocupado' | 'sinred' | 'error';

export interface Prellenado {
  tipo: string;
  categoria: string;
  subcategoria: string;
  monto: number | null;
  titulo: string;
}

export type Form = { modo: 'nuevo'; pre?: Prellenado } | { modo: 'editar'; mov: Mov };

export interface Estado {
  config: Config | null;
  vista: Vista;
  anio: number;
  mes: number;
  /** Último resumen recibido de la hoja para el mes que se está viendo. */
  resumen: Resumen | null;
  cola: Pendiente[];
  sync: Sync;
  error: string | null;
  form: Form | null;
  aviso: string | null;
}

/** Mes en el que abre la app (el de hoy, o el más cercano que tenga archivo conectado). */
export function mesBase(): { anio: number; mes: number } {
  return mesDeInicio(hoyLocal(), leerAnios());
}

function inicial(): Estado {
  const config = leerConfigGuardada();
  const { anio, mes } = mesBase();
  return {
    config,
    vista: config ? 'pagar' : 'ajustes',
    anio,
    mes,
    resumen: leerResumen(anio, mes),
    cola: leerCola(),
    sync: 'ok',
    error: null,
    form: null,
    aviso: null,
  };
}

let estado: Estado = inicial();
const oyentes = new Set<() => void>();

function poner(p: Partial<Estado>): void {
  estado = { ...estado, ...p };
  oyentes.forEach((f) => f());
}

export function usarEstado(): Estado {
  const [, forzar] = useState(0);
  useEffect(() => {
    const o = () => forzar((n) => n + 1);
    oyentes.add(o);
    return () => {
      oyentes.delete(o);
    };
  }, []);
  return estado;
}

/** El resumen como se verá cuando suban los pendientes. */
export function resumenVisible(e: Estado): Resumen | null {
  return e.resumen ? conPendientes(e.resumen, e.cola) : null;
}

// ───────────────────────── navegación ─────────────────────────

export const irA = (vista: Vista): void => poner({ vista });
export const abrirNuevo = (pre?: Prellenado): void => poner({ form: { modo: 'nuevo', pre } });
export const abrirEditar = (mov: Mov): void => poner({ form: { modo: 'editar', mov } });
export const cerrarForm = (): void => poner({ form: null });

let relojAviso: ReturnType<typeof setTimeout> | undefined;
export function avisar(texto: string): void {
  clearTimeout(relojAviso);
  poner({ aviso: texto });
  relojAviso = setTimeout(() => poner({ aviso: null }), 3500);
}

function verMes(anio: number, mes: number): void {
  poner({ anio, mes, resumen: leerResumen(anio, mes) });
  void sincronizar();
}
export const mesPrevio = (): void => { const m = mesAnterior(estado.anio, estado.mes); verMes(m.anio, m.mes); };
export const mesProximo = (): void => { const m = mesSiguiente(estado.anio, estado.mes); verMes(m.anio, m.mes); };
export const mesActual = (): void => { const { anio, mes } = mesBase(); verMes(anio, mes); };

// ───────────────────────── conexión ─────────────────────────

export function conectar(config: Config): void {
  guardarConfig(config);
  borrarResumenes();
  guardarAnios([]);
  pedirPersistencia();
  const { anio, mes } = partes(hoyLocal());
  poner({ config, vista: 'pagar', anio, mes, resumen: null, sync: 'ok', error: null });
  void sincronizar();
}

export function desconectar(): void {
  guardarConfig(null);
  borrarResumenes();
  guardarAnios([]);
  guardarCola([]);
  poner({ config: null, resumen: null, cola: [], vista: 'ajustes', sync: 'ok', error: null });
}

// ───────────────────────── pendientes ─────────────────────────

/** Clave de la operación que se está enviando en este momento (no se debe compactar). */
let enVuelo: string | null = null;

function ponerCola(cola: Pendiente[]): void {
  guardarCola(cola);
  poner({ cola });
}

function nuevaClave(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const nuevoId = nuevaClave;

export function guardarOperacion(operacion: Operacion): void {
  const volando = estado.cola.filter((p) => p.clave === enVuelo);
  const resto = estado.cola.filter((p) => p.clave !== enVuelo);
  ponerCola([...volando, ...encolar(resto, operacion, nuevaClave())]);
  void sincronizar();
}

export function descartarPendiente(clave: string): void {
  ponerCola(estado.cola.filter((p) => p.clave !== clave));
}

/** Refleja en el resumen guardado una operación que ya subió, sin esperar a volver a bajarlo. */
function asentar(p: Pendiente): void {
  const id = p.operacion.op === 'borrar' ? p.operacion.id : p.operacion.mov.id;
  const asentarEn = (r: Resumen): Resumen => {
    const n = conPendientes(r, [p]);
    return { ...n, movimientos: n.movimientos.map((m) => (m.id === id ? { ...m, pendiente: false } : m)) };
  };
  if (estado.resumen) {
    const r = asentarEn(estado.resumen);
    guardarResumen(r);
    poner({ resumen: r });
  }
}

let ocupado = false;
let repetir = false;
let saltarA: { anio: number; mes: number } | null = null;
let ultimaSync = 0;

export async function sincronizar(): Promise<void> {
  const cfg = estado.config;
  if (!cfg) return;
  if (ocupado) {
    repetir = true;
    return;
  }
  ocupado = true;
  poner({ sync: 'ocupado' });

  let sync: Sync = 'ok';
  let error: string | null = null;
  const fallo = (e: unknown): void => {
    if (e instanceof ErrorApi && !e.temporal) {
      sync = 'error';
      error = e.message;
    } else {
      sync = 'sinred';
    }
  };

  // 1. Subir lo pendiente, en orden.
  for (const p of [...estado.cola]) {
    if (p.error || !estado.cola.some((x) => x.clave === p.clave)) continue;
    enVuelo = p.clave;
    try {
      await enviar(cfg, p.operacion);
      asentar(p);
      ponerCola(estado.cola.filter((x) => x.clave !== p.clave));
    } catch (e) {
      if (e instanceof ErrorApi && !e.temporal && e.codigo !== 'codigo') {
        // Este no va a pasar aunque se reintente (p. ej. la categoría ya no existe): se deja marcado.
        const mensaje = e.message;
        ponerCola(estado.cola.map((x) => (x.clave === p.clave ? { ...x, error: mensaje } : x)));
      } else {
        fallo(e);
        ponerCola(estado.cola.map((x) => (x.clave === p.clave ? { ...x, intentos: x.intentos + 1 } : x)));
        break;
      }
    } finally {
      enVuelo = null;
    }
  }

  // 2. Bajar el resumen del mes que se está viendo.
  if (sync === 'ok') {
    const { anio, mes } = estado;
    try {
      const r = await pedirResumen(cfg, anio, mes);
      guardarResumen(r);
      if (r.anios) guardarAnios(r.anios);
      if (estado.anio === anio && estado.mes === mes) poner({ resumen: r });
      ultimaSync = Date.now();
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'sin_archivo') {
        // Ese año no tiene hoja conectada (p. ej. la app empieza en enero). No es una falla de conexión.
        guardarAnios(e.anios);
        const hoy = partes(hoyLocal());
        const base = mesBase();
        const enHoy = estado.anio === hoy.anio && estado.mes === hoy.mes;
        if (enHoy && (base.anio !== hoy.anio || base.mes !== hoy.mes)) saltarA = base;
      } else {
        fallo(e);
      }
    }
  }

  ocupado = false;
  poner({ sync, error });
  if (saltarA) {
    const destino = saltarA;
    saltarA = null;
    repetir = false;
    verMes(destino.anio, destino.mes);
    return;
  }
  if (repetir) {
    repetir = false;
    void sincronizar();
  }
}

/** Arranque: sincroniza al abrir, al recuperar la conexión y al volver a la app. */
export function iniciar(): void {
  if (estado.config) pedirPersistencia();
  void sincronizar();
  window.addEventListener('online', () => void sincronizar());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - ultimaSync > 60_000) void sincronizar();
  });
}
