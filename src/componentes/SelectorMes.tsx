import { mesActual, mesBase, mesPrevio, mesProximo, type Estado } from '../tienda';
import { leerAnios } from '../almacen';
import { nombreMes } from '../modelo/fechas';
import { IconoDer, IconoIzq } from './Iconos';

export function SelectorMes({ e }: { e: Estado }) {
  const base = mesBase();
  const esBase = base.anio === e.anio && base.mes === e.mes;
  return (
    <div class="selector-mes">
      <button class="redondo" onClick={mesPrevio} aria-label="Mes anterior"><IconoIzq /></button>
      <button class="mes-nombre" onClick={mesActual} disabled={esBase} aria-label={`Volver a ${nombreMes(base.mes)} ${base.anio}`}>
        <span><strong>{nombreMes(e.mes)}</strong> {e.anio}</span>
        {!esBase && <small>tocar para volver a {nombreMes(base.mes)}</small>}
      </button>
      <button class="redondo" onClick={mesProximo} aria-label="Mes siguiente"><IconoDer /></button>
    </div>
  );
}

/** Mensaje cuando todavía no hay datos del mes en el teléfono. */
export function SinDatos({ e }: { e: Estado }) {
  const anios = leerAnios();
  if (anios.length > 0 && !anios.includes(e.anio)) {
    return (
      <p class="vacio">
        La hoja de {e.anio} no está conectada a esta app. Aquí se lleva {anios.join(' y ')}.
      </p>
    );
  }
  if (e.sync === 'ocupado') return <p class="vacio">Bajando la información de tu hoja…</p>;
  if (e.sync === 'error') return <p class="vacio mal">{e.error ?? 'No se pudo leer la hoja.'}<br />Revisa la conexión en Ajustes.</p>;
  return <p class="vacio">No hay información guardada de este mes. Conéctate a internet y toca el botón de arriba para actualizar.</p>;
}
