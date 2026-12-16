# Clasificación por edad (cuestionario de App Store Connect)

Respuestas para App Store Connect → la app → **Información de la app** → **Clasificación por edad** → Editar, preparadas el 15 dic 2026. Es el cuestionario nuevo de Apple (2025), con las secciones de **controles dentro de la app** y **capacidades**, y las clasificaciones **4+, 9+, 13+, 16+ y 18+**. Fuente: [Age ratings values and definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions) (consultada el 15 dic 2026). Base comprobada en el código y en el IARC de Play (`play-store/formularios.md`, sección 4).

El dueño lo pidió "para toda edad": el contenido lo es, y el resultado esperado es **4+**.

## Respuestas

### Controles dentro de la app (*In-App Controls*)

| Pregunta | Respuesta | Por qué |
|---|---|---|
| Controles parentales (bloqueo o filtro de contenido, límites de uso, restricción de compras o de comunicación) | **No** | La app no tiene controles parentales propios. |
| Verificación de edad (*Age Assurance*: Declared Age Range API, estimación o documento) | **No** | No se verifica la edad; las Condiciones piden 13+ para crear cuenta, pero la app no lo comprueba. |

### Capacidades (*Capabilities*)

| Pregunta | Respuesta | Por qué |
|---|---|---|
| **Acceso web sin restricciones** (navegar libremente cualquier página, también con navegador integrado) | **No** | La app abre solo direcciones fijas: las páginas legales de `touchedblock.app` y el enlace de créditos del Perfil, en el navegador integrado de iOS (`expo-web-browser` → `SFSafariViewController`, `apps/client/src/lib/legal.native.ts`). No hay barra para escribir direcciones ni un navegador dentro del juego. Responder "Sí" subiría la app a **16+**. |
| **Contenido generado por usuarios** | **Sí** | El **nombre de usuario** lo escribe el jugador y se ve en los rankings y en el perfil público (igual que en el IARC de Play). Hay filtro de nombres ofensivos (`apps/api/src/users/username-filter.ts`), reporte y bloqueo de jugadores (toque sostenido en una fila del ranking o en la insignia de un perfil público) y moderación por el desarrollador. Con esto la clasificación **sigue en 4+**. |
| **Redes sociales** (*Social Media*: un *feed* donde el contenido de los usuarios se amplifica con vistas, "me gusta", comentarios o compartidos) | **No** | No hay *feed*, publicaciones, "me gusta" ni comentarios. Seguir a jugadores solo sirve para el ranking de amigos. "Sí" subiría a **13+**. |
| Redes sociales desactivadas para menores de 13 | **No** (no aplica) | No hay redes sociales. |
| **Mensajes y chat** | **No** | No hay chat ni mensajes entre jugadores. El "reto a un amigo" es un enlace que el jugador comparte por fuera, con la hoja de compartir del sistema. |
| **Ubicación compartida** | **No** | No hay ubicación; el país (de la región del teléfono) no es ubicación compartida en tiempo real. |
| **Publicidad** | **No** | No hay anuncios (si se agregan más adelante, cambiar esta respuesta; con anuncios sigue pudiendo ser 4+, pero los anuncios tienen que ser aptos para esa edad). |

### Temas para adultos (*Mature Themes*)

| Pregunta | Respuesta |
|---|---|
| Groserías o humor vulgar | **Ninguno** |
| Terror o miedo | **Ninguno** |
| Alcohol, tabaco o drogas (uso o referencias) | **Ninguno** |
| Citas y relaciones | **No** |

### Médico o bienestar

| Pregunta | Respuesta |
|---|---|
| Información médica o de tratamientos | **Ninguna** |
| Temas de salud o bienestar | **No** (el cálculo mental no se presenta como entrenamiento de salud) |

### Sexualidad o desnudez

| Pregunta | Respuesta |
|---|---|
| Temas maduros o sugerentes | **Ninguno** |
| Contenido sexual o desnudez | **Ninguno** |
| Contenido sexual explícito y desnudez | **Ninguno** |

### Violencia

| Pregunta | Respuesta | Por qué |
|---|---|---|
| Violencia de dibujos animados o fantasía | **Ninguna** | "Destruir" o "romper" bloques de colores no es violencia: no hay personajes ni daño a seres vivos. Play (IARC) lo calificó igual. |
| Violencia realista | **Ninguna** | |
| Violencia realista prolongada, gráfica o sádica | **Ninguna** | |
| Armas | **Ninguna** | |

### Actividades de azar (*Chance-Based Activities*)

| Pregunta | Respuesta | Por qué |
|---|---|---|
| Apuestas (con dinero) | **No** | |
| Apuestas simuladas | **Ninguna** | No hay casino, cartas ni ruletas. |
| **Concursos** (*Contests*) | **Ninguno** | Los rankings y el reto diario comparan puntajes, pero no hay premios, inscripciones ni sorteos. Aunque se marcara "Poco frecuente", seguiría en 4+. |
| Cajas de botín (*Loot Boxes*) | **No** | Los premios de la Colección se desbloquean por logros fijos y conocidos, no al azar ni con pago. |

### Otras preguntas que puede mostrar el formulario

- **"Hecho para niños"** (*Made for Kids*): **No**. Es para todo público, no un juego diseñado para menores de 11 (y "Hecho para niños" impone reglas extra: sin enlaces fuera de la app sin control parental, sin datos a terceros, etc.).
- **Clasificación por edad más alta** (*Age rating override*: elegir una edad mayor a la calculada): **no** usarla.
- Si pregunta por **compras dentro de la app**: no hay.
- **Regiones con reglas propias** (Australia, Brasil, Corea, Vietnam): con estas respuestas no hay nada que eleve la clasificación (las diferencias regionales tocan cajas de botín y apuestas, que no hay). Brasil usa sus propios íconos (AL, A6, A10, A12, A14, A16…; AL = libre); Apple los calcula solo.

## Resultado esperado

**4+** en todas las regiones (Brasil: **AL**, libre para todos). En la lista de Apple, 4+ admite contenido generado por usuarios, mensajes, publicidad y concursos poco frecuentes; lo único que subiría la edad sería responder "Sí" a acceso web sin restricciones (16+) o a redes sociales (13+), y ninguna de las dos aplica.

Nota: que la tienda diga 4+ no contradice que la **cuenta** sea para mayores de 13 (Condiciones y política, sección 12): jugar como invitado es para todo público y la clasificación describe el contenido, no la edad mínima para registrarse.
