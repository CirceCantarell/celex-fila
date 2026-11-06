**INSTITUTO POLITÉCNICO NACIONAL**

**ESCUELA SUPERIOR DE INGENIERÍA MECÁNICA Y ELÉCTRICA**

Unidad Culhuacán

Ingeniería de Software

**Inscribe**

Fila virtual de preinscripción para el CELEX

**Documento de diseño**

Diseño de la interfaz, modelo de base de datos, diagramas de clases y arquitectura

Autora del documento: Circe Cantarell

Equipo de desarrollo del proyecto

Ciudad de México, 5 de noviembre de 2026

# 1. Introducción

## 1.1 Qué es Inscribe

Inscribe es una aplicación web para el Centro de Lenguas Extranjeras (CELEX) de la ESIME Culhuacán. Sustituye el trámite presencial de preinscripción, donde los alumnos se formaban desde la madrugada, por una fila virtual: la persona toma un turno desde su casa, espera su lugar en pantalla y, cuando le toca, elige sus grupos. Después sube sus documentos y la administración los revisa. Cuando todo está aprobado, la persona queda inscrita.

El sistema lo usan cuatro tipos de cuenta: alumnos del IPN, personas externas al IPN, docentes que imparten los grupos y administradores del CELEX. Cada tipo ve únicamente las pantallas que le corresponden.

Este documento reúne el diseño de la interfaz, el modelo de base de datos, los diagramas de clases y la arquitectura con su justificación. Todo lo que aquí se describe ya está programado y probado en la versión actual, salvo lo que se indica en la sección de trabajo pendiente.

## 1.2 Proceso que atiende el sistema

El primer día es la preinscripción. La persona entra a la fila virtual, toma su turno y, cuando llega su lugar, tiene diez minutos para elegir grupos. Se puede elegir más de un grupo, pero solo uno por idioma y sin que se traslapen en fecha y horario. Para cursar un nivel hay que haber aprobado el anterior del mismo idioma, con calificación mínima de 80 en una escala de 0 a 100; el primer nivel de cada idioma no pide requisito. El catálogo tiene cuatro idiomas: inglés con 17 niveles (introductorio, básico del 1 al 5, intermedio del 1 al 5 y avanzado del 1 al 6), francés con 15, alemán con 15 e italiano con 15. Cada grupo puede tener como máximo dos alumnos con beca, y la beca solo se solicita en la cuenta de alumno del IPN.

Cuando cierra la preinscripción empiezan dos días para entregar documentos. La hoja de registro la genera el sistema; la persona la imprime, la llena a mano, la firma y sube la fotografía o el PDF para que la administración la selle. La tabla 1 resume lo que se pide a cada perfil. El administrador aprueba o rechaza cada documento, y un documento rechazado se puede volver a subir mientras dure el plazo. Si al vencer el plazo a una persona le faltan documentos, o tiene alguno rechazado, su lugar se libera y el cupo del grupo vuelve a quedar disponible.

Tabla 1. Documentos que entrega cada perfil

| **Perfil**              | **Documentos**                                                                                  |
|-------------------------|-------------------------------------------------------------------------------------------------|
| Alumno del IPN sin beca | Credencial vigente, hoja de registro firmada y comprobante de pago (ticket o transferencia).    |
| Alumno del IPN con beca | Credencial vigente, hoja de registro firmada y kardex. No paga, por eso no entrega comprobante. |
| Persona externa         | INE o CURP, hoja de registro firmada y comprobante de pago.                                     |

La beca se solicita al preinscribirse y se confirma al revisar el kardex. Si el administrador rechaza el kardex, la persona pierde la beca, el lugar de beca del grupo se libera y debe presentar comprobante de pago.

# 2. Diseño de la interfaz

## 2.1 Criterios de diseño

La interfaz parte de los mockups que se presentaron en la revisión anterior y se ajustó conforme se programó cada pantalla. Se usó una paleta de azul marino, morado, amarillo y verde sobre fondo claro, con bordes gruesos y sombras sólidas en tarjetas y botones, para que los elementos se distingan sin depender de colores sutiles. El estado de un trámite siempre se muestra con una etiqueta de texto (por ejemplo En revisión, Aprobado o Rechazado) y no solo con color.

Todas las pantallas internas comparten un menú lateral que cambia según el perfil. El alumno y la persona externa ven Inicio, Fila virtual, Preinscripción, Documentos e Historial. El docente ve Mis grupos. El administrador ve Panel, Revisión de documentos e Inscritos. Los formularios tienen etiquetas asociadas a cada campo, los mensajes de error aparecen junto al formulario y las acciones que no se pueden deshacer, como cerrar un periodo, piden confirmación. No se usó ninguna librería de estilos: todo el CSS y el JavaScript de las pantallas son archivos propios, porque la política de seguridad del servidor no permite código dentro de las páginas.

Las capturas de este capítulo se tomaron de las pantallas reales con datos de ejemplo.

## 2.2 Acceso y registro

La figura 1 muestra la pantalla de acceso, con correo y contraseña y un botón para ver lo que se escribe. Después de iniciar sesión, cada perfil llega a su pantalla principal: el administrador al panel, el docente a sus grupos y el alumno o la persona externa a su inicio.

