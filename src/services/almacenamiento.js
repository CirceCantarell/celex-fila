// Donde se guardan los archivos subidos.
//  - Si el .env trae SUPABASE_URL y SUPABASE_SERVICE_KEY: Supabase Storage (bucket privado).
//  - Si no: una carpeta local (uploads/), suficiente para probar en tu computadora.
// Lee el texto del error de Supabase sin que falle si no hay cuerpo
async function cuerpoError(res) { try { return typeof res.text === 'function' ? await res.text() : ''; } catch (e) { return ''; } }

const fs = require('node:fs/promises');
const path = require('node:path');

function crearAlmacenamientoLocal(carpeta) {
  const ruta = (r) => {
    const destino = path.resolve(carpeta, r);
    if (!destino.startsWith(path.resolve(carpeta) + path.sep)) throw new Error('Ruta no valida');
    return destino;
  };
  return {
    nombre: 'local',
    async guardar(r, buffer) { const d = ruta(r); await fs.mkdir(path.dirname(d), { recursive: true }); await fs.writeFile(d, buffer); },
    async leer(r) { return fs.readFile(ruta(r)); }
  };
}

function crearAlmacenamientoSupabase({ url, llave, bucket = 'documentos', fetchFn = fetch }) {
  const base = `${url.replace(/\/$/, '')}/storage/v1/object/${bucket}`;
  const cabeceras = { Authorization: `Bearer ${llave}`, apikey: llave };
  return {
    nombre: 'supabase',
    async guardar(r, buffer, mime) {
      const res = await fetchFn(`${base}/${r}`, { method: 'POST', headers: { ...cabeceras, 'Content-Type': mime, 'x-upsert': 'false' }, body: buffer });
      if (!res.ok) throw new Error(`Supabase Storage respondio ${res.status}: ${(await cuerpoError(res)).slice(0, 300)} (bucket: ${bucket})`);
    },
    async leer(r) {
      const res = await fetchFn(`${base}/${r}`, { headers: cabeceras });
      if (!res.ok) throw new Error(`Supabase Storage respondio ${res.status}: ${(await cuerpoError(res)).slice(0, 300)} (bucket: ${bucket})`);
      return Buffer.from(await res.arrayBuffer());
    }
  };
}

function elegirAlmacenamiento(env = process.env) {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY) {
    return crearAlmacenamientoSupabase({ url: env.SUPABASE_URL, llave: env.SUPABASE_SERVICE_KEY, bucket: env.SUPABASE_BUCKET || 'documentos' });
  }
  return crearAlmacenamientoLocal(env.UPLOADS_DIR || path.join(__dirname, '..', '..', 'uploads'));
}

module.exports = { crearAlmacenamientoLocal, crearAlmacenamientoSupabase, elegirAlmacenamiento };
