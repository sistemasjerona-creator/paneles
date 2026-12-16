// Funciones compartidas por todos los paneles
window.sb = supabase.createClient(SB_CONFIG.url, SB_CONFIG.key);

// Si el panel se abre dentro de la portada (en el centro, al lado de la barra lateral),
// se ocultan su botón "Inicio" y "Salir" porque ya están en la barra.
window.EMBEBIDO = window.self !== window.top;
if (EMBEBIDO) document.documentElement.classList.add('embebido');

// Devuelve {user, perfil} o null si no hay sesión
window.sesion = async function () {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data: perfil } = await sb.from('perfiles').select('nombre, rol, sector').eq('id', session.user.id).maybeSingle();
  return { user: session.user, perfil };
};

window.puedeVer = (perfil, panelId) => {
  const p = PANELES.find(x => x.id === panelId);
  return !!(perfil && p && (perfil.rol === 'admin' || p.roles.includes(perfil.rol)));
};

// Para usar al abrir un panel: si no hay sesión o el rol no alcanza, vuelve a la portada
window.exigirPanel = async function (panelId) {
  const s = await sesion();
  if (!s || !puedeVer(s.perfil, panelId)) {
    (EMBEBIDO ? window.top : window).location.href = 'index.html';
    return null;
  }
  return s;
};