![Pantalla de acceso.](imagenes/media/f2d6c9db525757084dde8ac944c0ce9df25bed38.png)

Figura 1. Pantalla de acceso.

En el registro, la figura 2, la persona elige primero su perfil y el formulario solo le pide los datos que le corresponden. El alumno escribe su boleta de diez dígitos y elige su carrera; el docente captura su número de empleado; la persona externa anota su teléfono y su ocupación. En los tres casos se pide el nombre completo, el correo y una contraseña de al menos ocho caracteres.

![Registro de cuenta con selección de perfil.](imagenes/media/52933da8bfaaef537a9cd8ebbc17644ad3c1db59.png)

Figura 2. Registro de cuenta con selección de perfil.

## 2.3 Pantallas del alumno y de la persona externa

El inicio, la figura 3, resume en tarjetas los datos de la persona, el estado de la fila, su preinscripción con folio y el estado de cada documento. Es la pantalla a la que se regresa después de cada trámite.

![Inicio del alumno con su preinscripción y sus documentos.](imagenes/media/2f06b3e50c5383a2619f9e0918c7a1d24e17bf50.png)

Figura 3. Inicio del alumno con su preinscripción y sus documentos.

La fila virtual, la figura 4, muestra el número de turno, el lugar que ocupa la persona y una estimación de espera. La página consulta su estado cada cinco segundos y avisa al servidor que la persona sigue conectada; si se cierra durante más de treinta segundos, el turno se marca como desconectado. Cuando llega el lugar, la pantalla cambia a la de la figura 5, con una cuenta regresiva de diez minutos y el acceso a la preinscripción.

![Fila virtual mientras la persona espera.](imagenes/media/aa4a9ebccb2760746d63fcfd016be0cabb4dcd36.png)

Figura 4. Fila virtual mientras la persona espera.

![Fila virtual cuando llega el turno.](imagenes/media/9043363b6eb4d6f5411a28a603331617ae7c7963.png)

Figura 5. Fila virtual cuando llega el turno.

En la preinscripción, la figura 6, los grupos disponibles se agrupan por idioma. Cada fila indica el nivel, la modalidad, el horario, la fecha de inicio y los lugares libres. Los grupos que no se pueden elegir quedan bloqueados con el motivo escrito debajo, por ejemplo que ya se eligió un grupo de ese idioma, que se traslapa con otro o que falta aprobar el nivel anterior. El servidor vuelve a validar todas estas reglas al confirmar, así que el bloqueo de la pantalla solo sirve de aviso.

![Elección de grupos con bloqueo de los que no se pueden combinar.](imagenes/media/b760f10bf342d4b057e5ee0b47b10bce37dff389.png)

Figura 6. Elección de grupos con bloqueo de los que no se pueden combinar.

La figura 7 es el paso de revisión antes de confirmar. Muestra los datos de la persona y los grupos elegidos, y a los alumnos del IPN les ofrece solicitar beca. Al confirmar se genera el folio de la preinscripción.

![Revisión de la preinscripción y solicitud de beca.](imagenes/media/c41b11f1a019790900c2704793a5f76351038179.png)

Figura 7. Revisión de la preinscripción y solicitud de beca.

Cuando termina la preinscripción se habilita la pantalla de documentos, la figura 8. Arriba aparece la fecha límite y un acceso a la hoja de registro; abajo hay una tarjeta por cada documento que se pide a la persona, con su estado, el enlace para ver lo que subió y el motivo cuando fue rechazado. Los botones de subir solo aparecen mientras el plazo está abierto y el documento no está en revisión ni aprobado.

![Documentos de la preinscripción con su estado.](imagenes/media/6406839baa3a15a2ce5b185994e16b8ebb7bc569.png)

Figura 8. Documentos de la preinscripción con su estado.

La hoja de registro, la figura 9, trae el folio, los datos de la persona, los grupos preinscritos, un código QR y los espacios para la firma y el sello. Está pensada para imprimirse: al usar el botón Imprimir se ocultan los controles de la pantalla y solo sale la hoja.

![Hoja de registro lista para imprimir.](imagenes/media/b5203a9897aff60ec47c8251a0078287cdeaf7a6.png)

Figura 9. Hoja de registro lista para imprimir.

El historial, la figura 10, lista los niveles cursados con periodo, calificación y resultado. De ahí sale el requisito de nivel anterior al preinscribirse.

![Historial académico del alumno.](imagenes/media/b261f286845755b54352b32f648b09c0e061cab7.png)

Figura 10. Historial académico del alumno.

## 2.4 Pantallas del docente

El docente ve solamente los grupos que el administrador le asignó (la figura 11). Al abrir un grupo, la figura 12, aparece la lista de personas ya inscritas con una casilla para la calificación de 0 a 100. El resultado se calcula en la misma pantalla con el criterio de 80 o más para aprobar, y el servidor revisa que cada calificación esté en el rango y que la persona pertenezca al grupo antes de guardarla.

![Grupos asignados al docente.](imagenes/media/c00e8de95c5f8e348251f6eb242f48ab11287f15.png)

Figura 11. Grupos asignados al docente.

![Captura de calificaciones de un grupo.](imagenes/media/4d16d6ba62f2eaed245227d5dd3aecf93086c842.png)

Figura 12. Captura de calificaciones de un grupo.

## 2.5 Pantallas del administrador

