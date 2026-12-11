/**
 * Finanzas Chávez — puente entre la app del celular y la hoja de Google Sheets.
 *
 * Instalación (una sola vez, con la cuenta dueña de la hoja):
 *  1. script.google.com → Nuevo proyecto → pegar este archivo completo.
 *  2. En ARCHIVOS poner el ID de la hoja de cada año (lo que va entre /d/ y /edit en su dirección).
 *  3. Ejecutar la función `configurar` y aceptar el permiso. En el registro salen los códigos de cada persona.
 *  4. Implementar → Nueva implementación → Aplicación web → Ejecutar como: yo · Acceso: cualquier persona.
 *  5. En la app, en Ajustes, pegar:  <dirección de la aplicación web>#<código de la persona>
 *
 * El script solo escribe en "Input: Transactions" (columnas A y C–H) y en la pestaña "App: Registro".
 */

/** Año → ID del archivo de ese año. */
const ARCHIVOS = {
  2026: 'PEGA_AQUI_EL_ID_DE_LA_HOJA',
};

/** Personas que capturan; cada una recibe su propio código. */
const PERSONAS = ['Jorge', 'Gilary'];

const HOJA_MOVS = 'Input: Transactions';
const HOJA_PRES = 'Input: Categories & Budget';
const HOJA_REG = 'App: Registro';
const PRIMERA_FILA = 3;
const TEXTO_TARJETA = 'CREDIT CARD EXPENSE';
const TIPOS = ['INCOME', 'EXPENSES', 'SAVINGS/INVESTMENTS', 'DEBTS'];
const ENCABEZADO_REG = ['id', 'fila', 'quien', 'cuando', 'fecha', 'monto', 'tipo', 'categoria', 'subcategoria', 'tarjeta', 'descripcion', 'estado'];

// ───────────────────────── configuración ─────────────────────────

/** Ejecutar una vez desde el editor: revisa los archivos, crea "App: Registro" y genera los códigos. */
function configurar() {
  Object.keys(ARCHIVOS).forEach(function (anio) {
    const ss = libro_(Number(anio));
    if (!ss.getSheetByName(HOJA_MOVS)) throw new Error('El archivo ' + anio + ' no tiene la pestaña "' + HOJA_MOVS + '"');
    if (!ss.getSheetByName(HOJA_PRES)) throw new Error('El archivo ' + anio + ' no tiene la pestaña "' + HOJA_PRES + '"');
    hojaRegistro_(ss);
    const subs = leerPresupuesto_(ss);
    Logger.log('Archivo ' + anio + ': "' + ss.getName() + '" — ' + subs.length + ' subcategorías leídas.');
  });
  const props = PropertiesService.getScriptProperties();
  PERSONAS.forEach(function (p) {
    const llave = 'CODIGO_' + p;
    if (!props.getProperty(llave)) props.setProperty(llave, nuevoCodigo_());
    Logger.log('Código de ' + p + ': ' + props.getProperty(llave));
  });
  Logger.log('Listo. Ahora: Implementar → Nueva implementación → Aplicación web.');
}

/** Ejecutar para invalidar los códigos actuales y generar otros (hay que volver a pegarlos en cada teléfono). */
function cambiarCodigos() {
  const props = PropertiesService.getScriptProperties();
  PERSONAS.forEach(function (p) {
    props.setProperty('CODIGO_' + p, nuevoCodigo_());
    Logger.log('Código nuevo de ' + p + ': ' + props.getProperty('CODIGO_' + p));
  });
}

/**
 * Prueba de punta a punta desde el editor: registra un gasto de $1.23 con fecha de hoy,
 * lo corrige a $2.34 y lo borra. Si termina en "PRUEBA COMPLETA", la hoja acepta la escritura.
 */
