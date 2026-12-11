import { useMemo, useState } from 'preact/hooks';
import { avisar, cerrarForm, guardarOperacion, nuevoId, resumenVisible, type Estado, type Form } from '../tienda';
import { contarUso, leerAnios, leerUso } from '../almacen';
import { claveSub, TIPO_AHORRO, TIPO_DEUDA, TIPO_GASTO, TIPO_INGRESO, type Mov, type Sub } from '../tipos';
import { hoyLocal, iso, partes } from '../modelo/fechas';
import { bonito, dinero, esGasto, leerMonto, nombreTipo } from '../modelo/texto';
import { IconoCerrar } from '../componentes/Iconos';

const ORDEN_TIPOS = [TIPO_GASTO, TIPO_INGRESO, TIPO_DEUDA, TIPO_AHORRO];
const FRECUENTES = 6;

function ordenTipo(t: string): number {
  const i = ORDEN_TIPOS.indexOf(t.trim().toUpperCase());
  return i < 0 ? 99 : i;
}

export function Formulario({ e, form }: { e: Estado; form: Form }) {
  const subs: Sub[] = resumenVisible(e)?.subs ?? [];
  const editando = form.modo === 'editar' ? form.mov : null;
  const pre = form.modo === 'nuevo' ? form.pre : undefined;

  const tipos = useMemo(
    () => [...new Set(subs.map((s) => s.tipo))].sort((a, b) => ordenTipo(a) - ordenTipo(b)),
    [subs],
  );

  const [tipo, setTipo] = useState(editando?.tipo ?? pre?.tipo ?? tipos[0] ?? '');
  const [categoria, setCategoria] = useState(editando?.categoria ?? pre?.categoria ?? '');
  const [subcategoria, setSubcategoria] = useState(editando?.subcategoria ?? pre?.subcategoria ?? '');
  const [monto, setMonto] = useState(
    editando ? String(editando.monto) : pre?.monto != null ? String(pre.monto) : '',
  );
  const [tarjeta, setTarjeta] = useState(editando?.tarjeta ?? false);
  const [descripcion, setDescripcion] = useState(editando?.descripcion.trim() ?? '');
  // Si el año de hoy no tiene hoja conectada (la app empieza en enero), se propone el mes que se está viendo.
  const anios = useMemo(() => leerAnios(), []);
  const anioOk = (f: string) => anios.length === 0 || anios.includes(partes(f).anio);
  const hoy = hoyLocal();
  const [fecha, setFecha] = useState(editando?.fecha ?? (anioOk(hoy) ? hoy : iso(e.anio, e.mes, 1)));
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [tocado, setTocado] = useState(false);

  const delTipo = subs.filter((s) => s.tipo === tipo);
  const categorias = [...new Set(delTipo.map((s) => s.categoria))];
  const delaCategoria = delTipo.filter((s) => s.categoria === categoria);

  const frecuentes = useMemo(() => {
    const uso = leerUso();
    return delTipo
      .map((s) => ({ s, n: uso[claveSub(s.tipo, s.categoria, s.subcategoria)] ?? 0 }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, FRECUENTES)
      .map((x) => x.s);
  }, [tipo, subs]);

  const valor = leerMonto(monto);
  const montoOk = valor > 0;
  const elegida = subs.find((s) => s.tipo === tipo && s.categoria === categoria && s.subcategoria === subcategoria);
  const fechaOk = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && anioOk(fecha);
  const listo = montoOk && elegida != null && fechaOk;

  const cambiarTipo = (t: string) => {
    setTipo(t);
    setCategoria('');
    setSubcategoria('');
    if (!esGasto(t)) setTarjeta(false);
  };
  const elegir = (s: Sub) => {
    setCategoria(s.categoria);
    setSubcategoria(s.subcategoria);
  };

  const guardar = (ev: Event) => {
    ev.preventDefault();
    setTocado(true);
    if (!listo || !elegida) return;
    const mov: Mov = {
      id: editando?.id ?? nuevoId(),
      fecha,
      monto: valor,
      tipo: elegida.tipo,
      categoria: elegida.categoria,
      subcategoria: elegida.subcategoria,
      tarjeta: esGasto(tipo) && tarjeta,
      descripcion: descripcion.trim(),
    };
    contarUso(claveSub(mov.tipo, mov.categoria, mov.subcategoria));
    guardarOperacion(editando ? { op: 'corregir', mov } : { op: 'registrar', mov });
    cerrarForm();
    avisar(`${editando ? 'Corregido' : 'Guardado'}: ${bonito(mov.subcategoria)} ${dinero(mov.monto)}`);
  };

  const borrar = () => {
    if (!editando?.id) return;
    guardarOperacion({ op: 'borrar', id: editando.id, anio: partes(editando.fecha).anio });
    cerrarForm();
    avisar('Movimiento borrado');
  };

  const titulo = editando ? 'Corregir movimiento' : pre?.titulo ?? 'Nuevo movimiento';

  return (
    <div class="hoja" role="dialog" aria-modal="true" aria-label={titulo}>
      <header class="hoja-barra">
        <h2>{titulo}</h2>
        <button class="redondo" onClick={cerrarForm} aria-label="Cerrar"><IconoCerrar /></button>
      </header>

      {subs.length === 0 ? (
        <p class="vacio">
          Todavía no se han bajado tus categorías. Conéctate a internet una vez y vuelve a intentar.
        </p>
      ) : (
        <form class="hoja-cuerpo" onSubmit={guardar} noValidate>
          <div class="segmentos" role="radiogroup" aria-label="Tipo de movimiento">
            {tipos.map((t) => (
              <button
                type="button" role="radio" aria-checked={t === tipo} key={t}
                class={`segmento${t === tipo ? ' activo' : ''}`} onClick={() => cambiarTipo(t)}
              >
                {nombreTipo(t)}
              </button>
            ))}
          </div>

          <label class="campo campo-monto">
            <span>Monto</span>
            <div class={`monto-caja${tocado && !montoOk ? ' invalido' : ''}`}>
              <span aria-hidden="true">$</span>
              <input
                type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={monto}
                onInput={(ev) => setMonto((ev.target as HTMLInputElement).value)}
                aria-invalid={tocado && !montoOk}
              />
            </div>
            {tocado && !montoOk && <small class="error">Escribe el monto, por ejemplo 350 o 1250.50</small>}
          </label>

          {frecuentes.length > 0 && (
            <div class="campo">
              <span>Más usados</span>
              <div class="fichas">
                {frecuentes.map((s) => (
                  <button
                    type="button" key={claveSub(s.tipo, s.categoria, s.subcategoria)}
                    class={`ficha${elegida === s ? ' activa' : ''}`} onClick={() => elegir(s)}
                  >
                    {bonito(s.subcategoria)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div class="campo">
            <span>Categoría</span>
            <div class="fichas">
              {categorias.map((c) => (
                <button
                  type="button" key={c} class={`ficha${c === categoria ? ' activa' : ''}`}
                  onClick={() => { setCategoria(c); setSubcategoria(''); }}
                >
                  {bonito(c)}
                </button>
              ))}
            </div>
          </div>

          {categoria && (
            <div class="campo">
              <span>¿En qué?</span>
              <div class="fichas">
                {delaCategoria.map((s) => (
                  <button
                    type="button" key={s.subcategoria}
                    class={`ficha${s.subcategoria === subcategoria ? ' activa' : ''}`} onClick={() => elegir(s)}
                  >
                    {bonito(s.subcategoria)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {tocado && !elegida && <small class="error">Elige la categoría y en qué fue.</small>}

          {esGasto(tipo) && (
            <label class="interruptor">
              <input type="checkbox" checked={tarjeta} onChange={(ev) => setTarjeta((ev.target as HTMLInputElement).checked)} />
              <span>Se pagó con tarjeta de crédito</span>
            </label>
          )}

          <label class="campo">
            <span>Nota (opcional)</span>
            <input
              type="text" maxLength={200} value={descripcion} placeholder="Ej. mandado de la semana"
              onInput={(ev) => setDescripcion((ev.target as HTMLInputElement).value)}
            />
          </label>

          <label class="campo">
            <span>Fecha</span>
            <input
              type="date" value={fecha} aria-invalid={!fechaOk}
              onInput={(ev) => setFecha((ev.target as HTMLInputElement).value)}
            />
            {!fechaOk && (
              <small class="error">
                {anios.length > 0 ? `Esta hoja solo acepta fechas de ${anios.join(' y ')}.` : 'Elige una fecha.'}
              </small>
            )}
          </label>

          <div class="acciones">
            <button type="submit" class="boton principal">{editando ? 'Guardar cambios' : 'Guardar'}</button>
            {editando && !confirmarBorrar && (
              <button type="button" class="boton peligro-suave" onClick={() => setConfirmarBorrar(true)}>Borrar</button>
            )}
            {editando && confirmarBorrar && (
              <button type="button" class="boton peligro" onClick={borrar}>Sí, borrar de la hoja</button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