Al principio el administrador tenía una sola pantalla con todo, y con varios alumnos se volvía difícil de leer, por eso se dividió en tres. El panel, la figura 13, sirve para crear periodos de preinscripción, cerrar uno antes de tiempo, crear grupos y cambiar el docente de cada uno. Al crear un grupo, el idioma y el nivel se eligen de listas, y la hora de inicio solo permite las horas que acepta la regla del CELEX.

![Panel de administración con periodos y grupos.](imagenes/media/d0cc2ccc1136906fccfe68216cb7f724d6a72465.png)

Figura 13. Panel de administración con periodos y grupos.

La revisión de documentos, la figura 14, solo muestra a las personas preinscritas. Se separa en tres pestañas con contador: las que tienen documentos por revisar, las que aún deben subir o corregir algo y las que perdieron su lugar. Tiene búsqueda por nombre, correo, boleta o folio, filtro por grupo y paginación de veinte en veinte. Al aprobar el último documento de una persona, esta sale de la lista y pasa a la pantalla de inscritos. También en esta pantalla está el botón que libera los lugares cuando el plazo venció.

![Revisión de documentos con pestañas, búsqueda y filtro por grupo.](imagenes/media/d96a185a28a7075c1dcf5b19e16112c721932bb2.png)

Figura 14. Revisión de documentos con pestañas, búsqueda y filtro por grupo.

La pantalla de inscritos, la figura 15, agrupa a las personas inscritas por grupo, con la misma búsqueda y el mismo filtro. Una persona con dos grupos aparece en ambos.

![Personas inscritas organizadas por grupo.](imagenes/media/833cae39e38a2267ab4bbba596c6bd8327793b11.png)

Figura 15. Personas inscritas organizadas por grupo.

# 3. Modelo de base de datos

## 3.1 Descripción general

La información se guarda en PostgreSQL, alojado en Supabase. El modelo tiene doce tablas y una vista, y se normalizó hasta la tercera forma normal. Los datos propios de cada tipo de persona no van en la tabla de usuarios, sino en una tabla de perfil por cada tipo (alumno, externo y docente). Así la tabla de usuarios solo guarda lo que todas las cuentas comparten, y no quedan columnas vacías según el perfil. La relación de muchos a muchos entre inscripciones y grupos se resuelve con una tabla intermedia, y el estado de un periodo (próximamente, abierto o cerrado) no se guarda: lo calcula la vista vista_periodos con la hora del servidor, para que nunca contradiga las fechas.

El esquema se creó con cuatro scripts que se ejecutan en orden. El primero crea usuarios y perfiles; el segundo completa las doce tablas; el tercero agrega la relación entre docente y grupo y pasa las calificaciones a la escala de 0 a 100; el cuarto agrega el estado de inscrita. En las tablas que crean los scripts está activada la seguridad por filas de Supabase, para que no se pueda leer nada a través de la interfaz pública de Supabase. El servidor se conecta directamente a la base y es el único que la consulta.

La figura 16 muestra cómo se relacionan las tablas sin sus columnas. La tabla de usuarios es el centro del modelo, y de ella dependen los perfiles, los turnos, los documentos, el historial y las inscripciones.

![Relaciones entre las doce tablas.](imagenes/media/3f497f1c477800894430533dd3162252e2ce2d1c.png)

Figura 16. Relaciones entre las doce tablas.

## 3.2 Diagramas entidad relación por grupo de tablas

Para que las columnas se puedan leer, el modelo se presenta en cuatro partes. En la figura 17 están las cuentas y sus perfiles: la clave de cada perfil es la misma del usuario, así que cada cuenta tiene como máximo un perfil.

![Usuarios y perfiles.](imagenes/media/8e0489e4bbd89c2ce537d5633983faee59fe5bc5.png)

Figura 17. Usuarios y perfiles.

La fila virtual, la figura 18, usa dos tablas. Cada turno guarda su número, su estado y la hora de la última consulta de la persona, y cada cambio importante se anota en el registro del turno.

![Turnos de la fila y su registro de eventos.](imagenes/media/3f39332c60299b51b930db82a7ba100389df3cec.png)

Figura 18. Turnos de la fila y su registro de eventos.

Los documentos y el historial académico, la figura 19, cuelgan directamente del usuario. El historial guarda el resultado como una columna calculada a partir de la calificación, de manera que no puede decir aprobado con una nota menor a 80.

![Documentos e historial académico.](imagenes/media/fcf9832e230396d8ed3c85bc009c0b79b0dc373e.png)

Figura 19. Documentos e historial académico.

La oferta y la inscripción, la figura 20, son el núcleo del negocio. Un periodo agrupa inscripciones, una inscripción contiene uno o más grupos mediante la tabla intermedia, y un grupo puede tener un docente asignado, que es otro usuario.

![Periodos, grupos e inscripciones.](imagenes/media/cbdb5244dacfe16b269ddb8092e1ca9699587226.png)

Figura 20. Periodos, grupos e inscripciones.

## 3.3 Diccionario de datos

Los tipos de dato de los diagramas de clases se llaman igual en todo el documento y se corresponden con los de PostgreSQL como indica la tabla 2. Las fechas y las horas se separan en tipos distintos: una fecha sin hora, una hora sin fecha y una fecha con hora y zona horaria.

