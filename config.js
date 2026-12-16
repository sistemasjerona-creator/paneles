// Datos públicos de Supabase. La clave secreta NUNCA va acá.
window.SB_CONFIG = {
  url: 'https://rsmvtceshmosrfkpnwao.supabase.co',
  key: 'sb_publishable_Rx0zm3lVjAh-m1Wq5hFoDg_RTggQQa7'
};

// Qué roles pueden entrar a cada panel. "admin" entra a todo.
window.PANELES = [
  {id: 'finanzas',      nombre: 'Finanzas',       desc: 'Deuda de clientes y proveedores, bancos, cash flow', archivo: 'finanzas.html',      roles: ['direccion','administracion']},
  {id: 'ventas',        nombre: 'Ventas',         desc: 'Ventas en kilos y pesos, clientes, vendedores',      archivo: 'ventas.html',        roles: ['direccion','administracion','ventas']},
  {id: 'produccion',    nombre: 'Producción',     desc: 'Lotes, cámaras, secaderos, rendimientos',            archivo: 'produccion.html',    roles: ['direccion','produccion','calidad']},
  {id: 'mantenimiento', nombre: 'Mantenimiento',  desc: 'Equipos, preventivo, órdenes de trabajo',             archivo: 'mantenimiento.html', roles: ['direccion','produccion']},
  {id: 'calidad',       nombre: 'Calidad',        desc: 'Controles, lotes retenidos, trazabilidad',            archivo: 'calidad.html',       roles: ['direccion','calidad','produccion']},
  {id: 'compras',       nombre: 'Compras',        desc: 'Proveedores, pedidos, recepción',                     archivo: 'compras.html',       roles: ['direccion','administracion','compras']},
  {id: 'rrhh',          nombre: 'RRHH',           desc: 'Legajos, asistencia, vacaciones, pedidos',            archivo: 'rrhh.html',          roles: ['direccion','rrhh']},
  {id: 'fichador',      nombre: 'Fichador',       desc: 'Entrada y salida con PIN y foto',                     archivo: 'fichador.html',      roles: ['tablet','rrhh']}
];
// Paneles ya publicados (los demás se muestran como "Próximamente")
window.PANELES_LISTOS = ['finanzas', 'ventas'];
