/**
 * CORSA Carwash — Clientes frecuentes (0087)
 *
 * Como en ChuchoWash: el ranking de quiénes vienen más y la promoción de la
 * tarjeta de cliente frecuente. Todos los carros de un cliente suman a su
 * tarjeta: la cuenta es por cliente, no por placa. Solo una promoción activa
 * a la vez; el ticket imprime la tarjeta de la activa.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'
import { Modal } from '../components/ui/Modal'
import { Carritos } from '../components/pos/TarjetaFrecuente'
import {
  activarPromocion, anularPremio, clientesFrecuentes, entregarPremio, guardarPromocion, listarPremios, listarPromociones,
  type ClienteFrecuente, type PremioEntregado, type PromocionFrecuente,
} from '../services/clientes-frecuentes.service'
import { formatearFecha, formatearFechaHora, hoyLocal, sumarDias } from '../utils/fecha'

const PERIODOS = [
  { id: 'mes', label: 'Este mes' },
  { id: '3m', label: '3 meses' },
  { id: 'anio', label: 'Este año' },
  { id: 'siempre', label: 'Siempre' },
] as const
type Periodo = typeof PERIODOS[number]['id']

function rango(p: Periodo): [string | null, string | null] {
  const hoy = hoyLocal()
  if (p === 'siempre') return [null, null]
  if (p === 'anio') return [`${hoy.slice(0, 4)}-01-01`, hoy]
  if (p === 'mes') return [`${hoy.slice(0, 7)}-01`, hoy]
  return [sumarDias(hoy, -90), hoy]
}
const dia = (iso: string) => formatearFecha(`${iso}T12:00:00`)
const money = (n: number) => `$${(Number(n) || 0).toFixed(2)}`

export function ClientesFrecuentesPage() {
  const { hasPermission } = useAuth()
  const puedeManejar = hasPermission('loyalty.manage')
  const puedeEntregar = hasPermission('loyalty.redeem')

  const [periodo, setPeriodo] = useState<Periodo>('3m')
  const [buscar, setBuscar] = useState('')
  const [ranking, setRanking] = useState<ClienteFrecuente[] | null>(null)
  const [promos, setPromos] = useState<PromocionFrecuente[] | null>(null)
  const [premios, setPremios] = useState<PremioEntregado[] | null>(null)
  const [editando, setEditando] = useState<PromocionFrecuente | 'nueva' | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const activa = promos?.find(p => p.status === 'activa') ?? null
  const [desde, hasta] = rango(periodo)

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [r, ps] = await Promise.all([clientesFrecuentes(desde, hasta), listarPromociones()])
      setRanking(r); setPromos(ps)
      const act = ps.find(p => p.status === 'activa')
      setPremios(act ? await listarPremios(act.id) : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar')
      setRanking(r => r ?? []); setPromos(p => p ?? [])
    }
  }, [desde, hasta])
  useEffect(() => { cargar() }, [cargar])

  const filas = useMemo(() => {
    const q = buscar.trim().toLowerCase()
    return (ranking ?? []).filter(r => !q || `${r.full_name} ${r.phone ?? ''} ${r.plates.join(' ')}`.toLowerCase().includes(q))
  }, [ranking, buscar])
  const totales = useMemo(() => (ranking ?? []).reduce((t, r) => ({
    clientes: t.clientes + 1, lavados: t.lavados + r.lavados, porEntregar: t.porEntregar + r.available,
  }), { clientes: 0, lavados: 0, porEntregar: 0 }), [ranking])

  const accion = async (clave: string, fn: () => Promise<unknown>, ok?: string) => {
    setOcupado(clave)
    try {
      await fn()
      if (ok) toast.success(ok)
      await cargar()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo completar')
    }
    setOcupado(null)
  }
  const alternar = (p: PromocionFrecuente) => {
    const activar = p.status !== 'activa'
    if (activar && activa && !window.confirm(`Solo puede haber una promoción activa: «${activa.name}» quedará suspendida. ¿Continuar?`)) return
    if (!activar && !window.confirm(`¿Suspender «${p.name}»? Los tickets dejan de imprimir la tarjeta hasta que actives una promoción.`)) return
    void accion(p.id, () => activarPromocion(p.id, activar), activar ? 'Promoción activada' : 'Promoción suspendida')
  }
  const entregar = (r: ClienteFrecuente) => {
    if (!activa || !window.confirm(`¿Entregar «${activa.reward}» a ${r.full_name}?`)) return
    void accion(r.customer_id, () => entregarPremio(r.customer_id, null, 'Entregado desde Clientes frecuentes'), 'Premio entregado')
  }

  return (
    <div className="page-inner">
      <div className="page-header">
        <div className="page-header-left">
          <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 34, letterSpacing: '-0.025em' }}>Clientes frecuentes</h1>
          <div className="page-header-sub">Quiénes vienen más y la tarjeta de cliente frecuente · todos los carros del cliente suman</div>
        </div>
      </div>

      <div className="kpi-grid">
        {[
          { label: 'Promoción activa', value: activa ? activa.name : 'Ninguna', sub: activa ? `${activa.visits_required} lavados → ${activa.reward}` : 'Los tickets no imprimen tarjeta' },
          { label: 'Clientes con lavados', value: String(totales.clientes), sub: PERIODOS.find(p => p.id === periodo)?.label },
          { label: 'Lavados', value: String(totales.lavados), sub: 'cada carro lavado con cobro' },
          { label: 'Premios por entregar', value: String(totales.porEntregar), sub: activa ? `de «${activa.name}»` : '—' },
        ].map(k => (
          <div key={k.label} className="kpi-card">
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value" style={k.label === 'Promoción activa' ? { fontSize: 20 } : undefined}>{k.value}</div>
            {k.sub && <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>{k.sub}</div>}
          </div>
        ))}
      </div>
      {error && <div style={{ color: 'var(--color-danger-text)', fontSize: 13 }}>{error}</div>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
        {/* ── Ranking ── */}
        <div style={{ flex: '2 1 600px', minWidth: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: 12, borderBottom: '1px solid var(--border)' }}>
            <div className="filter-pills">
              {PERIODOS.map(p => (
                <button key={p.id} className={`filter-pill${periodo === p.id ? ' active' : ''}`} onClick={() => setPeriodo(p.id)}>{p.label}</button>
              ))}
            </div>
            <input className="corsa-input" style={{ flex: '1 1 200px' }} placeholder="Cliente, teléfono o placa…"
              value={buscar} onChange={e => setBuscar(e.target.value)}/>
          </div>
          {!ranking ? (
            <div className="loading-center"><div className="spinner"/><span>Cargando…</span></div>
          ) : filas.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">Sin clientes con lavados en este período</div>
              <div className="empty-state-sub">Se cuentan los lavados cobrados a un cliente identificado en caja.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="corsa-table">
                <thead>
                  <tr>
                    <th style={{ width: 36, textAlign: 'right' }}>#</th>
                    <th>Cliente y carros</th>
                    <th style={{ textAlign: 'right' }} title="Carros lavados en el período">Lavados</th>
                    <th style={{ textAlign: 'right' }} title="Órdenes en el período">Visitas</th>
                    <th style={{ textAlign: 'right' }}>Gastado</th>
                    <th>Última</th>
                    <th>Tarjeta</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((r, i) => (
                    <tr key={r.customer_id} style={r.is_active ? undefined : { opacity: 0.6 }}>
                      <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{i + 1}</td>
                      <td>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{r.full_name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }} className="truncate">
                          {r.plates.length ? `${r.plates.length} carro${r.plates.length > 1 ? 's' : ''}: ${r.plates.join(', ')}` : 'sin carros activos'}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }}>
                        {r.lavados}
                        {r.lifetime > r.lavados && <div style={{ fontSize: 10.5, fontWeight: 400, color: 'var(--text-secondary)' }}>{r.lifetime} en total</div>}
                      </td>
                      <td style={{ textAlign: 'right' }}>{r.visits}</td>
                      <td style={{ textAlign: 'right' }}>{money(r.spend)}</td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12.5, color: 'var(--text-secondary)' }}>{dia(r.last_visit)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {activa && r.stamps != null ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <Carritos llenos={r.stamps} total={activa.visits_required} size={18} wrap={false}/>
                            {r.available > 0 && (puedeEntregar ? (
                              <button className="btn btn-sm btn-primary" disabled={ocupado === r.customer_id} onClick={() => entregar(r)}
                                title={`Entregar ${activa.reward}`}>
                                {r.available > 1 ? `${r.available} premios` : 'Entregar premio'}
                              </button>
                            ) : <span className="badge badge-orange">{r.available} premio(s)</span>)}
                          </span>
                        ) : <span style={{ color: 'var(--text-secondary)' }}>—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Promociones y premios ── */}
        <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>Promociones</span>
              {puedeManejar && <button className="btn btn-sm btn-primary" onClick={() => setEditando('nueva')}>+ Nueva</button>}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              Solo una activa a la vez. El ticket imprime la tarjeta de la activa.
            </div>
            {!promos ? <div className="loading-center"><div className="spinner"/></div> : promos.length === 0 ? (
              <div style={{ marginTop: 10, padding: 12, borderRadius: 10, background: 'var(--subtle-bg)', fontSize: 12.5, color: 'var(--text-secondary)', textAlign: 'center' }}>
                Aún no hay promociones. Crea la primera: cada cuántos lavados y cuál es el premio.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {promos.map(p => (
                  <div key={p.id} style={{ padding: 10, borderRadius: 10, border: `1px solid ${p.status === 'activa' ? 'var(--corsa-green)' : 'var(--border)'}` }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
                          <span className="truncate">{p.name}</span>
                          <span className={`badge ${p.status === 'activa' ? 'badge-green' : 'badge-neutral'}`}>{p.status}</span>
                        </div>
                        <div style={{ fontSize: 12.5, marginTop: 2 }}>Cada <b>{p.visits_required}</b> lavados: <b>{p.reward}</b></div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          Cuenta desde {dia(p.starts_on)}{p.description ? ` · ${p.description}` : ''}
                        </div>
                      </div>
                      {puedeManejar && (
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-sm btn-ghost" onClick={() => setEditando(p)}>Editar</button>
                          <button className="btn btn-sm btn-ghost" disabled={ocupado === p.id} onClick={() => alternar(p)}>
                            {p.status === 'activa' ? 'Suspender' : 'Activar'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activa && (
            <div className="card" style={{ padding: 14 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Premios entregados</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>De «{activa.name}». En caja se entregan al cobrar.</div>
              {!premios ? <div className="loading-center"><div className="spinner"/></div> : premios.length === 0 ? (
                <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--text-secondary)' }}>Ninguno todavía.</div>
              ) : (
                <div style={{ marginTop: 6 }}>
                  {premios.map(r => (
                    <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderBottom: '1px solid var(--border)',
                      ...(r.status === 'anulado' ? { opacity: 0.5, textDecoration: 'line-through' } : {}) }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700 }} className="truncate">{r.customer_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {formatearFechaHora(r.created_at)}{r.order_number ? ` · orden ${r.order_number}` : ''}{r.redeemed_by_name ? ` · ${r.redeemed_by_name}` : ''}
                        </div>
                      </div>
                      {puedeManejar && r.status === 'activo' && (
                        <button className="btn btn-sm btn-ghost" title="Anular entrega" onClick={() => {
                          const motivo = window.prompt('¿Por qué se anula? El cliente vuelve a tener el premio disponible.')
                          if (motivo?.trim()) void accion(r.id, () => anularPremio(r.id, motivo), 'Entrega anulada')
                        }}>Anular</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {editando && (
        <ModalPromocion promo={editando === 'nueva' ? null : editando} activa={activa}
          onClose={() => setEditando(null)} onSaved={cargar}/>
      )}
    </div>
  )
}

/** Nueva o editada: primero cada cuántos lavados, después el premio. */
function ModalPromocion({ promo: c, activa, onClose, onSaved }: {
  promo: PromocionFrecuente | null; activa: PromocionFrecuente | null; onClose: () => void; onSaved: () => void
}) {
  const [nombre, setNombre] = useState(c?.name ?? '')
  const [lavados, setLavados] = useState(c ? String(c.visits_required) : '')
  const [premio, setPremio] = useState(c?.reward ?? '')
  const [detalle, setDetalle] = useState(c?.description ?? '')
  const [desde, setDesde] = useState(c?.starts_on ?? hoyLocal())
  const [activar, setActivar] = useState(!c && !activa)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const n = Number(lavados)
  const nOk = Number.isInteger(n) && n >= 2 && n <= 50

  const guardar = async () => {
    if (!nombre.trim()) return setError('Ponle nombre a la promoción.')
    if (!nOk) return setError('Los lavados para el premio van de 2 a 50.')
    if (!premio.trim()) return setError(`Indica cuál es el premio al completar ${n} lavados.`)
    setGuardando(true); setError(null)
    try {
      const id = await guardarPromocion({ id: c?.id ?? null, name: nombre, visits: n, reward: premio, description: detalle, startsOn: desde })
      if (activar && c?.status !== 'activa') await activarPromocion(id, true)
      toast.success('Promoción guardada')
      onSaved(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
      setGuardando(false)
    }
  }

  const campo = (label: string, el: React.ReactNode) => (
    <label style={{ display: 'block' }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>{label}</div>
      {el}
    </label>
  )

  return (
    <Modal open onClose={onClose} title={c ? 'Editar promoción' : 'Nueva promoción'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          Tarjeta de cliente frecuente: cada carro lavado del cliente suma un carrito, sin importar la placa.
        </div>
        {campo('Nombre', <input className="corsa-input" style={{ width: '100%' }} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej. Tarjeta CORSA"/>)}
        {campo('¿Cada cuántos lavados hay premio?', <input className="corsa-input" style={{ width: 120 }} inputMode="numeric" value={lavados}
          onChange={e => setLavados(e.target.value.replace(/\D/g, ''))} placeholder="Ej. 6"/>)}
        {nOk && (
          <div style={{ padding: 12, borderRadius: 10, background: 'var(--subtle-bg)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Carritos llenos={0} total={n} size={26}/>
            {campo(`Al completar ${n} lavados, ¿cuál es el premio?`, <input className="corsa-input" style={{ width: '100%' }} value={premio}
              onChange={e => setPremio(e.target.value)} placeholder="Ej. Lavado ÉLITE gratis" autoFocus={!c}/>)}
          </div>
        )}
        {campo('Detalle (opcional)', <input className="corsa-input" style={{ width: '100%' }} value={detalle} onChange={e => setDetalle(e.target.value)} placeholder="Ej. Válido en carro mediano"/>)}
        {campo('Cuenta los lavados desde', <input type="date" className="corsa-input" style={{ width: 180 }} value={desde} max={hoyLocal()}
          onChange={e => e.target.value && setDesde(e.target.value)}/>)}
        {c && nOk && n !== c.visits_required && (
          <div style={{ fontSize: 11.5, color: 'var(--color-warning-text)' }}>Cambiar los lavados cambia la tarjeta de todos los clientes en esta promoción.</div>
        )}
        {c?.status !== 'activa' && (
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={activar} onChange={e => setActivar(e.target.checked)} style={{ marginTop: 2, accentColor: 'var(--corsa-green)' }}/>
            <span>Activarla al guardar
              {activa && activa.id !== c?.id && <span style={{ display: 'block', fontSize: 11.5, color: 'var(--color-warning-text)' }}>Se suspende «{activa.name}»: solo una promoción activa a la vez.</span>}
            </span>
          </label>
        )}
        {error && <div role="alert" style={{ fontSize: 12.5, color: 'var(--color-danger-text)' }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-ghost" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button className="btn btn-primary" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </Modal>
  )
}
