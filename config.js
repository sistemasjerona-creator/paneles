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
  {id: 'tesoreria',     nombre: 'Tesorería',     grupo: 'Administración', icono: 'cash',               desc: 'Pagos de la semana, bancos, personal y proveedores', archivo: 'tesoreria.html',     roles: ['direccion','administracion']},
  {id: 'compras',       nombre: 'Compras',       grupo: 'Administración', icono: 'shopping-cart',      desc: 'Necesidad de materia prima de la semana, stock y recuento de insumos',                     archivo: 'compras.html',       roles: ['direccion','administracion','compras']},
  {id: 'pedidos',       nombre: 'Pedidos',       grupo: 'Comercial',      icono: 'clipboard-list',     desc: 'Pedidos de los vendedores, clientes nuevos, despacho', archivo: 'pedidos.html',     roles: ['direccion','administracion','ventas','despacho']},
  {id: 'produccion',    nombre: 'Producción',    grupo: 'Planta',         icono: 'building-factory-2', desc: 'Lotes, cámaras, secaderos, rendimientos',            archivo: 'produccion.html',    roles: ['direccion','produccion','calidad']},
  {id: 'planta',        nombre: 'Tablets de planta', grupo: 'Planta',     icono: 'device-tablet',      desc: 'Recepción, congelado, cutter, secadero, cocidos y hornos (el operario usa su PIN)', archivo: 'planta.html', roles: ['tablet_planta','direccion','produccion']},
  {id: 'mantenimiento', nombre: 'Mantenimiento', grupo: 'Planta',         icono: 'tool',               desc: 'Equipos, preventivo, órdenes de trabajo',             archivo: 'mantenimiento.html', roles: ['direccion','produccion','mantenimiento','frio','encargado_mant']},
  {id: 'calidad',       nombre: 'Calidad',       grupo: 'Planta',         icono: 'shield-check',       desc: 'Fórmulas y costos, nitrito y nitrato, termómetros',            archivo: 'calidad.html',       roles: ['direccion','calidad','produccion']},
  {id: 'fichadas',      nombre: 'Fichador',      grupo: 'Personal',       icono: 'clock-check',        desc: 'Quién vino, a qué hora llegó y se fue, correcciones, empleados y turnos', archivo: 'fichadas.html', roles: ['direccion','rrhh','produccion']},
  {id: 'rrhh',          nombre: 'RRHH',          grupo: 'Personal',       icono: 'users',              desc: 'Novedades, vacaciones, presentismo, horas extra, quincena, sábados y legajos', archivo: 'rrhh.html', roles: ['direccion','rrhh','produccion']},
  {id: 'fichador',      nombre: 'Tablet fichador', grupo: 'Personal',     icono: 'fingerprint',        desc: 'Pantalla de la tablet: entrada y salida con PIN y foto', archivo: 'fichador.html',   roles: ['tablet','rrhh']},
  {id: 'maestros',      nombre: 'Maestros',      grupo: 'Configuración',  icono: 'database',           desc: 'Clientes, vendedores, empleados y demás listas',     archivo: 'maestros.html',      roles: ['direccion','administracion','rrhh']},
  {id: 'usuarios',      nombre: 'Usuarios',      grupo: 'Configuración',  icono: 'user-cog',           desc: 'Usuarios, perfiles y accesos a cada módulo',          archivo: 'usuarios.html',      roles: ['direccion']},
  {id: 'propuestas',    nombre: 'Propuestas',    grupo: 'Configuración',  icono: 'bulb',               desc: 'Propuestas de mejora que mandan los usuarios con el botón 💡', archivo: 'propuestas.html', roles: ['direccion']}
];
// Paneles ya publicados (los demás se muestran como "Próximamente")
window.PANELES_LISTOS = ['finanzas', 'ventas', 'pedidos', 'usuarios', 'mantenimiento', 'fichadas', 'fichador', 'produccion', 'planta', 'compras', 'propuestas', 'calidad', 'rrhh', 'tesoreria'];