function probar() {
  // Si el año en curso no tiene archivo, la prueba usa el 1 de enero del primer año configurado.
  let hoy = new Date();
  if (anios_().indexOf(hoy.getFullYear()) < 0) hoy = new Date(anios_()[0], 0, 1, 12);
  const anio = hoy.getFullYear();
  const ss = libro_(anio);
  const tz = ss.getSpreadsheetTimeZone();
  const sub = leerPresupuesto_(ss).filter(function (p) { return p.tipo.trim().toUpperCase() === 'EXPENSES'; })[0];
  if (!sub) throw new Error('No encontré subcategorías de gasto en el presupuesto.');
  const mov = {
    id: 'prueba-' + Date.now(), fecha: Utilities.formatDate(hoy, tz, 'yyyy-MM-dd'), monto: 1.23,
    tipo: sub.tipo, categoria: sub.categoria, subcategoria: sub.subcategoria, tarjeta: true, descripcion: 'PRUEBA APP (se borra sola)',
  };
  Logger.log('Archivo: "' + ss.getName() + '". Subcategoría de prueba: ' + sub.categoria + ' / ' + sub.subcategoria);
  let t = Date.now();
  const seg = function () { const s = ((Date.now() - t) / 1000).toFixed(1) + ' s'; t = Date.now(); return s; };
  resumen_({ anio: anio, mes: hoy.getMonth() + 1 }, 'Prueba');
  Logger.log('0. Leer el resumen (sin escribir antes): ' + seg());
  const r1 = registrar_({ mov: mov }, 'Prueba');
  Logger.log('1. Registrado en la fila ' + r1.fila + ' — modo ' + r1.modo + ' — ' + seg());
  const r2 = registrar_({ mov: mov }, 'Prueba');
  Logger.log('2. Reintento sin duplicar: ' + (r2.repetido === true) + ' — ' + seg());
  mov.monto = 2.34;
  mov.tarjeta = false;
  const r3 = corregir_({ mov: mov }, 'Prueba');
  Logger.log('3. Corregido en la fila ' + r3.fila + ' — ' + seg());
  const res = resumen_({ anio: anio, mes: hoy.getMonth() + 1 }, 'Prueba');
  const visto = res.movimientos.filter(function (m) { return m.id === mov.id; })[0];
  Logger.log('4. Leído de vuelta (' + seg() + '): ' + JSON.stringify(visto));
  if (!visto || Math.abs(visto.monto - 2.34) > 0.005) throw new Error('El movimiento no se leyó como se escribió.');
  const r4 = borrar_({ id: mov.id, anio: anio });
  Logger.log('5. Borrado de la fila ' + r4.fila + ' — ' + seg());
  Logger.log('PRUEBA COMPLETA — ' + res.subs.length + ' subcategorías, ' + res.movimientos.length + ' movimientos este mes.');
}

function nuevoCodigo_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 32);
}

function quienEs_(codigo) {
  if (typeof codigo !== 'string' || codigo.length < 16) return null;
  const props = PropertiesService.getScriptProperties().getProperties();
  for (const llave in props) {
    if (llave.indexOf('CODIGO_') === 0 && props[llave] === codigo) return llave.slice(7);
  }
  return null;
}

function libro_(anio) {
  const id = ARCHIVOS[anio];
  if (!id || id.indexOf('PEGA_AQUI') === 0) throw falla_('sin_archivo', 'No hay archivo configurado para el año ' + anio + '.');
  return SpreadsheetApp.openById(id);
}

/** Años que tienen archivo configurado, de menor a mayor. */
function anios_() {
  return Object.keys(ARCHIVOS)
    .filter(function (a) { return ARCHIVOS[a] && ARCHIVOS[a].indexOf('PEGA_AQUI') !== 0; })
    .map(Number)
    .sort(function (a, b) { return a - b; });
}

function falla_(codigo, mensaje) {
  const e = new Error(mensaje);
  e.codigo = codigo;
  return e;
}

// ───────────────────────── entrada web ─────────────────────────

function doGet() {
  return salida_({ ok: true, servicio: 'finanzas' });
}

