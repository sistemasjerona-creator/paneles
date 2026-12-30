// Mantenimiento · Frigorífico Jerona — parte 1 de 2. Se carga desde mantenimiento.html (las dos partes comparten nombres globales).
const $ = (s) => document.querySelector(s);
const F = U.fmt, HOY = U.hoyISO;
const CAT = { edilicio: 'Edilicio', mecanica: 'Máquinas', frio: 'Frío', otros: 'Otros' };
const ESTADO = { nueva: 'Pendiente', programada: 'Pendiente', en_curso: 'En curso', hecha: 'Terminada', cancelada: 'Cancelada', unificada: 'Unificada' };
const ALERTA = { vencida: 'Vencida', hoy: 'Para hoy', sin_fecha: 'Pendiente', pospuesta: 'Pospuesta', programada: 'Programada', por_vencer: 'Por vencer', al_dia: 'Al día' };
const URG = { urgente: 'Urgente', alta: 'Alta', normal: 'Normal', baja: 'Baja' };
const UNI = { dias: ['día', 'días'], semanas: ['semana', 'semanas'], meses: ['mes', 'meses'] };
const TSEC = { camara: 'Cámara', secadero: 'Secadero', produccion: 'Producción', coccion: 'Cocción', servicios: 'Servicios', otro: 'Otro' };
const TRABAJA = { mecanica: 'Taller (edilicio, máquinas, otros)', frio: 'Frío', ambas: 'Todo' };
const frec = (r) => 'Cada ' + r.cada_n + ' ' + UNI[r.unidad][r.cada_n === 1 ? 0 : 1];
const num = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('es-AR'));
const ABIERTA = (n) => !['hecha', 'cancelada', 'unificada'].includes(n.estado);
const ORD_URG = { urgente: 0, alta: 1, normal: 2, baja: 3 };

function h(tag, attrs, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of hijos.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
const poner = (el, ...xs) => el.replaceChildren(...xs.flat().filter((x) => x !== null && x !== undefined && x !== false));
const chip = (cls, txt) => h('span', { class: 'chip ' + cls }, txt);
let tt;
function toast(txt, mal) { const t = $('#toast'); t.textContent = txt; t.classList.toggle('mal', !!mal); t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), mal ? 7000 : 4000); }
const errTxt = (e) => (e && (e.message || e.error_description)) || String(e);
async function rpc(fn, a) { const { data, error } = await sb.rpc(fn, a || {}); if (error) throw error; return data; }

// ---------- sesión y permisos ----------
let s, YO, MI_NOMBRE, COMPARTIDA, PERM = new Set(), CATS = [], RESUELVE = false, GESTIONA = false;
const puede = (p) => PERM.has(p);
$('#salir').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };

// ---------- datos ----------
let EQ = [], SEC = [], PER = [], NOV = [], RUT = [];
const eqDe = (id) => EQ.find((e) => e.id === id);
const perDe = (id) => PER.find((x) => x.id === id);
const dondeNov = (n) => (n.equipo_id ? n.equipo_codigo + ' · ' + n.equipo_nombre : n.sector_nombre || '');

async function cargar() {
  const ver = CATS.length > 0 || puede('senasa');
  const [e, se, pe, no, ru] = await Promise.all([
    ver || puede('cargar') ? U.traerTodo(() => sb.from('equipos').select('*, sectores(nombre)').order('codigo')) : [],
    ver ? U.traerTodo(() => sb.from('sectores').select('*').order('nombre')) : [],
    ver ? U.traerTodo(() => sb.from('mant_personal').select('*').order('nombre')) : [],
    ver ? U.traerTodo(() => sb.from('v_mant_novedades').select('*').order('id', { ascending: false })) : [],
    ver ? U.traerTodo(() => sb.from('v_mant_rutinas').select('*').order('proxima')) : []]);
  EQ = e.map((x) => ({ ...x, sector_nombre: x.sectores && x.sectores.nombre })); SEC = se; PER = pe; NOV = no; RUT = ru;
  const ult = NOV.reduce((m, n) => (n.creado_en > m ? n.creado_en : m), '');
  $('#sub').textContent = (ver ? (CATS.length ? CATS.map((c) => CAT[c]).join(', ') : 'Pedidos de SENASA') + ' · Última novedad: ' + (ult ? F.fechaHora(ult) : 'ninguna todavía') + ' · ' : '')
    + 'Actualizado ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  dibujar();
}
async function recargar() { try { await cargar(); } catch (e) { toast('No se pudo actualizar: ' + errTxt(e), true); } }
$('#actualizar').onclick = recargar;

// ---------- solapas ----------
const TABS = ['tablero', 'cargar', 'novedades', 'senasa', 'rutinas', 'trabajos', 'gestion', 'equipos', 'config'];
let visibles = [];
let TAB = null;
function abrirTab(t) {
  TAB = t;
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', b.dataset.t === t);
  for (const x of TABS) $('#t-' + x).hidden = x !== t;
  try { sessionStorage.setItem('mt_tab', t); } catch (e) { /* sin almacenamiento */ }
  dibujar();
}
function dibujar() {
  ({ tablero: dibTablero, cargar: dibCargar, novedades: dibNovedades, senasa: dibSenasa, rutinas: dibRutinas, trabajos: dibTrabajos, gestion: dibGestion, equipos: dibEquipos, config: dibConfig }[TAB] || (() => {}))();
}

