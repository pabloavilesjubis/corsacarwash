-- ============================================================
-- Migration: 0088_arte_cupon_inversiones_alpha.sql
-- Description: Arte propio de los cupones de INVERSIONES ALPHA, SA DE CV
--   (/cupones/fondo-cupon-inversiones-alpha.png, logo Maverick International).
--   Igual que TP en 0085: se busca por nombre y sólo se asigna si hay
--   exactamente un cliente que coincide; si no, se avisa y queda el genérico.
-- ============================================================
do $$
declare
  v_ids uuid[];
begin
  select array_agg(id) into v_ids
    from public.customers
   where coalesce(legal_name, '') ilike '%inversiones alpha%'
      or coalesce(trade_name, '') ilike '%inversiones alpha%';

  if coalesce(array_length(v_ids, 1), 0) = 1 then
    update public.customers
       set fondo_cupon = '/cupones/fondo-cupon-inversiones-alpha.png'
     where id = v_ids[1];
    raise notice 'Arte de Inversiones Alpha asignado al cliente %', v_ids[1];
  else
    raise warning 'Arte de Inversiones Alpha NO asignado: % clientes coinciden (%). Asignalo a mano.',
      coalesce(array_length(v_ids, 1), 0), v_ids;
  end if;
end $$;
