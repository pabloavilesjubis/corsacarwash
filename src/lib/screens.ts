/**
 * CORSA Carwash — Registro central de pantallas
 *
 * Única fuente de verdad de "qué pantallas existen y qué permiso pide cada una".
 * La consumen el ruteo (guard), el sidebar (qué enlaces mostrar) y la pantalla
 * de Usuarios y roles (qué casillas ofrecer).
 *
 * SEGURIDAD: esto es un gate de UI. La autorización real vive en el servidor
 * (RLS + RPC security-definer). Ocultar un enlace no protege datos; lo que los
 * protege son las policies. Acá sólo evitamos mostrar lo que igual fallaría.
 *
 * Nota sobre los códigos de permiso:
 * - Las pantallas usan permisos `screens.*` dedicados, independientes de los
 *   permisos de acción, para que quitarle a un rol la pantalla "Clientes" no
 *   le rompa la búsqueda de clientes dentro del POS.
 * - "Usuarios y roles" es la excepción: se controla con `users.manage`, el
 *   mismo permiso que exigen sus RPC. Si usara un `screens.users` aparte,
 *   un rol podría ver la pantalla y recibir 403 en todo lo que hiciera.
 */

export type ScreenSection = 'caja' | 'administracion' | 'contabilidad'

export interface ScreenDef {
  /** Clave estable; también es la clave del icono en el sidebar. */
  key: string
  path: string
  label: string
  /** Código de permiso requerido para navegar a la pantalla. */
  permission: string
  section: ScreenSection
  /**
   * Fuera del menú y del editor de roles, pero la ruta sigue existiendo y
   * protegida. Para módulos construidos que todavía no se usan en operación:
   * ocultarlos evita confundir al equipo sin perder el trabajo hecho.
   * Se vuelve a mostrar borrando esta línea.
   */
  hidden?: boolean
  /**
   * Nombre del submenú al que pertenece. Las pantallas de un submenú comparten
   * un solo permiso, así que en el editor de roles van como UNA casilla con
   * este nombre: cuatro casillas que se marcan juntas confundirían.
   */
  submenu?: string
}

