// Pruebas de la logica de cuentas (sin base de datos ni Express).
// Ejecutar con:  node --test tests/auth.test.js
const test = require('node:test');
const assert = require('node:assert');
const { validarRegistro, validarLogin } = require('../src/validaciones/auth');
const crearAuthService = require('../src/services/authService');
const crearAuthController = require('../src/controllers/authController');
const { ErrorApp } = require('../src/errores');

// ---------- piezas falsas ----------
const hasher = { hash: async (p) => 'h:' + p, verify: async (h, p) => h === 'h:' + p };
const tokens = { crear: (d, r) => `tok:${d.id}:${d.rol}:${r ? '30d' : '8h'}` };

function repoFalso(usuarios = []) {
  const repo = {
    usuarios,
    creados: [],
    async buscarPorCorreo(c) { return repo.usuarios.find((u) => u.correo === c) || null; },
    async crearConPerfil(d) {
      if (repo.usuarios.some((u) => u.correo === d.correo)) throw new ErrorApp(409, 'Ese correo ya está registrado.');
      repo.creados.push(d);
      return repo.creados.length;
    },
    // misma regla que la sentencia SQL
    async registrarIntentoFallido(id, max, minutos) {
      const u = repo.usuarios.find((x) => x.id === id);
      u.intentos_fallidos += 1;
      if (u.intentos_fallidos >= max) u.bloqueado_hasta = new Date(reloj.t + minutos * 60000);
      return { intentos_fallidos: u.intentos_fallidos, bloqueado_hasta: u.bloqueado_hasta };
    },
    async reiniciarIntentos(id) {
      const u = repo.usuarios.find((x) => x.id === id);
      u.intentos_fallidos = 0; u.bloqueado_hasta = null;
    },
    async obtenerPerfil(id) { return repo.usuarios.find((u) => u.id === id) || null; }
  };
  return repo;
}
const reloj = { t: new Date('2026-11-05T12:00:00Z').getTime() };
const ahora = () => new Date(reloj.t);
const usuario = (extra = {}) => ({ id: 1, correo: 'ana@x.mx', password_hash: 'h:Clave1234', rol: 'alumno',
  activo: true, intentos_fallidos: 0, bloqueado_hasta: null, ...extra });
const servicio = (repo) => crearAuthService({ repo, hasher, tokens, ahora });

const alumno = { perfil: 'alumno', correo: ' ANA@alumno.ipn.mx ', password: 'Clave1234', nombreCompleto: 'hernandez cruz arantza',
  boleta: '2024350340', carrera: 'Computación' };

// ---------- validaciones ----------
test('registro de alumno valido: correo en minusculas y nombre en mayusculas', () => {
  const v = validarRegistro(alumno);
  assert.ok(v.ok);
  assert.strictEqual(v.datos.correo, 'ana@alumno.ipn.mx');
  assert.strictEqual(v.datos.nombreCompleto, 'HERNANDEZ CRUZ ARANTZA');
});

test('registro de docente y externo validos', () => {
  assert.ok(validarRegistro({ perfil: 'docente', correo: 'd@ipn.mx', password: 'Clave1234',
    nombreCompleto: 'Lopez Ruiz Marta', numeroEmpleado: '12345' }).ok);
  assert.ok(validarRegistro({ perfil: 'externo', correo: 'r@gmail.com', password: 'Clave1234',
    nombreCompleto: 'Martinez Diaz Rosa', telefono: '5511223344', ocupacion: 'Contadora' }).ok);
});

test('mensajes de error iguales a los del mockup', () => {
  const v = validarRegistro({ perfil: 'alumno', correo: 'mal', password: '123', nombreCompleto: 'Ana',
    boleta: '123', carrera: 'Otra' });
  assert.ok(!v.ok);
  assert.deepStrictEqual(v.errores.sort(), [
    'Elige tu carrera.',
    'Escribe tu nombre completo empezando por apellidos.',
    'Escribe un correo válido.',
    'La boleta debe tener 10 dígitos.',
    'La contraseña necesita al menos 8 caracteres.'
  ].sort());
});

test('solo se piden los datos del perfil elegido', () => {
  // un alumno sin boleta falla, pero un docente no necesita boleta
  assert.ok(!validarRegistro({ ...alumno, boleta: undefined }).ok);
  assert.ok(validarRegistro({ perfil: 'docente', correo: 'd@ipn.mx', password: 'Clave1234',
    nombreCompleto: 'Lopez Ruiz Marta', numeroEmpleado: 'A1234' }).ok);
});

test('perfil faltante o invalido', () => {
  assert.deepStrictEqual(validarRegistro({ correo: 'a@b.mx' }).errores, ['Elige tu perfil.']);
  assert.deepStrictEqual(validarRegistro({ perfil: 'administrador' }).errores, ['Elige tu perfil.']);
  assert.ok(!validarRegistro(null).ok);
});

