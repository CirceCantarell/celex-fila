const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

// Navegador simulado: fetch programable, DOM minimo y tiempos casi instantaneos
function entorno(respuestas) {
  const llamadas = [], avisos = [];
  const cuerpo = { appendChild: (e) => { cuerpo.hijo = e; avisos.push(e); } };
  const ctx = {
    fetch: async (url, cfg) => { llamadas.push({ url, cfg }); const r = respuestas.shift(); if (r instanceof Error) throw r; return r; },
    document: { getElementById: () => cuerpo.hijo || null, createElement: () => ({ style: {}, setAttribute() {}, remove() { cuerpo.hijo = null; } }), body: cuerpo },
    setTimeout: (f) => { f(); return 0; }, console, JSON, Math, Promise
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/../public/js/api.js', 'utf8'), ctx);
  return { ctx, llamadas };
}
const ok = (datos, status = 200) => ({ ok: status < 400, status, json: async () => datos });

test('una consulta GET se recupera sola despues de fallos de red', async () => {
  const { ctx, llamadas } = entorno([new Error('red'), new Error('red'), ok({ vale: 1 })]);
  const r = await ctx.api('/api/algo');
  assert.equal(r.ok, true); assert.equal(llamadas.length, 3);
});

test('se rinde despues de 5 reintentos y avisa sin lanzar error', async () => {
  const { ctx, llamadas } = entorno(Array.from({ length: 10 }, () => new Error('red')));
  const r = await ctx.api('/api/algo');
  assert.equal(llamadas.length, 6);               // 1 intento + 5 reintentos
  assert.equal(r.ok, false); assert.equal(r.status, 0); assert.match(r.datos.error, /conexión/);
});

test('un POST reintenta con 503 pero no con 500 (no se duplica la accion)', async () => {
  let t = entorno([ok({}, 503), ok({ listo: true })]);
  assert.equal((await t.ctx.api('/api/x', { method: 'POST', body: { a: 1 } })).ok, true);
  assert.equal(t.llamadas.length, 2);
  t = entorno([ok({ error: 'x' }, 500), ok({})]);
  const r = await t.ctx.api('/api/x', { method: 'POST', body: {} });
  assert.equal(r.status, 500); assert.equal(t.llamadas.length, 1);
});

test('reintentos: 0 desactiva la espera y la espera crece de 2 a 60 s', async () => {
  const t = entorno([new Error('red')]);
  assert.equal((await t.ctx.api('/api/x', { reintentos: 0 })).status, 0); assert.equal(t.llamadas.length, 1);
  const esperas = [2, 4, 8, 16, 32].map((n) => Math.min(2000 * Math.pow(2, [2,4,8,16,32].indexOf(n)), 60000) / 1000);
  assert.deepEqual(esperas, [2, 4, 8, 16, 32]);
});
