// RRHH · parte 1: novedades, presentismo, quincena, contador, sábados, legajos y configuración.
(async () => {
const $ = (s) => document.querySelector(s);
const TZ = 'America/Argentina/Buenos_Aires';
const h = (tag, at = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of hijos.flat()) if (c != null && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
};
const rc = (el, ...k) => el.replaceChildren(...k.flat().filter((x) => x != null && x !== false));
let toastT;
function toast(t, mal) { const x = $('#toast'); x.textContent = t; x.className = mal ? 'mal' : ''; x.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (x.hidden = true), mal ? 7000 : 3500); }
const errTxt = (e) => (e && (e.message || e.error_description)) || String(e);
async function rpc(fn, a) { const { data, error } = await sb.rpc(fn, a || {}); if (error) throw error; return data; }
const hm = (t) => t ? new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ }) : '—';
const hhmm = (min) => min == null ? '—' : Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0');
const pad = (n) => String(n).padStart(2, '0');
const hoyAR = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const sumar = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const diaTxt = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const nom = (r) => r.apellido + ' ' + r.nombre;
document.querySelectorAll('dialog [data-cerrar]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));


const pesos = (n) => '$ ' + Math.round(+n || 0).toLocaleString('es-AR');
const hs = (m) => ((m || 0) / 60).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const hs1 = (m) => ((m || 0) / 60).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const fc = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
const fcc = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const dSem = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'short' });
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) + 1;
const kpi = (et, v, sub, cls) => h('div', { class: 'kpi' }, h('div', { class: 'et' }, et), h('div', { class: 'v ' + (cls || '') }, v), sub ? h('div', { class: 's' }, sub) : null);
const vacio = (n, t) => h('tr', {}, h('td', { colspan: n, class: 'vacio' }, t));
const chip = (t, c) => h('span', { class: 'chip c-' + c }, t);
const bot = (t, f, c) => h('button', { type: 'button', class: c || 'chico', onclick: (e) => { e.stopPropagation(); f(e); } }, t);
const mover = (mes, n) => { const [a, m] = mes.split('-').map(Number); const d = new Date(a, m - 1 + n, 1, 12); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
async function copiar(filas) {
  const t = filas.map((f) => f.map((x) => String(x == null ? '' : x).replace(/[\t\n]+/g, ' ')).join('\t')).join('\n');
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast('Copiado: pegalo en Excel.');
}
// Ejecuta una acción, avisa si falla y evita el doble clic
let ocupado = false;
async function hacer(f, ok) {
  if (ocupado) return false; ocupado = true;
  try { await f(); if (ok) toast(ok); return true; } catch (e) { toast(errTxt(e), true); return false; } finally { ocupado = false; }
}
// Cuadro de confirmación. campo: texto de la pregunta, o null si no hace falta escribir nada
function pedir(tit, txt, campo, okTxt) {
  return new Promise((res) => {
    const d = $('#dMot'); let r = null;
    $('#dmTit').textContent = tit; $('#dmTxt').textContent = txt; $('#dmL').hidden = !campo; $('#dmEt').textContent = campo || ''; $('#dmIn').value = ''; $('#dmIn').required = !!campo; $('#dmOk').textContent = okTxt || 'Confirmar';
    $('#dmForm').onsubmit = (e) => { e.preventDefault(); r = campo ? $('#dmIn').value.trim() : true; if (r) d.close(); };
    d.onclose = () => res(r); d.showModal();
  });
}
async function cargarXLSX() {
  if (window.XLSX) return;
  await new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; sc.onload = ok; sc.onerror = () => mal(new Error('no se pudo cargar el lector de Excel')); document.head.append(sc); });
}
async function tabla(q) { const { data, error } = await q; if (error) throw error; return data || []; }

// ---------- Sesión y permisos ----------
const s = await exigirPanel('rrhh'); if (!s) return;
const P = (x) => puedeSolapa(s.perfil, 'rrhh', x);
const DIR = ['admin', 'direccion'].includes(s.perfil.rol);
$('#salir').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };
$('#sub').textContent = s.perfil.nombre || '';
sb.from('fichadas').select('momento').order('momento', { ascending: false }).limit(1).then(({ data }) => {
  $('#sub').textContent = (s.perfil.nombre || '') + (data && data[0] ? ' · Última fichada: ' + fc(new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(data[0].momento))) + ' ' + hm(data[0].momento) : ' · Todavía no hay fichadas');
});

let EMP = [], TIPOS = [];
try {
  EMP = await rpc('rrhh_empleados');
  if (P('novedades') || P('legajos') || P('config')) TIPOS = await tabla(sb.from('rrhh_tipos_novedad').select('*').order('orden').order('nombre'));
} catch (e) {
  $('#falta').textContent = 'No se pudo abrir RRHH. Si es la primera vez, falta correr 24_rrhh.sql en Supabase. Detalle: ' + errTxt(e); $('#falta').hidden = false;
  document.querySelectorAll('#tabs button').forEach((b) => (b.disabled = true)); return;
}
const nomE = (id) => { const e = EMP.find((x) => x.id === id); return e ? nom(e) : '—'; };
const tipoDe = (id) => TIPOS.find((x) => x.id === id) || {};
const opEmp = (primero) => [h('option', { value: '' }, primero), ...EMP.filter((e) => e.activo).map((e) => h('option', { value: e.id }, nom(e)))];
for (const [id, t] of [['#nEmp', 'Elegí…'], ['#nfEmp', 'Todos'], ['#ppEmp', 'Elegí…']]) rc($(id), opEmp(t));

const CARGAR = {};
const tabs = [...document.querySelectorAll('#tabs button')];
tabs.forEach((b) => (b.hidden = !P(b.dataset.t)));
function irA(t) {
  tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
  document.querySelectorAll('main > section').forEach((x) => (x.hidden = x.id !== 't-' + t));
  return CARGAR[t]().catch((e) => toast('No se pudieron leer los datos: ' + errTxt(e), true));
}
tabs.forEach((b) => (b.onclick = () => { if (SAB_CAMB.size && !confirmarSalida()) return; irA(b.dataset.t); }));

