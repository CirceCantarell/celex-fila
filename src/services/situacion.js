const { listaCursos, etiquetaHistorial } = require('../config/cursos');

// Por cada idioma donde hay antecedentes: niveles aprobados, nivel actual y niveles pendientes
function situacionActual(historial) {
  const aprobados = new Set(historial.filter((h) => h.resultado === 'aprobado').map((h) => h.nivel));
  const vistos = new Set(historial.map((h) => h.nivel));
  const salida = [];
  for (const c of listaCursos()) {
    const niveles = c.niveles.map((n) => ({ ...n, etiqueta: etiquetaHistorial(c.nombre, n.numero) }));
    if (!niveles.some((n) => vistos.has(n.etiqueta))) continue;
    const aprob = niveles.filter((n) => aprobados.has(n.etiqueta));
    const pend = niveles.filter((n) => !aprobados.has(n.etiqueta));
    salida.push({ curso: c.nombre, total: niveles.length, aprobados: aprob.map((n) => n.nombre),
      actual: pend.length ? pend[0].nombre : null, pendientes: pend.map((n) => n.nombre) });
  }
  return salida;
}

module.exports = { situacionActual };
