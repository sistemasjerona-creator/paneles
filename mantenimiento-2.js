// Mantenimiento · Frigorífico Jerona — parte 2 de 2. Se carga desde mantenimiento.html (las dos partes comparten nombres globales).
// ---------- SENASA ----------
function datosSenasa(n) {
  const campos = [
    { id: 'senasa_visita', label: 'Fecha de la visita', tipo: 'date', valor: n.senasa_visita || HOY(), req: true },
    { id: 'senasa_acta', label: 'N° de acta', valor: n.senasa_acta || '' },
    { id: 'senasa_plazo', label: 'Plazo para resolverlo', tipo: 'date', valor: n.senasa_plazo || '' },
    { id: 'archivo', label: n.senasa_archivo ? 'Reemplazar el acta (foto o PDF)' : 'Acta (foto o PDF, opcional)', tipo: 'file', accept: 'application/pdf,image/*', ancho: true }];
  if (n.senasa) campos.push({ id: 'quitar', label: 'No es un pedido de SENASA (sacarle la marca)', tipo: 'check', valor: false });
  pedirDatos((n.senasa ? 'Datos de SENASA' : 'Marcar como pedido de SENASA') + ' · #' + n.id, campos, async (v) => {
    const archivo = v.archivo ? await subir('senasa', v.archivo, v.archivo.type.startsWith('image/')) : null;
    await rpc('mt_novedad_senasa', { p_id: n.id, p: { senasa: !v.quitar, senasa_visita: v.senasa_visita, senasa_acta: v.senasa_acta, senasa_plazo: v.senasa_plazo, senasa_archivo: archivo } });
    await hecho(v.quitar ? 'Ya no figura como pedido de SENASA.' : 'Datos de SENASA guardados.', n.id);
  }, { nota: n.titulo });
}
const ESTSEN = (n) => (ABIERTA(n) ? 'Pendiente' : n.estado === 'hecha' ? 'Resuelto' : n.estado === 'unificada' ? 'Unificado en #' + n.unificada_en : 'Cancelado');
for (const id of ['#sEstado', '#sActa']) $(id).onchange = () => dibSenasa();
$('#sBuscar').oninput = () => dibSenasa();
function senasaFiltradas() {
  const est = $('#sEstado').value, acta = $('#sActa').value, q = $('#sBuscar').value.trim().toLowerCase();
  return NOV.filter((n) => n.senasa && (!est || (est === 'pend' ? ABIERTA(n) : !ABIERTA(n)))
    && (!acta || (n.senasa_acta || 'Sin acta') === acta)
    && (!q || (n.titulo + ' ' + (n.trabajo || '') + ' ' + (n.senasa_acta || '') + ' ' + dondeNov(n)).toLowerCase().includes(q)));
}
const claveActa = (n) => (n.senasa_acta ? 'Acta ' + n.senasa_acta : 'Sin acta') + ' · visita ' + (n.senasa_visita ? F.fecha(n.senasa_visita) : '—');
async function dibSenasa() {
  const prev = $('#sActa').value;
  const actas = [...new Set(NOV.filter((n) => n.senasa).map((n) => n.senasa_acta || 'Sin acta'))].sort();
  poner($('#sActa'), h('option', { value: '' }, 'Todas'), actas.map((a) => h('option', { value: a, selected: a === prev }, a)));
  const l = senasaFiltradas();
  const pend = l.filter(ABIERTA).length;
  $('#sRes').textContent = l.length + ' pedido(s): ' + pend + ' pendiente(s), ' + (l.length - pend) + ' cerrado(s).';
  const grupos = new Map();
  for (const n of l.sort((a, b) => ((b.senasa_visita || '') > (a.senasa_visita || '') ? 1 : (b.senasa_visita || '') < (a.senasa_visita || '') ? -1 : ordenSen(a, b)))) {
    const k = claveActa(n); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(n);
  }
  const rutas = [...new Set(l.map((n) => n.senasa_archivo).filter(Boolean))];
  const links = {}; const u = await urls(rutas); rutas.forEach((r, i) => (links[r] = u[i]));
  poner($('#sLista'), grupos.size ? [...grupos].map(([k, ns]) => {
    const arch = ns.find((n) => n.senasa_archivo);
    return h('div', { class: 'grupo-sen' },
      h('h3', {}, k + ' · ' + ns.length + ' pedido(s), ' + ns.filter((n) => !ABIERTA(n)).length + ' cerrado(s) ', arch && links[arch.senasa_archivo] ? h('a', { href: links[arch.senasa_archivo], target: '_blank', rel: 'noopener', style: 'font-size:14px' }, 'Ver acta') : null),
      h('div', { class: 'scroll', style: 'max-height:none' }, h('table', { class: 'clic' },
        h('thead', {}, h('tr', {}, ...['N°', 'Qué pidió SENASA', 'Categoría / equipo', 'Plazo', 'Estado', 'Qué se hizo', 'Quién', 'Cuándo'].map((c) => h('th', { class: 'l' }, c)))),
        h('tbody', {}, ...ns.map((n) => h('tr', { onclick: () => verNovedad(n.id) },
          h('td', { class: 'l' }, '#' + n.id), h('td', { class: 'l wrap' }, n.titulo), h('td', { class: 'l' }, CAT[n.area] + (n.equipo_id ? ' · ' + dondeNov(n) : '')),
          h('td', { class: 'l' }, ABIERTA(n) ? chip('sen-' + (n.senasa_alerta || 'en_plazo'), n.senasa_plazo ? F.fecha(n.senasa_plazo) + (n.senasa_dias < 0 ? ' · vencido' : '') : 'Sin plazo') : (n.senasa_plazo ? F.fecha(n.senasa_plazo) : '—')),
          h('td', { class: 'l' }, chip(ABIERTA(n) ? 'a-hoy' : n.estado === 'hecha' ? 'e-hecha' : 'e-cancelada', ESTSEN(n))),
          h('td', { class: 'l wrap' }, n.trabajo || (ABIERTA(n) && n.ultimo_motivo ? 'Pospuesto: ' + n.ultimo_motivo : '—')),
          h('td', { class: 'l' }, n.hecha_por_nombre || n.responsable_nombre || '—'), h('td', { class: 'l' }, n.hecha_fecha ? F.fecha(n.hecha_fecha) : '—')))))));
  }) : h('p', { class: 'mut' }, 'No hay pedidos de SENASA con estos filtros.'));
}
$('#sCopiar').onclick = async () => {
  const l = senasaFiltradas();
  const txt = ['Acta\tVisita\tN°\tQué pidió SENASA\tCategoría\tEquipo\tPlazo\tEstado\tQué se hizo\tQuién\tCuándo',
    ...l.map((n) => [n.senasa_acta || '', n.senasa_visita ? F.fecha(n.senasa_visita) : '', n.id, n.titulo.replace(/\s+/g, ' '), CAT[n.area], n.equipo_id ? dondeNov(n) : '',
      n.senasa_plazo ? F.fecha(n.senasa_plazo) : '', ESTSEN(n), (n.trabajo || '').replace(/\s+/g, ' '), n.hecha_por_nombre || '', n.hecha_fecha ? F.fecha(n.hecha_fecha) : ''].join('\t'))].join('\n');
  try { await navigator.clipboard.writeText(txt); toast('Copiado. Pegalo en Excel.'); } catch (e) { toast('No se pudo copiar: ' + errTxt(e), true); }
};
$('#sImprimir').onclick = () => {
  const l = senasaFiltradas(), grupos = new Map();
  for (const n of l) { const k = claveActa(n); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(n); }
  poner($('#imp'), h('div', { class: 'emp' }, h('div', {}, h('h1', {}, 'Pedidos de SENASA · estado de resolución'), h('div', {}, l.length + ' pedido(s), ' + l.filter((n) => !ABIERTA(n)).length + ' cerrado(s)')),
      h('div', {}, 'Frigorífico Jerona SRL', h('br'), 'Impreso ' + F.fechaHora(new Date().toISOString()))),
    [...grupos].map(([k, ns]) => [h('h2', {}, k),
      h('table', {}, h('thead', {}, h('tr', {}, ...['N°', 'Qué pidió SENASA', 'Equipo / sector', 'Plazo', 'Estado', 'Qué se hizo', 'Fecha'].map((c) => h('th', {}, c)))),
        h('tbody', {}, ...ns.map((n) => h('tr', {}, h('td', {}, '#' + n.id), h('td', {}, n.titulo), h('td', {}, dondeNov(n) || CAT[n.area]), h('td', {}, n.senasa_plazo ? F.fecha(n.senasa_plazo) : '—'),
          h('td', {}, ESTSEN(n)), h('td', {}, n.trabajo || ''), h('td', {}, n.hecha_fecha ? F.fecha(n.hecha_fecha) : '')))))]));
  window.print();
};

