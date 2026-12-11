import { abrirNuevo, resumenVisible, type Estado } from '../tienda';
import { agrupar, ORDEN_GRUPOS, pagosDelMes, TITULO_GRUPO, totalFalta, type Grupo, type Pago } from '../modelo/pagos';
import { fechaCorta, hoyLocal } from '../modelo/fechas';
import { bonito, dinero } from '../modelo/texto';
import { SelectorMes, SinDatos } from '../componentes/SelectorMes';

function Renglon({ p }: { p: Pago }) {
  const pagado = p.grupo === 'pagados';
  const parcial = !pagado && p.pagado > 0;
  const abrir = () =>
    abrirNuevo({
      tipo: p.sub.tipo,
      categoria: p.sub.categoria,
      subcategoria: p.sub.subcategoria,
      monto: pagado ? null : p.falta,
      titulo: pagado ? 'Registrar otro pago' : parcial ? 'Completar pago' : 'Registrar pago',
    });
  return (
    <li>
      <button class={`pago pago-${p.grupo}${parcial ? ' pago-parcial' : ''}`} onClick={abrir}>
        <span class="pago-marca" aria-hidden="true">{pagado ? '✓' : ''}</span>
        <span class="pago-texto">
          <strong>{bonito(p.sub.subcategoria)}</strong>
          <small>
            {p.esHoy && !pagado ? 'Vence hoy' : fechaCorta(p.fecha)} · {bonito(p.sub.categoria)}
          </small>
          {parcial && <small class="parcial">Llevas {dinero(p.pagado)} de {dinero(p.debe)}</small>}
        </span>
        <span class="pago-monto">
          <strong>{dinero(pagado ? p.pagado : p.falta)}</strong>
          {parcial && <small>falta</small>}
          {pagado && p.pagado > p.debe + 0.005 && <small>de {dinero(p.debe)}</small>}
        </span>
      </button>
    </li>
  );
}

export function PorPagar({ e }: { e: Estado }) {
  const r = resumenVisible(e);
  if (!r) return (<><SelectorMes e={e} /><SinDatos e={e} /></>);

  const pagos = pagosDelMes(r.subs, r.anio, r.mes, hoyLocal());
  const g = agrupar(pagos);
  const urgentes = [...g.atrasados, ...g.semana];
  const pendientes = pagos.length - g.pagados.length;

  return (
    <>
      <SelectorMes e={e} />

      <section class={`tarjeta destacada${g.atrasados.length ? ' con-atraso' : ''}`}>
        <span class="etiqueta">Para pagar esta semana</span>
        <strong class="grande">{dinero(totalFalta(urgentes))}</strong>
        <span class="detalle">
          {urgentes.length === 0
            ? pendientes === 0 ? 'Todo pagado' : 'Nada vence esta semana'
            : `${urgentes.length} ${urgentes.length === 1 ? 'pago' : 'pagos'}` +
              (g.atrasados.length ? ` · ${g.atrasados.length} ${g.atrasados.length === 1 ? 'atrasado' : 'atrasados'}` : '')}
        </span>
      </section>

      {pagos.length === 0 && (
        <p class="vacio">Este mes no tiene pagos con fecha en tu hoja de presupuesto.</p>
      )}

      {ORDEN_GRUPOS.map((grupo: Grupo) =>
        g[grupo].length === 0 ? null : (
          <section class="grupo" key={grupo}>
            <h2 class={`grupo-titulo grupo-${grupo}`}>
              <span>{TITULO_GRUPO[grupo]}</span>
              <span class="grupo-total">
                {grupo === 'pagados' ? `${g[grupo].length}` : dinero(totalFalta(g[grupo]))}
              </span>
            </h2>
            <ul class="lista">
              {g[grupo].map((p) => <Renglon p={p} key={`${p.fecha}|${p.sub.categoria}|${p.sub.subcategoria}`} />)}
            </ul>
          </section>
        ),
      )}
    </>
  );
}