test('telefono y boleta exigen 10 digitos', () => {
  assert.ok(!validarRegistro({ ...alumno, boleta: '20243503401' }).ok);
  assert.ok(!validarRegistro({ perfil: 'externo', correo: 'r@g.com', password: 'Clave1234',
    nombreCompleto: 'Martinez Diaz Rosa', telefono: '551122334', ocupacion: 'X1' }).ok);
});

test('login: correo y contrasena obligatorios', () => {
  assert.ok(validarLogin({ correo: 'a@b.mx', password: 'x' }).ok);
  assert.ok(!validarLogin({ correo: 'a@b.mx', password: '' }).ok);
  assert.ok(!validarLogin({}).ok);
});

// ---------- servicio ----------
test('registrar cifra la contrasena y guarda el perfil', async () => {
  const repo = repoFalso();
  await servicio(repo).registrar(validarRegistro(alumno).datos);
  assert.strictEqual(repo.creados[0].passwordHash, 'h:Clave1234');
  assert.strictEqual(repo.creados[0].boleta, '2024350340');
});

test('registrar con correo repetido: 409', async () => {
  const repo = repoFalso([usuario({ correo: 'ana@alumno.ipn.mx' })]);
  await assert.rejects(servicio(repo).registrar(validarRegistro(alumno).datos),
    (e) => e.status === 409 && /correo/.test(e.mensaje));
});

test('login correcto: token, destino segun el rol', async () => {
  const r = await servicio(repoFalso([usuario()])).iniciarSesion({ correo: 'ana@x.mx', password: 'Clave1234' });
  assert.strictEqual(r.token, 'tok:1:alumno:8h');
  assert.strictEqual(r.destino, '/inicio.html');
  const a = await servicio(repoFalso([usuario({ rol: 'administrador' })]))
    .iniciarSesion({ correo: 'ana@x.mx', password: 'Clave1234', recordar: true });
  assert.strictEqual(a.destino, '/admin.html');
  assert.strictEqual(a.token, 'tok:1:administrador:30d');
});

test('correo inexistente y contrasena mala dan el mismo mensaje', async () => {
  const s = servicio(repoFalso([usuario()]));
  const e1 = await s.iniciarSesion({ correo: 'no@x.mx', password: 'x' }).catch((e) => e);
  const e2 = await s.iniciarSesion({ correo: 'ana@x.mx', password: 'mala' }).catch((e) => e);
  assert.strictEqual(e1.status, 401); assert.strictEqual(e2.status, 401);
  assert.strictEqual(e1.mensaje, e2.mensaje);
});

test('cuenta desactivada: 403', async () => {
  const e = await servicio(repoFalso([usuario({ activo: false })]))
    .iniciarSesion({ correo: 'ana@x.mx', password: 'Clave1234' }).catch((x) => x);
  assert.strictEqual(e.status, 403);
});

test('5 contrasenas incorrectas bloquean la cuenta 15 minutos', async () => {
  const repo = repoFalso([usuario()]);
  const s = servicio(repo);
  for (let i = 1; i <= 4; i++) {
    const e = await s.iniciarSesion({ correo: 'ana@x.mx', password: 'mala' }).catch((x) => x);
    assert.strictEqual(e.status, 401, `intento ${i}`);
  }
  const quinto = await s.iniciarSesion({ correo: 'ana@x.mx', password: 'mala' }).catch((x) => x);
  assert.strictEqual(quinto.status, 423);
  assert.ok(repo.usuarios[0].bloqueado_hasta > ahora());
});

test('bloqueada: ni con la contrasena correcta entra', async () => {
  const repo = repoFalso([usuario({ intentos_fallidos: 5, bloqueado_hasta: new Date(reloj.t + 10 * 60000) })]);
  const e = await servicio(repo).iniciarSesion({ correo: 'ana@x.mx', password: 'Clave1234' }).catch((x) => x);
  assert.strictEqual(e.status, 423);
  assert.match(e.mensaje, /10 minuto/);
});

test('al vencer el bloqueo, entra y el contador vuelve a 0', async () => {
  const repo = repoFalso([usuario({ intentos_fallidos: 5, bloqueado_hasta: new Date(reloj.t - 1000) })]);
  const r = await servicio(repo).iniciarSesion({ correo: 'ana@x.mx', password: 'Clave1234' });
  assert.ok(r.token);
  assert.strictEqual(repo.usuarios[0].intentos_fallidos, 0);
  assert.strictEqual(repo.usuarios[0].bloqueado_hasta, null);
});

test('login correcto reinicia los intentos acumulados', async () => {
  const repo = repoFalso([usuario({ intentos_fallidos: 3 })]);
  await servicio(repo).iniciarSesion({ correo: 'ana@x.mx', password: 'Clave1234' });
  assert.strictEqual(repo.usuarios[0].intentos_fallidos, 0);
});