function doPost(e) {
  let res;
  try {
    const req = JSON.parse(e.postData.contents);
    const quien = quienEs_(req.codigo);
    if (!quien) {
      res = { ok: false, error: 'codigo', mensaje: 'Código no válido.' };
    } else if (req.accion === 'resumen') {
      res = resumen_(req, quien);
    } else if (req.accion === 'registrar') {
      res = conCandado_(function () { return registrar_(req, quien); });
    } else if (req.accion === 'corregir') {
      res = conCandado_(function () { return corregir_(req, quien); });
    } else if (req.accion === 'borrar') {
      res = conCandado_(function () { return borrar_(req); });
    } else {
      res = { ok: false, error: 'accion', mensaje: 'Acción desconocida.' };
    }
  } catch (err) {
    res = { ok: false, error: err.codigo || 'interno', mensaje: String(err.message || err) };
    if (res.error === 'sin_archivo') res.anios = anios_();
  }
  return salida_(res);
}

function salida_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Un solo teléfono escribe a la vez, para que dos capturas no caigan en la misma fila. */
function conCandado_(fn) {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(25000)) throw falla_('ocupado', 'La hoja está ocupada; se reintentará.');
  try {
    return fn();
  } finally {
    candado.releaseLock();
  }
}

// ───────────────────────── lectura ─────────────────────────

function txt_(v) {
  return v === null || v === undefined ? '' : String(v);
}

function num_(v) {
  return typeof v === 'number' && isFinite(v) ? v : 0;
}

function clave_(tipo, categoria, subcategoria) {
  return tipo + '|' + categoria + '|' + subcategoria;
}

/**
 * Lee tipo → categoría → subcategoría con el presupuesto de los 12 meses,
 * el tipo de gasto y el día de pago. Los nombres se devuelven tal cual están
 * en la hoja (con sus espacios), porque así los exigen las listas desplegables.
 */
function leerPresupuesto_(ss) {
  const v = ss.getSheetByName(HOJA_PRES).getDataRange().getValues();
  let filaMeses = -1, colEnero = -1;
  for (let r = 0; r < Math.min(v.length, 30) && filaMeses < 0; r++) {
    for (let c = 0; c < v[r].length; c++) {
      if (txt_(v[r][c]).trim().toUpperCase() === 'JANUARY') { filaMeses = r; colEnero = c; break; }
    }
  }
  if (filaMeses < 0) throw falla_('formato', 'No encontré los meses en "' + HOJA_PRES + '".');

  let colTipoGasto = 29, colDia = 31; // AD y AF en la plantilla
  for (let r = 0; r <= filaMeses; r++) {
    for (let c = 0; c < v[r].length; c++) {
      const t = txt_(v[r][c]).trim().toUpperCase();
      if (t === 'EXPENSE TYPE') colTipoGasto = c;
      if (t === 'BILL SCHEDULE') colDia = c;
    }
  }

  const subs = [];
  let tipo = '', categoria = '';
  for (let r = filaMeses + 1; r < v.length; r++) {
    const b = txt_(v[r][1]), c = txt_(v[r][2]), d = txt_(v[r][3]);
    if (b.trim()) {
      tipo = TIPOS.indexOf(b.trim().toUpperCase()) >= 0 ? b : '';
      categoria = '';
      continue;
    }
    if (c.trim()) { categoria = c; continue; }
    if (!d.trim() || !tipo || !categoria) continue;
    const meses = [];
    for (let m = 0; m < 12; m++) meses.push(Math.round(num_(v[r][colEnero + 1 + 2 * m]) * 100) / 100);
    const dia = v[r][colDia];
    subs.push({
      tipo: tipo,
      categoria: categoria,
      subcategoria: d,
      meses: meses,
      tipoGasto: txt_(v[r][colTipoGasto]).trim(),
      diaPago: typeof dia === 'number' && dia >= 1 && dia <= 31 ? Math.round(dia) : null,
    });
  }
  return subs;
}

