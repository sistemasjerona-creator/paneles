// Tesorería, parte 2 de 2: más funciones, datos, eventos y arranque.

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
function pintarSinAsignar() {
  const qq = U.normNombre($('#saBus').value), t = $('#saTipo').value, desde = U.sumarDias(hoy, -45);
  const f = D.movs.filter((m) => m.importe < 0 && !m.beneficiario_id && m.fecha >= desde && !['banco', 'impuesto', 'transferencia'].includes(m.categoria)
    && (!t || (t === 'sin' ? !m.contraparte && !m.cuit : m.categoria === 'personal' || (m.cuit && /^(20|23|24|27)/.test(m.cuit))))
    && (!qq || U.normNombre(m.descripcion + ' ' + (m.contraparte || '')).includes(qq))).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : a.importe - b.importe));
  $('#saCant').textContent = f.length;
  $('#tSA').innerHTML = f.slice(0, 300).map((m) => `<tr><td>${esc(F(m.fecha))}</td><td class="l">${esc((D.cuentas.find((c) => c.id === m.cuenta_id) || {}).nombre || '')}</td>
    <td class="l" style="white-space:normal;min-width:260px">${m.contraparte ? '<b>' + esc(m.contraparte) + '</b><br>' : ''}<span class="sub">${esc(m.descripcion.slice(0, 100))}</span></td>
    <td class="bad">${esc(P(m.importe))}</td><td><button class="x" data-asignar="${m.id}">Asignar</button></td></tr>`).join('') || '<tr><td colspan="5" class="vacio">No hay pagos sin asignar.</td></tr>';
}
function detallePagos(g) {
  if (!g.todos.length) return '<span class="sub">Sin pagos entre estas fechas.</span>';
  return `<table><thead><tr><th>Fecha</th><th class="l">Medio</th><th>Importe</th><th class="l">Detalle</th><th class="l">Se tomó como</th><th class="l">Es</th></tr></thead><tbody>
    ${g.todos.map((p) => `<tr class="${p.clase ? 'ex' : ''}"><td>${esc(FF(p.f))}</td><td class="l">${esc(p.de || '')}</td><td>${esc(P(p.imp))}</td><td class="l sub" style="white-space:normal">${esc((p.desc || '').slice(0, 90))}</td>
      <td class="l">${p.clase ? 'No cuenta' : esc((p.aplic || []).join(' + ') || (g.tope ? '—' : ''))}</td>
      <td class="l"><select data-clase="${p.mid || ''}|${p.pid || ''}|${esc(g.nom)}" aria-label="Qué es este pago"><option value="">Sueldo</option>${CLASES.map((c) => `<option ${p.clase === c ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>`).join('')}
    </tbody></table><p class="sub" style="margin:6px 0 0">Marcá como Horas extra o Premio lo que no es sueldo: deja de descontarse del SAC y la quincena.</p>`;
} // lo último calculado, para Excel e impresión
async function pintarPersonal() {
  if (!$('#perMes').value) { $('#perMes').value = hoy.slice(0, 7); }
  const mes = $('#perMes').value, ini = mes + '-01', fin = U.sumarDias(mes + '-01', U.diasDelMes(mes) - 1);
  if (!$('#perDesde').value) { $('#perDesde').value = hoy.slice(0, 7) === mes && hoy.slice(8) < '16' ? ini : mes + '-16'; $('#perHasta').value = hoy; }
  const de = $('#perDesde').value, ha = $('#perHasta').value;
  const nomMes = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+mes.slice(5) - 1] + ' ' + mes.slice(0, 4);
  $('#perTit').textContent = 'Personal: liquidaciones de ' + nomMes;
  let netos = [];
  if (puede('personal')) { const r = await sb.rpc('tes_netos', { p_desde: ini, p_hasta: fin }); netos = r.data || []; }
  $('#perAviso').hidden = netos.length > 0;
  // Hasta qué día hay extracto cargado de cada cuenta (si falta uno, los pagos de esa cuenta no aparecen)
  const bancos = D.cuentas.filter((c) => c.activa && ['banco', 'billetera'].includes(c.tipo));
  const ult = (c) => D.movs.filter((m) => m.cuenta_id === c.id).reduce((x, m) => (m.fecha > x ? m.fecha : x), '');
  $('#perExt').innerHTML = 'Extractos cargados hasta: ' + bancos.map((c) => { const u = ult(c); return `<b>${esc(c.nombre)}</b> ` + (u ? esc(F(u)) : '<span class="bad">sin cargar</span>'); }).join(' · ') + '. Si falta uno, subilo en Banco.';
  // Personas y lo que les corresponde
  const gente = []; const cols = [];
  const persona = (nom) => { let g = gente.find((x) => U.normNombre(x.nom) === U.normNombre(nom)); if (!g) { g = { nom, t: toks(nom), deb: {}, pagos: [], cuits: new Set() }; gente.push(g); } return g; };
  for (const x of netos) { const lab = etiqueta(x); if (!cols.includes(lab)) cols.push(lab); const g = persona(x.persona); g.deb[lab] = (g.deb[lab] || 0) + n(x.neto); }
  function buscar(nom, cuit) {
    if (cuit) { const g = gente.find((x) => x.cuits.has(cuit)); if (g) return g; }
    const t = toks(nom); if (t.length < 2) return null;
    const c = gente.map((g) => [g, coincid(t, g.t)]).filter((x) => x[1] >= 2).sort((a, b) => b[1] - a[1]);
    if (!c.length || (c[1] && c[1][1] === c[0][1])) return null;
    if (cuit) c[0][0].cuits.add(cuit); return c[0][0];
  }
  for (const p of D.pagos) if (p.tipo === 'personal' && p.estado !== 'anulado' && p.medio !== 'efectivo' && !p.movimiento_id && !claseDe(p) && p.fecha >= de && p.fecha <= ha && p.beneficiario_id) {
    const b = benDe(p.beneficiario_id); if (!b || U.normNombre(b.nombre) === 'sueldos') continue;
    const g0 = buscar(b.nombre, b.cuit); if (g0 && Object.keys(g0.deb).some((k) => k !== 'Anotado en el plan')) continue;
    const g = g0 || persona(b.nombre); const lab = 'Anotado en el plan'; if (!cols.includes(lab)) cols.push(lab); g.deb[lab] = (g.deb[lab] || 0) + n(p.importe ?? p.importe_pagado);
  }
  const ORD = ['SAC', '1ª quincena', '2ª quincena', 'Vacaciones', 'Anotado en el plan'];
  cols.sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b));
  // Pagos: egresos de los extractos que son de una persona, más el efectivo anotado
  const sinNombre = [];
  for (const m of D.movs) {
    if (!(m.importe < 0) || m.fecha < de || m.fecha > ha || ['banco', 'impuesto', 'transferencia', 'cobro'].includes(m.categoria)) continue;
    const b = m.beneficiario_id && benDe(m.beneficiario_id); if (esIgnorado(b)) continue;
    const g = buscar(b ? b.nombre : m.contraparte || '', m.cuit) || (b ? buscar(m.contraparte || '', m.cuit) : null);
    if (g) { const pl = D.pagos.find((p) => p.movimiento_id === m.id && p.estado !== 'anulado'), cu = D.cuentas.find((c) => c.id === m.cuenta_id) || {};
      g.pagos.push({ f: m.fecha, imp: -n(m.importe), cta: m.cuenta_id, emi: cu.formato === 'santander_cu', de: cu.formato === 'santander_cu' ? 'Emi' : cu.nombre || '', desc: m.descripcion, mid: m.id, pid: pl ? pl.id : null, bid: m.beneficiario_id || null, clase: claseDe(pl) }); }
    else if (m.categoria === 'personal' && !m.contraparte) sinNombre.push(m);
  }
  for (const p of D.pagos) if (p.tipo === 'personal' && p.estado === 'pagado' && !p.movimiento_id && (p.fecha_pagado || p.fecha) >= de && (p.fecha_pagado || p.fecha) <= ha) {
    const b = benDe(p.beneficiario_id); const g = b && buscar(b.nombre, b.cuit); if (g) g.pagos.push({ f: p.fecha_pagado || p.fecha, imp: n(p.importe_pagado ?? p.importe), cta: 'efe', emi: false, de: p.medio === 'efectivo' ? 'Efectivo' : p.medio, desc: p.comentario && !claseDe(p) ? p.comentario : 'Cargado a mano', pid: p.id, clase: claseDe(p) });
  }
  // Cuentas que se muestran: Emi, Santander y PVS siempre; las demás si tienen pagos
  const ctas = bancos.filter((c) => ['santander_cu', 'santander', 'pvs'].includes(c.formato) || gente.some((g) => g.pagos.some((p) => p.cta === c.id)))
    .sort((a, b) => ['santander_cu', 'santander', 'provincia', 'pvs'].indexOf(a.formato) - ['santander_cu', 'santander', 'provincia', 'pvs'].indexOf(b.formato));
  const nomCta = (c) => (c.formato === 'santander_cu' ? 'Emi' : c.nombre);
  // Reparto: un pago que coincide justo con un concepto va ahí; si no, lo de Emi primero al SAC y lo demás primero a la quincena
  let tCor = 0, tPag = 0, tFal = 0, nFal = 0;
  for (const g of gente) {
    g.pagos.sort((a, b) => (a.f < b.f ? -1 : 1));
    g.todos = g.pagos; g.extras = g.pagos.filter((p) => p.clase); g.pagos = g.pagos.filter((p) => !p.clase);
    const resta = { ...g.deb }; let extra = 0;
    // Primero, los pagos que juntos dan justo un concepto (por ejemplo, $ 500.000 en efectivo + $ 112.313 por PVS = el SAC)
    const libres = g.pagos.slice(0, 12);
    for (const c of cols) {
      const obj = resta[c] || 0; if (obj <= 0) continue; const tol = Math.max(1000, obj * 0.002);
      let mejor = null;
      for (let mask = 1; mask < (1 << libres.length); mask++) {
        let sum = 0, cant = 0; for (let i = 0; i < libres.length; i++) if (mask & (1 << i)) { if (libres[i].usado != null) { sum = -1; break; } sum += libres[i].imp; cant++; }
        if (sum >= 0 && Math.abs(sum - obj) <= tol && (!mejor || cant < mejor.cant)) mejor = { mask, cant };
      }
      if (mejor) { for (let i = 0; i < libres.length; i++) if (mejor.mask & (1 << i)) { libres[i].usado = libres[i].imp; libres[i].aplic = [c]; } resta[c] = 0; }
    }
    for (const p of g.pagos) {
      if (p.usado != null) continue;
      let x = p.imp; const justo = cols.find((c) => (resta[c] || 0) > 0 && Math.abs(resta[c] - x) <= Math.max(1000, resta[c] * 0.002));
      const orden = justo ? [justo, ...cols.filter((c) => c !== justo)] : p.emi ? ['SAC', ...cols.filter((c) => c !== 'SAC')] : [...cols.filter((c) => c !== 'SAC'), 'SAC'];
      let usado = 0;
      p.aplic = [];
      for (const k of orden) { if (x <= 0) break; const u = Math.min(x, resta[k] || 0); if (u > 0) { resta[k] -= u; x -= u; usado += u; p.aplic.push(k); } }
      if (x > 1) p.aplic.push('de más'); p.usado = usado; extra += x;
    }
    g.tope = SIN_EXCEDENTE.some((t) => coincid(toks(t), g.t) >= 2);
    if (g.tope) { g.pagos = g.pagos.filter((p) => p.usado > 0).map((p) => ({ ...p, imp: p.usado, aplic: (p.aplic || []).filter((x) => x !== 'de más') })); g.todos = g.pagos.concat(g.extras).sort((a, b) => (a.f < b.f ? -1 : 1)); extra = 0; }
    g.resta = resta; g.extra = extra;
    g.porCta = {}; for (const p of g.pagos) { const k = p.cta; (g.porCta[k] = g.porCta[k] || { imp: 0, f: [] }).imp += p.imp; g.porCta[k].f.push(F(p.f)); }
    g.cor = Object.values(g.deb).reduce((a, b) => a + b, 0); g.fal = Object.values(resta).reduce((a, b) => a + b, 0);
    g.pagTot = g.pagos.reduce((a, p) => a + p.imp, 0); g.extTot = g.extras.reduce((a, p) => a + p.imp, 0);
    g.que = g.fal > 1000 ? cols.filter((c) => (resta[c] || 0) > 1000).map((c) => c + ' ' + P(resta[c])).join(' + ') : extra > 1000 ? 'Pagado de más ' + P(extra) + ': revisar o descontar en la próxima quincena' : g.cor ? 'Al día' : 'Sin liquidación';
    tCor += g.cor; tPag += g.cor - g.fal; if (g.fal > 1000) { tFal += g.fal; nFal++; }
  }
  gente.sort((a, b) => b.fal - a.fal || b.extra - a.extra || a.nom.localeCompare(b.nom));
  PER = { gente, cols, ctas, nomCta, nomMes, de, ha, tCor, tPag, tFal };
  $('#perCor').textContent = tCor ? M(tCor) : '—'; $('#perCorS').textContent = cols.join(' · ') || 'Sin liquidaciones';
  $('#perPag').textContent = M(tPag); $('#perFal').textContent = tCor ? M(tFal) : '—'; const nMas = gente.filter((g) => g.extra > 1000).length; $('#perFalS').textContent = nFal + ' personas con saldo' + (nMas ? ' · ' + nMas + ' con pagado de más (+ ' + M(gente.reduce((a, g) => a + (g.extra > 1000 ? g.extra : 0), 0)) + ')' : '');
  $('#hPer').innerHTML = '<tr><th>Persona</th>' + cols.map((c) => `<th>${esc(c)}</th>`).join('') + '<th>Pagado total</th><th>Efectivo</th><th>Falta / a favor</th><th class="l">Qué falta</th></tr>';
  const nc = cols.length + 5;
  $('#tPer').innerHTML = gente.map((g) => `<tr><td class="l"><button type="button" class="pnom" data-pnom="${esc(g.nom)}" aria-expanded="${ABIERTOS.has(g.nom)}">${ABIERTOS.has(g.nom) ? '▾' : '▸'} ${esc(g.nom)}</button></td>${cols.map((c) => `<td>${g.deb[c] ? esc(P(g.deb[c])) : '—'}</td>`).join('')}
      <td>${g.pagTot ? esc(P(g.pagTot)) : '—'}<small>${esc(g.pagos.map((p) => F(p.f)).filter((x, i, a) => a.indexOf(x) === i).join(' · '))}${g.extTot ? ' · + ' + esc(P(g.extTot)) + ' extras/premios' : ''}</small></td>
      <td><input data-efe="${esc(g.nom)}" inputmode="numeric" value="${g.porCta.efe ? Math.round(g.porCta.efe.imp).toLocaleString('es-AR') : ''}" placeholder="0" aria-label="Efectivo pagado a ${esc(g.nom)}"></td>
      <td class="${g.fal > 1000 ? 'bad' : g.extra > 1000 ? 'warn' : 'ok'}">${g.fal > 1000 ? esc(P(g.fal)) : g.extra > 1000 ? '+ ' + esc(P(g.extra)) : '0'}</td><td class="l ${g.fal > 1000 || g.extra > 1000 ? '' : 'sub'}">${esc(g.que)}</td></tr>
    <tr class="det noimp" data-det="${esc(g.nom)}" ${ABIERTOS.has(g.nom) ? '' : 'hidden'}><td colspan="${nc}">${detallePagos(g)}</td></tr>`).join('')
    || `<tr><td colspan="${cols.length + 5}" class="vacio">Sin datos para esas fechas.</td></tr>`;
  if (gente.length) { const sum = (f) => gente.reduce((a, g) => a + f(g), 0);
    $('#tPer').insertAdjacentHTML('beforeend', `<tr style="font-weight:600"><td class="l">TOTAL</td>${cols.map((c) => `<td>${esc(P(sum((g) => g.deb[c] || 0)))}</td>`).join('')}
      <td>${esc(P(sum((g) => g.pagTot)))}</td><td>${esc(P(sum((g) => (g.porCta.efe ? g.porCta.efe.imp : 0))))}</td>
      <td class="bad">${esc(P(sum((g) => g.fal)))}</td><td></td></tr>`); }
  const sn = sinNombre.reduce((a, m) => a - n(m.importe), 0);
  $('#perSinNombre').innerHTML = sinNombre.length ? `<div class="aviso noimp">Hay ${sinNombre.length} pagos de sueldos sin nombre en el extracto (${esc(P(sn))}). Tocá cada uno para decir de quién es, o "No es de nadie" si fue una prueba:
    <div class="filtros">${sinNombre.map((m) => `<button type="button" class="x" data-asignar="${m.id}">${esc(F(m.fecha) + ' · ' + ((D.cuentas.find((c) => c.id === m.cuenta_id) || {}).nombre || '') + ' · ' + P(-m.importe))}</button>`).join('')}</div></div>` : '';
}

// ---------- PROVEEDORES ----------
function pintarConfig() {
  const qq = U.normNombre($('#cBus').value), soloF = $('#cFijos').checked;
  const f = D.ben.filter((b) => (!qq || U.normNombre(b.nombre + ' ' + (b.nombre_finnegans || '')).includes(qq)) && (!soloF || b.fijo));
  $('#tBen').innerHTML = f.map((b) => `<tr class="${b.activo ? '' : 'mut'}"><td>${esc(b.nombre)}</td><td class="l">${esc(TIPO_NOM[b.tipo])}</td><td class="l">${b.fijo ? esc(b.frecuencia === 'mensual' ? 'día ' + (b.dia_mes || '?') + ' de cada mes' : (b.frecuencia === 'quincenal' ? 'cada 2 sem. · ' : '') + DIAS[b.dia ?? 0]) : '—'}</td><td class="l">${esc(b.medio)}</td><td>${b.importe_habitual ? esc(P(b.importe_habitual)) : '—'}</td><td class="l">${esc(b.nombre_finnegans || '—')}</td><td class="l">${esc(b.cuit || '—')}</td><td><button class="x" data-ben="${b.id}">Editar</button></td></tr>`).join('');
  $('#pCobro').value = Math.round(D.param.cobro_dia || 0).toLocaleString('es-AR'); $('#pMora').value = D.param.mora_dudosa || 365;
}
function abrirBen(b) {
  benEdit = b || null; $('#dBenTit').textContent = b ? 'Editar ' + b.nombre : 'Agregar proveedor';
  $('#bnMedio').replaceChildren(...MEDIOS.map((m) => new Option(m)));
  $('#lFin').replaceChildren(...[...new Set(D.prov.map((x) => x.entidad).concat(D.hist.map((x) => x.entidad)))].sort().map((x) => new Option(x)));
  $('#bnNom').value = b ? b.nombre : ''; $('#bnTipo').value = b ? b.tipo : 'proveedor'; $('#bnMedio').value = b ? b.medio : 'transferencia';
  $('#bnFijo').checked = b ? b.fijo : false; $('#bnFrec').value = b ? b.frecuencia : 'semanal'; $('#bnDia').value = b ? b.dia ?? 0 : 0; $('#bnDiaMes').value = b ? b.dia_mes || '' : '';
  $('#bnImp').value = b && b.importe_habitual ? Math.round(b.importe_habitual).toLocaleString('es-AR') : ''; $('#bnFin').value = b ? b.nombre_finnegans || '' : '';
  $('#bnCuit').value = b ? b.cuit || '' : ''; $('#bnAlias').value = b ? b.alias_banco || '' : ''; $('#bnNotas').value = b ? b.notas || '' : ''; $('#bnActivo').checked = b ? b.activo : true;
  frecVis(); $('#dBen').showModal();
}

const $ = (s) => document.querySelector(s);
const { n } = U;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const M = (v) => (n(v) <= -50000 ? '−' : '') + '$ ' + (Math.abs(n(v)) / 1e6).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' M';
const P = (v) => (n(v) < 0 ? '−' : '') + '$ ' + Math.round(Math.abs(n(v))).toLocaleString('es-AR');
const F = (d) => (d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) : '—');
const FF = (d) => (d ? F(d) + '/' + String(d).slice(0, 4) : '—');
const num = (s) => { const t = String(s ?? '').trim().replace(/[$\s]/g, ''); if (!t) return null; const x = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/[.,](?=\d{3}(\D|$))/g, '')); return isFinite(x) ? x : null; };
const red = (v) => Math.round(v / 50000) * 50000;
const MEDIOS = ['transferencia', 'PVS', 'efectivo', 'cheque A', 'cheque B', 'echeq'];
const medios = (m) => (m && !MEDIOS.includes(m) ? [m, ...MEDIOS] : MEDIOS);
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const TIPO_NOM = { proveedor: 'Proveedor', servicio: 'Servicio', impuesto: 'Impuesto', personal: 'Personal', otro: 'Otro' };
const CAT_NOM = { cobro: 'Cobro de cliente', proveedor: 'Pago a proveedor', personal: 'Personal', impuesto: 'Impuestos', servicio: 'Servicios', banco: 'Gastos del banco', transferencia: 'Entre cuentas propias', otro_ingreso: 'Otros ingresos', otro: 'Otros egresos' };
const PROPIOS = ['30502557579', '20295914689']; // Frigorífico Jerona y la cuenta de Emi
const hoy = U.hoyISO();
// Feriados nacionales (si existe la tabla feriados, se suman los de ahí)
const FERIADOS = ['2026-12-08', '2026-12-25', '2027-01-01', '2027-02-08', '2027-02-09', '2027-03-24', '2027-03-25', '2027-03-26', '2027-04-02', '2027-05-01', '2027-05-25', '2027-06-20', '2027-07-09', '2027-12-08', '2027-12-25'];
let D = { cuentas: [], saldos: [], ben: [], pagos: [], prov: [], cli: [], hist: [], marcas: [], promesas: [], movs: [], cargas: [], param: {}, feriados: new Set(), histPropio: new Map() };
let lunes = U.lunesDe(hoy), perfil = null;

// ---------- Permisos (el módulo puede no estar todavía en config.js) ----------
const puede = (sol) => {
  if (!perfil) return false; if (perfil.rol === 'admin') return true;
  if (perfil.accesos) { if (!('tesoreria' in perfil.accesos)) return false; const s = perfil.accesos.tesoreria; return s == null || s.length === 0 || s.includes(sol); }
  return ['direccion', 'administracion'].includes(perfil.rol);
};

// ---------- Pestañas ----------
document.querySelectorAll('.tabs [data-t]').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('.tabs [data-t]').forEach((x) => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('main > section').forEach((s) => (s.hidden = s.id !== 't-' + b.dataset.t));
}));
$('#salir').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };
// ---------- Pagos fijos pasados a otra semana ----------
// Un fijo que se pasa a otra semana (o a otro mes, si es mensual) deja de contar como el fijo de su semana nueva:
// queda como pago anotado ("Pasado del 01/01") y en su fecha original queda una marca anulada, así no se vuelve a
// agregar en la semana de origen y en la nueva semana aparece también el pago habitual.
const otroPeriodo = (p, nueva) => { const b = benDe(p.beneficiario_id); return b && b.frecuencia === 'mensual' ? nueva.slice(0, 7) !== p.fecha.slice(0, 7) : U.lunesDe(nueva) !== U.lunesDe(p.fecha); };
const juntar = (a, b) => [a, b].filter(Boolean).join(' · ');
// Arreglo de los que se pasaron de semana antes de este cambio: el fijo quedó en la semana nueva
// y en la semana de origen se volvió a agregar el habitual.
let reparado = false;

// ---------- Utilidades de datos ----------
const benDe = (id) => D.ben.find((b) => b.id === id);
const nomPago = (p) => (p.beneficiario_id ? (benDe(p.beneficiario_id) || {}).nombre || '?' : p.concepto);
const provDe = (b) => b && b.nombre_finnegans ? D.prov.find((x) => U.normNombre(x.entidad) === U.normNombre(b.nombre_finnegans)) : null;
const histFinDe = (b) => b && b.nombre_finnegans ? D.hist.find((x) => U.normNombre(x.entidad) === U.normNombre(b.nombre_finnegans)) : null;
const habil = (f) => { const d = new Date(f + 'T12:00:00').getDay(); return d >= 1 && d <= 5 && !D.feriados.has(f); };
let diaHoy = null; // día que se mira en "Para pagar hoy" (con las flechas)
const habilSig = (f, paso) => { let d = U.sumarDias(f, paso); while ([0, 6].includes(new Date(d + 'T12:00:00').getDay())) d = U.sumarDias(d, paso); return d; };

// ---------- PLAN ----------
// Dos grupos, como en la planilla: lo que se paga con efectivo, PVS y cheques B, y lo que se paga por banco, echeqs y cheques A
const GRUPOS = [
  { k: 'g1', n: 'Efectivo + PVS + cheques B', c: 'Efect. · PVS · ch. B', medio: (t) => t === 'efectivo' || t === 'pvs' || t === 'cheque b', cta: (c) => c.formato === 'pvs' || c.tipo === 'efectivo' || (c.tipo === 'cheques' && / b$/i.test(c.nombre)) },
  { k: 'g2', n: 'Transf. + echeqs + cheques A', c: 'Transf. · echeq · ch. A', medio: (t) => !/mercader/.test(t) && !(t === 'efectivo' || t === 'pvs' || t === 'cheque b'), cta: (c) => ['santander', 'provincia'].includes(c.formato) || (c.tipo === 'cheques' && !/ b$/i.test(c.nombre)) },
];
const grupoDe = (m) => { const t = U.normNombre(m || ''); return /mercader/.test(t) ? 'mer' : GRUPOS.find((g) => g.medio(t)).k; };
// ---------- Recomendaciones: lista fija de proveedores y cómo se le paga a cada uno ----------
// Se guarda en tes_param: rec_<id del proveedor> = 0 automático, 1 boleta más vieja, 2 a cuenta, 3 promedio
const MODOS = ['Automático', 'Boleta más vieja', 'A cuenta (lo entregado)', 'Promedio semanal'];
const enRec = (b) => b && ('rec_' + b.id) in D.param;
document.addEventListener('change', (e) => { const id = e.target.dataset.recmodo; if (id) recPoner(benDe(Number(id)), Number(e.target.value)); });
document.addEventListener('click', async (e) => { const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.recquitar) { const b = benDe(Number(d.recquitar)); const r = await sb.from('tes_param').delete().eq('clave', 'rec_' + b.id); if (r.error) return alerta(r.error); delete D.param['rec_' + b.id]; pintarPlan(); }
  else if (d.recsiempre) { const b = await benPorNombre(d.recsiempre, d.recsiempre); if (b) recPoner(b, 0); }
  else if (d.recplan) { const b = benDe(Number(d.recplan)), s = sugerido(b); const fin = U.sumarDias(lunes, 4);
    let f = b.fijo && b.frecuencia === 'semanal' ? U.sumarDias(lunes, b.dia || 0) : (hoy >= lunes && hoy <= fin ? hoy : lunes); if (f < hoy && hoy <= fin) f = hoy;
    const dup = yaAnotado(b.id, f); if (dup && !confirm(avisoDuplicado(b.nombre, dup))) return;
    const r = await sb.from('tes_pagos').insert({ fecha: f, beneficiario_id: b.id, tipo: b.tipo, importe: s ? s.v : null, medio: b.medio || 'transferencia', origen: 'manual', comentario: s ? 'Recomendado: ' + s.txt : null });
    if (r.error) return alerta(r.error); cargar(); }
});
document.addEventListener('change', (e) => { const d = e.target.dataset;
  if (d.mdia) { const v = Math.round(num(e.target.value) || 0); if (v < 1 || v > 31) return alerta('El día tiene que ser de 1 a 31'); guardarMensual(Number(d.mdia), { dia_mes: v }); }
  else if (d.mimp) guardarMensual(Number(d.mimp), { importe_habitual: num(e.target.value) });
  else if (d.mmed) guardarMensual(Number(d.mmed), { medio: e.target.value });
});
document.addEventListener('click', async (e) => { const b = e.target.closest('[data-mquitar]'); if (!b) return;
  const be = benDe(Number(b.dataset.mquitar)); if (!be || !confirm('¿Dejar de agregar "' + be.nombre + '" todos los meses? Los pagos ya anotados quedan.')) return;
  const { error } = await sb.from('tes_beneficiarios').update({ fijo: false }).eq('id', be.id); if (error) return alerta(error); be.fijo = false; pintarMensuales(); });
let RECS = null;
document.addEventListener('change', async (e) => {
  const t = e.target, id = (k) => Number(t.dataset[k]);
  if (t.dataset.imp) return upd(id('imp'), { importe: num(t.value) });
  if (t.dataset.med) return upd(id('med'), { medio: t.value });
  if (t.dataset.dia) { if (t.value === 'otro') return abrirPago(D.pagos.find((p) => p.id === id('dia'))); return cambiarFecha(D.pagos.find((p) => p.id === id('dia')), t.value); }
  if (t.id === 'cobroDia') { const v = num(t.value) || 0; const { error } = await sb.from('tes_param').upsert({ clave: 'cobro_dia', valor: v }); if (error) return alerta(error); D.param.cobro_dia = v; return todo(); }
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.pagar) { const p = D.pagos.find((x) => x.id == d.pagar); const val = p.importe ?? (RECS && RECS.rec.get(p.id)) ?? null; return upd(p.id, { estado: 'pagado', importe: p.importe ?? val, importe_pagado: val, fecha_pagado: hoy }); }
  if (d.despagar) return upd(Number(d.despagar), { estado: 'planeado', importe_pagado: null, fecha_pagado: null, movimiento_id: null });
  if (d.anular) return upd(Number(d.anular), { estado: 'anulado' });
  if (d.usar) { const id = Number(d.usar); return upd(id, { importe: RECS.rec.get(id) }); }
  if (d.mover) return cambiarFecha(D.pagos.find((x) => x.id === Number(d.mover)), d.a, { origen: 'arrastre' });
  if (d.editar) return abrirPago(D.pagos.find((p) => p.id == d.editar));
  if (d.nuevo) return abrirPago(null, d.nuevo);
  if (d.agregarprov) { const b0 = D.ben.find((x) => x.nombre_finnegans && U.normNombre(x.nombre_finnegans) === U.normNombre(d.agregarprov)); return abrirPago(null, hoy >= lunes && hoy <= U.sumarDias(lunes, 4) ? hoy : lunes, b0 ? b0.nombre : d.agregarprov, b0 ? null : d.agregarprov); }
  if (d.llamar) return abrirPromesa(d.llamar);
  if (d.prom) { const { error } = await sb.from('tes_promesas').update({ estado: d.est }).eq('id', d.prom); if (error) return alerta(error); D.promesas.find((p) => p.id == d.prom).estado = d.est; return todo(); }
  if (d.volver) { const { error } = await sb.from('tes_clientes_marca').delete().eq('cliente', d.volver); if (error) return alerta(error); D.marcas = D.marcas.filter((m) => m.cliente !== d.volver); return todo(); }
  if (d.ben) return abrirBen(D.ben.find((x) => x.id == d.ben));
  if (d.asignar) return asignarMov(Number(d.asignar));
});
$('#semAnt').onclick = () => { lunes = U.sumarDias(lunes, -7); cargar(); };
$('#semSig').onclick = () => { lunes = U.sumarDias(lunes, 7); cargar(); };
$('#semHoy').onclick = () => { lunes = U.lunesDe(hoy); cargar(); };
$('#armar').onclick = async () => { const { data, error } = await sb.rpc('tes_armar_semana', { p_lunes: lunes }); if (error) return alerta(error); $('#sub').textContent = data + ' pagos fijos agregados.'; cargar(); };
$('#aceptarRec').onclick = async () => { for (const [id, v] of RECS.rec) { const p = D.pagos.find((x) => x.id === id); if (p && p.importe == null) { const { error } = await sb.from('tes_pagos').update({ importe: v }).eq('id', id); if (!error) p.importe = v; } } todo(); };
combo($('#recNuevo'));
$('#recAgregar').onclick = async () => { const v = $('#recNuevo').value.trim(); if (!v) return; const b = await benPorNombre(v); if (b) { $('#recNuevo').value = ''; recPoner(b, 0); } };
$('#hAnt').onclick = () => { diaHoy = habilSig(diaHoy || hoy, -1); pintarHoy(); };
$('#hSig').onclick = () => { diaHoy = habilSig(diaHoy || hoy, 1); pintarHoy(); };
$('#hVolver').onclick = () => { diaHoy = hoy; pintarHoy(); };
$('#nuevoMens').onclick = () => { abrirBen(null); $('#bnTipo').value = 'servicio'; $('#bnFijo').checked = true; $('#bnFrec').value = 'mensual'; frecVis(); $('#dBenTit').textContent = 'Agregar pago mensual'; };
$('#nuevoPago').onclick = () => abrirPago(null, hoy >= lunes && hoy <= U.sumarDias(lunes, 4) ? hoy : lunes);

// ---------- Diálogo de pago ----------
let pagoEdit = null, asignando = null;
$('#pgBen').oninput = notaBen; $('#pgFecha').onchange = notaBen;
$('#dPago').onclose = async () => {
  if ($('#dPago').returnValue !== 'ok') { asignando = null; return; }
  const nom = $('#pgBen').value.trim(); if (!nom) return;
  let b = D.ben.find((x) => U.normNombre(x.nombre) === U.normNombre(nom));
  if (!b) { const { data, error } = await sb.from('tes_beneficiarios').insert({ nombre: nom, tipo: $('#pgTipo').value, medio: $('#pgMedio').value, nombre_finnegans: $('#pgBen').dataset.fin || null }).select().single(); if (error) return alerta(error); b = data; D.ben.push(b); }
  if (!asignando) { const dup = yaAnotado(b.id, $('#pgFecha').value, pagoEdit && pagoEdit.id); if (dup && !confirm(avisoDuplicado(b.nombre, dup))) { asignando = null; return; } }
  const imp = num($('#pgImp').value), pagado = $('#pgPagado').checked;
  const row = { fecha: $('#pgFecha').value, beneficiario_id: b.id, tipo: $('#pgTipo').value, importe: imp, medio: $('#pgMedio').value, comentario: $('#pgCom').value.trim() || null,
    estado: pagado ? 'pagado' : 'planeado', importe_pagado: pagado ? imp : null, fecha_pagado: pagado ? (pagoEdit && pagoEdit.fecha_pagado) || $('#pgFecha').value : null };
  const m = asignando; asignando = null;
  if (m) { row.movimiento_id = m.id; row.fecha_pagado = m.fecha; }
  const pasado = pagoEdit && pagoEdit.origen === 'fijo' && row.fecha !== pagoEdit.fecha && otroPeriodo(pagoEdit, row.fecha) ? { ...pagoEdit } : null;
  if (pasado) { row.origen = 'manual'; row.comentario = juntar('Pasado del ' + F(pasado.fecha), row.comentario); }
  const r = pagoEdit ? await sb.from('tes_pagos').update(row).eq('id', pagoEdit.id).select().single() : await sb.from('tes_pagos').insert({ ...row, origen: m ? 'extracto' : 'manual' }).select().single();
  if (r.error) return alerta(r.error);
  if (pasado) await marcaFijo(pasado, row.fecha);
  if (m) { // el egreso queda unido al pago, y el CUIT o el nombre del extracto quedan guardados para la próxima
    const cambios = {}; if (m.cuit && !b.cuit) cambios.cuit = m.cuit; else if (!m.cuit && m.contraparte && !b.alias_banco) cambios.alias_banco = m.contraparte;
    if (Object.keys(cambios).length) await sb.from('tes_beneficiarios').update(cambios).eq('id', b.id);
    await sb.from('tes_movimientos').update({ beneficiario_id: b.id, pago_id: r.data.id, categoria: b.tipo }).eq('id', m.id);
  }
  cargar();
};

// ---------- Promesas ----------
let promCli = null;
$('#dProm').onclose = async () => {
  const rv = $('#dProm').returnValue;
  if (rv === 'ok') { const { error } = await sb.from('tes_promesas').insert({ cliente: promCli, fecha: $('#prFecha').value || null, importe: num($('#prImp').value), nota: $('#prNota').value.trim() || null }); if (error) return alerta(error); }
  else if (rv === 'nollamar') { const { error } = await sb.from('tes_clientes_marca').upsert({ cliente: promCli, marca: 'no_llamar', nota: $('#prNota').value.trim() || null }); if (error) return alerta(error); }
  else return; cargar();
};
$('#sGuardar').onclick = async () => { const v = num($('#sSaldo').value); if (v == null) return; const { error } = await sb.from('tes_saldos').upsert({ cuenta_id: Number($('#sCuenta').value), fecha: hoy, saldo: v, origen: 'manual', cargado_en: new Date().toISOString() }, { onConflict: 'cuenta_id,fecha' }); if (error) return alerta(error); $('#sSaldo').value = ''; cargar(); };

// ---------- BANCO: lectura de extractos ----------
let lote = [];
const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const pad = (x) => String(x).padStart(2, '0');
const importeAR = (v) => { if (typeof v === 'number') return v; const s = String(v || '').trim(); if (!s) return null; const neg = /^\(.*\)$/.test(s) || s.startsWith('-'); let t = s.replace(/[()\s$-]/g, '');
  t = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d+\.\d{1,2}$/.test(t) ? t : t.replace(/\./g, ''); // "1.234,56" o "1234.56"
  const x = Number(t); return t && isFinite(x) ? (neg ? -x : x) : null; };
const cuitDe = (t) => { const m = String(t).match(/(?:^|\D)((?:20|23|24|27|30|33|34)\d{9})(?:\D|$)/); return m ? m[1] : null; };
$('#archivos').onchange = (e) => { leerArchivos([...e.target.files]); e.target.value = ''; };
const drop = $('#drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('sobre'); });
drop.addEventListener('dragleave', () => drop.classList.remove('sobre'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('sobre'); leerArchivos([...e.dataTransfer.files]); });
$('#importar').onclick = async () => {
  $('#importar').disabled = true; const res = [];
  for (const a of lote.filter((x) => !x.error && x.cuenta && x.filas.length)) {
    let nuevas = 0, rep = 0, marc = 0, err = null, compl = 0;
    // PVS: la misma transferencia puede venir en el extracto completo y en "Transferencias enviadas" (se reconoce por el número de transacción)
    if (a.filas.some((f) => f.tx)) {
      const yaTx = new Map(); for (const m of D.movs) if (m.cuenta_id === a.cuenta.id) { const t = (m.descripcion.match(/\(tx (\d+)\)/) || [])[1]; if (t) yaTx.set(t, m); }
      const quedan = [];
      for (const f of a.filas) {
        const m = f.tx && yaTx.get(f.tx);
        if (!m || m.huella === f.huella) { quedan.push(f); continue; }
        rep++;
        if (f.cuit && !m.cuit) { // completa el CUIT y el titular que el extracto completo no trae
          const cambios = { cuit: f.cuit, contraparte: m.contraparte || f.contraparte };
          const b = !m.beneficiario_id && D.ben.find((x) => x.cuit === f.cuit); if (b) Object.assign(cambios, { beneficiario_id: b.id, categoria: b.tipo });
          const r = await sb.from('tes_movimientos').update(cambios).eq('id', m.id); if (!r.error) compl++;
        }
      }
      a.filas = quedan;
    }
    if (!a.filas.length) { res.push(a.cuenta.nombre + ': 0 nuevos, ' + rep + ' ya estaban' + (compl ? ', a ' + compl + ' se les completó el CUIT' : '')); continue; }
    for (let i = 0; i < a.filas.length; i += 3000) {
      const ult = i + 3000 >= a.filas.length;
      const { data, error } = await sb.rpc('tes_cargar_extracto', { p_cuenta: a.cuenta.id, p_archivo: a.nombre, p_filas: a.filas.slice(i, i + 3000), p_saldo: ult ? a.saldoFin : null, p_fecha_saldo: ult ? a.fechaSaldo : null });
      if (error) { err = error.message; break; }
      nuevas += data.nuevas; rep += data.repetidas; marc += data.pagos_marcados || 0;
    }
    res.push(a.cuenta.nombre + ': ' + (err ? 'error ' + err : nuevas + ' nuevos, ' + rep + ' ya estaban' + (compl ? ', a ' + compl + ' se les completó el CUIT' : '') + (marc ? ', ' + marc + ' pagos del plan marcados' : '')));
  }
  lote = []; pintarLote(); $('#estado').textContent = res.join(' · '); cargar();
};
['#bCuenta', '#bCat', '#bDesde', '#bSin'].forEach((s) => ($(s).onchange = filtrarMov)); $('#bBus').oninput = filtrarMov;
// Asignar un egreso a un beneficiario: guarda su CUIT o alias y lo une con un pago planeado de esos días
const IGNORAR = 'No es un pago (ignorar)';
// Nombres para elegir: proveedores y personas cargadas, más las personas de los archivos del contador (RRHH)
let NOMBRES_RRHH = null;
const esIgnorado = (b) => b && U.normNombre(b.nombre) === U.normNombre(IGNORAR);
let asMov = null;
$('#dAsig').onclose = async () => {
  const rv = $('#dAsig').returnValue, m = asMov; asMov = null; if (!m || (rv !== 'ok' && rv !== 'ignorar')) return;
  const nom = rv === 'ignorar' ? IGNORAR : $('#asNom').value.trim(); if (!nom) return;
  const tipo = rv === 'ignorar' ? 'otro' : $('#asTipo').value;
  let b = D.ben.find((x) => U.normNombre(x.nombre) === U.normNombre(nom));
  if (!b) { const r = await sb.from('tes_beneficiarios').insert({ nombre: nom, tipo, medio: 'transferencia', fijo: false }).select().single(); if (r.error) return alerta(r.error); b = r.data; D.ben.push(b); }
  const rec = rv === 'ok' && $('#asRec').checked;
  if (rec) { const c = {}; if (m.cuit && !b.cuit) c.cuit = m.cuit; else if (!m.cuit && m.contraparte && !b.alias_banco) c.alias_banco = m.contraparte;
    if (Object.keys(c).length) { const r = await sb.from('tes_beneficiarios').update(c).eq('id', b.id); if (r.error) return alerta(r.error); } }
  // Este movimiento y, si se recuerda, los demás sin asignar con el mismo CUIT o el mismo nombre
  const ids = [m.id].concat(rec ? D.movs.filter((x) => x.id !== m.id && !x.beneficiario_id && x.importe < 0 && ((m.cuit && x.cuit === m.cuit) || (!m.cuit && m.contraparte && x.contraparte === m.contraparte))).map((x) => x.id) : []);
  const cat = rv === 'ignorar' ? 'otro' : tipo;
  for (let i = 0; i < ids.length; i += 200) { const r = await sb.from('tes_movimientos').update({ beneficiario_id: b.id, categoria: cat }).in('id', ids.slice(i, i + 200)); if (r.error) return alerta(r.error); }
  // Si había un pago planeado para ese proveedor en esos días, queda marcado como pagado
  if (rv === 'ok') { const p = D.pagos.find((x) => x.beneficiario_id === b.id && x.estado === 'planeado' && Math.abs(U.dias(x.fecha, m.fecha)) <= 6);
    if (p) { await sb.from('tes_pagos').update({ estado: 'pagado', importe_pagado: -m.importe, fecha_pagado: m.fecha, movimiento_id: m.id }).eq('id', p.id); await sb.from('tes_movimientos').update({ pago_id: p.id }).eq('id', m.id); } }
  $('#sub').textContent = ids.length > 1 ? 'Asignados ' + ids.length + ' movimientos a ' + nom + '.' : 'Asignado a ' + nom + '.';
  await cargar();
};
$('#saBus').oninput = pintarSinAsignar;
// Deshacer una carga de extracto: borra sus movimientos y vuelve a "planeado" los pagos que se habían marcado con ellos
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-deshacer]'); if (!b) return;
  const c = D.cargas.find((x) => x.id == b.dataset.deshacer); if (!c) return;
  const cta = (D.cuentas.find((x) => x.id === c.cuenta_id) || {}).nombre || '';
  if (!confirm('¿Borrar los ' + n(c.nuevas) + ' movimientos que cargó "' + (c.archivo || '') + '" en ' + cta + '? No se puede deshacer.')) return;
  const r1 = await sb.from('tes_movimientos').select('id').eq('carga_id', c.id); if (r1.error) return alerta(r1.error);
  const ids = (r1.data || []).map((x) => x.id);
  for (let i = 0; i < ids.length; i += 200) {
    const parte = ids.slice(i, i + 200);
    const r2 = await sb.from('tes_pagos').update({ estado: 'planeado', importe_pagado: null, fecha_pagado: null, movimiento_id: null }).in('movimiento_id', parte).neq('origen', 'extracto'); if (r2.error) return alerta(r2.error);
    await sb.from('tes_pagos').update({ estado: 'anulado', movimiento_id: null }).in('movimiento_id', parte).eq('origen', 'extracto');
    await sb.from('tes_movimientos').update({ pago_id: null }).in('id', parte);
    const r3 = await sb.from('tes_movimientos').delete().in('id', parte); if (r3.error) return alerta(r3.error);
  }
  await sb.from('tes_cargas').delete().eq('id', c.id);
  await cargar(); $('#sub').textContent = 'Carga deshecha: se borraron ' + ids.length + ' movimientos de ' + cta + '.';
}); $('#saTipo').onchange = pintarSinAsignar;
// ---------- PERSONAL ----------
// A estas personas se les cuenta solo lo que manda el contador: lo pagado de más no se muestra (Ana: el extra lo arregla Nicolás aparte).
const SIN_EXCEDENTE = ['ana cistaro'];
const toks = (t) => U.normNombre(t).replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !['del', 'los', 'las', 'var', 'varios'].includes(w));
// ¿Cuántas palabras del nombre coinciden? Los extractos cortan los nombres ("portillo guillermo dami"), así que vale el comienzo de la palabra
const coincid = (a, b) => a.filter((x) => b.some((y) => x === y || (x.length >= 4 && y.length >= 4 && (x.startsWith(y) || y.startsWith(x))))).length;
const etiqueta = (x) => x.tipo === 'sac' ? 'SAC' : x.tipo === 'quincena' ? (String(x.periodo).slice(8, 10) === '01' ? '1ª quincena' : '2ª quincena') : x.tipo === 'vacaciones' ? 'Vacaciones' : x.tipo === 'plan' ? 'Anotado en el plan' : x.tipo;
const ABIERTOS = new Set();
const CLASES = ['Horas extra', 'Premio', 'Otro (no es sueldo)'];
const claseDe = (p) => (p && /^No sueldo: /.test(p.comentario || '') ? p.comentario.slice(11) : null);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pnom]'); if (!b) return; const nom = b.dataset.pnom;
  if (ABIERTOS.has(nom)) ABIERTOS.delete(nom); else ABIERTOS.add(nom);
  const fila = [...document.querySelectorAll('#tPer tr.det')].find((t) => t.dataset.det === nom); if (fila) fila.hidden = !ABIERTOS.has(nom);
  b.textContent = (ABIERTOS.has(nom) ? '▾ ' : '▸ ') + nom; b.setAttribute('aria-expanded', ABIERTOS.has(nom));
});
document.addEventListener('change', async (e) => {
  const v = e.target.dataset.clase; if (v == null || !PER) return;
  const [mid, pid, nom] = v.split('|'); const clase = e.target.value, com = clase ? 'No sueldo: ' + clase : null;
  e.target.disabled = true;
  let r;
  if (pid) r = await sb.from('tes_pagos').update({ comentario: com }).eq('id', Number(pid));
  else if (clase && mid) {
    const m = D.movs.find((x) => x.id === Number(mid)); if (!m) return;
    const cu = D.cuentas.find((c) => c.id === m.cuenta_id) || {};
    r = await sb.from('tes_pagos').insert({ fecha: m.fecha, beneficiario_id: m.beneficiario_id || null, concepto: m.beneficiario_id ? null : nom, tipo: 'personal', importe: -m.importe, importe_pagado: -m.importe,
      fecha_pagado: m.fecha, medio: cu.formato === 'santander_cu' ? 'Emi' : cu.nombre || 'transferencia', cuenta_id: m.cuenta_id, estado: 'pagado', origen: 'extracto', movimiento_id: m.id, comentario: com });
  } else { e.target.disabled = false; return; }
  if (r && r.error) { e.target.disabled = false; return alerta(r.error); }
  ABIERTOS.add(nom); await cargar(); await pintarPersonal();
});
let guardandoEfe = false, PER = null;
// Efectivo: lo escrito es el total en efectivo de esas fechas; se anota la diferencia como pago en efectivo de hoy
document.addEventListener('change', async (e) => {
  const k = e.target.dataset.efe; if (k == null || !PER || guardandoEfe) return;
  const g = PER.gente.find((x) => x.nom === k); if (!g) return; const antes = g.porCta.efe ? g.porCta.efe.imp : 0, dif = (num(e.target.value) || 0) - antes;
  if (Math.abs(dif) < 1) return;
  let b = D.ben.find((x) => U.normNombre(x.nombre) === U.normNombre(g.nom));
  if (!b) { const r = await sb.from('tes_beneficiarios').insert({ nombre: g.nom, tipo: 'personal', medio: 'efectivo' }).select().single(); if (r.error) return alerta(r.error); b = r.data; D.ben.push(b); }
  const f = hoy > PER.ha ? PER.ha : hoy;
  guardandoEfe = true;
  try { const { error } = await sb.from('tes_pagos').insert({ fecha: f, beneficiario_id: b.id, tipo: 'personal', importe: dif, importe_pagado: dif, fecha_pagado: f, medio: 'efectivo', estado: 'pagado', origen: 'manual', comentario: 'Efectivo cargado en Personal' });
    if (error) return alerta(error); await cargar(); await pintarPersonal(); } finally { guardandoEfe = false; }
});
$('#perExcel').onclick = async () => {
  if (!PER) return; await leerLibreria();
  const { gente, cols } = PER;
  // Una hoja para imprimir: nombre, lo que hay que pagar, lo pagado, lo que se debe y a qué corresponde
  const enc = ['Nombre', ...cols, 'Total a pagar', 'Pagado total', 'Debe', 'Pagado de más', 'Corresponde a', 'Extras y premios (aparte)'];
  const filas = gente.map((g) => [g.nom, ...cols.map((c) => Math.round(g.deb[c] || 0)), Math.round(g.cor), Math.round(g.pagTot), Math.round(g.fal > 1000 ? g.fal : 0), Math.round(g.extra > 1000 ? g.extra : 0), g.que, Math.round(g.extTot || 0)]);
  const sum = (f) => Math.round(gente.reduce((a, g) => a + f(g), 0));
  const tot = ['TOTAL', ...cols.map((c) => sum((g) => g.deb[c] || 0)), sum((g) => g.cor), sum((g) => g.pagTot), sum((g) => (g.fal > 1000 ? g.fal : 0)), sum((g) => (g.extra > 1000 ? g.extra : 0)), '', sum((g) => g.extTot || 0)];
  const ws = XLSX.utils.aoa_to_sheet([['Personal: liquidaciones de ' + PER.nomMes + ' · pagos del ' + FF(PER.de) + ' al ' + FF(PER.ha)], [], enc, ...filas, tot]);
  ws['!cols'] = enc.map((h, i) => ({ wch: i === 0 ? 28 : h === 'Corresponde a' ? 40 : /Extras/.test(h) ? 16 : 13 }));
  for (const ref of Object.keys(ws)) if (ref[0] !== '!' && typeof ws[ref].v === 'number') ws[ref].z = '#,##0';
  ws['!margins'] = { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Personal');
  XLSX.writeFile(wb, 'Personal ' + PER.nomMes + '.xlsx');
};
$('#perImprimir').onclick = () => { document.body.classList.add('imp-per'); setTimeout(() => { window.print(); document.body.classList.remove('imp-per'); }, 50); };
$('#perMes').onchange = () => { $('#perDesde').value = ''; pintarPersonal(); };
$('#perDesde').onchange = pintarPersonal; $('#perHasta').onchange = pintarPersonal;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-efectivo]'); if (!b) return;
  abrirPago(null, hoy, b.dataset.efectivo); $('#pgTipo').value = 'personal'; $('#pgMedio').value = 'efectivo'; $('#pgPagado').checked = true; });
$('#cBus').oninput = pintarConfig; $('#cFijos').onchange = pintarConfig;
let benEdit = null;
const frecVis = () => { const m = $('#bnFrec').value === 'mensual'; $('#bnDiaL').hidden = m; $('#bnDiaMesL').hidden = !m; };
$('#bnFrec').onchange = frecVis;
$('#nuevoBen').onclick = () => abrirBen(null);
$('#dBen').onclose = async () => {
  if ($('#dBen').returnValue !== 'ok') return;
  const row = { nombre: $('#bnNom').value.trim(), tipo: $('#bnTipo').value, medio: $('#bnMedio').value, fijo: $('#bnFijo').checked, frecuencia: $('#bnFrec').value,
    dia: Number($('#bnDia').value), dia_mes: num($('#bnDiaMes').value), importe_habitual: num($('#bnImp').value), nombre_finnegans: $('#bnFin').value.trim() || null,
    cuit: $('#bnCuit').value.replace(/\D/g, '') || null, alias_banco: $('#bnAlias').value.trim() || null, notas: $('#bnNotas').value.trim() || null, activo: $('#bnActivo').checked };
  if (!row.nombre) return;
  const r = benEdit ? await sb.from('tes_beneficiarios').update(row).eq('id', benEdit.id) : await sb.from('tes_beneficiarios').insert(row);
  if (r.error) return alerta(r.error); cargar();
};
$('#pGuardar').onclick = async () => {
  const v = [['cobro_dia', num($('#pCobro').value)], ['mora_dudosa', num($('#pMora').value)]].filter((x) => x[1] != null);
  for (const [clave, valor] of v) { const { error } = await sb.from('tes_param').upsert({ clave, valor }); if (error) return ($('#pRes').textContent = error.message); D.param[clave] = valor; }
  $('#pRes').textContent = 'Guardado.'; todo();
};

combo($('#asNom'), (v) => { const b = D.ben.find((x) => U.normNombre(x.nombre) === U.normNombre(v)); $('#asTipo').value = b ? b.tipo : 'personal'; });
combo($('#pgBen'), () => notaBen());

// ---------- Inicio ----------
(async () => {
  const s = await sesion();
  if (!s || !s.perfil || s.perfil.activo === false || s.perfil.debe_cambiar_clave) { (EMBEBIDO ? window.top : window).location.href = 'index.html'; return; }
  perfil = s.perfil;
  if (!['hoy', 'plan', 'mes', 'banco', 'personal', 'config'].some(puede)) { $('#sub').textContent = 'Tu perfil no tiene acceso a Tesorería. Se habilita en Configuración → Usuarios → Perfiles y accesos.'; return; }
  document.querySelectorAll('.tabs [data-t]').forEach((b) => { const sol = b.dataset.t === 'mes' ? 'plan' : b.dataset.t; if (!puede(sol)) b.hidden = true; });
  const ab = [...document.querySelectorAll('.tabs [data-t]')].find((b) => !b.hidden); if (ab && document.querySelector('.tabs [aria-selected=true]').hidden) ab.click();
  try { await cargar(); } catch (e) { $('#sub').textContent = 'No se pudieron leer los datos: ' + (e.message || e); }
})();