// ---------- tablero ----------
const ordenSen = (a, b) => (a.senasa_plazo || '9999') < (b.senasa_plazo || '9999') ? -1 : (a.senasa_plazo || '9999') > (b.senasa_plazo || '9999') ? 1 : a.id - b.id;
const SEN_TXT = (n) => n.senasa_plazo ? (n.senasa_dias < 0 ? 'Plazo vencido hace ' + (-n.senasa_dias) + ' día(s)' : n.senasa_dias === 0 ? 'Vence hoy' : 'Plazo: ' + F.fecha(n.senasa_plazo) + ' (' + n.senasa_dias + ' días)') : 'Sin plazo';
const chipSen = (n) => n.senasa ? chip('sen-' + (n.senasa_alerta || 'en_plazo'), 'SENASA' + (n.senasa_acta ? ' · acta ' + n.senasa_acta : '') + (ABIERTA(n) ? ' · ' + SEN_TXT(n) : '')) : null;
const ordenNov = (a, b) => ORD_URG[a.prioridad] - ORD_URG[b.prioridad] || (a.creado_en < b.creado_en ? -1 : 1);
// Grupo de cada novedad abierta en el tablero
const grupoNov = (n) => n.senasa ? 'sen' : !n.fecha_ejecucion ? 'sin' : n.fecha_ejecucion === HOY() ? 'hoy' : n.fecha_ejecucion < HOY() ? 'atr' : 'posp';
const diasHasta = (f) => Math.round((new Date(f + 'T12:00') - new Date(HOY() + 'T12:00')) / 864e5);
const ordenFecha = (a, b) => (a.fecha_ejecucion || '') < (b.fecha_ejecucion || '') ? -1 : (a.fecha_ejecucion || '') > (b.fecha_ejecucion || '') ? 1 : ordenNov(a, b);
const td = (txt, cls) => h('td', { class: cls || 'l' }, txt);
const btnTerminada = (n) => RESUELVE ? h('button', { type: 'button', class: 'pri', onclick: (ev) => { ev.stopPropagation(); resolver(n, 'terminada'); } }, 'Terminada') : null;
function filaNov(n, extra) {
  return h('tr', { class: 'f-' + (n.prioridad === 'urgente' ? 'alta' : n.prioridad), onclick: () => verNovedad(n.id) },
    td('#' + n.id, ''), td(F.fecha(n.creado_en.slice(0, 10))), td(h('span', { class: 'c-' + n.area }, CAT[n.area])),
    td(h('span', {}, n.titulo, n.equipo_parado ? h('span', { class: 'parado' }, ' · equipo parado') : null), 'l wrap'), td(dondeNov(n) || '—'),
    td(chip('p-' + n.prioridad, URG[n.prioridad])), td(n.responsable_nombre || h('span', { class: 'mut' }, 'Sin asignar')),
    ...extra, h('td', { class: 'acc' }, btnTerminada(n)));
}
function filaRut(r) {
  const d = diasHasta(r.proxima);
  const cuando = d < 0 ? chip('a-vencida', F.fecha(r.proxima) + ' · hace ' + (-d) + ' día(s)') : d === 0 ? chip('a-hoy', 'Hoy') : null;
  const extra = cuando ? [td(cuando)] : [td(F.fecha(r.proxima)), td(chip(d <= 3 ? 'a-hoy' : 'a-al_dia', d === 1 ? 'Falta 1 día' : 'Faltan ' + d + ' días'))];
  return h('tr', { class: 'f-rutina', onclick: () => verRutina(r) },
    td('Rutina', 'mut'), td(r.ultima ? F.fecha(r.ultima) : 'Nunca'), td(h('span', { class: 'c-' + r.area }, CAT[r.area])),
    td(h('span', {}, r.tarea, cuando ? h('span', { class: 'mut' }, ' · ' + frec(r)) : null), 'l wrap'), td(r.equipo_id ? r.equipo_codigo + ' · ' + r.equipo_nombre : r.sector_nombre || '—'),
    ...(cuando ? [td('Rutina'), td(r.responsable_nombre || '—')] : [td(frec(r)), td(r.responsable_nombre || '—')]), ...extra,
    h('td', { class: 'acc' }, RESUELVE ? h('button', { type: 'button', class: 'pri', onclick: (ev) => { ev.stopPropagation(); rutinaHecha(r); } }, 'Hecha') : null));
}
function llenar(id, filas, cols, vacio) {
  $('#' + id + 'N').textContent = '(' + filas.length + ')';
  poner($('#' + id), filas.length ? filas : h('tr', {}, h('td', { colspan: cols, class: 'vacio' }, vacio)));
}
function dibTablero() {
  const ab = NOV.filter((n) => ABIERTA(n) && CATS.includes(n.area));
  const g = { hoy: [], sin: [], sen: [], atr: [], posp: [] };
  for (const n of ab) g[grupoNov(n)].push(n);
  const ruts = RUT.filter((r) => r.activa && CATS.includes(r.area)).sort((a, b) => (a.proxima < b.proxima ? -1 : a.proxima > b.proxima ? 1 : 0));
  const hace = (n) => { const d = -diasHasta(n.creado_en.slice(0, 10)); return d <= 0 ? 'Hoy' : d === 1 ? '1 día' : d + ' días'; };
  llenar('tbHoy', [...g.hoy.sort(ordenNov).map((n) => filaNov(n, [td(chip('a-hoy', 'Hoy'))])),
    ...ruts.filter((r) => r.proxima === HOY()).map(filaRut)], 9, 'No hay nada para hoy.');
  llenar('tbSin', g.sin.sort(ordenNov).map((n) => filaNov(n, [td(hace(n))])), 9, 'No hay novedades sin fecha.');
  llenar('tbSen', g.sen.sort(ordenSen).map((n) => filaNov(n, [td(n.senasa_acta || '—'), td(chip('sen-' + (n.senasa_alerta || 'en_plazo'), SEN_TXT(n)))])), 10, 'No hay pedidos de SENASA pendientes.');
  llenar('tbAtr', [...g.atr.sort(ordenFecha).map((n) => filaNov(n, [td(chip('a-vencida', F.fecha(n.fecha_ejecucion)))])),
    ...ruts.filter((r) => r.proxima < HOY()).map(filaRut)], 9, 'No hay nada atrasado. 👌');
  llenar('tbPosp', g.posp.sort(ordenFecha).map((n) => filaNov(n, [td(F.fecha(n.fecha_ejecucion)), td(n.ultimo_motivo || '—', 'l wrap')])), 10, 'No hay novedades pospuestas.');
  llenar('tbRut', ruts.filter((r) => r.proxima > HOY()).map(filaRut), 10, 'No hay tareas rutinarias cargadas.');
}