/** Movimientos capturados (filas con monto) y la última fila usada. */
function leerMovs_(ss) {
  const sh = ss.getSheetByName(HOJA_MOVS);
  const tz = ss.getSpreadsheetTimeZone();
  const total = sh.getMaxRows() - PRIMERA_FILA + 1;
  const v = total > 0 ? sh.getRange(PRIMERA_FILA, 1, total, 8).getValues() : [];
  const movs = [];
  let ultima = PRIMERA_FILA - 1;
  for (let i = 0; i < v.length; i++) {
    const f = v[i];
    let usada = false;
    for (let c = 2; c < 8; c++) if (txt_(f[c]).trim() !== '') { usada = true; break; }
    if (!usada) continue;
    ultima = PRIMERA_FILA + i;
    if (typeof f[2] !== 'number' || !(f[0] instanceof Date)) continue;
    movs.push({
      fila: PRIMERA_FILA + i,
      fecha: Utilities.formatDate(f[0], tz, 'yyyy-MM-dd'),
      monto: Math.round(f[2] * 100) / 100,
      tipo: txt_(f[3]),
      categoria: txt_(f[4]),
      subcategoria: txt_(f[5]),
      tarjeta: txt_(f[6]).trim() !== '',
      descripcion: txt_(f[7]),
    });
  }
  return { hoja: sh, movs: movs, ultima: ultima, tz: tz };
}

