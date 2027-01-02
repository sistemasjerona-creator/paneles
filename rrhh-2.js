// RRHH · parte 2: subir fichadas de Naaloo y pago semanal.
// La llama rrhh-1.js cuando ya hay sesión; K trae las funciones y los datos compartidos.
window.rrhhSemana = function (K) {
const { $, h, rc, rpc, tabla, hacer, pedir, toast, copiar, pesos, fc, fcc, dSem, hm, hhmm, norm, nom, kpi, vacio, chip, bot, sumar, hoyAR, EMP, CARGAR, irA, P } = K;
const num = (n) => (+n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const campo = (t, i) => h('label', { class: 'campo' }, t, i);
const hoy = hoyAR();

// =====================================================================
// SUBIR FICHADAS
// =====================================================================
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pad = (n) => String(n).padStart(2, '0'), hh = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
// "21-DIC LUNES" → fecha. El archivo no trae el año: se usa el más cercano que no quede en el futuro
function fechaEnc(t) {
  const m = norm(t).match(/^(\d{1,2})-([a-z]{3})/); if (!m) return null; const mes = MES3.indexOf(m[2] === 'set' ? 'sep' : m[2]) + 1; if (!mes) return null;
  const a = +hoy.slice(0, 4), f = (y) => y + '-' + pad(mes) + '-' + pad(m[1]); return f(a) <= sumar(hoy, 1) ? f(a) : f(a - 1);
}
const minutos = (v) => { if (v instanceof Date) return v.getHours() * 60 + v.getMinutes(); if (typeof v === 'number') return Math.round((v % 1) * 1440) % 1440; const m = String(v || '').trim().match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
function buscarEmp(leg, nombre) {
  const e = leg != null && EMP.find((x) => String(x.legajo) === String(leg).trim()); if (e) return e;
  const c = norm(nombre); return EMP.find((x) => norm(nom(x)) === c) || null;
}
function leerFichadas(libro) {
  const F = XLSX.utils.sheet_to_json(libro.Sheets[libro.SheetNames[0]], { header: 1, raw: true, defval: null });
  const ih = F.findIndex((f) => f.some((c) => norm(c) === 'apellido y nombre')); if (ih < 0) throw new Error('No parece el Excel de fichadas de Naaloo: no encontré la columna "Apellido y nombre".');
  const enc = F[ih], arriba = ih ? F[ih - 1] : [], iNom = enc.findIndex((c) => norm(c) === 'apellido y nombre'), iLeg = enc.findIndex((c) => norm(c) === 'legajo');
  const cols = {}; let d = null;
  for (let i = iNom + 1; i < Math.max(enc.length, arriba.length); i++) {
    if (arriba[i] != null && String(arriba[i]).trim()) d = fechaEnc(arriba[i]);
    if (!d) continue; const t = norm(enc[i]); if (['entrada', 'salida', 'ausencia'].includes(t)) (cols[d] = cols[d] || {})[t] = i; else cols[d] = cols[d] || {};
  }
  const fechas = Object.keys(cols).sort(); if (!fechas.length) throw new Error('No encontré las fechas arriba de las columnas. Subí el Excel tal como lo bajás de Naaloo, sin borrarle renglones.');
  const personas = [], sinEmp = [];
  for (const f of F.slice(ih + 1)) {
    const n = f[iNom]; if (!n || !String(n).trim()) continue; const e = buscarEmp(iLeg >= 0 ? f[iLeg] : null, n);
    const dias = fechas.map((x) => ({ fecha: x, e: minutos(cols[x].entrada != null ? f[cols[x].entrada] : null), s: minutos(cols[x].salida != null ? f[cols[x].salida] : null), cod: cols[x].ausencia != null ? String(f[cols[x].ausencia] || '').trim() : '' }));
    const hay = dias.some((x) => x.e != null || x.s != null || x.cod); if (!e) { if (hay) sinEmp.push(String(n)); continue; }
    personas.push({ emp: e, dias, corrida: dias.some((x) => x.e != null && x.s != null && x.s <= x.e), acomodar: true });
  }
  return { desde: fechas[0], hasta: fechas[fechas.length - 1], personas, sinEmp };
}
// Pasa los renglones a entradas y salidas. Si la salida cae al día siguiente y la persona trabaja de día,
// faltó una fichada y quedó corrida: esa "salida" es la entrada del otro día y, si la "entrada" es de la tarde, es la salida.
function aFichadas(p) {
  const o = [], pon = (tipo, fecha, m) => o.push({ empleado_id: p.emp.id, tipo, jornada: fecha, momento: fecha + ' ' + hh(m) });
  for (const x of p.dias) {
    const sig = sumar(x.fecha, 1);
    if (x.e != null && x.s != null && x.s <= x.e) {
      if (p.acomodar) { pon(x.e >= 720 ? 'S' : 'E', x.fecha, x.e); pon('E', sig, x.s); }
      else { pon('E', x.fecha, x.e); o.push({ empleado_id: p.emp.id, tipo: 'S', jornada: x.fecha, momento: sig + ' ' + hh(x.s) }); }
    } else { if (x.e != null) pon('E', x.fecha, x.e); if (x.s != null) pon('S', x.fecha, x.s); }
  }
  return o;
}
let FI = null;
const dF = $('#dFich');
$('#subirF').hidden = !K.puedeSubir;
$('#subirF').onclick = () => { FI = null; $('#fiPrev').hidden = true; dF.showModal(); };
$('#fiElegir').onclick = () => $('#fiFile').click();
$('#fiFile').onchange = async () => {
  const f = $('#fiFile').files[0]; $('#fiFile').value = ''; if (!f) return;
  await hacer(async () => { await K.cargarXLSX(); FI = leerFichadas(XLSX.read(await f.arrayBuffer(), { type: 'array' })); FI.archivo = f.name; dibujarFI(); });
};
function dibujarFI() {
  const conF = FI.personas.filter((p) => p.dias.some((x) => x.e != null || x.s != null)), corr = FI.personas.filter((p) => p.corrida), n = FI.personas.reduce((a, p) => a + aFichadas(p).length, 0);
  $('#fiPrev').hidden = false; $('#fiRes').textContent = 'Del ' + fc(FI.desde) + ' al ' + fc(FI.hasta) + ' · ' + conF.length + ' personas · ' + n + ' fichadas';
  $('#fiAv').hidden = !FI.sinEmp.length; $('#fiAv').textContent = FI.sinEmp.length ? 'No están en la lista de empleados y no se cargan: ' + FI.sinEmp.join(', ') + '. Agregalos en Fichador → Empleados y volvé a subir el archivo.' : '';
  $('#fiCorrT').hidden = !corr.length;
  rc($('#fiCorr'), corr.map((p) => {
    const dias = {}; aFichadas(p).forEach((x) => { (dias[x.jornada] = dias[x.jornada] || {})[x.tipo] = x.tipo === 'E' ? [x.momento, (dias[x.jornada] || {}).E].filter(Boolean).sort()[0] : [x.momento, (dias[x.jornada] || {}).S].filter(Boolean).sort().pop(); });
    return h('div', { style: 'margin-top:10px' }, h('label', { class: 'tilde' }, h('input', { type: 'checkbox', checked: p.acomodar, onchange: (e) => { p.acomodar = e.target.checked; dibujarFI(); } }), h('b', {}, nom(p.emp)), ' · acomodar'),
      h('div', { class: 'nota' }, Object.entries(dias).sort().map(([f, x]) => dSem(f) + ' ' + fcc(f) + ': ' + (x.E ? x.E.slice(11) : 'falta la entrada') + ' a ' + (x.S ? x.S.slice(11) + (x.S.slice(0, 10) !== f ? ' (del otro día)' : '') : 'falta la salida')).join(' · ')));
  }));
}
$('#fiGuardar').onclick = async () => {
  if (!FI) return; let r;
  const ok = await hacer(async () => {
    r = await rpc('fichadas_subir', { p: { desde: FI.desde, hasta: FI.hasta, empleados: FI.personas.map((p) => p.emp.id), items: FI.personas.flatMap(aFichadas).filter((x) => x.momento <= K.ahora()),
      codigos: FI.personas.flatMap((p) => p.dias.filter((x) => x.cod).map((x) => ({ empleado_id: p.emp.id, fecha: x.fecha, codigo: x.cod }))) } });
  });
  if (!ok) return; dF.close(); FI = null; toast('Listo: ' + r.fichadas + ' fichadas cargadas.' + (r.novedades ? ' ' + r.novedades + ' ausencias pasadas a Novedades.' : '') + (r.codigos_desconocidos ? ' Códigos que no conozco: ' + r.codigos_desconocidos + '.' : ''), !!r.codigos_desconocidos);
  irA(K.actual());
};

// =====================================================================
// PAGO SEMANAL
// =====================================================================
const FORMA = { extras: 'Solo extras', fijo: 'Fijo + extras', solo_fijo: 'Solo fijo', dia: 'Por día + extras' }, GR = { personal: 'Personal', changa: 'Changas' };
let SEM = [], S = null, wab = null;
const viernes = (f) => sumar(f, (5 - new Date(f + 'T12:00:00').getDay() + 7) % 7);
CARGAR.semanal = async () => {
  SEM = await tabla(K.sb.from('rrhh_sem_semanas').select('*').order('fecha_pago', { ascending: false }).limit(200));
  const a = +$('#wSem').value; rc($('#wSem'), SEM.length ? SEM.map((x) => h('option', { value: x.id }, 'Pago del ' + fc(x.fecha_pago) + (x.cerrada ? '' : ' (abierta)'))) : h('option', { value: '' }, 'Sin semanas')); if (SEM.some((x) => x.id === a)) $('#wSem').value = a;
  await verSem();
};
async function verSem() { const id = +$('#wSem').value; S = id ? await rpc('rrhh_sem_ver', { p_id: id }) : null; dibujarSem(); }
const recargar = async () => { const y = $('#wCaja').scrollLeft; await verSem(); $('#wCaja').scrollLeft = y; };
$('#wSem').onchange = () => verSem().catch((e) => toast(String(e.message || e), true));
const guardar = async (id, o) => { await hacer(() => rpc('rrhh_sem_item', { p_id: id, p: o })); await recargar(); };
const dE = (x) => x.dias_mano ?? x.dias_calc, xE = (x) => x.extras_mano ?? x.extras_calc;
function leerNum(v) { const t = String(v).trim().replace(/[$\s]/g, ''); if (!t) return null; const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t); return Number.isFinite(n) ? n : NaN; }
// Casilla que guarda sola al salir. calc: lo que dio la fichada (si se borra lo escrito, vuelve a eso)
function casilla(x, k, v, o = {}) {
  const el = h('input', { class: 'num', inputmode: 'decimal', value: v == null || (v === 0 && !o.cero) ? '' : num(v), placeholder: o.ph || '', disabled: S.semana.cerrada, 'aria-label': (o.et || k) + ' de ' + x.nombre, style: (o.ancho ? 'width:' + o.ancho + 'px;' : '') + (o.mano ? 'border-color:var(--dusk);font-weight:600;' : ''),
    onchange: (e) => { const n = leerNum(e.target.value); if (Number.isNaN(n)) { toast('No entendí el número.', true); return; } guardar(x.id, { [k]: n }); } });
  return el;
}
function avisosDe(x) {
  const d = x.detalle, a = []; if (!d) return a;
  d.incompletos.forEach((i) => a.push('Falta la ' + i.falta + ' del ' + dSem(i.fecha) + ' ' + fcc(i.fecha)));
  if (d.sabados) a.push('Fichó el sábado'); if (d.feriados) a.push('Fichó en un feriado'); if (d.con_novedad) a.push('Fichó con una novedad cargada'); if (d.neto < -15) a.push('Le faltaron ' + hhmm(-d.neto) + ' h');
  return a;
}
function dibujarSem() {
  const s = S && S.semana, it = S ? S.items : [], ab = s && !s.cerrada;
  $('#wNueva').disabled = SEM.some((x) => !x.cerrada); ['#wCop', '#wImp', '#wCerrar'].forEach((q) => ($(q).disabled = !s)); ['#wAgregar', '#wAum', '#wEditar', '#wBorrar'].forEach((q) => ($(q).hidden = !ab));
  $('#wCerrar').textContent = s && s.cerrada ? 'Reabrir semana' : 'Cerrar semana';
  $('#wNota').textContent = !s ? 'Tocá "Empezar semana" para armar la primera.' : 'Fichadas del ' + dSem(s.desde) + ' ' + fcc(s.desde) + ' al ' + dSem(s.hasta) + ' ' + fcc(s.hasta) + '.' + (s.adelanto ? ' Se paga ' + s.adelanto + ' día por adelantado, que se descuenta la semana que viene.' : '') + (S.feriados.length ? ' Feriado: ' + S.feriados.map(fcc).join(', ') + '.' : '') + (s.cerrada ? ' Cerrada por ' + s.cerrada_por + ' el ' + fc(s.cerrada_en.slice(0, 10)) + '.' : '');
  const sd = s ? S.sin_datos : []; $('#wAviso').hidden = !sd.length || s.cerrada; $('#wAviso').textContent = 'No hay fichadas de: ' + sd.map((f) => dSem(f) + ' ' + fcc(f)).join(', ') + '. Tocá "Subir fichadas" (arriba a la derecha).';
  const sm = (l) => l.reduce((a, x) => a + +x.total, 0), g = (k) => it.filter((x) => x.grupo === k);
  rc($('#wKpi'), s ? [kpi('Total a pagar', pesos(sm(it))), kpi('Personal', pesos(sm(g('personal')))), kpi('Changas', pesos(sm(g('changa')))), kpi('En efectivo', pesos(sm(it.filter((x) => x.medio_pago === 'efectivo'))), 'transferencia ' + pesos(sm(it.filter((x) => x.medio_pago === 'transferencia'))))] : []);
  const filas = [];
  for (const k of ['personal', 'changa']) {
    const l = g(k); if (!l.length) continue; filas.push(h('tr', { class: 'grupoW' }, h('td', { colspan: 13 }, GR[k])));
    for (const x of l) {
      const av = avisosDe(x), abrir = () => { wab = wab === x.id ? null : x.id; dibujarSem(); }, sinDias = x.forma === 'dia' && dE(x) == null;
      filas.push(h('tr', {}, h('td', {}, h('button', { type: 'button', class: 'linkW', onclick: abrir, title: 'Ver el detalle' }, x.nombre), av.length ? h('span', { title: av.join(' · '), class: 'bad' }, ' ⚠') : null, h('div', { class: 'nota' }, FORMA[x.forma] + (x.empleado_id ? '' : ' · a mano'))),
        h('td', {}, ['fijo', 'solo_fijo'].includes(x.forma) ? casilla(x, 'fijo', x.fijo, { ancho: 110, et: 'Fijo' }) : '—'),
        h('td', {}, x.forma === 'dia' ? casilla(x, 'dias', dE(x), { ancho: 64, cero: true, mano: x.dias_mano != null && x.dias_calc != null, ph: sinDias ? 'Falta' : '', et: 'Días' }) : '—'),
        h('td', {}, x.forma === 'dia' ? casilla(x, 'valor_dia', x.valor_dia, { ancho: 96, et: 'Valor día' }) : '—'),
        h('td', {}, x.forma === 'solo_fijo' ? '—' : [casilla(x, 'extras', xE(x), { ancho: 70, mano: x.extras_mano != null && x.extras_calc != null, et: 'Extras' }), x.extras_mano != null && x.extras_calc != null && +x.extras_mano !== +x.extras_calc ? h('div', { class: 'nota' }, 'fichada: ' + num(x.extras_calc)) : null]),
        h('td', {}, x.forma === 'solo_fijo' ? '—' : casilla(x, 'medio_dia', x.medio_dia, { ancho: 70, et: 'Medio día' })), h('td', {}, x.forma === 'solo_fijo' ? '—' : casilla(x, 'sabado', x.sabado, { ancho: 70, et: 'Sábado' })),
        h('td', {}, x.forma === 'solo_fijo' ? '—' : casilla(x, 'valor_hora', x.valor_hora, { ancho: 96, et: 'Valor hora' })), h('td', {}, casilla(x, 'vale', x.vale, { ancho: 110, et: 'Vale' })),
        h('td', { class: +x.total < 0 ? 'bad' : '' }, h('b', {}, pesos(x.total))),
        h('td', { class: 'l' }, h('select', { disabled: s.cerrada, 'aria-label': 'Medio de pago de ' + x.nombre, onchange: (e) => guardar(x.id, { medio_pago: e.target.value }) }, [['', '—'], ['efectivo', 'Efectivo'], ['transferencia', 'Transf.']].map(([v, t]) => h('option', { value: v, selected: v === (x.medio_pago || '') }, t)))),
        h('td', { class: 'l' }, h('input', { value: x.nota || '', disabled: s.cerrada, maxlength: 200, style: 'width:170px', 'aria-label': 'Nota de ' + x.nombre, onchange: (e) => guardar(x.id, { nota: e.target.value }) })),
        h('td', {}, ab ? h('div', { class: 'acc' }, bot('Editar', () => persona(x)), bot('Sacar', () => sacar(x))) : null)));
      if (wab === x.id) filas.push(h('tr', { class: 'det' }, h('td', { colspan: 13 }, detalle(x, av))));
    }
    filas.push(h('tr', { class: 'tot' }, h('td', {}, 'Total ' + GR[k].toLowerCase()), h('td', {}, pesos(l.reduce((a, x) => a + +x.fijo, 0))), h('td', {}, num(l.reduce((a, x) => a + (+dE(x) || 0), 0))), h('td', {}), h('td', {}, num(l.reduce((a, x) => a + (+xE(x) || 0), 0))), h('td', {}, num(l.reduce((a, x) => a + +x.medio_dia, 0))), h('td', {}, num(l.reduce((a, x) => a + +x.sabado, 0))), h('td', {}), h('td', {}, pesos(l.reduce((a, x) => a + +x.vale, 0))), h('td', {}, pesos(sm(l))), h('td', { colspan: 3 })));
  }
  rc($('#wBody'), filas.length ? filas : vacio(13, s ? 'No hay nadie en esta semana.' : 'Todavía no hay semanas.'));
}
function detalle(x, av) {
  const d = x.detalle; if (!d) return h('span', { class: 'mut' }, 'No ficha: los días y las extras se cargan a mano.');
  return h('div', {}, av.length ? h('p', { class: 'aviso', style: 'margin:0 0 8px' }, av.join(' · ') + (d.incompletos.length ? '. Ese día no suma para las extras: poné las extras a mano, o completá la fichada en Fichador → Correcciones.' : '')) : null,
    d.por_dia.length ? h('div', {}, d.por_dia.map((i) => h('div', {}, dSem(i.fecha) + ' ' + fcc(i.fecha) + ': ' + hm(i.entrada) + ' a ' + hm(i.salida) + (i.minutos != null ? ' = ' + hhmm(i.minutos) + ' h' : '')))) : h('span', { class: 'mut' }, 'No tiene fichadas en estas fechas.'),
    d.completos ? h('p', { class: 'nota' }, 'Total ' + hhmm(d.total) + ' h − ' + d.completos + ' × 9 h = ' + (d.neto < 0 ? '−' : '') + hhmm(Math.abs(d.neto)) + ' h → ' + num(x.extras_calc) + ' extras' + (x.forma === 'dia' ? ' · Días: ' + d.fichados + ' fichados' + (d.feriados_pagos ? ' + ' + d.feriados_pagos + ' feriado' : '') + (S.semana.adelanto ? ' + ' + S.semana.adelanto + ' por adelantado' : '') + ' = ' + num(x.dias_calc) : '')) : null);
}
// ---------- Semana: empezar, fechas, cerrar ----------
const dW = $('#dSem');
function abrirSem(ed) {
  const u = SEM[0], s = ed ? S.semana : null, pago = h('input', { type: 'date', required: true, value: s ? s.fecha_pago : viernes(u && sumar(u.fecha_pago, 3) > hoy ? sumar(u.fecha_pago, 3) : hoy), disabled: !!s });
  const d = h('input', { type: 'date', required: true, value: s ? s.desde : u ? sumar(u.hasta, 1) : sumar(pago.value, -7) }), a = h('input', { type: 'date', required: true, value: s ? s.hasta : sumar(pago.value, -1) });
  pago.onchange = () => { if (!pago.value) return; a.value = sumar(pago.value, -1); if (!u) d.value = sumar(pago.value, -7); };
  const ad = h('select', {}, [0, 1, 2].map((n) => h('option', { value: n, selected: n === (s ? s.adelanto : 0) }, n === 0 ? 'Ninguno' : n + (n === 1 ? ' día' : ' días')))), re = s ? h('input', { type: 'number', min: 1, max: 30, value: s.redondeo, required: true }) : null;
  $('#dsTit').textContent = ed ? 'Fechas y redondeo' : 'Empezar semana';
  rc($('#dsC'), h('form', { class: 'form', style: 'margin:0', onsubmit: async (e) => { e.preventDefault(); let id;
    if (await hacer(async () => { if (ed) await rpc('rrhh_sem_editar', { p_id: s.id, p_desde: d.value, p_hasta: a.value, p_adelanto: +ad.value, p_redondeo: +re.value }); else id = await rpc('rrhh_sem_crear', { p_pago: pago.value, p_desde: d.value, p_hasta: a.value, p_adelanto: +ad.value }); }, ed ? 'Guardado.' : 'Semana empezada.')) { dW.close(); if (id) { rc($('#wSem'), h('option', { value: id }, '')); $('#wSem').value = id; } irA('semanal'); } } },
    campo('Fecha de pago', pago), campo('Fichadas desde', d), campo('Fichadas hasta', a), campo('Días que pagás por adelantado', ad), re ? campo('Sube a la media hora desde (minutos)', re) : null, h('div', { style: 'align-self:end' }, h('button', { class: 'pri', type: 'submit' }, ed ? 'Guardar' : 'Empezar'))),
    h('p', { class: 'nota' }, 'Adelantado: si pagás el jueves y ese día todavía no está fichado, elegí 1 y poné "Fichadas hasta" el miércoles. El día se paga ahora y se descuenta la semana que viene, cuando aparezca fichado.'));
  dW.showModal();
}
$('#wNueva').onclick = () => abrirSem(false); $('#wEditar').onclick = () => abrirSem(true);
$('#wBorrar').onclick = async () => { if (await pedir('Borrar la semana', 'Se borra la semana del pago del ' + fc(S.semana.fecha_pago) + ' con todo lo cargado a mano. No se puede deshacer.', null, 'Borrar') && await hacer(() => rpc('rrhh_sem_borrar', { p_id: S.semana.id }), 'Semana borrada.')) irA('semanal'); };
$('#wCerrar').onclick = async () => {
  const s = S.semana; if (s.cerrada) { const m = await pedir('Reabrir', 'Pago del ' + fc(s.fecha_pago) + '. Las extras se vuelven a calcular con las fichadas de hoy.', '¿Por qué se reabre?', 'Reabrir'); if (m && await hacer(() => rpc('rrhh_sem_reabrir', { p_id: s.id, p_motivo: m }), 'Semana reabierta.')) irA('semanal'); return; }
  const f = S.items.filter((x) => x.forma === 'dia' && dE(x) == null).map((x) => x.nombre);
  if (await pedir('Cerrar la semana', 'Total: ' + pesos(S.items.reduce((a, x) => a + +x.total, 0)) + '. Queda fija y la próxima arranca con esta lista y estos valores.' + (f.length ? ' Atención, sin días cargados: ' + f.join(', ') + '.' : ''), null, 'Cerrar') && await hacer(() => rpc('rrhh_sem_cerrar', { p_id: s.id }), 'Semana cerrada.')) irA('semanal');
};
// ---------- Personas ----------
function persona(x) {
  const n = h('input', { required: true, maxlength: 60, value: x ? x.nombre : '' }), usados = new Set(S.items.filter((i) => !x || i.id !== x.id).map((i) => i.empleado_id));
  const e = h('select', {}, h('option', { value: '' }, 'No ficha (a mano)'), EMP.filter((z) => z.activo && z.ficha && !usados.has(z.id)).map((z) => h('option', { value: z.id, selected: x && z.id === x.empleado_id }, nom(z))));
  const op = (o, v) => Object.entries(o).map(([k, t]) => h('option', { value: k, selected: k === v }, t)), g = h('select', {}, op(GR, x ? x.grupo : 'changa')), f = h('select', {}, op(FORMA, x ? x.forma : 'dia'));
  const nI = (v) => h('input', { type: 'number', min: 0, step: 'any', value: v || '' }), fi = nI(x && x.fijo), ult = S.items.filter((i) => i.grupo === 'changa').pop() || {}, vd = nI((x || ult).valor_dia), vh = nI((x || ult).valor_hora), fe = h('input', { type: 'checkbox', checked: !!(x && x.paga_feriado) });
  const cFi = campo('Fijo por semana ($)', fi), cVd = campo('Valor día ($)', vd), cVh = campo('Valor hora ($)', vh), cFe = h('label', { class: 'tilde' }, fe, ' Se le paga el feriado');
  const ver = () => { cFi.hidden = !['fijo', 'solo_fijo'].includes(f.value); cVd.hidden = f.value !== 'dia'; cVh.hidden = f.value === 'solo_fijo'; cFe.style.display = f.value === 'dia' ? '' : 'none'; }; f.onchange = ver; ver();
  $('#dsTit').textContent = x ? 'Editar a ' + x.nombre : 'Agregar persona';
  rc($('#dsC'), h('form', { class: 'form', style: 'margin:0', onsubmit: async (ev) => { ev.preventDefault();
    if (await hacer(() => rpc('rrhh_sem_persona', { p_semana: S.semana.id, p: { id: x ? x.persona_id : null, nombre: n.value, empleado_id: +e.value || null, grupo: g.value, forma: f.value, fijo: +fi.value || 0, valor_dia: +vd.value || 0, valor_hora: +vh.value || 0, paga_feriado: fe.checked } }), x ? 'Guardado.' : 'Persona agregada.')) { dW.close(); recargar(); } } },
    campo('Nombre', n), campo('En el fichador es', e), campo('Va en', g), campo('Forma de pago', f), cFi, cVd, cVh, cFe, h('div', { style: 'align-self:end' }, h('button', { class: 'pri', type: 'submit' }, 'Guardar'))));
  dW.showModal();
}
$('#wAgregar').onclick = () => persona(null);
function sacar(x) {
  $('#dsTit').textContent = 'Sacar a ' + x.nombre; const q = async (def) => { if (await hacer(() => rpc('rrhh_sem_quitar', { p_item: x.id, p_definitivo: def }), 'Listo.')) { dW.close(); recargar(); } };
  rc($('#dsC'), h('p', { style: 'margin:0' }, 'Se borra lo que tiene cargado en esta semana.'), h('div', { class: 'acc' }, bot('Solo de esta semana', () => q(false)), bot('De la lista, no viene más', () => q(true)))); dW.showModal();
}
$('#wAum').onclick = () => {
  const c = h('select', {}, [['valor_hora', 'Valor hora'], ['valor_dia', 'Valor día'], ['fijo', 'Fijo por semana']].map(([v, t]) => h('option', { value: v }, t))), v = h('select', {}), nv = h('input', { type: 'number', min: 1, step: 'any', required: true });
  const op = () => { const m = new Map(); S.items.forEach((x) => +x[c.value] && m.set(+x[c.value], (m.get(+x[c.value]) || 0) + 1)); rc(v, [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => h('option', { value: k }, pesos(k) + ' (' + n + (n === 1 ? ' persona)' : ' personas)')))); }; c.onchange = op; op();
  $('#dsTit').textContent = 'Cambiar un valor a varios';
  rc($('#dsC'), h('form', { class: 'form', style: 'margin:0', onsubmit: async (e) => { e.preventDefault(); let n; if (await hacer(async () => { n = await rpc('rrhh_sem_aumento', { p_semana: S.semana.id, p_campo: c.value, p_viejo: +v.value, p_nuevo: +nv.value }); })) { dW.close(); toast('Cambiado a ' + n + ' personas.'); recargar(); } } }, campo('Qué cambia', c), campo('Los que hoy tienen', v), campo('Pasan a ($)', nv), h('div', { style: 'align-self:end' }, h('button', { class: 'pri', type: 'submit' }, 'Cambiar'))), h('p', { class: 'nota' }, 'Vale desde esta semana. Las semanas cerradas no cambian.'));
  dW.showModal();
};
// ---------- Copiar e imprimir ----------
const ENC = ['Nombre', 'Fijo', 'Días', 'Valor día', 'Extras', 'Medio día', 'Sábado', 'Valor hora', 'Vale', 'Total', 'Pago', 'Nota'];
const n0 = (v) => (+v ? String(+v).replace('.', ',') : ''), fila = (x) => [x.nombre, n0(x.fijo), n0(dE(x)), n0(x.valor_dia), n0(xE(x)), n0(x.medio_dia), n0(x.sabado), n0(x.valor_hora), n0(x.vale), n0(x.total), x.medio_pago || '', x.nota || ''];
$('#wCop').onclick = () => copiar([['Pago del ' + fc(S.semana.fecha_pago)], ENC, ...S.items.map(fila), ['Total', '', '', '', '', '', '', '', '', n0(S.items.reduce((a, x) => a + +x.total, 0))]]);
$('#wImp').onclick = () => {
  const l = S.items.filter((x) => +x.total || +x.vale), f = (v) => (+v ? num(v) : '');
  rc($('#impresion'), h('h1', {}, 'Frigorífico Jerona · Pago del ' + fc(S.semana.fecha_pago)), h('table', {}, h('thead', {}, h('tr', {}, [...ENC, 'Firma'].map((t) => h('th', {}, t)))), h('tbody', {}, l.map((x) => h('tr', {}, h('td', {}, x.nombre), [x.fijo, dE(x), x.valor_dia, xE(x), x.medio_dia, x.sabado, x.valor_hora, x.vale, x.total].map((v) => h('td', { class: 'd' }, f(v))), h('td', {}, x.medio_pago || ''), h('td', {}, x.nota || ''), h('td', { class: 'firma' }))), h('tr', {}, h('td', { colspan: 9 }, 'Total'), h('td', { class: 'd' }, num(l.reduce((a, x) => a + +x.total, 0))), h('td', { colspan: 3 })))));
  window.print();
};
};
