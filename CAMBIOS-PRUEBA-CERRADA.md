# Cambios durante la prueba cerrada

Registro de qué cambió entre versiones de la app durante la prueba cerrada de Google Play ("Prueba cerrada - Alpha") y de lo que dijeron los testers. Sirve para responder el cuestionario de **"Solicitar acceso a producción"** que Google pide a las cuentas personales nuevas (12 testers inscritos durante 14 días seguidos). Pasos de la publicación en [`docs/publicar-play-store.md`](docs/publicar-play-store.md) (fases 7 y 8).

**Borrar este archivo cuando Google apruebe el acceso a producción** (y quitar sus menciones en `docs/publicar-play-store.md`, `docs/pendientes.md` y `CLAUDE.md`).

Repo público: nada de correos, nombres completos ni contraseñas. Los testers van con iniciales o alias.

## El cuestionario de Google

Fuente: Ayuda de Play Console, "App testing requirements for new personal developer accounts", sección "Apply for production access" ([inglés](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en); [español](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es-419), "Requisitos de pruebas de apps para las cuentas de desarrollador personales nuevas", traducida en parte con IA según la propia página). Revisado el **12 dic 2026**.

Se abre en Play Console → **Panel** → **Solicitar acceso a producción** (*Apply for production*). Tiene tres secciones; cada una se guarda con "Siguiente" y la última con "Aplicar": si se descarta o se sale antes, se pierde lo escrito. Google revisa en 7 días o menos (a veces más) y avisa por correo al dueño de la cuenta. Puede pedir seguir probando si hay menos de 12 inscritos o poca participación.

La Ayuda **no da límites de caracteres** para las respuestas. Anotar aquí los que muestre Play Console al abrir el formulario. (Sitios de terceros recomiendan escribir al menos unos 250 caracteres por respuesta; no es oficial.)

Las preguntas son las que lista la Ayuda; en Play Console pueden aparecer con otras palabras. Si al abrir el formulario el texto es distinto, corregirlo aquí.

### Parte 1: Acerca de la prueba cerrada (*About your closed test*)

**1.1** Facilidad para reclutar testers (se elige una opción).
- EN: "Select an option indicating how easy it was to recruit testers for your app."
- ES: "Selecciona una opción que indique qué tan fácil fue reclutar verificadores para tu app."

Borrador:

**1.2** Participación de los testers.
- EN: "Provide details about tester engagement during your closed test, including: Whether testers used all available app features; Whether tester usage matched expected production user behavior, including details on any observed differences"
- ES: "Proporciona detalles sobre la participación de los verificadores durante la prueba cerrada, incluidos los siguientes: Si los verificadores usaron todas las funciones disponibles de la app; Si el uso de los verificadores coincidió con el comportamiento esperado de los usuarios de producción, incluidos los detalles sobre las diferencias observadas"

Borrador:

**1.3** Resumen de los comentarios y cómo se juntaron.
- EN: "Summarize the feedback received from testers and describe how feedback was collected."
- ES: "Resume los comentarios que recibiste de los verificadores y describe cómo se recopilaron."

Borrador (canales posibles: "Comentarios sobre pruebas" de Play Console, el correo de contacto de la prueba, mensajes directos; ver la tabla de abajo):

### Parte 2: Acerca de tu app o juego (*About your app/game*)

Según la Ayuda, estas respuestas no se publican ni afectan la visibilidad de la app.

**2.1** Público objetivo.
- EN: "Specify the target audience for your app or game. Be as specific as possible."
- ES: "Define el público objetivo de tu app o juego. Especifícalo lo máximo posible."

Borrador:

**2.2** Propuesta de valor (para juegos: qué lo hace único).
- EN: "Describe your app or game value proposition: For apps: Describe how your app provides value to users. For games: Describe what makes your game unique."
- ES: "Describe la propuesta de valor de tu app o juego: Apps: Describe cómo tu app ofrece valor para los usuarios. Juegos: Describe qué aspectos hacen que tu juego sea único."

Borrador:

**2.3** Instalaciones estimadas el primer año (se elige un rango).
- EN: "Select an estimated install range for your app or game during its first year."
- ES: "Selecciona un rango de instalaciones estimado para tu app o juego durante el primer año."

Borrador:

### Parte 3: Acerca del nivel de preparación para producción (*About your production readiness*)