export const SCREENS: readonly ScreenDef[] = [
  { key: 'pos',         path: '/pos',         label: 'POS',                      permission: 'screens.pos',         section: 'caja' },
  { key: 'pos_admin',   path: '/pos-admin',   label: 'POS Administrativo',       permission: 'screens.pos_admin',   section: 'caja' },
  // Órdenes de trabajo queda oculto: el flujo de taller no se usa todavía.
  { key: 'orders',      path: '/orders',      label: 'Órdenes de trabajo',       permission: 'screens.orders',      section: 'caja', hidden: true },

  { key: 'dashboard',   path: '/dashboard',   label: 'Resumen del día',          permission: 'screens.dashboard',   section: 'administracion' },
  { key: 'sales',       path: '/sales',       label: 'Ventas',                   permission: 'screens.sales',       section: 'administracion' },
  { key: 'coupons',     path: '/coupons',     label: 'Cupones',                  permission: 'screens.coupons',     section: 'administracion' },
  // Clientes con portal de cupones (0083): quién tiene acceso y qué lotes ve.
  { key: 'cuponera',    path: '/cuponera-digital', label: 'Cuponera digital',    permission: 'screens.cuponera',    section: 'administracion' },
  { key: 'rain',        path: '/rain',        label: 'Seguros de lluvia',        permission: 'screens.rain',        section: 'administracion' },
  // Se gobierna con plc.read y no con un screens.* propio: es la misma lectura
  // de las máquinas que ya habilita el tablero, y darle un permiso nuevo
  // obligaría a correr una migración antes de que la pantalla aparezca.
  { key: 'machines',    path: '/machines',    label: 'Análisis de máquinas',     permission: 'plc.read',            section: 'administracion' },
  { key: 'customers',   path: '/customers',   label: 'Clientes',                 permission: 'screens.customers',   section: 'administracion' },
  // Tarjeta de cliente frecuente (0087): ranking y promoción activa.
  { key: 'loyalty',     path: '/clientes-frecuentes', label: 'Clientes frecuentes', permission: 'screens.loyalty',   section: 'administracion' },
  { key: 'analytics',   path: '/analytics',   label: 'Inteligencia de negocio',  permission: 'screens.analytics',   section: 'administracion' },
  { key: 'cash_closes', path: '/cierres-caja', label: 'Cierres de caja',          permission: 'screens.cash_closes', section: 'administracion' },
  { key: 'receivables', path: '/receivables', label: 'Cuentas por cobrar',       permission: 'screens.receivables', section: 'administracion' },
  { key: 'payables',    path: '/payables',    label: 'Cuentas por pagar',        permission: 'screens.payables',    section: 'administracion' },
  { key: 'fleets',      path: '/fleets',      label: 'Flotillas corporativas',   permission: 'screens.fleets',      section: 'administracion' },
  { key: 'memberships', path: '/memberships', label: 'Membresías',               permission: 'screens.memberships', section: 'administracion' },
  { key: 'settings',    path: '/settings',    label: 'Configuración',            permission: 'screens.settings',    section: 'administracion' },
  // Las dos que siguen no van en el menú: se llega a ellas desde
  // Configuración, desde la campana y desde una notificación. Están acá igual
  // porque la cáscara del teléfono saca de este registro el título de la
  // cabecera, y sin su entrada mostraría el nombre de otra pantalla.
  { key: 'notificaciones', path: '/settings/notificaciones', label: 'Notificaciones',   permission: 'plc.read',            section: 'administracion', hidden: true },
  { key: 'cierre_diario',  path: '/dashboard/cierre-diario', label: 'Cierre del día',   permission: 'plc.read',            section: 'administracion', hidden: true },
  // Contabilidad: documentos fiscales que no salen de una venta del POS. Las
  // pantallas piden screens.accounting, salvo Sujetos excluidos (screens.fsee,
  // para que Caja, donde está el firmador, la vea sola); emitir pide además fiscal.issue y
  // sembrar fiscal.seed, que se verifican en el servidor.
  { key: 'acc_nc',      path: '/contabilidad/notas-credito',     label: 'Notas de crédito',     permission: 'screens.accounting', section: 'contabilidad', submenu: 'Contabilidad' },
  { key: 'acc_fsee',    path: '/contabilidad/sujetos-excluidos', label: 'Sujetos excluidos',    permission: 'screens.fsee', section: 'contabilidad', submenu: 'Contabilidad' },
  { key: 'acc_inv',     path: '/contabilidad/invalidaciones',    label: 'Invalidaciones',       permission: 'screens.accounting', section: 'contabilidad', submenu: 'Contabilidad' },
  { key: 'acc_corr',    path: '/contabilidad/correlativos',      label: 'Correlativos',         permission: 'screens.accounting', section: 'contabilidad', submenu: 'Contabilidad' },

  { key: 'users',       path: '/users',       label: 'Usuarios y roles',         permission: 'users.manage',        section: 'administracion' },
  { key: 'software',    path: '/software',    label: 'Software',                 permission: 'screens.software',    section: 'administracion' },
] as const

/** Permisos que la pantalla de roles ofrece como "acceso a pantallas". */
export const SCREEN_PERMISSION_CODES: readonly string[] = [...new Set(SCREENS.map(s => s.permission))]

/** Pantallas visibles en el menú de una sección. */
export function screensOfSection(section: ScreenSection): ScreenDef[] {
  return SCREENS.filter(s => s.section === section && !s.hidden)
}

/**
 * Pantallas que se ofrecen al configurar un rol. Un submenú entra una sola
 * vez, con el nombre del submenú: sus pantallas comparten el permiso.
 */
export const ASSIGNABLE_SCREENS: ScreenDef[] = SCREENS
  .filter(s => !s.hidden)
  .filter((s, i, todas) => !s.submenu || todas.findIndex(t => t.submenu === s.submenu) === i)
  .map(s => (s.submenu ? { ...s, key: s.submenu, label: s.submenu } : s))

/**
 * Orden de preferencia para la pantalla de entrada.
 *
 * Es distinto del orden del sidebar a propósito: ahí "Caja" va primero porque
 * es el módulo de uso diario, pero al entrar al sistema el destino natural es
 * el resumen. Quien no tenga resumen (un Operador, por ejemplo) cae en la
 * primera pantalla que sí pueda ver.
 */
const HOME_PREFERENCE: readonly string[] = ['dashboard', 'pos', 'orders']

/**
 * Primera pantalla accesible, para redirigir al entrar.
 * Devuelve null si el usuario no tiene ninguna — caso real cuando alguien
 * queda sin rol asignado.
 */
export function firstAccessibleScreen(
  hasPermission: (code: string) => boolean
): ScreenDef | null {
  for (const key of HOME_PREFERENCE) {
    const screen = SCREENS.find(s => s.key === key && !s.hidden)
    if (screen && hasPermission(screen.permission)) return screen
  }
  // Nunca se aterriza en una pantalla oculta: no habría cómo volver desde el menú.
  return SCREENS.find(s => !s.hidden && hasPermission(s.permission)) ?? null
}
