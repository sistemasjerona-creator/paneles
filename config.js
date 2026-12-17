// Datos públicos de Supabase. La clave secreta NUNCA va acá.
window.SB_CONFIG = {
  url: 'https://rsmvtceshmosrfkpnwao.supabase.co',
  key: 'sb_publishable_Rx0zm3lVjAh-m1Wq5hFoDg_RTggQQa7'
};

// Módulos del sistema: grupo e ícono para la barra lateral.
// Qué perfil ve cada módulo se define en Configuración → Usuarios → Accesos (tabla roles_modulos).
// La lista "roles" de acá se usa solo si esa tabla no se puede leer. "admin" entra a todo.
window.PANELES = [
  {id: 'finanzas',      nombre: 'Finanzas',      grupo: 'Administración', icono: 'report-money',       desc: 'Deuda de clientes y proveedores, bancos, cash flow', archivo: 'finanzas.html',      roles: ['direccion','administracion']},
  {id: 'ventas',        nombre: 'Ventas',        grupo: 'Administración', icono: 'chart-line',         desc: 'Ventas en kilos y pesos, clientes, vendedores',      archivo: 'ventas.html',        roles: ['direccion','administracion']},
  {id: 'compras',       nombre: 'Compras',       grupo: 'Administración', icono: 'shopping-cart',      desc: 'Proveedores, pedidos, recepción',                     archivo: 'compras.html',       roles: ['direccion','administracion','compras']},
  {id: 'pedidos',       nombre: 'Pedidos',       grupo: 'Comercial',      icono: 'clipboard-list',     desc: 'Pedidos de los vendedores, clientes nuevos, despacho', archivo: 'pedidos.html',     roles: ['direccion','administracion','ventas','despacho']},
  {id: 'produccion',    nombre: 'Producción',    grupo: 'Planta',         icono: 'building-factory-2', desc: 'Lotes, cámaras, secaderos, rendimientos',            archivo: 'produccion.html',    roles: ['direccion','produccion','calidad']},
  {id: 'mantenimiento', nombre: 'Mantenimiento', grupo: 'Planta',         icono: 'tool',               desc: 'Equipos, preventivo, órdenes de trabajo',             archivo: 'mantenimiento.html', roles: ['direccion','produccion']},
  {id: 'calidad',       nombre: 'Calidad',       grupo: 'Planta',         icono: 'shield-check',       desc: 'Controles, lotes retenidos, trazabilidad',            archivo: 'calidad.html',       roles: ['direccion','calidad','produccion']},
  {id: 'rrhh',          nombre: 'RRHH',          grupo: 'Personal',       icono: 'users',              desc: 'Legajos, asistencia, vacaciones, pedidos',            archivo: 'rrhh.html',          roles: ['direccion','rrhh']},
  {id: 'fichador',      nombre: 'Fichador',      grupo: 'Personal',       icono: 'fingerprint',        desc: 'Entrada y salida con PIN y foto',                     archivo: 'fichador.html',      roles: ['tablet','rrhh']},
  {id: 'maestros',      nombre: 'Maestros',      grupo: 'Configuración',  icono: 'database',           desc: 'Clientes, vendedores, empleados y demás listas',     archivo: 'maestros.html',      roles: ['direccion','administracion','rrhh']},
  {id: 'usuarios',      nombre: 'Usuarios',      grupo: 'Configuración',  icono: 'user-cog',           desc: 'Usuarios, perfiles y accesos a cada módulo',          archivo: 'usuarios.html',      roles: ['direccion']}
];
// Paneles ya publicados (los demás se muestran como "Próximamente")
window.PANELES_LISTOS = ['finanzas', 'ventas', 'pedidos', 'usuarios'];

// Versión de los archivos: se cambia en cada actualización para que el navegador baje lo nuevo
window.VERSION = '20261217b';
