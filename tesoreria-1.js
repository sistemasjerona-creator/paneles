// Tesorería, parte 1 de 2: funciones. Se carga antes que tesoreria-2.js. No ejecuta nada.


// ---------- Carga de datos ----------
async function q(p) { const { data, error } = await p; if (error) throw error; return data || []; }
// Pago ya anotado para el mismo proveedor el mismo día (sin contar los anulados)
function yaAnotado(benId, fecha, exceptoId) { return benId ? D.pagos.find((p) => p.beneficiario_id === benId && p.fecha === fecha && p.estado !== 'anulado' && p.id !== exceptoId) : null; }
function avisoDuplicado(nombre, x) {
  const dw = DIAS[(new Date(x.fecha + 'T12:00:00').getDay() + 6) % 7] || '';
  return nombre + ' ya tiene un pago ' + (x.estado === 'pagado' ? 'hecho' : 'anotado') + ' el ' + dw.toLowerCase() + ' ' + F(x.fecha) + (x.importe != null ? ' por ' + P(x.importe) : ' (sin importe)') + '.\n\n¿Querés anotar otro pago el mismo día?';
}
async function marcaFijo(p, nueva) {
  const r = await sb.from('tes_pagos').insert({ fecha: p.fecha, beneficiario_id: p.beneficiario_id, tipo: p.tipo, importe: p.importe, medio: p.medio, origen: 'fijo', estado: 'anulado', comentario: 'Pasado al ' + F(nueva) });
  if (r.error && r.error.code !== '23505') alerta(r.error);
}
async function cambiarFecha(p, nueva, extra = {}) {
  const dup = yaAnotado(p.beneficiario_id, nueva, p.id);
  if (dup && !confirm(avisoDuplicado(nomPago(p), dup))) return todo();
  if (p.origen === 'fijo' && nueva !== p.fecha && otroPeriodo(p, nueva)) {
    const ant = { ...p };
    await upd(p.id, { ...extra, fecha: nueva, origen: 'manual', comentario: juntar('Pasado del ' + F(ant.fecha), p.comentario) });
    await marcaFijo(ant, nueva); return cargar();
  }
  return upd(p.id, { ...(p.origen === 'fijo' ? {} : extra), fecha: nueva });
}
async function repararMovidos() {
  if (reparado) return; reparado = true;
  try {
    const desde = U.sumarDias(U.lunesDe(hoy), -14), hasta = U.sumarDias(U.lunesDe(hoy), 35);
    const [rp, rb] = await Promise.all([sb.from('tes_pagos').select('*').eq('origen', 'fijo').neq('estado', 'pagado').gte('fecha', desde).lte('fecha', hasta),
      sb.from('tes_beneficiarios').select('*').eq('fijo', true)]);
    if (rp.error || rb.error) return;
    const ben = new Map((rb.data || []).filter((b) => b.frecuencia !== 'mensual' && b.frecuencia !== 'quincenal').map((b) => [b.id, b]));
    for (const a of rp.data || []) {
      const b = ben.get(a.beneficiario_id); if (!b || a.estado !== 'planeado') continue;
      const habitual = U.sumarDias(U.lunesDe(a.fecha), b.dia || 0); if (a.fecha === habitual) continue;
      const enAnterior = U.sumarDias(U.lunesDe(a.fecha), -7 + (b.dia || 0));
      const bb = (rp.data || []).find((x) => x.beneficiario_id === a.beneficiario_id && x.fecha === enAnterior && x.creado_en > a.creado_en);
      if (!bb) continue;
      await sb.from('tes_pagos').update({ origen: 'manual', comentario: juntar('Pasado del ' + F(bb.fecha), a.comentario), actualizado_en: new Date().toISOString() }).eq('id', a.id);
      if (bb.estado === 'planeado') await sb.from('tes_pagos').update({ estado: 'anulado', comentario: 'Pasado al ' + F(a.fecha), actualizado_en: new Date().toISOString() }).eq('id', bb.id);
    }
  } catch (e) { /* si falla, no toca nada */ }
}
async function cargar() {
  $('#sub').textContent = 'Cargando…';
  // Los fijos (semanales y mensuales) se agregan solos al abrir esta semana o una que viene
  if (lunes >= U.lunesDe(hoy) && puede('plan')) { await repararMovidos(); try { await sb.rpc('tes_armar_semana', { p_lunes: lunes }); } catch (e) { /* sin permiso o sin SQL */ } }
  const desde = U.sumarDias(lunes, -63), hasta = U.sumarDias(lunes, 7 * 9);
  const r = await Promise.allSettled([
    q(sb.from('tes_cuentas').select('*').order('orden')),
    q(sb.from('tes_saldos').select('*').order('fecha', { ascending: false }).limit(300)),
    q(sb.from('tes_beneficiarios').select('*').order('nombre')),
    U.traerTodo(() => sb.from('tes_pagos').select('*').gte('fecha', U.sumarDias(hoy, -150)).lte('fecha', hasta).order('fecha').order('id')),
    q(sb.rpc('tes_deudas_prov')), q(sb.rpc('tes_deudas_cli')), q(sb.rpc('tes_hist_finnegans', { p_semanas: 16 })),
    q(sb.from('tes_clientes_marca').select('*')), q(sb.from('tes_promesas').select('*').order('fecha')),
    U.traerTodo(() => sb.from('tes_movimientos').select('id,cuenta_id,fecha,descripcion,contraparte,cuit,importe,saldo,categoria,beneficiario_id,pago_id,huella').gte('fecha', U.sumarDias(hoy, -95)).order('fecha', { ascending: false }).order('id')),
    q(sb.from('tes_cargas').select('*').order('cargado_en', { ascending: false }).limit(10)),
    q(sb.from('tes_param').select('*')),
    q(sb.from('feriados').select('*')),
    q(sb.rpc('tes_sugerencias_prov')),
  ]);
  const v = (i) => (r[i].status === 'fulfilled' ? r[i].value : []);
  if (r[0].status === 'rejected') { $('#sinSql').hidden = false; $('#sub').textContent = 'Falta el script de Supabase'; return; }
  [D.cuentas, D.saldos, D.ben, D.pagos, D.prov, D.cli, D.hist, D.marcas, D.promesas, D.movs, D.cargas] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(v);
  D.param = Object.fromEntries(v(11).map((x) => [x.clave, Number(x.valor)]));
  await asegurarCuentasCheques();
  D.sug = v(13); D.sugOk = r[13].status === 'fulfilled';
  await sembrarRecomendaciones();
  D.feriados = new Set(FERIADOS.concat(v(12).map((f) => String(f.fecha || f.dia || '').slice(0, 10))).filter(Boolean));
  // Lo que se le pagó a cada beneficiario por semana en este sistema (últimas 16 semanas)
  D.histPropio = new Map();
  const d16 = U.sumarDias(hoy, -112);
  for (const p of D.pagos) if (p.estado === 'pagado' && p.beneficiario_id && (p.fecha_pagado || p.fecha) >= d16) {
    const h = D.histPropio.get(p.beneficiario_id) || { tot: 0, sem: new Set() }; h.tot += n(p.importe_pagado ?? p.importe); h.sem.add(U.lunesDe(p.fecha_pagado || p.fecha)); D.histPropio.set(p.beneficiario_id, h);
  }
  const corte = (D.prov[0] || D.cli[0] || {}).corte, ultExt = D.cargas[0] && D.cargas[0].cargado_en;
  $('#sub').textContent = 'Deudas de Finnegans al ' + FF(corte) + ' · último extracto: ' + (ultExt ? new Date(ultExt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : 'ninguno');
  todo();
}
function todo() { pintarPlan(); pintarMensuales(); pintarHoy(); pintarMes(); pintarBanco(); pintarPersonal(); pintarConfig(); }
// Hora en que se cargó el saldo (hora de Buenos Aires): "a las 12:38 · a mano" o "· subido el 30/12 a las 9:15 · extracto"
function cuandoSaldo(s) {
  if (!s || !s.cargado_en) return '';
  const d = new Date(s.cargado_en); if (isNaN(d)) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  const dia = p.year + '-' + p.month + '-' + p.day, hora = p.hour + ':' + p.minute, como = s.origen === 'extracto' ? 'extracto' : 'a mano';
  return (dia === s.fecha ? ' a las ' + hora : ' · cargado el ' + p.day + '/' + p.month + ' a las ' + hora) + ' · ' + como;
}
function ultimoSaldo(c) { return D.saldos.filter((s) => s.cuenta_id === c.id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0]; }
function disponible() {
  let banco = 0, cheques = 0;
  for (const c of D.cuentas) { if (!c.activa) continue; const s = ultimoSaldo(c); if (!s) continue; if (c.tipo === 'cheques') cheques += n(s.saldo); else banco += n(s.saldo); }
  return { banco, cheques, total: banco + cheques };
}
// Lo que le venís pagando por semana: primero lo de este sistema (si hay 3 semanas o más), si no, Finnegans
function promedioSemanal(b) {
  const sem = D.param.semanas_historial || 16;
  const h = D.histPropio.get(b.id); if (h && h.sem.size >= 3) return { v: h.tot / sem, de: 'lo pagado acá' };
  const f = histFinDe(b); if (f) return { v: n(f.total) / sem, de: 'Finnegans', ult: f };
  return null;
}
// Recomendaciones de la semana: lo habitual, sin pasar la deuda, achicado parejo si no alcanza
function recomendar(pagosSem) {
  const disp = disponible().total;
  const entra = [0, 1, 2, 3, 4].map((k) => U.sumarDias(lunes, k)).filter(habil).length * (D.param.cobro_dia || 0);
  const promesas = D.promesas.filter((p) => p.estado === 'pendiente' && p.fecha >= lunes && p.fecha <= U.sumarDias(lunes, 4)).reduce((s, p) => s + n(p.importe), 0);
  const conImporte = pagosSem.filter((p) => p.estado !== 'anulado' && p.importe != null).reduce((s, p) => s + n(p.estado === 'pagado' ? p.importe_pagado ?? p.importe : p.importe), 0);
  const veces = {}; pagosSem.filter((p) => p.importe == null && p.estado === 'planeado' && p.beneficiario_id).forEach((p) => (veces[p.beneficiario_id] = (veces[p.beneficiario_id] || 0) + 1));
  const base = new Map();
  for (const p of pagosSem) {
    if (p.importe != null || p.estado !== 'planeado' || !p.beneficiario_id) continue;
    const b = benDe(p.beneficiario_id); if (!b) continue;
    if (b.frecuencia === 'mensual') { const u = ultimoPagado(b.id); if (u) base.set(p.id, n(u.importe_pagado ?? u.importe)); continue; } // mensual: el último que se pagó
    if (!enRec(b)) continue; // solo los de la lista de recomendaciones; el resto los pone Nicolás
    const sg = sugerido(b); if (!sg || !sg.v) continue;
    base.set(p.id, sg.v / (veces[p.beneficiario_id] || 1));
  }
  const bruto = [...base.values()].reduce((a, b) => a + b, 0), lugar = Math.max(0, disp + entra + promesas - conImporte);
  const factor = bruto ? Math.min(1, lugar / bruto) : 1;
  const rec = new Map([...base].map(([k, v]) => [k, red(v)])); // fijas: no se achican, solo se avisa si no alcanza
  return { rec, factor, entra, promesas };
}

// ---------- HOY ----------
function clientesALlamar() {
  const marc = new Set(D.marcas.map((m) => U.normNombre(m.cliente))), md = D.param.mora_dudosa || 365;
  const todos = D.cli.filter((c) => n(c.saldo) > 1).map((c) => ({ ...c, deuda: Math.min(n(c.saldo), n(c.vencido)) }));
  const no = todos.filter((c) => marc.has(U.normNombre(c.entidad)) || n(c.mora) > md);
  const si = todos.filter((c) => !no.includes(c) && c.deuda > 1).sort((a, b) => b.deuda - a.deuda).slice(0, 10);
  return { si, no };
}
function pintarHoy() {
  if (!diaHoy) diaHoy = hoy;
  const deben = D.cli.filter((c) => n(c.saldo) > 0), debo = D.prov.filter((p) => n(p.saldo) > 0);
  const sd = deben.reduce((s, c) => s + n(c.saldo), 0), sp = debo.reduce((s, p) => s + n(p.saldo), 0);
  $('#hDeben').textContent = M(sd); $('#hDebenS').textContent = deben.length + ' clientes, sin el personal';
  $('#hDebo').textContent = M(sp); $('#hDeboS').textContent = debo.length + ' proveedores';
  $('#hBal').textContent = M(sd - sp);
  const disp = disponible(); $('#hDisp').textContent = M(disp.banco); $('#hDispS').textContent = 'Bancos, PVS y caja · más ' + M(disp.cheques) + ' en echeqs';
  const valorHoy = (p) => (p.importe != null ? n(p.importe) : (RECS && lunes === U.lunesDe(p.fecha) && RECS.rec.get(p.id)) || 0);
  // Alerta de arriba: siempre sobre hoy
  const pend = D.pagos.filter((p) => p.fecha === hoy && p.estado === 'planeado'), sinImp = pend.filter((p) => p.importe == null && !valorHoy(p)).length;
  const al = pintarAlcanza(pend, valorHoy, true);
  // Tarjeta: el día elegido con las flechas
  const pagosHoy = D.pagos.filter((p) => p.fecha === diaHoy && p.estado !== 'anulado');
  pintarAlcanza(pagosHoy.filter((p) => p.estado === 'planeado'), valorHoy);
  const dw = DIAS[(new Date(diaHoy + 'T12:00:00').getDay() + 6) % 7] || '';
  $('#hTitulo').textContent = diaHoy === hoy ? 'Para pagar hoy' : 'Para pagar el ' + dw.toLowerCase() + ' ' + F(diaHoy);
  $('#hVolver').hidden = diaHoy === hoy;
  const a = $('#hAlerta'); a.className = 'alerta ' + (al.faltan > 1000 ? 'r' : 'v');
  a.textContent = (pend.length ? (al.faltan > 1000 ? 'Hoy no llegás: hay que pagar ' + M(al.tF) + ' y te faltan juntar ' + M(al.faltan) + ' (mirá cuál, en Para pagar hoy).' : 'Hoy llegás: hay que pagar ' + M(al.tF) + ' y tenés ' + M(al.tT) + '.') : 'No queda nada por pagar hoy.') + (sinImp ? ' Hay ' + sinImp + ' sin importe: no se cuentan.' : '');
  // Pendientes: programados de días anteriores (últimos 60 días) que no se pagaron
  const pendAnt = D.pagos.filter((p) => p.estado === 'planeado' && p.fecha < hoy && p.fecha >= U.sumarDias(hoy, -60)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const totAnt = pendAnt.reduce((s, p) => s + n(p.importe), 0), sinAnt = pendAnt.filter((p) => p.importe == null).length;
  $('#hPendTot').textContent = pendAnt.length ? '(' + pendAnt.length + ' · ' + P(totAnt) + (sinAnt ? ' · ' + sinAnt + ' sin importe' : '') + ')' : '';
  $('#hPend').innerHTML = pendAnt.length ? pendAnt.map((p) => `<div class="fila"><span>${esc(nomPago(p))} <span class="chip">${esc(p.medio)}</span><br><span class="sub bad">era para el ${esc(FF(p.fecha))} · ${U.dias(p.fecha, hoy) === 1 ? 'ayer' : 'hace ' + U.dias(p.fecha, hoy) + ' días'}</span>${p.comentario ? '<br><span class="sub">' + esc(p.comentario) + '</span>' : ''}</span>
    <span class="q">${p.importe == null ? '<span class="warn">sin importe</span>' : esc(P(p.importe))}<br><button class="x" data-pagar="${p.id}">Pagado</button> <button class="x" data-mover="${p.id}" data-a="${hoy}">Pasar a hoy</button> <button class="x" data-editar="${p.id}">Otro día</button> <button class="x" data-anular="${p.id}">Anular</button></span></div>`).join('') : '<p class="sub">No hay pendientes.</p>';
  $('#hPagos').innerHTML = pagosHoy.length ? pagosHoy.map((p) => `<div class="fila"><span>${esc(nomPago(p))} <span class="chip">${esc(p.medio)}</span></span><span class="q">${p.estado === 'pagado' ? '<span class="chip ok">pagado ' + esc(P(p.importe_pagado ?? p.importe)) + '</span>' : p.importe == null ? (valorHoy(p) ? '<span class="sub">rec. </span>' + esc(P(valorHoy(p))) : '<span class="warn">sin importe</span>') : esc(P(p.importe))}${p.estado === 'planeado' ? ` <button class="x" data-pagar="${p.id}">Pagado</button>` : ''}</span></div>`).join('') : '<p class="sub">Nada anotado.</p>';
  const { si, no } = clientesALlamar();
  const promDe = (c) => D.promesas.find((p) => p.estado === 'pendiente' && U.normNombre(p.cliente) === U.normNombre(c));
  $('#hCobrar').innerHTML = si.length ? si.map((c) => { const pr = promDe(c.entidad); return `<div class="fila"><span><b>${esc(c.entidad)}</b><br><span class="sub">${esc(c.vendedor || 'Sin vendedor')} · ${n(c.mora)} días${c.ult_cobro ? ' · último cobro ' + esc(FF(c.ult_cobro)) : ''}${pr ? ' · <span class="ok">prometió ' + esc(pr.importe ? M(pr.importe) : '') + ' el ' + esc(F(pr.fecha)) + '</span>' : ''}</span></span>
    <span class="q">${esc(M(c.deuda))}<br><button class="x" data-llamar="${esc(c.entidad)}" style="margin-top:4px">Llamé</button></span></div>`; }).join('') : '<p class="sub">Sin datos de Finnegans.</p>';
  const prom = D.promesas.filter((p) => p.estado === 'pendiente').sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  $('#hPromesas').innerHTML = prom.length ? prom.map((p) => `<div class="fila"><span>${esc(p.cliente)}<br><span class="sub ${p.fecha < hoy ? 'bad' : ''}">${esc(FF(p.fecha))}${p.nota ? ' · ' + esc(p.nota) : ''}</span></span><span class="q">${p.importe ? esc(M(p.importe)) : ''} <button class="x" data-prom="${p.id}" data-est="cumplida">Cumplió</button> <button class="x" data-prom="${p.id}" data-est="incumplida">No cumplió</button></span></div>`).join('') : '<p class="sub">No hay promesas pendientes.</p>';
  $('#hBancos').innerHTML = D.cuentas.filter((c) => c.activa).map((c) => { const s = ultimoSaldo(c), viejo = s && U.dias(s.fecha, hoy) > 3;
    return `<div class="fila"><span>${esc(c.nombre)}<br><span class="sub ${!s || viejo ? 'warn' : ''}">${s ? 'al ' + esc(FF(s.fecha)) + esc(cuandoSaldo(s)) + (viejo ? ' · desactualizado' : '') : 'sin saldo cargado'}</span></span><span class="q">${s ? esc(P(s.saldo)) : '—'}</span></div>`; }).join('');
  $('#sCuenta').replaceChildren(...D.cuentas.filter((c) => c.activa).map((c) => new Option(c.nombre, c.id)));
  $('#nNoLlamar').textContent = no.length;
  $('#hNoLlamar').innerHTML = no.sort((a, b) => n(b.saldo) - n(a.saldo)).map((c) => { const m = D.marcas.find((x) => U.normNombre(x.cliente) === U.normNombre(c.entidad));
    return `<div class="fila"><span>${esc(c.entidad)}<br><span class="sub">${m ? esc(m.marca.replace('_', ' ')) + (m.nota ? ' · ' + esc(m.nota) : '') : n(c.mora) + ' días de mora'}</span></span><span class="q">${esc(M(c.saldo))}${m ? ` <button class="x" data-volver="${esc(m.cliente)}">Volver a llamar</button>` : ''}</span></div>`; }).join('');
}
function tengoGrupo(g) { return D.cuentas.filter((c) => c.activa && g.cta(c)).reduce((s, c) => { const sd = ultimoSaldo(c); return s + (sd ? n(sd.saldo) : 0); }, 0); }
function pintarAlcanza(pend, valor, soloCalcular) {
  let tF = 0, tT = 0, faltan = 0;
  const filas = GRUPOS.map((g) => {
    const f = pend.filter((p) => grupoDe(p.medio) === g.k).reduce((s, p) => s + valor(p), 0), t = tengoGrupo(g), d = t - f;
    tF += f; tT += t; if (d < -1000) faltan += -d;
    const ctas = D.cuentas.filter((c) => c.activa && g.cta(c)).map((c) => c.nombre).join(', ');
    return `<tr><td class="l" style="white-space:normal" title="${esc(ctas)}"><b>${esc(g.n)}</b></td><td>${esc(P(f))}</td><td>${esc(P(t))}</td><td class="${d < -1000 ? 'bad' : 'ok'}"><b>${d < 0 ? '−' : ''}${esc(P(Math.abs(d)))}</b></td></tr>`;
  });
  if (soloCalcular) return { tF, tT, faltan };
  const mer = pend.filter((p) => grupoDe(p.medio) === 'mer').reduce((s, p) => s + valor(p), 0);
  $('#tAlc').innerHTML = filas.join('') + (mer ? `<tr><td class="l sub">Mercadería</td><td>${esc(P(mer))}</td><td colspan="2" class="sub">no sale de la plata</td></tr>` : '');
  return { tF, tT, faltan };
}
// Los cheques en cartera van separados en A y B: si no existen esas cuentas, se crean
async function asegurarCuentasCheques() {
  if (!puede('config')) return;
  const faltan = ['Cheques en cartera A', 'Cheques en cartera B'].filter((nm) => !D.cuentas.some((c) => c.nombre === nm));
  for (const nm of faltan) { const r = await sb.from('tes_cuentas').insert({ nombre: nm, tipo: 'cheques', formato: 'manual', orden: 7, activa: true }).select().single(); if (!r.error) D.cuentas.push(r.data); }
}
function sugDe(b) {
  if (!b || !D.sug) return null; const nm = U.normNombre(b.nombre_finnegans || b.nombre);
  return D.sug.find((x) => U.normNombre(x.entidad) === nm) || D.sug.find((x) => { const t = U.normNombre(x.entidad); return t.startsWith(nm + ' ') || nm.startsWith(t + ' '); }) || null;
}
function sugerido(b) {
  const sg = sugDe(b), m = D.param['rec_' + b.id] || 0; if (!sg) return null;
  const modo = m === 1 ? 'boleta' : m === 2 ? 'cuenta' : m === 3 ? 'prom' : sg.modo || 'prom';
  let v = 0, txt = '';
  if (modo === 'boleta' && n(sg.boleta_importe) > 0) { v = n(sg.boleta_importe); txt = 'boleta del ' + F(sg.boleta_fecha); }
  else if (modo === 'cuenta' && n(sg.entrego_semana) > 0) { v = n(sg.entrego_semana); txt = 'entregó la semana pasada'; }
  else if (n(sg.prom_semanal) > 0) { v = n(sg.prom_semanal); txt = 'promedio semanal'; }
  if (n(sg.deuda) > 0 && v > n(sg.deuda)) { v = n(sg.deuda); txt += ' (tope: la deuda)'; }
  return { v, txt, sg, auto: m === 0 ? (sg.modo === 'boleta' ? 'paga boleta' : sg.modo === 'cuenta' ? 'paga a cuenta' : 'sin historial') : '' };
}
async function sembrarRecomendaciones() { // la primera vez: los proveedores fijos de la planilla
  if (Object.keys(D.param).some((k) => k.startsWith('rec_')) || !puede('config')) return;
  for (const b of D.ben.filter((x) => x.activo && x.fijo && x.tipo === 'proveedor')) { const r = await sb.from('tes_param').upsert({ clave: 'rec_' + b.id, valor: 0, descripcion: 'Recomendación: ' + b.nombre }); if (!r.error) D.param['rec_' + b.id] = 0; }
}
function pintarRecs(ps) {
  if (!D.sugOk) { $('#tRec').innerHTML = '<tr><td colspan="6" class="vacio">Falta correr en Supabase el script 32_tesoreria_recomendaciones.sql.</td></tr>'; return; }
  const lista = D.ben.filter((b) => enRec(b)).map((b) => ({ b, s: sugerido(b), m: D.param['rec_' + b.id] || 0 })).sort((a, b) => ((b.s && b.s.v) || 0) - ((a.s && a.s.v) || 0));
  $('#tRec').innerHTML = lista.map(({ b, s, m }) => { const en = ps.filter((p) => p.beneficiario_id === b.id);
    const enTxt = en.length ? en.map((p) => (DIAS[(new Date(p.fecha + 'T12:00:00').getDay() + 6) % 7] || '').slice(0, 3) + ' ' + (p.estado === 'pagado' ? 'pagado ' + P(p.importe_pagado ?? p.importe) : p.importe != null ? P(p.importe) : 'sin importe')).join(' · ') : '';
    return `<tr><td class="l"><b>${esc(b.nombre)}</b>${s ? '' : '<small style="display:block" class="sub warn">sin datos en Finnegans: revisá su nombre en Proveedores</small>'}</td>
      <td class="l"><select data-recmodo="${b.id}" aria-label="Cómo le pago a ${esc(b.nombre)}">${MODOS.map((x, i) => `<option value="${i}" ${i === m ? 'selected' : ''}>${x}</option>`).join('')}</select>${s && s.auto ? `<small style="display:block" class="sub">${esc(s.auto)}</small>` : ''}</td>
      <td>${s && n(s.sg.deuda) ? esc(P(s.sg.deuda)) : '—'}</td>
      <td><b>${s && s.v ? esc(P(s.v)) : '—'}</b>${s && s.txt ? `<small style="display:block" class="sub">${esc(s.txt)}</small>` : ''}</td>
      <td class="l">${en.length ? '<span class="chip ok">' + esc(enTxt) + '</span>' : '<span class="sub">no está</span>'}</td>
      <td style="white-space:nowrap">${!en.length && s && s.v ? `<button class="x" data-recplan="${b.id}">Agregar al plan</button> ` : ''}<button class="x" data-recquitar="${b.id}" title="Sacar de la lista">✕</button></td></tr>`; }).join('')
    || '<tr><td colspan="6" class="vacio">La lista está vacía. Agregá proveedores abajo.</td></tr>';
}
async function recPoner(b, valor) { const r = await sb.from('tes_param').upsert({ clave: 'rec_' + b.id, valor, descripcion: 'Recomendación: ' + b.nombre }); if (r.error) return alerta(r.error); D.param['rec_' + b.id] = valor; pintarPlan(); }
async function benPorNombre(nom, nomFin) {
  if (!nomFin && (D.sug || []).some((x) => U.normNombre(x.entidad) === U.normNombre(nom))) nomFin = nom;
  let b = D.ben.find((x) => U.normNombre(x.nombre) === U.normNombre(nom) || (x.nombre_finnegans && U.normNombre(x.nombre_finnegans) === U.normNombre(nomFin || nom)));
  if (!b) { const r = await sb.from('tes_beneficiarios').insert({ nombre: nom, tipo: 'proveedor', medio: 'transferencia', fijo: false, nombre_finnegans: nomFin || null }).select().single(); if (r.error) { alerta(r.error); return null; } b = r.data; D.ben.push(b); }
  return b;
}
function ultimoPagado(bid) { return D.pagos.filter((p) => p.beneficiario_id === bid && p.estado === 'pagado').sort((a, b) => ((a.fecha_pagado || a.fecha) < (b.fecha_pagado || b.fecha) ? 1 : -1))[0]; }
function pintarMensuales() {
  const ms = D.ben.filter((b) => b.fijo && b.activo && b.frecuencia === 'mensual').sort((a, b) => (a.dia_mes || 99) - (b.dia_mes || 99));
  $('#tMens').innerHTML = ms.map((b) => { const u = ultimoPagado(b.id);
    return `<tr><td class="l">${esc(b.nombre)}</td><td><input data-mdia="${b.id}" inputmode="numeric" value="${b.dia_mes || ''}" style="width:70px;text-align:right" aria-label="Día del mes de ${esc(b.nombre)}"></td>
      <td><input data-mimp="${b.id}" inputmode="numeric" value="${b.importe_habitual ? Math.round(b.importe_habitual).toLocaleString('es-AR') : ''}" placeholder="—" style="width:130px;text-align:right" aria-label="Importe de ${esc(b.nombre)}"></td>
      <td class="l"><select data-mmed="${b.id}" aria-label="Medio de ${esc(b.nombre)}">${medios(b.medio).map((m) => `<option ${m === b.medio ? 'selected' : ''}>${m}</option>`).join('')}</select></td>
      <td>${u ? esc(P(u.importe_pagado ?? u.importe)) + '<small style="display:block" class="sub">' + esc(FF(u.fecha_pagado || u.fecha)) + '</small>' : '—'}</td>
      <td><button class="x" data-mquitar="${b.id}">Quitar</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="vacio">Todavía no cargaste pagos mensuales.</td></tr>';
}
async function guardarMensual(id, cambios) {
  const { error } = await sb.from('tes_beneficiarios').update(cambios).eq('id', id); if (error) return alerta(error);
  Object.assign(benDe(id), cambios);
  // Los de este mes y los que vienen, todavía sin pagar, se acomodan al día o al importe nuevo
  const futuros = D.pagos.filter((p) => p.beneficiario_id === id && p.origen === 'fijo' && p.estado === 'planeado' && p.fecha >= hoy);
  for (const p of futuros) {
    const c = {};
    if ('dia_mes' in cambios && cambios.dia_mes) { const ult = U.diasDelMes(p.fecha.slice(0, 7)); let f = p.fecha.slice(0, 8) + String(Math.min(cambios.dia_mes, ult)).padStart(2, '0');
      const dw = new Date(f + 'T12:00:00').getDay(); if (dw === 6) f = U.sumarDias(f, -1); else if (dw === 0) f = U.sumarDias(f, -2); c.fecha = f < hoy ? hoy : f; }
    if ('importe_habitual' in cambios) c.importe = cambios.importe_habitual;
    if ('medio' in cambios) c.medio = cambios.medio;
    if (Object.keys(c).length) await sb.from('tes_pagos').update(c).eq('id', p.id);
  }
  cargar();
}
function pagosDeSemana(l) { const f = U.sumarDias(l, 4); return D.pagos.filter((p) => p.fecha >= l && p.fecha <= f && p.estado !== 'anulado'); }
function pintarPlan() {
  const fin = U.sumarDias(lunes, 4);
  $('#semTit').textContent = 'Semana del ' + DIAS[0].toLowerCase() + ' ' + F(lunes) + (lunes === U.lunesDe(hoy) ? ' (esta semana)' : '');
  $('#cobroDia').value = Math.round(D.param.cobro_dia || 0).toLocaleString('es-AR');
  const ps = pagosDeSemana(lunes); RECS = recomendar(ps);
  const valor = (p) => (p.estado === 'pagado' ? n(p.importe_pagado ?? p.importe) : p.importe != null ? n(p.importe) : RECS.rec.get(p.id) || 0);
  const disp = disponible().total;
  // Saldo al empezar la semana: disponible hoy menos lo que falta pagar antes del lunes (si se mira una semana futura)
  let saldo = disp; if (lunes > hoy) { for (const p of D.pagos) if (p.estado === 'planeado' && p.fecha >= hoy && p.fecha < lunes) saldo -= n(p.importe); for (let d = hoy; d < lunes; d = U.sumarDias(d, 1)) if (habil(d)) saldo += D.param.cobro_dia || 0; }
  let peor = null;
  $('#dias').innerHTML = [0, 1, 2, 3, 4].map((k) => {
    const f = U.sumarDias(lunes, k), its = ps.filter((p) => p.fecha === f), fer = D.feriados.has(f);
    const pendientes = its.filter((p) => p.estado === 'planeado'), sale = pendientes.reduce((s, p) => s + valor(p), 0);
    const entra = f >= hoy && habil(f) ? D.param.cobro_dia || 0 : 0, prom = D.promesas.filter((p) => p.estado === 'pendiente' && p.fecha === f).reduce((s, p) => s + n(p.importe), 0);
    if (f >= hoy) { saldo += entra + prom - sale; if (!peor || saldo < peor.s) peor = { s: saldo, f }; }
    const vivos = its.filter((p) => p.estado !== 'anulado'), totG = (k) => vivos.filter((p) => grupoDe(p.medio) === k).reduce((s, p) => s + valor(p), 0);
    const mer = totG('mer'), totDia = vivos.reduce((s, p) => s + valor(p), 0), pagadoDia = vivos.filter((p) => p.estado === 'pagado').reduce((s, p) => s + valor(p), 0);
    return `<div class="dia ${fer ? 'fer' : ''} ${f === hoy ? 'hoy' : ''}"><h3><span>${DIAS[k]} ${F(f)}</span><button class="x" data-nuevo="${f}" aria-label="Agregar pago el ${DIAS[k]}">+</button></h3>${fer ? '<div class="sub warn">Feriado: no hay banco.</div>' : ''}
      ${its.map((p) => item(p)).join('') || '<p class="sub">Sin pagos.</p>'}
      <div class="pie">${[...GRUPOS].reverse().map((g) => `<div title="${esc(g.n)}"><span>${esc(g.c)}</span><b>${esc(M(totG(g.k)))}</b></div>`).join('')}${mer ? `<div><span>Mercadería</span><b>${esc(M(mer))}</b></div>` : ''}
        <div style="border-top:1px solid var(--line);padding-top:2px"><span><b>Total del día</b></span><b>${esc(M(totDia))}</b></div>${pagadoDia ? `<div class="sub"><span>ya pagado</span><span>${esc(M(pagadoDia))}</span></div>` : ''}
        ${f >= hoy ? `<div><span>Entra (estimado)</span><b class="ok">${esc(M(entra + prom))}</b></div><div><span>Saldo al cierre</span><b class="${saldo < -50000 ? 'bad' : ''}">${esc(M(saldo))}</b></div>` : ''}</div></div>`;
  }).join('');
  const tot = ps.filter((p) => p.estado === 'planeado').reduce((s, p) => s + valor(p), 0), pag = ps.filter((p) => p.estado === 'pagado').reduce((s, p) => s + valor(p), 0);
  const sinImp = ps.filter((p) => p.estado === 'planeado' && p.importe == null && !RECS.rec.has(p.id)).length;
  const r = $('#pResumen'); r.className = 'alerta ' + (peor && peor.s < -50000 ? 'r' : 'v');
  r.textContent = (ps.length ? 'Falta pagar ' + M(tot) + (pag ? ' (ya pagado ' + M(pag) + ')' : '') + '. ' + (peor ? (peor.s < -50000 ? 'El ' + DIAS[U.dias(lunes, peor.f)].toLowerCase() + ' ' + F(peor.f) + ' quedás en ' + M(peor.s) + ': hay que mover o achicar pagos.' : 'Alcanza: el día más justo queda en ' + M(peor.s) + '.') : '') : 'No hay pagos en esta semana. Tocá "Armar la semana".')
    + (RECS.factor < 0.999 ? ' Con la plata de la semana alcanzaría para el ' + Math.round(RECS.factor * 100) + ' % de lo recomendado.' : '') + (sinImp ? ' ' + sinImp + ' sin importe ni historial.' : '');
  // Arrastre de semanas anteriores
  const arr = D.pagos.filter((p) => p.estado === 'planeado' && p.fecha < lunes && p.fecha >= U.sumarDias(lunes, -28));
  $('#arrastre').hidden = !arr.length || lunes > U.lunesDe(hoy);
  $('#arrList').innerHTML = arr.map((p) => `<div class="fila"><span>${esc(nomPago(p))}<br><span class="sub">${esc(FF(p.fecha))}${p.importe != null ? ' · ' + esc(P(p.importe)) : ''}</span></span><span class="q"><button class="x" data-mover="${p.id}" data-a="${hoy < lunes ? lunes : hoy}">Pasar a ${hoy >= lunes && hoy <= fin ? 'hoy' : 'esta semana'}</button> <button class="x" data-anular="${p.id}">Anular</button></span></div>`).join('');
  // Futuros
  const fut = D.pagos.filter((p) => p.estado === 'planeado' && p.fecha > fin).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  $('#futuros').innerHTML = fut.length ? fut.map((p) => `<div class="fila"><span>${esc(nomPago(p))}<br><span class="sub">${DIAS[(new Date(p.fecha + 'T12:00:00').getDay() + 6) % 7] || ''} ${esc(FF(p.fecha))}${p.comentario ? ' · ' + esc(p.comentario) : ''}</span></span><span class="q">${p.importe != null ? esc(P(p.importe)) : '<span class="warn">a definir</span>'} <button class="x" data-editar="${p.id}">Cambiar</button></span></div>`).join('') : '<p class="sub">Nada anotado. Con "+ Agregar pago" podés anotar un pago para cualquier fecha.</p>';
  // Con deuda vencida y sin pago esta semana
  const enSem = new Set(ps.map((p) => p.beneficiario_id));
  const sp = D.prov.filter((x) => n(x.vencido) > 1 && n(x.saldo) > 1).map((x) => ({ x, b: D.ben.find((b) => b.nombre_finnegans && U.normNombre(b.nombre_finnegans) === U.normNombre(x.entidad)) }))
    .filter(({ b }) => !b || (!enSem.has(b.id) && !enRec(b))).sort((a, b) => n(b.x.saldo) - n(a.x.saldo)).slice(0, 30);
  $('#nSinPago').textContent = sp.length;
  $('#sinPago').innerHTML = sp.map(({ x, b }) => `<div class="fila"><span><b>${esc(b ? b.nombre : x.entidad)}</b><br><span class="sub">Debés ${esc(M(x.saldo))} · vencido ${esc(M(Math.min(n(x.vencido), n(x.saldo))))}${x.condicion ? ' · ' + esc(x.condicion) : ''}</span></span><span class="q"><button class="x" data-agregarprov="${esc(x.entidad)}">Agregar al plan</button> <button class="x" data-recsiempre="${esc(x.entidad)}">Recomendar siempre</button></span></div>`).join('') || '<p class="sub">Ninguno.</p>';
  pintarRecs(ps);
}
function item(p) {
  const b = p.beneficiario_id ? benDe(p.beneficiario_id) : null, dd = provDe(b), pr = b && promedioSemanal(b), rec = RECS && RECS.rec.get(p.id);
  const info = [];
  if (dd && n(dd.saldo) > 0) info.push('Debés ' + M(dd.saldo));
  if (pr) info.push('le pagás ' + M(pr.v) + '/sem');
  const hf = histFinDe(b); if (hf) info.push('último ' + F(hf.ult_fecha) + ' ' + M(hf.ult_importe));
  const pagado = p.estado === 'pagado';
  return `<div class="it t-${esc(p.tipo)} ${pagado ? 'pagado' : ''}">
    <div class="nm"><span>${esc(nomPago(p))}</span>${p.origen === 'fijo' ? '<span class="chip">fijo</span>' : ''}</div>
    ${pagado ? `<div class="ln"><span class="chip ok">pagado ${esc(P(p.importe_pagado ?? p.importe))}${p.fecha_pagado ? ' el ' + esc(F(p.fecha_pagado)) : ''}</span></div>
      ${p.importe != null && p.importe_pagado != null && Math.abs(n(p.importe_pagado) - n(p.importe)) > 1 ? `<div class="rec ${n(p.importe_pagado) > n(p.importe) ? 'warn' : ''}">Planeado ${esc(P(p.importe))} · ${n(p.importe_pagado) > n(p.importe) ? '+' : ''}${esc(Math.round((n(p.importe_pagado) / n(p.importe) - 1) * 100))} %</div>` : ''}
      <div class="ln"><button class="x" data-despagar="${p.id}">Desmarcar</button></div>`
    : `<div class="ln"><input id="imp${p.id}" data-imp="${p.id}" inputmode="numeric" value="${p.importe == null ? '' : Math.round(p.importe).toLocaleString('es-AR')}" placeholder="${rec != null ? 'rec. ' + Math.round(rec).toLocaleString('es-AR') : 'importe'}" aria-label="Importe para ${esc(nomPago(p))}"></div>
      <div class="ln"><select id="med${p.id}" data-med="${p.id}" aria-label="Medio de pago">${medios(p.medio).map((m) => `<option ${m === p.medio ? 'selected' : ''}>${m}</option>`).join('')}</select>
        <select id="dia${p.id}" data-dia="${p.id}" aria-label="Día">${DIAS.map((x, k) => `<option value="${U.sumarDias(lunes, k)}" ${U.sumarDias(lunes, k) === p.fecha ? 'selected' : ''}>${x.slice(0, 3)}</option>`).join('')}<option value="otro">Otra…</option></select>
        <button class="x" data-pagar="${p.id}" aria-label="Marcar pagado">✓</button><button class="x" data-anular="${p.id}" aria-label="Anular">✕</button></div>
      ${info.length || rec != null ? `<div class="rec">${esc(info.join(' · '))}${rec != null && p.importe == null ? ` · recomendado <b>${esc(M(rec))}</b> <button data-usar="${p.id}">usar</button>` : ''}</div>` : (b ? '' : '<div class="rec">Pago suelto</div>')}
      ${p.comentario ? `<div class="rec">${esc(p.comentario)}</div>` : ''}`}
  </div>`;
}
async function upd(id, cambios) { const { error } = await sb.from('tes_pagos').update({ ...cambios, actualizado_en: new Date().toISOString() }).eq('id', id); if (error) return alerta(error); const p = D.pagos.find((x) => x.id === id); Object.assign(p, cambios); todo(); }
function alerta(e) { $('#sub').textContent = 'No se pudo guardar: ' + (e.message || e); }
function abrirPago(p, fecha, nombre, nombreFin) {
  pagoEdit = p || null;
  $('#dPagoTit').textContent = p ? 'Cambiar pago' : 'Agregar pago';
  cargarNombresRRHH();
  $('#pgBen').value = p ? nomPago(p) : nombre || ''; $('#pgBen').dataset.fin = nombreFin || '';
  $('#pgTipo').value = p ? p.tipo : 'proveedor'; $('#pgFecha').value = p ? p.fecha : fecha || hoy;
  $('#pgImp').value = p && p.importe != null ? Math.round(p.importe).toLocaleString('es-AR') : '';
  $('#pgMedio').replaceChildren(...medios(p && p.medio).map((m) => new Option(m))); $('#pgMedio').value = p ? p.medio : 'transferencia';
  $('#pgCom').value = p ? p.comentario || '' : ''; $('#pgPagado').checked = p ? p.estado === 'pagado' : false;
  notaBen(); $('#dPago').showModal();
}
function notaBen() { const b = D.ben.find((x) => U.normNombre(x.nombre) === U.normNombre($('#pgBen').value)); const dup = b && yaAnotado(b.id, $('#pgFecha').value, pagoEdit && pagoEdit.id); $('#pgNota').textContent = (!$('#pgBen').value.trim() ? '' : b ? TIPO_NOM[b.tipo] + (b.fijo ? ' fijo' : '') : 'Nombre nuevo: se agrega a la lista de proveedores.') + (dup ? ' ⚠ Ya tiene un pago ' + (dup.estado === 'pagado' ? 'hecho' : 'anotado') + ' ese día' + (dup.importe != null ? ' (' + P(dup.importe) + ')' : '') + '.' : ''); if (b && !pagoEdit) { $('#pgTipo').value = b.tipo; $('#pgMedio').value = b.medio; } }
function abrirPromesa(c) { promCli = c; $('#dPromTit').textContent = 'Llamé a ' + c; $('#prFecha').value = U.sumarDias(hoy, 2); $('#prImp').value = ''; $('#prNota').value = ''; $('#dProm').showModal(); }

// ---------- MES ----------
function pintarMes() {
  const disp = disponible().total; let saldo = disp; const filas = [];
  for (let k = 0; k < 4; k++) {
    const l = U.sumarDias(U.lunesDe(hoy), 7 * k), f = U.sumarDias(l, 4);
    const ps = D.pagos.filter((p) => p.estado === 'planeado' && p.fecha >= (k ? l : hoy) && p.fecha <= f);
    const anot = ps.reduce((s, p) => s + n(p.importe), 0);
    const ya = new Set(D.pagos.filter((p) => p.fecha >= l && p.fecha <= f && p.estado !== 'anulado').map((p) => p.beneficiario_id));
    let fijos = 0; for (const b of D.ben) if (b.fijo && b.activo && !ya.has(b.id)) {
      if (b.frecuencia === 'semanal') { const pr = promedioSemanal(b); fijos += n(b.importe_habitual) || (pr ? pr.v : 0); }
      else if (b.frecuencia === 'mensual' && b.dia_mes) { const cae = [l.slice(0, 7), U.sumarDias(l, 6).slice(0, 7)].some((mm) => { let d = mm + '-' + String(Math.min(b.dia_mes, U.diasDelMes(mm))).padStart(2, '0'); const dw = new Date(d + 'T12:00:00').getDay(); if (dw === 6) d = U.sumarDias(d, -1); else if (dw === 0) d = U.sumarDias(d, -2); return d >= l && d <= f; });
        if (cae) { const u = ultimoPagado(b.id); fijos += n(b.importe_habitual) || (u ? n(u.importe_pagado ?? u.importe) : 0); } } }
    let entra = 0; for (let d = k ? l : hoy; d <= f; d = U.sumarDias(d, 1)) if (habil(d)) entra += D.param.cobro_dia || 0;
    entra += D.promesas.filter((p) => p.estado === 'pendiente' && p.fecha >= l && p.fecha <= f).reduce((s, p) => s + n(p.importe), 0);
    const neto = entra - anot - fijos; saldo += neto; filas.push({ l, entra, anot, fijos, neto, saldo });
  }
  $('#tMes').innerHTML = filas.map((x) => `<tr><td>${esc(F(x.l))}</td><td class="ok">${esc(M(x.entra))}</td><td>${esc(M(x.anot))}</td><td>${esc(M(x.fijos))}</td><td class="${x.neto < 0 ? 'bad' : ''}">${esc(M(x.neto))}</td><td class="${x.saldo < 0 ? 'bad' : ''}">${esc(M(x.saldo))}</td></tr>`).join('');
  const max = Math.max(1, ...filas.map((x) => Math.max(x.entra, x.anot + x.fijos)));
  $('#mBars').innerHTML = filas.map((x) => `<div class="bar"><span>Semana ${esc(F(x.l))}</span><div><div class="tr"><i style="width:${(x.entra / max * 100).toFixed(1)}%;background:var(--ok)"></i></div><div class="tr" style="margin-top:4px"><i style="width:${((x.anot + x.fijos) / max * 100).toFixed(1)}%;background:var(--bad)"></i></div></div><span class="q">${esc(M(x.neto))}</span></div>`).join('') + '<p class="sub">Verde: lo que entra. Rojo: lo anotado más los fijos.</p>';
}
function fechaISO(v) {
  if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/))) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
  if ((m = s.match(/^(\d{1,2})-([a-zA-Z]{3})-(\d{4})/)) && MESES[m[2].toLowerCase()]) return m[3] + '-' + pad(MESES[m[2].toLowerCase()]) + '-' + pad(m[1]);
  return null;
}
function contraparteDe(t) {
  const s = String(t).replace(/\s+/g, ' '); let m;
  if ((m = s.match(/(?:^|[\s-])(?:A|De)\s+([^/]+?)\s*\//i))) return m[1].trim();
  if ((m = s.match(/TRANSF A (.+?)\s*\(/i))) return m[1].trim();
  if ((m = s.match(/\(([^()]+)\)\s*\(tx/i))) return m[1].trim() || null;
  if ((m = s.match(/Pago a proveedores recibido - (.+?) \d{11}/i))) return m[1].trim();
  return null;
}
function categoria(desc, imp, cuit) {
  const t = String(desc).toLowerCase();
  if (cuit && PROPIOS.includes(cuit)) return 'transferencia';
  if (/ley 25\.?413|impuesto debito|impuesto credito|sircreb|iva 21% reg|comision|costo del servicio|mantenim|impuesto sellos|percep|intereses cobrados/.test(t)) return 'banco';
  if (/afip|imp\.afip|vep|arca/.test(t)) return 'impuesto';
  if (/haberes/.test(t)) return 'personal';
  if (/judicial|bcba judi/.test(t)) return 'otro_ingreso';
  if (imp > 0) return /deposito de efectivo|remuneraci|bonificacion/.test(t) ? 'otro_ingreso' : 'cobro';
  if (cuit && /^3/.test(cuit)) return 'proveedor';
  return 'otro';
}
function cuentaPorFormato(f, numero) { return D.cuentas.find((c) => c.formato === f && (!numero || !c.numero || c.numero.replace(/\D/g, '') === numero.replace(/\D/g, ''))) || D.cuentas.find((c) => c.formato === f); }
function leerLibreria() { if (window.XLSX) return Promise.resolve(); return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar el lector de Excel. Revisá la conexión.')); document.head.append(s); }); }
function armarFila(cuenta, fecha, desc, imp, saldo, ref, k) {
  const c = cuitDe(desc);
  return { fecha, descripcion: String(desc).replace(/\s+/g, ' ').trim(), contraparte: contraparteDe(desc), cuit: c, importe: imp, saldo, categoria: categoria(desc, imp, c),
    huella: [cuenta.id, fecha, ref || '', imp, String(desc).replace(/\s+/g, ' ').trim().slice(0, 120), ref ? '' : k].join('|') };
}
async function leerArchivo(f) {
  const buf = await f.arrayBuffer(), u8 = new Uint8Array(buf), esBin = (u8[0] === 0xd0 && u8[1] === 0xcf) || (u8[0] === 0x50 && u8[1] === 0x4b);
  if (!esBin) {
    // Santander: texto separado por tabulaciones
    const txt = new TextDecoder('latin1').decode(u8), lineas = txt.replace(/\r/g, '').split('\n');
    const nro = (txt.match(/Nro\.\s*([\d/-]+)/) || [])[1], cuenta = cuentaPorFormato('santander', nro);
    let cab = null, filas = [], saldoFin = null, fechaSaldo = null, vistos = new Set(), k = 0;
    for (const l of lineas) {
      const p = l.split('\t');
      if (/^Fecha\t/.test(l)) { cab = p.map((x) => x.trim().toLowerCase()); continue; }
      const ms = l.match(/^Saldo al (\d{2}\/\d{2}\/\d{4})\s+([\d.,-]+)/); if (ms) { fechaSaldo = fechaISO(ms[1]); saldoFin = importeAR(ms[2]); continue; }
      if (!cab) continue; const fe = fechaISO(p[0]); if (!fe) continue;
      const col = (nom) => p[cab.findIndex((h) => h.startsWith(nom))];
      const imp = importeAR(col('importe')), desc = col('concepto') ?? col('descrip'), ref = col('referencia'), sal = importeAR(col('saldo'));
      if (imp == null) continue;
      const fila = armarFila(cuenta, fe, desc, imp, sal, ref, k++); if (vistos.has(fila.huella)) continue; vistos.add(fila.huella); filas.push(fila);
      if (saldoFin == null && sal != null) { saldoFin = sal; fechaSaldo = fe; }
    }
    return { nombre: f.name, cuenta, filas, saldoFin, fechaSaldo };
  }
  await leerLibreria();
  const wb = XLSX.read(buf, { cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true });
  const texto = rows.slice(0, 15).map((r) => r.filter(Boolean).join(' ')).join(' ');
  const hi = rows.findIndex((r) => r.some((c) => String(c || '').trim().toLowerCase() === 'fecha') && r.some((c) => /descrip|detalle|concepto/i.test(String(c || ''))));
  if (hi < 0) return { nombre: f.name, error: 'No reconozco el formato' };
  const cab = rows[hi].map((c) => String(c || '').trim().toLowerCase()), ci = (re) => cab.findIndex((h) => re.test(h));
  let cuenta, filas = [], saldoFin = null, fechaSaldo = null, k = 0;
  if (ci(/^monto$/) >= 0 && ci(/^balance$/) >= 0) { // PVS
    cuenta = cuentaPorFormato('pvs');
    for (const r of rows.slice(hi + 1)) { const fe = fechaISO(r[ci(/^fecha$/)]), imp = importeAR(r[ci(/^monto$/)]); if (!fe || imp == null) continue;
      const fila = armarFila(cuenta, fe, r[ci(/^detalle$/)], imp, importeAR(r[ci(/^balance$/)]), null, k++); fila.huella = cuenta.id + '|pvs|' + r[ci(/^id$/)]; fila.tx = (String(r[ci(/^detalle$/)] || '').match(/\(tx (\d+)\)/) || [])[1] || null; filas.push(fila);
      if (saldoFin == null) { saldoFin = fila.saldo; fechaSaldo = fe; } }
  } else if (ci(/^transacci/) >= 0 && ci(/^titular$/) >= 0 && ci(/^cuit$/) >= 0) { // PVS, "Transferencias enviadas": trae el titular y el CUIT
    cuenta = cuentaPorFormato('pvs');
    for (const r of rows.slice(hi + 1)) {
      const fe = fechaISO(r[ci(/^fecha$/)]), imp = importeAR(r[ci(/^importe$/)]), est = String(r[ci(/^estado$/)] || '');
      if (!fe || imp == null || (est && !/confirm/i.test(est))) continue;
      const tx = String(r[ci(/^transacci/)]).replace(/\.0+$/, ''), tit = String(r[ci(/^titular$/)] || '').replace(/\s+/g, ' ').trim(), cuit = String(r[ci(/^cuit$/)] || '').replace(/\D/g, '') || null;
      const det = String(r[ci(/^detalle$/)] || '').split(' - ')[0].trim();
      const desc = 'Transferencia enviada (' + tit + ') (tx ' + tx + ')' + (det && U.normNombre(det) !== U.normNombre(tit) ? ' · ' + det : '');
      const fila = armarFila(cuenta, fe, desc, -Math.abs(imp), null, null, k++);
      Object.assign(fila, { contraparte: tit || null, cuit, categoria: categoria(desc, -Math.abs(imp), cuit), huella: cuenta.id + '|pvs|tx|' + tx, tx });
      filas.push(fila);
    }
  } else if (ci(/caja de ahorro/) >= 0) { // Santander, cuenta única (Emi)
    const nro = (texto.match(/(\d{3}-\d{6}\/\d)/) || [])[1]; cuenta = cuentaPorFormato('santander_cu', nro);
    for (const r of rows.slice(hi + 1)) { const fe = fechaISO(r[ci(/^fecha$/)]); if (!fe) continue; const imp = importeAR(r[ci(/caja de ahorro/)]) ?? importeAR(r[ci(/cuenta corriente/)]); if (imp == null) continue;
      const sal = importeAR(r[ci(/^saldo$/)]); const fila = armarFila(cuenta, fe, String(r[ci(/descrip/)] || '').replace(/\t/g, ' - '), imp, sal, r[ci(/referencia/)], k++); filas.push(fila);
      if (saldoFin == null && sal != null) { saldoFin = sal; fechaSaldo = fe; } }
    if (saldoFin != null && filas.length && filas[0].fecha > fechaSaldo) { // los movimientos más nuevos no traen saldo: se suman
      saldoFin += filas.filter((x) => x.fecha > fechaSaldo).reduce((s, x) => s + x.importe, 0); fechaSaldo = filas[0].fecha; }
  } else if (ci(/^importe$/) >= 0 && ci(/descrip/) >= 0 && ci(/^saldo$/) >= 0 && /provincia|bapro|4013|jasper/i.test(texto + ' ' + f.name + ' ' + rows.slice(0, 15).flat().join(' '))) { // Provincia
    const nro = (texto.match(/Cuenta:\s*([\d/-]+)/) || [])[1]; cuenta = cuentaPorFormato('provincia', nro);
    for (const r of rows.slice(hi + 1)) { const fe = fechaISO(r[ci(/^fecha$/)]), imp = importeAR(r[ci(/^importe$/)]); if (!fe || imp == null) continue;
      const sal = importeAR(r[ci(/^saldo$/)]); filas.push(armarFila(cuenta, fe, r[ci(/descrip/)], imp, sal, sal != null ? 's' + sal : null, k++));
      if (saldoFin == null && sal != null) { saldoFin = sal; fechaSaldo = fe; } }
  } else return { nombre: f.name, error: 'No reconozco este formato. Mandame el archivo por el chat para sumarlo; no se cargó nada.' };
  return { nombre: f.name, cuenta, filas, saldoFin, fechaSaldo };
}
async function leerArchivos(files) {
  $('#estado').textContent = 'Leyendo…';
  for (const f of files) { try { lote.push(await leerArchivo(f)); } catch (e) { lote.push({ nombre: f.name, error: e.message || String(e) }); } }
  pintarLote();
}
function pintarLote() {
  $('#tArch').innerHTML = lote.map((a) => a.error || !a.cuenta ? `<tr><td>${esc(a.nombre)}</td><td class="l warn" colspan="4">${esc(a.error || 'No se encontró la cuenta')}</td></tr>`
    : `<tr><td>${esc(a.nombre)}</td><td class="l">${esc(a.cuenta.nombre)}</td><td>${a.filas.length}</td><td class="l">${esc(FF(a.filas.map((x) => x.fecha).sort()[0]))} · ${esc(FF(a.filas.map((x) => x.fecha).sort().pop()))}</td><td>${a.saldoFin != null ? esc(P(a.saldoFin)) : '—'}</td></tr>`).join('');
  const ok = lote.filter((a) => !a.error && a.cuenta && a.filas.length).length; $('#importar').disabled = !ok; $('#estado').textContent = ok ? ok + ' listo(s) para importar' : '';
}
// ---------- BANCO: movimientos ----------
function pintarBanco() {
  $('#bCuenta').replaceChildren(new Option('Todas las cuentas', ''), ...D.cuentas.map((c) => new Option(c.nombre, c.id)));
  if (!$('#bCat').options.length || $('#bCat').options.length < 2) $('#bCat').replaceChildren(new Option('Todo', ''), ...Object.entries(CAT_NOM).map(([k, v]) => new Option(v, k)));
  if (!$('#bDesde').value) $('#bDesde').value = U.sumarDias(hoy, -14);
  filtrarMov(); pintarSinAsignar();
  const mes = hoy.slice(0, 7), g = {};
  for (const m of D.movs) if (m.categoria === 'banco' && String(m.fecha).slice(0, 7) === mes) { const k = /25\.?413|debito|credito/i.test(m.descripcion) ? 'Impuesto al cheque' : /sircreb|percep/i.test(m.descripcion) ? 'Retenciones de IIBB' : /costo del servicio/i.test(m.descripcion) ? 'Costo PVS' : 'Comisiones e IVA'; g[k] = (g[k] || 0) + n(m.importe); }
  $('#bGastos').innerHTML = Object.entries(g).map(([k, v]) => `<div class="fila"><span>${esc(k)}</span><span class="q">${esc(P(-v))}</span></div>`).join('') || '<p class="sub">Sin movimientos este mes.</p>';
  $('#bCargas').innerHTML = D.cargas.map((c) => `<div class="fila"><span>${esc((D.cuentas.find((x) => x.id === c.cuenta_id) || {}).nombre || '')}<br><span class="sub">${esc(c.archivo || '')}</span></span><span class="q sub">${esc(new Date(c.cargado_en).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }))}<br>${n(c.nuevas)} nuevos <button class="x" data-deshacer="${c.id}">Deshacer</button></span></div>`).join('') || '<p class="sub">Todavía no se subió ningún extracto.</p>';
}
function filtrarMov() {
  const cu = $('#bCuenta').value, ca = $('#bCat').value, qq = U.normNombre($('#bBus').value), de = $('#bDesde').value;
  const f = D.movs.filter((m) => (!cu || m.cuenta_id == cu) && (!ca || m.categoria === ca) && (!de || m.fecha >= de) && (!$('#bSin').checked || (m.importe < 0 && !m.beneficiario_id && !['banco', 'impuesto', 'transferencia'].includes(m.categoria))) && (!qq || U.normNombre(m.descripcion + ' ' + (m.contraparte || '')).includes(qq))).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.id - a.id));
  $('#bCant').textContent = f.length + ' movimientos · entra ' + M(f.filter((m) => m.importe > 0).reduce((s, m) => s + n(m.importe), 0)) + ' · sale ' + M(-f.filter((m) => m.importe < 0).reduce((s, m) => s + n(m.importe), 0));
  $('#tMov').innerHTML = f.slice(0, 400).map((m) => { const p = m.pago_id && D.pagos.find((x) => x.id === m.pago_id), b = m.beneficiario_id && benDe(m.beneficiario_id);
    return `<tr><td>${esc(F(m.fecha))}</td><td class="l">${esc((D.cuentas.find((c) => c.id === m.cuenta_id) || {}).nombre || '')}</td><td class="l" style="white-space:normal;min-width:260px">${esc(b ? b.nombre : m.contraparte || m.descripcion)}<br><span class="sub">${esc(m.descripcion.slice(0, 90))}</span></td>
      <td class="l"><span class="chip">${esc(CAT_NOM[m.categoria] || m.categoria)}</span></td><td class="${m.importe < 0 ? 'bad' : 'ok'}">${esc(P(m.importe))}</td>
      <td class="l">${p ? `<span class="chip ok">pago del ${esc(F(p.fecha))}${p.importe != null && Math.abs(n(p.importe) + n(m.importe)) > 1 ? ' · planeado ' + esc(P(p.importe)) : ''}</span>` : m.importe < 0 && !['banco', 'transferencia', 'impuesto'].includes(m.categoria) ? `<button class="x" data-asignar="${m.id}">${b ? 'Unir a un pago' : 'Asignar'}</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="vacio">Sin movimientos.</td></tr>';
}
async function cargarNombresRRHH() {
  if (NOMBRES_RRHH) return NOMBRES_RRHH;
  try { const r = await sb.rpc('tes_netos', { p_desde: U.sumarDias(hoy, -120), p_hasta: U.sumarDias(hoy, 31) }); NOMBRES_RRHH = [...new Set((r.data || []).map((x) => x.persona))]; } catch (e) { NOMBRES_RRHH = []; }
  return NOMBRES_RRHH;
}
function opcionesNombres() {
  const out = D.ben.filter((b) => b.activo && !esIgnorado(b)).map((b) => ({ v: b.nombre, d: TIPO_NOM[b.tipo] || '' }));
  for (const nm of NOMBRES_RRHH || []) if (!out.some((o) => U.normNombre(o.v) === U.normNombre(nm))) out.push({ v: nm, d: 'Personal (contador)' });
  for (const x of (D.sug || []).concat(D.prov || [])) if (x.entidad && !out.some((o) => U.normNombre(o.v) === U.normNombre(x.entidad))) out.push({ v: x.entidad, d: 'Proveedor en Finnegans' });
  return out.sort((a, b) => a.v.localeCompare(b.v));
}
// Desplegable propio: busca por cualquier parte del nombre ("susana" encuentra "Vera Susana del Carmen")
function combo(inp, alElegir) {
  const lista = document.createElement('div'); lista.className = 'combo-lista'; lista.hidden = true; inp.parentNode.append(lista);
  let act = -1, vis = [];
  const pintar = () => {
    const q = U.normNombre(inp.value).split(' ').filter(Boolean);
    vis = opcionesNombres().filter((o) => { const t = U.normNombre(o.v); return q.every((w) => t.includes(w)); }).slice(0, 40);
    act = vis.length ? 0 : -1;
    lista.innerHTML = vis.map((o, i) => `<div data-i="${i}" class="${i === act ? 'act' : ''}">${esc(o.v)}<small>${esc(o.d)}</small></div>`).join('') || (inp.value.trim() ? '<div style="cursor:default;color:var(--mut)">No está en la lista: se agrega como nuevo</div>' : '');
    lista.hidden = !lista.innerHTML;
  };
  const elegir = (i) => { if (!vis[i]) return; inp.value = vis[i].v; lista.hidden = true; if (alElegir) alElegir(vis[i].v); };
  inp.addEventListener('input', pintar); inp.addEventListener('focus', pintar);
  inp.addEventListener('blur', () => setTimeout(() => (lista.hidden = true), 150));
  inp.addEventListener('keydown', (e) => {
    if (lista.hidden || !vis.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : vis.length - 1)) % vis.length; [...lista.children].forEach((c, i) => c.classList.toggle('act', i === act)); lista.children[act].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(act); }
    else if (e.key === 'Escape') { lista.hidden = true; }
  });
  lista.addEventListener('mousedown', (e) => { const d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); elegir(+d.dataset.i); } });
}
async function asignarMov(id) {
  const m = D.movs.find((x) => x.id === id); if (!m) return; asMov = m;
  const cta = (D.cuentas.find((c) => c.id === m.cuenta_id) || {}).nombre || '';
  $('#asMov').textContent = FF(m.fecha) + ' · ' + cta + ' · ' + P(m.importe) + ' · ' + m.descripcion;
  // Lista: proveedores cargados y las personas que vienen del contador (RRHH)
  await cargarNombresRRHH();
  const b = m.beneficiario_id && benDe(m.beneficiario_id);
  $('#asNom').value = b && !esIgnorado(b) ? b.nombre : '';
  $('#asTipo').value = b ? b.tipo : ['personal', 'proveedor', 'servicio', 'impuesto'].includes(m.categoria) ? m.categoria : (m.cuit && /^(20|23|24|27)/.test(m.cuit) ? 'personal' : 'proveedor');
  const clave = m.cuit ? 'el CUIT ' + m.cuit : m.contraparte ? '"' + m.contraparte + '"' : null;
  $('#asRec').checked = !!clave; $('#asRec').disabled = !clave;
  $('#asRecTxt').textContent = clave ? 'Recordar: los movimientos con ' + clave + ' se asignan solos, también los que ya están cargados' : 'Recordar';
  $('#asNota').textContent = clave ? '' : 'Este movimiento no trae nombre ni CUIT (por ejemplo "Pago de haberes"): se asigna solo este, y los próximos iguales hay que asignarlos acá.';
  $('#dAsig').showModal();
}