function hojaRegistro_(ss) {
  let sh = ss.getSheetByName(HOJA_REG);
  if (!sh) {
    sh = ss.insertSheet(HOJA_REG, ss.getNumSheets());
    sh.getRange(1, 1, sh.getMaxRows(), ENCABEZADO_REG.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, ENCABEZADO_REG.length).setValues([ENCABEZADO_REG]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function leerRegistro_(ss) {
  const sh = hojaRegistro_(ss);
  const n = sh.getLastRow();
  const v = n > 1 ? sh.getRange(2, 1, n - 1, ENCABEZADO_REG.length).getDisplayValues() : [];
  const entradas = v.map(function (f, i) {
    return {
      filaReg: i + 2, id: f[0], fila: Number(f[1]), quien: f[2], cuando: f[3], fecha: f[4], monto: Number(f[5]),
      tipo: f[6], categoria: f[7], subcategoria: f[8], tarjeta: f[9] === 'si', descripcion: f[10], estado: f[11],
    };
  });
  return { hoja: sh, entradas: entradas };
}

function mismo_(mov, ent) {
  return mov.fecha === ent.fecha && Math.abs(mov.monto - ent.monto) < 0.005 &&
    mov.tipo === ent.tipo && mov.categoria === ent.categoria && mov.subcategoria === ent.subcategoria;
}

function sumas_(movs, anio, mes) {
  const pref = anio + '-' + (mes < 10 ? '0' + mes : '' + mes) + '-';
  const s = {};
  movs.forEach(function (m) {
    if (m.fecha.indexOf(pref) !== 0) return;
    const k = clave_(m.tipo, m.categoria, m.subcategoria);
    s[k] = (s[k] || 0) + m.monto;
  });
  return s;
}

function resumen_(req, quien) {
  const anio = Number(req.anio), mes = Number(req.mes);
  if (!(anio > 2000 && mes >= 1 && mes <= 12)) throw falla_('fecha', 'Mes no válido.');
  const ss = libro_(anio);
  const pres = leerPresupuesto_(ss);
  const datos = leerMovs_(ss);
  const reales = sumas_(datos.movs, anio, mes);

  // Mes siguiente: mismo archivo, o el del año siguiente si ya está configurado.
  let presSig = null, realesSig = null;
  if (mes < 12) {
    presSig = {};
    pres.forEach(function (p) { presSig[clave_(p.tipo, p.categoria, p.subcategoria)] = p.meses[mes]; });
    realesSig = sumas_(datos.movs, anio, mes + 1);
  } else if (ARCHIVOS[anio + 1] && ARCHIVOS[anio + 1].indexOf('PEGA_AQUI') !== 0) {
    const ss2 = libro_(anio + 1);
    presSig = {};
    leerPresupuesto_(ss2).forEach(function (p) { presSig[clave_(p.tipo, p.categoria, p.subcategoria)] = p.meses[0]; });
    realesSig = sumas_(leerMovs_(ss2).movs, anio + 1, 1);
  }

  const subs = pres.map(function (p) {
    const k = clave_(p.tipo, p.categoria, p.subcategoria);
    return {
      tipo: p.tipo, categoria: p.categoria, subcategoria: p.subcategoria,
      presupuesto: p.meses[mes - 1],
      real: Math.round((reales[k] || 0) * 100) / 100,
      tipoGasto: p.tipoGasto, diaPago: p.diaPago,
      presupuestoSig: presSig && k in presSig ? presSig[k] : null,
      realSig: presSig && k in presSig ? Math.round(((realesSig && realesSig[k]) || 0) * 100) / 100 : null,
    };
  });

  const porFila = {};
  leerRegistro_(ss).entradas.forEach(function (e) { if (e.estado === 'activo') porFila[e.fila] = e; });
  const pref = anio + '-' + (mes < 10 ? '0' + mes : '' + mes) + '-';
  const movimientos = datos.movs
    .filter(function (m) { return m.fecha.indexOf(pref) === 0; })
    .map(function (m) {
      const e = porFila[m.fila];
      const propio = e && mismo_(m, e);
      m.id = propio ? e.id : null;
      m.quien = propio ? e.quien : null;
      return m;
    });

  return {
    ok: true, anio: anio, mes: mes, quien: quien, hojaUrl: ss.getUrl(), anios: anios_(),
    subs: subs, movimientos: movimientos, generado: new Date().toISOString(),
  };
}

// ───────────────────────── escritura ─────────────────────────

function limpiarMov_(m) {
  if (!m || typeof m !== 'object') throw falla_('datos', 'Falta el movimiento.');
  const id = txt_(m.id);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) throw falla_('datos', 'Id no válido.');
  const fecha = txt_(m.fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw falla_('datos', 'Fecha no válida.');
  const monto = Math.round(Number(m.monto) * 100) / 100;
  if (!(monto > 0) || monto > 100000000) throw falla_('datos', 'Monto no válido.');
  let descripcion = txt_(m.descripcion).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200);
  // Que un texto que empieza con =, +, - o @ no se convierta en fórmula.
  if (/^[=+\-@]/.test(descripcion)) descripcion = ' ' + descripcion;
  return {
    id: id, fecha: fecha, monto: monto, tipo: txt_(m.tipo), categoria: txt_(m.categoria),
    subcategoria: txt_(m.subcategoria), tarjeta: m.tarjeta === true, descripcion: descripcion,
  };
}

function exigirCategoria_(ss, m) {
  const existe = leerPresupuesto_(ss).some(function (p) {
    return p.tipo === m.tipo && p.categoria === m.categoria && p.subcategoria === m.subcategoria;
  });
  if (!existe) throw falla_('categoria', 'Esa categoría ya no existe en la hoja de presupuesto.');
  if (m.tarjeta && m.tipo.trim().toUpperCase() !== 'EXPENSES') m.tarjeta = false;
}

/**
 * Escribe A y C–H de una fila. Tipo, categoría y subcategoría van una por una
 * porque cada lista desplegable depende de la anterior.
 */
function escribirFila_(sh, fila, m, tz) {
  const entrada = sh.getRange(fila, 3, 1, 6);
  const fecha = Utilities.parseDate(m.fecha, tz, 'yyyy-MM-dd');

  // Camino rápido: toda la fila de un golpe (un solo recálculo de la hoja).
  try {
    entrada.clearContent();
    sh.getRange(fila, 1).setValue(fecha);
    entrada.setValues([[m.monto, m.tipo, m.categoria, m.subcategoria, m.tarjeta ? TEXTO_TARJETA : '', m.descripcion]]);
    SpreadsheetApp.flush();
    return 'rapido';
  } catch (err) {
    // Si las listas desplegables lo rechazan, se intenta paso a paso.
  }

  try {
    entrada.clearContent();
    sh.getRange(fila, 1).setValue(fecha);
    sh.getRange(fila, 3).setValue(m.monto);
    sh.getRange(fila, 4).setValue(m.tipo);
    SpreadsheetApp.flush();
    sh.getRange(fila, 5).setValue(m.categoria);
    SpreadsheetApp.flush();
    sh.getRange(fila, 6).setValue(m.subcategoria);
    SpreadsheetApp.flush();
    if (m.tarjeta) sh.getRange(fila, 7).setValue(TEXTO_TARJETA);
    if (m.descripcion) sh.getRange(fila, 8).setValue(m.descripcion);
    SpreadsheetApp.flush();
    return 'paso a paso';
  } catch (err) {
    entrada.clearContent(); // no dejar una fila a medias
    SpreadsheetApp.flush();
    throw falla_('escritura', 'La hoja no aceptó el movimiento: ' + (err.message || err));
  }
}

function filaRegistro_(m, fila, quien, estado) {
  return [m.id, String(fila), quien, new Date().toISOString(), m.fecha, String(m.monto), m.tipo, m.categoria,
    m.subcategoria, m.tarjeta ? 'si' : 'no', m.descripcion, estado];
}

function registrar_(req, quien) {
  const m = limpiarMov_(req.mov);
  const ss = libro_(Number(m.fecha.slice(0, 4)));
  const reg = leerRegistro_(ss);
  // Si el teléfono reintenta un envío que sí llegó, no se duplica.
  const previa = reg.entradas.filter(function (e) { return e.id === m.id; })[0];
  if (previa) return { ok: true, repetido: true, fila: previa.fila };

  exigirCategoria_(ss, m);
  const datos = leerMovs_(ss);
  const fila = datos.ultima + 1;
  if (fila > datos.hoja.getMaxRows()) throw falla_('hoja_llena', 'Ya no hay filas libres en "' + HOJA_MOVS + '".');
  const modo = escribirFila_(datos.hoja, fila, m, datos.tz);
  reg.hoja.appendRow(filaRegistro_(m, fila, quien, 'activo'));
  return { ok: true, fila: fila, modo: modo };
}

/** Encuentra la fila actual de una captura, aunque hayan ordenado la hoja a mano. */
function localizar_(datos, ent) {
  const enSuFila = datos.movs.filter(function (x) { return x.fila === ent.fila; })[0];
  if (enSuFila && mismo_(enSuFila, ent)) return ent.fila;
  const iguales = datos.movs.filter(function (x) {
    return mismo_(x, ent) && x.descripcion.trim() === ent.descripcion.trim();
  });
  return iguales.length === 1 ? iguales[0].fila : 0;
}

function corregir_(req, quien) {
  const m = limpiarMov_(req.mov);
  const ss = libro_(Number(m.fecha.slice(0, 4)));
  const reg = leerRegistro_(ss);
  const ent = reg.entradas.filter(function (e) { return e.id === m.id && e.estado === 'activo'; })[0];
  if (!ent) throw falla_('no_encontrado', 'Ese movimiento no está registrado en este archivo.');
  exigirCategoria_(ss, m);
  const datos = leerMovs_(ss);
  const fila = localizar_(datos, ent);
  if (!fila) throw falla_('no_encontrado', 'No encontré ese movimiento en la hoja; puede que lo hayan cambiado a mano.');
  escribirFila_(datos.hoja, fila, m, datos.tz);
  reg.hoja.getRange(ent.filaReg, 1, 1, ENCABEZADO_REG.length).setValues([filaRegistro_(m, fila, quien, 'activo')]);
  return { ok: true, fila: fila };
}

function borrar_(req) {
  const id = txt_(req.id);
  const ss = libro_(Number(req.anio));
  const reg = leerRegistro_(ss);
  const ent = reg.entradas.filter(function (e) { return e.id === id; })[0];
  if (!ent || ent.estado !== 'activo') return { ok: true, repetido: true };
  const datos = leerMovs_(ss);
  const fila = localizar_(datos, ent);
  if (!fila) throw falla_('no_encontrado', 'No encontré ese movimiento en la hoja; puede que lo hayan cambiado a mano.');
  datos.hoja.getRange(fila, 1).clearContent();
  datos.hoja.getRange(fila, 3, 1, 6).clearContent();
  reg.hoja.getRange(ent.filaReg, ENCABEZADO_REG.length).setValue('borrado');
  return { ok: true, fila: fila };
}
