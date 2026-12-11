import { useState } from 'preact/hooks';
import { resumenVisible, type Estado } from '../tienda';
import { avancePorTipo, totales, type Avance, type AvanceCategoria } from '../modelo/presupuesto';
import { bonito, dinero, esIngreso, nombreTipoPlural } from '../modelo/texto';
import { SelectorMes, SinDatos } from '../componentes/SelectorMes';

function Barra({ a }: { a: Avance }) {
  return (
    <div
      class={`barra-avance sem-${a.semaforo}`} role="progressbar"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(a.fraccion * 100)}
    >
      <div style={{ width: `${Math.round(a.fraccion * 100)}%` }} />
    </div>
  );
}

function textoResto(a: Avance, ingreso: boolean): string {
  const dif = Math.round((a.presupuesto - a.real) * 100) / 100;
  if (ingreso) return dif > 0 ? `faltan ${dinero(dif)}` : dif < 0 ? `${dinero(-dif)} de más` : 'completo';
  if (a.presupuesto <= 0) return a.real > 0 ? 'sin presupuesto' : '';
  return dif > 0 ? `quedan ${dinero(dif)}` : dif === 0 ? 'justo en presupuesto' : `te pasaste ${dinero(-dif)}`;
}

function Categoria({ c, ingreso }: { c: AvanceCategoria; ingreso: boolean }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <li class="cat">
      <button class="cat-cabeza" onClick={() => setAbierta(!abierta)} aria-expanded={abierta}>
        <span class="cat-fila">
          <strong>{bonito(c.nombre)}</strong>
          <span>{dinero(c.real)} <small>de {dinero(c.presupuesto)}</small></span>
        </span>
        <Barra a={c} />
        <small class={`cat-resto sem-texto-${c.semaforo}`}>{textoResto(c, ingreso)}</small>
      </button>
      {abierta && (
        <ul class="subs">
          {c.subs.length === 0 && <li class="sub"><small>Sin movimientos ni presupuesto.</small></li>}
          {c.subs.map((s) => (
            <li class="sub" key={s.nombre}>
              <span class="cat-fila">
                <span>{bonito(s.nombre)}</span>
                <span>{dinero(s.real)} <small>de {dinero(s.presupuesto)}</small></span>
              </span>
              <Barra a={s} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function Mes({ e }: { e: Estado }) {
  const r = resumenVisible(e);
  if (!r) return (<><SelectorMes e={e} /><SinDatos e={e} /></>);

  const t = totales(r.subs);
  const tipos = avancePorTipo(r.subs).filter((x) => x.presupuesto > 0 || x.real > 0);

  return (
    <>
      <SelectorMes e={e} />

      <section class="tarjetas-3">
        <div class="tarjeta mini">
          <span class="etiqueta">Entró</span>
          <strong class="positivo">{dinero(t.ingresos)}</strong>
          <small>de {dinero(t.ingresosPresupuesto)}</small>
        </div>
        <div class="tarjeta mini">
          <span class="etiqueta">Salió</span>
          <strong>{dinero(t.salidas)}</strong>
          <small>de {dinero(t.salidasPresupuesto)}</small>
        </div>
        <div class="tarjeta mini">
          <span class="etiqueta">Queda</span>
          <strong class={t.balance < 0 ? 'negativo' : 'positivo'}>{dinero(t.balance)}</strong>
          <small>entró − salió</small>
        </div>
      </section>

      {tipos.map((tp) => (
        <section class="grupo" key={tp.tipo}>
          <h2 class="grupo-titulo">
            <span>{nombreTipoPlural(tp.tipo)}</span>
            <span class="grupo-total">{dinero(tp.real)} / {dinero(tp.presupuesto)}</span>
          </h2>
          <ul class="lista">
            {tp.categorias
              .filter((c) => c.presupuesto > 0 || c.real > 0)
              .map((c) => <Categoria c={c} ingreso={esIngreso(tp.tipo)} key={c.nombre} />)}
          </ul>
        </section>
      ))}
    </>
  );
}