Tabla 2. Tipos de dato usados en el documento

| **Tipo en el documento** | **Tipo en PostgreSQL** | **Ejemplo**                       |
|--------------------------|------------------------|-----------------------------------|
| Entero                   | INT, SMALLINT          | 25                                |
| Decimal                  | NUMERIC(4,1)           | 87.5                              |
| Texto                    | VARCHAR(n), TEXT       | Inglés Básico 2                   |
| Booleano                 | BOOLEAN                | verdadero                         |
| Fecha                    | DATE                   | 2026-11-12                        |
| Hora                     | TIME                   | 07:00                             |
| FechaHora                | TIMESTAMPTZ            | 2026-11-10 12:00 con zona horaria |

La tabla usuarios guarda la cuenta de acceso, sin importar el perfil.

Tabla 3. Tabla usuarios

| **Campo**                          | **Tipo**                 | **Descripción**                                                           |
|------------------------------------|--------------------------|---------------------------------------------------------------------------|
| id                                 | INT, clave primaria      | Identificador de la cuenta.                                               |
| correo                             | VARCHAR(150), único      | Correo con el que se inicia sesión.                                       |
| password_hash                      | TEXT                     | Contraseña cifrada con argon2. Nunca se guarda en texto.                  |
| rol                                | VARCHAR(15)              | alumno, docente, externo o administrador.                                 |
| creado_en                          | TIMESTAMPTZ              | Fecha de creación de la cuenta.                                           |
| activo                             | BOOLEAN                  | Permite desactivar una cuenta sin borrarla.                               |
| intentos_fallidos                  | SMALLINT                 | Contraseñas incorrectas seguidas. Al llegar a cinco se bloquea la cuenta. |
| bloqueado_hasta                    | TIMESTAMPTZ              | Hasta cuándo dura el bloqueo, que es de quince minutos.                   |
| codigo_recuperacion, codigo_expira | VARCHAR(64), TIMESTAMPTZ | Reservados para la recuperación de contraseña, que aún no se programa.    |

Los datos del alumno del IPN están en perfiles_alumno.

Tabla 4. Tabla perfiles_alumno

| **Campo**       | **Tipo**                      | **Descripción**                                                  |
|-----------------|-------------------------------|------------------------------------------------------------------|
| usuario_id      | INT, clave primaria y foránea | Cuenta a la que pertenece el perfil.                             |
| boleta          | VARCHAR(20), único            | Número de boleta. Los registros nuevos deben tener diez dígitos. |
| nombre_completo | VARCHAR(160)                  | Apellidos y nombre.                                              |
| carrera         | VARCHAR(80)                   | Carrera que cursa.                                               |

La persona externa al IPN tiene su propio perfil.

Tabla 5. Tabla perfiles_externo

| **Campo**       | **Tipo**                      | **Descripción**                      |
|-----------------|-------------------------------|--------------------------------------|
| usuario_id      | INT, clave primaria y foránea | Cuenta a la que pertenece el perfil. |
| nombre_completo | VARCHAR(160)                  | Apellidos y nombre.                  |
| telefono        | VARCHAR(20)                   | Teléfono de diez dígitos.            |
| ocupacion       | VARCHAR(80)                   | A qué se dedica la persona.          |

El docente se identifica con su número de empleado.

Tabla 6. Tabla perfiles_docente

| **Campo**       | **Tipo**                      | **Descripción**                      |
|-----------------|-------------------------------|--------------------------------------|
| usuario_id      | INT, clave primaria y foránea | Cuenta a la que pertenece el perfil. |
| numero_empleado | VARCHAR(20), único            | Número de empleado.                  |
| nombre_completo | VARCHAR(160)                  | Apellidos y nombre.                  |

La oferta académica es la tabla grupos. Cada grupo es un idioma y un nivel con su letra, su modalidad y su horario.

Tabla 7. Tabla grupos

| **Campo**                  | **Tipo**                  | **Descripción**                                                                                          |
|----------------------------|---------------------------|----------------------------------------------------------------------------------------------------------|
| id                         | INT, clave primaria       | Identificador del grupo.                                                                                 |
| curso                      | VARCHAR(60)               | Idioma: Inglés, Francés, Alemán o Italiano.                                                              |
| nivel                      | SMALLINT                  | Número consecutivo del nivel dentro del idioma. Inglés 3 es Básico 2.                                    |
| nombre_grupo               | VARCHAR(10)               | Letra del grupo, por ejemplo A.                                                                          |
| modalidad                  | VARCHAR(10)               | intensivo (lunes a viernes, un mes) o sabatino (sábados, dos meses).                                     |
| hora_inicio, hora_fin      | TIME                      | Horario. Intensivo de dos horas entre las 7:00 y las 20:00; sabatino de 11:00 a 16:00.                   |
| fecha_inicio               | DATE                      | Primer día de clases.                                                                                    |
| cupo_total, cupo_ocupado   | SMALLINT                  | Lugares del grupo y lugares ya tomados.                                                                  |
| cupo_becas, becas_ocupadas | SMALLINT                  | Máximo de becas (dos por defecto) y becas ya usadas.                                                     |
| docente, docente_id        | VARCHAR(100), INT foránea | Nombre del docente y su cuenta. Se guardan los dos porque el nombre se muestra sin consultar otra tabla. |
| activo                     | BOOLEAN                   | Si el grupo se ofrece.                                                                                   |

