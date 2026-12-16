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

  // Separa la composición de saldos en deuda de clientes, deuda a proveedores y saldos a revisar.
  // Los pagos se toman aplicados a las facturas más viejas (la deuda que queda es la más nueva).
  function analizarComposicion(filas, corte) {
    const porEnt = new Map();
    for (const r of filas) { if (!porEnt.has(r.entidad)) porEnt.set(r.entidad, []); porEnt.get(r.entidad).push(r); }
    const clientes = [], proveedores = [], revisar = [];
    for (const [ent, g] of porEnt) {
      let vc = 0, vp = 0; for (const r of g) { if (r.lado === 'C') vc += Math.abs(n(r.importe)); if (r.lado === 'P') vp += Math.abs(n(r.importe)); }
      const principal = vp > vc ? 'P' : 'C';
      const gc = g.filter((r) => (r.lado || principal) === 'C'), gp = g.filter((r) => (r.lado || principal) === 'P');
      const sc = gc.reduce((s, r) => s + n(r.importe), 0), sp = -gp.reduce((s, r) => s + n(r.importe), 0);
      const ult = (arr, tipos) => arr.filter((r) => tipos(r)).map((r) => r.fecha).sort().pop() || '';
      if (sc > 1) clientes.push({ cliente: ent, vendedor: moda(gc.map((r) => r.vendedor)) || moda(g.map((r) => r.vendedor)) || 'Sin vendedor', saldo: sc, ...fifo(gc, sc, 1, corte),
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

  root.U = { fmt, n, hoyISO, dias, diasDelMes, traerTodo, tabla, TRAMOS, analizarComposicion, mesesCompletos, MESES };
})(typeof window !== 'undefined' ? window : module.exports);