// ---------- rutinas ----------
for (const id of ['#rAlerta', '#rCat']) $(id).onchange = () => dibRutinas();
$('#rBuscar').oninput = () => dibRutinas();
$('#rNueva').onclick = () => editarRutina(null);
function dibRutinas() {
  const al = $('#rAlerta').value, cat = $('#rCat').value, q = $('#rBuscar').value.trim().toLowerCase();
  const l = RUT.filter((r) => (al === 'baja' ? !r.activa : r.activa && (!al || ['vencida', 'hoy', 'por_vencer'].includes(r.alerta)))
    && (!cat || r.area === cat) && (!q || (r.tarea + ' ' + (r.equipo_nombre || '') + ' ' + (r.sector_nombre || '')).toLowerCase().includes(q)));
  const tb = $('#rBody'); tb.replaceChildren();
  if (!l.length) tb.append(h('tr', {}, h('td', { colspan: 8, class: 'vacio' }, al === 'avisar' ? 'No hay tareas vencidas ni por vencer.' : 'No hay tareas rutinarias cargadas.' + (puede('config') ? ' Agregalas con "+ Nueva tarea rutinaria".' : ''))));
  for (const r of l) {
    const acc = [h('button', { type: 'button', onclick: () => verRutina(r) }, 'Historial')];
    if (RESUELVE && r.activa) acc.unshift(h('button', { type: 'button', class: 'pri', onclick: () => rutinaHecha(r) }, 'Hecha'), GESTIONA ? h('button', { type: 'button', onclick: () => posponerRut(r) }, 'No se hizo') : null);
    if (puede('config')) acc.push(h('button', { type: 'button', onclick: () => editarRutina(r) }, 'Editar'));
    tb.append(h('tr', {}, h('td', { class: 'l' }, r.alerta ? chip('a-' + r.alerta, ALERTA[r.alerta] + (r.dias_atraso ? ' · ' + r.dias_atraso + ' d' : '')) : chip('e-cancelada', 'De baja')),
      h('td', { class: 'l' }, h('span', { class: 'c-' + r.area }, CAT[r.area])), h('td', { class: 'l' }, r.equipo_id ? r.equipo_codigo + ' · ' + r.equipo_nombre : r.sector_nombre || '—'),
      h('td', { class: 'l wrap' }, r.tarea), h('td', { class: 'l' }, frec(r)), h('td', { class: 'l' }, r.ultima ? F.fecha(r.ultima) : '—'),
      h('td', { class: 'l' }, F.fecha(r.proxima)), h('td', {}, h('div', { class: 'acciones', style: 'justify-content:flex-end' }, ...acc))));
  }
}
function rutinaHecha(r) {
  pedirDatos('Tarea hecha', [
    { id: 'quien', label: '¿Quién la hizo? Marcá a todos los que trabajaron', tipo: 'multi', opciones: personalDe(r.area).filter(([v]) => v !== ''), valor: r.responsable_id ? [r.responsable_id] : [], req: true },
    { id: 'fecha', label: '¿Cuándo?', tipo: 'date', valor: HOY(), max: HOY(), req: true },
    { id: 'obs', label: '¿Qué se hizo? (opcional)', tipo: 'textarea' }],
  async (v) => { const prox = await rpc('mt_rutina_hecha', { p_id: r.id, p_fecha: v.fecha, p_hecha_por_ids: v.quien, p_obs: v.obs || null }); await hecho('Hecha. Vuelve a avisar el ' + F.fecha(prox) + '.'); },
  { nota: r.tarea + ' · ' + frec(r), ok: 'Marcar hecha' });
}
function posponerRut(r) {
  pedirDatos('No se hizo', [
    { id: 'motivo', label: 'Motivo', tipo: 'textarea', req: true },
    { id: 'fecha', label: '¿Cuándo se retoma?', tipo: 'date', min: manana(), req: true }],
  async (v) => { await rpc('mt_rutina_posponer', { p_id: r.id, p_fecha: v.fecha, p_motivo: v.motivo }); await hecho('Pospuesta. Sigue pendiente hasta que se marque hecha.'); },
  { nota: r.tarea + ' · tocaba el ' + F.fecha(r.proxima), ok: 'Posponer' });
}
async function verRutina(r) {
  $('#dTit').textContent = r.tarea; const cu = $('#dCuerpo'); poner(cu, h('p', { class: 'mut' }, 'Cargando…')); if (!dlg.open) dlg.showModal();
  const { data: hist } = await sb.from('mant_historial').select('*').eq('rutina_id', r.id).order('creado_en', { ascending: false });
  const dato = (et, v) => h('div', {}, h('span', {}, et), v || '—');
  poner(cu, h('div', { class: 'datos' }, dato('Categoría', CAT[r.area]), dato('Equipo / sector', r.equipo_nombre || r.sector_nombre), dato('Frecuencia', frec(r)),
    dato('Avisa', r.aviso_dias + ' día(s) antes'), dato('Última vez', r.ultima ? F.fecha(r.ultima) : 'Nunca'), dato('Próxima', F.fecha(r.proxima))),
    r.instrucciones ? h('p', { style: 'margin:0;white-space:pre-wrap' }, r.instrucciones) : null,
    RESUELVE && r.activa ? h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'pri', onclick: () => rutinaHecha(r) }, 'Hecha'), GESTIONA ? h('button', { type: 'button', onclick: () => posponerRut(r) }, 'No se hizo') : null) : null,
    h('h3', {}, 'Historial'), lista(hist));
}
function editarRutina(r, equipoFijo) {
  const nueva = !r; r = r || { area: (equipoFijo && equipoFijo.area) || CATS[0], equipo_id: equipoFijo ? equipoFijo.id : null, cada_n: 1, unidad: 'meses', aviso_dias: 3, proxima: HOY(), activa: true };
  const eqs = EQ.filter((e) => (e.activo || e.id === r.equipo_id) && CATS.includes(e.area));
  pedirDatos(nueva ? 'Nueva tarea rutinaria' : 'Editar tarea rutinaria', [
    { id: 'tarea', label: 'Tarea', req: true, valor: r.tarea || '', ancho: true },
    { id: 'area', label: 'Categoría', tipo: 'select', opciones: CATS.map((c) => [c, CAT[c]]), valor: r.area },
    { id: 'equipo_id', label: 'Equipo (opcional)', tipo: 'select', opciones: [['', '—'], ...eqs.map((e) => [e.id, CAT[e.area] + ' · ' + e.codigo + ' · ' + e.nombre])], valor: r.equipo_id || '' },
    { id: 'sector_id', label: 'Sector (opcional)', tipo: 'select', opciones: [['', '—'], ...SEC.map((x) => [x.id, x.nombre])], valor: r.sector_id || '' },
    { id: 'cada_n', label: 'Cada', tipo: 'number', min: 1, req: true, valor: r.cada_n },
    { id: 'unidad', label: 'Unidad', tipo: 'select', opciones: [['dias', 'días'], ['semanas', 'semanas'], ['meses', 'meses']], valor: r.unidad },
    { id: 'aviso_dias', label: 'Avisar cuántos días antes', tipo: 'number', min: 0, req: true, valor: r.aviso_dias },
    { id: 'proxima', label: nueva ? 'Primera vez que hay que hacerla' : 'Próxima fecha', tipo: 'date', req: true, valor: r.proxima },
    { id: 'responsable_id', label: 'Responsable habitual', tipo: 'select', opciones: [['', '—'], ...PER.filter((p) => p.activo).map((p) => [p.id, p.nombre])], valor: r.responsable_id || '' },
    { id: 'instrucciones', label: 'Instrucciones (qué revisar, qué usar)', tipo: 'textarea', valor: r.instrucciones || '' },
    { id: 'activa', label: 'Activa (sacale el tilde para darla de baja)', tipo: 'check', valor: r.activa }],
  async (v) => {
    const eq = eqDe(Number(v.equipo_id));
    const fila = { tarea: v.tarea, equipo_id: eq ? eq.id : null, area: eq ? eq.area : v.area, sector_id: v.sector_id || null, cada_n: Number(v.cada_n), unidad: v.unidad,
      aviso_dias: Number(v.aviso_dias), proxima: v.proxima, responsable_id: v.responsable_id || null, instrucciones: v.instrucciones || null, activa: v.activa };
    const { error } = nueva ? await sb.from('mant_rutinas').insert(fila) : await sb.from('mant_rutinas').update(fila).eq('id', r.id);
    if (error) throw error;
    if (dlg.open) dlg.close();
    await hecho(nueva ? 'Tarea rutinaria creada. Avisa ' + fila.aviso_dias + ' día(s) antes.' : 'Tarea guardada.');
  });
}

