// Ventas · Frigorífico Jerona · parte 2 de 2. Va junto con ventas.html (que la carga con ?v=) y con la otra parte.
// Datos, eventos y arranque. Necesita ventas-1.js cargado antes.
// ===== Productos y kilos (ventas por artículo) + Objetivos + Cargar datos =====
const $ = (s) => document.querySelector(s);
const { fmt, n } = U;
const CIRC = { oficial: { nombre: 'Oficial', color: '#6fd3c7' }, x: { nombre: 'X', color: '#ff8fa3' }, botti: { nombre: 'Botti', color: '#ffc46b' } };
const kg = (v) => n(v).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg';
const kgCorto = (v) => Math.round(n(v)).toLocaleString('es-AR') + ' kg';
const precio = (p, k) => (n(k) > 0 ? fmt.pesos(n(p) / n(k)) : '—');
const varFmt = (v) => (v == null ? '—' : fmt.var(v));
const varCls = (v) => (v == null ? '' : v < -0.1 ? 'bad' : v > 0.1 ? 'ok' : '');
const pad = (x) => String(x).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const masDias = (f, k) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + k); return iso(d); };
const dow = (f) => new Date(f + 'T12:00:00').getDay();
const corrMes = (m, k) => { let y = +m.slice(0, 4), mm = +m.slice(5, 7) + k; while (mm < 1) { mm += 12; y--; } while (mm > 12) { mm -= 12; y++; } return y + '-' + pad(mm); };
const finMes = (m) => m + '-' + pad(U.diasDelMes(m));
const rangoTxt = (a, b) => (a === b ? fmt.fecha(a) : fmt.fecha(a).slice(0, 5) + ' al ' + fmt.fecha(b));
const sinAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Vendedores que ya no están: sus ventas y sus clientes pasan a "Sin vendedor" en todo el panel.
// Se reconocen aunque Finnegans los escriba en otro orden, con mayúsculas o con acentos.
const YA_NO_ESTAN = ['Diego Mezquita', 'Alan Kiersz', 'Antonella Leto'];
const palabras = (s) => sinAcento(s).replace(/[^a-z]+/g, ' ').trim().split(' ').filter(Boolean);
const fueraPal = YA_NO_ESTAN.map(palabras);
const memoVend = new Map();
const vendedorDe = (v) => {
  if (!v) return 'Sin vendedor';
  if (!memoVend.has(v)) { const p = new Set(palabras(v)); memoVend.set(v, fueraPal.some((f) => f.every((x) => p.has(x))) ? 'Sin vendedor' : v); }
  return memoVend.get(v);
};
let crudosSinVend = []; // nombres como están en la base que se muestran como "Sin vendedor" (para filtrar en los gráficos)

let rol = null;
let dias = null, primFecha = null, ultFecha = null, ultCarga = null, cargando = null;
let datos = null, ant = null, R = null, grafico = null, reqId = 0, serieId = 0, serieTimer = null;
const st = { linea: 'chacinados', med: 'kilos', circ: new Set(['oficial', 'x', 'botti']), olinea: 'chacinados' };

// ---------- Datos base (ventas por día) ----------
// Consultas rápidas (14_ventas_rapido.sql): traen todo en un solo pedido y no se frenan con los permisos por renglón.
// Si el SQL todavía no se corrió, se usan las consultas de antes.
const RAPIDO = { ventas_resumen: 'ventas_resumen_j', ventas_serie: 'ventas_serie_j', ventas_dia_cliente: 'ventas_dia_cliente_j' };
let sinRapido = false;
const noExiste = (e) => !!e && (e.code === 'PGRST202' || /could not find the function/i.test(e.message || ''));
window.__diasVentas = async () => { await cargarBase(); return dias; };

