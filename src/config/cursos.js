// Catalogo de idiomas y niveles del CELEX.
// En la base de datos cada grupo guarda el idioma (curso) y un numero de nivel
// consecutivo dentro de ese idioma (1, 2, 3...). Aqui se traduce a su nombre.
const ETAPAS = {
  'Inglés':   [['Introductorio', 1], ['Básico', 5], ['Intermedio', 5], ['Avanzado', 6]],
  'Francés':  [['Básico', 5], ['Intermedio', 5], ['Avanzado', 5]],
  'Alemán':   [['Básico', 8], ['Intermedio', 7]],
  'Italiano': [['Básico', 5], ['Intermedio', 5], ['Avanzado', 5]]
};

function construirNiveles(etapas) {
  const niveles = [];
  for (const [etapa, cuantos] of etapas) {
    if (etapa === 'Introductorio') { niveles.push({ numero: niveles.length + 1, nombre: 'Introductorio' }); continue; }
    for (let i = 1; i <= cuantos; i++) niveles.push({ numero: niveles.length + 1, nombre: `${etapa} ${i}` });
  }
  return niveles;
}

const CURSOS = Object.entries(ETAPAS).map(([nombre, etapas]) => ({ nombre, niveles: construirNiveles(etapas) }));
const POR_NOMBRE = new Map(CURSOS.map((c) => [c.nombre, c]));

const listaCursos = () => CURSOS;
const existeCurso = (curso) => POR_NOMBRE.has(curso);
const existeNivel = (curso, nivel) => existeCurso(curso) && POR_NOMBRE.get(curso).niveles.some((n) => n.numero === nivel);
const nombreNivel = (curso, nivel) => {
  const c = POR_NOMBRE.get(curso); const n = c && c.niveles.find((x) => x.numero === nivel);
  return n ? n.nombre : `Nivel ${nivel}`;
};
// Como se guarda en el historial academico: "Inglés Básico 2"
const etiquetaHistorial = (curso, nivel) => `${curso} ${nombreNivel(curso, nivel)}`;

module.exports = { listaCursos, existeCurso, existeNivel, nombreNivel, etiquetaHistorial };