Cada periodo de preinscripción tiene fecha de apertura y de cierre.

Tabla 8. Tabla periodos_inscripcion

| **Campo**                    | **Tipo**            | **Descripción**                                                                                                   |
|------------------------------|---------------------|-------------------------------------------------------------------------------------------------------------------|
| id                           | INT, clave primaria | Identificador del periodo.                                                                                        |
| nombre                       | VARCHAR(60)         | Por ejemplo 2026-B.                                                                                               |
| fecha_apertura, fecha_cierre | TIMESTAMPTZ         | La de cierre debe ser posterior a la de apertura. Los periodos no pueden traslaparse, lo cual valida el servidor. |
| observaciones                | TEXT                | Notas del administrador.                                                                                          |
| modificado_por               | INT foránea         | Administrador que lo creó o lo cerró.                                                                             |

La fila virtual se apoya en la tabla turnos.

Tabla 9. Tabla turnos

| **Campo**                                         | **Tipo**            | **Descripción**                                                        |
|---------------------------------------------------|---------------------|------------------------------------------------------------------------|
| id                                                | INT, clave primaria | Identificador del turno.                                               |
| usuario_id                                        | INT foránea         | Persona que tomó el turno.                                             |
| tramite                                           | VARCHAR(30)         | Trámite de la fila. Hoy solo existe inscripcion.                       |
| numero                                            | INT                 | Número visible del turno. No se repite dentro del trámite.             |
| estado                                            | VARCHAR(12)         | espera, atendiendo, atendido, expirado o cancelado.                    |
| creado_en, llamado_en, expira_en, desconectado_en | TIMESTAMPTZ         | Momentos en que se tomó, se llamó, vence y se marcó como desconectado. |
| ultimo_contacto                                   | TIMESTAMPTZ         | Hora de la última consulta de la persona. Funciona como latido.        |

Cada cambio importante de un turno se anota en turnos_log, lo que permite revisar después qué pasó en la fila.

Tabla 10. Tabla turnos_log

| **Campo**  | **Tipo**            | **Descripción**                                                                                    |
|------------|---------------------|----------------------------------------------------------------------------------------------------|
| id         | INT, clave primaria | Identificador del registro.                                                                        |
| turno_id   | INT foránea         | Turno al que pertenece. Se borra junto con él.                                                     |
| evento     | VARCHAR(20)         | ingreso, avance, notificacion, llamada, expiracion, salida, cancelacion, desconexion o reconexion. |
| fecha_hora | TIMESTAMPTZ         | Cuándo ocurrió.                                                                                    |
| detalle    | TEXT                | Explicación breve del evento.                                                                      |

Los archivos que sube cada persona se registran en documentos. El archivo en sí no está en la base de datos, solo su ruta.

Tabla 11. Tabla documentos

| **Campo**                 | **Tipo**                 | **Descripción**                                                                                    |
|---------------------------|--------------------------|----------------------------------------------------------------------------------------------------|
| id                        | INT, clave primaria      | Identificador del documento.                                                                       |
| usuario_id                | INT foránea              | Dueño del documento.                                                                               |
| tipo                      | VARCHAR(30)              | identificacion, ficha_inscripcion (hoja de registro), comprobante_pago o constancia_beca (kardex). |
| archivo_url               | TEXT                     | Ruta del archivo en el almacenamiento.                                                             |
| estado                    | VARCHAR(10)              | pendiente, aprobado o rechazado.                                                                   |
| observaciones             | TEXT                     | Motivo cuando el administrador rechaza.                                                            |
| revisado_por, revisado_en | INT foránea, TIMESTAMPTZ | Quién revisó y cuándo.                                                                             |
| subido_en                 | TIMESTAMPTZ              | Cuándo se subió. Si se vuelve a subir, se guarda una fila nueva y la vigente es la más reciente.   |

Las calificaciones de cada nivel cursado están en historial_academico.

Tabla 12. Tabla historial_academico

| **Campo**    | **Tipo**               | **Descripción**                                                                                       |
|--------------|------------------------|-------------------------------------------------------------------------------------------------------|
| id           | INT, clave primaria    | Identificador del registro.                                                                           |
| usuario_id   | INT foránea            | Persona a la que pertenece.                                                                           |
| nivel        | VARCHAR(60)            | Idioma y nivel, por ejemplo Inglés Básico 2.                                                          |
| periodo      | VARCHAR(20)            | Periodo en que se cursó.                                                                              |
| calificacion | NUMERIC(4,1)           | De 0 a 100. La base rechaza cualquier valor fuera de ese rango.                                       |
| resultado    | VARCHAR(10), calculada | aprobado si la calificación es de 80 o más, reprobado en caso contrario. No se puede escribir a mano. |

La preinscripción de una persona en un periodo es una fila de inscripciones.

Tabla 13. Tabla inscripciones

