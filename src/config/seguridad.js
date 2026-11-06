// Valores propuestos; se pueden cambiar en el archivo .env
module.exports = {
  MAX_INTENTOS: Number(process.env.MAX_INTENTOS) || 5,          // contrasenas incorrectas seguidas
  MINUTOS_BLOQUEO: Number(process.env.MINUTOS_BLOQUEO) || 15    // duracion del bloqueo
};
