const { validarPeriodo } = require('../src/validaciones/periodos'); const crear = require('../src/services/periodoService');
const assert = require('node:assert');
const v = validarPeriodo({ nombre: ' 2026-C ', fechaApertura: '2026-12-01T15:00:00.000Z', fechaCierre: '2026-12-10T15:00:00.000Z' }); assert.ok(v.ok); assert.strictEqual(v.datos.nombre, '2026-C');
assert.strictEqual(validarPeriodo({ nombre: 'x', fechaApertura: '2026-12-01T15:00:00.000Z', fechaCierre: '2026-12-10T15:00:00.000Z' }).ok, false);
assert.strictEqual(validarPeriodo({ nombre: '2026-C', fechaApertura: '2026-12-10T15:00:00.000Z', fechaCierre: '2026-12-01T15:00:00.000Z' }).ok, false);
assert.strictEqual(validarPeriodo({ nombre: '2026-C', fechaApertura: 'ayer', fechaCierre: 'hoy' }).ok, false);
(async () => {
  const repo = { listar: async () => [{ fechaApertura: '2026-12-05T00:00:00Z', fechaCierre: '2026-12-08T00:00:00Z' }], crear: async () => 9 };
  const s = crear({ repo });
  await assert.rejects(s.crear(v.datos, 1), (e) => e.status === 409);
  assert.deepStrictEqual(await s.crear({ ...v.datos, fechaApertura: '2026-12-09T00:00:00.000Z', fechaCierre: '2026-12-20T00:00:00.000Z' }, 1), { id: 9 });
  console.log('periodos OK');
})();