| **Campo**              | **Tipo**            | **Descripción**                                                          |
|------------------------|---------------------|--------------------------------------------------------------------------|
| id                     | INT, clave primaria | Identificador de la inscripción.                                         |
| usuario_id, periodo_id | INT foráneas        | Persona y periodo. La pareja es única: solo una inscripción por periodo. |
| folio                  | VARCHAR(10), único  | Con el formato INS-######.                                               |
| codigo_qr              | VARCHAR(64), único  | Texto que codifica el QR de la hoja de registro.                         |
| con_beca               | BOOLEAN             | Si la persona solicitó beca y la conserva.                               |
| fecha                  | TIMESTAMPTZ         | Cuándo se confirmó.                                                      |
| estado                 | VARCHAR(10)         | confirmada (preinscrito), inscrita o cancelada.                          |

La tabla inscripcion_materias une cada inscripción con los grupos elegidos.

Tabla 14. Tabla inscripcion_materias

| **Campo**      | **Tipo**            | **Descripción**                                       |
|----------------|---------------------|-------------------------------------------------------|
| id             | INT, clave primaria | Identificador.                                        |
| inscripcion_id | INT foránea         | Inscripción. Se borra junto con ella.                 |
| grupo_id       | INT foránea         | Grupo elegido. La pareja con la inscripción es única. |

## 3.4 Reglas que impone la base de datos

Varias reglas del negocio no dependen solo del programa: la base de datos las hace cumplir aunque alguien escriba una consulta directa. Un grupo no puede tener más lugares ocupados que su cupo total, ni más becas ocupadas que su cupo de becas, ni más becas que personas. El horario de un grupo intensivo debe durar dos horas y estar entre las 7:00 y las 20:00, y el de un sabatino debe ser de 11:00 a 16:00. No se puede repetir la combinación de idioma, nivel, letra y modalidad. Una persona tiene una sola inscripción por periodo, un solo turno activo a la vez, y el folio y el código QR no se repiten. Las calificaciones del historial van de 0 a 100 y el resultado se deduce de ellas.

Cuando varias personas intentan tomar el último lugar de un grupo al mismo tiempo, el programa pide primero un bloqueo a la base de datos y bloquea las filas de los grupos que van a cambiar. Así solo una de las operaciones tiene éxito y la otra recibe el aviso de que ya no hay lugar, sin dejar datos a medias. Esa parte se probó lanzando varias inscripciones simultáneas contra una base real.

## 3.5 Estados de la inscripción y del turno

La figura 21 muestra el ciclo de una inscripción. Se crea como confirmada, que en pantalla se llama preinscrito. Pasa a inscrita en el momento en que el administrador aprueba el último documento que se le pide a esa persona, y pasa a cancelada si el plazo vence sin que entregue todo. Solo las personas inscritas aparecen en la lista del docente y pueden recibir calificaciones.

![Estados de una inscripción.](imagenes/media/69deaa9334a765c06df59eb63d2c3499188517cb.png)

Figura 21. Estados de una inscripción.

El turno de la fila sigue el ciclo de la figura 22. Un turno en espera pasa a atendiendo cuando hay lugar, y de ahí a atendido cuando la persona confirma su preinscripción. Si la persona sale, o deja de consultar la fila demasiado tiempo, o se le acaban los diez minutos, el turno termina como cancelado o expirado.

![Estados de un turno de la fila.](imagenes/media/6df3f4864d56cd0b4e1e518dfe21800d6e0265d4.png)

Figura 22. Estados de un turno de la fila.

# 4. Diagramas de clases

## 4.1 Cómo se representaron las clases

El servidor está escrito en JavaScript sin clases formales. Cada módulo se arma con funciones que reciben lo que necesitan y devuelven un objeto con sus operaciones; por ejemplo, el servicio de inscripción recibe su repositorio al crearse. Esta forma se conoce como inyección de dependencias, y permite probar cada servicio con repositorios de mentira, sin base de datos. Para documentarlo se usó la notación de clases de UML, donde cada una de esas fábricas aparece como una clase con sus operaciones.

El modelo se divide en dos tipos de diagrama. Las clases de entidad representan los datos del dominio con sus atributos y relaciones, y se corresponden con las tablas del capítulo anterior. Las clases de control, servicio y acceso a datos representan el comportamiento: el controlador recibe la petición y valida lo que llega, el servicio aplica las reglas del negocio y el repositorio ejecuta las consultas SQL. Los diagramas de este tipo muestran las operaciones reales del código.

## 4.2 Clases de entidad

La figura 23 muestra la cuenta de usuario y sus tres perfiles. Se dibujaron como clases separadas porque cada perfil tiene atributos distintos, y todos dependen de un único usuario.

![Clases de entidad: usuario y perfiles.](imagenes/media/6e5e48bfe45eb74c47c3110bb722a3ceab6a970c.png)

Figura 23. Clases de entidad: usuario y perfiles.

La fila, los documentos y el historial se muestran en la figura 24. Un turno se compone de sus eventos, es decir, el registro desaparece si el turno desaparece.

![Clases de entidad: turnos, documentos e historial.](imagenes/media/16d1db83fa85c9de44a956de3f14a025ce2e1056.png)

Figura 24. Clases de entidad: turnos, documentos e historial.

Las clases de la oferta y la inscripción están en la figura 25. Una inscripción se compone de al menos una materia, y cada materia apunta a un grupo.

![Clases de entidad: periodo, grupo e inscripción.](imagenes/media/c2c8a2eaddfa70b142318f66d505c32a7f7062a1.png)

