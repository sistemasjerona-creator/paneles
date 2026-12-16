// Funciones compartidas por todos los paneles
window.sb = supabase.createClient(SB_CONFIG.url, SB_CONFIG.key);

// Devuelve {user, perfil} o null si no hay sesión
window.sesion = async function () {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data: perfil } = await sb.from('perfiles').select('nombre, rol, sector').eq('id', session.user.id).maybeSingle();
  return { user: session.user, perfil };
};

// Para usar al abrir un panel: si no hay sesión o el rol no alcanza, vuelve a la portada
window.exigirPanel = async function (panelId) {
  const s = await sesion();
  const p = PANELES.find(x => x.id === panelId);
  if (!s || !s.perfil || !(s.perfil.rol === 'admin' || (p && p.roles.includes(s.perfil.rol)))) {
    location.href = 'index.html';
    return null;
  }
  return s;
};
