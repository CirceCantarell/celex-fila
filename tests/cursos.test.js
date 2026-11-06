// Pruebas del catalogo de idiomas y de las reglas de traslape.  node --test tests/cursos.test.js
const test = require('node:test');
const assert = require('node:assert');
const { listaCursos, existeNivel, nombreNivel, etiquetaHistorial } = require('../src/config/cursos');
const crearInscripcionService = require('../src/services/inscripcionService');
const { validarGrupo } = require('../src/validaciones/grupos');

test('catalogo: cantidad de niveles de cada idioma', () => {
  const total = Object.fromEntries(listaCursos().map((c) => [c.nombre, c.niveles.length]));
  assert.deepStrictEqual(total, { 'Inglés': 17, 'Francés': 15, 'Alemán': 15, 'Italiano': 15 });
});
test('catalogo: nombres de nivel', () => {
  assert.strictEqual(nombreNivel('Inglés', 1), 'Introductorio');
  assert.strictEqual(nombreNivel('Inglés', 2), 'Básico 1');
  assert.strictEqual(nombreNivel('Inglés', 7), 'Intermedio 1');
  assert.strictEqual(nombreNivel('Inglés', 17), 'Avanzado 6');
  assert.strictEqual(nombreNivel('Francés', 1), 'Básico 1');
  assert.strictEqual(nombreNivel('Alemán', 8), 'Básico 8');
  assert.strictEqual(nombreNivel('Alemán', 9), 'Intermedio 1');
  assert.strictEqual(nombreNivel('Alemán', 15), 'Intermedio 7');
  assert.strictEqual(nombreNivel('Italiano', 15), 'Avanzado 5');
  assert.strictEqual(etiquetaHistorial('Inglés', 3), 'Inglés Básico 2');
});
test('catalogo: el alemán no tiene avanzado, ni niveles que no existen', () => {
  assert.strictEqual(existeNivel('Alemán', 16), false);
  assert.strictEqual(existeNivel('Inglés', 18), false);
  assert.strictEqual(existeNivel('Inglés', 0), false);
  assert.strictEqual(existeNivel('Japonés', 1), false);
});
test('grupo: el idioma y el nivel deben existir en el catalogo', () => {
  const base = { curso: 'Inglés', nivel: '3', nombreGrupo: 'A', modalidad: 'intensivo', horaInicio: '07:00', fechaInicio: '2026-11-16', cupoTotal: '20', docenteId: '1' };
  assert.ok(validarGrupo(base).ok);
  assert.strictEqual(validarGrupo({ ...base, curso: 'Ingles' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, curso: 'Alemán', nivel: '16' }).ok, false);
  assert.strictEqual(validarGrupo({ ...base, curso: 'Japonés' }).ok, false);
});

const { seTraslapan } = crearInscripcionService({ repo: {} });
const g = (modalidad, horaInicio, horaFin, fechaInicio) => ({ modalidad, horaInicio, horaFin, fechaInicio });
test('traslapes: mismo horario y fechas se traslapan', () => {
  assert.strictEqual(seTraslapan(g('intensivo', '07:00', '09:00', '2026-11-16'), g('intensivo', '08:00', '10:00', '2026-11-16')), true);
});
test('traslapes: un horario pegado al otro no se traslapa', () => {
  assert.strictEqual(seTraslapan(g('intensivo', '07:00', '09:00', '2026-11-16'), g('intensivo', '09:00', '11:00', '2026-11-16')), false);
});
test('traslapes: intensivo (1 mes) y otro que empieza despues de que termina', () => {
  assert.strictEqual(seTraslapan(g('intensivo', '07:00', '09:00', '2026-11-16'), g('intensivo', '07:00', '09:00', '2026-12-16')), false);
  assert.strictEqual(seTraslapan(g('intensivo', '07:00', '09:00', '2026-11-16'), g('intensivo', '07:00', '09:00', '2026-12-10')), true);
});
test('traslapes: sabatino dura 2 meses', () => {
  assert.strictEqual(seTraslapan(g('sabatino', '11:00', '16:00', '2026-11-21'), g('sabatino', '11:00', '16:00', '2026-12-30')), true);
  assert.strictEqual(seTraslapan(g('sabatino', '11:00', '16:00', '2026-11-21'), g('sabatino', '11:00', '16:00', '2027-01-30')), false);
});
test('traslapes: intensivo (lunes a viernes) y sabatino nunca coinciden', () => {
  assert.strictEqual(seTraslapan(g('intensivo', '11:00', '13:00', '2026-11-16'), g('sabatino', '11:00', '16:00', '2026-11-21')), false);
});

const { requisitoFaltante } = crearInscripcionService({ repo: {} });
test('requisito: el primer nivel de cada idioma no pide nada', () => {
  for (const curso of ['Inglés', 'Francés', 'Alemán', 'Italiano']) assert.strictEqual(requisitoFaltante({ curso, nivel: 1 }, new Set()), null);
});
test('requisito: para cursar un nivel hay que haber aprobado el anterior del mismo idioma', () => {
  const aprobados = new Set(['Inglés Introductorio', 'Francés Básico 1']);
  assert.strictEqual(requisitoFaltante({ curso: 'Inglés', nivel: 2 }, aprobados), null);        // Basico 1 pide Introductorio
  assert.match(requisitoFaltante({ curso: 'Inglés', nivel: 3 }, aprobados), /aprobar Inglés Básico 1 para cursar Inglés Básico 2/);
  assert.strictEqual(requisitoFaltante({ curso: 'Francés', nivel: 2 }, aprobados), null);
  assert.match(requisitoFaltante({ curso: 'Alemán', nivel: 9 }, aprobados), /aprobar Alemán Básico 8 para cursar Alemán Intermedio 1/);
  assert.match(requisitoFaltante({ curso: 'Inglés', nivel: 2 }, new Set()), /Introductorio/);     // sin historial
});
