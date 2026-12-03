/**
 * Tarjeta de cliente frecuente en pantalla (0087): los mismos carritos del
 * ticket. Negro = lavado hecho; en blanco = por hacer; el último, en un
 * círculo, es el premio.
 */
import type { TarjetaFrecuente } from '../../services/clientes-frecuentes.service'

const CUERPO = 'M1.6 15.2V12.6c0-.7.5-1.3 1.2-1.5l3.1-.8 2.7-3.2c.4-.5 1-.8 1.7-.8h5.1c.7 0 1.3.3 1.7.8l2.6 3.1 2 .5c.7.2 1.2.8 1.2 1.5v2.8c0 .5-.4.9-.9.9h-1.4a2.5 2.5 0 0 0-5 0H8.6a2.5 2.5 0 0 0-5 0H2.5c-.5 0-.9-.4-.9-.9z'
const VENTANAS = 'M8.3 10.2l1.9-2.3c.2-.2.4-.3.7-.3h2v2.6zM14.1 7.6h1.1c.3 0 .5.1.7.3l1.9 2.3h-3.7z'

function Carrito({ lleno, premio, size }: { lleno: boolean; premio: boolean; size: number }) {
  const color = lleno ? 'var(--text-primary)' : 'var(--text-secondary)'
  const svg = (
    <svg width={premio ? size * 0.78 : size} height={premio ? size * 0.78 : size} viewBox="0 0 24 24" aria-hidden="true">
      {lleno ? (
        <>
          <path d={CUERPO} fill={color}/>
          <path d={VENTANAS} fill="var(--surface)"/>
          <circle cx="6.1" cy="16.1" r="1.9" fill={color}/>
          <circle cx="17.9" cy="16.1" r="1.9" fill={color}/>
        </>
      ) : (
        <g fill="none" stroke={color} strokeWidth="1.3" strokeLinejoin="round">
          <path d={CUERPO}/>
          <path d={VENTANAS}/>
          <circle cx="6.1" cy="16.1" r="1.9" fill="var(--surface)"/>
          <circle cx="17.9" cy="16.1" r="1.9" fill="var(--surface)"/>
        </g>
      )}
    </svg>
  )
  return (
    <span style={{
      width: size, height: size, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      ...(premio ? { border: `1.5px solid ${lleno ? 'var(--corsa-orange)' : 'var(--border)'}`, borderRadius: '50%' } : {}),
    }}>{svg}</span>
  )
}

export function Carritos({ llenos, total, size = 22, wrap = true }: { llenos: number; total: number; size?: number; wrap?: boolean }) {
  return (
    <span role="img" aria-label={`${llenos} de ${total} lavados`}
      style={{ display: 'inline-flex', gap: 3, flexWrap: wrap ? 'wrap' : 'nowrap', alignItems: 'center' }}>
      {Array.from({ length: total }, (_, i) => <Carrito key={i} lleno={i < llenos} premio={i === total - 1} size={size}/>)}
    </span>
  )
}

/** La tarjeta del cliente en caja; un premio ganado se puede entregar con esta venta. */
export function TarjetaFrecuenteBanner({ tarjeta: t, entregar, onEntregar, puedeEntregar }: {
  tarjeta: TarjetaFrecuente
  entregar: boolean
  onEntregar: (v: boolean) => void
  puedeEntregar: boolean
}) {
  const faltan = t.visits_required - t.stamps
  const conPremio = t.available > 0
  return (
    <div style={{
      marginTop: 10, padding: '9px 12px', borderRadius: 12,
      border: `1px solid ${conPremio ? 'var(--corsa-orange)' : 'var(--border)'}`,
      background: conPremio ? 'var(--accent-tint)' : 'var(--surface)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>Cliente frecuente · {t.name}</span>
        <Carritos llenos={t.stamps} total={t.visits_required}/>
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
        {t.completed
          ? <>Tarjeta completa · ganó <b>{t.reward}</b></>
          : <>{t.stamps} de {t.visits_required} · {faltan === 1 ? 'le falta 1 lavado' : `le faltan ${faltan} lavados`} para <b>{t.reward}</b></>}
        {' · '}{t.lifetime} lavados en total (todos sus carros)
      </div>
      {conPremio && (puedeEntregar ? (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7, fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
          <input type="checkbox" checked={entregar} onChange={e => onEntregar(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--corsa-green)' }}/>
          Entregar «{t.reward}» en esta venta{t.available > 1 ? ` (tiene ${t.available})` : ''}
        </label>
      ) : (
        <div style={{ marginTop: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
          Tiene premio por reclamar: {t.reward}
        </div>
      ))}
      {entregar && (
        <div style={{ marginTop: 4, fontSize: 11, color: 'var(--text-secondary)' }}>
          Cobra el lavado del premio en $0 (o con el descuento que corresponda): un lavado de $0 no suma carrito.
        </div>
      )}
    </div>
  )
}