// ---------- trabajos realizados ----------
$('#wDesde').value = HOY().slice(0, 8) + '01'; $('#wHasta').value = HOY();
for (const id of ['#wDesde', '#wHasta', '#wPor', '#wPersona', '#wEquipo']) $(id).onchange = () => dibTrabajos();
let TRAB = [], TRAB_RANGO = '';
// Quiénes hicieron un trabajo (lista nueva, o la persona sola de antes)
const idsDe = (x) => (x.hecha_por_ids && x.hecha_por_ids.length ? x.hecha_por_ids : x.hecha_por_id ? [x.hecha_por_id] : []).map(Number);
async function traerTrabajos(desde, hasta) {
  const rIds = RUT.map((r) => r.id);
  const hechas = rIds.length ? await U.traerTodo(() => sb.from('mant_rutinas_hechas').select('*').gte('fecha', desde).lte('fecha', hasta).order('fecha')) : [];
  const nov = NOV.filter((n) => n.estado === 'hecha' && n.hecha_fecha >= desde && n.hecha_fecha <= hasta).map((n) => ({
    fecha: n.hecha_fecha, ids: idsDe(n), quien: n.hecha_por_nombre || '—', cat: n.area, equipo_id: n.equipo_id,
    donde: dondeNov(n) || '—', origen: 'Novedad #' + n.id, que: n.titulo + (n.trabajo ? ' → ' + n.trabajo : ''), costo: Number(n.costo) || 0, nov: 1, rut: 0, id: n.id }));
  const rut = hechas.map((x) => { const r = RUT.find((y) => y.id === x.rutina_id) || {}; const ids = idsDe(x);
    return { fecha: x.fecha, ids, quien: ids.map((i) => (perDe(i) || {}).nombre || '—').join(' + ') || '—', cat: r.area, equipo_id: r.equipo_id, donde: r.equipo_id ? r.equipo_codigo + ' · ' + r.equipo_nombre : r.sector_nombre || '—',
      origen: 'Rutina', que: (r.tarea || 'Tarea') + (x.observaciones ? ' → ' + x.observaciones : ''), costo: 0, nov: 0, rut: 1 }; });
  return [...nov, ...rut].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
}
async function dibTrabajos() {
  const desde = $('#wDesde').value, hasta = $('#wHasta').value; if (!desde || !hasta) return;
  const selP = $('#wPersona').value, selE = $('#wEquipo').value;
  poner($('#wPersona'), h('option', { value: '' }, 'Todas'), PER.map((p) => h('option', { value: p.id, selected: String(p.id) === selP }, p.nombre + (p.activo ? '' : ' (de baja)'))));
  poner($('#wEquipo'), h('option', { value: '' }, 'Todos'), EQ.map((e) => h('option', { value: e.id, selected: String(e.id) === selE }, e.codigo + ' · ' + e.nombre)));
  const rango = desde + hasta + NOV.length;
  if (rango !== TRAB_RANGO) { try { TRAB = await traerTrabajos(desde, hasta); TRAB_RANGO = rango; } catch (e) { toast(errTxt(e), true); return; } }
  const filas = TRAB.filter((t) => (!selP || t.ids.includes(Number(selP))) && (!selE || String(t.equipo_id) === selE));
  const por = $('#wPor').value;
  $('#wGrupoT').textContent = { persona: 'Persona', equipo: 'Máquina / equipo', cat: 'Categoría' }[por];
  // Un trabajo hecho entre varios cuenta para cada uno de ellos
  const clave = (t) => (por === 'persona' ? (t.ids.length ? t.ids.map((i) => (perDe(i) || {}).nombre || '—') : ['—']) : [por === 'cat' ? CAT[t.cat] || '—' : t.equipo_id ? t.donde : 'Sin equipo (' + (CAT[t.cat] || '—') + ')']);
  const g = new Map();
  for (const t of filas) for (const k of clave(t)) { if (!g.has(k)) g.set(k, { k, nov: 0, rut: 0, costo: 0 }); const x = g.get(k); x.nov += t.nov; x.rut += t.rut; x.costo += t.costo; }
  const grupos = [...g.values()].sort((a, b) => b.nov + b.rut - (a.nov + a.rut));
  const tr = $('#wRes'); tr.replaceChildren();
  if (!grupos.length) tr.append(h('tr', {}, h('td', { colspan: 5, class: 'vacio' }, 'No hay trabajos registrados en estas fechas.')));
  for (const x of grupos) tr.append(h('tr', { onclick: () => { WSEL = WSEL === x.k ? null : x.k; detalle(); } }, h('td', { class: 'l' }, x.k), h('td', {}, x.nov), h('td', {}, x.rut), h('td', {}, x.nov + x.rut), h('td', {}, x.costo ? F.pesos(x.costo) : '—')));
  if (grupos.length > 1) tr.append(h('tr', {}, h('td', { class: 'l' }, h('b', {}, 'Total')), h('td', {}, filas.reduce((a, t) => a + t.nov, 0)), h('td', {}, filas.reduce((a, t) => a + t.rut, 0)), h('td', {}, filas.length), h('td', {}, (() => { const c = filas.reduce((a, t) => a + t.costo, 0); return c ? F.pesos(c) : '—'; })())));
  WSEL = null; WFILAS = filas; WCLAVE = clave; detalle();
}
let WSEL = null, WFILAS = [], WCLAVE = () => [];
function detalle() {
  const d = WFILAS.filter((t) => !WSEL || WCLAVE(t).includes(WSEL));
  $('#wDetN').textContent = (WSEL ? '· ' + WSEL + ' ' : '') + '(' + d.length + ')';
  const tb = $('#wDet'); tb.replaceChildren();
  if (!d.length) tb.append(h('tr', {}, h('td', { colspan: 7, class: 'vacio' }, 'Nada en estas fechas.')));
  for (const t of d) tb.append(h('tr', {}, h('td', { class: 'l' }, F.fecha(t.fecha)), h('td', { class: 'l' }, t.quien), h('td', { class: 'l' }, CAT[t.cat] || '—'),
    h('td', { class: 'l' }, t.donde), h('td', { class: 'l' }, t.origen), h('td', { class: 'l wrap' }, t.que), h('td', {}, t.costo ? F.pesos(t.costo) : '—')));
}
$('#wCopiar').onclick = async () => {
  const d = WFILAS.filter((t) => !WSEL || WCLAVE(t).includes(WSEL));
  const txt = ['Fecha\tQuién\tCategoría\tEquipo / sector\tOrigen\tQué se hizo\tCosto', ...d.map((t) => [F.fecha(t.fecha), t.quien, CAT[t.cat] || '', t.donde, t.origen, t.que.replace(/\s+/g, ' '), t.costo || ''].join('\t'))].join('\n');
  try { await navigator.clipboard.writeText(txt); toast('Copiado. Pegalo en Excel.'); } catch (e) { toast('No se pudo copiar: ' + errTxt(e), true); }
};
$('#wImprimir').onclick = () => {
  const d = WFILAS.filter((t) => !WSEL || WCLAVE(t).includes(WSEL));
  poner($('#imp'), h('div', { class: 'emp' }, h('div', {}, h('h1', {}, 'Trabajos realizados' + (WSEL ? ' · ' + WSEL : '')), h('div', {}, 'Del ' + F.fecha($('#wDesde').value) + ' al ' + F.fecha($('#wHasta').value))),
    h('div', {}, 'Frigorífico Jerona SRL')),
    h('table', {}, h('thead', {}, h('tr', {}, ...['Fecha', 'Quién', 'Categoría', 'Equipo / sector', 'Origen', 'Qué se hizo'].map((c) => h('th', {}, c)))),
      h('tbody', {}, ...d.map((t) => h('tr', {}, h('td', {}, F.fecha(t.fecha)), h('td', {}, t.quien), h('td', {}, CAT[t.cat] || ''), h('td', {}, t.donde), h('td', {}, t.origen), h('td', {}, t.que))))));
  window.print();
};

