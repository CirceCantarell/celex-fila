// Valores propuestos; se pueden cambiar en el archivo .env
module.exports = {
  DIAS_DOCUMENTOS: Number(process.env.DOCS_DIAS) || 2,               // dias para subir documentos, a partir del cierre de la preinscripcion
  MAX_BYTES: (Number(process.env.DOCS_MAX_MB) || 5) * 1024 * 1024   // tamano maximo por archivo
};
