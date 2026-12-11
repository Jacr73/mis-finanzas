import { abrirEditar, avisar, descartarPendiente, resumenVisible, type Estado } from '../tienda';
import { ordenarMovs } from '../modelo/cola';
import { fechaCorta } from '../modelo/fechas';
import { bonito, dinero, esIngreso } from '../modelo/texto';
import type { Mov, Pendiente } from '../tipos';
import { SelectorMes, SinDatos } from '../componentes/SelectorMes';

function Rechazado({ p }: { p: Pendiente }) {
  const o = p.operacion;
  const que = o.op === 'borrar' ? 'Borrar un movimiento' : `${bonito(o.mov.subcategoria)} ${dinero(o.mov.monto)}`;
  return (
    <li class="rechazado">
      <span>
        <strong>{que}</strong>
        <small>{p.error}</small>
      </span>
      <button class="boton chico" onClick={() => descartarPendiente(p.clave)}>Descartar</button>
    </li>
  );
}

function Renglon({ m }: { m: Mov }) {
  const ingreso = esIngreso(m.tipo);
  const abrir = () => {
    if (m.id) abrirEditar(m);
    else avisar('Este se capturó directo en la hoja; corrígelo ahí.');
  };
  return (
    <li>
      <button class="mov" onClick={abrir}>
        <span class="mov-texto">
          <strong>{bonito(m.subcategoria)}</strong>
          <small>
            {fechaCorta(m.fecha)}
            {m.descripcion.trim() ? ` · ${m.descripcion.trim()}` : ''}
          </small>
          <span class="marcas">
            {m.pendiente && <span class="marca marca-pend">por enviar</span>}
            {m.tarjeta && <span class="marca">tarjeta</span>}
            {m.quien && <span class="marca">{m.quien}</span>}
          </span>
        </span>
        <strong class={`mov-monto ${ingreso ? 'positivo' : ''}`}>
          {ingreso ? '+' : '−'}{dinero(m.monto)}
        </strong>
      </button>
    </li>
  );
}

export function Movimientos({ e }: { e: Estado }) {
  const r = resumenVisible(e);
  const rechazados = e.cola.filter((p) => p.error);

  return (
    <>
      <SelectorMes e={e} />

      {rechazados.length > 0 && (
        <section class="grupo">
          <h2 class="grupo-titulo grupo-atrasados"><span>No se pudieron guardar</span></h2>
          <ul class="lista">{rechazados.map((p) => <Rechazado p={p} key={p.clave} />)}</ul>
        </section>
      )}

      {!r ? (
        <SinDatos e={e} />
      ) : r.movimientos.length === 0 ? (
        <p class="vacio">Todavía no hay movimientos este mes. Toca el botón + para registrar el primero.</p>
      ) : (
        <ul class="lista">
          {ordenarMovs(r.movimientos).map((m, i) => <Renglon m={m} key={m.id ?? `fila-${m.fila ?? i}`} />)}
        </ul>
      )}
    </>
  );
}