// ---------- Productos y kilos ----------
let iniciadoP = false;
const norm = (r) => { for (const k of ['kilos', 'unidades', 'kilos_bonif', 'unidades_bonif', 'neto', 'total', 'kilos_costeados', 'neto_costeado']) r[k] = n(r[k]); r.costo = r.costo == null ? 0 : n(r.costo); r.vendedor = vendedorDe(r.vendedor); return r; };
const base = (rows) => rows.filter((r) => (st.linea === 'quesos') === !!r.es_queso && st.circ.has(r.circuito));
const filtros = () => ({ ru: $('#pRubro').value, fa: $('#pFamilia').value, sf: $('#pSubfam').value, pr: $('#pProd').value, ve: $('#pVend').value, cl: $('#pCli').value.trim() });
const vacio = () => ({ kilos: 0, unidades: 0, kilos_bonif: 0, unidades_bonif: 0, neto: 0, total: 0, totalKg: 0, costo: 0, kc: 0, nc: 0, cli: new Set(), ultima: '' });
const med = (a) => (a ? a[st.med] : 0);
const fmtMed = (v) => (st.med === 'kilos' ? kgCorto(v) : fmt.millones(v));
const margen = (a) => (a && a.nc > 0 ? 1 - a.costo / a.nc : null);
const colMargen = { k: (r) => margen(r), f: (v) => (v == null ? '—' : fmt.pct(v)), cls: (v) => (v == null ? '' : v < 0 ? 'bad' : v < 0.15 ? 'warn' : 'ok') };
const pBonif = (a) => (a.kilos > 0 ? a.kilos_bonif / a.kilos : null);
const colPBonif = { k: (r) => pBonif(r), f: (v) => (v == null ? '—' : (v * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + '%'), cls: (v) => (v > 0.05 ? 'bad' : v > 0.03 ? 'warn' : '') };

// Gráficos de Productos y kilos: siempre mensuales, de los últimos 12 meses (no dependen de las fechas elegidas)
const COL_RUBRO = ['#ff8fa3', '#6fd3c7', '#ffc46b', '#8f7aa8', '#7fd8a6', '#9ecbff', '#e0a3ff', '#ff6b81'];
let gRubro = null, artsRubro = null;
const meses12 = () => { const M = ultFecha.slice(0, 7), out = []; for (let k = 11; k >= 0; k--) out.push(corrMes(M, -k)); return out; };
const etiqMes = (m) => fmt.mes(m) + (m === ultFecha.slice(0, 7) && ultFecha < finMes(m) ? ' *' : '');
const nomMed = () => (st.med === 'kilos' ? 'Kilos' : st.med === 'total' ? '$ con IVA' : '$ sin IVA');
const hayFiltroProducto = (f) => !!(f.ru || f.fa || f.sf || f.pr || f.cl);

document.querySelectorAll('[data-linea]').forEach((b) => b.onclick = () => {
  st.linea = b.dataset.linea; document.querySelectorAll('[data-linea]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  for (const id of ['#pRubro', '#pFamilia', '#pSubfam', '#pProd']) $(id).value = '';
  opciones(); dibujar();
});
document.querySelectorAll('[data-med]').forEach((b) => b.onclick = () => { st.med = b.dataset.med; document.querySelectorAll('[data-med]').forEach((x) => x.setAttribute('aria-pressed', x === b)); dibujar(); });
document.querySelectorAll('[data-circ]').forEach((c) => c.onchange = () => { c.checked ? st.circ.add(c.dataset.circ) : st.circ.delete(c.dataset.circ); opciones(); dibujar(); });
document.querySelectorAll('[data-rap]').forEach((b) => b.onclick = () => rapido(b.dataset.rap));
for (const id of ['#pDesde', '#pHasta']) $(id).onchange = () => { document.querySelectorAll('[data-rap]').forEach((b) => b.setAttribute('aria-pressed', false)); recargar(); };
$('#pRubro').onchange = () => { $('#pFamilia').value = ''; $('#pSubfam').value = ''; $('#pProd').value = ''; opciones(); dibujar(); };
$('#pFamilia').onchange = () => { $('#pSubfam').value = ''; $('#pProd').value = ''; opciones(); dibujar(); };
$('#pSubfam').onchange = () => { $('#pProd').value = ''; opciones(); dibujar(); };
for (const id of ['#pProd', '#pVend', '#pOrdCli']) $(id).onchange = dibujar;
let cliTimer = null; $('#pCli').oninput = () => { clearTimeout(cliTimer); cliTimer = setTimeout(dibujar, 250); };
$('#pLimpiar').onclick = () => { for (const id of ['#pRubro', '#pFamilia', '#pSubfam', '#pProd', '#pVend']) $(id).value = ''; $('#pCli').value = ''; opciones(); dibujar(); };
document.querySelector('[data-t="productos"]').addEventListener('click', () => abrirProductos().catch((e) => { $('#pgT').textContent = 'No se pudieron leer las ventas por artículo: ' + (e.message || e); }));

// ---------- Objetivos y proyección ----------
let iniciadoO = false, gObj = null, feriados = new Map();
$('#oSugerir').onclick = () => {
  for (const tr of $('#tOEdit').children) {
    const ik = tr.querySelector('.ik'), ip = tr.querySelector('.ip');
    if (!ik.value && +tr.dataset.pk > 0) ik.value = Math.round(+tr.dataset.pk / 10) * 10;
    if (!ip.value && +tr.dataset.pt > 0) ip.value = Math.round(+tr.dataset.pt / 1e5) * 1e5;
  }
  $('#oEstado').textContent = 'Completado con el promedio. Revisalo y tocá Guardar.';
};
$('#oGuardar').onclick = async () => {
  const mes = $('#oMes').value, lin = st.olinea, guardar = [], borrar = [];
  for (const tr of $('#tOEdit').children) {
    const k = tr.querySelector('.ik').value, p = tr.querySelector('.ip').value;
    const fila = { periodo: mes, alcance: tr.dataset.alcance, clave: tr.dataset.clave, linea: lin };
    if (k === '' && p === '') borrar.push(fila); else guardar.push({ ...fila, kilos: k === '' ? null : +k, pesos: p === '' ? null : +p, actualizado: new Date().toISOString() });
  }
  $('#oGuardar').disabled = true; $('#oEstado').textContent = 'Guardando…';
  try {
    if (guardar.length) { const { error } = await sb.from('objetivos').upsert(guardar, { onConflict: 'periodo,alcance,clave,linea' }); if (error) throw error; }
    for (const b of borrar) { const { error } = await sb.from('objetivos').delete().match(b); if (error) throw error; }
    $('#oEstado').textContent = 'Guardado ✓'; await dibujarObj(); $('#oEstado').textContent = 'Guardado ✓';
  } catch (e) { $('#oEstado').textContent = 'No se pudo guardar: ' + (e.message || e) + (e.code === '42501' ? ' (solo dirección puede cargar objetivos)' : ''); }
  $('#oGuardar').disabled = false;
};
const alertar = (e) => { $('#oNota').textContent = 'No se pudo guardar: ' + (e.message || e); };
$('#fAgregar').onclick = async () => {
  const f = $('#fFecha').value; if (!f) return;
  const { error } = await sb.from('feriados').upsert({ fecha: f, nombre: $('#fNombre').value.trim() || null });
  if (error) alertar(error); else { $('#fNombre').value = ''; dibujarObj(); }
};
document.querySelectorAll('[data-olinea]').forEach((b) => b.onclick = () => { st.olinea = b.dataset.olinea; document.querySelectorAll('[data-olinea]').forEach((x) => x.setAttribute('aria-pressed', x === b)); dibujarObj(); });
$('#oMes').onchange = dibujarObj;
document.querySelector('[data-t="objetivos"]').addEventListener('click', () => abrirObjetivos().catch((e) => { $('#oNota').textContent = 'No se pudieron leer los datos: ' + (e.message || e); }));
const graficosR = {};
resumenProyeccion().catch(() => {});

// ---------- Vendedores y Clientes: mes en curso contra el mismo mes del año anterior ----------
let comp = null, compCargando = null;
const CF = { v: { campo: 'vendedor', linea: 'chacinados', sel: '' }, c: { campo: 'cliente', linea: 'chacinados', sel: '' } };
const gComp = {};
const conVenta = (x) => x.kilos > 0 || x.total > 0;
const varTxt = (a, b, hay) => (!hay ? 'Sin datos del año anterior' : b ? fmt.var(a / b - 1) + ' contra ' : 'Sin ventas en ');
const vr = (a, b) => (b ? a / b - 1 : null);
CF.c.conc = 'kilos';
let cliOpc = [];
for (const pref of ['v', 'c']) {
  document.querySelectorAll('[data-' + pref + 'linea]').forEach((b) => b.onclick = () => { CF[pref].linea = b.dataset[pref + 'linea']; document.querySelectorAll('[data-' + pref + 'linea]').forEach((x) => x.setAttribute('aria-pressed', x === b)); dibujarComp(pref); });
  document.querySelector('[data-t="' + (pref === 'v' ? 'vendedores' : 'clientes') + '"]').addEventListener('click', () => dibujarComp(pref));
}
$('#vSel').onchange = () => elegir('v', $('#vSel').value);
$('#cVend').onchange = () => dibujarComp('c');
$('#cEst').onchange = () => dibujarComp('c');

// Buscador de clientes: a medida que se escribe muestra los que coinciden (con todas las palabras, sin importar acentos)
{
  const inp = $('#cSel'), ul = $('#cSelOpc');
  let res = [], pos = -1;
  const cerrar = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); pos = -1; };
  const marcar = () => { [...ul.children].forEach((li, i) => li.setAttribute('aria-selected', i === pos)); if (pos >= 0 && ul.children[pos]) { ul.children[pos].scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', ul.children[pos].id); } };
  const tomar = (k) => { cerrar(); inp.value = k; elegir('c', k); };
  const mostrar = () => {
    if (!cliOpc.length) return;
    const t = sinAcento(inp.value).trim(), pal = t.split(/\s+/).filter(Boolean), fv = $('#cVend').value;
    res = cliOpc.filter((c) => (!fv || c.vend === fv) && pal.every((p) => c.b.includes(p)));
    if (t) res.sort((a, b) => (b.b.startsWith(t) - a.b.startsWith(t)) || a.k.localeCompare(b.k, 'es'));
    const total = res.length; res = res.slice(0, 50);
    ul.replaceChildren(...res.map((c, i) => {
      const li = document.createElement('li'); li.id = 'cOpc' + i; li.setAttribute('role', 'option'); li.append(c.k);
      if (c.vend) { const s = document.createElement('small'); s.textContent = c.vend; li.append(s); }
      li.onmousedown = (e) => { e.preventDefault(); tomar(c.k); };
      return li;
    }));
    if (!total) { const li = document.createElement('li'); li.className = 'nada'; li.textContent = 'Ningún cliente coincide con "' + inp.value.trim() + '"'; ul.append(li); }
    else if (total > res.length) { const li = document.createElement('li'); li.className = 'nada'; li.textContent = 'Y ' + (total - res.length).toLocaleString('es-AR') + ' más: seguí escribiendo para achicar la lista'; ul.append(li); }
    pos = -1; ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
  };
  inp.addEventListener('input', () => { mostrar(); if (!inp.value && CF.c.sel) elegir('c', ''); });
  inp.addEventListener('focus', mostrar);
  inp.addEventListener('blur', () => setTimeout(cerrar, 150));
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (ul.hidden) mostrar(); if (!res.length) return; e.preventDefault(); pos = e.key === 'ArrowDown' ? Math.min(res.length - 1, pos + 1) : Math.max(0, pos - 1); marcar(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (pos >= 0 && res[pos]) tomar(res[pos].k); else if (res.length === 1) tomar(res[0].k); else if (!inp.value.trim()) { cerrar(); elegir('c', ''); } }
    else if (e.key === 'Escape') cerrar();
  });
}

