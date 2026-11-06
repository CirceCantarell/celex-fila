// Error con codigo HTTP y mensaje que se le muestra a la persona.
class ErrorApp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
    this.mensaje = mensaje;
  }
}
module.exports = { ErrorApp };
