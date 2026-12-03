import React from 'react'
import { NavLink } from 'react-router-dom'
import { CorsaLogoCompleto } from '../components/ui/CorsaLogoCompleto'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../contexts/ThemeContext'
import { screensOfSection, type ScreenDef } from '../lib/screens'
import { CentroNotificaciones } from '../components/CentroNotificaciones'
import type { Branch } from '../types'

// ─── Icons ─────────────────────────────────────────────────
function Icon({ d, paths, children }: {
  d?: string
  paths?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8"
      style={{ flexShrink: 0 }}>
      {d && <path d={d}/>}
      {paths}
      {children}
    </svg>
  )
}

const icons = {
  dashboard: (
    <Icon>
      <line x1="4" y1="20" x2="4" y2="10"/>
      <line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="20" y1="20" x2="20" y2="14"/>
    </Icon>
  ),
  customers: (
    <Icon>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </Icon>
  ),
  users: (
    <Icon>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M22 11h-6"/>
      <path d="M19 8v6"/>
    </Icon>
  ),
  analytics: (
    <Icon>
      <path d="M3 3v18h18"/>
      <path d="M18 17V9"/>
      <path d="M13 17V5"/>
      <path d="M8 17v-3"/>
    </Icon>
  ),
  receivable: (
    <Icon>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </Icon>
  ),
  payable: (
    <Icon>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
    </Icon>
  ),
  fleets: (
    <Icon>
      <rect x="1" y="7" width="14" height="10"/>
      <path d="M15 10h4l3 3v4h-7z"/>
      <circle cx="6" cy="18" r="1.6"/>
      <circle cx="17.5" cy="18" r="1.6"/>
    </Icon>
  ),
  memberships: (
    <Icon>
      <circle cx="12" cy="8" r="5"/>
      <polyline points="8.5 13 7 22 12 19 17 22 15.5 13"/>
    </Icon>
  ),
  settings: (
    <Icon>
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </Icon>
  ),
  pos: (
    <Icon>
      <rect x="2" y="7" width="20" height="13" rx="1.5"/>
      <path d="M6 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/>
      <line x1="2" y1="12" x2="22" y2="12"/>
    </Icon>
  ),
  orders: (
    <Icon>
      <path d="M9 11l3 3L22 4"/>
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
    </Icon>
  ),
  sun: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4"/>
      <line x1="12" y1="2" x2="12" y2="4"/>
      <line x1="12" y1="20" x2="12" y2="22"/>
      <line x1="4.9" y1="4.9" x2="6.3" y2="6.3"/>
      <line x1="17.7" y1="17.7" x2="19.1" y2="19.1"/>
      <line x1="2" y1="12" x2="4" y2="12"/>
      <line x1="20" y1="12" x2="22" y2="12"/>
      <line x1="4.9" y1="19.1" x2="6.3" y2="17.7"/>
      <line x1="17.7" y1="6.3" x2="19.1" y2="4.9"/>
    </svg>
  ),
}

