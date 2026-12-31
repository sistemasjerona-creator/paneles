// Ventas · Frigorífico Jerona · parte 1 de 2. Va junto con ventas.html (que la carga con ?v=) y con la otra parte.
// Solo funciones: no ejecuta nada al cargarse. Las usa ventas-2.js.
// ===== Productos y kilos (ventas por artículo) + Objetivos + Cargar datos =====

async function rpcR(nombre, p) {
  if (!sinRapido) {
    const { data, error } = await sb.rpc(RAPIDO[nombre], p);
    if (!error) return data || [];
    if (!noExiste(error)) throw error;
    sinRapido = true; console.warn('Falta correr 14_ventas_rapido.sql: se usan las consultas lentas');
  }
  if (nombre === 'ventas_resumen') return U.traerTodo(() => sb.rpc(nombre, p));
  const { data, error } = await sb.rpc(nombre, p); if (error) throw error; return data || [];
}
async function traerDias() {
  if (!sinRapido) {
    const { data, error } = await sb.rpc('ventas_dia_todo');
    if (!error) return (data || []).map((x) => ({ fecha: x[0], periodo: String(x[0]).slice(0, 7), circuito: x[1], vendedor: x[2], es_queso: x[3], kilos: x[4], kilos_bonif: x[5], neto: x[6], total: x[7] }));
    if (!noExiste(error)) throw error;
    sinRapido = true; console.warn('Falta correr 14_ventas_rapido.sql: se usan las consultas lentas');
  }
  const q = () => sb.from('v_ventas_dia').select('fecha,periodo,circuito,vendedor,es_queso,kilos,kilos_bonif,neto,total').order('fecha').order('circuito').order('vendedor').order('es_queso');
  const { count, error } = await sb.from('v_ventas_dia').select('fecha', { count: 'exact', head: true });
  if (error) throw error;
  const pags = []; for (let i = 0; i < (count || 0); i += 1000) pags.push(q().range(i, i + 999));
  const out = []; for (const r of await Promise.all(pags)) { if (r.error) throw r.error; out.push(...r.data); }
  return out;
}
async function cargarBase() {
  if (dias) return;
  if (!cargando) cargando = (async () => {
    const [d, ult] = await Promise.all([
      traerDias(),
      sb.from('cargas').select('cargado').eq('tabla', 'ventas_articulos').order('cargado', { ascending: false }).limit(1)]);
    const crudos = new Set();
    d.forEach((r) => { r.kilos = n(r.kilos); r.kilos_bonif = n(r.kilos_bonif); r.neto = n(r.neto); r.total = n(r.total); if (r.vendedor && vendedorDe(r.vendedor) === 'Sin vendedor') crudos.add(r.vendedor); r.vendedor = vendedorDe(r.vendedor); });
    crudosSinVend = [...crudos];
    dias = d; ultCarga = ult.data && ult.data[0] && ult.data[0].cargado;
    if (d.length) { primFecha = d[0].fecha; ultFecha = d[d.length - 1].fecha; }
  })();
  try { await cargando; } catch (e) { cargando = null; throw e; }
}
function sinDatos() {
  const nada = !dias.length;
  $('#pSinDatos').hidden = !nada; $('#pCont').hidden = nada; $('#oSinDatos').hidden = !nada; $('#oCont').hidden = nada;
  return nada;
}
async function abrirProductos() {
  await cargarBase(); if (sinDatos()) return;
  if (!iniciadoP) { iniciadoP = true; rapido('mes'); }
}
function rapido(r) {
  document.querySelectorAll('[data-rap]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.rap === r));
  const u = ultFecha, m = u.slice(0, 7);
  const rg = { mes: [m + '-01', u], mesant: [corrMes(m, -1) + '-01', finMes(corrMes(m, -1))], 7: [masDias(u, -6), u], 30: [masDias(u, -29), u], anio: [u.slice(0, 4) + '-01-01', u], '12m': [masDias(u, -364), u] }[r];
  $('#pDesde').value = rg[0]; $('#pHasta').value = rg[1];
  recargar();
}
async function recargar() {
  let d = $('#pDesde').value, h = $('#pHasta').value; if (!d || !h) return;
  if (d > h) [d, h] = [h, d];
  const nd = U.dias(d, h) + 1;
  // Si arranca el día 1, se compara con los mismos días de los meses anteriores (ej. 1 al 16 de nov contra 1 al 16 de oct)
  let ad = masDias(d, -nd), ah = masDias(d, -1);
  if (d.slice(8) === '01') {
    const k = (+h.slice(0, 4) - +d.slice(0, 4)) * 12 + (+h.slice(5, 7) - +d.slice(5, 7)) + 1, mh = corrMes(h.slice(0, 7), -k);
    ad = corrMes(d.slice(0, 7), -k) + '-01';
    ah = h === finMes(h.slice(0, 7)) ? finMes(mh) : mh + '-' + pad(Math.min(+h.slice(8), U.diasDelMes(mh)));
  }
  const id = ++reqId; $('#pgT').textContent = 'Cargando…';
  const rpc = (a, b) => rpcR('ventas_resumen', { desde: a, hasta: b });
  try {
    const [x, y] = await Promise.all([rpc(d, h), ad >= primFecha ? rpc(ad, ah) : Promise.resolve([])]);
    if (id !== reqId) return;
    datos = x.map(norm); ant = y.map(norm); R = { d, h, ad, ah, nd, hayAnt: ad >= primFecha };
    $('#pNotaIva').textContent = 'Datos hasta el ' + fmt.fecha(ultFecha) + ' · Última carga: ' + fmt.fechaHora(ultCarga) + '. Oficial (A y B): neto más IVA. X y Botti: el importe ya es final; el "sin IVA" sale de dividir por 1,21.';
    opciones(); dibujar();
  } catch (e) { if (id === reqId) $('#pgT').textContent = 'No se pudieron leer las ventas: ' + (e.message || e); }
}
function llenar(sel, valores, todos) {
  const prev = sel.value;
  sel.replaceChildren(new Option(todos, ''), ...[...new Set(valores)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es')).map((v) => new Option(v, v)));
  sel.value = [...sel.options].some((o) => o.value === prev) ? prev : '';
}
function opciones() {
  const b = base(datos);
  llenar($('#pRubro'), b.map((r) => r.rubro), 'Todos los rubros');
  const b1 = b.filter((r) => !$('#pRubro').value || r.rubro === $('#pRubro').value);
  llenar($('#pFamilia'), b1.map((r) => r.familia), 'Todas las familias');
  const b2 = b1.filter((r) => !$('#pFamilia').value || r.familia === $('#pFamilia').value);
  llenar($('#pSubfam'), b2.map((r) => r.subfamilia), 'Todas las subfamilias');
  const b3 = b2.filter((r) => !$('#pSubfam').value || r.subfamilia === $('#pSubfam').value);
  llenar($('#pProd'), b3.map((r) => r.producto), 'Todos los productos');
  llenar($('#pVend'), b.map((r) => r.vendedor), 'Todos los vendedores');
  $('#pCliLista').replaceChildren(...[...new Set(b.map((r) => r.cliente))].filter(Boolean).sort().map((c) => new Option(c)));
}
function filtrar(rows) {
  const f = filtros(), cl = f.cl.toLowerCase();
  return base(rows).filter((r) => (!f.ru || r.rubro === f.ru) && (!f.fa || r.familia === f.fa) && (!f.sf || r.subfamilia === f.sf) &&
    (!f.pr || r.producto === f.pr) && (!f.ve || r.vendedor === f.ve) && (!cl || String(r.cliente || '').toLowerCase().includes(cl)));
}
function sumar(filas, clave) {
  const map = new Map();
  for (const r of filas) {
    const k = clave(r); if (!map.has(k)) map.set(k, { k, ...vacio() });
    const a = map.get(k);
    a.kilos += r.kilos; a.unidades += r.unidades; a.kilos_bonif += r.kilos_bonif; a.unidades_bonif += r.unidades_bonif;
    a.neto += r.neto; a.total += r.total; if (r.kilos !== 0) a.totalKg += r.total;
    a.costo += r.costo; a.kc += r.kilos_costeados; a.nc += r.neto_costeado;
    if (r.cliente) a.cli.add(r.cliente); if (r.ultima_fecha > a.ultima) a.ultima = r.ultima_fecha;
  }
  return map;
}

function dibujar() {
  if (!datos) return;
  document.body.classList.toggle('quesos', st.linea === 'quesos');
  const act = filtrar(datos), prev = filtrar(ant);
  const T = sumar(act, () => 't').get('t') || { k: 't', ...vacio() };
  const A = sumar(prev, () => 't').get('t');
  const txtVs = (c) => (!R.hayAnt ? 'Sin período anterior para comparar' : A && A[c] ? fmt.var(T[c] / A[c] - 1) + ' contra el ' + rangoTxt(R.ad, R.ah) : 'Sin ventas en el período anterior');
  $('#pk1').textContent = kgCorto(T.kilos); $('#pk1s').textContent = txtVs('kilos');
  $('#pk2').textContent = fmt.millones(T.total); $('#pk2s').textContent = txtVs('total');
  $('#pk3').textContent = fmt.millones(T.neto); $('#pk3s').textContent = txtVs('neto');
  $('#pk4').textContent = precio(T.totalKg, T.kilos);
  $('#pk4s').textContent = 'Con IVA. Sin contar bonificados: ' + precio(T.totalKg, T.kilos - T.kilos_bonif) + ' por kilo';
  $('#pk7').textContent = kgCorto(T.kilos_bonif);
  $('#pk7s').textContent = (T.kilos ? (T.kilos_bonif / T.kilos * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + '%' : '—') + ' de los kilos' + (T.unidades_bonif ? ' · ' + Math.round(T.unidades_bonif).toLocaleString('es-AR') + ' unidades' : '');
  const mg = margen(T);
  $('#pk8').textContent = mg == null ? '—' : fmt.pct(mg);
  $('#pk8s').textContent = mg == null ? 'Falta cargar costos en Cargar datos → Costos' : fmt.pesos((T.nc - T.costo) / T.kc) + ' por kilo sin IVA · con costo cargado: ' + fmt.pct(T.kc / (T.kilos || 1)) + ' de los kilos';
  $('#pk5').textContent = T.cli.size.toLocaleString('es-AR'); $('#pk5s').textContent = 'Del ' + rangoTxt(R.d, R.h);
  $('#pk6c').hidden = st.linea !== 'quesos'; $('#pk6').textContent = Math.round(T.unidades).toLocaleString('es-AR');

  const tot = med(T) || 1;
  const nivel = (filas, clave) => [...sumar(filas, clave).values()].sort((a, b) => med(b) - med(a));
  const clas = [];
  for (const r of nivel(act, (x) => x.rubro)) {
    clas.push({ ...r, nom: r.k, n: 'n1' });
    const fr = act.filter((x) => x.rubro === r.k);
    for (const f of nivel(fr, (x) => x.familia)) {
      clas.push({ ...f, nom: f.k, n: 'n2' });
      for (const s of nivel(fr.filter((x) => x.familia === f.k), (x) => x.subfamilia).filter((s) => s.k !== 'Sin subfamilia')) clas.push({ ...s, nom: s.k, n: 'n3' });
    }
  }
  $('#hPart').textContent = '% del total (' + (st.med === 'kilos' ? 'kilos' : st.med === 'total' ? '$ con IVA' : '$ sin IVA') + ')';
  U.tabla($('#tClasif'), clas, [{ k: 'nom', cls: (v, r) => r.n }, { k: 'kilos', f: kg }, { k: 'kilos_bonif', f: kg }, { k: 'total', f: fmt.pesos }, { k: 'neto', f: fmt.pesos }, { k: (r) => precio(r.totalKg, r.kilos) }, colMargen, { k: (r) => med(r) / tot, f: fmt.pct }], 'No hay ventas con estos filtros');

  const filasCon = (clave) => {
    const pa = sumar(prev, clave);
    return [...sumar(act, clave).values()].map((r) => ({ ...r, var: R.hayAnt && med(pa.get(r.k)) ? med(r) / med(pa.get(r.k)) - 1 : null }));
  };
  const colVar = { k: 'var', f: varFmt, cls: varCls };
  U.tabla($('#tProd'), filasCon((r) => r.producto).sort((a, b) => med(b) - med(a)), [{ k: 'k' }, { k: 'kilos', f: kg }, { k: 'unidades', f: (v) => Math.round(v).toLocaleString('es-AR'), cls: () => 'uq' },
    { k: (r) => (r.kilos_bonif ? kg(r.kilos_bonif) : r.unidades_bonif ? Math.round(r.unidades_bonif) + ' u.' : '—') }, { k: 'total', f: fmt.pesos }, { k: (r) => precio(r.totalKg, r.kilos) }, colMargen, colVar], 'Sin datos');
  U.tabla($('#tPVend'), filasCon((r) => r.vendedor).sort((a, b) => med(b) - med(a)), [{ k: 'k' }, { k: 'kilos', f: kg }, colPBonif, { k: 'total', f: fmt.pesos }, { k: (r) => precio(r.totalKg, r.kilos) }, colMargen, { k: (r) => r.cli.size }, colVar], 'Sin datos');
  const vendDe = new Map(); for (const r of act) vendDe.set(r.cliente, r.vendedor);
  const ord = $('#pOrdCli').value;
  const orden = { med: (a, b) => med(b) - med(a), bonif: (a, b) => (pBonif(b) ?? -1) - (pBonif(a) ?? -1), margen: (a, b) => (margen(a) ?? 9) - (margen(b) ?? 9), var: (a, b) => (a.var ?? 9) - (b.var ?? 9) }[ord];
  U.tabla($('#tPCli'), filasCon((r) => r.cliente).sort(orden).slice(0, 150), [{ k: 'k' }, { k: (r) => vendDe.get(r.k), l: true }, { k: 'kilos', f: kg }, { k: 'kilos_bonif', f: (v) => (v ? kg(v) : '—') }, colPBonif,
    { k: 'total', f: fmt.pesos }, { k: (r) => precio(r.totalKg, r.kilos) }, colMargen, colVar, { k: 'ultima', f: fmt.fecha }], 'Sin datos');
  pedirSerie();
}
// Pide la serie mensual a Supabase con los filtros actuales. Devuelve Map "aaaa-mm|circuito" → {kilos, total, neto}
async function serieRPC(extra) {
  const f = filtros(), ms = meses12();
  const p = { desde: ms[0] + '-01', hasta: ultFecha, por: 'mes', p_queso: st.linea === 'quesos', p_circuitos: [...st.circ],
    p_rubro: f.ru || null, p_familia: f.fa || null, p_subfamilia: f.sf || null, p_producto: f.pr || null, p_vendedor: f.ve || null, p_cliente: f.cl || null, ...extra };
  // "Sin vendedor" junta a los que ya no están: se pide uno por uno y se suma
  const lista = p.p_vendedor === 'Sin vendedor' ? crudosSinVend.map((v) => ({ ...p, p_vendedor: v })) : [p];
  const out = new Map();
  for (const data of await Promise.all(lista.map((x) => rpcR('ventas_serie', x)))) {
    for (const r of data) { const k = String(r.bucket).slice(0, 7) + '|' + r.circuito, a = out.get(k) || { kilos: 0, total: 0, neto: 0 }; a.kilos += n(r.kilos); a.total += n(r.total); a.neto += n(r.neto); out.set(k, a); }
  }
  return out;
}
async function serieCircuitos(id) {
  const f = filtros(), ms = meses12(), q = st.linea === 'quesos';
  let idx;
  if (!hayFiltroProducto(f)) { // sin filtros de producto o cliente alcanza con las ventas por día que ya están cargadas
    idx = new Map();
    for (const r of dias) if (r.periodo >= ms[0] && !!r.es_queso === q && st.circ.has(r.circuito) && (!f.ve || r.vendedor === f.ve)) {
      const k = r.periodo + '|' + r.circuito, a = idx.get(k) || { kilos: 0, total: 0, neto: 0 }; a.kilos += r.kilos; a.total += r.total; a.neto += r.neto; idx.set(k, a);
    }
  } else idx = await serieRPC({});
  if (id !== serieId) return;
  const ds = Object.keys(CIRC).filter((c) => st.circ.has(c)).map((c) => ({ label: CIRC[c].nombre, data: ms.map((m) => n((idx.get(m + '|' + c) || {})[st.med])), backgroundColor: CIRC[c].color, borderRadius: 3, stack: 's', maxBarThickness: 60 }));
  $('#pgT').textContent = nomMed() + ' por mes y circuito · ' + (q ? 'Quesos' : 'Chacinados');
  if (grafico) grafico.destroy();
  grafico = new Chart($('#gProdMes'), { type: 'bar', data: { labels: ms.map(etiqMes), datasets: ds },
    options: { maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: (v) => (st.med === 'kilos' ? Math.round(v).toLocaleString('es-AR') : fmt.corto(v)) } } },
      plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + fmtMed(c.parsed.y), footer: (it) => 'Total: ' + fmtMed(it.reduce((a, c) => a + c.parsed.y, 0)) } } } } });
}
async function serieRubros(id) {
  const f = filtros(), ms = meses12(), q = st.linea === 'quesos';
  if (!artsRubro) { const { data, error } = await sb.from('articulos').select('rubro,es_queso'); if (error) throw error; artsRubro = data || []; }
  const rubros = f.ru ? [f.ru] : [...new Set(artsRubro.filter((a) => !!a.es_queso === q && a.rubro).map((a) => a.rubro))];
  const kilosMes = (idx) => ms.map((m) => [...st.circ].reduce((s, c) => s + n((idx.get(m + '|' + c) || {}).kilos), 0));
  const [tot, ...por] = await Promise.all([f.ru ? Promise.resolve(null) : serieRPC({}), ...rubros.map((r) => serieRPC({ p_rubro: r }))]);
  if (id !== serieId) return;
  let series = rubros.map((r, i) => ({ r, v: kilosMes(por[i]) })).map((s) => ({ ...s, t: s.v.reduce((a, b) => a + b, 0) })).filter((s) => s.t > 0.5).sort((a, b) => b.t - a.t);
  const otros = Array(ms.length).fill(0);
  if (series.length > COL_RUBRO.length) { for (const s of series.slice(COL_RUBRO.length - 1)) s.v.forEach((x, i) => { otros[i] += x; }); series = series.slice(0, COL_RUBRO.length - 1); }
  if (tot) { const t = kilosMes(tot); for (let i = 0; i < ms.length; i++) { const resto = t[i] - otros[i] - series.reduce((a, s) => a + s.v[i], 0); if (resto > 0.5) otros[i] += resto; } }
  const ds = series.map((s, i) => ({ label: s.r, data: s.v, backgroundColor: COL_RUBRO[i], borderRadius: 3, stack: 's', maxBarThickness: 60 }));
  if (otros.some((x) => x > 0.5)) ds.push({ label: 'Otros rubros', data: otros, backgroundColor: '#5a4866', borderRadius: 3, stack: 's', maxBarThickness: 60 });
  $('#pgR').textContent = 'Kilos por mes y rubro · ' + (q ? 'Quesos' : 'Chacinados');
  if (gRubro) gRubro.destroy();
  gRubro = new Chart($('#gRubro'), { type: 'bar', data: { labels: ms.map(etiqMes), datasets: ds },
    options: { maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: (v) => Math.round(v).toLocaleString('es-AR') } } },
      plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + kgCorto(c.parsed.y), footer: (it) => 'Total: ' + kgCorto(it.reduce((a, c) => a + c.parsed.y, 0)) } } } } });
}
function pedirSerie() { clearTimeout(serieTimer); serieTimer = setTimeout(serie, 200); }
async function serie() {
  const id = ++serieId;
  await Promise.all([
    serieCircuitos(id).catch((e) => { if (id === serieId) $('#pgT').textContent = 'No se pudo armar el gráfico: ' + (e.message || e); }),
    serieRubros(id).catch((e) => { if (id === serieId) $('#pgR').textContent = 'No se pudo armar el gráfico por rubro: ' + (e.message || e); })]);
}
async function abrirObjetivos() {
  await cargarBase(); if (sinDatos()) return;
  if (!iniciadoO) {
    iniciadoO = true;
    const um = ultFecha.slice(0, 7), meses = [];
    for (let m = primFecha.slice(0, 7); m <= corrMes(um, 1); m = corrMes(m, 1)) meses.push(m);
    $('#oMes').replaceChildren(...meses.reverse().map((m) => new Option(fmt.mes(m) + (m === um ? ' (en curso)' : m > um ? ' (próximo)' : ''), m)));
    $('#oMes').value = um;
    const puede = ['admin', 'direccion'].includes(rol);
    $('#oEditar').hidden = !puede; $('#oFeriados').hidden = !['admin', 'direccion', 'administracion'].includes(rol);
  }
  await dibujarObj();
}
// Peso de cada día de la semana: venta promedio por día con venta, en los 3 meses completos anteriores
function pesos(mes, q) {
  const tope = mes <= ultFecha.slice(0, 7) ? mes : ultFecha.slice(0, 7);
  const ref = [corrMes(tope, -3), corrMes(tope, -2), corrMes(tope, -1)];
  const porDia = new Map();
  for (const r of dias) if (!!r.es_queso === q && ref.includes(r.periodo)) { const a = porDia.get(r.fecha) || { kilos: 0, total: 0 }; a.kilos += r.kilos; a.total += r.total; porDia.set(r.fecha, a); }
  const w = { kilos: Array(7).fill(0), total: Array(7).fill(0) }, c = Array(7).fill(0);
  for (const [f, a] of porDia) { if (a.kilos <= 0 && a.total <= 0) continue; const d = dow(f); w.kilos[d] += a.kilos; w.total[d] += a.total; c[d]++; }
  for (let d = 0; d < 7; d++) { w.kilos[d] = c[d] ? w.kilos[d] / c[d] : (d ? 1 : 0); w.total[d] = c[d] ? w.total[d] / c[d] : (d ? 1 : 0); }
  return { w, ref };
}
function calendario(mes) {
  const conVenta = new Set(dias.filter((r) => r.periodo === mes && (r.kilos || r.total)).map((r) => r.fecha));
  const fechas = []; for (let f = mes + '-01'; f <= finMes(mes); f = masDias(f, 1)) fechas.push(f);
  const corte = ultFecha < mes + '-01' ? null : (ultFecha < finMes(mes) ? ultFecha : finMes(mes));
  const habil = (f) => (corte && f <= corte ? conVenta.has(f) : dow(f) !== 0 && !feriados.has(f));
  return { fechas, corte, habil };
}
async function dibujarObj() {
  const mes = $('#oMes').value, lin = st.olinea, q = lin === 'quesos';
  const [o, fe] = await Promise.all([sb.from('objetivos').select('*').eq('periodo', mes).eq('linea', lin), sb.from('feriados').select('fecha,nombre').order('fecha')]);
  if (o.error) { $('#oNota').textContent = 'No se pudieron leer los objetivos: ' + o.error.message; return; }
  feriados = new Map((fe.data || []).map((x) => [x.fecha, x.nombre]));
  const objs = o.data || [];
  const objTot = objs.find((x) => x.alcance === 'total') || {};
  const { w, ref } = pesos(mes, q), { fechas, corte, habil } = calendario(mes);
  const peso = (f, m) => (habil(f) ? w[m][dow(f)] : 0);
  const W = { kilos: 0, total: 0 }, Wh = { kilos: 0, total: 0 };
  for (const f of fechas) for (const m of ['kilos', 'total']) { W[m] += peso(f, m); if (corte && f <= corte) Wh[m] += peso(f, m); }
  const frac = { kilos: W.kilos ? Wh.kilos / W.kilos : 0, total: W.total ? Wh.total / W.total : 0 };
  const terminado = corte === finMes(mes);
  const hab = fechas.filter(habil), habPas = hab.filter((f) => corte && f <= corte), habRest = hab.filter((f) => !corte || f > corte);

  const delMes = dias.filter((r) => r.periodo === mes && !!r.es_queso === q);
  const real = { kilos: 0, total: 0 }, porVend = new Map(), porFecha = new Map();
  for (const r of delMes) {
    real.kilos += r.kilos; real.total += r.total;
    const v = porVend.get(r.vendedor) || { kilos: 0, total: 0 }; v.kilos += r.kilos; v.total += r.total; porVend.set(r.vendedor, v);
    porFecha.set(r.fecha, (porFecha.get(r.fecha) || 0) + r.kilos);
  }
  const proy = (x, m) => (terminado ? x : frac[m] > 0 ? x / frac[m] : null);
  const P = { kilos: proy(real.kilos, 'kilos'), total: proy(real.total, 'total') };

  $('#oNota').textContent = (corte ? 'Datos hasta el ' + fmt.fecha(corte) + '. ' : 'Mes sin ventas cargadas todavía. ') +
    hab.length + ' días hábiles en el mes: ' + habPas.length + ' transcurridos y ' + habRest.length + ' por delante. La proyección usa cómo se repartió la venta por día de la semana en ' + ref.map(fmt.mes).join(', ') + '.';
  const av = $('#oAviso'); av.replaceChildren();
  const hoy = U.hoyISO();
  if (mes === hoy.slice(0, 7) && ultFecha < hoy) {
    let faltan = 0; for (let f = masDias(ultFecha, 1); f < hoy; f = masDias(f, 1)) if (dow(f) !== 0 && !feriados.has(f)) faltan++;
    if (faltan >= 2) { const d = document.createElement('div'); d.className = 'aviso'; d.textContent = 'Las ventas cargadas llegan hasta el ' + fmt.fecha(ultFecha) + ' y faltan ' + faltan + ' días hábiles. Cargá el reporte de Finnegans para que la proyección esté al día.'; av.append(d); }
  }

  const kpi = (pre, m, f, fCorto) => {
    const ob = n(objTot[m === 'kilos' ? 'kilos' : 'pesos']) || null, x = real[m], p = P[m];
    $(pre[0]).textContent = ob ? f(ob) : 'Sin cargar'; $(pre[0] + 's').textContent = ob ? 'Por día hábil: ' + fCorto(ob / (hab.length || 1)) : (['admin', 'direccion'].includes(rol) ? 'Cargalo abajo, en "Cargar o cambiar objetivos"' : 'Lo carga dirección');
    $(pre[1]).textContent = f(x); $(pre[1] + 's').textContent = ob ? fmt.pct(x / ob) + ' del objetivo · ' + fmt.pct(frac[m]) + ' del mes transcurrido' : fmt.pct(frac[m]) + ' del mes transcurrido';
    const el = $(pre[2]); el.textContent = p == null ? '—' : f(p); el.classList.remove('ok', 'bad');
    if (p != null && ob) { const r = p / ob; el.classList.add(r >= 1 ? 'ok' : 'bad'); el.style.color = r >= 0.9 && r < 1 ? 'var(--warn)' : ''; } else el.style.color = '';
    $(pre[2] + 's').textContent = p == null ? 'Sin ventas para proyectar' : (ob ? fmt.pct(p / ob) + ' del objetivo · ' + (p >= ob ? 'sobran ' + f(p - ob) : 'faltan ' + f(ob - p)) : (terminado ? 'Mes cerrado' : 'Ritmo de ' + fCorto(habPas.length ? x / habPas.length : 0) + ' por día hábil'));
    if (ob && habRest.length && !terminado) {
      const nec = Math.max(0, ob - x) / habRest.length, ritmo = habPas.length ? x / habPas.length : 0;
      $(pre[3]).textContent = fCorto(nec); $(pre[3] + 's').textContent = 'En los ' + habRest.length + ' días hábiles que quedan. Hoy vamos a ' + fCorto(ritmo) + ' por día';
    } else { $(pre[3]).textContent = '—'; $(pre[3] + 's').textContent = terminado ? 'Mes cerrado' : 'Falta el objetivo'; }
  };
  kpi(['#ok1', '#ok2', '#ok3', '#ok4'], 'kilos', kgCorto, kgCorto);
  kpi(['#ok5', '#ok6', '#ok7', '#ok8'], 'total', fmt.millones, fmt.millones);

  // Gráfico acumulado
  const lab = [], acum = [], meta = [], pr = [];
  let a = 0, cw = 0, cwp = 0;
  const ob = n(objTot.kilos) || null;
  for (const f of fechas) {
    if (dow(f) === 0) continue;
    a += porFecha.get(f) || 0; cw += peso(f, 'kilos');
    lab.push(f.slice(8, 10) + '/' + f.slice(5, 7));
    acum.push(corte && f <= corte ? Math.round(a) : null);
    meta.push(ob && W.kilos ? Math.round(ob * cw / W.kilos) : null);
    if (corte && f >= corte && P.kilos != null && W.kilos > Wh.kilos) { cwp = cw - Wh.kilos; pr.push(Math.round(real.kilos + (P.kilos - real.kilos) * cwp / (W.kilos - Wh.kilos))); }
    else if (corte && f === corte) pr.push(Math.round(real.kilos)); else pr.push(null);
  }
  if (gObj) gObj.destroy();
  gObj = new Chart($('#gObj'), { type: 'line', data: { labels: lab, datasets: [
    { label: 'Vendido', data: acum, borderColor: '#ff8fa3', backgroundColor: '#ff8fa3', pointRadius: 2, tension: 0.2 },
    { label: 'Para llegar al objetivo', data: meta, borderColor: '#6fd3c7', borderDash: [6, 4], pointRadius: 0 },
    { label: 'Proyección', data: pr, borderColor: '#8f7aa8', borderDash: [2, 3], pointRadius: 0 }] },
    options: { maintainAspectRatio: false, spanGaps: true, scales: { y: { beginAtZero: true, ticks: { callback: (v) => Math.round(v).toLocaleString('es-AR') } } },
      plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + kgCorto(c.parsed.y) } } } } });

  // Por vendedor
  const objV = new Map(objs.filter((x) => x.alcance === 'vendedor').map((x) => [x.clave, x]));
  const vends = [...new Set([...porVend.keys(), ...objV.keys()])];
  const filas = vends.map((v) => {
    const r = porVend.get(v) || { kilos: 0, total: 0 }, ob = objV.get(v), ok = ob ? n(ob.kilos) || null : null;
    const pk = proy(r.kilos, 'kilos');
    return { v, ok, kilos: r.kilos, av: ok ? r.kilos / ok : null, pk, pvo: ok && pk != null ? pk / ok : null, nec: ok && habRest.length && !terminado ? Math.max(0, ok - r.kilos) / habRest.length : null, total: r.total, pt: proy(r.total, 'total') };
  }).sort((a, b) => (b.ok || 0) - (a.ok || 0) || b.kilos - a.kilos);
  U.tabla($('#tOVend'), filas, [{ k: 'v' }, { k: 'ok', f: (x) => (x ? kgCorto(x) : '—') }, { k: 'kilos', f: kgCorto }, { k: 'av', f: (x) => (x == null ? '—' : fmt.pct(x)) },
    { k: 'pk', f: (x) => (x == null ? '—' : kgCorto(x)) }, { k: 'pvo', f: (x) => (x == null ? '—' : fmt.pct(x)), cls: (x) => (x == null ? '' : x >= 1 ? 'ok' : x >= 0.9 ? 'warn' : 'bad') },
    { k: 'nec', f: (x) => (x == null ? '—' : kgCorto(x)) }, { k: 'total', f: fmt.pesos }, { k: 'pt', f: (x) => (x == null ? '—' : fmt.pesos(x)) }], 'Sin ventas ni objetivos en este mes');

  armarEditor(mes, lin, objs, ref, q);
  armarFeriados(mes);
}
function armarEditor(mes, lin, objs, ref, q) {
  if ($('#oEditar').hidden) return;
  const prom = new Map(); const tot = { kilos: 0, total: 0 };
  for (const r of dias) if (!!r.es_queso === q && ref.includes(r.periodo)) { const a = prom.get(r.vendedor) || { kilos: 0, total: 0 }; a.kilos += r.kilos / 3; a.total += r.total / 3; prom.set(r.vendedor, a); tot.kilos += r.kilos / 3; tot.total += r.total / 3; }
  const ob = new Map(objs.map((x) => [x.alcance + '|' + x.clave, x]));
  const filas = [{ alcance: 'total', clave: 'Todo', nom: 'Total ' + (q ? 'quesos' : 'chacinados'), p: tot }, ...[...new Set([...prom.keys(), ...objs.filter((x) => x.alcance === 'vendedor').map((x) => x.clave)])]
    .map((v) => ({ alcance: 'vendedor', clave: v, nom: v, p: prom.get(v) || { kilos: 0, total: 0 } })).sort((a, b) => b.p.kilos - a.p.kilos)];
  const tb = $('#tOEdit'); tb.replaceChildren();
  for (const f of filas) {
    const tr = document.createElement('tr'); tr.dataset.alcance = f.alcance; tr.dataset.clave = f.clave; tr.dataset.pk = f.p.kilos; tr.dataset.pt = f.p.total;
    const td = (t, cls) => { const c = document.createElement('td'); if (t != null) c.textContent = t; if (cls) c.className = cls; tr.append(c); return c; };
    td(f.nom, f.alcance === 'total' ? 'n1' : ''); td(kgCorto(f.p.kilos));
    const ik = document.createElement('input'); ik.type = 'number'; ik.min = 0; ik.step = 10; ik.className = 'ik'; ik.style.maxWidth = '130px'; ik.setAttribute('aria-label', 'Objetivo kilos ' + f.nom);
    const o = ob.get(f.alcance + '|' + f.clave); if (o && o.kilos != null) ik.value = o.kilos; td().append(ik);
    td(fmt.millones(f.p.total));
    const ip = document.createElement('input'); ip.type = 'number'; ip.min = 0; ip.step = 100000; ip.className = 'ip'; ip.style.maxWidth = '160px'; ip.setAttribute('aria-label', 'Objetivo pesos ' + f.nom);
    if (o && o.pesos != null) ip.value = o.pesos; td().append(ip);
    tb.append(tr);
  }
  $('#oEstado').textContent = '';
}
function armarFeriados(mes) {
  if ($('#oFeriados').hidden) return;
  const filas = [...feriados].filter(([f]) => f.slice(0, 7) === mes).map(([f, nom]) => ({ f, nom }));
  const tb = $('#tFer'); tb.replaceChildren();
  if (!filas.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 3; td.className = 'vacio'; td.textContent = 'Sin feriados cargados en este mes'; tr.append(td); tb.append(tr); }
  for (const r of filas) {
    const tr = document.createElement('tr'); const a = document.createElement('td'); a.textContent = fmt.fecha(r.f); const b = document.createElement('td'); b.className = 'l'; b.textContent = r.nom || '—';
    const c = document.createElement('td'); const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Quitar';
    btn.onclick = async () => { const { error } = await sb.from('feriados').delete().eq('fecha', r.f); if (error) alertar(error); else dibujarObj(); };
    c.append(btn); tr.append(a, b, c); tb.append(tr);
  }
  $('#fFecha').value = mes + '-01';
}