test('obtenerPerfil arma los datos de cada perfil', async () => {
  const repo = repoFalso([{ id: 1, correo: 'a@x.mx', rol: 'alumno', nombre_completo: 'HERNANDEZ CRUZ ARANTZA',
    boleta: '2024350340', carrera: 'Computación' }]);
  const p = await servicio(repo).obtenerPerfil(1);
  assert.strictEqual(p.nombreCompleto, 'HERNANDEZ CRUZ ARANTZA');
  assert.strictEqual(p.carrera, 'Computación');
  assert.strictEqual(p.numeroEmpleado, undefined);
  const adm = await servicio(repoFalso([{ id: 2, correo: 'adm@x.mx', rol: 'administrador' }])).obtenerPerfil(2);
  assert.strictEqual(adm.nombreCompleto, 'ADMINISTRADOR');
  await assert.rejects(servicio(repoFalso()).obtenerPerfil(99), (e) => e.status === 401);
});

// ---------- controlador ----------
function resFalso() {
  const r = { codigo: 200, cuerpo: null, cookies: {}, borradas: [] };
  r.status = (c) => { r.codigo = c; return r; };
  r.json = (b) => { r.cuerpo = b; return r; };
  r.cookie = (n, v, o) => { r.cookies[n] = { v, o }; return r; };
  r.clearCookie = (n) => { r.borradas.push(n); return r; };
  return r;
}

test('controlador: registro invalido da 400 con la lista de errores', async () => {
  const c = crearAuthController(servicio(repoFalso()));
  const res = resFalso();
  await c.registro({ body: { perfil: 'alumno', correo: 'x' } }, res);
  assert.strictEqual(res.codigo, 400);
  assert.ok(Array.isArray(res.cuerpo.errores) && res.cuerpo.errores.length > 0);
});

test('controlador: registro valido da 201; correo repetido da 409', async () => {
  const repo = repoFalso();
  const c = crearAuthController(servicio(repo));
  const r1 = resFalso(); await c.registro({ body: alumno }, r1);
  assert.strictEqual(r1.codigo, 201);
  repo.usuarios.push(usuario({ correo: 'ana@alumno.ipn.mx' }));
  const r2 = resFalso(); await c.registro({ body: alumno }, r2);
  assert.strictEqual(r2.codigo, 409);
});

test('controlador: login pone la cookie httpOnly y devuelve el destino', async () => {
  const c = crearAuthController(servicio(repoFalso([usuario()])));
  const res = resFalso();
  await c.login({ body: { correo: 'ana@x.mx', password: 'Clave1234' } }, res);
  assert.strictEqual(res.codigo, 200);
  assert.strictEqual(res.cuerpo.destino, '/inicio.html');
  assert.strictEqual(res.cookies.token.o.httpOnly, true);
  assert.strictEqual(res.cookies.token.o.maxAge, 8 * 3600 * 1000);
  assert.ok(!('token' in res.cuerpo), 'el token no viaja en el cuerpo');
});

test('controlador: contrasena mala 401, bloqueada 423, logout borra la cookie', async () => {
  const c = crearAuthController(servicio(repoFalso([usuario({ bloqueado_hasta: new Date(reloj.t + 60000) })])));
  const bloq = resFalso(); await c.login({ body: { correo: 'ana@x.mx', password: 'Clave1234' } }, bloq);
  assert.strictEqual(bloq.codigo, 423);
  const c2 = crearAuthController(servicio(repoFalso([usuario()])));
  const mala = resFalso(); await c2.login({ body: { correo: 'ana@x.mx', password: 'mala' } }, mala);
  assert.strictEqual(mala.codigo, 401);
  const out = resFalso(); c2.logout({}, out);
  assert.deepStrictEqual(out.borradas, ['token']);
});

test('controlador: carreras y config', () => {
  const c = crearAuthController(null);
  const r = resFalso(); c.carreras({}, r);
  assert.ok(r.cuerpo.carreras.includes('Computación'));
  const r2 = resFalso(); c.config({}, r2);
  assert.strictEqual(r2.cuerpo.demo, false);
});

test('alumno exige correo institucional; docente y externo aceptan cualquiera', () => {
  const r = validarRegistro({ ...alumno, correo: 'ana@gmail.com' });
  assert.ok(!r.ok); assert.deepStrictEqual(r.errores, ['Los alumnos deben registrarse con su correo institucional (@alumno.ipn.mx).']);
  assert.ok(validarRegistro({ ...alumno, correo: 'ana@alumno.ipn.mx' }).ok);
  assert.ok(!validarRegistro({ ...alumno, correo: 'ana@evil-alumno.ipn.mx' }).ok);
  assert.ok(validarRegistro({ perfil: 'externo', correo: 'r@gmail.com', password: 'Clave1234', nombreCompleto: 'Perez Lopez Ana', telefono: '5512345678', ocupacion: 'Estudiante' }).ok);
});