// =====================================================================
// NOVEDADES
// =====================================================================
const hoy = hoyAR();
$('#nCargar').hidden = !P('cargar'); $('#nDesde').value = $('#nHasta').value = hoy;
$('#nfD').value = sumar(hoy, -30); $('#nfH').value = sumar(hoy, 60);
const opTipos = () => rc($('#nTipo'), h('option', { value: '' }, 'Elegí…'), TIPOS.filter((t) => t.activo && t.clase !== 'suspension').map((t) => h('option', { value: t.id }, t.nombre)));
opTipos();
function ayudaNov() {
  const t = tipoDe(+$('#nTipo').value), d = $('#nDesde').value, a = $('#nHasta').value;
  $('#nAnioC').hidden = t.clase !== 'vacaciones';
  $('#nAyuda').textContent = !t.id ? '' : [d && a && a >= d ? dias(d, a) + (dias(d, a) === 1 ? ' día corrido.' : ' días corridos.') : '',
    t.doble_visto ? 'Necesita el visto del encargado de planta y el de RRHH.' : 'Queda aprobada al guardar.', t.afecta_premio ? 'Cuenta como ausente: pierde el premio del mes.' : ''].filter(Boolean).join(' ');
}
$('#nTipo').onchange = ayudaNov; $('#nHasta').onchange = ayudaNov;
function anioVac() { const d = $('#nDesde').value; if (d) $('#nAnio').value = +d.slice(0, 4) - (+d.slice(5, 7) < 10 ? 1 : 0); }
$('#nDesde').onchange = () => { if ($('#nHasta').value < $('#nDesde').value) $('#nHasta').value = $('#nDesde').value; anioVac(); ayudaNov(); }; anioVac();
$('#nForm').onsubmit = async (e) => {
  e.preventDefault(); const t = tipoDe(+$('#nTipo').value);
  if (await hacer(() => rpc('rrhh_novedad_guardar', { p: { empleado_id: +$('#nEmp').value, tipo_id: t.id, desde: $('#nDesde').value, hasta: $('#nHasta').value, nota: $('#nNota').value,
    certificado: $('#nCert').checked, anio_vac: t.clase === 'vacaciones' ? +$('#nAnio').value || null : null } }), t.doble_visto ? 'Guardada: queda para aprobar.' : 'Novedad guardada.')) {
    $('#nEmp').value = ''; $('#nNota').value = ''; $('#nCert').checked = false; CARGAR.novedades(); }
};
const EST = { aprobada: ['Aprobada', 'ok'], pendiente: ['Pendiente', 'warn'], rechazada: ['Rechazada', 'bad'], anulada: ['Anulada', 'mut'] };
let NOV = [];
CARGAR.novedades = async () => {
  let q = sb.from('rrhh_novedades').select('*').order('desde', { ascending: false }).limit(500);
  if ($('#nfD').value) q = q.gte('hasta', $('#nfD').value); if ($('#nfH').value) q = q.lte('desde', $('#nfH').value);
  if ($('#nfEmp').value) q = q.eq('empleado_id', +$('#nfEmp').value); if ($('#nfEst').value) q = q.eq('estado', $('#nfEst').value);
  const [pend, lista] = await Promise.all([tabla(sb.from('rrhh_novedades').select('*').eq('estado', 'pendiente').order('desde')), tabla(q)]);
  NOV = lista;
  rc($('#nPend'), pend.length ? pend.map((n) => h('tr', {}, h('td', {}, nomE(n.empleado_id)), h('td', { class: 'l' }, tipoDe(n.tipo_id).nombre), h('td', { class: 'l' }, fc(n.desde)), h('td', { class: 'l' }, fc(n.hasta)), h('td', {}, dias(n.desde, n.hasta)),
    ...[['enc', n.visto_enc], ['rrhh', n.visto_rrhh]].map(([q2, v]) => h('td', { class: 'l' }, v ? chip('✓ ' + v, 'ok') : P('aprobar_' + q2) ? bot('Aprobar', async () => { if (await hacer(() => rpc('rrhh_novedad_visto', { p_id: n.id, p_quien: q2, p_ok: true }), 'Visto guardado.')) CARGAR.novedades(); }, 'pri chico') : chip('Falta', 'warn'))),
    h('td', { class: 'l' }, P('aprobar_enc') || P('aprobar_rrhh') ? bot('Rechazar', async () => {
      const m = await pedir('Rechazar', nomE(n.empleado_id) + ': ' + tipoDe(n.tipo_id).nombre + ' del ' + fc(n.desde) + ' al ' + fc(n.hasta), '¿Por qué se rechaza?', 'Rechazar');
      if (m && await hacer(() => rpc('rrhh_novedad_visto', { p_id: n.id, p_quien: P('aprobar_enc') ? 'enc' : 'rrhh', p_ok: false, p_motivo: m }), 'Rechazada.')) CARGAR.novedades(); }) : null))) : vacio(8, 'No hay nada para aprobar.'));
  rc($('#nBody'), lista.length ? lista.map((n) => h('tr', {}, h('td', {}, nomE(n.empleado_id)), h('td', { class: 'l' }, tipoDe(n.tipo_id).nombre), h('td', { class: 'l' }, fc(n.desde)), h('td', { class: 'l' }, fc(n.hasta)), h('td', {}, dias(n.desde, n.hasta)),
    h('td', { class: 'l' }, P('cargar') && n.estado !== 'anulada' ? h('input', { type: 'checkbox', checked: n.certificado, 'aria-label': 'Presentó certificado', style: 'width:22px;min-height:22px', onchange: (e) => hacer(() => rpc('rrhh_novedad_certificado', { p_id: n.id, p_si: e.target.checked }), 'Guardado.') }) : n.certificado ? 'Sí' : 'No'),
    h('td', { class: 'l' }, chip(...EST[n.estado])), h('td', { class: 'txt' }, [n.nota, n.cierre_motivo && (EST[n.estado][0] + ': ' + n.cierre_motivo)].filter(Boolean).join(' · ') || '—'), h('td', { class: 'l' }, n.cargado_por),
    h('td', {}, P('cargar') && ['aprobada', 'pendiente'].includes(n.estado) ? bot('Anular', async () => {
      const m = await pedir('Anular novedad', nomE(n.empleado_id) + ': ' + tipoDe(n.tipo_id).nombre + ' del ' + fc(n.desde) + ' al ' + fc(n.hasta), '¿Por qué se anula?', 'Anular');
      if (m && await hacer(() => rpc('rrhh_novedad_anular', { p_id: n.id, p_motivo: m }), 'Novedad anulada.')) CARGAR.novedades(); }) : null))) : vacio(10, 'No hay novedades en esas fechas.'));
};
for (const i of ['#nfD', '#nfH', '#nfEmp', '#nfEst']) $(i).onchange = () => irA('novedades');
$('#nCop').onclick = () => copiar([['Empleado', 'Tipo', 'Desde', 'Hasta', 'Días', 'Certificado', 'Estado'], ...NOV.map((n) => [nomE(n.empleado_id), tipoDe(n.tipo_id).nombre, fc(n.desde), fc(n.hasta), dias(n.desde, n.hasta), n.certificado ? 'Sí' : 'No', EST[n.estado][0]])]);

// =====================================================================
// PRESENTISMO
// =====================================================================
const CAU = { ausencia: 'Ausencia', tarde: 'Llegada tarde', jornada: 'Jornada incompleta', pausa: 'Exceso de pausa' };
$('#pMes').value = hoy.slice(0, 7); $('#ppDia').value = hoy; $('#pPausaC').hidden = !P('justificar'); $('#pTxtJ').hidden = !P('justificar');
let PRE = null, preAb = null;
const avisoDatos = (el, l) => { el.hidden = !l.length; el.textContent = l.length ? 'No hay ninguna fichada de ' + (l.length > 1 ? 'estos días' : 'este día') + ': ' + l.map(fcc).join(', ') + '. No se cuentan como ausencia, así que el resultado está incompleto.' : ''; };
CARGAR.presentismo = async () => { PRE = await rpc('rrhh_premio', { p_mes: $('#pMes').value + '-01' }); dibujarPre(); };
function dibujarPre() {
  const p = PRE.personas, c = PRE.cierre, ed = P('justificar') && !c;
  $('#pNota').textContent = c ? 'Mes cerrado por ' + c.por + ' el ' + fc(c.en.slice(0, 10)) + '.' : PRE.hasta >= hoy ? 'Mes en curso: se actualiza con cada fichada.' : 'Mes terminado, sin cerrar.';
  avisoDatos($('#pAviso'), PRE.sin_datos);
  $('#pCerrar').hidden = !P('quincena'); $('#pCerrar').textContent = c ? 'Reabrir mes' : 'Cerrar mes'; $('#pCerrar').disabled = !c && PRE.hasta >= hoy;
  rc($('#pKpi'), kpi('Lo mantienen entero', p.filter((x) => !+x.pierde).length, 'de ' + p.length, 'ok'), kpi('Perdieron una parte', p.filter((x) => +x.pierde > 0 && +x.pierde < 100).length), kpi('Lo perdieron', p.filter((x) => +x.pierde >= 100).length, null, 'bad'),
    kpi('Total a pagar', pesos(p.reduce((a, x) => a + +x.cobra, 0)), 'premio de ' + pesos(PRE.monto)));
  const filas = [];
  for (const x of p) {
    const act = x.motivos.filter((m) => !m.just_id), cu = {}; act.forEach((m) => (cu[m.causal] = (cu[m.causal] || 0) + 1));
    const ab = () => { preAb = preAb === x.empleado_id ? null : x.empleado_id; dibujarPre(); };
    filas.push(h('tr', { class: 'fila', tabindex: 0, onclick: ab, onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) ab(); } }, h('td', {}, x.empleado), h('td', { class: 'l' }, +x.pierde >= 100 ? chip('Perdido', 'bad') : +x.pierde > 0 ? chip('Parcial', 'warn') : chip('Lo mantiene', 'ok')),
      h('td', {}, +x.pierde ? x.pierde + ' %' : '—'), h('td', {}, pesos(x.cobra)),
      h('td', { class: 'txt' }, Object.entries(cu).map(([k, n]) => CAU[k] + (n > 1 ? ' ×' + n : '')).join(' · ') || '—', x.motivos.length > act.length ? h('span', { class: 'mut' }, ' (' + (x.motivos.length - act.length) + ' justificado' + (x.motivos.length - act.length > 1 ? 's' : '') + ')') : null)));
    if (preAb === x.empleado_id) filas.push(h('tr', { class: 'det' }, h('td', { colspan: 5 }, x.motivos.length ? h('table', {}, h('tbody', {}, x.motivos.map((m) => h('tr', { class: m.just_id ? 'just' : '' },
      h('td', {}, dSem(m.fecha) + ' ' + fcc(m.fecha)), h('td', { class: 'l' }, CAU[m.causal]), h('td', { class: 'txt' }, m.detalle + (m.just_id ? ' · Justificado por ' + m.just_por + ': ' + m.just_motivo : '')), h('td', {}, m.just_id ? '—' : m.pct + ' %'),
      h('td', {}, !ed ? null : m.just_id ? bot('Deshacer', async () => { if (await hacer(() => rpc('rrhh_premio_deshacer', { p_id: m.just_id }), 'Vuelve a contar.')) irA('presentismo'); })
        : h('div', { class: 'acc' }, bot('Justificar', async () => { const t = await pedir('Justificar', x.empleado + ' · ' + fcc(m.fecha) + ' · ' + CAU[m.causal] + ' (' + m.detalle + ')', '¿Por qué se justifica? (sin motivos médicos)', 'Justificar');
          if (t && await hacer(() => rpc('rrhh_premio_justificar', { p_empleado: x.empleado_id, p_fecha: m.fecha, p_causal: m.causal, p_pausa_id: m.pausa_id, p_motivo: t }), 'Justificado: ya no descuenta.')) irA('presentismo'); }),
        m.pausa_id ? bot('Borrar pausa', async () => { if (await hacer(() => rpc('rrhh_premio_deshacer', { p_id: m.pausa_id }), 'Pausa borrada.')) irA('presentismo'); }) : null)))))) : h('span', { class: 'mut' }, 'Sin motivos: mantiene el premio entero.'))));
  }
  rc($('#pBody'), filas.length ? filas : vacio(5, 'No hay empleados con premio en este mes.'));
}
const moverP = (n) => { $('#pMes').value = mover($('#pMes').value, n); irA('presentismo'); };
$('#pAnt').onclick = () => moverP(-1); $('#pSig').onclick = () => moverP(1); $('#pMes').onchange = () => $('#pMes').value && irA('presentismo');
$('#pPausa').onsubmit = async (e) => { e.preventDefault(); if (await hacer(() => rpc('rrhh_premio_pausa', { p_empleado: +$('#ppEmp').value, p_fecha: $('#ppDia').value, p_minutos: +$('#ppMin').value }), 'Exceso de pausa guardado.')) { $('#ppMin').value = ''; $('#pMes').value = $('#ppDia').value.slice(0, 7); irA('presentismo'); } };
$('#pCop').onclick = () => PRE && copiar([['Empleado', 'Pierde %', 'Cobra', 'Motivos'], ...PRE.personas.map((x) => [x.empleado, x.pierde, x.cobra, x.motivos.map((m) => fcc(m.fecha) + ' ' + CAU[m.causal] + ' (' + m.detalle + ')' + (m.just_id ? ' justificado' : '')).join('; ')])]);
async function cierre(tipo, datos, tab) {
  if (datos.cierre) { const m = await pedir('Reabrir', 'Se vuelve a calcular con los datos de hoy.', '¿Por qué se reabre?', 'Reabrir'); if (m && await hacer(() => rpc('rrhh_reabrir', { p_id: datos.cierre.id, p_motivo: m }), 'Reabierto.')) irA(tab); }
  else if (await pedir('Cerrar', 'Del ' + fc(datos.desde) + ' al ' + fc(datos.hasta) + '. Los números quedan fijos aunque después se corrija una fichada.' + (datos.sin_datos.length ? ' Atención: hay ' + datos.sin_datos.length + ' día(s) sin fichadas.' : ''), null, 'Cerrar') && await hacer(() => rpc('rrhh_cerrar', { p_tipo: tipo, p_desde: datos.desde }), 'Cerrado.')) irA(tab);
}
$('#pCerrar').onclick = () => PRE && cierre('premio', PRE, 'presentismo');

