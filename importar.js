// Importador de exportaciones de Finnegans (Excel).
// Reconoce: cuenta corriente, composición de saldos y mayores de cajas/bancos.
(function (root) {
  const VENTA = ['Factura de Venta X', 'FACTVENELEC', 'Factura de Venta (Punto de Venta) X', 'Factura de Venta (Punto de Venta) Banco', 'Factura de Venta (Punto de Venta) Botti', 'PTOVTA-FV', 'NDVTAELE'];
  const NC_VENTA = ['NCVEE', 'Nota de Credito de Ventas X'];
  const COBRANZA = ['COBRANZA', 'Recibo de Cobranzas X', 'Recibo de Cobranzas (Punto de Venta) X', 'Recibo de Cobranzas (Punto de Venta) Banco', 'Recibo de Cobranzas (Punto de Venta) Botti', 'REC-PTOVTA'];
  const COMPRA = ['Factura de Compra X', 'FC', 'FCCONTADO', 'Factura de Compra Contado X', 'NDCPRAX'];
  const NC_COMPRA = ['NCCPRA', 'Nota de Credito de Compra X'];
  const PAGO = ['Orden de pago X', 'PAGO', 'PAGO-CONTADO', 'Orden de pago (Factura Contado) X'];
  const TRANSFER = ['MOVFONDOS', 'Movimiento de Fondos X'];
  const ASIENTO = ['AG', 'Asiento Generico X'];
  const AJUSTE_MINIMO = 50000000; // un asiento de este monto o más se toma como ajuste de saldo, no como flujo

  const tipoDe = (doc) => String(doc || '').split(' - ')[0].trim();
  function claseDe(tipo) {
    if (VENTA.includes(tipo)) return 'venta';
    if (NC_VENTA.includes(tipo)) return 'nc_venta';
    if (COBRANZA.includes(tipo)) return 'cobranza';
    if (COMPRA.includes(tipo)) return 'compra';
    if (NC_COMPRA.includes(tipo)) return 'nc_compra';
    if (PAGO.includes(tipo)) return 'pago';
    return 'otro';
  }
  const ladoDe = (clase) => ['venta', 'nc_venta', 'cobranza'].includes(clase) ? 'C' : ['compra', 'nc_compra', 'pago'].includes(clase) ? 'P' : null;

  const pad = (n) => String(n).padStart(2, '0');
  function fecha(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
    return null;
  }
  const num = (v) => { if (v == null || v === '') return 0; if (typeof v === 'number') return v; const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const txt = (v) => (v == null ? null : String(v).trim() || null);

  // Fecha de corte a partir del nombre del archivo: "... al 15.12.2026.xlsx"
  function fechaDelNombre(nombre) {
    const m = String(nombre).match(/(\d{1,2})[.\-_/](\d{1,2})[.\-_/](\d{4})/);
    return m ? m[3] + '-' + pad(m[2]) + '-' + pad(m[1]) : null;
  }

  // filas: array de objetos con los encabezados del Excel como claves
  function detectar(filas) {
    const h = filas.length ? Object.keys(filas[0]) : [];
    if (h.includes('Producto') && h.includes('Importe mon. principal') && h.some((x) => x.toLowerCase() === 'fecha comprobante')) return 'ventas_art';
    if (h.includes('Días de mora') && h.includes('Vendedor')) return 'composicion';
    if (h.includes('Debe ppal') && h.includes('Haber ppal')) return 'ctacte';
    if (h.includes('Saldo mon. principal') && h.includes('Cuenta')) return 'mayor';
    return null;
  }

  function parsearCtaCte(filas) {
    const out = [];
    for (const r of filas) {
      const tipo = tipoDe(r['Documento']);
      if (!tipo || tipo === 'Saldo Inicial') continue;
      const f = fecha(r['Fecha']); if (!f) continue;
      out.push({ fecha: f, comprobante: txt(r['Comprobante']), documento: txt(r['Documento']), tipo, clase: claseDe(tipo),
        entidad: txt(r['Cliente']) || '(sin nombre)', debe: num(r['Debe ppal']), haber: num(r['Haber ppal']),
        vencimiento: fecha(r['Fecha vencimiento']), cuenta: txt(r['Cuentanombrecodigo']) });
    }
    return out;
  }

  function parsearComposicion(filas, corte) {
    return filas.filter((r) => r['Cliente'] != null).map((r) => {
      const tipo = tipoDe(r['Documento']);
      return { fecha_corte: corte, cuit: txt(r['Cuit']), fecha: fecha(r['Fecha comprobante']), documento: txt(r['Documento']), tipo,
        lado: ladoDe(claseDe(tipo)), entidad: txt(r['Cliente']), comprobante: txt(r['Comprobante']), importe: num(r['Importe tran']),
        mora: Math.round(num(r['Días de mora'])), vendedor: txt(r['Vendedor']) };
    });
  }

  // Un mayor de una caja o banco. Devuelve {cuenta, saldoInicial, fechaInicial, movimientos}
  function parsearMayor(filas) {
    let cuenta = null, saldoInicial = 0, fechaInicial = null; const movs = [];
    for (const r of filas) {
      const doc = txt(r['Documento']); const tipo = tipoDe(doc);
      cuenta = cuenta || txt(r['Cuenta']);
      if (tipo === 'Saldo Inicial') { saldoInicial = num(r['Saldo mon. principal']); fechaInicial = fecha(r['Fecha']); continue; }
      const f = fecha(r['Fecha']); if (!f || !doc) continue;
      let categoria = 'otros';
      if (TRANSFER.includes(tipo)) categoria = 'transferencia';
      else if (COBRANZA.includes(tipo)) categoria = 'cobranzas';
      else if (PAGO.includes(tipo)) categoria = 'pagos';
      else if (ASIENTO.includes(tipo)) categoria = 'asientos';
      movs.push({ cuenta: null, fecha: f, documento: doc, tipo, categoria, detalle: txt(r['Detalle']), debe: num(r['Debe']), haber: num(r['Haber']) });
    }
    if (!fechaInicial && movs.length) fechaInicial = movs.map((m) => m.fecha).sort()[0];
    movs.forEach((m) => { m.cuenta = cuenta; });
    return { cuenta, saldoInicial, fechaInicial, movimientos: movs };
  }

  // Marca como "ajuste" los asientos muy grandes y el mismo asiento en las otras cuentas del lote
  function marcarAjustes(mayores) {
    const docs = new Set();
    for (const m of mayores) for (const x of m.movimientos) if (x.categoria === 'asientos' && Math.max(x.debe, x.haber) >= AJUSTE_MINIMO) docs.add(x.documento);
    let n = 0;
    for (const m of mayores) for (const x of m.movimientos) if (docs.has(x.documento) && x.categoria === 'asientos') { x.categoria = 'ajuste'; n++; }
    return { documentos: [...docs], movimientos: n };
  }

  // Ventas por artículo ("Reporte 60"). Circuitos: oficial (A/B Jerona 0006 y Banco), x y botti.
  // Oficial: el importe es neto y se le suma el IVA. X y Botti: el importe ya es el final (con IVA).
  const IVA = 1.21;
  function circuitoDe(documento, comprobante) {
    const d = String(documento || ''), l = String(comprobante || '').charAt(0).toUpperCase();
    if (/botti/i.test(d) || l === 'Z') return 'botti';
    if (/\sX$/.test(d.trim()) || l === 'X' || l === 'N') return 'x';
    return 'oficial';
  }
  function parsearVentasArt(filas) {
    const ventas = [], articulos = new Map(), avisos = [];
    for (const r of filas) {
      const prod = txt(r['Producto']); const f = fecha(r['Fecha Comprobante'] ?? r['Fecha comprobante']);
      if (!prod || !f) continue;
      const doc = txt(r['Documento']), comp = txt(r['Comprobante']);
      const circuito = circuitoDe(doc, comp);
      const importe = num(r['Importe mon. principal']), iva = num(r['Iva por tasa impositiva']);
      const oficial = circuito === 'oficial';
      const neto = oficial ? importe : Math.round(importe / IVA * 100) / 100;
      const total = oficial ? Math.round((importe + iva) * 100) / 100 : importe;
      const rubro = txt(r['Rubro']), familia = txt(r['Familia']), subfamilia = txt(r['Subfamilia']);
      ventas.push({ fecha: f, periodo: f.slice(0, 7), documento: doc, comprobante: comp, letra: comp ? comp.charAt(0).toUpperCase() : null, circuito,
        cliente: txt(r['Cliente']), vendedor: txt(r['Vendedor']), producto: prod, cantidad: num(r['Cantidad']), unidad: txt(r['Unidad']),
        precio: num(r['Precio mon. principal']), importe, iva, neto, total, rubro, familia, subfamilia });
      if (!articulos.has(prod)) articulos.set(prod, { descripcion: prod, rubro, familia, subfamilia, es_queso: String(rubro || '').toUpperCase() === 'QUESOS', cuenta_kilos: true });
      // Renglones que no son producto (diferencia de cambio, descuento, cheque rechazado): sin rubro y en unidades. Suman plata pero no kilos.
      if (!rubro && txt(r['Unidad']) === 'Unidades') articulos.get(prod).cuenta_kilos = false;
    }
    const fechas = ventas.map((v) => v.fecha).sort();
    return { ventas, articulos: [...articulos.values()], desde: fechas[0] || null, hasta: fechas[fechas.length - 1] || null, avisos };
  }

  root.Finnegans = { detectar, parsearCtaCte, parsearComposicion, parsearMayor, marcarAjustes, fechaDelNombre, claseDe, tipoDe, parsearVentasArt, circuitoDe };
})(typeof window !== 'undefined' ? window : module.exports);