// ---------- Proyección del mes en el Resumen (kilos y pesos, chacinados) ----------
function serieProy(mes, q, m, ob) {
  const { w } = pesos(mes, q), { fechas, corte, habil } = calendario(mes);
  const peso = (f) => (habil(f) ? w[m][dow(f)] : 0);
  let W = 0, Wh = 0; for (const f of fechas) { W += peso(f); if (corte && f <= corte) Wh += peso(f); }
  const porFecha = new Map(); let real = 0;
  for (const r of dias) if (r.periodo === mes && !!r.es_queso === q) { porFecha.set(r.fecha, (porFecha.get(r.fecha) || 0) + r[m]); real += r[m]; }
  const terminado = corte === finMes(mes);
  const P = terminado ? real : W && Wh ? real / (Wh / W) : null;
  const lab = [], acum = [], meta = [], pr = []; let a = 0, cw = 0;
  for (const f of fechas) {
    if (dow(f) === 0) continue;
    a += porFecha.get(f) || 0; cw += peso(f);
    lab.push(f.slice(8, 10) + '/' + f.slice(5, 7));
    acum.push(corte && f <= corte ? Math.round(a) : null);
    meta.push(ob && W ? Math.round(ob * cw / W) : null);
    if (corte && f > corte && P != null && W > Wh) pr.push(Math.round(real + (P - real) * (cw - Wh) / (W - Wh)));
    else pr.push(corte && f === corte ? Math.round(real) : null);
  }
  return { lab, acum, meta, pr, real, P, ob, corte, frac: W ? Wh / W : 0 };
}
function chartProy(id, sp, f) {
  if (graficosR[id]) graficosR[id].destroy();
  const ds = [{ label: 'Vendido', data: sp.acum, borderColor: '#ff8fa3', backgroundColor: '#ff8fa3', pointRadius: 2, tension: 0.2 },
    { label: 'Proyección', data: sp.pr, borderColor: '#8f7aa8', borderDash: [2, 3], pointRadius: 0 }];
  if (sp.ob) ds.splice(1, 0, { label: 'Para llegar al objetivo', data: sp.meta, borderColor: '#6fd3c7', borderDash: [6, 4], pointRadius: 0 });
  graficosR[id] = new Chart($(id), { type: 'line', data: { labels: sp.lab, datasets: ds },
    options: { maintainAspectRatio: false, spanGaps: true, scales: { y: { beginAtZero: true, ticks: { callback: (v) => (f === 'kg' ? Math.round(v).toLocaleString('es-AR') : fmt.corto(v)) } } },
      plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + (f === 'kg' ? kgCorto(c.parsed.y) : fmt.millones(c.parsed.y)) } } } } });
}
async function resumenProyeccion() {
  await cargarBase(); if (!dias.length) return;
  const mes = ultFecha.slice(0, 7);
  const [o, fe] = await Promise.all([sb.from('objetivos').select('alcance,kilos,pesos').eq('periodo', mes).eq('linea', 'chacinados').eq('alcance', 'total'), sb.from('feriados').select('fecha,nombre')]);
  feriados = new Map(((fe && fe.data) || []).map((x) => [x.fecha, x.nombre]));
  const ob = (o && o.data && o.data[0]) || {};
  const sk = serieProy(mes, false, 'kilos', n(ob.kilos) || null), sp = serieProy(mes, false, 'total', n(ob.pesos) || null);
  const nota = (s, fm) => 'Llevamos ' + fm(s.real) + ' (' + fmt.pct(s.frac) + ' del mes transcurrido)' + (s.P != null ? ' · proyección ' + fm(s.P) : '') +
    (s.ob ? ' · objetivo ' + fm(s.ob) + (s.P != null ? ' (' + fmt.pct(s.P / s.ob) + ')' : '') : ' · sin objetivo cargado') + '. Chacinados, datos hasta el ' + fmt.fecha(s.corte) + '.';
  $('#rpTK').textContent = 'Proyección de ' + fmt.mes(mes) + ' en kilos'; $('#rpTP').textContent = 'Proyección de ' + fmt.mes(mes) + ' en $ con IVA';
  $('#rpNK').textContent = nota(sk, kgCorto); $('#rpNP').textContent = nota(sp, fmt.millones);
  $('#rProy').hidden = false;
  chartProy('#gRK', sk, 'kg'); chartProy('#gRP', sp, '$');
  // Para que las tarjetas de arriba proyecten igual que el gráfico (según el día de la semana)
  window.__fracHasta = (fecha, m) => {
    const ms = fecha.slice(0, 7), { w } = pesos(ms, false), { fechas } = calendario(ms);
    const hab = (f) => (f <= ultFecha ? dias.some((r) => r.fecha === f && (r.kilos || r.total)) : dow(f) !== 0 && !feriados.has(f));
    let W = 0, Wh = 0; for (const f of fechas) { const p = hab(f) ? w[m][dow(f)] : 0; W += p; if (f <= fecha) Wh += p; }
    return W ? Wh / W : 0;
  };
  if (window.__actualizarK2) window.__actualizarK2();
}
async function cargarComp() {
  await cargarBase(); if (!dias.length) return null;
  if (comp) return comp;
  if (!compCargando) compCargando = (async () => {
    const fe = await sb.from('feriados').select('fecha,nombre');
    feriados = new Map(((fe && fe.data) || []).map((x) => [x.fecha, x.nombre]));
    const M = ultFecha.slice(0, 7), dc = ultFecha, dia = +dc.slice(8, 10), LY = corrMes(M, -12);
    const r = { M, LY, d1: M + '-01', dc, ly1: LY + '-01', lyc: LY + '-' + pad(Math.min(dia, U.diasDelMes(LY))), lyFin: finMes(LY), a90: masDias(dc, -89), b180: masDias(dc, -179), b90: masDias(dc, -90) };
    const rpc = (a, b) => rpcR('ventas_resumen', { desde: a, hasta: b }).then((x) => x.map(norm));
    const [act, lyp, lym, u90, p90] = await Promise.all([rpc(r.d1, r.dc), rpc(r.ly1, r.lyc), rpc(r.ly1, r.lyFin), rpc(r.a90, r.dc), rpc(r.b180, r.b90)]);
    Object.assign(r, { act, lyp, lym, u90, p90, hayLY: primFecha.slice(0, 7) <= r.LY });
    comp = r;
  })();
  try { await compCargando; } catch (e) { compCargando = null; throw e; }
  return comp;
}
function fracMes(mes, q, m) {
  const { w } = pesos(mes, q), { fechas, corte, habil } = calendario(mes);
  let W = 0, Wh = 0; for (const f of fechas) { const p = habil(f) ? w[m][dow(f)] : 0; W += p; if (corte && f <= corte) Wh += p; }
  return { frac: W ? Wh / W : 0, peso: (f) => (habil(f) ? w[m][dow(f)] : 0), W, Wh, corte, fechas };
}
function agrupar(rows, campo, q, filtro) {
  const m = new Map();
  for (const x of rows) if (!!x.es_queso === q && (!filtro || filtro(x))) { const k = x[campo] || 'Sin dato'; const a = m.get(k) || { kilos: 0, total: 0, ultima: '' }; a.kilos += x.kilos; a.total += x.total; if (x.ultima_fecha > a.ultima) a.ultima = x.ultima_fecha; m.set(k, a); }
  return m;
} // clientes para el buscador: { k: nombre, vend, b: nombre sin acentos }