// =====================================================================
// QUINCENA
// =====================================================================
$('#qMes').value = hoy.slice(0, 7); $('#qQ').value = +hoy.slice(8) <= 15 ? '1' : '2';
let QUI = null;
CARGAR.quincena = async () => { QUI = await rpc('rrhh_quincena', { p_desde: $('#qMes').value + ($('#qQ').value === '1' ? '-01' : '-16') }); dibujarQ(); };
const novTxt = (x) => x.novedades.map((n) => n.tipo + ' ' + fcc(n.desde) + (n.hasta !== n.desde ? ' al ' + fcc(n.hasta) : '') + ' (' + n.dias + (n.dias === 1 ? ' día' : ' días') + (n.certificado ? ', con certificado' : '') + (n.paga ? '' : ', sin goce') + ')').join('; ');
const colsQ = () => ['Legajo', 'Empleado', 'Días trabajados', 'Horas', 'Feriados trabajados', 'Horas en feriado', 'Ausencias sin novedad', 'Llegadas tarde', 'Novedades'];
const filaQ = (x) => [x.legajo, x.empleado, x.ficha ? x.dias : 'No ficha', x.ficha ? hs1(x.min_norm) : '', x.fer_dias || '', x.fer_min ? hs1(x.fer_min) : '', x.aus_sin ? x.aus_sin + ' (' + x.aus_fechas.map(fcc).join(', ') + ')' : '', x.tardes ? x.tardes + ' (' + x.tarde_min + ' min)' : '', novTxt(x)];
function dibujarQ() {
  const c = QUI.cierre, p = QUI.personas;
  $('#qTit').textContent = 'Quincena del ' + fcc(QUI.desde) + ' al ' + fc(QUI.hasta);
  const ss = p.filter((x) => +x.sin_salida), aus = p.reduce((a, x) => a + +x.aus_sin, 0);
  $('#qNota').textContent = c ? 'Cerrada por ' + c.por + ' el ' + fc(c.en.slice(0, 10)) + '.' : [QUI.hasta >= hoy ? 'Quincena en curso.' : 'Terminada, sin cerrar.', ss.length ? 'Falta fichar la salida: ' + ss.map((x) => x.empleado + ' (' + x.sin_salida + ')').join(', ') + '.' : '', aus ? aus + ' ausencia(s) sin novedad cargada.' : ''].filter(Boolean).join(' ');
  avisoDatos($('#qAviso'), QUI.sin_datos);
  $('#qCerrar').textContent = c ? 'Reabrir quincena' : 'Cerrar quincena'; $('#qCerrar').disabled = !c && QUI.hasta >= hoy;
  const izq = new Set(['Legajo', 'Empleado', 'Novedades', 'Ausencias sin novedad', 'Llegadas tarde']), cs = colsQ();
  rc($('#qHead'), h('tr', {}, cs.map((t) => h('th', { class: izq.has(t) ? 'l' : '' }, t))));
  rc($('#qBody'), p.length ? p.map((x) => h('tr', {}, filaQ(x).map((v, i) => h('td', { class: cs[i] === 'Novedades' || cs[i] === 'Ausencias sin novedad' ? 'txt' : izq.has(cs[i]) ? 'l' : '' }, v === '' ? '—' : v)))) : vacio(cs.length, 'Sin empleados.'));
}
$('#qMes').onchange = $('#qQ').onchange = () => $('#qMes').value && irA('quincena');
const moverQ = (n) => { const seg = $('#qQ').value === '2'; if ((n > 0) === seg) $('#qMes').value = mover($('#qMes').value, n); $('#qQ').value = seg ? '1' : '2'; irA('quincena'); };
$('#qAnt').onclick = () => moverQ(-1); $('#qSig').onclick = () => moverQ(1);
$('#qCop').onclick = () => QUI && copiar([['Frigorífico Jerona · Quincena del ' + fc(QUI.desde) + ' al ' + fc(QUI.hasta) + ' · Lunes a viernes'], colsQ(), ...QUI.personas.map(filaQ)]);
$('#qCerrar').onclick = () => QUI && cierre('quincena', QUI, 'quincena');

