// Pequeña ayuda para llamar a la API (la sesion viaja en una cookie httpOnly).
//
// Tolerancia a fallos: si el servidor no responde (sin conexion, tiempo agotado, 502/503/504 o,
// en consultas GET, cualquier error 5xx), se reintenta solo hasta 5 veces con espera exponencial
// (2, 4, 8, 16 y 32 segundos; maximo 60). Mientras tanto se avisa con claridad y NO se borra lo que
// la persona ya capturo, porque la pagina no se recarga.
var ESPERA_REINTENTO_MS = 2000, ESPERA_MAXIMA_MS = 60000, MAX_REINTENTOS = 5;

function esperar(ms) { return new Promise((resolver) => setTimeout(resolver, ms)); }

function avisoReintento(texto) {
  let a = document.getElementById('aviso-reintento');
  if (!texto) { if (a) a.remove(); return; }
  if (!a) {
    a = document.createElement('div'); a.id = 'aviso-reintento'; a.setAttribute('role', 'status');
    a.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#fff4cc;border:2px solid #1b1647;border-radius:10px;padding:8px 14px;font-weight:700;z-index:60;max-width:92%;text-align:center';
    document.body.appendChild(a);
  }
  a.textContent = texto;
}

function debeReintentar(estado, metodo) {
  if (estado === 0 || estado === 408 || estado === 502 || estado === 503 || estado === 504) return true;
  return estado >= 500 && metodo === 'GET';
}

// Devuelve la respuesta de fetch, o null si despues de todos los intentos no hubo respuesta util
async function fetchConReintentos(url, config, reintentos) {
  const metodo = (config.method || 'GET').toUpperCase();
  const max = reintentos === undefined ? MAX_REINTENTOS : reintentos;
  let respuesta = null;
  for (let intento = 0; ; intento++) {
    let estado = 0;
    try { respuesta = await fetch(url, config); estado = respuesta.status; } catch (e) { respuesta = null; }
    if (!debeReintentar(estado, metodo) || intento >= max) break;
    const espera = Math.min(ESPERA_REINTENTO_MS * Math.pow(2, intento), ESPERA_MAXIMA_MS);
    for (let s = Math.round(espera / 1000); s > 0; s--) {
      avisoReintento('Problema de conexión. Reintentando en ' + s + ' s (intento ' + (intento + 1) + ' de ' + max + ')…');
      await esperar(Math.min(1000, espera));
    }
  }
  avisoReintento(null);
  return respuesta;
}

async function api(url, opciones = {}) {
  const { reintentos, ...resto } = opciones;
  const config = { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...resto };
  if (resto.body !== undefined) config.body = JSON.stringify(resto.body);
  const r = await fetchConReintentos(url, config, reintentos);
  if (!r) return { ok: false, status: 0, datos: { error: 'No hay conexión con el servidor. Tus datos siguen en la pantalla; intenta de nuevo en un momento.' } };
  let datos = null;
  try { datos = await r.json(); } catch (e) { /* respuesta sin cuerpo */ }
  return { ok: r.ok, status: r.status, datos };
}

function mostrarErrores(lista, mensajes) {
  lista.innerHTML = '';
  for (const m of mensajes) {
    const li = document.createElement('li');
    li.textContent = m;
    lista.appendChild(li);
  }
}