// ---------- gestión ----------
function dibGestion() {
  const ab = NOV.filter((n) => ABIERTA(n) && CATS.includes(n.area));
  const pend = ab.filter((n) => n.presu_estado === 'pendiente');
  $('#gPresN').textContent = '(' + pend.length + ')';
  poner($('#gPres'), pend.length ? pend.map((n) => h('div', { class: 'item' },
    h('div', { class: 'txt', onclick: () => verNovedad(n.id) }, h('b', {}, '#' + n.id + ' · ' + n.titulo),
      h('span', {}, [CAT[n.area], n.presu_proveedor || 'Sin proveedor', F.pesos(n.presu_monto) + ' sin IVA', n.presu_detalle].filter(Boolean).join(' · '))),
    puede('aprobar') ? h('div', { class: 'acc' }, h('button', { type: 'button', class: 'pri', onclick: () => resolverPresu(n, true) }, 'Aprobar'),
      h('button', { type: 'button', onclick: () => resolverPresu(n, false) }, 'Rechazar')) : h('span', { class: 'mut' }, 'Espera aprobación'))) : h('p', { class: 'mut' }, 'No hay presupuestos para aprobar.'));
  const lim = new Date(Date.now() - 60 * 864e5).toISOString();
  const res = NOV.filter((n) => ['aprobado', 'rechazado'].includes(n.presu_estado) && n.presu_resuelto_en >= lim).sort((a, b) => (a.presu_resuelto_en < b.presu_resuelto_en ? 1 : -1));
  const tb = $('#gPresHist'); tb.replaceChildren();
  if (!res.length) tb.append(h('tr', {}, h('td', { colspan: 6, class: 'vacio' }, 'Nada en los últimos 60 días.')));
  for (const n of res) tb.append(h('tr', { onclick: () => verNovedad(n.id) }, h('td', {}, '#' + n.id), h('td', { class: 'l wrap' }, n.titulo), h('td', { class: 'l' }, n.presu_proveedor || '—'),
    h('td', {}, F.pesos(n.presu_monto)), h('td', { class: 'l' }, chip(n.presu_estado === 'aprobado' ? 'e-hecha' : 'a-vencida', n.presu_estado)), h('td', { class: 'l' }, n.presu_resuelto_por + ' · ' + F.fecha(n.presu_resuelto_en.slice(0, 10)))));
  // Unificar
  $('#gUnifCard').hidden = !GESTIONA;
  const prev = $('#gPrin').value, orden = [...ab].sort((a, b) => a.area.localeCompare(b.area) || a.id - b.id);
  poner($('#gPrin'), h('option', { value: '' }, 'Elegí la novedad que queda'), orden.map((n) => h('option', { value: n.id, selected: String(n.id) === prev }, CAT[n.area] + ' · #' + n.id + ' · ' + n.titulo.slice(0, 80))));
  dibOtras();
  const par = ab.filter((n) => n.equipo_parado);
  $('#gParN').textContent = '(' + par.length + ')';
  poner($('#gPar'), par.length ? par.map((n) => h('div', { class: 'item alta' }, h('div', { class: 'txt', onclick: () => verNovedad(n.id) }, h('b', {}, (dondeNov(n) || CAT[n.area]) + ' · ' + n.titulo),
    h('span', {}, '#' + n.id + ' · avisó ' + (n.reporta || '—') + ' el ' + F.fecha(n.creado_en.slice(0, 10)) + ' · ' + n.dias_abierta + ' día(s)')))) : h('p', { class: 'mut' }, 'No hay equipos marcados como parados.'));
}
function dibOtras() {
  const p = NOV.find((n) => String(n.id) === $('#gPrin').value);
  const otras = NOV.filter((n) => ABIERTA(n) && CATS.includes(n.area) && (!p || n.id !== p.id)).sort((a, b) => (p ? (a.area === p.area ? 0 : 1) - (b.area === p.area ? 0 : 1) : 0) || a.id - b.id);
  poner($('#gOtras'), !p ? h('p', { class: 'mut' }, 'Primero elegí la que queda.') : otras.map((n) => h('label', {}, h('input', { type: 'checkbox', value: n.id }),
    h('span', {}, h('b', {}, '#' + n.id + ' · ' + n.titulo), h('br'), h('span', { class: 'mut' }, CAT[n.area] + ' · avisó ' + (n.reporta || '—') + ' el ' + F.fecha(n.creado_en.slice(0, 10)))))));
}
$('#gPrin').onchange = dibOtras;
$('#gUnificar').onclick = async () => {
  const prin = Number($('#gPrin').value), otras = [...document.querySelectorAll('#gOtras input:checked')].map((i) => Number(i.value));
  if (!prin || !otras.length) { toast('Elegí la que queda y al menos una repetida.', true); return; }
  try { const k = await rpc('mt_novedad_unificar', { p_principal: prin, p_otras: otras, p_motivo: $('#gMotivo').value || null }); $('#gMotivo').value = ''; await hecho(k + ' novedad(es) unificada(s) en la #' + prin + '.'); }
  catch (e) { toast(errTxt(e), true); }
};

