// Utilidades compartidas de los paneles: formatos, lectura de datos, tablas y cálculos
(function (root) {
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const n = (v) => { const x = Number(v); return isFinite(x) ? x : 0; };
  const fmt = {
    pesos: (v) => (n(v) < 0 ? '−$ ' : '$ ') + Math.round(Math.abs(n(v))).toLocaleString('es-AR'),
    millones: (v) => {
      const x = n(v), a = Math.abs(x), s = x < 0 ? '−' : '';
      if (a >= 1e9) return s + '$ ' + (a / 1e9).toLocaleString('es-AR', { maximumFractionDigits: 2 }) + ' mil M';
      if (a >= 1e6) return s + '$ ' + (a / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M';
      return s + '$ ' + Math.round(a).toLocaleString('es-AR');
    },
    corto: (v) => { const x = n(v), a = Math.abs(x), s = x < 0 ? '−' : ''; return s + (a >= 1e9 ? (a / 1e9).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' mil M' : a >= 1e6 ? Math.round(a / 1e6).toLocaleString('es-AR') + ' M' : Math.round(a).toLocaleString('es-AR')); },
    pct: (v) => (n(v) * 100).toLocaleString('es-AR', { maximumFractionDigits: 0 }) + '%',
    var: (v) => (n(v) > 0 ? '+' : '') + (n(v) * 100).toLocaleString('es-AR', { maximumFractionDigits: 0 }) + '%',
    fecha: (d) => (d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) + '/' + String(d).slice(0, 4) : '—'),
    mes: (m) => MESES[+String(m).slice(5, 7) - 1] + ' ' + String(m).slice(2, 4),
    fechaHora: (t) => { if (!t) return '—'; const d = new Date(t); return d.toLocaleDateString('es-AR') + ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); },
  };
  const pad = (x) => String(x).padStart(2, '0');
  const hoyISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 864e5);
  const diasDelMes = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();

  // Trae todas las filas de una consulta, de a 1000 (límite de Supabase por pedido)
  async function traerTodo(armar) {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await armar().range(i, i + 999);
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  }

  // Dibuja filas en un <tbody>. cols: [{k, f?, cls?, l?}]
  function tabla(tbody, filas, cols, vacio) {
    tbody.replaceChildren();
    if (!filas.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = cols.length; td.className = 'vacio'; td.textContent = vacio || 'Sin datos'; tr.append(td); tbody.append(tr); return; }
    for (const r of filas) {
      const tr = document.createElement('tr');
      for (const c of cols) {
        const td = document.createElement('td'); const v = typeof c.k === 'function' ? c.k(r) : r[c.k];
        td.textContent = c.f ? c.f(v, r) : (v ?? '—');
        if (c.l) td.className = 'l';
        const k = c.cls && c.cls(v, r); if (k) td.classList.add(k);
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  const TRAMOS = [['d0_30', '0 a 30', 30], ['d31_60', '31 a 60', 60], ['d61_90', '61 a 90', 90], ['d91_180', '91 a 180', 180], ['d180', 'Más de 180', Infinity]];
  const tramoDe = (d) => TRAMOS.find((t) => d <= t[2])[0];
  function fifo(filas, saldo, signo, corte) {
    const out = Object.fromEntries(TRAMOS.map((t) => [t[0], 0])); let resto = saldo;
    for (const r of [...filas].sort((a, b) => (a.fecha < b.fecha ? 1 : -1))) {
      const v = n(r.importe) * signo; if (v <= 0) continue;
      const a = Math.min(v, resto); out[tramoDe(dias(r.fecha, corte))] += a; resto -= a;
      if (resto <= 0.005) break;
    }
    if (resto > 0.005) out.d180 += resto;
    return out;
  }
  const moda = (arr) => { const c = {}; let best = null; for (const x of arr) if (x) { c[x] = (c[x] || 0) + 1; if (!best || c[x] > c[best]) best = x; } return best; };
  // Nombre para comparar: sin acentos, minúsculas y un solo espacio
  const normNombre = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  // ---------- Personal ----------
  // Finnegans tiene a los empleados como clientes. Es empleado quien tiene movimientos en estas cuentas de la cuenta corriente.
  const CUENTAS_PERSONAL = ['Sueldos a Pagar', 'Indemnizaciones a pagar'];
  const esCuentaPersonal = (c) => CUENTAS_PERSONAL.some((x) => String(c || '').toLowerCase().startsWith(x.toLowerCase()));
  const esIndemnizacion = (c) => String(c || '').toLowerCase().startsWith('indemnizaciones');
  // La misma persona cargada con otro nombre en Finnegans: nombre normalizado → nombre a mostrar
  const ALIAS_PERSONAL = { 'miguel otazu': 'Miguel Angel Otazua' };
  const nombrePersonal = (e) => ALIAS_PERSONAL[normNombre(e)] || String(e || '').replace(/\s+/g, ' ').trim();
  const DIAS_SIN_PAGO = 45; // sin pagos en estos días → "Sin pagos recientes"

  // movs: movimientos de la cuenta corriente de las entidades del personal (todas sus cuentas).
  // comp: renglones de la composición de saldos de esas entidades. ref: fecha de referencia (hoy).
  function analizarPersonal(movs, comp, ref) {
    const mesRef = ref.slice(0, 7);
    const mesesAtras = (k) => { const d = new Date(+mesRef.slice(0, 4), +mesRef.slice(5, 7) - 1 - k, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
    const mAnt = mesesAtras(1), m3 = [1, 2, 3].map(mesesAtras), desde12 = mesesAtras(11);
    const per = new Map(), serie = new Map();
    const P = (e) => { const k = nombrePersonal(e); if (!per.has(k)) per.set(k, { empleado: k, entidades: new Set(), meses: new Map(), ult_pago: '', mercaderia: 0, ultima_compra: '' }); const p = per.get(k); p.entidades.add(e); return p; };
    for (const r of movs) {
      const p = P(r.entidad), mes = String(r.fecha).slice(0, 7);
      if (esCuentaPersonal(r.cuenta)) {
        if (!p.meses.has(mes)) p.meses.set(mes, { mes, pagado: 0, indemnizacion: 0, cargado: 0 });
        const m = p.meses.get(mes), debe = n(r.debe), haber = n(r.haber);
        if (debe > 0) { if (esIndemnizacion(r.cuenta)) m.indemnizacion += debe; else m.pagado += debe; if (r.fecha > p.ult_pago) p.ult_pago = r.fecha; }
        m.cargado += haber;
        if (!serie.has(mes)) serie.set(mes, { mes, pagado: 0, indemnizacion: 0 });
        const s = serie.get(mes); if (debe > 0) { if (esIndemnizacion(r.cuenta)) s.indemnizacion += debe; else s.pagado += debe; }
      } else if (r.clase === 'venta' && r.fecha > p.ultima_compra) p.ultima_compra = r.fecha;
    }
    // Mercadería sin pagar: lo pendiente del lado clientes en la composición de saldos
    for (const r of comp) if (r.lado === 'C') P(r.entidad).mercaderia += n(r.importe);
    const filas = [...per.values()].map((p) => {
      const g = (mes, k) => (p.meses.get(mes) || {})[k] || 0;
      const meses = [...p.meses.values()].sort((a, b) => (a.mes < b.mes ? 1 : -1));
      const indem12 = meses.filter((m) => m.mes >= desde12).reduce((s, m) => s + m.indemnizacion, 0);
      const cargado12 = meses.filter((m) => m.mes >= desde12).reduce((s, m) => s + m.cargado, 0);
      const activo = p.ult_pago && dias(p.ult_pago, ref) <= DIAS_SIN_PAGO;
      return { empleado: p.empleado, entidades: [...p.entidades], pag_mes: g(mesRef, 'pagado'), pag_ant: g(mAnt, 'pagado'),
        prom3: m3.reduce((s, m) => s + g(m, 'pagado'), 0) / 3, ult_pago: p.ult_pago || null, indem12, cargado12,
        mercaderia: Math.abs(p.mercaderia) < 1 ? 0 : p.mercaderia, ultima_compra: p.ultima_compra || null,
        estado: activo ? 'Activo' : 'Sin pagos recientes', meses };
    }).sort((a, b) => (a.estado === b.estado ? b.prom3 - a.prom3 || a.empleado.localeCompare(b.empleado) : a.estado === 'Activo' ? -1 : 1));
    return { filas, serie: [...serie.values()].filter((s) => s.mes >= desde12).sort((a, b) => (a.mes < b.mes ? -1 : 1)), mesRef, mAnt, m3 };
  }

  // Separa la composición de saldos en deuda de clientes, deuda a proveedores y saldos a revisar.
  // Los pagos se toman aplicados a las facturas más viejas (la deuda que queda es la más nueva).
  // opts.excluir: Set de entidades que no se analizan (el personal).
  // opts.asignacion: Map cliente → vendedor (clientes_asignados). Si se pasa, manda sobre el vendedor de Finnegans.
  function analizarComposicion(filas, corte, opts) {
    const excluir = (opts && opts.excluir) || new Set(), asig = opts && opts.asignacion;
    const porEnt = new Map();
    for (const r of filas) { if (excluir.has(r.entidad)) continue; if (!porEnt.has(r.entidad)) porEnt.set(r.entidad, []); porEnt.get(r.entidad).push(r); }
    const clientes = [], proveedores = [], revisar = [];
    for (const [ent, g] of porEnt) {
      let vc = 0, vp = 0; for (const r of g) { if (r.lado === 'C') vc += Math.abs(n(r.importe)); if (r.lado === 'P') vp += Math.abs(n(r.importe)); }
      const principal = vp > vc ? 'P' : 'C';
      const gc = g.filter((r) => (r.lado || principal) === 'C'), gp = g.filter((r) => (r.lado || principal) === 'P');
      const sc = gc.reduce((s, r) => s + n(r.importe), 0), sp = -gp.reduce((s, r) => s + n(r.importe), 0);
      const ult = (arr, tipos) => arr.filter((r) => tipos(r)).map((r) => r.fecha).sort().pop() || '';
      const vendFin = moda(gc.map((r) => r.vendedor)) || moda(g.map((r) => r.vendedor)) || 'Sin vendedor';
      const vendedor = asig ? (asig.get(normNombre(ent)) || 'Sin vendedor') : vendFin;
      if (sc > 1) clientes.push({ cliente: ent, vendedor, saldo: sc, ...fifo(gc, sc, 1, corte),
        ult_factura: ult(gc, (r) => n(r.importe) > 0), ult_cobranza: ult(gc, (r) => n(r.importe) < 0) });
      else if (sc < -1) revisar.push({ entidad: ent, tipo: 'Cliente con saldo a favor', saldo: sc });
      if (sp > 1) proveedores.push({ proveedor: ent, saldo: sp, ...fifo(gp, sp, -1, corte), ult_factura: ult(gp, (r) => n(r.importe) < 0), ult_pago: ult(gp, (r) => n(r.importe) > 0) });
      else if (sp < -1) revisar.push({ entidad: ent, tipo: 'Pagos sin factura de compra', saldo: -sp });
    }
    clientes.sort((a, b) => b.saldo - a.saldo); proveedores.sort((a, b) => b.saldo - a.saldo); revisar.sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo));
    const vend = new Map();
    for (const c of clientes) {
      if (!vend.has(c.vendedor)) vend.set(c.vendedor, { vendedor: c.vendedor, clientes: 0, saldo: 0, ...Object.fromEntries(TRAMOS.map((t) => [t[0], 0])) });
      const v = vend.get(c.vendedor); v.clientes++; v.saldo += c.saldo; for (const t of TRAMOS) v[t[0]] += c[t[0]];
    }
    return { clientes, proveedores, revisar, vendedores: [...vend.values()].sort((a, b) => b.saldo - a.saldo) };
  }

  // Los últimos k meses completos antes del mes de la fecha dada
  function mesesCompletos(meses, fechaRef, k) {
    const actual = String(fechaRef).slice(0, 7);
    return meses.filter((m) => m < actual).sort().slice(-k);
  }

  root.U = { fmt, n, hoyISO, dias, diasDelMes, traerTodo, tabla, TRAMOS, analizarComposicion, mesesCompletos, MESES,
    normNombre, CUENTAS_PERSONAL, esCuentaPersonal, nombrePersonal, analizarPersonal };
})(typeof window !== 'undefined' ? window : module.exports);