function encabezado(thead, cols) {
  const tr = document.createElement('tr');
  for (const c of cols) { const th = document.createElement('th'); th.textContent = c.t; if (c.l) th.className = 'l'; tr.append(th); }
  thead.replaceChildren(tr);
}

async function dibujarComp(pref) {
  const cfg = CF[pref], q = cfg.linea === 'quesos', esV = pref === 'v';
  let r;
  try { r = await cargarComp(); } catch (e) { $('#' + pref + 'Nota').textContent = 'No se pudieron leer los datos: ' + (e.message || e); return; }
  $('#' + pref + 'SinDatos').hidden = !!r; $('#' + pref + 'Cont').hidden = !r; if (!r) return;
  const fK = fracMes(r.M, q, 'kilos');
  const proy = (x) => (fK.frac > 0 ? x / fK.frac : null);
  const dia = +r.dc.slice(8, 10);
  const lyR = r.hayLY ? rangoTxt(r.ly1, r.lyc) : '';
  $('#' + pref + 'Nota').textContent = 'Mes en curso: ' + fmt.mes(r.M) + ', del 1 al ' + dia + ' (último día con ventas cargadas). ' +
    (r.hayLY ? 'Se compara en kilos con los mismos días corridos de ' + fmt.mes(r.LY) + ' (' + lyR + '). Por la inflación, la comparación con el año anterior es solo en kilos.'
      : 'Todavía no hay datos de ' + fmt.mes(r.LY) + ' para comparar: cargá en Cargar datos el reporte de ventas por artículo de ' + r.LY.slice(0, 4) + '.') +
    ' Activos y perdidos: últimos 90 días contra los 90 anteriores.';
  $('#' + pref + 'TablaN').textContent = 'Kilos del 1 al ' + dia + ' de ' + fmt.mes(r.M) + (r.hayLY ? ' contra los mismos días de ' + fmt.mes(r.LY) + ' (' + lyR + ')' : '') + '. Tocá una fila para ver el detalle de ese ' + (esV ? 'vendedor' : 'cliente') + '.';

  // Filtro de la selección (vendedor o cliente)
  const sel = cfg.sel, enSel = (x) => !sel || x[cfg.campo] === sel;
  const fv = pref === 'c' ? $('#cVend').value : '';
  const enVend = (x) => !fv || x.vendedor === fv;
  const f = (x) => enSel(x) && enVend(x);
  const sumar1 = (rows) => { const a = { kilos: 0, total: 0 }; for (const x of rows) if (!!x.es_queso === q && f(x)) { a.kilos += x.kilos; a.total += x.total; } return a; };
  const A = sumar1(r.act), Lp = sumar1(r.lyp), Lm = sumar1(r.lym);
  const pk = proy(A.kilos);
  $('#' + pref + 'k1').textContent = kgCorto(A.kilos); $('#' + pref + 'k1s').textContent = varTxt(A.kilos, Lp.kilos, r.hayLY) + (r.hayLY ? lyR + ' (' + kgCorto(Lp.kilos) + ')' : '');
  $('#' + pref + 'k3').textContent = pk == null ? '—' : kgCorto(pk); $('#' + pref + 'k3s').textContent = r.hayLY && pk != null ? varTxt(pk, Lm.kilos, true) + fmt.mes(r.LY) + ' completo (' + kgCorto(Lm.kilos) + ')' : 'Sin datos del año anterior';
  $('#' + pref + 'k2').textContent = fmt.millones(A.total); $('#' + pref + 'k2s').textContent = 'Del ' + rangoTxt(r.d1, r.dc) + '. Sin comparar con el año anterior, por la inflación';

  // Activos y perdidos
  const u90 = r.u90.filter((x) => !!x.es_queso === q && conVenta(x)), p90 = r.p90.filter((x) => !!x.es_queso === q && conVenta(x));
  const unidad = esV || !sel ? 'cliente' : 'producto';
  const act = new Set(u90.filter(f).map((x) => x[unidad]));
  const actTodos = new Set(u90.filter((x) => (unidad === 'cliente' ? true : enSel(x))).map((x) => x[unidad]));
  const prev = new Map();
  for (const x of p90.filter(f)) { const k = x[unidad]; const a = prev.get(k) || { k, kilos: 0, total: 0, ultima: '' }; a.kilos += x.kilos; a.total += x.total; if (x.ultima_fecha > a.ultima) a.ultima = x.ultima_fecha; prev.set(k, a); }
  const perdidos = [...prev.values()].filter((x) => !actTodos.has(x.k)).sort((a, b) => b.kilos - a.kilos);
  $('#' + pref + 'k5').textContent = act.size.toLocaleString('es-AR'); $('#' + pref + 'k6').textContent = perdidos.length.toLocaleString('es-AR');
  if (pref === 'c') {
    $('#ck5s').textContent = sel ? 'Productos que compró en los últimos 90 días' : 'Clientes que compraron en los últimos 90 días';
    $('#ck6s').textContent = sel ? 'Productos que compraba en los 90 días anteriores y en los últimos 90 no' : 'Clientes que compraban en los 90 días anteriores y en los últimos 90 no';
    $('#ck5').previousElementSibling.textContent = sel ? 'Productos activos' : 'Clientes activos';
    $('#ck6').previousElementSibling.textContent = sel ? 'Productos que dejó de comprar' : 'Clientes perdidos';
  }
  const mostrarLista = esV ? !!sel : true;
  $('#' + pref + 'ListaC').hidden = !mostrarLista;
  if (mostrarLista) {
    $('#' + pref + 'ListaT').textContent = (unidad === 'cliente' ? 'Clientes perdidos' : 'Productos que dejó de comprar') + (sel ? ' · ' + sel : fv ? ' · ' + fv : '');
    U.tabla($('#' + pref + 'Lista'), perdidos, [{ k: 'k' }, { k: 'ultima', f: fmt.fecha }, { k: 'kilos', f: kgCorto }, { k: 'total', f: fmt.pesos }], unidad === 'cliente' ? 'No perdió clientes en los últimos 90 días' : 'No dejó de comprar ningún producto');
  }

  // Gráfico de kilos acumulados del mes contra el mismo mes del año anterior
  let diario;
  if (pref === 'c' && sel) {
    let data = null, error = null;
    try { data = await rpcR('ventas_dia_cliente', { p_cliente: sel, desde: r.ly1, hasta: r.dc }); } catch (e) { error = e; }
    if (error) { $('#cNota').textContent = 'No se pudo leer el detalle del cliente: ' + error.message + ' (¿corriste 06_ventas_cliente_dia.sql?)'; diario = []; }
    else diario = (data || []).filter((x) => !!x.es_queso === q).map((x) => ({ fecha: x.fecha, kilos: n(x.kilos) }));
  } else diario = dias.filter((x) => !!x.es_queso === q && (pref === 'v' ? enSel(x) : enVend(x)));
  {
    const id = '#' + pref + 'gK', nd = U.diasDelMes(r.M), cur = Array(nd + 1).fill(0), ly = Array(nd + 1).fill(0);
    for (const x of diario) { const d = +x.fecha.slice(8, 10); if (x.fecha.slice(0, 7) === r.M) cur[d] += x.kilos; else if (x.fecha.slice(0, 7) === r.LY && d <= nd) ly[d] += x.kilos; }
    const real = cur.reduce((a, b) => a + b, 0), P = fK.frac > 0 ? real / fK.frac : null;
    const lab = [], a1 = [], a2 = [], a3 = []; let s1 = 0, s2 = 0, cw = 0;
    for (let d = 1; d <= nd; d++) {
      const fecha = r.M + '-' + pad(d); s1 += cur[d]; s2 += ly[d]; cw += fK.peso(fecha);
      lab.push(pad(d)); a1.push(d <= dia ? Math.round(s1) : null); a2.push(r.hayLY ? Math.round(s2) : null);
      a3.push(d === dia ? Math.round(real) : d > dia && P != null && fK.W > fK.Wh ? Math.round(real + (P - real) * (cw - fK.Wh) / (fK.W - fK.Wh)) : null);
    }
    if (gComp[id]) gComp[id].destroy();
    gComp[id] = new Chart($(id), { type: 'line', data: { labels: lab, datasets: [
      { label: fmt.mes(r.M), data: a1, borderColor: '#ff8fa3', backgroundColor: '#ff8fa3', pointRadius: 2, tension: 0.2 },
      { label: 'Proyección', data: a3, borderColor: '#8f7aa8', borderDash: [2, 3], pointRadius: 0 },
      { label: fmt.mes(r.LY), data: a2, borderColor: '#8a8193', pointRadius: 0, tension: 0.2 }] },
      options: { maintainAspectRatio: false, spanGaps: true, scales: { x: { title: { display: true, text: 'Día del mes' } }, y: { beginAtZero: true, ticks: { callback: (v) => Math.round(v).toLocaleString('es-AR') } } },
        plugins: { tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + kgCorto(c.parsed.y) } } } } });
  }
  const quien = sel || fv || (esV ? 'Todos los vendedores' : 'Todos los clientes');
  $('#' + pref + 'gTK').textContent = 'Kilos acumulados · ' + quien;

  // Tabla (solo kilos)
  const campo = cfg.campo, filtroT = pref === 'c' ? enVend : null;
  const GA = agrupar(r.act, campo, q, filtroT), GP = agrupar(r.lyp, campo, q, filtroT), GM = agrupar(r.lym, campo, q, filtroT);
  const keys = new Set([...GA.keys(), ...GP.keys(), ...GM.keys()]);
  const vendDe = new Map(), ultDe = new Map();
  for (const x of [...r.p90, ...r.u90, ...r.act]) if (!!x.es_queso === q) { vendDe.set(x.cliente, x.vendedor); if (x.ultima_fecha > (ultDe.get(x.cliente) || '')) ultDe.set(x.cliente, x.ultima_fecha); }
  const act90 = new Set(u90.map((x) => x.cliente)), prev90 = new Set(p90.map((x) => x.cliente));
  const ly = (v) => (r.hayLY ? v : null);
  const cV = (k) => ({ k, f: varFmt, cls: varCls }), kgN = (v) => (v == null ? '—' : kgCorto(v));
  const base3 = (k) => { const a = GA.get(k) || { kilos: 0 }, p = GP.get(k) || { kilos: 0 }, m = GM.get(k) || { kilos: 0 }; return { k, ka: a.kilos, kp: p.kilos, vk: r.hayLY ? vr(a.kilos, p.kilos) : null, pk: proy(a.kilos), km: m.kilos }; };
  let filas, cols, heads;
  if (esV) {
    const actV = new Map(), perV = new Map();
    for (const x of u90) { if (!actV.has(x.vendedor)) actV.set(x.vendedor, new Set()); actV.get(x.vendedor).add(x.cliente); }
    for (const x of p90) if (!act90.has(x.cliente)) { if (!perV.has(x.vendedor)) perV.set(x.vendedor, new Set()); perV.get(x.vendedor).add(x.cliente); keys.add(x.vendedor); }
    for (const k of actV.keys()) keys.add(k);
    filas = [...keys].map((k) => ({ ...base3(k), ac: (actV.get(k) || new Set()).size, pe: (perV.get(k) || new Set()).size }));
    filas.sort((a, b) => b.ka - a.ka || b.km - a.km);
    heads = [{ t: 'Vendedor' }, { t: 'Kilos mes' }, { t: 'Kilos año ant. (mismos días)' }, { t: 'Var. %' }, { t: 'Proyección kg' }, { t: 'Mes completo año ant. kg' }, { t: 'Clientes activos' }, { t: 'Clientes perdidos' }];
    cols = [{ k: 'k' }, { k: 'ka', f: kgCorto }, { k: (x) => ly(x.kp), f: kgN }, cV('vk'), { k: 'pk', f: kgN }, { k: (x) => ly(x.km), f: kgN }, { k: 'ac', cls: () => 'ok' }, { k: 'pe', cls: (v) => (v ? 'bad' : '') }];
  } else {
    for (const c of prev90) if (!act90.has(c) && (!fv || vendDe.get(c) === fv)) keys.add(c);
    // Concentración: los clientes más grandes de los últimos 90 días hasta llegar al % pedido
    const pct = Math.min(100, Math.max(0, parseFloat($('#cConc').value) || 0)), mc = CF.c.conc;
    let top = null;
    $('#cConcBorrar').hidden = !pct;
    if (pct > 0) {
      const g = new Map(); for (const x of u90) if (enVend(x)) g.set(x.cliente, (g.get(x.cliente) || 0) + x[mc]);
      const orden = [...g].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), T = orden.reduce((s, [, v]) => s + v, 0);
      top = new Map(); let acc = 0;
      for (const [k, v] of orden) { if (T && acc / T >= pct / 100 - 1e-9) break; acc += v; top.set(k, { v, part: T ? v / T : 0, acum: T ? acc / T : 0 }); }
      for (const k of top.keys()) keys.add(k);
      const fm = mc === 'kilos' ? kgCorto : fmt.millones;
      $('#cConcNota').hidden = false;
      $('#cConcNota').textContent = top.size.toLocaleString('es-AR') + ' de ' + orden.length.toLocaleString('es-AR') + ' clientes hacen el ' + pct.toLocaleString('es-AR') + '% de las compras en ' + (mc === 'kilos' ? 'kilos' : 'pesos') +
        ' de los últimos 90 días (' + rangoTxt(r.a90, r.dc) + (fv ? ', de ' + fv : '') + '). Juntos suman ' + fm(acc) + ', el ' + fmt.pct(T ? acc / T : 0) + ' de ' + fm(T) + '. La tabla muestra solo esos clientes, de mayor a menor.';
    } else $('#cConcNota').hidden = true;
    const est = $('#cEst').value;
    filas = [...keys].map((k) => ({ ...base3(k), vend: vendDe.get(k) || '—', est: act90.has(k) ? 'Activo' : prev90.has(k) ? 'Perdido' : 'Sin compras recientes', ult: ultDe.get(k) || '', c: top && top.get(k) }))
      .filter((x) => (!est || x.est === est) && (!top || x.c));
    if (top) filas.sort((a, b) => b.c.v - a.c.v); else filas.sort((a, b) => b.ka - a.ka || b.km - a.km);
    heads = [{ t: 'Cliente' }, { t: 'Vendedor', l: true }, { t: 'Kilos mes' }, { t: 'Kilos año ant. (mismos días)' }, { t: 'Var. %' }, { t: 'Proyección kg' }, { t: 'Mes completo año ant. kg' }, { t: 'Estado', l: true }, { t: 'Última compra' }];
    cols = [{ k: 'k' }, { k: 'vend', l: true }, { k: 'ka', f: kgCorto }, { k: (x) => ly(x.kp), f: kgN }, cV('vk'), { k: 'pk', f: kgN }, { k: (x) => ly(x.km), f: kgN }, { k: 'est', l: true, cls: (v) => (v === 'Perdido' ? 'bad' : v === 'Activo' ? 'ok' : '') }, { k: 'ult', f: fmt.fecha }];
    if (top) {
      const p1 = (v) => (v * 100).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
      heads.splice(2, 0, { t: (mc === 'kilos' ? 'Kilos' : '$ con IVA') + ' 90 días' }, { t: '% del total' }, { t: '% acumulado' });
      cols.splice(2, 0, { k: (x) => x.c.v, f: mc === 'kilos' ? kgCorto : fmt.pesos }, { k: (x) => x.c.part, f: p1 }, { k: (x) => x.c.acum, f: p1 });
    }
  }
  encabezado($('#' + pref + 'Head'), heads);
  const tb = $('#' + pref + 'Tabla');
  U.tabla(tb, filas, cols, 'Sin ventas');
  [...tb.children].forEach((tr, i) => { if (!filas[i]) return; if (filas[i].k === sel) tr.classList.add('sel'); tr.onclick = () => elegir(pref, filas[i].k === sel ? '' : filas[i].k); });
  if (pref === 'v') { const s = $('#vSel'), cur = s.value; s.replaceChildren(new Option('Todos', ''), ...[...keys].sort((a, b) => a.localeCompare(b, 'es')).map((k) => new Option(k, k))); s.value = cur; }
  else {
    // Lista para el buscador: todos los clientes del período, con su vendedor
    const vd = new Map(); for (const x of [...r.lym, ...r.lyp, ...r.p90, ...r.u90, ...r.act]) if (x.cliente) vd.set(x.cliente, x.vendedor);
    cliOpc = [...vd].map(([k, v]) => ({ k, vend: v, b: sinAcento(k) })).sort((a, b) => a.k.localeCompare(b.k, 'es'));
    const sv = $('#cVend'), cv = sv.value; sv.replaceChildren(new Option('Todos los vendedores', ''), ...[...new Set([...r.u90, ...r.p90].map((x) => x.vendedor))].sort((a, b) => a.localeCompare(b, 'es')).map((k) => new Option(k, k))); sv.value = cv;
  }
}
function elegir(pref, val) {
  CF[pref].sel = val;
  if (pref === 'v') $('#vSel').value = val; else $('#cSel').value = val;
  dibujarComp(pref);
  document.querySelector('#t-' + (pref === 'v' ? 'vendedores' : 'clientes')).scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function cargarLibreria() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = mal; document.head.append(s); });
}
async function leer(f) {
  $('#vLog').textContent = ''; $('#vPrevia').hidden = true; previa = null;
  log('Leyendo ' + f.name + '… (un año de ventas puede tardar unos segundos)');
  try { await cargarLibreria(); } catch (e) { log('✗ No se pudo cargar el lector de Excel. Revisá la conexión.'); return; }
  let filas;
  try { const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true }); filas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null }); }
  catch (e) { log('✗ No se pudo leer el archivo: ' + (e.message || e)); return; }
  if (Finnegans.detectar(filas) !== 'ventas_art') { log('✗ Este Excel no parece el reporte de ventas por artículo. Tiene que traer las columnas Documento, Fecha Comprobante, Comprobante, Producto, Cantidad, Unidad, Iva por tasa impositiva e Importe mon. principal.'); return; }
  const p = Finnegans.parsearVentasArt(filas);
  if (!p.ventas.length) { log('✗ No se encontraron renglones con fecha y producto.'); return; }
  previa = { ...p, archivo: f.name };
  // Resumen por circuito (kilos aproximados: los productos por unidad se ajustan con el maestro al guardar)
  const { data: arts } = await sb.from('articulos').select('descripcion,kg_por_unidad,cuenta_kilos,es_queso');
  const am = new Map((arts || []).map((a) => [a.descripcion, a]));
  const kilosDe = (v) => { const a = am.get(v.producto); if (a && a.cuenta_kilos === false) return 0; if (v.unidad === 'Unidades' && a && a.kg_por_unidad) return v.cantidad * a.kg_por_unidad; return v.cantidad; };
  const res = {};
  for (const v of p.ventas) { const r = res[v.circuito] = res[v.circuito] || { n: 0, kilos: 0, total: 0, neto: 0 }; r.n++; r.kilos += kilosDe(v); r.total += v.total; r.neto += v.neto; }
  U.tabla($('#vTPrev'), Object.keys(CIRC).filter((c) => res[c]).map((c) => ({ c: CIRC[c].nombre, ...res[c] })), [{ k: 'c' }, { k: 'n', f: (v) => v.toLocaleString('es-AR') }, { k: 'kilos', f: kg }, { k: 'total', f: fmt.pesos }, { k: 'neto', f: fmt.pesos }]);
  const av = $('#vAvisos'); av.replaceChildren();
  const aviso = (t) => { const d = document.createElement('div'); d.className = 'aviso'; d.textContent = t; av.append(d); };
  aviso('Fechas del archivo: del ' + fmt.fecha(p.desde) + ' al ' + fmt.fecha(p.hasta) + '. Se van a reemplazar las ventas cargadas entre esas fechas.');
  const nuevos = p.articulos.filter((a) => !am.has(a.descripcion));
  if (nuevos.length) aviso(nuevos.length + ' producto(s) nuevos se van a dar de alta en el maestro con la clasificación del Excel: ' + nuevos.map((a) => a.descripcion).join(', ') + '.');
  const porUnidad = [...new Set(p.ventas.filter((v) => v.unidad === 'Unidades').map((v) => v.producto))]
    .filter((x) => { const a = am.get(x); const queso = (a && a.es_queso) || p.articulos.find((y) => y.descripcion === x).es_queso; return !queso && !(a && (a.kg_por_unidad || a.cuenta_kilos === false)); });
  if (porUnidad.length) aviso('⚠ Se venden por unidad y no tienen kilos por unidad cargados en el maestro (por ahora cuentan 1 kg por unidad): ' + porUnidad.join(', ') + '.');
  $('#vPrevia').hidden = false; $('#vEstado').textContent = p.ventas.length.toLocaleString('es-AR') + ' renglones listos para importar';
  log('Archivo leído. Revisá el resumen y tocá Importar.');
}