Figura 25. Clases de entidad: periodo, grupo e inscripción.

## 4.3 Clases de control, servicio y acceso a datos

El módulo de autenticación, la figura 26, tiene un controlador con las cuatro acciones de sesión. El servicio de autenticación valida los datos del registro, cifra la contraseña con argon2, cuenta los intentos fallidos y entrega un token firmado. El middleware de sesión, que protege todas las demás rutas, usa el mismo módulo de tokens para identificar a la persona y para comprobar su rol.

![Clases del módulo de autenticación.](imagenes/media/d720a7de3b6ca5347d9ecfa029cb2ac14e84a93a.png)

Figura 26. Clases del módulo de autenticación.

Los grupos y los periodos, la figura 27, son módulos pequeños. En el de grupos están también las operaciones del docente: listar sus grupos y calificar. El servicio comprueba que el grupo pertenezca al docente que lo pide, y que cada alumno calificado esté inscrito en ese grupo, antes de guardar cualquier calificación; si una sola falla, no se guarda ninguna. El servicio de periodos impide crear uno que se traslape con otro.

![Clases de grupos, docentes y periodos.](imagenes/media/56a9c2399be96491930fe0398931fd6b35b1953e.png)

Figura 27. Clases de grupos, docentes y periodos.

La fila y la preinscripción, la figura 28, son el módulo más delicado por la concurrencia. El servicio de la fila decide, cada vez que la persona consulta, si su turno avanza, expira o la persona sale por desconexión, y todo eso ocurre dentro de una transacción con bloqueo. El servicio de inscripción valida en el servidor el turno vigente, que el periodo esté abierto, que la persona no esté ya inscrita, el nivel previo aprobado, un grupo por idioma, que no haya traslapes, que haya cupo y que la beca sea válida. Si todo está bien, genera el folio y el código del QR, ocupa los lugares y cierra el turno, todo en una sola transacción.

![Clases de la fila virtual y de la inscripción.](imagenes/media/0c0b0cf4090b3005cb6b09d6549ef344bf5f4b15.png)

Figura 28. Clases de la fila virtual y de la inscripción.

El módulo de documentos, la figura 29, es el más grande. El servicio sabe qué documentos pide cada perfil, calcula si el plazo está abierto, detecta el formato real del archivo por sus primeros bytes y no por su extensión, y guarda el archivo a través de una interfaz de almacenamiento con dos implementaciones: una carpeta local para desarrollo y Supabase Storage para producción. Al revisar, el servicio aprueba o rechaza y, si con esa aprobación ya están completos todos los documentos requeridos, marca la inscripción como inscrita. Los lugares vencidos se liberan con una operación que corre cada cinco minutos y que el administrador también puede lanzar a mano.

![Clases del módulo de documentos y del almacenamiento.](imagenes/media/35fe356eac0b0d24964afd11dc3213f427c65403.png)

Figura 29. Clases del módulo de documentos y del almacenamiento.

# 5. Arquitectura

## 5.1 Estilo arquitectónico

El sistema usa una arquitectura cliente servidor de tres capas físicas, que se muestran en la figura 30. Se consideró como capa solo lo que corre en un equipo distinto: la presentación se ejecuta en el navegador de la persona, la aplicación en un servidor de Node.js y los datos en Supabase. Se despliega como un monolito modular, es decir, una sola aplicación dividida en carpetas por responsabilidad.

![Capas físicas del sistema.](imagenes/media/dc1b8fb284f4bf4580bf572441449f966f5b31f8.png)

Figura 30. Capas físicas del sistema.

Dentro del servidor, el código se organiza como en la figura 31. Una petición entra por las rutas, pasa por el middleware de seguridad, la atiende un controlador, este llama a un servicio con las reglas del negocio y el servicio usa un repositorio para consultar la base de datos. Estas divisiones son de organización del código y no se consideran capas, porque corren en el mismo proceso y en el mismo equipo. El acceso a datos, que es el módulo pg con las consultas SQL, también va dentro del servidor y no es una capa aparte; la capa de datos es la base de datos misma.

![Organización interna del servidor de aplicación.](imagenes/media/924331b2ad68829f754afff0073839d04240b82c.png)

Figura 31. Organización interna del servidor de aplicación.

## 5.2 Justificación

Se eligió una arquitectura de tres capas porque separa lo que ejecuta cada equipo y deja que cada integrante trabaje en una parte sin romper las otras. Es también la estructura más sencilla que cumple lo que el sistema necesita: una interfaz web, un servidor que aplique las reglas y una base de datos con integridad fuerte. No se eligió MVC como estilo principal porque es un patrón para organizar la interfaz y no describe cómo se reparte el sistema entre equipos, aunque la estructura de carpetas se le parece. Tampoco se eligieron microservicios: el sistema es pequeño, lo desarrolla un solo equipo y separarlo en servicios solo añadiría trabajo de despliegue y de comunicación sin ningún beneficio.

Para la fila virtual se descartaron los sockets y se usó consulta periódica: el navegador pregunta su estado al servidor cada cinco segundos. Es menos eficiente que una conexión permanente, pero para unas decenas de personas esperando resulta más que suficiente, funciona con cualquier servidor de alojamiento sin configuración especial y simplifica las pruebas. Cada consulta cumple tres funciones: actualiza lo que ve la persona, avisa que sigue conectada y hace avanzar la fila cuando el turno de adelante ya terminó o expiró.

