import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('PostgreSQL registra una sola vez, valida el total y mantiene el stock ante errores', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create table public.productos(id int primary key, stock int);
      create table public.pedidos(id serial, cliente_email varchar, total numeric, estado varchar, mp_payment_id varchar, datos_entrega jsonb);
      insert into public.productos values (1, 2), (2, 1);
    `);
    const migration = readFileSync('supabase/checkout.sql', 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    const a = '87ba3758-b087-4870-a24c-66e209ce6f70';
    const b = '87ba3758-b087-4870-a24c-66e209ce6f72';
    for (const reference of [a, b]) {
      await db.query(`insert into public.allshop_checkouts(reference,total_cents,coupon,customer,items)
        values ($1, 3000, '', '{"email":"test@example.org"}','[{"id":"1","quantity":1},{"id":"2","quantity":1}]')`, [reference]);
    }
    const pay = async (ref, id, total = 3000) => (await db.query(
      'select public.confirmar_pago_allshop($1,$2,$3) as status', [ref, id, total])).rows[0].status;
    await assert.rejects(pay(a, 'mp1', 2));
    assert.equal(await pay(a, 'mp1'), 'pagado');
    assert.equal(await pay(a, 'mp1'), 'duplicado');
    await assert.rejects(pay(a, 'mp2'));
    assert.equal(await pay(b, 'mp2'), 'revision');
    assert.deepEqual((await db.query('select stock from productos order by id')).rows, [{ stock: 1 }, { stock: 0 }]);
    assert.equal((await db.query('select * from pedidos')).rows.length, 2);
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from allshop_checkouts'));
    await assert.rejects(pay(a, 'mp1'));
  } finally {
    await db.close();
  }
});
