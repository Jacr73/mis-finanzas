import { useState } from 'preact/hooks';
import { conectar, desconectar, sincronizar, type Estado } from '../tienda';
import { CODIGO_DEMO, esDemo, leerConfig } from '../api';
import { demoReiniciar } from '../demo';

export function Ajustes({ e }: { e: Estado }) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  const pegar = (ev: Event) => {
    ev.preventDefault();
    const cfg = leerConfig(texto);
    if (!cfg) {
      setError('Ese código no se ve completo. Cópialo otra vez tal cual te lo mandaron, de principio a fin.');
      return;
    }
    setError(null);
    setTexto('');
    conectar(cfg);
  };

  if (!e.config) {
    return (
      <div class="bienvenida">
        <h2>Conecta la app con tu hoja</h2>
        <p>Pega aquí el código de conexión que te compartieron. Solo se hace una vez en este teléfono.</p>
        <form onSubmit={pegar} noValidate>
          <label class="campo">
            <span>Código de conexión</span>
            <textarea
              rows={4} value={texto} autoCapitalize="off" autoCorrect="off" spellcheck={false}
              placeholder="https://script.google.com/macros/s/…/exec#…"
              onInput={(ev) => setTexto((ev.target as HTMLTextAreaElement).value)}
              aria-invalid={error != null}
            />
            {error && <small class="error">{error}</small>}
          </label>
          <button type="submit" class="boton principal">Conectar</button>
        </form>
        <button class="boton enlace" onClick={() => { demoReiniciar(); conectar({ url: '', codigo: CODIGO_DEMO }); }}>
          Probar con datos de ejemplo
        </button>
      </div>
    );
  }

  const demo = esDemo(e.config);
  const r = e.resumen;
  const pendientes = e.cola.length;

  return (
    <>
      <section class="tarjeta">
        <span class="etiqueta">Conexión</span>
        <strong>{demo ? 'Datos de ejemplo' : r ? `Conectado como ${r.quien}` : 'Conectando…'}</strong>
        {e.sync === 'error' && <p class="error">{e.error}</p>}
        {e.sync === 'sinred' && <p class="nota">Sin conexión. Lo que captures se envía solo cuando vuelva el internet.</p>}
        {pendientes > 0 && <p class="nota">{pendientes} {pendientes === 1 ? 'movimiento por enviar' : 'movimientos por enviar'}.</p>}
        {r && <p class="nota">Última actualización: {new Date(r.generado).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
        <div class="acciones">
          <button class="boton" onClick={() => void sincronizar()} disabled={e.sync === 'ocupado'}>
            {e.sync === 'ocupado' ? 'Actualizando…' : 'Actualizar ahora'}
          </button>
          {r?.hojaUrl && (
            <a class="boton" href={r.hojaUrl} target="_blank" rel="noopener noreferrer">Abrir la hoja</a>
          )}
        </div>
      </section>

      <section class="tarjeta">
        <span class="etiqueta">{demo ? 'Salir del ejemplo' : 'Cambiar de código'}</span>
        <p class="nota">
          {demo
            ? 'Sal del ejemplo para conectar la app con tu hoja.'
            : 'Úsalo solo si te dieron un código nuevo. Los movimientos que no se hayan enviado se pierden.'}
        </p>
        {!confirmar ? (
          <button class="boton peligro-suave" onClick={() => (demo ? desconectar() : setConfirmar(true))}>
            {demo ? 'Salir del ejemplo' : 'Desconectar este teléfono'}
          </button>
        ) : (
          <div class="acciones">
            <button class="boton peligro" onClick={() => { setConfirmar(false); desconectar(); }}>
              Sí, desconectar{pendientes > 0 ? ` y perder ${pendientes} sin enviar` : ''}
            </button>
            <button class="boton" onClick={() => setConfirmar(false)}>Cancelar</button>
          </div>
        )}
      </section>

      <p class="version">Finanzas Chávez · v{__APP_VERSION__}</p>
    </>
  );
}
