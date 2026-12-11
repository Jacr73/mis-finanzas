import type { ComponentChildren } from 'preact';
import { abrirNuevo, irA, sincronizar, usarEstado, type Estado, type Vista } from './tienda';
import { esDemo } from './api';
import { PorPagar } from './vistas/PorPagar';
import { Mes } from './vistas/Mes';
import { Movimientos } from './vistas/Movimientos';
import { Ajustes } from './vistas/Ajustes';
import { Formulario } from './vistas/Formulario';
import { IconoAjustes, IconoLista, IconoMas, IconoMes, IconoPagos, IconoSync } from './componentes/Iconos';

const TITULOS: Record<Vista, string> = {
  pagar: 'Por pagar',
  mes: 'Presupuesto del mes',
  movs: 'Movimientos',
  ajustes: 'Ajustes',
};

function EstadoSync({ e }: { e: Estado }) {
  if (!e.config) return null;
  const pendientes = e.cola.length;
  let texto = 'Al día';
  let clase = 'ok';
  if (e.sync === 'ocupado') { texto = 'Actualizando…'; clase = 'ocupado'; }
  else if (e.sync === 'error') { texto = 'Revisar conexión'; clase = 'mal'; }
  else if (pendientes > 0) { texto = `${pendientes} por enviar`; clase = 'pend'; }
  else if (e.sync === 'sinred') { texto = 'Sin conexión'; clase = 'pend'; }
  return (
    <button class={`sync sync-${clase}`} onClick={() => void sincronizar()} aria-label={`${texto}. Tocar para actualizar`}>
      <IconoSync girando={e.sync === 'ocupado'} />
      <span>{texto}</span>
    </button>
  );
}

function Pestana(p: { vista: Vista; actual: Vista; children: ComponentChildren; texto: string }) {
  const activa = p.vista === p.actual;
  return (
    <button class={`pestana${activa ? ' activa' : ''}`} onClick={() => irA(p.vista)} aria-current={activa ? 'page' : undefined}>
      {p.children}
      <span>{p.texto}</span>
    </button>
  );
}

export function App() {
  const e = usarEstado();
  const conectado = e.config != null;
  const vista: Vista = conectado ? e.vista : 'ajustes';

  return (
    <div class="app">
      <header class="barra">
        <h1>{TITULOS[vista]}</h1>
        <EstadoSync e={e} />
      </header>

      {conectado && esDemo(e.config!) && (
        <div class="franja">Datos de ejemplo. Nada de esto se guarda en tu hoja.</div>
      )}

      <main class="contenido">
        {vista === 'pagar' && <PorPagar e={e} />}
        {vista === 'mes' && <Mes e={e} />}
        {vista === 'movs' && <Movimientos e={e} />}
        {vista === 'ajustes' && <Ajustes e={e} />}
      </main>

      {conectado && (
        <nav class="nav" aria-label="Secciones">
          <Pestana vista="pagar" actual={vista} texto="Por pagar"><IconoPagos /></Pestana>
          <Pestana vista="mes" actual={vista} texto="Mes"><IconoMes /></Pestana>
          <button class="mas" onClick={() => abrirNuevo()} aria-label="Registrar movimiento">
            <IconoMas />
          </button>
          <Pestana vista="movs" actual={vista} texto="Movimientos"><IconoLista /></Pestana>
          <Pestana vista="ajustes" actual={vista} texto="Ajustes"><IconoAjustes /></Pestana>
        </nav>
      )}

      {e.form && <Formulario e={e} form={e.form} />}
      {e.aviso && <div class="aviso" role="status">{e.aviso}</div>}
    </div>
  );
}
