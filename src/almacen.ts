/** Lo que la app guarda en el teléfono: conexión, último resumen por mes y pendientes de enviar. */
import type { Config, Pendiente, Resumen } from './tipos';

const K_CONFIG = 'finanzas.config';
const K_COLA = 'finanzas.cola';
const K_RESUMEN = 'finanzas.resumen.';
const K_USO = 'finanzas.uso';
const K_ANIOS = 'finanzas.anios';
const MESES_GUARDADOS = 4;

function leer<T>(llave: string, defecto: T): T {
  try {
    const t = localStorage.getItem(llave);
    return t ? (JSON.parse(t) as T) : defecto;
  } catch {
    return defecto;
  }
}

function escribir(llave: string, valor: unknown): void {
  try {
    localStorage.setItem(llave, JSON.stringify(valor));
  } catch {
    /* almacenamiento lleno o bloqueado: la app sigue funcionando con lo que tiene en memoria */
  }
}

export const leerConfigGuardada = (): Config | null => leer<Config | null>(K_CONFIG, null);
export const guardarConfig = (c: Config | null): void => {
  if (c) escribir(K_CONFIG, c);
  else localStorage.removeItem(K_CONFIG);
};

/** Años que tienen archivo conectado, según la última respuesta de la hoja. */
export const leerAnios = (): number[] => leer<number[]>(K_ANIOS, []);
export const guardarAnios = (a: number[]): void => escribir(K_ANIOS, a);

export const leerCola =(): Pendiente[] => leer<Pendiente[]>(K_COLA, []);
export const guardarCola = (c: Pendiente[]): void => escribir(K_COLA, c);

export function leerResumen(anio: number, mes: number): Resumen | null {
  return leer<Resumen | null>(`${K_RESUMEN}${anio}-${mes}`, null);
}

export function guardarResumen(r: Resumen): void {
  escribir(`${K_RESUMEN}${r.anio}-${r.mes}`, r);
  // Conservar solo los meses vistos más recientemente.
  const llaves: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(K_RESUMEN)) llaves.push(k);
  }
  if (llaves.length <= MESES_GUARDADOS) return;
  llaves
    .map((k) => ({ k, t: leer<Resumen | null>(k, null)?.generado ?? '' }))
    .sort((a, b) => a.t.localeCompare(b.t))
    .slice(0, llaves.length - MESES_GUARDADOS)
    .forEach(({ k }) => localStorage.removeItem(k));
}

export function borrarResumenes(): void {
  const llaves: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(K_RESUMEN)) llaves.push(k);
  }
  llaves.forEach((k) => localStorage.removeItem(k));
}

/** Cuántas veces se ha usado cada subcategoría en este teléfono, para mostrar primero las frecuentes. */
export const leerUso = (): Record<string, number> => leer<Record<string, number>>(K_USO, {});
export function contarUso(clave: string): void {
  const u = leerUso();
  u[clave] = (u[clave] ?? 0) + 1;
  escribir(K_USO, u);
}

/** Pide al navegador que no borre lo guardado cuando le falte espacio. */
export function pedirPersistencia(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}