// ---------- equipos y planillas ----------
let EAREAS = [], EAREA;
function dibEquipos() {
  poner($('#eArea'), EAREAS.map((a) => h('button', { type: 'button', 'aria-pressed': String(a === EAREA), onclick: () => { EAREA = a; dibEquipos(); } }, a === 'mecanica' ? 'Máquinas' : 'Equipos de frío')));
  $('#eNuevo').hidden = !puede('config');
  const q = $('#eBuscar').value.trim().toLowerCase(), bajas = $('#eBajas').checked;
  const ab = NOV.filter(ABIERTA), l = EQ.filter((e) => e.area === EAREA && (bajas || e.activo)
    && (!q || (e.codigo + ' ' + e.nombre + ' ' + (e.sector_nombre || '') + ' ' + (e.marca || '') + ' ' + (e.modelo || '')).toLowerCase().includes(q)));
  const tb = $('#eBody'); tb.replaceChildren();
  if (!l.length) tb.append(h('tr', {}, h('td', { colspan: 7, class: 'vacio' }, 'No hay equipos.')));
  for (const e of l) {
    const pend = ab.filter((n) => n.equipo_id === e.id), parado = pend.some((n) => n.equipo_parado);
    tb.append(h('tr', { onclick: () => planilla(e) }, h('td', { class: 'l' }, e.codigo), h('td', { class: 'l' }, e.nombre), h('td', { class: 'l' }, e.sector_nombre || '—'),
      h('td', { class: 'l' }, [e.marca, e.modelo].filter(Boolean).join(' ') || '—'), h('td', { class: 'l' }, e.criticidad),
      h('td', { class: 'l' }, !e.activo ? chip('e-cancelada', 'De baja') : parado ? chip('a-vencida', 'Parado') : pend.length ? chip('a-hoy', 'Con pendientes') : chip('e-hecha', 'Operativo')),
      h('td', { class: pend.length ? 'warn' : '' }, pend.length || '—')));
  }
}
$('#eBuscar').oninput = () => dibEquipos();
$('#eBajas').onchange = () => dibEquipos();
$('#eNuevo').onclick = () => editarEquipo(null);
async function planilla(e) {
  $('#dTit').textContent = e.codigo + ' · ' + e.nombre; const cu = $('#dCuerpo'); poner(cu, h('p', { class: 'mut' }, 'Cargando…')); if (!dlg.open) dlg.showModal();
  const trab = (await traerTrabajos('2000-01-01', HOY())).filter((t) => t.equipo_id === e.id);
  const pend = NOV.filter((n) => n.equipo_id === e.id && ABIERTA(n)), ruts = RUT.filter((r) => r.equipo_id === e.id && r.activa);
  const costo = trab.reduce((a, t) => a + t.costo, 0);
  const dato = (et, v) => h('div', {}, h('span', {}, et), v || '—');
  const tabla = (cab, filas) => h('div', { class: 'scroll', style: 'max-height:none' }, h('table', {}, h('thead', {}, h('tr', {}, ...cab.map((c) => h('th', { class: 'l' }, c)))),
    h('tbody', {}, ...(filas.length ? filas : [h('tr', {}, h('td', { colspan: cab.length, class: 'vacio' }, 'Nada por ahora.'))]))));
  poner(cu,
    h('div', { class: 'datos' }, dato('Tipo', CAT[e.area]), dato('Sector', e.sector_nombre), dato('Marca / modelo', [e.marca, e.modelo].filter(Boolean).join(' ')),
      dato('N° de serie', e.nro_serie), dato('Potencia', e.potencia), dato('Criticidad', e.criticidad), dato('Costo registrado', costo ? F.pesos(costo) : '—')),
    e.notas ? h('p', { style: 'margin:0;white-space:pre-wrap' }, e.notas) : null,
    h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'pri', onclick: () => imprimirPlanilla(e, pend, ruts, trab) }, 'Imprimir planilla'),
      puede('config') ? h('button', { type: 'button', onclick: () => editarRutina(null, e) }, '+ Tarea rutinaria') : null,
      puede('config') ? h('button', { type: 'button', onclick: () => editarEquipo(e) }, 'Editar equipo') : null),
    h('h3', {}, 'Novedades pendientes (' + pend.length + ')'),
    tabla(['N°', 'Qué pasa', 'Avisó', 'Fecha'], pend.map((n) => h('tr', { style: 'cursor:pointer', onclick: () => verNovedad(n.id) }, h('td', { class: 'l' }, '#' + n.id),
      h('td', { class: 'l wrap' }, n.titulo), h('td', { class: 'l' }, n.reporta || '—'), h('td', { class: 'l' }, F.fecha(n.creado_en.slice(0, 10)))))),
    h('h3', {}, 'Tareas rutinarias (' + ruts.length + ')'),
    tabla(['Tarea', 'Frecuencia', 'Última', 'Próxima'], ruts.map((r) => h('tr', { style: 'cursor:pointer', onclick: () => verRutina(r) }, h('td', { class: 'l wrap' }, r.tarea), h('td', { class: 'l' }, frec(r)),
      h('td', { class: 'l' }, r.ultima ? F.fecha(r.ultima) : '—'), h('td', { class: 'l' }, F.fecha(r.proxima))))),
    h('h3', {}, 'Trabajos hechos (' + trab.length + ')'),
    tabla(['Fecha', 'Origen', 'Qué se hizo', 'Quién', 'Costo'], trab.map((t) => h('tr', {}, h('td', { class: 'l' }, F.fecha(t.fecha)), h('td', { class: 'l' }, t.origen),
      h('td', { class: 'l wrap' }, t.que), h('td', { class: 'l' }, t.quien), h('td', { class: 'l' }, t.costo ? F.pesos(t.costo) : '—')))));
}
function imprimirPlanilla(e, pend, ruts, trab) {
  const td = (v, cls) => h('td', { class: cls }, v ?? '');
  const tbl = (cab, filas, vacias) => h('table', {}, h('thead', {}, h('tr', {}, ...cab.map((c) => h('th', {}, c)))),
    h('tbody', {}, ...filas, ...Array.from({ length: vacias }, () => h('tr', {}, ...cab.map(() => td('', 'vac'))))));
  poner($('#imp'),
    h('div', { class: 'emp' }, h('div', {}, h('h1', {}, 'Planilla de mantenimiento · ' + e.codigo + ' · ' + e.nombre),
      h('div', {}, CAT[e.area] + ' · ' + (e.sector_nombre || '') + ' · ' + [e.marca, e.modelo].filter(Boolean).join(' ') + (e.nro_serie ? ' · Serie ' + e.nro_serie : '') + ' · Criticidad ' + e.criticidad)),
      h('div', {}, 'Frigorífico Jerona SRL', h('br'), 'Impreso ' + F.fechaHora(new Date().toISOString()))),
    h('h2', {}, 'Tareas rutinarias'), tbl(['Tarea', 'Frecuencia', 'Última', 'Próxima'], ruts.map((r) => h('tr', {}, td(r.tarea), td(frec(r)), td(r.ultima ? F.fecha(r.ultima) : '—'), td(F.fecha(r.proxima)))), 0),
    h('h2', {}, 'Pendientes'), tbl(['N°', 'Qué pasa', 'Avisó'], pend.map((n) => h('tr', {}, td('#' + n.id), td(n.titulo), td(n.reporta))), 0),
    h('h2', {}, 'Trabajos realizados'), tbl(['Fecha', 'Qué se hizo', 'Quién', 'Firma'], trab.slice(0, 25).map((t) => h('tr', {}, td(F.fecha(t.fecha)), td(t.origen + ': ' + t.que), td(t.quien), td(''))), 10));
  window.print();
}
function editarEquipo(e) {
  const nuevo = !e; e = e || { area: EAREA, criticidad: 'B', activo: true };
  pedirDatos(nuevo ? 'Nuevo equipo' : 'Editar ' + e.codigo, [
    { id: 'codigo', label: 'Código', req: true, valor: e.codigo || (e.area === 'frio' ? 'FR-' : 'MC-') },
    { id: 'nombre', label: 'Nombre', req: true, valor: e.nombre || '' },
    { id: 'area', label: 'Tipo', tipo: 'select', opciones: EAREAS.map((a) => [a, a === 'frio' ? 'Frío' : 'Máquina']), valor: e.area },
    { id: 'sector_id', label: 'Sector', tipo: 'select', opciones: [['', '—'], ...SEC.map((x) => [x.id, x.nombre])], valor: e.sector_id || '' },
    { id: 'tipo', label: 'Qué es', valor: e.tipo || '' }, { id: 'marca', label: 'Marca', valor: e.marca || '' }, { id: 'modelo', label: 'Modelo', valor: e.modelo || '' },
    { id: 'nro_serie', label: 'N° de serie', valor: e.nro_serie || '' }, { id: 'potencia', label: 'Potencia', valor: e.potencia || '' },
    { id: 'criticidad', label: 'Criticidad', tipo: 'select', opciones: [['A', 'A · si se para, se para la producción'], ['B', 'B · importante'], ['C', 'C · menor']], valor: e.criticidad },
    { id: 'notas', label: 'Notas', tipo: 'textarea', valor: e.notas || '' },
    { id: 'activo', label: 'Activo (sacale el tilde para darlo de baja)', tipo: 'check', valor: e.activo }],
  async (v) => {
    const fila = { ...v, sector_id: v.sector_id || null, codigo: v.codigo.toUpperCase() };
    for (const k of ['tipo', 'marca', 'modelo', 'nro_serie', 'potencia', 'notas']) fila[k] = fila[k] || null;
    const { error } = nuevo ? await sb.from('equipos').insert(fila) : await sb.from('equipos').update(fila).eq('id', e.id);
    if (error) throw new Error(error.code === '23505' ? 'Ya hay un equipo con ese código.' : errTxt(error));
    if (dlg.open) dlg.close();
    await hecho(nuevo ? 'Equipo agregado.' : 'Equipo guardado.');
  });
}

