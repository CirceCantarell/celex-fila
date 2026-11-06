const jwt = require('jsonwebtoken');

module.exports = {
  // 30 dias con "recordar", 8 horas sin el
  crear(datos, recordar) {
    return jwt.sign(datos, process.env.JWT_SECRET, { expiresIn: recordar ? '30d' : '8h' });
  },
  verificar(token) {
    return jwt.verify(token, process.env.JWT_SECRET);
  }
};
