// Funciones compartidas por todos los paneles
window.sb = supabase.createClient(SB_CONFIG.url, SB_CONFIG.key);

// Si el panel se abre dentro de la portada (en el centro, al lado de la barra lateral),
// se ocultan su botón "Inicio" y "Salir" porque ya están en la barra.
window.EMBEBIDO = window.self !== window.top;
if (EMBEBIDO) document.documentElement.classList.add('embebido');

// Devuelve {user, perfil} o null si no hay sesión.
// perfil.modulos: los módulos que ve su perfil, según Configuración → Usuarios → Accesos.
window.sesion = async function () {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data: perfil } = await sb.from('perfiles').select('*').eq('id', session.user.id).maybeSingle();
  if (perfil) {
    const { data: mods, error } = await sb.from('roles_modulos').select('modulo').eq('rol', perfil.rol);
    perfil.modulos = error ? null : (mods || []).map((m) => m.modulo);   // null: se usa config.js
  }
  return { user: session.user, perfil };
};

window.puedeVer = (perfil, panelId) => {
  const p = PANELES.find(x => x.id === panelId);
  if (!perfil || !p || perfil.activo === false) return false;
  if (perfil.rol === 'admin') return true;
  if (Array.isArray(perfil.modulos)) return perfil.modulos.includes(panelId);
  return p.roles.includes(perfil.rol);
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