Se usó una base de datos relacional porque el problema depende de la integridad: los cupos, las becas, los folios y los turnos no deben contradecirse, y el último lugar de un grupo no puede venderse dos veces. PostgreSQL ofrece transacciones, restricciones y bloqueos que resuelven esto desde la base. Supabase da PostgreSQL administrado y almacenamiento de archivos sin tener que operar un servidor propio, y Render permite desplegar la aplicación de Node desde el repositorio. Se usó JavaScript en todo el sistema, en el navegador y en el servidor, para que el equipo trabaje con un solo lenguaje.

La separación en controlador, servicio y repositorio, con las dependencias inyectadas, se eligió para poder probar las reglas sin depender de la base de datos ni del navegador. En el proyecto hay pruebas unitarias de las reglas y pruebas de integración contra PostgreSQL que cubren la fila, la preinscripción, los documentos, las calificaciones y los casos de concurrencia.

## 5.3 Tecnologías

La tabla 15 resume las tecnologías usadas y para qué se emplea cada una.

Tabla 15. Tecnologías del sistema

| **Componente**         | **Tecnología**                                             | **Uso**                                                                                   |
|------------------------|------------------------------------------------------------|-------------------------------------------------------------------------------------------|
| Interfaz               | HTML5, CSS3 y JavaScript propios                           | Pantallas por perfil, sin librerías de estilos.                                           |
| Servidor               | Node.js con Express                                        | Rutas, controladores y servicios.                                                         |
| Base de datos          | PostgreSQL en Supabase, módulo pg                          | Tablas, vistas, restricciones, transacciones y bloqueos.                                  |
| Archivos               | Supabase Storage (producción) y carpeta local (desarrollo) | Guardar los documentos que suben las personas.                                            |
| Contraseñas            | argon2                                                     | Cifrado de contraseñas.                                                                   |
| Sesión                 | jsonwebtoken y cookie httpOnly                             | Sesión de ocho horas, o de treinta días si la persona lo pide.                            |
| Seguridad del servidor | helmet, express-rate-limit, cookie-parser                  | Encabezados de seguridad, política de contenido, límite de intentos en acceso y registro. |
| Validación             | zod                                                        | Validar lo que llega a cada controlador.                                                  |
| Código QR              | qrcode                                                     | QR de la hoja de registro. Es opcional: sin el paquete la hoja muestra solo el folio.     |
| Configuración          | dotenv                                                     | Variables de entorno: conexión, claves y valores de la fila.                              |
| Pruebas                | Probador integrado de Node (node:test)                     | Pruebas unitarias y de integración.                                                       |
| Herramientas           | Visual Studio Code, Git y GitHub                           | Desarrollo y control de versiones.                                                        |
| Despliegue             | Render y Supabase                                          | Servidor de aplicación y datos.                                                           |

## 5.4 Seguridad

Las contraseñas se guardan cifradas con argon2 y la cuenta se bloquea quince minutos después de cinco intentos fallidos. La sesión viaja en una cookie httpOnly, que el JavaScript de la página no puede leer. Cada ruta comprueba la sesión y el rol, de modo que un alumno no puede usar las rutas del administrador aunque conozca su dirección. Todo lo que llega al servidor se valida con zod, las consultas SQL usan parámetros y nunca se arman con texto de la persona, y helmet aplica una política de contenido que impide ejecutar código dentro de las páginas.

Los archivos subidos solo pueden consultarlos su dueño y los administradores. El servidor limita el tamaño a 5 MB y acepta solamente PDF, JPG y PNG, comprobando el contenido del archivo y no su nombre. El nombre con que se guarda lo genera el servidor.

## 5.5 Configuración de la fila

Los valores de la fila se pueden cambiar sin modificar el programa, con variables de entorno. Por defecto, tres personas pueden preinscribirse a la vez, cada una dispone de diez minutos, un turno se marca como desconectado a los treinta segundos sin consultar, una persona desconectada diez minutos sale de la fila y la espera se estima en dos minutos por persona. El plazo para entregar documentos es de dos días.

## 5.6 Despliegue

La aplicación se aloja en Render y se conecta a Supabase por una cadena de conexión con TLS. El almacenamiento de documentos usa Supabase Storage en un depósito privado, porque el disco de Render se borra en cada despliegue. Los datos sensibles, como la cadena de conexión y la clave de las sesiones, están en variables de entorno y no en el repositorio.

# 6. Trabajo pendiente

Quedan por programar tres cosas del alcance acordado. La primera es que el administrador pueda mover a una persona de un grupo a otro, respetando el cupo, el idioma y los horarios, porque hoy una preinscripción cancelada no se puede recuperar dentro del mismo periodo. La segunda es que el administrador capture el historial académico de los alumnos que ya venían cursando antes de usar el sistema, para que el requisito de nivel anterior se pueda validar con sus datos reales. La tercera es la recuperación de contraseña por correo, para la cual ya existen las columnas en la base de datos.

También falta cargar la lista oficial de carreras, que hoy es provisional, y probar la subida de documentos a Supabase Storage con las credenciales reales del proyecto, porque durante el desarrollo se usó el almacenamiento local.