// ---------- configurar ----------
function dibConfig() {
  const pt = $('#pBody'); pt.replaceChildren();
  for (const p of PER) pt.append(h('tr', { onclick: () => editarPersona(p) }, h('td', { class: 'l' }, p.nombre), h('td', { class: 'l' }, TRABAJA[p.area]),
    h('td', { class: 'l' }, p.externo ? 'Externo' : 'Propio'), h('td', { class: 'l' }, p.activo ? 'Activo' : 'De baja')));
  const st = $('#sBody'); st.replaceChildren();
  for (const x of SEC) st.append(h('tr', { onclick: () => editarSector(x) }, h('td', { class: 'l' }, x.nombre), h('td', { class: 'l' }, TSEC[x.tipo]),
    h('td', {}, x.temp_min ?? '—'), h('td', {}, x.temp_max ?? '—'), h('td', {}, num(x.capacidad_kg)), h('td', { class: 'l' }, x.activo ? 'Activo' : 'De baja')));
}
function editarPersona(p) {
  const nuevo = !p; p = p || { area: 'mecanica', externo: false, activo: true };
  pedirDatos(nuevo ? 'Agregar colaborador' : 'Editar ' + p.nombre, [
    { id: 'nombre', label: 'Nombre', req: true, valor: p.nombre || '', ancho: true },
    { id: 'area', label: 'Trabaja en', tipo: 'select', opciones: Object.entries(TRABAJA), valor: p.area },
    { id: 'externo', label: 'Es externo (técnico o empresa)', tipo: 'check', valor: p.externo },
    { id: 'activo', label: 'Activo', tipo: 'check', valor: p.activo }],
  async (v) => { const { error } = nuevo ? await sb.from('mant_personal').insert(v) : await sb.from('mant_personal').update(v).eq('id', p.id); if (error) throw error; await hecho(nuevo ? 'Colaborador agregado.' : 'Guardado.'); });
}
function editarSector(x) {
  const nuevo = !x; x = x || { tipo: 'otro', activo: true };
  pedirDatos(nuevo ? 'Agregar sector' : 'Editar sector', [
    { id: 'nombre', label: 'Nombre', req: true, valor: x.nombre || '', ancho: true },
    { id: 'tipo', label: 'Tipo', tipo: 'select', opciones: Object.entries(TSEC), valor: x.tipo },
    { id: 'temp_min', label: 'Temperatura mínima °C', tipo: 'number', step: 0.5, valor: x.temp_min ?? '' },
    { id: 'temp_max', label: 'Temperatura máxima °C', tipo: 'number', step: 0.5, valor: x.temp_max ?? '' },
    { id: 'capacidad_kg', label: 'Capacidad (kg)', tipo: 'number', min: 0, valor: x.capacidad_kg ?? '' },
    { id: 'notas', label: 'Notas', tipo: 'textarea', valor: x.notas || '' },
    { id: 'activo', label: 'Activo', tipo: 'check', valor: x.activo }],
  async (v) => {
    const fila = { ...v, temp_min: v.temp_min === '' ? null : Number(v.temp_min), temp_max: v.temp_max === '' ? null : Number(v.temp_max), capacidad_kg: v.capacidad_kg === '' ? null : Number(v.capacidad_kg), notas: v.notas || null };
    const { error } = nuevo ? await sb.from('sectores').insert(fila) : await sb.from('sectores').update(fila).eq('id', x.id);
    if (error) throw new Error(error.code === '23505' ? 'Ya hay un sector con ese nombre.' : errTxt(error));
    await hecho('Sector guardado.');
  });
}
$('#pNuevo').onclick = () => editarPersona(null);
$('#sNuevo').onclick = () => editarSector(null);

