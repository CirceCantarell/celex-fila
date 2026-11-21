// Valores propuestos para la fila virtual; se pueden cambiar en el archivo .env
module.exports = {
  MINUTOS_TURNO: Number(process.env.FILA_MINUTOS_TURNO) || 10,         // tiempo para inscribirse al llegar el turno
  MAX_ATENDIENDO: Number(process.env.FILA_MAX_ATENDIENDO) || 3,        // personas inscribiendose al mismo tiempo
  SEGUNDOS_DESCONEXION: Number(process.env.FILA_SEGUNDOS_DESCONEXION) || 30,   // sin consultar = desconectado
  MINUTOS_ABANDONO: Number(process.env.FILA_MINUTOS_ABANDONO) || 3,    // periodo de gracia: desconectado tanto tiempo = sale de la fila
  MINUTOS_POR_PERSONA: Number(process.env.FILA_MINUTOS_POR_PERSONA) || 2   // para estimar la espera
};