// Filtro de concentración
let concTimer = null;
$('#cConc').addEventListener('input', () => { clearTimeout(concTimer); concTimer = setTimeout(() => dibujarComp('c'), 300); });
document.querySelectorAll('[data-cconc]').forEach((b) => b.onclick = () => { CF.c.conc = b.dataset.cconc; document.querySelectorAll('[data-cconc]').forEach((x) => x.setAttribute('aria-pressed', x === b)); dibujarComp('c'); });
$('#cConcBorrar').onclick = () => { $('#cConc').value = ''; dibujarComp('c'); };

// ===== Cargar datos =====
let previa = null;
const log = (t) => { $('#vLog').textContent += t + '\n'; };
const vDrop = $('#vDrop');
$('#vArchivo').onchange = (e) => { if (e.target.files[0]) leer(e.target.files[0]); e.target.value = ''; };
vDrop.addEventListener('dragover', (e) => { e.preventDefault(); vDrop.classList.add('sobre'); });
vDrop.addEventListener('dragleave', () => vDrop.classList.remove('sobre'));
vDrop.addEventListener('drop', (e) => { e.preventDefault(); vDrop.classList.remove('sobre'); if (e.dataTransfer.files[0]) leer(e.dataTransfer.files[0]); });

$('#vImportar').onclick = async () => {
  if (!previa) return;
  const btn = $('#vImportar'); btn.disabled = true;
  try {
    const p = previa;
    const { data: c, error: e1 } = await sb.from('cargas').insert({ tabla: 'ventas_articulos', archivo: p.archivo, filas: p.ventas.length }).select('id').single();
    if (e1) throw e1;
    const { error: e2 } = await sb.from('articulos').upsert(p.articulos, { onConflict: 'descripcion', ignoreDuplicates: true });
    if (e2) throw e2;
    log('Borrando las ventas cargadas del ' + fmt.fecha(p.desde) + ' al ' + fmt.fecha(p.hasta) + '…');
    const { error: e3 } = await sb.from('ventas_articulos').delete().gte('fecha', p.desde).lte('fecha', p.hasta);
    if (e3) throw e3;
    for (let i = 0; i < p.ventas.length; i += 1000) {
      const { error } = await sb.from('ventas_articulos').insert(p.ventas.slice(i, i + 1000).map((r) => ({ ...r, carga_id: c.id })));
      if (error) throw error;
      $('#vEstado').textContent = 'Guardando ' + Math.min(i + 1000, p.ventas.length).toLocaleString('es-AR') + ' de ' + p.ventas.length.toLocaleString('es-AR');
    }
    log('✓ Listo: ' + p.ventas.length.toLocaleString('es-AR') + ' renglones guardados.');
    $('#vEstado').textContent = 'Importación terminada ✓'; previa = null;
    dias = null; cargando = null; datos = null; comp = null; compCargando = null; artsRubro = null; iniciadoP = false; iniciadoO = false; armarCostos();
  } catch (e) {
    $('#vEstado').textContent = 'Error en la importación';
    log('✗ ' + (e.message || e) + (e.code === '42501' ? ' (tu usuario no tiene permiso para cargar datos)' : '') +
      '\nSi se cortó a mitad de camino, volvé a cargar el mismo archivo: reemplaza esas fechas y no duplica.');
  }
  btn.disabled = false;
};