// =====================================================================
// DEL CONTADOR: netos de quincena, SAC y vacaciones
// =====================================================================
const PLN = { jerona: 'Jerona', otra: 'Otra planilla' }, TIT = { quincena: 'Quincena', sac: 'SAC', vacaciones: 'Vacaciones' };
let kT = 'quincena', KP = null, KN = [], KNOM = new Map(), KEXC = [];
$('#kMes').value = hoy.slice(0, 7); $('#kQ').value = +hoy.slice(8) <= 15 ? '1' : '2'; $('#kAnio').value = hoy.slice(0, 4); $('#kS').value = +hoy.slice(5, 7) <= 6 ? '1' : '2';
function verTipoK() {
  document.querySelectorAll('#kTipo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === kT)));
  $('#kMesL').hidden = kT === 'vacaciones'; $('#kQL').hidden = kT !== 'quincena'; $('#kSL').hidden = kT !== 'sac';
  $('#kPagoT').textContent = kT === 'vacaciones' ? 'Fecha de pago *' : 'Fecha de pago (opcional)';
}
document.querySelectorAll('#kTipo button').forEach((b) => (b.onclick = () => { kT = b.dataset.v; verTipoK(); if (KP) dibujarK(); })); verTipoK();
const finMes = (m) => sumar(mover(m, 1) + '-01', -1);
function periodoK() {
  const m = $('#kMes').value;
  if (kT === 'vacaciones') { const f = $('#kPago').value; return f ? { desde: f, hasta: f } : null; }
  if (!m) return null;
  if (kT === 'quincena') return $('#kQ').value === '1' ? { desde: m + '-01', hasta: m + '-15' } : { desde: m + '-16', hasta: finMes(m) };
  return $('#kS').value === '1' ? { desde: m.slice(0, 4) + '-01-01', hasta: m.slice(0, 4) + '-06-30' } : { desde: m.slice(0, 4) + '-07-01', hasta: m.slice(0, 4) + '-12-31' };
}
const perTxt = (x) => x.tipo === 'quincena' ? 'Quincena ' + fcc(x.desde) + ' al ' + fc(x.hasta) : x.tipo === 'sac' ? (x.desde.slice(5, 7) === '01' ? '1º' : '2º') + ' SAC ' + x.desde.slice(0, 4) : 'Vacaciones pagadas el ' + fc(x.desde);
const normK = (t) => norm(String(t || '').replace(/[.,]/g, ' '));
function importeK(v) {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  const t = String(v == null ? '' : v).replace(/[$\s\u00a0]/g, ''); if (!t || !/^-?[\d.,]+$/.test(t)) return null;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t); return Number.isFinite(n) ? n : null;
}
function fechaK(v) {
  if (v instanceof Date) return new Date(v.getTime() + 432e5).toISOString().slice(0, 10);
  const m = String(v || '').trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/); return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : null;
}
// Busca al empleado: primero por los nombres ya usados; si no, cuando todas las palabras de uno están en el otro y hay uno solo
function empleadoK(nombre) {
  const c = normK(nombre); if (KNOM.has(c)) return KNOM.get(c);
  const a = new Set(c.split(' ')); const l = EMP.filter((e) => { const b = new Set(normK(e.apellido + ' ' + e.nombre).split(' ')); return [...a].every((x) => b.has(x)) || [...b].every((x) => a.has(x)); });
  return l.length === 1 ? l[0].id : null;
}
const excluidoK = (nombre) => { const p = normK(nombre).split(' '); return KEXC.some((x) => p.includes(x)); };
// Lee las hojas: cada encabezado con "Neto" abre un bloque; un renglón con números y sin nombre es el total del bloque
function leerK(libro, archivo) {
  const items = [], avisos = []; let total = 0, hayTotal = false, texto = archivo;
  for (const hn of libro.SheetNames) {
    const filas = XLSX.utils.sheet_to_json(libro.Sheets[hn], { header: 1, raw: true, defval: null }); let col = null;
    for (const f of filas) {
      const n = f.map((x) => (typeof x === 'string' ? normK(x) : ''));
      const iN = n.findIndex((x) => /^neto\b/.test(x)), iNom = n.findIndex((x) => /^(apellido|nombre|empleado)/.test(x));
      if (iN >= 0 && iNom >= 0) {
        const sep = n[iNom] === 'apellido' ? n.indexOf('nombre') : -1, b = (r) => n.findIndex((x) => r.test(x));
        col = { neto: iN, nom: iNom, nom2: sep, pl: n.some((x) => x.startsWith('remunerativo')) ? 'otra' : 'jerona', d: b(/^(desde|inicio)/), h: b(/^(hasta|fin)/), dias: b(/^(dias|cant)/) }; continue;
      }
      if (!col) { texto += ' ' + f.filter((x) => typeof x === 'string').join(' '); continue; }
      const nombre = [f[col.nom], col.nom2 >= 0 ? f[col.nom2] : null].filter((x) => typeof x === 'string' && x.trim()).join(' ').replace(/\s+/g, ' ').trim();
      if (!nombre || /^total/i.test(nombre)) { const nums = f.map((x) => importeK(x)).filter((x) => x > 0); if (nums.length) { total += Math.max(...nums); hayTotal = true; } continue; }
      const neto = importeK(f[col.neto]);
      if (excluidoK(nombre)) { avisos.push(nombre + ' no se carga acá: lo maneja dirección.'); if (neto) { total -= neto; } continue; }
      if (!neto) { avisos.push(nombre + ' está sin neto.'); }
      items.push({ planilla: col.pl, nombre, neto, empleado_id: empleadoK(nombre), vac_desde: col.d >= 0 ? fechaK(f[col.d]) : null, vac_hasta: col.h >= 0 ? fechaK(f[col.h]) : null, vac_dias: col.dias >= 0 ? importeK(f[col.dias]) : null });
    }
  }
  return { items, avisos, total: hayTotal ? Math.round(total * 100) / 100 : null, texto: norm(texto.replace(/_/g, ' ')), archivo };
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function detectarK(t) {
  if (/vacacion/.test(t)) kT = 'vacaciones'; else if (/\bsac\b|aguinaldo/.test(t)) kT = 'sac'; else if (/quinc|\b[12] ?q\b/.test(t)) kT = 'quincena';
  const an = (t.match(/\b(20\d\d)\b/) || [])[1]; let mes = MESES.findIndex((m) => t.includes(m)) + 1; if (!mes) { const x = t.match(/\b(0?[1-9]|1[0-2])[ -\/](20\d\d)\b/); if (x) mes = +x[1]; }
  if (an && mes) $('#kMes').value = an + '-' + pad(mes);
  if (kT === 'quincena') { const q = t.match(/\b([12]) ?(?:q\b|ra\b|da\b|°|º)? ?q?uinc|\b([12]) ?q\b/); if (q) $('#kQ').value = q[1] || q[2]; }
  if (kT === 'sac') { const q = t.match(/\b([12]) ?(?:er|do|ro|°|º)? ?sac/); $('#kS').value = q ? q[1] : mes && mes <= 7 ? '1' : '2'; }
  verTipoK();
}
$('#kElegir').onclick = () => $('#kFile').click();
$('#kFile').onchange = async () => {
  const f = $('#kFile').files[0]; $('#kFile').value = ''; if (!f) return;
  await hacer(async () => {
    await cargarXLSX();
    const r = leerK(XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true }), f.name);
    if (!r.items.length) throw new Error('No encontré personas en el archivo: tiene que tener una columna con el nombre y otra que diga "Neto".');
    detectarK(r.texto); KP = r; dibujarK();
  });
};
$('#kMano').onclick = () => { if (!KP || !KP.mano) KP = { mano: true, items: [], avisos: [], total: null, archivo: null }; KP.items.push({ planilla: 'jerona', nombre: '', neto: null, empleado_id: null }); dibujarK(); };
$('#kCancelar').onclick = () => { KP = null; $('#kPrev').hidden = true; };
function resumenK() {
  const s0 = KP.items.reduce((a, x) => a + (+x.neto || 0), 0), falta = KP.items.filter((x) => !x.empleado_id).length, av = KP.avisos.slice();
  if (KP.total != null && Math.abs(KP.total - s0) >= 1) av.push('El total del archivo es ' + pesos(KP.total) + ' y las personas suman ' + pesos(s0) + ': revisalo antes de guardar.');
  if (falta) av.push('Falta elegir quién es en ' + falta + ' renglón(es).');
  $('#kRes').textContent = KP.items.length + (KP.items.length === 1 ? ' persona' : ' personas') + ' · suman ' + pesos(s0) + (KP.total != null && Math.abs(KP.total - s0) < 1 ? ' · coincide con el total del archivo ✓' : '');
  $('#kAviso').hidden = !av.length; $('#kAviso').textContent = av.join(' ');
}
function dibujarK() {
  $('#kPrev').hidden = false; const vac = kT === 'vacaciones';
  rc($('#kHead'), h('tr', {}, ['Planilla', KP.mano ? null : 'En el archivo', 'Empleado'].filter(Boolean).map((t) => h('th', { class: 'l' }, t)), h('th', {}, 'Neto'), vac ? ['Desde', 'Hasta', 'Días'].map((t) => h('th', { class: 'l' }, t)) : null, h('th', {})));
  const inp = (x, k, tipo, at) => h('input', { type: tipo, value: x[k] ?? '', 'aria-label': k, ...at, onchange: (e) => { x[k] = tipo === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value || null; if (k !== 'neto' && x.vac_desde && x.vac_hasta && k !== 'vac_dias') { x.vac_dias = dias(x.vac_desde, x.vac_hasta); dibujarK(); } resumenK(); } });
  rc($('#kBody'), KP.items.map((x, i) => h('tr', {}, h('td', {}, h('select', { 'aria-label': 'Planilla', onchange: (e) => (x.planilla = e.target.value) }, Object.entries(PLN).map(([v, t]) => h('option', { value: v, selected: v === x.planilla }, t)))),
    KP.mano ? null : h('td', { class: 'l' }, x.nombre),
    h('td', { class: 'l' }, h('select', { 'aria-label': 'Empleado', style: x.empleado_id ? '' : 'border-color:var(--bad)', onchange: (e) => { x.empleado_id = +e.target.value || null; if (KP.mano) x.nombre = nomE(x.empleado_id); e.target.style.borderColor = x.empleado_id ? '' : 'var(--bad)'; resumenK(); } }, h('option', { value: '' }, 'Elegí…'), EMP.filter((e) => !excluidoK(e.apellido) && (e.activo || e.id === x.empleado_id)).map((e) => h('option', { value: e.id, selected: e.id === x.empleado_id }, nom(e))))),
    h('td', {}, KP.mano ? inp(x, 'neto', 'number', { min: 0, step: '0.01', style: 'width:150px;text-align:right' }) : x.neto ? pesos(x.neto) : '—'),
    vac ? [h('td', {}, inp(x, 'vac_desde', 'date')), h('td', {}, inp(x, 'vac_hasta', 'date')), h('td', {}, inp(x, 'vac_dias', 'number', { min: 1, max: 90, class: 'num' }))] : null,
    h('td', {}, KP.mano ? bot('Quitar', () => { KP.items.splice(i, 1); if (KP.items.length) dibujarK(); else $('#kCancelar').click(); }) : null))));
  resumenK();
}
$('#kGuardar').onclick = async () => {
  const p = periodoK(); if (!p) return toast(kT === 'vacaciones' ? 'Falta la fecha de pago.' : 'Falta el mes.', true);
  const ya = KN.filter((x) => x.tipo === kT && x.desde === p.desde && KP.items.some((i) => i.planilla === x.planilla && (!KP.mano || i.empleado_id === x.empleado_id)));
  if (!await pedir('Guardar', perTxt({ tipo: kT, ...p }) + ': ' + $('#kRes').textContent + '.' + (ya.length ? ' Reemplaza a ' + ya.length + ' persona(s) ya cargadas en ese período.' : '') + ($('#kAviso').hidden ? '' : ' Atención: ' + $('#kAviso').textContent), null, 'Guardar')) return;
  let r; if (await hacer(async () => { r = await rpc('rrhh_liq_guardar', { p: { tipo: kT, ...p, fecha_pago: $('#kPago').value || null, archivo: KP.archivo, a_mano: !!KP.mano, items: KP.items } }); })) {
    toast('Guardado: ' + r.personas + ' personas, ' + pesos(r.total) + '.' + (r.correcciones ? ' Se mantuvieron ' + r.correcciones + ' correcciones.' : '') + (r.correcciones_perdidas ? ' Cambió el neto y se perdió la corrección de: ' + r.correcciones_perdidas + '.' : ''), !!r.correcciones_perdidas);
    $('#kCancelar').click(); await irA('contador'); $('#kPer').value = kT + '|' + p.desde; dibujarKC();
  }
};
CARGAR.contador = async () => {
  const [n, no, v] = await Promise.all([tabla(sb.from('rrhh_liq_netos').select('*').eq('vigente', true).order('desde', { ascending: false }).limit(1000)), tabla(sb.from('rrhh_liq_nombres').select('clave,empleado_id,trato')), rpc('rrhh_liq_control_vacaciones', { p_anio: +$('#kAnio').value })]);
  KN = n; KNOM = new Map(no.filter((x) => x.empleado_id).map((x) => [x.clave, x.empleado_id])); KEXC = no.filter((x) => x.trato === 'excluido').map((x) => x.clave);
  const per = new Map(); n.forEach((x) => { const k = x.tipo + '|' + x.desde; if (!per.has(k)) per.set(k, x); }); const a = $('#kPer').value;
  rc($('#kPer'), per.size ? [...per].map(([k, x]) => h('option', { value: k }, perTxt(x))) : h('option', { value: '' }, 'Sin cargas')); if (per.has(a)) $('#kPer').value = a;
  dibujarKC();
  const E2 = { coincide: ['Coincide', 'ok'], distinto: ['Fechas distintas', 'warn'], sin_novedad: ['Falta en Novedades', 'bad'], sin_liquidar: ['El contador no las liquidó', 'bad'], sin_fechas: ['Sin fechas para comparar', 'mut'] }, rg = (x, y) => (x ? fc(x) + (y ? ' al ' + fc(y) : '') : '—');
  rc($('#kvBody'), v.length ? v.map((x) => h('tr', {}, h('td', {}, x.empleado), h('td', { class: 'l' }, rg(x.ld, x.lh)), h('td', {}, x.ldias ?? '—'), h('td', { class: 'l' }, rg(x.nd, x.nh)), h('td', {}, x.ndias ?? '—'), h('td', { class: 'l' }, chip(...E2[x.estado])))) : vacio(6, 'Todavía no hay vacaciones del contador cargadas en ese año.'));
};
$('#kAnio').onchange = () => $('#kAnio').value && irA('contador');
const selK = () => { const [t, d] = $('#kPer').value.split('|'); return KN.filter((x) => x.tipo === t && x.desde === d).sort((a, b) => a.planilla.localeCompare(b.planilla) || nomE(a.empleado_id).localeCompare(nomE(b.empleado_id))); };
const finK = (x) => +(x.neto_corregido ?? x.neto);
function dibujarKC() {
  const l = selK(), sm = (q) => q.reduce((a, x) => a + finK(x), 0), vac = l[0] && l[0].tipo === 'vacaciones';
  $('#kNota').textContent = l[0] && l[0].fecha_pago ? 'Fecha de pago: ' + fc(l[0].fecha_pago) + '.' : '';
  rc($('#kKpi'), l.length ? [kpi('Total', pesos(sm(l)), l.length + ' personas'), ...Object.entries(PLN).map(([k, t]) => { const q = l.filter((x) => x.planilla === k); return q.length ? kpi(t, pesos(sm(q)), q.length + ' personas') : null; }), l.some((x) => x.neto_corregido != null) ? kpi('Corregidos', l.filter((x) => x.neto_corregido != null).length) : null] : []);
  rc($('#kcHead'), h('tr', {}, h('th', { class: 'l' }, 'Empleado'), h('th', { class: 'l' }, 'Planilla'), vac ? [h('th', { class: 'l' }, 'Vacaciones'), h('th', {}, 'Días')] : null, h('th', {}, 'Mandó el contador'), h('th', {}, 'Neto a pagar'), h('th', { class: 'l' }, 'Corrección'), h('th', {})));
  rc($('#kcBody'), l.length ? l.map((x) => h('tr', {}, h('td', {}, nomE(x.empleado_id)), h('td', { class: 'l' }, PLN[x.planilla]), vac ? [h('td', { class: 'l' }, x.vac_desde ? fc(x.vac_desde) + (x.vac_hasta ? ' al ' + fc(x.vac_hasta) : '') : '—'), h('td', {}, x.vac_dias ?? '—')] : null,
    h('td', { class: x.neto_corregido != null ? 'mut' : '' }, pesos(x.neto)), h('td', {}, pesos(finK(x))), h('td', { class: 'txt' }, x.motivo ? x.motivo + ' (' + x.corregido_por + ')' : '—'),
    h('td', {}, h('div', { class: 'acc' }, bot('Corregir', () => corregirK(x)), x.neto_corregido != null ? bot('Volver al original', async () => { if (await hacer(() => rpc('rrhh_liq_corregir', { p_id: x.id, p_neto: null, p_motivo: null }), 'Vuelve el neto del contador.')) irA('contador'); }) : null,
      bot('Quitar', async () => { const m = await pedir('Quitar', nomE(x.empleado_id) + ' · ' + perTxt(x) + ' · ' + pesos(finK(x)), '¿Por qué se quita?', 'Quitar'); if (m && await hacer(() => rpc('rrhh_liq_quitar', { p_id: x.id, p_motivo: m }), 'Quitado.')) irA('contador'); }))))) : vacio(vac ? 8 : 6, 'Todavía no hay nada cargado.'));
}
async function corregirK(x) {
  const t = await pedir('Corregir el neto', nomE(x.empleado_id) + ' · ' + perTxt(x) + ' · el contador mandó ' + pesos(x.neto), 'Neto correcto', 'Seguir'); if (!t) return;
  const n = importeK(t); if (n == null || n < 0) return toast('No entendí el importe: escribilo como 927096 o 927.096,50.', true);
  const m = await pedir('Corregir el neto', 'Pasa de ' + pesos(x.neto) + ' a ' + pesos(n) + '.', '¿Por qué se corrige?', 'Corregir');
  if (m && await hacer(() => rpc('rrhh_liq_corregir', { p_id: x.id, p_neto: n, p_motivo: m }), 'Neto corregido.')) irA('contador');
}
$('#kPer').onchange = dibujarKC;
$('#kCop').onclick = () => { const l = selK(); if (l.length) copiar([[perTxt(l[0])], ['Empleado', 'Planilla', 'Desde', 'Hasta', 'Días', 'Mandó el contador', 'Neto a pagar', 'Corrección'], ...l.map((x) => [nomE(x.empleado_id), PLN[x.planilla], x.vac_desde ? fc(x.vac_desde) : '', x.vac_hasta ? fc(x.vac_hasta) : '', x.vac_dias, String(x.neto).replace('.', ','), String(finK(x)).replace('.', ','), x.motivo])]); };