// ---------- arranque ----------
// ---------- arranque ----------
async function arranque() {
s = await exigirPanel('mantenimiento');
if (!s) return;
YO = s.user.id; MI_NOMBRE = s.perfil.nombre || '';
COMPARTIDA = ['mantenimiento', 'tablet', 'frio'].includes(s.perfil.rol);
try { PERM = new Set(await rpc('mt_permisos') || []); } catch (e) { PERM = new Set(); $('#sub').textContent = 'Falta correr el SQL de Mantenimiento (' + errTxt(e) + ')'; }
if (!PERM.size) { $('#sinAcceso').hidden = false; return; }
CATS = Object.keys(CAT).filter(puede);
RESUELVE = puede('resolver') || puede('gestionar'); GESTIONA = puede('gestionar');
for (const sel of ['#nCat', '#rCat']) poner($(sel), h('option', { value: '' }, 'Todas'), CATS.map((c) => h('option', { value: c }, CAT[c])));
if (CATS.length < 2) { $('#nCatWrap').hidden = true; $('#rCatWrap').hidden = true; }
visibles = TABS.filter((t) => puede(t) && (t === 'cargar' || t === 'senasa' || CATS.length));
for (const b of document.querySelectorAll('#tabs button')) { b.hidden = !visibles.includes(b.dataset.t); b.onclick = () => abrirTab(b.dataset.t); }
if (visibles.length === 1) $('#tabs').hidden = true;
$('#cQuien').value = COMPARTIDA ? '' : MI_NOMBRE;
$('#cSenWrap').hidden = !puede('senasa_marcar');
$('#rNueva').hidden = !puede('config');
EAREAS = ['mecanica', 'frio'].filter(puede); EAREA = EAREAS[0];
await recargar();
let inicial = null; try { inicial = sessionStorage.getItem('mt_tab'); } catch (e) { /* nada */ }
abrirTab(visibles.includes(inicial) ? inicial : visibles[0]);
// Se actualiza solo cada 2 minutos (si no hay un formulario abierto ni se está cargando una novedad)
setInterval(() => { if (CATS.length && !document.hidden && !dlg.open && !dlg2.open && TAB !== 'cargar') recargar(); }, 120000);
}
arranque();