// ===== Costos por kilo =====
async function armarCostos() {
  try {
    await cargarBase();
    const hasta = ultFecha || U.hoyISO(), desde = masDias(hasta, -29);
    const [arts, cos, pr] = await Promise.all([
      sb.from('articulos').select('descripcion,rubro,cuenta_kilos').order('descripcion'),
      sb.from('costos_articulos').select('producto,desde,costo_kg').order('desde', { ascending: false }),
      ultFecha ? rpcR('ventas_resumen', { desde, hasta }) : Promise.resolve([])]);
    if (arts.error) throw arts.error; if (cos.error) throw cos.error;
    const vig = new Map(); for (const c of cos.data) if (!vig.has(c.producto)) vig.set(c.producto, c);
    const pm = new Map(); for (const r of pr) { const a = pm.get(r.producto) || { neto: 0, kilos: 0 }; a.neto += n(r.neto); a.kilos += n(r.kilos); pm.set(r.producto, a); }
    const tb = $('#tCostos'); tb.replaceChildren();
    for (const a of arts.data.filter((x) => x.cuenta_kilos !== false)) {
      const tr = document.createElement('tr'); tr.dataset.p = a.descripcion;
      const v = vig.get(a.descripcion), p = pm.get(a.descripcion);
      for (const [t, cls] of [[a.descripcion], [a.rubro || '—', 'l'], [v ? fmt.pesos(v.costo_kg) : '—'], [v ? fmt.fecha(v.desde) : '—'], [p && p.kilos > 0 ? fmt.pesos(p.neto / p.kilos) : '—']]) { const td = document.createElement('td'); td.textContent = t; if (cls) td.className = cls; tr.append(td); }
      const td = document.createElement('td'), inp = document.createElement('input'); inp.type = 'number'; inp.min = 0; inp.step = 1; inp.style.maxWidth = '140px'; inp.setAttribute('aria-label', 'Nuevo costo ' + a.descripcion);
      td.append(inp); tr.append(td); tb.append(tr);
    }
    $('#cDesde').value = U.hoyISO();
  } catch (e) { $('#cEstado').textContent = 'No se pudieron leer los costos: ' + (e.message || e); }
}
$('#cGuardar').onclick = async () => {
  const desde = $('#cDesde').value; if (!desde) { $('#cEstado').textContent = 'Elegí desde qué fecha valen'; return; }
  const filas = [...$('#tCostos').children].map((tr) => ({ producto: tr.dataset.p, v: tr.querySelector('input').value })).filter((x) => x.v !== '').map((x) => ({ producto: x.producto, desde, costo_kg: +x.v }));
  if (!filas.length) { $('#cEstado').textContent = 'No cargaste ningún costo nuevo'; return; }
  $('#cGuardar').disabled = true; $('#cEstado').textContent = 'Guardando…';
  const { error } = await sb.from('costos_articulos').upsert(filas, { onConflict: 'producto,desde' });
  $('#cGuardar').disabled = false;
  if (error) { $('#cEstado').textContent = 'No se pudo guardar: ' + error.message; return; }
  $('#cEstado').textContent = filas.length + ' costo(s) guardados ✓'; datos = null; iniciadoP = false; armarCostos();
};
document.querySelector('[data-t="cargar"]').addEventListener('click', () => { if (!$('#tCostos').children.length) armarCostos(); });

(async () => { const s = await sesion(); rol = s && s.perfil && s.perfil.rol; if (s && puedeSolapa(s.perfil, 'ventas', 'cargar')) $('#tabCargarV').hidden = false; })();