// =====================================================================
// SÁBADOS (aparte de la quincena)
// =====================================================================
const sabDe = (iso) => { const w = new Date(iso + 'T12:00:00').getDay(); return sumar(iso, w === 6 ? 0 : -(w + 1)); };
$('#sDia').value = sabDe(hoy); $('#seD').value = hoy.slice(0, 4) + '-01-01'; $('#seH').value = hoy;
let SAB = [], ESC = [], VAL = [], sabDia = $('#sDia').value; const SAB_CAMB = new Set();
function confirmarSalida() { if (!window.confirm('Hay cambios del sábado sin guardar. ¿Salir igual?')) return false; SAB_CAMB.clear(); return true; }
const vigente = (e, f) => VAL.filter((v) => v.escala_id === e && v.desde <= f).sort((a, b) => (a.desde < b.desde ? 1 : -1))[0];
CARGAR.sabados = async () => {
  sabDia = sabDe($('#sDia').value || hoy); $('#sDia').value = sabDia; SAB_CAMB.clear();
  const [a, b, c] = await Promise.all([rpc('rrhh_sabado', { p_fecha: sabDia }), tabla(sb.from('rrhh_sabado_escalas').select('*').order('id')), tabla(sb.from('rrhh_sabado_valores').select('*'))]);
  SAB = a; ESC = b; VAL = c; dibujarSab(); dibujarEsc(); await cargarEst();
};
const impSab = (x) => x.estado !== 'vino' ? null : x.pagado_en ? +x.importe : x.escala_id ? (vigente(x.escala_id, sabDia) || {}).valor : null;
function dibujarSab() {
  const v = SAB.filter((x) => x.estado === 'vino'), sinV = v.filter((x) => impSab(x) == null), tot = (l) => l.reduce((t, x) => t + (+impSab(x) || 0), 0);
  rc($('#sKpi'), kpi('Vinieron', v.length, null, 'ok'), kpi('Faltaron', SAB.filter((x) => x.estado === 'falto').length, null, SAB.some((x) => x.estado === 'falto') ? 'bad' : ''), kpi('Total del sábado', pesos(tot(v))), kpi('Falta pagar', pesos(tot(v.filter((x) => !x.pagado_en)))));
  $('#sAviso').hidden = !sinV.length; $('#sAviso').textContent = sinV.length ? 'Hay ' + sinV.length + ' persona(s) sin importe: falta elegir la escala o cargar su valor (abajo, en Escalas y valores).' : '';
  rc($('#sBody'), SAB.map((x) => { const camb = () => { SAB_CAMB.add(x.empleado_id); dibujarSab(); }, fijo = !!x.pagado_en;
    return h('tr', {}, h('td', {}, x.empleado), h('td', { class: 'l' }, x.entrada ? hm(x.entrada) + ' a ' + hm(x.salida) : '—'),
      h('td', { class: 'l' }, h('span', { class: 'seg', role: 'group', 'aria-label': 'Asistencia de ' + x.empleado }, [['vino', 'Vino'], ['falto', 'Faltó'], ['', 'No venía']].map(([e, t]) => h('button', { type: 'button', 'data-e': e, 'aria-pressed': String((x.estado || '') === e), disabled: fijo, onclick: () => { x.estado = e || null; camb(); } }, t)))),
      h('td', { class: 'l' }, x.estado === 'vino' ? h('select', { disabled: fijo, 'aria-label': 'Escala de ' + x.empleado, onchange: (e) => { x.escala_id = +e.target.value || null; camb(); } }, h('option', { value: '' }, 'Elegí…'), ESC.map((k) => h('option', { value: k.id, selected: k.id === x.escala_id }, k.nombre))) : '—'),
      h('td', {}, x.estado === 'vino' ? (impSab(x) == null ? 'Sin valor' : pesos(impSab(x))) : '—'),
      h('td', { class: 'l' }, x.estado !== 'vino' ? '—' : fijo ? h('div', { class: 'acc' }, chip('Pagado ' + fcc(x.pagado_en), 'ok'), bot('Deshacer', () => pagarS(x.empleado_id, false))) : SAB_CAMB.has(x.empleado_id) ? h('span', { class: 'mut' }, 'Guardá primero') : bot('Marcar pagado', () => pagarS(x.empleado_id, true)))); }));
  $('#sGuardar').disabled = !SAB_CAMB.size; $('#sPagar').disabled = !!SAB_CAMB.size || !v.some((x) => !x.pagado_en);
}
$('#sGuardar').onclick = async () => { const it = SAB.filter((x) => SAB_CAMB.has(x.empleado_id)).map((x) => ({ empleado_id: x.empleado_id, estado: x.estado || null, escala_id: x.estado === 'vino' ? x.escala_id : null, nota: x.nota }));
  if (await hacer(() => rpc('rrhh_sabado_guardar', { p_fecha: sabDia, p_items: it }), 'Sábado guardado.')) irA('sabados'); };
