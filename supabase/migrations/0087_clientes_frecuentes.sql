-- ═══════════════════════════════════════════════════════════════════════
-- 0087 — Clientes frecuentes: la tarjeta de cliente frecuente
-- ═══════════════════════════════════════════════════════════════════════
--
-- Igual que en ChuchoWash (0056_loyalty), adaptado al lavado:
--
--   UN SELLO = UN CARRO LAVADO DEL CLIENTE
--   Se cuenta la línea de lavado (servicio con programa de máquina: PRO,
--   ÉLITE, SIGNATURE), como v_lavados (0074): visita = carro lavado. Todos
--   los carros del cliente suman a la MISMA tarjeta: la cuenta es por
--   cliente, no por placa. Una orden de tres carros son tres sellos.
--   Quedan fuera las órdenes anuladas y los lavados de $0 (canje de cupón,
--   de seguro de lluvia, o el lavado regalado como premio): un lavado gratis
--   no gana otro.
--
--   PROMOCIONES (loyalty_campaigns)
--   «Cada N lavados, este premio». Una sola activa a la vez: su tarjeta
--   cuenta los lavados desde su fecha de inicio. Cada N lavados el cliente
--   gana un premio, que se entrega en el POS (loyalty_redemptions, ligado a
--   la orden donde se dio) o desde la pantalla Clientes frecuentes.
--
--   EL TICKET
--   Imprime la tarjeta como estaba en esa venta (carritos llenos, cuántos
--   faltan, premios por reclamar): una reimpresión sale igual.
--
-- Permisos:
--   screens.loyalty  la pantalla (quien ya ve Clientes)
--   loyalty.manage   crear, editar, activar y suspender promociones; anular
--                    premios (Super Admin, Administrador, Gerente)
--   loyalty.redeem   entregar el premio (quien cobra en el POS)
-- ═══════════════════════════════════════════════════════════════════════

insert into public.permissions (code, module, description) values
  ('screens.loyalty', 'screens', 'Pantalla: Clientes frecuentes'),
  ('loyalty.manage',  'loyalty', 'Crear, editar, activar y suspender promociones de cliente frecuente'),
  ('loyalty.redeem',  'loyalty', 'Entregar el premio de una tarjeta de cliente frecuente completa')
on conflict (code) do nothing;

-- La pantalla: quien ya ve Clientes.
insert into public.role_permissions (role_id, permission_id)
select rp.role_id, p.id
from public.role_permissions rp
join public.permissions c on c.id = rp.permission_id and c.code = 'screens.customers'
cross join public.permissions p
where p.code = 'screens.loyalty'
on conflict do nothing;

-- Entregar premios: quien cobra en el POS.
insert into public.role_permissions (role_id, permission_id)
select rp.role_id, p.id
from public.role_permissions rp
join public.permissions c on c.id = rp.permission_id and c.code = 'screens.pos'
cross join public.permissions p
where p.code = 'loyalty.redeem'
on conflict do nothing;

-- Super Admin, Administrador y Gerente: todo.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.id in ('00000000-0000-0000-0002-000000000001',
               '00000000-0000-0000-0002-000000000002',
               '00000000-0000-0000-0002-000000000003')
  and p.code in ('screens.loyalty', 'loyalty.manage', 'loyalty.redeem')
on conflict do nothing;


