// Funciones compartidas por todos los paneles

// Todas las pestañas del sistema comparten un turno para leer la sesión. Si una pestaña vieja quedó
// dormida o trabada con el turno tomado, las demás esperaban para siempre y no se podía entrar.
// Acá se espera hasta 4 segundos y después se toma el turno igual.
async function turnoSesion(nombre, espera, fn) {
  if (!navigator.locks) return await fn();
  let res = null;
  const correr = () => (res = Promise.resolve().then(fn));
  if (espera === 0) {
    return await navigator.locks.request(nombre, { ifAvailable: true }, (l) => {
      if (!l) { const e = new Error('Turno ocupado'); e.isAcquireTimeout = true; throw e; }
      return correr();
    });
  }
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 4000);
  try {
    return await navigator.locks.request(nombre, { signal: corte.signal }, () => { clearTimeout(reloj); return correr(); });
  } catch (e) {
    if (res) return await res;               // otra pestaña tomó el turno: lo empezado acá termina igual
    if (!corte.signal.aborted) throw e;
  } finally { clearTimeout(reloj); }
  try { return await navigator.locks.request(nombre, { steal: true }, correr); }
  catch (e) { if (res) return await res; throw e; }
}
// Los pedidos de login y de renovación de la sesión se cortan a los 12 segundos si no hay respuesta.
function pedir(url, op) {
  if (!String((url && url.url) || url).includes('/auth/v1/') || (op && op.signal)) return fetch(url, op);
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 12000);
  return fetch(url, { ...op, signal: corte.signal }).finally(() => clearTimeout(reloj));
}
window.sb = supabase.createClient(SB_CONFIG.url, SB_CONFIG.key, { auth: { lock: turnoSesion }, global: { fetch: pedir } });

// Si el panel se abre dentro de la portada (en el centro, al lado de la barra lateral),
// se ocultan su botón "Inicio" y "Salir" porque ya están en la barra.
window.EMBEBIDO = window.self !== window.top;
if (EMBEBIDO) document.documentElement.classList.add('embebido');

// Devuelve {user, perfil, error} o null si no hay sesión. error: no se pudo leer el perfil (por ejemplo, sin internet).
// perfil.accesos: {modulo: [solapas] o null (todas)}, según Configuración → Usuarios → Perfiles y accesos.
// Si la grilla no se puede leer, perfil.accesos queda en null y se usa config.js.
window.sesion = async function () {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data: perfil, error: errPerfil } = await sb.from('perfiles').select('*').eq('id', session.user.id).maybeSingle();
  if (perfil) {
    const { data: acc, error } = await sb.from('roles_modulos').select('modulo,solapas').eq('rol', perfil.rol);
    perfil.accesos = error ? null : Object.fromEntries((acc || []).map((a) => [a.modulo, a.solapas || null]));
    perfil.modulos = perfil.accesos ? Object.keys(perfil.accesos) : null;
  }
  return { user: session.user, perfil, error: errPerfil || null };
};

window.puedeVer = (perfil, panelId) => {
  const p = PANELES.find(x => x.id === panelId);
  if (!perfil || !p || perfil.activo === false) return false;
  if (perfil.rol === 'admin') return true;
  if (perfil.accesos) return panelId in perfil.accesos;
  return p.roles.includes(perfil.rol);
};

// ¿Este perfil tiene habilitada esta solapa del módulo?
window.puedeSolapa = (perfil, modulo, solapa) => {
  if (!puedeVer(perfil, modulo)) return false;
  if (perfil.rol === 'admin' || !perfil.accesos) return true;
  const s = perfil.accesos[modulo];
  return s == null || s.includes(solapa);
};

// Oculta las solapas del panel que el perfil no tiene habilitadas.
// Si la solapa abierta quedó oculta, abre la primera que quede.
window.aplicarSolapas = (perfil, modulo) => {
  const bts = [...document.querySelectorAll('.tabs [data-t]')];
  bts.forEach((b) => { if (!puedeSolapa(perfil, modulo, b.dataset.t)) { b.hidden = true; b.dataset.sinPermiso = '1'; } });
  const abierta = bts.find((b) => b.getAttribute('aria-selected') === 'true');
  if (abierta && abierta.hidden) { const otra = bts.find((b) => !b.hidden); if (otra) otra.click(); }
  return bts.filter((b) => !b.hidden).map((b) => b.dataset.t);
};

