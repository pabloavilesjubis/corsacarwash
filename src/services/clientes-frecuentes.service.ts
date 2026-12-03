/**
 * CORSA Carwash — Clientes frecuentes (0087)
 *
 * La tarjeta de cliente frecuente, como en ChuchoWash: cada carro lavado del
 * cliente es un sello, y todos sus carros suman a la misma tarjeta. Una sola
 * promoción activa a la vez; cada N lavados el cliente gana el premio, que se
 * entrega en el POS o desde la pantalla Clientes frecuentes.
 *
 * La cuenta vive en el servidor: acá sólo se lee y se pide.
 */
import { supabase } from '../lib/supabase'
import type { TicketTarjeta } from '../lib/ticket/corsaTicket'

const db = () => supabase as any

export interface PromocionFrecuente {
  id: string
  name: string
  visits_required: number
  reward: string
  description: string | null
  starts_on: string
  status: 'activa' | 'suspendida'
  activated_at: string | null
  suspended_at: string | null
  created_by_name: string | null
  created_at: string
}

/** La tarjeta de un cliente en la promoción activa. */
export interface TarjetaFrecuente {
  campaign_id: string
  name: string
  reward: string
  description: string | null
  visits_required: number
  starts_on: string
  /** Lavados desde que empezó la promoción. */
  lavados: number
  /** Carritos llenos de la tarjeta actual (una recién completada sale llena). */
  stamps: number
  completed: boolean
  earned: number
  redeemed: number
  available: number
  /** Lavados de siempre. */
  lifetime: number
  /** Sólo en la tarjeta de una orden: el premio entregado en esa orden. */
  redeemed_here?: string | null
}

export interface ClienteFrecuente {
  customer_id: string
  full_name: string
  phone: string | null
  is_active: boolean
  plates: string[]
  lifetime: number
  /** Lavados en el período. */
  lavados: number
  /** Órdenes en el período. */
  visits: number
  spend: number
  last_visit: string
  first_visit: string
  campaign_lavados: number
  stamps: number | null
  earned: number | null
  redeemed: number
  available: number
}

export interface PremioEntregado {
  id: string
  customer_id: string
  work_order_id: string | null
  reward: string
  notes: string | null
  status: 'activo' | 'anulado'
  redeemed_by_name: string | null
  created_at: string
  customer_name: string
  order_number: string | null
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(error.message || 'No se pudo completar la operación')
  return data as T
}

const num = (v: unknown) => Number(v ?? 0)

function normalizarTarjeta(t: any): TarjetaFrecuente | null {
  if (!t) return null
  return {
    ...t,
    visits_required: num(t.visits_required), lavados: num(t.lavados), stamps: num(t.stamps),
    earned: num(t.earned), redeemed: num(t.redeemed), available: num(t.available), lifetime: num(t.lifetime),
  }
}

export async function listarPromociones(): Promise<PromocionFrecuente[]> {
  const { data, error } = await db().from('loyalty_campaigns').select('*')
    .order('status').order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as PromocionFrecuente[]
}

export const clientesFrecuentes = async (desde: string | null, hasta: string | null): Promise<ClienteFrecuente[]> =>
  ((await rpc<any[]>('loyalty_clientes_frecuentes', { p_desde: desde, p_hasta: hasta })) ?? []).map(r => ({
    ...r, plates: r.plates ?? [], lifetime: num(r.lifetime), lavados: num(r.lavados), visits: num(r.visits),
    spend: num(r.spend), campaign_lavados: num(r.campaign_lavados), redeemed: num(r.redeemed), available: num(r.available),
  }))

/** La tarjeta del cliente ahora (POS). null sin promoción activa. */
export const tarjetaDeCliente = async (customerId: string) =>
  normalizarTarjeta(await rpc('loyalty_tarjeta_cliente', { p_customer_id: customerId }))

/** La tarjeta como estaba en una orden (ticket y reimpresión). */
export const tarjetaDeOrden = async (workOrderId: string) =>
  normalizarTarjeta(await rpc('loyalty_tarjeta_de_orden', { p_work_order_id: workOrderId }))

export const guardarPromocion = (p: {
  id: string | null; name: string; visits: number; reward: string; description: string; startsOn: string
}) => rpc<string>('loyalty_guardar_promocion', {
  p_id: p.id, p_name: p.name, p_visits: p.visits, p_reward: p.reward, p_description: p.description, p_starts_on: p.startsOn,
})

export const activarPromocion = (id: string, activa: boolean) =>
  rpc<void>('loyalty_activar_promocion', { p_id: id, p_activa: activa })

export const entregarPremio = (customerId: string, workOrderId: string | null = null, notas: string | null = null) =>
  rpc<string>('loyalty_entregar_premio', { p_customer_id: customerId, p_work_order_id: workOrderId, p_notes: notas })

export const anularPremio = (id: string, motivo: string) =>
  rpc<void>('loyalty_anular_premio', { p_id: id, p_reason: motivo })

export async function listarPremios(campaignId: string): Promise<PremioEntregado[]> {
  const { data, error } = await db().from('loyalty_redemptions')
    .select('id, customer_id, work_order_id, reward, notes, status, redeemed_by_name, created_at')
    .eq('campaign_id', campaignId).order('created_at', { ascending: false }).limit(50)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as Omit<PremioEntregado, 'customer_name' | 'order_number'>[]
  const clientes = [...new Set(rows.map(r => r.customer_id))]
  const ordenes = [...new Set(rows.map(r => r.work_order_id).filter(Boolean))] as string[]
  const [cs, os] = await Promise.all([
    clientes.length
      ? db().from('customers').select('id, first_name, last_name, trade_name, legal_name').in('id', clientes).then((r: any) => r.data ?? [])
      : [],
    ordenes.length
      ? db().from('work_orders').select('id, order_number').in('id', ordenes).then((r: any) => r.data ?? [])
      : [],
  ])
  const nombre = new Map<string, string>(cs.map((c: any) => [c.id,
    (c.trade_name?.trim() || [c.first_name, c.last_name].filter(Boolean).join(' ').trim() || c.legal_name || 'Cliente')]))
  const orden = new Map<string, string>(os.map((o: any) => [o.id, o.order_number]))
  return rows.map(r => ({
    ...r, customer_name: nombre.get(r.customer_id) ?? '—', order_number: r.work_order_id ? orden.get(r.work_order_id) ?? null : null,
  }))
}

/** La tarjeta en la forma del ticket. */
export function tarjetaParaTicket(t: TarjetaFrecuente | null | undefined): TicketTarjeta | undefined {
  if (!t) return undefined
  return {
    promocion: t.name,
    premio: t.reward,
    lavadosRequeridos: t.visits_required,
    sellos: t.stamps,
    completa: t.completed,
    disponibles: t.available,
    entregadoHoy: t.redeemed_here ?? null,
    lavadosTotales: t.lifetime,
  }
}

/** La tarjeta de una orden para su ticket; nunca frena la impresión. */
export async function tarjetaTicketDeOrden(workOrderId: string | null | undefined): Promise<TicketTarjeta | undefined> {
  if (!workOrderId) return undefined
  try {
    return tarjetaParaTicket(await tarjetaDeOrden(workOrderId))
  } catch {
    return undefined
  }
}