// Icono por clave de pantalla (src/lib/screens.ts). El "+" del POS es propio
// porque la acción es "crear", no "ver la caja".
const screenIcons: Record<string, React.ReactNode> = {
  pos: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  ),
  orders: icons.orders,
  sales: icons.receivable,
  pos_admin: icons.pos,
  coupons: icons.memberships,
  // Cuponera digital: un cupón con su troquel.
  cuponera: (
    <Icon>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/>
      <line x1="15" y1="7" x2="15" y2="9"/>
      <line x1="15" y1="11" x2="15" y2="13"/>
      <line x1="15" y1="15" x2="15" y2="17"/>
    </Icon>
  ),
  software: (
    <Icon>
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <line x1="8" y1="21" x2="16" y2="21"/>
      <line x1="12" y1="17" x2="12" y2="21"/>
    </Icon>
  ),
  dashboard: icons.dashboard,
  customers: icons.customers,
  // Clientes frecuentes: un carrito con una estrella.
  loyalty: (
    <Icon>
      <path d="M3 17v-3.5l2-1 2.5-3h7l2.5 3 3 1V17h-2"/>
      <path d="M7 17h6"/>
      <circle cx="5.5" cy="17" r="1.8"/>
      <circle cx="15.5" cy="17" r="1.8"/>
      <path d="M19 2.5l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>
    </Icon>
  ),
  analytics: icons.analytics,
  receivables: icons.receivable,
  // Cierres de caja: un billete.
  cash_closes: (
    <Icon>
      <rect x="2" y="6" width="20" height="12" rx="2"/>
      <circle cx="12" cy="12" r="2.5"/>
      <path d="M6 10v4"/>
      <path d="M18 10v4"/>
    </Icon>
  ),
  payables: icons.payable,
  fleets: icons.fleets,
  memberships: icons.memberships,
  settings: icons.settings,
  users: icons.users,
  // Las dos máquinas de lavado, con su indicador.
  machines: (
    <Icon>
      <rect x="3" y="5" width="18" height="14" rx="2"/>
      <path d="M7 9v6"/>
      <path d="M12 9v6"/>
      <circle cx="17" cy="12" r="1.4"/>
    </Icon>
  ),
  // Contabilidad. Nota de crédito: un documento con un menos.
  acc_nc: (
    <Icon>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="9" y1="14" x2="15" y2="14"/>
    </Icon>
  ),
  // Sujeto excluido: una compra a una persona.
  acc_fsee: (
    <Icon>
      <circle cx="9" cy="7" r="4"/>
      <path d="M2 21v-2a4 4 0 0 1 4-4h6"/>
      <line x1="18" y1="14" x2="18" y2="22"/>
      <line x1="14" y1="18" x2="22" y2="18"/>
    </Icon>
  ),
  // Invalidación: un documento tachado.
  acc_inv: (
    <Icon>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="9" y1="12" x2="15" y2="18"/>
      <line x1="15" y1="12" x2="9" y2="18"/>
    </Icon>
  ),
  // Correlativos: la numeración.
  acc_corr: (
    <Icon>
      <line x1="4" y1="9" x2="20" y2="9"/>
      <line x1="4" y1="15" x2="20" y2="15"/>
      <line x1="10" y1="3" x2="8" y2="21"/>
      <line x1="16" y1="3" x2="14" y2="21"/>
    </Icon>
  ),
  // Paraguas: el seguro de lluvia.
  rain: (
    <Icon>
      <path d="M12 3a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z"/>
      <line x1="12" y1="10" x2="12" y2="18"/>
      <path d="M9 18a1.5 1.5 0 0 0 3 0"/>
    </Icon>
  ),
}

function getInitials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2)
    .map(w => w[0].toUpperCase()).join('')
}

// ─── Sidebar Item ────────────────────────────────────────────
function SidebarLink({ to, icon, label, exact = false }: {
  to: string; icon: React.ReactNode; label: string; exact?: boolean
}) {
  return (
    <NavLink
      to={to}
      end={exact}
      className={({ isActive }) =>
        `sidebar-item${isActive ? ' active' : ''}`
      }
    >
      <span className="sidebar-icon">{icon}</span>
      <span>{label}</span>
    </NavLink>
  )
}

// ─── Section Header ──────────────────────────────────────────
function SectionActive({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="sidebar-item active-section" style={{ cursor: 'default' }}>
      <span className="sidebar-icon" style={{ color: 'var(--lima)' }}>{icon}</span>
      <span>{label}</span>
    </div>
  )
}

// ─── Branch Selector ─────────────────────────────────────────
function BranchSelector() {
  const { accessibleBranches, currentBranch, setCurrentBranch } = useAuth()
  if (accessibleBranches.length <= 1) {
    return null
  }
  return (
    <select
      id="branch-selector"
      value={currentBranch?.id ?? ''}
      onChange={e => {
        const branch = accessibleBranches.find(b => b.id === e.target.value)
        if (branch) setCurrentBranch(branch as Branch)
      }}
      style={{
        width: '100%',
        background: 'rgba(255,255,255,0.08)',
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.14)',
        borderRadius: 16,
        padding: '9px 12px',
        fontSize: 13,
        cursor: 'pointer',
        fontFamily: 'inherit',
      }}
    >
      {accessibleBranches.map(b => (
        <option key={b.id} value={b.id} style={{ background: 'var(--rail-bg)' }}>
          {(b as Branch).name}
        </option>
      ))}
    </select>
  )
}