-- ─────────────────────────────────────────────
-- Tablas
-- ─────────────────────────────────────────────
create table if not exists public.loyalty_campaigns (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete restrict,
  name             text not null check (length(trim(name)) > 0),
  visits_required  int  not null check (visits_required between 2 and 50),
  reward           text not null check (length(trim(reward)) > 0),
  description      text,
  starts_on        date not null,
  status           text not null default 'suspendida' check (status in ('activa', 'suspendida')),
  activated_at     timestamptz,
  suspended_at     timestamptz,
  created_by       uuid references public.profiles(id) on delete set null,
  created_by_name  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
-- Una sola promoción activa por organización.
create unique index if not exists loyalty_campaigns_una_activa
  on public.loyalty_campaigns(organization_id) where status = 'activa';

comment on table public.loyalty_campaigns is
  'Promociones de cliente frecuente (0087): cada visits_required lavados, reward. Una activa a la vez.';

create table if not exists public.loyalty_redemptions (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete restrict,
  campaign_id       uuid not null references public.loyalty_campaigns(id) on delete restrict,
  customer_id       uuid not null references public.customers(id) on delete restrict,
  work_order_id     uuid references public.work_orders(id) on delete set null,
  reward            text not null,
  notes             text,
  status            text not null default 'activo' check (status in ('activo', 'anulado')),
  redeemed_by       uuid references public.profiles(id) on delete set null,
  redeemed_by_name  text,
  void_reason       text,
  created_at        timestamptz not null default now()
);
create index if not exists idx_loyalty_redemptions_cliente
  on public.loyalty_redemptions(campaign_id, customer_id) where status = 'activo';
create index if not exists idx_loyalty_redemptions_orden
  on public.loyalty_redemptions(work_order_id) where work_order_id is not null;

comment on table public.loyalty_redemptions is
  'Premios de cliente frecuente entregados (0087), con la orden donde se dieron. anulado = el cliente lo vuelve a tener.';

alter table public.loyalty_campaigns   enable row level security;
alter table public.loyalty_redemptions enable row level security;

drop policy if exists "loyalty_campaigns_select" on public.loyalty_campaigns;
create policy "loyalty_campaigns_select" on public.loyalty_campaigns for select
  using (organization_id = public.get_my_organization_id());

drop policy if exists "loyalty_redemptions_select" on public.loyalty_redemptions;
create policy "loyalty_redemptions_select" on public.loyalty_redemptions for select
  using (organization_id = public.get_my_organization_id()
         and (public.has_permission('screens.loyalty') or public.has_permission('loyalty.redeem')));

revoke all on public.loyalty_campaigns, public.loyalty_redemptions from anon;
grant select on public.loyalty_campaigns, public.loyalty_redemptions to authenticated;

drop trigger if exists audit_loyalty_campaigns on public.loyalty_campaigns;
create trigger audit_loyalty_campaigns
  after insert or update or delete on public.loyalty_campaigns
  for each row execute function public.write_audit_log();
drop trigger if exists audit_loyalty_redemptions on public.loyalty_redemptions;
create trigger audit_loyalty_redemptions
  after insert or update or delete on public.loyalty_redemptions
  for each row execute function public.write_audit_log();


-- ─────────────────────────────────────────────
-- Los lavados que suman a la tarjeta
-- ─────────────────────────────────────────────
-- Una fila por línea de lavado con cobro de un cliente: la base de todo lo
-- que sigue. Misma regla que v_lavados, sin los de $0.
create or replace function public.corsa_lavados_de_cliente(
  p_customer_id uuid, p_desde date default null, p_hasta timestamptz default null
) returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(i.quantity), 0)::int
    from public.work_order_items i
    join public.work_orders wo on wo.id = i.work_order_id
    join public.services s     on s.id = i.service_id
   where wo.customer_id = p_customer_id
     and wo.status <> 'cancelled'
     and s.machine_program is not null
     and i.total > 0
     and (p_desde is null or (wo.created_at at time zone 'America/El_Salvador')::date >= p_desde)
     and (p_hasta is null or wo.created_at <= p_hasta);
$$;
revoke all on function public.corsa_lavados_de_cliente(uuid, date, timestamptz) from public, anon, authenticated;


/**
 * La tarjeta de un cliente en la promoción activa, a un momento dado (null =
 * ahora). El premio entregado en la misma orden cuenta aunque se registre un
 * instante después del cobro.
 *   {campaign_id, name, reward, description, visits_required, starts_on,
 *    lavados, stamps, completed, earned, redeemed, available, lifetime}
 * null si no hay promoción activa.
 */
create or replace function public.corsa_tarjeta_cliente(
  p_customer_id uuid, p_hasta timestamptz default null, p_work_order_id uuid default null
) returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c          public.loyalty_campaigns%rowtype;
  v_lavados  int;
  v_ganados  int;
  v_entreg   int;
