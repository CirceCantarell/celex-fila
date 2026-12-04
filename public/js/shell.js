// Menu lateral compartido. Cada pagina define <body data-activo="..."> y <aside id="lateral">.
const ICONOS = {
  inicio: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
  fila: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 100-6M21 20c0-2.5-1.5-4.6-4-5.5"/>',
  inscripcion: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  documentos: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>',
  historial: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  salir: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>'
};
const ENLACES = [
  ['inicio', 'Inicio', '/inicio.html'],
  ['fila', 'Fila virtual', '/fila.html'],
  ['inscripcion', 'Preinscripción', '/inscripcion.html'],
  ['documentos', 'Documentos', '/documentos.html'],
  ['historial', 'Historial', '/historial.html']
];
const DESTINO_ROL = { administrador: '/admin.html', docente: '/docente.html' };
const ETIQUETAS = { alumno: 'Alumno IPN', docente: 'Docente', externo: 'Externo', administrador: 'Administrador' };

function icono(n) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONOS[n] + '</svg>';
}

async function cargarSesion() {
  const r = await api('/api/auth/yo');
  if (!r.ok) { location.href = '/login.html'; return null; }
  return r.datos;
}

function pintarLateral(usuario, activo) {
  const cont = document.getElementById('lateral');
  cont.className = 'lateral';
  cont.innerHTML = '';

  const marca = document.createElement('div');
  marca.className = 'marca';
  marca.innerHTML = 'Inscribe<span class="submarca">CELEX · ESIME Culhuacán</span>';

  const ins = document.createElement('span');
  ins.className = 'insignia';
  ins.textContent = ETIQUETAS[usuario.rol] || usuario.rol;

  const info = document.createElement('div');
  info.className = 'usuario-lateral';
  info.textContent = usuario.nombreCompleto || usuario.correo || '';

  const nav = document.createElement('nav');
  nav.className = 'menu';
  nav.setAttribute('aria-label', 'Navegación principal');

  const lista = usuario.rol === 'administrador'
    ? [['inicio', 'Panel', '/admin.html'], ['documentos', 'Revisión de documentos', '/revision.html'], ['inscripcion', 'Inscritos', '/inscritos.html']]
    : usuario.rol === 'docente'
      ? [['inicio', 'Mis grupos', '/docente.html']]
      : ENLACES;

  for (const [clave, texto, href] of lista) {
    const a = document.createElement('a');
    a.href = href;
    if (clave === activo || usuario.rol === 'docente') {
      a.className = 'activo';
      a.setAttribute('aria-current', 'page');
    }
    a.innerHTML = icono(clave) + '<span></span>';
    a.querySelector('span').textContent = texto;
    nav.appendChild(a);
  }

  const pie = document.createElement('div');
  pie.className = 'lateral-pie';
  const salir = document.createElement('button');
  salir.type = 'button';
  salir.innerHTML = icono('salir') + '<span>Cerrar sesión</span>';
  salir.addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    location.href = '/login.html';
  });
  pie.appendChild(salir);

  cont.append(marca, ins, info, nav, pie);
}

async function iniciarPagina(rolesPermitidos) {
  const u = await cargarSesion();
  if (!u) return null;
  if (rolesPermitidos && !rolesPermitidos.includes(u.rol)) {
    location.href = DESTINO_ROL[u.rol] || '/inicio.html';
    return null;
  }
  pintarLateral(u, document.body.dataset.activo);
  return u;
}