async function pagarS(emp, si) { if (SAB_CAMB.size) return toast('Primero guardá los cambios del sábado.', true); if (await hacer(() => rpc('rrhh_sabado_pagar', { p_fecha: sabDia, p_empleado: emp, p_pagado: si }), si ? 'Marcado como pagado.' : 'Marca de pagado sacada.')) irA('sabados'); }
$('#sPagar').onclick = async () => { const f = SAB.filter((x) => x.estado === 'vino' && !x.pagado_en); if (await pedir('Marcar como pagado', f.length + ' personas, ' + pesos(f.reduce((t, x) => t + (+impSab(x) || 0), 0)) + ' en total.', null, 'Marcar pagado')) pagarS(null, true); };
const irSab = (f) => { if (SAB_CAMB.size && !confirmarSalida()) { $('#sDia').value = sabDia; return; } $('#sDia').value = f; irA('sabados'); };
$('#sAnt').onclick = () => irSab(sumar(sabDia, -7)); $('#sSig').onclick = () => irSab(sumar(sabDia, 7)); $('#sDia').onchange = () => irSab($('#sDia').value || hoy);
function dibujarEsc() {
  rc($('#sEsc'), ESC.map((k) => { const v = vigente(k.id, hoy), n = h('input', { value: k.nombre, 'aria-label': 'Nombre' }), val = h('input', { type: 'number', min: 1, step: 'any', 'aria-label': 'Valor nuevo' }), d = h('input', { type: 'date', value: hoy, 'aria-label': 'Desde' });
    return h('tr', {}, h('td', {}, n), h('td', {}, v ? pesos(v.valor) : 'Sin cargar'), h('td', { class: 'l' }, v ? fc(v.desde) : '—'), h('td', { class: 'l' }, val), h('td', { class: 'l' }, d), h('td', {}, bot('Guardar', async () => {
      if (SAB_CAMB.size) return toast('Primero guardá los cambios del sábado.', true);
      if (await hacer(async () => { if (!n.value.trim()) throw new Error('La escala necesita un nombre'); await tabla(sb.from('rrhh_sabado_escalas').update({ nombre: n.value.trim() }).eq('id', k.id).select());
        if (val.value) { if (!(+val.value > 0) || !d.value) throw new Error('Revisá el valor y la fecha'); await tabla(sb.from('rrhh_sabado_valores').upsert({ escala_id: k.id, desde: d.value, valor: +val.value }).select()); } }, 'Escala guardada.')) irA('sabados'); }))); }));
}
let EST_S = { personas: [], sabados: [] }, VT = [];
async function cargarEst() {
  const a = $('#seD').value, b = $('#seH').value; if (!a || !b) return;
  EST_S = await rpc('rrhh_sabados_resumen', { p_desde: a, p_hasta: b });
  const p = EST_S.personas, q = EST_S.sabados, sm = (k) => p.reduce((t, x) => t + +x[k], 0), pc = (x) => Math.round(100 * x.vino / (x.vino + x.falto)) + ' %';
  const vi = sm('vino'), fa = sm('falto'), tot = sm('total'), pag = sm('pagado'), sv = sm('sin_valor');
  rc($('#seKpi'), kpi('Sábados cargados', q.length), kpi('Asistencia', vi + fa ? pc({ vino: vi, falto: fa }) : '—', vi + ' presentes, ' + fa + ' faltas'), kpi('Total', pesos(tot), sv ? sv + ' sin valor cargado' : null), kpi('Falta pagar', pesos(tot - pag), null, tot > pag ? 'bad' : ''));
  rc($('#seP'), p.length ? p.map((x) => h('tr', {}, h('td', {}, x.empleado), h('td', {}, x.vino), h('td', { class: x.falto ? 'bad' : '' }, x.falto), h('td', {}, pc(x)), h('td', {}, pesos(x.total)), h('td', {}, pesos(x.total - x.pagado)))) : vacio(6, 'Todavía no hay sábados cargados.'));
  rc($('#seS'), q.length ? q.map((x) => h('tr', {}, h('td', {}, fc(x.fecha)), h('td', {}, x.vino), h('td', { class: x.falto ? 'bad' : '' }, x.falto), h('td', {}, pesos(x.total)), h('td', {}, pesos(x.total - x.pagado)))) : vacio(5, '—'));
  $('#vtC').hidden = !DIR;
  if (DIR) { VT = await rpc('rrhh_vacaciones_trabajadas', { p_desde: a, p_hasta: b }); rc($('#vtB'), VT.length ? VT.map((x) => h('tr', {}, h('td', {}, x.empleado), h('td', { class: 'l' }, dSem(x.fecha) + ' ' + fc(x.fecha)), h('td', {}, hm(x.entrada)), h('td', {}, hm(x.salida)), h('td', {}, hhmm(x.minutos)))) : vacio(5, 'Nadie en esas fechas.')); }
}
$('#seD').onchange = $('#seH').onchange = () => cargarEst().catch((e) => toast(errTxt(e), true));
$('#seCop').onclick = () => copiar([['Empleado', 'Vino', 'Faltó', 'Total', 'Pagado', 'Falta pagar'], ...EST_S.personas.map((x) => [x.empleado, x.vino, x.falto, x.total, x.pagado, x.total - x.pagado])]);
$('#vtCop').onclick = () => copiar([['Empleado', 'Día', 'Entrada', 'Salida', 'Horas'], ...VT.map((x) => [x.empleado, fc(x.fecha), hm(x.entrada), hm(x.salida), hhmm(x.minutos)])]);

