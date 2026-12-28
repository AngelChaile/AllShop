-- Aplicar antes de habilitar los cobros de esta versión. No modifica pedidos anteriores.
begin;

create table if not exists public.allshop_checkouts (
  reference uuid primary key,
  total_cents bigint not null check (total_cents > 0),
  coupon text not null,
  items jsonb not null check (jsonb_array_length(items) > 0),
  customer jsonb not null,
  created_at timestamptz not null default now(),
  payment_id text unique,
  revision boolean not null default false
);
alter table public.allshop_checkouts enable row level security;
revoke all on public.allshop_checkouts from anon, authenticated, public;
grant select, insert, update on public.allshop_checkouts to service_role;

create or replace function public.confirmar_pago_allshop(
  p_reference uuid, p_payment_id text, p_total_cents bigint
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  pedido public.allshop_checkouts%rowtype;
  item record;
  disponible integer;
  revisar boolean := false;
begin
  select * into strict pedido from public.allshop_checkouts
    where reference = p_reference for update;
  if p_payment_id is null or p_payment_id = '' or pedido.total_cents is distinct from p_total_cents then
    raise exception 'Pago incorrecto';
  end if;
  if pedido.payment_id = p_payment_id then return 'duplicado'; end if;
  if pedido.payment_id is not null then raise exception 'Referencia ya pagada'; end if;

  -- Bloquear productos en orden estable. Si hubo otra venta, registrar el pago
  -- para revisión sin descontar parcialmente el pedido ni dejar stock negativo.
  for item in select * from jsonb_to_recordset(pedido.items) as x(id int, quantity int) order by id loop
    select stock into disponible from public.productos where id = item.id for update;
    if disponible is null or disponible < item.quantity then revisar := true; end if;
  end loop;
  if not revisar then
    update public.productos p set stock = p.stock - x.quantity
      from jsonb_to_recordset(pedido.items) as x(id int, quantity int)
      where p.id = x.id;
  end if;

  insert into public.pedidos (cliente_email, total, estado, mp_payment_id, datos_entrega)
  values (pedido.customer->>'email', pedido.total_cents / 100.0, 'pagado', p_payment_id,
    jsonb_build_object('cliente', pedido.customer, 'items', pedido.items, 'cupon', pedido.coupon,
      'external_reference', p_reference, 'fecha_pago', now(), 'revisar_stock', revisar));

  update public.allshop_checkouts set payment_id = p_payment_id, revision = revisar,
    customer = '{}'::jsonb where reference = p_reference;
  return case when revisar then 'revision' else 'pagado' end;
end;
$$;
revoke execute on function public.confirmar_pago_allshop(uuid,text,bigint) from public, anon, authenticated;
grant execute on function public.confirmar_pago_allshop(uuid,text,bigint) to service_role;
commit;
