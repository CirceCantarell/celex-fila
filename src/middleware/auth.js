const jwt = require('jsonwebtoken');

function requiereLogin(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: 'Inicia sesión' });
  try {
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o vencida' });
  }
}

function requiereRol(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario.rol)) {
      return res.status(403).json({ error: 'No tienes permiso' });
    }
    next();
  };
}

module.exports = { requiereLogin, requiereRol };