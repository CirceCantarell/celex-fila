const test = require('node:test');
const assert = require('node:assert');

// ---- Ajuste excepcional de periodos ----
const { validarAjuste } = require('../src/validaciones/periodos');
const crearPeriodoServiceAjuste = require('../src/services/periodoService');
const { situacionActual } = require('../src/services/situacion');

test('el ajuste excepcional exige motivo y cierre posterior a la apertura', () => {
  const ok = { fechaApertura: '2026-12-01T10:00:00.000Z', fechaCierre: '2026-12-05T10:00:00.000Z', observaciones: 'Falla del sistema' };
  assert.equal(validarAjuste(ok).ok, true);
  assert.match(validarAjuste({ ...ok, observaciones: '' }).errores.join(' '), /motivo/);
  assert.match(validarAjuste({ ...ok, fechaCierre: ok.fechaApertura }).errores.join(' '), /después/);
});

test('el ajuste devuelve valores anteriores y nuevos, y rechaza periodos cerrados o traslapados', async () => {
  const periodos = [
    { id: 1, estado: 'abierto', fechaApertura: '2026-12-01T00:00:00Z', fechaCierre: '2026-12-05T00:00:00Z' },
    { id: 2, estado: 'proximamente', fechaApertura: '2026-12-20T00:00:00Z', fechaCierre: '2026-12-25T00:00:00Z' },
    { id: 3, estado: 'cerrado', fechaApertura: '2026-01-01T00:00:00Z', fechaCierre: '2026-01-05T00:00:00Z' }
  ];
  let guardado = null;
  const repo = { listar: async () => periodos, obtener: async (id) => periodos.find((p) => p.id === Number(id)) || null, ajustar: async (id, d) => { guardado = d; } };
  const s = crearPeriodoServiceAjuste({ repo });
  const nuevo = { fechaApertura: '2026-12-01T00:00:00.000Z', fechaCierre: '2026-12-10T00:00:00.000Z', observaciones: 'Prórroga' };
  const r = await s.ajustar(1, nuevo, 9);
  assert.equal(r.anterior.fechaCierre, '2026-12-05T00:00:00Z'); assert.equal(r.nuevo.fechaCierre, nuevo.fechaCierre); assert.ok(guardado);
  await assert.rejects(() => s.ajustar(3, nuevo, 9), /ya cerró/);
  await assert.rejects(() => s.ajustar(1, { ...nuevo, fechaCierre: '2026-12-22T00:00:00.000Z' }, 9), /traslapan/);
  await assert.rejects(() => s.ajustar(99, nuevo, 9), /No existe/);
});

test('la situación académica separa niveles aprobados, actual y pendientes', () => {
  const sit = situacionActual([
    { nivel: 'Inglés Introductorio', resultado: 'aprobado' }, { nivel: 'Inglés Básico 1', resultado: 'aprobado' }, { nivel: 'Inglés Básico 2', resultado: 'reprobado' }]);
  assert.equal(sit.length, 1);
  assert.equal(sit[0].curso, 'Inglés'); assert.equal(sit[0].actual, 'Básico 2');
  assert.deepEqual(sit[0].aprobados, ['Introductorio', 'Básico 1']);
  assert.ok(sit[0].pendientes.includes('Básico 2'));
  assert.deepEqual(situacionActual([]), []);
});