// =====================================================================
// LEGAJOS
// =====================================================================
$('#lAnio').value = +hoy.slice(0, 4) - (+hoy.slice(5, 7) < 10 ? 1 : 0);
let VAC = new Map();
CARGAR.legajos = async () => { VAC = new Map((await rpc('rrhh_vacaciones', { p_anio: +$('#lAnio').value })).map((x) => [x.empleado_id, x])); dibujarLeg(); };
function dibujarLeg() {
  const b = norm($('#lBus').value), l = EMP.filter((e) => e.activo && norm(nom(e) + ' ' + e.legajo + ' ' + (e.sector || '')).includes(b));
  rc($('#lBody'), l.length ? l.map((e) => { const v = VAC.get(e.id) || {}, c = v.dias ?? v.sugerido, q = c == null ? null : c - v.tomados;
    return h('tr', { class: 'fila', tabindex: 0, onclick: () => abrirLeg(e), onkeydown: (k) => { if (k.key === 'Enter') abrirLeg(e); } }, h('td', {}, e.legajo), h('td', { class: 'l' }, nom(e)), h('td', { class: 'l' }, e.sector || '—'), h('td', { class: 'l' }, e.fecha_ingreso ? fc(e.fecha_ingreso) : '—'),
      h('td', {}, c == null ? 'Sin cargar' : v.dias == null ? c + ' (sugerido)' : c), h('td', {}, v.tomados ?? '—'), h('td', {}, v.pendientes || '—'), h('td', { class: q < 0 ? 'bad' : '' }, q ?? '—')); }) : vacio(8, 'No hay empleados que coincidan.'));
}
$('#lBus').oninput = dibujarLeg; $('#lAnio').onchange = () => irA('legajos');
const campo = (t, i) => h('label', { class: 'campo' }, t, i);
async function abrirLeg(e) {
  $('#lgTit').textContent = nom(e); rc($('#lgC'), h('p', { class: 'mut' }, 'Cargando…')); if (!$('#dLeg').open) $('#dLeg').showModal();
  let nov = [], ent, san = [];
  try { [nov, ent, san] = await Promise.all([P('novedades') ? tabla(sb.from('rrhh_novedades').select('*').eq('empleado_id', e.id).eq('estado', 'aprobada').order('desde', { ascending: false }).limit(12)) : [], tabla(sb.from('rrhh_entregas').select('*').eq('empleado_id', e.id).eq('anulada', false).order('fecha', { ascending: false })), P('sanciones') ? tabla(sb.from('rrhh_sanciones').select('*').eq('empleado_id', e.id).order('fecha', { ascending: false })) : []]); }
  catch (er) { toast(errTxt(er), true); return; }
  const an = +$('#lAnio').value, v = VAC.get(e.id) || {};
  const dv = h('input', { type: 'number', min: 0, max: 90, value: v.dias ?? v.sugerido ?? '', required: true });
  const eq = h('input', { required: true, maxlength: 100, placeholder: 'Ej.: botas, guantes, casaca' }), ec = h('input', { type: 'number', min: 1, value: 1, required: true }), et = h('input', { maxlength: 20 }), ef = h('input', { type: 'date', value: hoy, required: true });
  const st = h('select', {}, h('option', { value: 'apercibimiento' }, 'Apercibimiento'), h('option', { value: 'suspension' }, 'Suspensión')), sf = h('input', { type: 'date', value: hoy, required: true }), sd = h('input', { type: 'number', min: 1, max: 30 }), sm = h('input', { required: true, maxlength: 300 });
  const sdL = campo('Días', sd); sdL.hidden = true; st.onchange = () => { sdL.hidden = st.value !== 'suspension'; sd.required = st.value === 'suspension'; };
  const otra = () => abrirLeg(e);
  const form = (f, ...k) => h('form', { class: 'form', style: 'margin-top:8px', onsubmit: (x) => { x.preventDefault(); f(); } }, ...k, h('div', { style: 'align-self:end' }, h('button', { class: 'pri', type: 'submit' }, 'Guardar')));
  const res = async (id, ac, t) => { if (await hacer(() => rpc('rrhh_sancion_resolver', { p_id: id, p_accion: ac }), t)) otra(); };
  rc($('#lgC'), h('p', { style: 'margin:0' }, ['Legajo ' + e.legajo, e.sector, e.puesto, e.turno && 'Turno ' + e.turno, 'Ingreso ' + (e.fecha_ingreso ? fc(e.fecha_ingreso) : 'sin cargar')].filter(Boolean).join(' · ')),
    h('h3', {}, 'Vacaciones ' + an), h('p', { class: 'nota' }, 'Tomados: ' + (v.tomados || 0) + ' días.' + (v.sugerido ? ' Por antigüedad le corresponderían ' + v.sugerido + '; confirmalo con el contador.' : ' Cargá la fecha de ingreso en Fichador → Empleados para que sugiera los días.')),
    form(async () => { if (await hacer(() => tabla(sb.from('rrhh_vacaciones_saldo').upsert({ empleado_id: e.id, anio: an, dias: +dv.value }).select()), 'Días guardados.')) { await CARGAR.legajos(); otra(); } }, campo('Días que le corresponden', dv)),
    P('novedades') ? [h('h3', {}, 'Últimas novedades'), nov.length ? h('div', {}, nov.map((n) => h('div', {}, fc(n.desde) + ' al ' + fc(n.hasta) + ' · ' + tipoDe(n.tipo_id).nombre))) : h('p', { class: 'nota' }, 'Sin novedades.')] : null,
    h('h3', {}, 'Ropa y materiales entregados'), ent.length ? h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, ent.map((x) => h('tr', {}, h('td', {}, fc(x.fecha)), h('td', { class: 'l' }, x.cantidad + ' × ' + x.que + (x.talle ? ' (talle ' + x.talle + ')' : '')), h('td', { class: 'l' }, x.por), h('td', {}, bot('Anular', async () => { if (await hacer(() => tabla(sb.from('rrhh_entregas').update({ anulada: true }).eq('id', x.id).select()), 'Entrega anulada.')) otra(); }))))))) : h('p', { class: 'nota' }, 'Sin entregas.'),
    form(async () => { if (await hacer(() => tabla(sb.from('rrhh_entregas').insert({ empleado_id: e.id, que: eq.value.trim(), cantidad: +ec.value, talle: et.value.trim() || null, fecha: ef.value }).select()), 'Entrega guardada.')) otra(); }, campo('Qué', eq), campo('Cantidad', ec), campo('Talle', et), campo('Fecha', ef)),
    P('sanciones') ? [h('h3', {}, 'Sanciones'), h('p', { class: 'nota' }, 'Las aprueba dirección. El sistema solo las registra: la notificación al empleado va por escrito.'),
      san.length ? h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, san.map((x) => h('tr', {}, h('td', {}, fc(x.fecha)), h('td', { class: 'l' }, x.tipo === 'suspension' ? 'Suspensión de ' + x.dias + ' día(s)' : 'Apercibimiento'), h('td', { class: 'txt' }, x.motivo), h('td', { class: 'l' }, x.estado === 'pendiente' ? chip('Pendiente', 'warn') : x.estado === 'rechazada' ? chip('Rechazada', 'mut') : x.notificada_en ? chip('Notificada ' + fcc(x.notificada_en), 'ok') : chip('Aprobada', 'teal')),
        h('td', {}, x.estado === 'pendiente' && DIR ? h('div', { class: 'acc' }, bot('Aprobar', () => res(x.id, 'aprobar', 'Sanción aprobada.')), bot('Rechazar', () => res(x.id, 'rechazar', 'Sanción rechazada.'))) : x.estado === 'aprobada' && !x.notificada_en ? bot('Ya se notificó', () => res(x.id, 'notificada', 'Guardado.')) : null)))))) : h('p', { class: 'nota' }, 'Sin sanciones.'),
      form(async () => { if (await hacer(() => rpc('rrhh_sancion_cargar', { p_empleado: e.id, p_tipo: st.value, p_fecha: sf.value, p_dias: +sd.value || null, p_motivo: sm.value }), 'Queda pendiente de dirección.')) otra(); }, campo('Tipo', st), campo('Fecha', sf), sdL, campo('Motivo', sm))] : null);
}