begin
  select lc.* into c
    from public.loyalty_campaigns lc
    join public.customers cu on cu.organization_id = lc.organization_id
   where cu.id = p_customer_id and lc.status = 'activa';
  if not found then return null; end if;

  v_lavados := public.corsa_lavados_de_cliente(p_customer_id, c.starts_on, p_hasta);
  v_ganados := v_lavados / c.visits_required;
  select count(*) into v_entreg
    from public.loyalty_redemptions r
   where r.campaign_id = c.id and r.customer_id = p_customer_id and r.status = 'activo'
     and (p_hasta is null or r.created_at <= p_hasta or r.work_order_id = p_work_order_id);

  return jsonb_build_object(
    'campaign_id', c.id, 'name', c.name, 'reward', c.reward, 'description', c.description,
    'visits_required', c.visits_required, 'starts_on', c.starts_on,
    'lavados', v_lavados,
    -- Una tarjeta recién completada sale llena hasta el próximo lavado.
    'stamps', case when v_lavados > 0 and v_lavados % c.visits_required = 0
                   then c.visits_required else v_lavados % c.visits_required end,
    'completed', v_lavados > 0 and v_lavados % c.visits_required = 0,
    'earned', v_ganados, 'redeemed', v_entreg, 'available', greatest(v_ganados - v_entreg, 0),
    'lifetime', public.corsa_lavados_de_cliente(p_customer_id, null, p_hasta));
end;
$$;
revoke all on function public.corsa_tarjeta_cliente(uuid, timestamptz, uuid) from public, anon, authenticated;


-- ─────────────────────────────────────────────
-- Lectura: POS, ticket y pantalla
-- ─────────────────────────────────────────────

/** La tarjeta del cliente ahora mismo (POS, ficha). */
create or replace function public.loyalty_tarjeta_cliente(p_customer_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.has_permission('screens.pos') or public.has_permission('screens.loyalty')
          or public.has_permission('customers.read')) then
    raise exception 'No tienes permiso para ver clientes' using errcode = '42501';
  end if;
  if not exists (select 1 from public.customers
                  where id = p_customer_id and organization_id = public.get_my_organization_id()) then
    return null;
  end if;
  return public.corsa_tarjeta_cliente(p_customer_id, null, null);
end;
$$;
revoke all on function public.loyalty_tarjeta_cliente(uuid) from public, anon;
grant execute on function public.loyalty_tarjeta_cliente(uuid) to authenticated;


