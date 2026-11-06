// Pruebas de validaciones de grupos y calificaciones.  node --test tests/grupos.test.js
const test = require('node:test');
const assert = require('node:assert');
const { validarGrupo, validarCalificaciones, validarId } = require('../src/validaciones/grupos');

const base = { curso: 'Inglés', nivel: '3', nombreGrupo: 'a', modalidad: 'intensivo', horaInicio: '07:00', fechaInicio: '2026-11-16', cupoTotal: '20', docenteId: '1' };

test('intensivo: la hora de fin sale sola (inicio + 2 horas)', () => {
  const r = validarGrupo(base);
  assert.ok(r.ok);
  assert.strictEqual(r.datos.horaFin, '09:00');
  assert.strictEqual(r.datos.nombreGrupo, 'A');
  assert.strictEqual(validarGrupo({ ...base, horaInicio: '18:00' }).datos.horaFin, '20:00');
});
test('intensivo: no acepta antes de 7:00, despues de 18:00 ni horas rotas', () => {
  for (const h of ['06:00', '19:00', '08:30']) assert.strictEqual(validarGrupo({ ...base, horaInicio: h }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, horaInicio: undefined }).ok, false);
});
test('sabatino: siempre de 11:00 a 16:00', () => {
  const r = validarGrupo({ ...base, modalidad: 'sabatino', horaInicio: '09:00' });
  assert.deepStrictEqual([r.datos.horaInicio, r.datos.horaFin], ['11:00', '16:00']);
});
test('rechaza datos invalidos', () => {
  assert.strictEqual(validarGrupo({ ...base, cupoTotal: '0' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, cupoTotal: '61' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, nivel: '0' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, nombreGrupo: '1' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, modalidad: 'diario' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, fechaInicio: '2026-13-45' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, docenteId: '' }).ok, false);
  assert.strictEqual(validarGrupo(null).ok, false);
});
test('calificaciones: de 0 a 100, un decimal, sin repetidos', () => {
  const r = validarCalificaciones({ calificaciones: [{ usuarioId: 3, calificacion: '95.55' }, { usuarioId: 4, calificacion: 0 }, { usuarioId: 5, calificacion: 100 }] });
  assert.ok(r.ok);
  assert.strictEqual(r.datos[0].calificacion, 95.6);
  for (const c of [101, -1, 'abc']) assert.strictEqual(validarCalificaciones({ calificaciones: [{ usuarioId: 1, calificacion: c }] }).ok, false);
  assert.strictEqual(validarCalificaciones({ calificaciones: [{ usuarioId: 1, calificacion: 80 }, { usuarioId: 1, calificacion: 90 }] }).ok, false);
  assert.strictEqual(validarCalificaciones({ calificaciones: [] }).ok, false);
});
test('ids de la URL', () => {
  assert.strictEqual(validarId('12'), 12);
  for (const v of ['0x1', '-1', '1; DROP', '', undefined, '1.5']) assert.strictEqual(validarId(v), null);
});