// ---------- avisar novedad (carga rápida) ----------
const C = { cat: null, urg: 'normal', foto: null };
function botones(sel, clave, alCambiar) {
  const g = $(sel);
  const marcar = () => { for (const b of g.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === C[clave])); };
  for (const b of g.querySelectorAll('button')) b.onclick = () => { C[clave] = b.dataset.v; marcar(); $('#cErr').hidden = true; if (alCambiar) alCambiar(); };
  marcar(); return marcar;
}
// Máquinas y Frío: se elige el equipo, así el arreglo queda en la planilla de esa máquina
const CON_EQUIPO = ['mecanica', 'frio'];
function dibEquiposCarga() {
  const con = CON_EQUIPO.includes(C.cat);
  $('#cEqWrap').hidden = !con;
  if (!con) return;
  $('#cEqTit').textContent = C.cat === 'frio' ? '¿Qué equipo de frío?' : '¿Qué máquina?';
  const q = $('#cEqBuscar').value.trim().toLowerCase(), prev = $('#cEq').value;
  const lista = EQ.filter((e) => e.activo && e.area === C.cat && (!q || (e.codigo + ' ' + e.nombre + ' ' + (e.sector_nombre || '') + ' ' + (e.marca || '')).toLowerCase().includes(q)));
  const grupos = new Map();
  for (const e of lista) { const k = e.sector_nombre || 'Sin sector'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(e); }
  poner($('#cEq'), h('option', { value: '' }, '— Elegí ' + (C.cat === 'frio' ? 'el equipo' : 'la máquina') + ' —'),
    [...grupos].map(([k, es]) => h('optgroup', { label: k }, es.map((e) => h('option', { value: e.id, selected: String(e.id) === prev }, e.codigo + ' · ' + e.nombre)))),
    h('option', { value: '-', selected: prev === '-' }, 'No sé cuál / no está en la lista'));
}
$('#cEqBuscar').oninput = dibEquiposCarga;
$('#cEq').onchange = () => { $('#cErr').hidden = true; };
const marcarCat = botones('#cCat', 'cat', () => { $('#cEqBuscar').value = ''; $('#cEq').value = ''; dibEquiposCarga(); }), marcarUrg = botones('#cUrg', 'urg');
$('#cFoto').onchange = () => { C.foto = $('#cFoto').files[0] || null; $('#cFotoTxt').textContent = C.foto ? 'Foto lista ✓' : 'Sacar o adjuntar foto (opcional)'; $('#cFotoQuitar').hidden = !C.foto; };
$('#cFotoQuitar').onclick = () => { $('#cFoto').value = ''; $('#cFoto').onchange(); };
// Pedido de SENASA (solo quien tiene "senasa_marcar")
const SEN = { archivo: null };
$('#cSen').onchange = () => { $('#cSenDatos').hidden = !$('#cSen').checked; if ($('#cSen').checked && !$('#cSenVisita').value) $('#cSenVisita').value = HOY(); };
$('#cSenArch').onchange = () => { SEN.archivo = null; $('#cSenNota').textContent = 'Si cargás varios pedidos de la misma acta, los datos de SENASA quedan puestos para el siguiente.'; };
function dibCargar() { $('#cFecha').textContent = 'Fecha: hoy, ' + F.fecha(HOY()); }
async function comprimir(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
}
async function subir(carpeta, file, esImagen) {
  const blob = esImagen ? await comprimir(file) : file;
  const ext = esImagen ? 'jpg' : (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ruta = carpeta + '/' + HOY().slice(0, 7) + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const { error } = await sb.storage.from('mantenimiento').upload(ruta, blob, { contentType: esImagen ? 'image/jpeg' : file.type || 'application/octet-stream' });
  if (error) throw error;
  return ruta;
}
$('#cGuardar').onclick = async () => {
  const err = $('#cErr'); err.hidden = true;
  const que = $('#cQue').value.trim(), quien = $('#cQuien').value.trim();
  const eq = CON_EQUIPO.includes(C.cat) ? $('#cEq').value : '';
  const falta = !C.cat ? 'Elegí si es edilicio, máquinas, frío u otros.'
    : CON_EQUIPO.includes(C.cat) && !eq ? 'Elegí ' + (C.cat === 'frio' ? 'el equipo de frío' : 'la máquina') + ' (o "No sé cuál").'
    : !que ? 'Escribí qué pasa.' : !quien ? 'Poné quién lo pide.' : '';
  if (falta) { err.textContent = falta; err.hidden = false; return; }
  const b = $('#cGuardar'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    const fotos = C.foto ? [await subir('novedades', C.foto, true)] : [];
    const sen = puede('senasa_marcar') && $('#cSen').checked;
    if (sen && $('#cSenArch').files[0]) { const f = $('#cSenArch').files[0]; SEN.archivo = await subir('senasa', f, f.type.startsWith('image/')); $('#cSenArch').value = ''; }
    const id = await rpc('mt_novedad_cargar', { p: { area: C.cat, equipo_id: eq && eq !== '-' ? eq : null, titulo: que, prioridad: C.urg, reporta: quien, fotos,
      senasa: sen, senasa_visita: sen ? $('#cSenVisita').value : null, senasa_acta: sen ? $('#cSenActa').value : null,
      senasa_plazo: sen ? $('#cSenPlazo').value : null, senasa_archivo: sen ? SEN.archivo : null } });
    if (sen && SEN.archivo) $('#cSenNota').textContent = 'Acta adjunta ✓. Los datos de SENASA quedan puestos para el próximo pedido de la misma acta. Destildá "Es un pedido de SENASA" si el próximo no lo es.';
    toast('Listo. Novedad #' + id + ' avisada a mantenimiento.');
    $('#cQue').value = ''; C.cat = null; C.urg = 'normal'; marcarCat(); marcarUrg(); $('#cEqBuscar').value = ''; $('#cEq').value = ''; dibEquiposCarga(); $('#cFoto').value = ''; $('#cFoto').onchange();
    if (COMPARTIDA) $('#cQuien').value = '';
    if (CATS.length || puede('senasa')) recargar();
  } catch (e) { err.textContent = errTxt(e); err.hidden = false; }
  finally { b.disabled = false; b.textContent = 'Avisar'; }
};

// ---------- novedades ----------
const N_FILTROS = ['#nEstado', '#nCat', '#nResp', '#nUrg', '#nDesde', '#nHasta'];
for (const id of N_FILTROS) $(id).onchange = () => dibNovedades();
$('#nBuscar').oninput = () => dibNovedades();
$('#nLimpiar').onclick = () => { $('#nEstado').value = 'pend'; for (const id of ['#nCat', '#nResp', '#nUrg', '#nDesde', '#nHasta', '#nBuscar']) $(id).value = ''; dibNovedades(); };
const ORD_GRUPO = { hoy: 0, sin: 1, sen: 2, atr: 3, posp: 4 };
function dibNovedades() {
  // Lista de responsables (se arma con el personal cargado)
  const selR = $('#nResp'), antes = selR.value;
  poner(selR, h('option', { value: '' }, 'Todos'), h('option', { value: 'sin' }, 'Sin asignar'),
    PER.filter((p) => p.activo || NOV.some((n) => n.responsable_id === p.id)).map((p) => h('option', { value: String(p.id) }, p.nombre)));
  selR.value = antes;
  const est = $('#nEstado').value, cat = $('#nCat').value, resp = selR.value, urg = $('#nUrg').value, desde = $('#nDesde').value, hasta = $('#nHasta').value;
  const q = $('#nBuscar').value.trim().toLowerCase();
  const okEst = (n) => {
    const ab = ABIERTA(n);
    switch (est) {
      case '': return true;
      case 'pend': return ab;
      case 'sinasig': return ab && !n.responsable_id;
      case 'atrasada': return ab && grupoNov(n) === 'atr';
      case 'hoy': return ab && grupoNov(n) === 'hoy';
      case 'sin': return ab && grupoNov(n) === 'sin';
      case 'pospuesta': return ab && grupoNov(n) === 'posp';
      case 'senasa': return n.senasa;
      default: return n.estado === est;
    }
  };
  const lista = NOV.filter((n) => CATS.includes(n.area) || (n.senasa && puede('senasa'))).filter((n) => okEst(n)
    && (!cat || n.area === cat) && (!resp || (resp === 'sin' ? !n.responsable_id : String(n.responsable_id) === resp))
    && (!urg || (urg === 'alta' ? ['alta', 'urgente'].includes(n.prioridad) : n.prioridad === urg))
    && (!desde || n.creado_en.slice(0, 10) >= desde) && (!hasta || n.creado_en.slice(0, 10) <= hasta)
    && (!q || ('#' + n.id + ' ' + n.titulo + ' ' + (n.descripcion || '') + ' ' + (n.reporta || '') + ' ' + dondeNov(n) + ' ' + (n.senasa_acta || '') + ' ' + (n.responsable_nombre || '')).toLowerCase().includes(q)))
    .sort((a, b) => ABIERTA(a) && ABIERTA(b) ? ORD_GRUPO[grupoNov(a)] - ORD_GRUPO[grupoNov(b)] || ordenFecha(a, b) : ABIERTA(a) !== ABIERTA(b) ? (ABIERTA(a) ? -1 : 1) : b.id - a.id);
  const sinAsig = lista.filter((n) => ABIERTA(n) && !n.responsable_id).length;
  $('#nRes').textContent = lista.length + ' novedad(es)' + (sinAsig ? ' · ' + sinAsig + ' sin asignar' : '') + '.';
  const tb = $('#nBody'); tb.replaceChildren();
  if (!lista.length) tb.append(h('tr', {}, h('td', { colspan: 12, class: 'vacio' }, 'No hay novedades con estos filtros.')));
  for (const n of lista) {
    const ab = ABIERTA(n), gr = ab ? grupoNov(n) : null;
    const cuando = !ab || !n.fecha_ejecucion ? (ab ? h('span', { class: 'mut' }, 'Sin fecha') : '—')
      : chip(gr === 'atr' ? 'a-vencida' : gr === 'posp' ? 'a-pospuesta' : 'a-hoy', F.fecha(n.fecha_ejecucion) + (gr === 'atr' ? ' · atrasada' : gr === 'posp' && n.reprogramaciones ? ' · pospuesta' : ''));
    tb.append(h('tr', { class: 'f-' + (n.prioridad === 'urgente' ? 'alta' : n.prioridad), onclick: () => verNovedad(n.id) },
      td('#' + n.id, ''), td(F.fecha(n.creado_en.slice(0, 10))), td(h('span', { class: 'c-' + n.area }, CAT[n.area])),
      td(h('span', {}, n.titulo, n.senasa ? h('span', {}, ' ', chipSen(n)) : null, n.equipo_parado && ab ? h('span', { class: 'parado' }, ' · equipo parado') : null), 'l wrap'),
      td(chip('p-' + n.prioridad, URG[n.prioridad])), td(n.reporta || n.cargado_nombre || '—'),
      td(chip('e-' + n.estado, ESTADO[n.estado] + (n.estado === 'unificada' ? ' en #' + n.unificada_en : ''))),
      td(n.responsable_nombre || (ab ? h('span', { class: 'mut' }, 'Sin asignar') : '—')), td(cuando),
      td(n.horas_estimadas ? num(n.horas_estimadas) + ' h' : '—'), td(dondeNov(n) || '—'),
      h('td', {}, ab && GESTIONA ? h('button', { type: 'button', onclick: (ev) => { ev.stopPropagation(); asignar(n); } }, n.responsable_id ? 'Reasignar' : 'Asignar') : null)));
  }
}

// ---------- diálogos ----------
const dlg = $('#dlg'), dlg2 = $('#dlg2');
$('#dCerrar').onclick = () => dlg.close();
$('#fCerrar').onclick = $('#fCanc').onclick = () => dlg2.close();
function pedirDatos(titulo, campos, accion, opts) {
  opts = opts || {};
  $('#fTit').textContent = titulo; $('#fErr').hidden = true;
  $('#fNota').hidden = !opts.nota; $('#fNota').textContent = opts.nota || '';
  $('#fOk').textContent = opts.ok || 'Guardar';
  const cont = $('#fCampos'); cont.replaceChildren();
  for (const c of campos) {
    let inp;
    if (c.tipo === 'select') inp = h('select', { name: c.id }, ...c.opciones.map(([v, t]) => h('option', { value: v, selected: String(v) === String(c.valor ?? '') }, t)));
    else if (c.tipo === 'textarea') { inp = h('textarea', { name: c.id, maxlength: 2000 }); inp.value = c.valor || ''; }
    else if (c.tipo === 'check') { cont.append(h('label', { class: 'chk ancho' }, h('input', { type: 'checkbox', name: c.id, checked: !!c.valor }), c.label)); continue; }
    else if (c.tipo === 'multi') {
      const marcados = (c.valor || []).map(String);
      cont.append(h('fieldset', { class: 'multi ancho', 'data-multi': c.id, onchange: () => { $('#fErr').hidden = true; } }, h('legend', {}, c.label),
        ...c.opciones.map(([v, t]) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', value: v, checked: marcados.includes(String(v)) }), t))));
      continue;
    }
    else if (c.tipo === 'file') inp = h('input', { type: 'file', name: c.id, accept: c.accept || '' });
    else { inp = h('input', { type: c.tipo || 'text', name: c.id, min: c.min, max: c.max, step: c.step, maxlength: c.tipo ? null : 200 }); inp.value = c.valor ?? ''; }
    if (c.req) inp.required = true;
    cont.append(h('label', { class: 'campo' + (c.ancho || c.tipo === 'textarea' ? ' ancho' : '') }, c.label, inp));
  }
  $('#fForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const v = {};
    for (const c of campos) {
      if (c.tipo === 'multi') {
        v[c.id] = [...$('#fForm').querySelectorAll('[data-multi="' + c.id + '"] input:checked')].map((x) => Number(x.value));
        if (c.req && !v[c.id].length) { $('#fErr').textContent = 'Marcá quién lo hizo (podés marcar a más de uno).'; $('#fErr').hidden = false; return; }
        continue;
      }
      const el = $('#fForm').elements[c.id]; v[c.id] = c.tipo === 'check' ? el.checked : c.tipo === 'file' ? el.files[0] || null : el.value.trim();
    }
    const b = $('#fOk'); b.disabled = true;
    try { await accion(v); dlg2.close(); } catch (e) { $('#fErr').textContent = errTxt(e); $('#fErr').hidden = false; }
    finally { b.disabled = false; }
  };
  dlg2.showModal();
  const prim = cont.querySelector('select,input,textarea'); if (prim) prim.focus();
}
// Personal que puede hacer trabajos de esa categoría
const personalDe = (cat) => [['', '— Elegí —'], ...PER.filter((p) => p.activo && (p.area === 'ambas' || (cat === 'frio' ? p.area === 'frio' : p.area === 'mecanica'))).map((p) => [p.id, p.nombre + (p.externo ? ' (externo)' : '')])];
const manana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
async function hecho(msg, idNov) { toast(msg); await recargar(); if (idNov && dlg.open) verNovedad(idNov); }

// ---------- acciones del taller: terminada, posponer, cancelar ----------
function resolver(n, accion) {
  const T = { terminada: ['Terminada', '¿Qué se hizo?', 'Marcar terminada'], posponer: ['Posponer', 'Motivo: ¿por qué no se hace ahora?', 'Posponer'], cancelar: ['Cancelar', 'Motivo de la cancelación', 'Cancelar novedad'] }[accion];
  const campos = [accion === 'terminada'
      ? { id: 'quien_ids', label: '¿Quién lo hizo? Marcá a todos los que trabajaron', tipo: 'multi', opciones: personalDe(n.area).filter(([v]) => v !== ''), valor: n.responsable_id ? [n.responsable_id] : [], req: true }
      : { id: 'quien_id', label: '¿Quién lo decide?', tipo: 'select', opciones: personalDe(n.area), valor: n.responsable_id || '', req: true },
    { id: 'texto', label: T[1], tipo: 'textarea', req: true }];
  if (accion === 'posponer') campos.push({ id: 'fecha', label: '¿Cuándo se retoma?', tipo: 'date', min: manana(), req: true });
  pedirDatos(T[0] + ' · #' + n.id, campos, async (v) => {
    await rpc('mt_novedad_resolver', { p_id: n.id, p_accion: accion, p: v });
    await hecho(accion === 'terminada' ? 'Novedad #' + n.id + ' terminada.' : accion === 'posponer' ? 'Pospuesta. Vuelve a aparecer el ' + F.fecha(v.fecha) + '.' : 'Novedad cancelada.', n.id);
  }, { nota: n.titulo, ok: T[2] });
}

// ---------- acciones de Alfredo y administración ----------
function asignar(n) {
  pedirDatos('Asignar · #' + n.id, [
    { id: 'responsable_id', label: 'Quién se encarga', tipo: 'select', opciones: personalDe(n.area), valor: n.responsable_id || '' },
    { id: 'horas_estimadas', label: 'Tiempo estimado (horas)', tipo: 'number', min: 0, step: 0.5, valor: n.horas_estimadas ?? '' },
    { id: 'fecha', label: 'Fecha de ejecución', tipo: 'date', valor: n.fecha_ejecucion || '' },
    { id: 'motivo', label: 'Motivo (si cambiás una fecha ya puesta)', tipo: 'textarea' }],
  async (v) => { await rpc('mt_novedad_asignar', { p_id: n.id, p: v }); await hecho('Asignada.', n.id); }, { nota: n.titulo });
}
function editarNov(n) {
  const eqs = EQ.filter((e) => e.activo && CATS.includes(e.area));
  pedirDatos('Editar · #' + n.id, [
    { id: 'titulo', label: 'Qué pasa', tipo: 'textarea', req: true, valor: n.titulo },
    { id: 'area', label: 'Categoría', tipo: 'select', opciones: CATS.map((c) => [c, CAT[c]]), valor: n.area },
    { id: 'prioridad', label: 'Urgencia', tipo: 'select', opciones: [['baja', 'Baja'], ['normal', 'Normal'], ['alta', 'Alta']], valor: n.prioridad === 'urgente' ? 'alta' : n.prioridad },
    { id: 'equipo_id', label: 'Equipo (si es de una máquina o equipo de frío)', tipo: 'select', opciones: [['', '—'], ...eqs.map((e) => [e.id, CAT[e.area] + ' · ' + e.codigo + ' · ' + e.nombre])], valor: n.equipo_id || '' },
    { id: 'sector_id', label: 'Sector', tipo: 'select', opciones: [['', '—'], ...SEC.map((x) => [x.id, x.nombre])], valor: n.sector_id || '' },
    { id: 'descripcion', label: 'Notas', tipo: 'textarea', valor: n.descripcion || '' },
    { id: 'equipo_parado', label: 'El equipo está parado', tipo: 'check', valor: n.equipo_parado }],
  async (v) => { await rpc('mt_novedad_editar', { p_id: n.id, p: v }); await hecho('Novedad corregida.', n.id); });
}
function presupuesto(n) {
  pedirDatos('Presupuesto · #' + n.id, [
    { id: 'proveedor', label: 'Proveedor', valor: n.presu_proveedor || '' },
    { id: 'monto', label: 'Monto $ sin IVA', tipo: 'number', min: 0, req: true, valor: n.presu_monto ?? '' },
    { id: 'detalle', label: 'Detalle', tipo: 'textarea', valor: n.presu_detalle || '' },
    { id: 'archivo', label: 'Archivo del presupuesto (PDF o foto, opcional)', tipo: 'file', accept: 'application/pdf,image/*', ancho: true }],
  async (v) => {
    const archivo = v.archivo ? await subir('presupuestos', v.archivo, v.archivo.type.startsWith('image/')) : null;
    await rpc('mt_presupuesto_cargar', { p_id: n.id, p: { proveedor: v.proveedor, monto: v.monto, detalle: v.detalle, archivo } });
    await hecho('Presupuesto cargado. Espera la aprobación de administración.', n.id);
  }, { nota: n.titulo });
}
function resolverPresu(n, ok) {
  pedirDatos((ok ? 'Aprobar' : 'Rechazar') + ' presupuesto · #' + n.id, [{ id: 'com', label: ok ? 'Comentario (opcional)' : 'Motivo del rechazo', tipo: 'textarea', req: !ok }],
    async (v) => { await rpc('mt_presupuesto_resolver', { p_id: n.id, p_aprobado: ok, p_comentario: v.com || null }); await hecho(ok ? 'Presupuesto aprobado.' : 'Presupuesto rechazado.', n.id); },
    { nota: n.titulo + ' · ' + (n.presu_proveedor || 'Sin proveedor') + ' · ' + F.pesos(n.presu_monto) + ' sin IVA' + (n.presu_detalle ? ' · ' + n.presu_detalle : ''), ok: ok ? 'Aprobar' : 'Rechazar' });
}
function reabrir(n) {
  pedirDatos('Reabrir · #' + n.id, [{ id: 'motivo', label: '¿Por qué se reabre?', tipo: 'textarea', req: true }],
    async (v) => { await rpc('mt_novedad_estado', { p_id: n.id, p_estado: 'reabrir', p: { motivo: v.motivo } }); await hecho('Novedad reabierta.', n.id); }, { ok: 'Reabrir' });
}
function comentar(n) {
  pedirDatos('Comentario · #' + n.id, [{ id: 't', label: 'Comentario', tipo: 'textarea', req: true }],
    async (v) => { await rpc('mt_novedad_comentar', { p_id: n.id, p_texto: v.t }); await hecho('Comentario agregado.', n.id); });
}
function agregarFoto(n) {
  pedirDatos('Agregar foto · #' + n.id, [{ id: 'f', label: 'Foto', tipo: 'file', accept: 'image/*', req: true, ancho: true }],
    async (v) => { const r = await subir('novedades', v.f, true); await rpc('mt_novedad_fotos', { p_id: n.id, p_fotos: [r] }); await hecho('Foto agregada.', n.id); });
}
async function urls(rutas) {
  if (!rutas || !rutas.length) return [];
  const { data, error } = await sb.storage.from('mantenimiento').createSignedUrls(rutas, 3600);
  return error ? [] : data.map((d) => d.signedUrl).filter(Boolean);
}
const lista = (hist) => h('ul', { class: 'hist' }, ...(hist || []).map((x) => h('li', {}, h('b', {}, x.evento), x.detalle ? ' · ' + x.detalle : '',
  x.motivo ? h('div', { class: 'm' }, 'Motivo: ' + x.motivo) : null, h('div', { class: 'q' }, F.fechaHora(x.creado_en) + ' · ' + (x.usuario_nombre || '—')))));
async function verNovedad(id) {
  const n = NOV.find((x) => x.id === id); if (!n) return;
  const ab = ABIERTA(n);
  $('#dTit').textContent = '#' + n.id + ' · ' + n.titulo;
  const dato = (et, v) => h('div', {}, h('span', {}, et), v || '—');
  const cu = $('#dCuerpo'); poner(cu, h('p', { class: 'mut' }, 'Cargando…'));
  if (!dlg.open) dlg.showModal();
  const [{ data: hist }, fotos, presuUrl, senUrl] = await Promise.all([
    sb.from('mant_historial').select('*').eq('novedad_id', id).order('creado_en'),
    urls(n.fotos), n.presu_archivo ? urls([n.presu_archivo]) : Promise.resolve([]), n.senasa_archivo ? urls([n.senasa_archivo]) : Promise.resolve([])]);
  const btn = (t, f, pri) => h('button', { type: 'button', class: pri ? 'pri' : null, onclick: f }, t);
  const acc = [];
  if (ab && RESUELVE) acc.push(btn('Terminada', () => resolver(n, 'terminada'), true));
  if (ab && GESTIONA) acc.push(btn('Posponer', () => resolver(n, 'posponer')), btn('Cancelar', () => resolver(n, 'cancelar')));
  const acc2 = [];
  if (ab && GESTIONA) acc2.push(btn('Asignar quién y cuándo', () => asignar(n)), btn('Editar', () => editarNov(n)));
  if (ab && puede('presupuestar')) acc2.push(btn(n.presu_estado ? 'Cambiar presupuesto' : 'Cargar presupuesto', () => presupuesto(n)));
  if (ab && puede('aprobar') && n.presu_estado === 'pendiente') acc2.push(btn('Aprobar presupuesto', () => resolverPresu(n, true), true), btn('Rechazar presupuesto', () => resolverPresu(n, false)));
  if (!ab && GESTIONA) acc2.push(btn('Reabrir', () => reabrir(n)));
  if (puede('senasa_marcar')) acc2.push(btn(n.senasa ? 'Datos de SENASA' : 'Marcar como pedido de SENASA', () => datosSenasa(n)));
  acc2.push(btn('Agregar foto', () => agregarFoto(n)), btn('Comentar', () => comentar(n)));
  poner(cu,
    h('div', { class: 'acciones' }, chip('e-' + n.estado, ESTADO[n.estado] + (n.estado === 'unificada' ? ' en #' + n.unificada_en : '')),
      chip('p-' + n.prioridad, 'Urgencia ' + URG[n.prioridad].toLowerCase()), h('span', { class: 'chip c-' + n.area }, CAT[n.area]),
      n.equipo_parado && ab ? chip('a-vencida', 'Equipo parado') : null),
    h('div', { class: 'datos' },
      dato('Fecha', F.fechaHora(n.creado_en)), dato('Pidió', n.reporta || n.cargado_nombre), dato('Cargó', n.cargado_nombre),
      dato('Equipo', n.equipo_id ? n.equipo_codigo + ' · ' + n.equipo_nombre : null), dato('Sector', n.sector_nombre),
      ab && n.fecha_ejecucion ? dato('Se hace / se retoma', F.fecha(n.fecha_ejecucion)) : null,
      n.reprogramaciones ? dato('Pospuesta', n.reprogramaciones + ' vez/veces · ' + n.ultimo_motivo) : null,
      n.responsable_nombre ? dato('Responsable', n.responsable_nombre + (n.horas_estimadas ? ' · ' + num(n.horas_estimadas) + ' h' : '')) : null,
      n.estado === 'hecha' ? dato('Terminada', F.fecha(n.hecha_fecha) + ' por ' + (n.hecha_por_nombre || '—')) : null),
    n.senasa ? h('div', { class: 'sen-box' }, h('b', {}, 'Pedido de SENASA '), chipSen(n),
      h('div', {}, 'Visita: ' + (n.senasa_visita ? F.fecha(n.senasa_visita) : '—') + ' · Acta: ' + (n.senasa_acta || '—') + ' · Plazo: ' + (n.senasa_plazo ? F.fecha(n.senasa_plazo) : 'sin plazo')),
      senUrl[0] ? h('a', { href: senUrl[0], target: '_blank', rel: 'noopener' }, 'Ver el acta') : null) : null,
    n.descripcion ? h('p', { style: 'margin:0;white-space:pre-wrap' }, n.descripcion) : null,
    n.trabajo ? h('div', { class: 'presu' }, h('b', {}, 'Qué se hizo: '), n.trabajo) : null,
    n.presu_estado ? h('div', { class: 'presu' }, h('b', {}, 'Presupuesto '), chip(n.presu_estado === 'aprobado' ? 'e-hecha' : n.presu_estado === 'rechazado' ? 'a-vencida' : 'a-hoy', n.presu_estado),
      h('div', {}, (n.presu_proveedor || 'Sin proveedor') + ' · ' + F.pesos(n.presu_monto) + ' sin IVA'), n.presu_detalle ? h('div', { class: 'mut' }, n.presu_detalle) : null,
      n.presu_resuelto_por ? h('div', { class: 'mut' }, (n.presu_estado === 'aprobado' ? 'Aprobó ' : 'Rechazó ') + n.presu_resuelto_por + ' el ' + F.fechaHora(n.presu_resuelto_en) + (n.presu_comentario ? ': ' + n.presu_comentario : '')) : null,
      presuUrl[0] ? h('a', { href: presuUrl[0], target: '_blank', rel: 'noopener' }, 'Ver archivo del presupuesto') : null) : null,
    fotos.length ? h('div', { class: 'fotos' }, ...fotos.map((u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, h('img', { src: u, alt: 'Foto de la novedad' })))) : null,
    acc.length ? h('div', { class: 'acciones' }, ...acc) : null,
    h('div', { class: 'acciones' }, ...acc2),
    h('h3', {}, 'Historial'), lista(hist));
}