// Para usar al abrir un panel: si no hay sesión, el usuario está dado de baja, tiene que cambiar
// la contraseña o su perfil no ve este módulo, vuelve a la portada
window.exigirPanel = async function (panelId) {
  const s = await sesion();
  if (!s || !s.perfil || s.perfil.debe_cambiar_clave || !puedeVer(s.perfil, panelId)) {
    (EMBEBIDO ? window.top : window).location.href = 'index.html';
    return null;
  }
  return s;
};

// ---------- Propuestas de los usuarios ----------
// Botón "💡 Propuesta" en todas las pantallas (con sesión). La propuesta les llega solo a admin y dirección
// (Configuración → Propuestas). Dentro de la portada el botón lo muestra la portada, no el panel.
(function () {
  if (window.EMBEBIDO) return;
  const COMPARTIDOS = ['tablet', 'mantenimiento', 'frio'];
  const TIPOS = [['mejora', 'Mejora'], ['error', 'Algo no anda'], ['nuevo', 'Algo nuevo']];
  let perfil = null, btn = null, dlg = null, tipo = 'mejora', foto = null;

  const css = `
  .prop-btn{position:fixed;right:14px;bottom:14px;z-index:9998;border:1px solid var(--line,#4a3a55);background:var(--bg3,#2e2238);color:var(--ink,#f3eaf7);
    border-radius:999px;padding:10px 16px;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.35);opacity:.92}
  .prop-btn:hover{opacity:1}
  .prop-dlg{background:var(--bg2,#241a2c);color:var(--ink,#f3eaf7);border:1px solid var(--line,#4a3a55);border-radius:18px;padding:0;width:min(520px,94vw);font:16px Inter,system-ui,sans-serif}
  .prop-dlg::backdrop{background:rgba(0,0,0,.6)}
  .prop-dlg .pc{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line,#4a3a55)}
  .prop-dlg .pc h2{flex:1;margin:0;font-size:20px}
  .prop-dlg .pb{padding:16px 18px 20px;display:flex;flex-direction:column;gap:12px}
  .prop-dlg p{margin:0;color:var(--mut,#b9a9c4);font-size:14px}
  .prop-dlg label{display:flex;flex-direction:column;gap:6px;color:var(--mut,#b9a9c4);font-size:14px}
  .prop-dlg textarea,.prop-dlg input[type=text]{font:inherit;font-size:16px;color:var(--ink,#f3eaf7);background:var(--bg,#1a1120);border:1px solid var(--line,#4a3a55);border-radius:10px;padding:10px 12px;width:100%;box-sizing:border-box}
  .prop-dlg textarea{min-height:120px;resize:vertical}
  .prop-dlg .pt{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  .prop-dlg button{font:inherit;min-height:48px;border-radius:12px;border:1px solid var(--line,#4a3a55);background:var(--bg3,#2e2238);color:var(--ink,#f3eaf7);cursor:pointer;padding:0 14px}
  .prop-dlg button[aria-pressed=true],.prop-dlg button.ok{background:var(--acc,#ff8fa3);border-color:var(--acc,#ff8fa3);color:#1a0f1f;font-weight:700}
  .prop-dlg .pf{display:inline-flex;align-items:center;gap:8px;border:1px dashed var(--dusk,#8a6fa0);border-radius:12px;padding:10px 14px;cursor:pointer;color:var(--ink,#f3eaf7)}
  .prop-dlg .pf input{display:none}
  .prop-dlg .pe{color:var(--bad,#ff6b6b)}
  .prop-dlg .pa{display:flex;gap:8px;justify-content:flex-end}
  .prop-gracias{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:var(--bg3,#2e2238);color:var(--ink,#f3eaf7);
    border-left:4px solid var(--ok,#7ddc9c);padding:14px 20px;border-radius:12px;font:16px Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5)}
  @media print{.prop-btn{display:none!important}}`;

  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v); }
    for (const h of hijos) if (h != null) e.append(h);
    return e;
  }
  // Pantalla y pestaña abiertas (si la portada muestra un módulo, se toma el del centro)
  function contexto() {
    let doc = document, ruta = location.pathname;
    const marco = document.getElementById('marco');
    try { if (marco && !marco.hidden && marco.contentWindow && marco.contentWindow.document) { doc = marco.contentWindow.document; ruta = marco.contentWindow.location.pathname; } } catch (e) { /* otro origen */ }
    const archivo = (ruta.split('/').pop() || 'index.html').replace('.html', '') || 'index';
    const p = (window.PANELES || []).find((x) => x.archivo === archivo + '.html');
    const tab = doc.querySelector('.tabs [aria-selected="true"]');
    return { panel: p ? p.nombre : archivo === 'index' ? 'Portada' : archivo, solapa: tab ? tab.textContent.trim() : '' };
  }
  async function comprimir(file) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = el('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
  }
  function gracias() {
    const t = el('div', { class: 'prop-gracias', role: 'status' }, '¡Gracias! Tu propuesta llegó.');
    document.body.append(t); setTimeout(() => t.remove(), 3500);
  }
  function abrir() {
    const ctx = contexto();
    tipo = 'mejora'; foto = null;
    const txt = el('textarea', { maxlength: '2000', placeholder: '¿Qué cambiarías o agregarías? ¿Qué no anda?' });
    const nom = el('input', { type: 'text', maxlength: '80', placeholder: 'Tu nombre' });
    nom.value = perfil && !COMPARTIDOS.includes(perfil.rol) && !String(perfil.rol || '').startsWith('tablet') ? (perfil.nombre || '') : '';
    const err = el('p', { class: 'pe', hidden: '' });
    const fotoTxt = el('span', {}, 'Sacar o adjuntar foto (opcional)');
    const fotoIn = el('input', { type: 'file', accept: 'image/*' });
    fotoIn.onchange = () => { foto = fotoIn.files[0] || null; fotoTxt.textContent = foto ? 'Foto lista ✓' : 'Sacar o adjuntar foto (opcional)'; };
    const tipos = el('div', { class: 'pt' }, ...TIPOS.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(v === tipo), 'data-v': v }, t)));
    tipos.querySelectorAll('button').forEach((b) => (b.onclick = () => { tipo = b.dataset.v; tipos.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
    const enviar = el('button', { type: 'button', class: 'ok' }, 'Enviar');
    const cancelar = el('button', { type: 'button' }, 'Cancelar');
    if (dlg) dlg.remove();
    dlg = el('dialog', { class: 'prop-dlg' },
      el('div', { class: 'pc' }, el('h2', {}, '💡 Propuesta'), el('button', { type: 'button', 'aria-label': 'Cerrar', onclick: () => dlg.close() }, '✕')),
      el('div', { class: 'pb' },
        el('p', {}, 'Contanos qué mejorarías del sistema. La lee la dirección. Desde: ' + ctx.panel + (ctx.solapa ? ' → ' + ctx.solapa : '')),
        tipos, el('label', {}, '¿Qué proponés?', txt), el('label', {}, '¿Quién propone? (opcional)', nom),
        el('label', { class: 'pf' }, '📷 ', fotoTxt, fotoIn), err, el('div', { class: 'pa' }, cancelar, enviar)));
    cancelar.onclick = () => dlg.close();
    enviar.onclick = async () => {
      err.hidden = true;
      if (txt.value.trim().length < 3) { err.textContent = 'Escribí tu propuesta.'; err.hidden = false; return; }
      enviar.disabled = true; enviar.textContent = 'Enviando…';
      try {
        let ruta = null;
        if (foto) {
          ruta = 'propuestas/' + new Date().toISOString().slice(0, 7) + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
          const { error } = await sb.storage.from('propuestas').upload(ruta, await comprimir(foto), { contentType: 'image/jpeg' });
          if (error) throw error;
        }
        const { error } = await sb.rpc('propuesta_enviar', { p: { tipo, texto: txt.value, nombre: nom.value, panel: ctx.panel, solapa: ctx.solapa, foto: ruta } });
        if (error) throw error;
        dlg.close(); gracias();
      } catch (e) { err.textContent = 'No se pudo enviar: ' + ((e && e.message) || e); err.hidden = false; }
      finally { enviar.disabled = false; enviar.textContent = 'Enviar'; }
    };
    document.body.append(dlg); dlg.showModal(); txt.focus();
  }
  async function actualizar(session) {
    if (!session) { if (btn) btn.hidden = true; perfil = null; return; }
    if (!btn) {
      document.head.append(el('style', {}, css));
      btn = el('button', { type: 'button', class: 'prop-btn', title: 'Proponé una mejora del sistema', onclick: abrir }, '💡 Propuesta');
      document.body.append(btn);
    }
    btn.hidden = false;
    try { const { data } = await sb.from('perfiles').select('nombre,rol').eq('id', session.user.id).maybeSingle(); perfil = data; } catch (e) { perfil = null; }
  }
  function iniciar() {
    if (!window.sb) return;
    sb.auth.getSession().then(({ data }) => actualizar(data && data.session));
    // Ojo: dentro de onAuthStateChange no se puede esperar otra consulta a Supabase (se traba la sesión
    // y la portada queda en blanco). Por eso la actualización se hace un instante después.
    if (sb.auth.onAuthStateChange) sb.auth.onAuthStateChange((_ev, session) => { setTimeout(() => actualizar(session), 0); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
