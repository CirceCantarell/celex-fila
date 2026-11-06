const tokens = require('../services/tokens');

function requiereLogin(req, res, next) {
  const token = req.cookies && req.cookies.token;
  if (!token) return res.status(401).json({ error: 'Necesitas iniciar sesión.' });
  try {
    req.usuario = tokens.verificar(token);
    next();
  } catch (e) {
    res.status(401).json({ error: 'Sesión no válida o vencida.' });
  }
}

function requiereRol(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return res.status(403).json({ error: 'No tienes permiso para esto.' });
    }
    next();
  };
}

module.exports = { requiereLogin, requiereRol };
