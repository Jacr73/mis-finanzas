import type { Config, Operacion, Resumen } from './tipos';
import { demoLlamar } from './demo';

/** Código especial para probar la app con datos de ejemplo, sin tocar ninguna hoja. */
export const CODIGO_DEMO = 'demo';

export class ErrorApi extends Error {
  constructor(
    /** 'red' = sin conexión o el servidor no respondió; los demás vienen del script. */
    public codigo: string,
    mensaje: string,
    /** Con 'sin_archivo': los años que sí tienen archivo conectado. */
    public anios: number[] = [],
  ) {
    super(mensaje);
  }
  /** Vale la pena reintentar más tarde sin que la persona haga nada. */
  get temporal(): boolean {
    return this.codigo === 'red' || this.codigo === 'ocupado' || this.codigo === 'interno';
  }
}

export function esDemo(cfg: Config): boolean {
  return cfg.codigo === CODIGO_DEMO;
}

/** Acepta lo que se pega en Ajustes: "<dirección del script>#<código>" o la palabra "demo". */
export function leerConfig(texto: string): Config | null {
  const t = texto.trim();
  if (t.toLowerCase() === CODIGO_DEMO) return { url: '', codigo: CODIGO_DEMO };
  const i = t.lastIndexOf('#');
  if (i < 0) return null;
  const url = t.slice(0, i).trim();
  const codigo = t.slice(i + 1).trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) return null;
  if (codigo.length < 16) return null;
  return { url, codigo };
}

async function llamar<T>(cfg: Config, cuerpo: Record<string, unknown>): Promise<T> {
  if (esDemo(cfg)) return demoLlamar(cuerpo) as Promise<T>;

  let resp: Response;
  try {
    resp = await fetch(cfg.url, {
      method: 'POST',
      // text/plain evita la consulta previa (CORS) que Apps Script no contesta.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ codigo: cfg.codigo, ...cuerpo }),
      redirect: 'follow',
    });
  } catch {
    throw new ErrorApi('red', 'Sin conexión.');
  }
  if (!resp.ok) throw new ErrorApi('red', `El servidor respondió ${resp.status}.`);

  let datos: { ok?: boolean; error?: string; mensaje?: string; anios?: number[] };
  try {
    datos = await resp.json();
  } catch {
    throw new ErrorApi('respuesta', 'La dirección no respondió como se esperaba. Revisa el código de conexión.');
  }
  if (!datos.ok) throw new ErrorApi(datos.error ?? 'interno', datos.mensaje ?? 'No se pudo completar.', datos.anios ?? []);
  return datos as T;
}

export function pedirResumen(cfg: Config, anio: number, mes: number): Promise<Resumen> {
  return llamar<Resumen>(cfg, { accion: 'resumen', anio, mes });
}

export function enviar(cfg: Config, o: Operacion): Promise<{ ok: true }> {
  if (o.op === 'borrar') return llamar(cfg, { accion: 'borrar', id: o.id, anio: o.anio });
  // El servidor no necesita los campos locales.
  const { id, fecha, monto, tipo, categoria, subcategoria, tarjeta, descripcion } = o.mov;
  return llamar(cfg, { accion: o.op, mov: { id, fecha, monto, tipo, categoria, subcategoria, tarjeta, descripcion } });
}
