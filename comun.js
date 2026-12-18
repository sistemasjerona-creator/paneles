// Funciones compartidas por todos los paneles
window.sb = supabase.createClient(SB_CONFIG.url, SB_CONFIG.key);

// Si el panel se abre dentro de la portada (en el centro, al lado de la barra lateral),
// se ocultan su botón "Inicio" y "Salir" porque ya están en la barra.
window.EMBEBIDO = window.self !== window.top;
if (EMBEBIDO) document.documentElement.classList.add('embebido');

// Devuelve {user, perfil} o null si no hay sesión.
// perfil.accesos: {modulo: [solapas] o null (todas)}, según Configuración → Usuarios → Perfiles y accesos.
// Si la grilla no se puede leer, perfil.accesos queda en null y se usa config.js.
window.sesion = async function () {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data: perfil } = await sb.from('perfiles').select('*').eq('id', session.user.id).maybeSingle();
  if (perfil) {
    const { data: acc, error } = await sb.from('roles_modulos').select('modulo,solapas').eq('rol', perfil.rol);
    perfil.accesos = error ? null : Object.fromEntries((acc || []).map((a) => [a.modulo, a.solapas || null]));
    perfil.modulos = perfil.accesos ? Object.keys(perfil.accesos) : null;
  }
  return { user: session.user, perfil };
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