// ─── Main Sidebar ────────────────────────────────────────────
export function Sidebar() {
  const { profile, currentBranch, signOut, hasPermission } = useAuth()
  const { isDark, toggleTheme } = useTheme()

  const displayName = profile
    ? `${profile.first_name} ${profile.last_name}`.trim()
    : 'Usuario'
  const initials = getInitials(displayName)
  const branchName = (currentBranch as Branch | null)?.name ?? 'CORSA'

  const visible = (section: 'caja' | 'administracion' | 'contabilidad') =>
    screensOfSection(section).filter(sc => hasPermission(sc.permission))

  const caja = visible('caja')
  const admin = visible('administracion')
  const contabilidad = visible('contabilidad')

  const renderLink = (sc: ScreenDef) => (
    <SidebarLink key={sc.key} to={sc.path} icon={screenIcons[sc.key]} label={sc.label}/>
  )

  return (
    <aside className="sidebar">
      {/* El logo completo, la misma pieza que en la pantalla de ingreso.
          Antes era el símbolo con la palabra en HTML al lado: el bloqueo entre
          símbolo, CORSA y CARWASH es parte del logo, y rearmarlo con CSS da un
          parecido. */}
      <div className="sidebar-logo">
        <CorsaLogoCompleto width={160}/>
      </div>

      {/* Navegación — derivada de src/lib/screens.ts y filtrada por permisos.
          Una sección sin ninguna pantalla visible no se dibuja. */}
      {caja.length > 0 && (
        <div className="sidebar-section">
          <SectionActive icon={icons.pos} label="Caja"/>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 4 }}>
            {caja.map(renderLink)}
          </div>
        </div>
      )}

      {caja.length > 0 && admin.length > 0 && <div className="sidebar-divider"/>}

      {admin.length > 0 && (
        <div className="sidebar-section">
          <SectionActive icon={icons.dashboard} label="Administración"/>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 4 }}>
            {admin.map(renderLink)}
          </div>
        </div>
      )}

      {/* Contabilidad: documentos fiscales que no nacen de una venta. */}
      {contabilidad.length > 0 && (caja.length > 0 || admin.length > 0) && <div className="sidebar-divider"/>}

      {contabilidad.length > 0 && (
        <div className="sidebar-section">
          <SectionActive icon={icons.receivable} label="Contabilidad"/>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 4 }}>
            {contabilidad.map(renderLink)}
          </div>
        </div>
      )}

      <div style={{ flex: 1 }}/>

      {/* La campana, arriba del selector de sucursal: es lo que se mira al
          volver a la computadora después de un rato, y el pie del riel es lo
          único que está siempre a la vista sin importar en qué pantalla se
          esté. El panel se abre hacia arriba por eso mismo. */}
      <CentroNotificaciones/>

      {/* Branch selector */}
      <BranchSelector/>

      {/* Theme toggle */}
      <button
        id="btn-theme-toggle"
        className="sidebar-theme-toggle"
        onClick={toggleTheme}
        aria-label={isDark ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
      >
        {icons.sun}
        <span className="sidebar-theme-toggle-label">Turno {isDark ? 'noche' : 'día'}</span>
        <div className="sidebar-toggle-track">
          <div className="sidebar-toggle-dot" style={{ left: isDark ? 16 : 2 }}/>
        </div>
      </button>

      {/* User */}
      <div className="sidebar-user">
        <div className="sidebar-avatar">{initials}</div>
        <div style={{ minWidth: 0 }}>
          <div className="sidebar-user-name">{displayName}</div>
          <div className="sidebar-user-role">{branchName}</div>
        </div>
        <button
          id="btn-logout"
          onClick={signOut}
          title="Cerrar sesión"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)', fontSize: 18, padding: '2px 4px', marginLeft: 'auto' }}
          aria-label="Cerrar sesión"
        >
          →
        </button>
      </div>
    </aside>
  )
}