/** La tarjeta que va en el ticket de una orden: como estaba en esa venta, y el premio dado ahí. */
create or replace function public.loyalty_tarjeta_de_orden(p_work_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  wo  public.work_orders%rowtype;
  v   jsonb;
begin
  if not (public.has_permission('screens.pos') or public.has_permission('screens.sales')
          or public.has_permission('orders.read')) then
    raise exception 'No tienes permiso para ver ventas' using errcode = '42501';
  end if;
  select * into wo from public.work_orders
   where id = p_work_order_id and organization_id = public.get_my_organization_id();
  if not found or wo.customer_id is null or wo.status = 'cancelled' then return null; end if;

  v := public.corsa_tarjeta_cliente(wo.customer_id, wo.created_at, wo.id);
  if v is null then return null; end if;
  return v || jsonb_build_object('redeemed_here', (
    select reward from public.loyalty_redemptions
     where work_order_id = wo.id and status = 'activo' limit 1));
end;
$$;
revoke all on function public.loyalty_tarjeta_de_orden(uuid) from public, anon;
grant execute on function public.loyalty_tarjeta_de_orden(uuid) to authenticated;


/**
 * Ranking de clientes frecuentes: lavados de todos sus carros (de siempre y
 * del período), visitas (órdenes), gastado, última visita, sus placas y la
 * tarjeta de la promoción activa.
 */
create or replace function public.loyalty_clientes_frecuentes(p_desde date default null, p_hasta date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid := public.get_my_organization_id();
  c     public.loyalty_campaigns%rowtype;
begin
  if not public.has_permission('screens.loyalty') then
    raise exception 'No tienes permiso para ver clientes frecuentes' using errcode = '42501';
  end if;
  select * into c from public.loyalty_campaigns where organization_id = v_org and status = 'activa';

  return coalesce((
    with lav as (
      -- Una fila por línea de lavado con cobro
      select wo.customer_id, wo.id as orden, i.quantity as n,
             (wo.created_at at time zone 'America/El_Salvador')::date as dia
        from public.work_order_items i
        join public.work_orders wo on wo.id = i.work_order_id
        join public.services s     on s.id = i.service_id
       where wo.organization_id = v_org
         and wo.customer_id is not null
         and wo.status <> 'cancelled'
         and s.machine_program is not null
         and i.total > 0
    ), per as (
      select customer_id,
             sum(n)::int as lifetime,
             coalesce(sum(n) filter (where (p_desde is null or dia >= p_desde) and (p_hasta is null or dia <= p_hasta)), 0)::int as in_period,
             count(distinct orden) filter (where (p_desde is null or dia >= p_desde) and (p_hasta is null or dia <= p_hasta))::int as visits,
             coalesce(sum(n) filter (where c.id is not null and dia >= c.starts_on), 0)::int as campaign_lavados,
             max(dia) as last_visit,
             min(dia) as first_visit
        from lav group by customer_id
    ), gasto as (
      select customer_id, sum(total) as total
        from public.work_orders
       where organization_id = v_org and status <> 'cancelled' and customer_id is not null
         and (p_desde is null or (created_at at time zone 'America/El_Salvador')::date >= p_desde)
         and (p_hasta is null or (created_at at time zone 'America/El_Salvador')::date <= p_hasta)
       group by customer_id
    ), red as (
      select customer_id, count(*) as n
        from public.loyalty_redemptions
       where campaign_id = c.id and status = 'activo'
       group by customer_id
    )
    select jsonb_agg(jsonb_build_object(
             'customer_id', cu.id,
             'full_name', coalesce(nullif(trim(cu.trade_name), ''),
                                   nullif(trim(concat_ws(' ', cu.first_name, cu.last_name)), ''),
                                   cu.legal_name, 'Cliente'),
             'phone', cu.phone, 'is_active', cu.active,
             'plates', (select coalesce(jsonb_agg(v.plate order by v.created_at), '[]'::jsonb)
                          from public.vehicles v where v.customer_id = cu.id and v.active and v.plate is not null),
             'lifetime', per.lifetime, 'lavados', per.in_period, 'visits', per.visits,
             'spend', coalesce(gasto.total, 0), 'last_visit', per.last_visit, 'first_visit', per.first_visit,
             'campaign_lavados', per.campaign_lavados,
             'stamps', case when c.id is null then null
                            when per.campaign_lavados > 0 and per.campaign_lavados % c.visits_required = 0 then c.visits_required
                            else per.campaign_lavados % c.visits_required end,
             'earned', case when c.id is null then null else per.campaign_lavados / c.visits_required end,
             'redeemed', coalesce(red.n, 0),
             'available', case when c.id is null then 0
                               else greatest(per.campaign_lavados / c.visits_required - coalesce(red.n, 0), 0) end)
           order by per.in_period desc, per.lifetime desc, per.last_visit desc)
      from per
      join public.customers cu on cu.id = per.customer_id
      left join gasto on gasto.customer_id = per.customer_id
      left join red   on red.customer_id = per.customer_id
     where per.in_period > 0
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.loyalty_clientes_frecuentes(date, date) from public, anon;
grant execute on function public.loyalty_clientes_frecuentes(date, date) to authenticated;


-- ─────────────────────────────────────────────
-- Escritura
-- ─────────────────────────────────────────────

/** Crea (p_id null) o edita una promoción; una nueva nace suspendida. */
create or replace function public.loyalty_guardar_promocion(
  p_id uuid, p_name text, p_visits int, p_reward text,
  p_description text default null, p_starts_on date default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := public.get_my_organization_id();
  v_id  uuid;
begin
  if not public.has_permission('loyalty.manage') then
    raise exception 'No tienes permiso para manejar promociones' using errcode = '42501';
  end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Ponle nombre a la promoción' using errcode = '22023'; end if;
  if p_visits is null or p_visits not between 2 and 50 then
    raise exception 'Los lavados para el premio van de 2 a 50' using errcode = '22023';
  end if;
  if coalesce(trim(p_reward), '') = '' then raise exception 'Indica cuál es el premio' using errcode = '22023'; end if;

  if p_id is null then
    insert into public.loyalty_campaigns (organization_id, name, visits_required, reward, description, starts_on, created_by, created_by_name)
    values (v_org, trim(p_name), p_visits, trim(p_reward), nullif(trim(p_description), ''),
            coalesce(p_starts_on, (now() at time zone 'America/El_Salvador')::date), auth.uid(),
            (select coalesce(nullif(trim(display_name), ''), nullif(trim(concat_ws(' ', first_name, last_name)), ''))
               from public.profiles where id = auth.uid()))
    returning id into v_id;
  else
    update public.loyalty_campaigns
       set name = trim(p_name), visits_required = p_visits, reward = trim(p_reward),
           description = nullif(trim(p_description), ''), starts_on = coalesce(p_starts_on, starts_on), updated_at = now()
     where id = p_id and organization_id = v_org
    returning id into v_id;
    if v_id is null then raise exception 'Promoción no encontrada' using errcode = 'P0002'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.loyalty_guardar_promocion(uuid, text, int, text, text, date) from public, anon;
grant execute on function public.loyalty_guardar_promocion(uuid, text, int, text, text, date) to authenticated;


/** Activa una promoción (suspendiendo la que estaba activa) o la suspende. */
create or replace function public.loyalty_activar_promocion(p_id uuid, p_activa boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := public.get_my_organization_id();
begin
  if not public.has_permission('loyalty.manage') then
    raise exception 'No tienes permiso para manejar promociones' using errcode = '42501';
  end if;
  perform 1 from public.loyalty_campaigns where id = p_id and organization_id = v_org for update;
  if not found then raise exception 'Promoción no encontrada' using errcode = 'P0002'; end if;
  if p_activa then
    update public.loyalty_campaigns set status = 'suspendida', suspended_at = now(), updated_at = now()
     where organization_id = v_org and status = 'activa' and id <> p_id;
    update public.loyalty_campaigns set status = 'activa', activated_at = now(), updated_at = now() where id = p_id;
  else
    update public.loyalty_campaigns set status = 'suspendida', suspended_at = now(), updated_at = now() where id = p_id;
  end if;
end;
$$;
revoke all on function public.loyalty_activar_promocion(uuid, boolean) from public, anon;
grant execute on function public.loyalty_activar_promocion(uuid, boolean) to authenticated;


/** Entrega un premio de la promoción activa (opcionalmente en una orden del cliente). */
create or replace function public.loyalty_entregar_premio(
  p_customer_id uuid, p_work_order_id uuid default null, p_notes text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := public.get_my_organization_id();
  v     jsonb;
  v_id  uuid;
begin
  if not public.has_permission('loyalty.redeem') then
    raise exception 'No tienes permiso para entregar premios' using errcode = '42501';
  end if;
  -- El candado del cliente evita entregar dos veces el mismo premio desde dos cajas.
  perform 1 from public.customers where id = p_customer_id and organization_id = v_org for update;
  if not found then raise exception 'Cliente no encontrado' using errcode = 'P0002'; end if;
  if p_work_order_id is not null and not exists (
    select 1 from public.work_orders
     where id = p_work_order_id and organization_id = v_org and customer_id = p_customer_id and status <> 'cancelled') then
    raise exception 'La orden no es de este cliente' using errcode = '22023';
  end if;

  v := public.corsa_tarjeta_cliente(p_customer_id, null, null);
  if v is null then raise exception 'No hay una promoción activa' using errcode = '22023'; end if;
  if (v->>'available')::int < 1 then
    raise exception 'El cliente aún no completa la tarjeta (% de % lavados)', v->>'stamps', v->>'visits_required'
      using errcode = '22023';
  end if;

  insert into public.loyalty_redemptions (organization_id, campaign_id, customer_id, work_order_id, reward, notes, redeemed_by, redeemed_by_name)
  values (v_org, (v->>'campaign_id')::uuid, p_customer_id, p_work_order_id, v->>'reward', nullif(trim(p_notes), ''), auth.uid(),
          (select coalesce(nullif(trim(display_name), ''), nullif(trim(concat_ws(' ', first_name, last_name)), ''))
             from public.profiles where id = auth.uid()))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.loyalty_entregar_premio(uuid, uuid, text) from public, anon;
grant execute on function public.loyalty_entregar_premio(uuid, uuid, text) to authenticated;


/** Anula un premio entregado por error: el cliente lo vuelve a tener disponible. */
create or replace function public.loyalty_anular_premio(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_permission('loyalty.manage') then
    raise exception 'No tienes permiso para anular premios' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Indica el motivo' using errcode = '22023'; end if;
  update public.loyalty_redemptions set status = 'anulado', void_reason = trim(p_reason)
   where id = p_id and organization_id = public.get_my_organization_id() and status = 'activo';
  if not found then raise exception 'Premio no encontrado' using errcode = 'P0002'; end if;
end;
$$;
revoke all on function public.loyalty_anular_premio(uuid, text) from public, anon;
grant execute on function public.loyalty_anular_premio(uuid, text) to authenticated;