// =====================================================================
// CONFIGURAR
// =====================================================================
const RG = [['monto', 'Monto del premio ($)'], ['tol_tarde', 'Tolerancia para llegar tarde (min)'], ['min_jornada', 'Jornada mínima (min)'], ['max_pausa', 'Pausa máxima (min)'], ['pct_ausencia', 'Ausencia descuenta (%)'], ['pct_tarde', 'Llegada tarde descuenta (%)'], ['pct_jornada', 'Jornada incompleta descuenta (%)'], ['pct_pausa', 'Exceso de pausa descuenta (%)']];
CARGAR.config = async () => {
  const [t, r, f] = await Promise.all([tabla(sb.from('rrhh_tipos_novedad').select('*').order('orden').order('nombre')), tabla(sb.from('rrhh_premio_reglas').select('*').order('desde', { ascending: false })), rpc('rrhh_feriados', { p_desde: sumar(hoy, -90), p_hasta: sumar(hoy, 400) })]);
  TIPOS = t; opTipos(); rc($('#cTipos'), t.map(filaTipo));
  const u = r[0] || {}, ins = {};
  rc($('#cRegla'), campo('Rige desde', (ins.desde = h('input', { type: 'date', required: true, value: mover(hoy.slice(0, 7), 1) + '-01' }))), RG.map(([k, n]) => campo(n, (ins[k] = h('input', { type: 'number', min: 0, required: true, value: u[k] ?? '' })))), h('div', { style: 'align-self:end' }, h('button', { class: 'pri', type: 'submit' }, 'Guardar regla')));
  $('#cRegla').onsubmit = async (e) => { e.preventDefault(); const o = { desde: ins.desde.value }; RG.forEach(([k]) => (o[k] = +ins[k].value)); if (await hacer(() => tabla(sb.from('rrhh_premio_reglas').upsert(o).select()), 'Regla guardada.')) irA('config'); };
  $('#cReglaN').textContent = 'Reglas cargadas: ' + r.map((x) => 'desde el ' + fc(x.desde) + ', ' + pesos(x.monto)).join(' · ');
  rc($('#cFer'), f.length ? f.map((x) => h('tr', {}, h('td', {}, fc(x.fecha)), h('td', { class: 'l' }, dSem(x.fecha)), h('td', { class: 'l' }, x.nombre || '—'), h('td', { class: 'l' }, x.tipo || '—'), h('td', { class: 'l' }, h('input', { type: 'checkbox', checked: x.se_trabaja, style: 'width:22px;min-height:22px', 'aria-label': 'Se trabaja el ' + fc(x.fecha), onchange: (e) => hacer(() => rpc('rrhh_feriado_marcar', { p_fecha: x.fecha, p_se_trabaja: e.target.checked }), 'Guardado.') })))) : vacio(5, 'No hay feriados cargados. Se cargan en Ventas → Objetivo y proyección.'));
};
function filaTipo(t) {
  const n = h('input', { value: t.nombre || '', 'aria-label': 'Nombre' }), c = h('select', { 'aria-label': 'Clase' }, [['vacaciones', 'Vacaciones'], ['licencia', 'Licencia'], ['ausencia', 'Ausencia'], ['suspension', 'Suspensión']].map(([v, x]) => h('option', { value: v, selected: v === t.clase }, x)));
  const ks = ['paga', 'afecta_premio', 'al_contador', 'doble_visto', 'activo'], ch = ks.map((k) => h('input', { type: 'checkbox', checked: t[k], 'aria-label': k, style: 'width:22px;min-height:22px' }));
  return h('tr', {}, h('td', {}, n), h('td', { class: 'l' }, c), ch.map((x) => h('td', { class: 'l' }, x)), h('td', {}, bot('Guardar', async () => {
    const o = { nombre: n.value.trim(), clase: c.value }; ks.forEach((k, i) => (o[k] = ch[i].checked));
    if (!o.nombre) return toast('Falta el nombre.', true);
    if (await hacer(() => tabla(t.id ? sb.from('rrhh_tipos_novedad').update(o).eq('id', t.id).select() : sb.from('rrhh_tipos_novedad').insert(o).select()), 'Tipo guardado.')) irA('config'); })));
}
$('#cNuevo').onclick = () => $('#cTipos').append(filaTipo({ clase: 'licencia', paga: true, afecta_premio: true, al_contador: true, activo: true }));

// Subir fichadas y pago semanal (rrhh-2.js)
window.rrhhSemana({ $, h, rc, rpc, tabla, hacer, pedir, toast, copiar, pesos, fc, fcc, dSem, hm, hhmm, norm, nom, kpi, vacio, chip, bot, sumar, hoyAR, EMP, CARGAR, irA, P, sb, cargarXLSX,
  puedeSubir: ['admin', 'direccion', 'rrhh'].includes(s.perfil.rol), actual: () => tabs.find((b) => b.getAttribute('aria-selected') === 'true').dataset.t,
  ahora: () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(new Date()) });

const primera = tabs.find((b) => !b.hidden);
if (primera) irA(primera.dataset.t); else { $('#falta').textContent = 'Tu perfil no tiene solapas habilitadas en RRHH.'; $('#falta').hidden = false; }
})();
