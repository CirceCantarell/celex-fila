// Pruebas de documentos (sin base de datos).  node --test tests/documentos.test.js
const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crearDocumentoService = require('../src/services/documentoService');
const { crearAlmacenamientoLocal, crearAlmacenamientoSupabase, elegirAlmacenamiento } = require('../src/services/almacenamiento');

const s = crearDocumentoService({ repo: {}, almacenamiento: {}, alumnoRepo: {}, usuarioRepo: {}, config: {} });
const tipos = (rol, beca) => s.requisitos(rol, beca).map((r) => r.tipo);

test('requisitos: alumno, alumno con beca y externo', () => {
  assert.deepStrictEqual(tipos('alumno', false), ['identificacion', 'ficha_inscripcion', 'comprobante_pago']);
  assert.deepStrictEqual(tipos('alumno', true), ['identificacion', 'ficha_inscripcion', 'constancia_beca']);
  assert.deepStrictEqual(tipos('externo', false), ['identificacion', 'ficha_inscripcion', 'comprobante_pago']);
  assert.strictEqual(s.requisitos('externo', false)[0].etiqueta, 'INE o CURP');
});
test('ventana de documentos: de cierre a cierre + 2 dias', () => {
  const c = '2026-11-10T12:00:00Z';
  const estado = (ahora) => s.ventana(c, new Date(ahora), 2).estado;
  assert.deepStrictEqual([estado('2026-11-10T11:59:59Z'), estado('2026-11-10T12:00:00Z'), estado('2026-11-12T12:00:00Z'), estado('2026-11-12T12:00:01Z')], ['antes', 'abierta', 'abierta', 'cerrada']);
});
test('el formato se detecta por el contenido, no por el nombre', () => {
  assert.strictEqual(s.detectarArchivo(Buffer.from('%PDF-1.7 x')).ext, 'pdf');
  assert.strictEqual(s.detectarArchivo(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])).ext, 'jpg');
  assert.strictEqual(s.detectarArchivo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])).ext, 'png');
  assert.strictEqual(s.detectarArchivo(Buffer.from('<script>alert(1)</script>')), null);
  assert.strictEqual(s.detectarArchivo(Buffer.from('MZ ejecutable')), null);
  assert.strictEqual(s.detectarArchivo(Buffer.alloc(0)), null);
});
test('faltantes: lo que no se subio o se rechazo', () => {
  const sub = (tipo, estado) => ({ tipo, estado });
  assert.strictEqual(s.faltantes('alumno', false, [sub('identificacion', 'pendiente'), sub('ficha_inscripcion', 'aprobado'), sub('comprobante_pago', 'pendiente')]).length, 0);
  assert.deepStrictEqual(s.faltantes('alumno', false, [sub('identificacion', 'aprobado'), sub('ficha_inscripcion', 'rechazado')]).map((x) => x.tipo), ['ficha_inscripcion', 'comprobante_pago']);
  assert.strictEqual(s.faltantes('alumno', true, [sub('identificacion', 'aprobado'), sub('ficha_inscripcion', 'aprobado'), sub('constancia_beca', 'pendiente')]).length, 0);   // con beca no pide pago
});
test('almacenamiento local guarda y lee, y no sale de su carpeta', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  const a = crearAlmacenamientoLocal(dir);
  await a.guardar('3/identificacion-1.pdf', Buffer.from('%PDF-x'));
  assert.strictEqual((await a.leer('3/identificacion-1.pdf')).toString(), '%PDF-x');
  await assert.rejects(a.leer('../../etc/passwd'));
  await assert.rejects(a.guardar('../fuera.pdf', Buffer.from('x')));
  fs.rmSync(dir, { recursive: true });
});
test('almacenamiento Supabase arma bien las peticiones', async () => {
  const llamadas = [];
  const fetchFn = async (url, op) => { llamadas.push({ url, op }); return { ok: true, status: 200, arrayBuffer: async () => Buffer.from('contenido') }; };
  const a = crearAlmacenamientoSupabase({ url: 'https://abc.supabase.co/', llave: 'LLAVE', bucket: 'documentos', fetchFn });
  await a.guardar('3/id.pdf', Buffer.from('x'), 'application/pdf');
  assert.strictEqual(llamadas[0].url, 'https://abc.supabase.co/storage/v1/object/documentos/3/id.pdf');
  assert.strictEqual(llamadas[0].op.method, 'POST');
  assert.strictEqual(llamadas[0].op.headers.Authorization, 'Bearer LLAVE');
  assert.strictEqual(llamadas[0].op.headers['Content-Type'], 'application/pdf');
  assert.strictEqual((await a.leer('3/id.pdf')).toString(), 'contenido');
  const mal = crearAlmacenamientoSupabase({ url: 'https://x', llave: 'k', fetchFn: async () => ({ ok: false, status: 403 }) });
  await assert.rejects(mal.guardar('a', Buffer.from('x'), 'application/pdf'), /403/);
});
test('se elige Supabase solo si el .env trae URL y llave', () => {
  assert.strictEqual(elegirAlmacenamiento({ SUPABASE_URL: 'https://x', SUPABASE_SERVICE_KEY: 'k' }).nombre, 'supabase');
  assert.strictEqual(elegirAlmacenamiento({ SUPABASE_URL: 'https://x' }).nombre, 'local');
  assert.strictEqual(elegirAlmacenamiento({}).nombre, 'local');
});