**3.1** Cambios hechos por lo aprendido en la prueba.
- EN: "Describe any changes made to your app or game based on what you learned from your closed test."
- ES: "Describe los cambios que hiciste en la app o juego según la información que obtuviste en la prueba cerrada."

Borrador (sale del registro por versión y de la tabla de comentarios):

**3.2** Cómo se decidió que está lista.
- EN: "Describe how you determined that your app or game was ready for production."
- ES: "Describe cómo determinaste que tu app o juego estaba listo para producción."

Borrador:

## Registro por versión

Notas de versión publicadas en Play (es-419 y en-US): [`docs/play-store/notas-de-version.md`](docs/play-store/notas-de-version.md). Aquí va el porqué y qué lo motivó, no el texto de las notas.

### 0.5.5 (`versionCode` 12): con la que empezó la prueba cerrada

Subida a la prueba interna el 10 dic 2026 y a "Prueba cerrada - Alpha" el 11 dic 2026. Es el juego completo:
- Juego de reflejos y cálculo mental: tocar cada bloque tantas veces como su número o resultado antes de que se vaya, con tiempo, vidas, combos, trampas y dificultad creciente (reglas v6).
- Reto del día, misiones diarias y racha.
- Cuenta con Google o juego como invitado; rankings de 7, 30 y 365 días e histórico (mundo, país, amigos y reto del día), con cada partida validada en el servidor.
- Premios cosméticos (insignias, niveles, paletas, sonidos, efectos y fondos) y logros; retar, seguir e invitar amigos; compartir.
- Español e inglés según el idioma del dispositivo, con selector en el Perfil.
- Tutorial interactivo; sin anuncios ni compras.

Detalle en [`docs/play-store/ficha.md`](docs/play-store/ficha.md) y [`docs/historia-y-decisiones.md`](docs/historia-y-decisiones.md).

### 0.5.6 (`versionCode` 13): barra solo con íconos

Cambio hecho el 11 dic 2026; AAB compilado el 12 dic 2026; subido a "Prueba cerrada - Alpha" y enviado a revisión el 14 dic 2026 (lanzamiento completo); aprobado por Google y disponible para los testers el 14 dic 2026 a las 15:10.
- **Qué**: cuando el jugador ya entró 5 veces a cada una de las 4 pestañas (Jugar, Rankings, Colección, Perfil), la barra de abajo deja solo los íconos, más grandes (34 px en vez de 26) y más fáciles de tocar. Se ve desde la próxima vez que abre el juego.
- **Por qué**: quien ya usó cada pestaña varias veces reconoce los íconos; los textos solo ocupan lugar.
- **Cómo se llegó a 5**: primero se probó con 3 visitas; en sus propias pruebas el dueño vio que 3 eran muy pocas y lo subió a 5.
- **Origen**: prueba del propio desarrollador (todavía no de testers externos).

### 0.5.7 (`versionCode` 14): recorrido de la pantalla final y páginas legales en el idioma del juego

Cambios hechos el 14 dic 2026; APK y AAB compilados el 14 dic 2026; subida a "Prueba cerrada - Alpha" y enviada a revisión el 14 dic 2026 (lanzamiento completo); falta la aprobación de Google.
- **Qué**: la primera vez que se ve la pantalla final, un recorrido guiado ilumina cada parte (barra de etapas, tu partida, tu mejor partida, etapas, Jugar de nuevo, ranking, Compartir, récord y tus partidas) y termina en el botón "?", que lo repite cuando se quiera. Reemplaza la tarjeta "¿Qué es esta barra?". Además, la política de privacidad y los términos se abren en el idioma del juego (español o inglés), no siempre en español.
- **Por qué**: la primera pantalla final mostraba demasiadas cosas a la vez y no se entendía qué era cada una; recorrerla por partes la explica sin abrumar. Las páginas legales en español no servían a quien juega en inglés.
- **Origen**: comentario del propio dueño al jugar (la pantalla final era muy densa); las páginas legales en inglés salieron de la versión en inglés de la landing.

<!-- Agregar aquí cada versión nueva: número, versionCode, fecha, qué, por qué y de dónde salió (tester, dueño, datos). -->

## Comentarios de testers

Una fila por comentario. **Quién**: iniciales o alias, nunca correos ni nombres completos.

| Fecha | Quién | Qué dijo | Qué cambiamos | Versión |
|---|---|---|---|---|
| | | | | |