// Solapas de cada módulo, para la grilla de Configuración → Usuarios → Perfiles y accesos.
// "todos": muestra datos de todos los vendedores (al perfil Vendedor se le avisa).
// "accion": no es una solapa sino un permiso dentro del módulo.
window.SOLAPAS = {
  pedidos: [
    {id: 'pedidos',     nombre: 'Pedidos (todos)',        todos: true,  desc: 'Lista de todos los pedidos, cambiar fecha de entrega, "Visto" e imprimir'},
    {id: 'nuevo',       nombre: 'Nuevo pedido',                         desc: 'Un vendedor carga a su nombre; los demás eligen el vendedor'},
    {id: 'mios',        nombre: 'Mis pedidos',                          desc: 'Los pedidos propios (o los que cargó)'},
    {id: 'misclientes', nombre: 'Clientes nuevos (propios)',            desc: 'Dar de alta clientes nuevos y ver los propios'},
    {id: 'control',     nombre: 'Pedido vs factura',      todos: true,  desc: 'Kilos pedidos contra facturados'},
    {id: 'clientes',    nombre: 'Clientes',               todos: true,  desc: 'Clientes nuevos de todos, exportar a Finnegans y reasignar clientes'},
    {id: 'config',      nombre: 'Vendedores y pesos',     todos: true,  desc: 'Asociar vendedores, quesos y pesos por unidad'},
    {id: 'estados',     nombre: 'Cambiar estados',        todos: true, accion: true, desc: 'Demorado, facturado, cancelar y modificar cualquier pedido sin límite horario'},
    {id: 'quejas',      nombre: 'Quejas',                               desc: 'Cargar quejas de clientes y ver las propias, con la respuesta'},
    {id: 'quejas_todas', nombre: 'Quejas (todas)',        todos: true,  desc: 'Ver todas las quejas, filtrar, responder y cambiar el estado'}
  ],
  ventas: [
    {id: 'resumen',    nombre: 'Resumen',               todos: true},
    {id: 'vendedores', nombre: 'Vendedores',            todos: true},
    {id: 'clientes',   nombre: 'Clientes',              todos: true},
    {id: 'productos',  nombre: 'Productos y kilos',     todos: true},
    {id: 'objetivos',  nombre: 'Objetivo y proyección', todos: true},
    {id: 'cargar',     nombre: 'Cargar datos',          todos: true}
  ],
  mantenimiento: [
    {id: 'tablero',      nombre: 'Tablero',              desc: 'Novedades pendientes y tareas rutinarias'},
    {id: 'cargar',       nombre: 'Avisar una novedad',   desc: 'Carga rápida: qué es, qué pasa, urgencia, quién lo pide y foto'},
    {id: 'novedades',    nombre: 'Novedades',            desc: 'Lista de novedades con su detalle e historial'},
    {id: 'rutinas',      nombre: 'Tareas rutinarias',    desc: 'Tareas con frecuencia y aviso de la próxima vez'},
    {id: 'trabajos',     nombre: 'Trabajos realizados',  desc: 'Qué se hizo por persona, por máquina o por categoría, entre fechas'},
    {id: 'gestion',      nombre: 'Gestión',              desc: 'Presupuestos, unificar novedades repetidas y equipos parados'},
    {id: 'equipos',      nombre: 'Planillas de equipos', desc: 'Una planilla por máquina y por equipo de frío'},
    {id: 'config',       nombre: 'Configurar',           desc: 'Colaboradores, sectores, equipos y tareas rutinarias'},
    {id: 'edilicio',     nombre: 'Ve edilicio',     accion: true, desc: 'Ve las novedades y rutinas edilicias'},
    {id: 'mecanica',     nombre: 'Ve máquinas',     accion: true, desc: 'Ve las novedades, rutinas y planillas de máquinas'},
    {id: 'frio',         nombre: 'Ve frío',         accion: true, desc: 'Ve las novedades, rutinas y planillas de frío'},
    {id: 'otros',        nombre: 'Ve otros',        accion: true, desc: 'Ve las novedades y rutinas de "otros"'},
    {id: 'resolver',     nombre: 'Resolver',        accion: true, desc: 'Terminada, posponer o cancelar; marcar rutinas hechas'},
    {id: 'gestionar',    nombre: 'Gestionar',       accion: true, desc: 'Asignar quién y cuándo, editar, unificar y reabrir'},
    {id: 'presupuestar', nombre: 'Cargar presupuestos', accion: true, desc: 'Cargar presupuestos en las novedades'},
    {id: 'aprobar',      nombre: 'Aprobar presupuestos', accion: true, desc: 'Aprobar o rechazar presupuestos'}
  ],
  finanzas: [
    {id: 'resumen',     nombre: 'Resumen',        todos: true},
    {id: 'clientes',    nombre: 'Clientes',       todos: true},
    {id: 'proveedores', nombre: 'Proveedores',    todos: true},
    {id: 'tesoreria',   nombre: 'Cajas y bancos', todos: true},
    {id: 'personal',    nombre: 'Personal',       todos: true, desc: 'Pagos al personal (solo dirección y administración)'},
    {id: 'cashflow',    nombre: 'Cash flow 13 semanas', todos: true, desc: 'Proyección semanal de cobranzas, pagos y saldo'},
    {id: 'cargar',      nombre: 'Cargar datos',   todos: true}
  ],
  tesoreria: [
    {id: 'hoy',      nombre: 'Hoy'},
    {id: 'plan',     nombre: 'Plan de pagos y el mes'},
    {id: 'banco',    nombre: 'Banco'},
    {id: 'personal', nombre: 'Personal'},
    {id: 'config',   nombre: 'Proveedores'}
  ],
  produccion: [
    {id: 'plan',        nombre: 'Programa del cutter', desc: 'Cargar las picadas del día que la tablet del cutter va descontando'},
    {id: 'stock',       nombre: 'Stock',               desc: 'Stock calculado por cámara, secadero y lote'},
    {id: 'movimientos', nombre: 'Movimientos',         desc: 'Todo lo cargado en las tablets, con filtro por fecha'},
    {id: 'secaderos',   nombre: 'Secaderos',           desc: 'Qué hay en cada secadero y mermas de las muestras'},
    {id: 'hornos',      nombre: 'Hornos',              desc: 'Qué está en el horno, tiempos, temperaturas y mermas de cocción'},
    {id: 'recuento',    nombre: 'Recuento',            desc: 'Cargar el conteo de fin de mes y ajustar diferencias'},
    {id: 'config',      nombre: 'Configurar',          desc: 'Productos, fórmulas, materias primas, proveedores, cámaras y parámetros'},
    {id: 'anular',      nombre: 'Anular cargas', accion: true, desc: 'Anular algo mal cargado en una tablet (pide motivo)'}
  ],
  planta: [
    {id: 'recepcion', nombre: 'Recepción y congelado', desc: 'Lo que entra (crea el lote) y lo que se pasa a congelado'},
    {id: 'cutter',    nombre: 'Cutter',                desc: 'Picadas con su lote de carne, papilla y cuero'},
    {id: 'secadero',  nombre: 'Secadero',              desc: 'Colgar picadas y sacar ganchos al secadero 9'},
    {id: 'cocidos',   nombre: 'Cocidos y hornos',      desc: 'Tandas de la cámara 4, entrada y salida de los hornos'}
  ],
  calidad: [
    {id: 'hoy',         nombre: 'Para hoy',                desc: 'Todo lo que falta cargar o está fuera de límite'},
    {id: 'formulas',    nombre: 'Fórmulas y costos',       desc: 'Fórmula vigente de cada producto, versiones y revisión mensual (los costos van aparte)'},
    {id: 'nitrito',     nombre: 'Nitrito y nitrato',       desc: 'Libro de papel contra lo que se debería haber gastado, día por día'},
    {id: 'termometros', nombre: 'Termómetros',             desc: 'Control diario contra el patrón, fichas y certificados'},
    {id: 'config',      nombre: 'Límites y correcciones',  desc: 'Límites de los avisos e historial de correcciones'},
    {id: 'cargar',      nombre: 'Cargar y corregir', accion: true, desc: 'Sin este permiso, solo puede mirar'},
    {id: 'aprobar',     nombre: 'Aprobar fórmulas',  accion: true, desc: 'Dejar vigente una versión y confirmar la revisión del mes'},
    {id: 'costos',      nombre: 'Ver costos y precios', accion: true, desc: 'Precios de los ingredientes y costo por kilo'}
  ],
  compras: [
    {id: 'necesidad', nombre: 'Necesidad de la semana', desc: 'Cargar la producción de la semana y ver el total de materia prima por fórmula'},
    {id: 'insumos',   nombre: 'Stock de insumos',       desc: 'Stock, consumo y mínimo de los insumos que no salen de la producción; cargar ingresos'},
    {id: 'recuento',  nombre: 'Cargar recuento',        desc: 'Pasar al sistema la planilla de recuento de cada depósito'},
    {id: 'planillas', nombre: 'Planillas de recuento',  desc: 'Imprimir una hoja por depósito para el recuento semanal'},
    {id: 'real',      nombre: 'Plan vs real',           desc: 'Comparar la producción planificada de cada semana con lo producido en Producción'},
    {id: 'recepfac',  nombre: 'Recepción vs factura',   desc: 'Controlar los kilos recibidos en la tablet contra las facturas de los proveedores'},
    {id: 'config',    nombre: 'Configurar',             desc: 'Depósitos, insumos, mínimos y cómo se carga cada producto'}
  ],
  rrhh: [
    {id: 'novedades',   nombre: 'Novedades',             desc: 'Vacaciones, licencias, ausencias y suspensiones, con su aprobación'},
    {id: 'presentismo', nombre: 'Presentismo',           desc: 'Quién mantiene el premio del mes, quién lo perdió y por qué'},
    {id: 'extras',      nombre: 'Horas extra',           desc: 'Horas extra de la semana: aprobar y marcar pagadas'},
    {id: 'quincena',    nombre: 'Quincena',              desc: 'Horas y novedades de lunes a viernes para el contador, y cierres'},
    {id: 'contador',    nombre: 'Del contador',          desc: 'Netos de quincena, SAC y vacaciones que manda el contador'},
    {id: 'sabados',     nombre: 'Sábados',               desc: 'Quién vino, quién faltó, cuánto hay que pagar y estadística. No va al contador'},
    {id: 'legajos',     nombre: 'Legajos',               desc: 'Vacaciones de cada año, ropa y materiales entregados'},
    {id: 'config',      nombre: 'Configurar',            desc: 'Tipos de novedad, reglas del premio, feriados y días no laborables'},
    {id: 'cargar',       nombre: 'Cargar novedades',        accion: true, desc: 'Cargar y anular novedades'},
    {id: 'aprobar_enc',  nombre: 'Visto del encargado',     accion: true, desc: 'Aprobar vacaciones como encargado de planta'},
    {id: 'aprobar_rrhh', nombre: 'Visto de RRHH',           accion: true, desc: 'Aprobar vacaciones como RRHH'},
    {id: 'justificar',   nombre: 'Justificar presentismo',  accion: true, desc: 'Justificar motivos del premio y cargar excesos de pausa'},
    {id: 'sanciones',    nombre: 'Sanciones',               accion: true, desc: 'Ver y cargar apercibimientos y suspensiones (las aprueba dirección)'}
  ],
  fichadas: [
    {id: 'ahora',  nombre: 'Ahora',                   desc: 'Cuántos están trabajando, quién llegó tarde y quién no vino'},
    {id: 'dia',    nombre: 'Día',                     desc: 'Entrada, salida y horas de cada uno, cualquier día (fotos solo RRHH y Dirección)'},
    {id: 'corr',   nombre: 'Correcciones',            desc: 'Cargar fichadas a mano y ver las anuladas (solo RRHH y Dirección)'},
    {id: 'emp',    nombre: 'Empleados',               desc: 'Alta, cambios y PIN de los empleados (solo RRHH y Dirección)'},
    {id: 'turnos', nombre: 'Turnos y planificación',  desc: 'Horarios de cada turno y planificación semanal (solo RRHH y Dirección)'}
  ]
};

// Versión de los archivos: se cambia en cada actualización para que el navegador baje lo nuevo
window.VERSION = '20261228c';
