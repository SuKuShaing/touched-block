# Publicar en Google Play: pasos y pendientes

**Última actualización**: 14 dic 2026.
**Estado** (11 dic 2026): prueba interna con la lista de testers "Yo" (las dos cuentas del dueño); el dueño instaló la 0.5.5 **desde Play** en su teléfono y el login con Google funciona (fase 2, paso 7). Guardados en Play Console (10 y 11 dic 2026) todos los formularios de "Contenido de la app", la categoría, los datos de contacto y las fichas es-419 y en-US (detalle en `play-store/formularios.md`, "Estado en Play Console"). Creada la **prueba cerrada "Prueba cerrada - Alpha"** con la 0.5.5, en todos los países, con las listas "Mis Beta Testers" (17) y "Yo". El 11 dic 2026 el dueño escribió la contraseña de la cuenta de revisión en Acceso a la app y **envió los 18 cambios a revisión** (prueba cerrada, fichas y declaraciones). **Lo que sigue (dueño)**: esperar la aprobación de Google; después, pasar el enlace de inscripción (`https://play.google.com/apps/testing/app.touchedblock`), mantener 12 o más testers inscritos durante 14 días seguidos (fase 7) y pedir el acceso a producción (fase 8).
**0.5.7** (14 dic 2026): `app.json` en `0.5.7`, `versionCode` 14 (recorrido guiado de la pantalla final, que se repite con el botón "?", y páginas legales en el idioma del juego). **APK y AAB** compilados y comprobados el 14 dic 2026 (`entregas/touched-block-0.5.7.apk` y `.aab`; AAB de 63,5 MB, clave de subida, `versionCode` 14, `targetSdk` 36, API de producción; `despliegue.md`, sección 5); notas es-419 y en-US en `play-store/notas-de-version.md`. El 14 dic 2026 el dueño subió el AAB a "Prueba cerrada - Alpha" y Claude completó la versión (nombre `14 (0.5.7)`, notas es-419 y en-US de `play-store/notas-de-version.md`, sin incluir la 13, lanzamiento completo al 100 %) y **la envió a revisión** (1 cambio; "Cambios en la etapa de revisión", verificaciones rápidas previas de hasta 14 min). Sin errores ni advertencias en la revisión de la versión. Falta la aprobación de Google.
**Antes** (0.5.6, 11 dic 2026): `app.json` en `0.5.6`, `versionCode` 13 (barra de pestañas solo con íconos tras 5 visitas a cada pestaña). El **APK** está compilado y comprobado (`entregas/touched-block-0.5.6.apk`, clave de subida, `despliegue.md`, sección 5); el **AAB** también (12 dic 2026; `entregas/touched-block-0.5.6.aab`, 63,5 MB, clave de subida, `versionCode` 13, API de producción). El 14 dic 2026 el dueño subió el AAB a "Prueba cerrada - Alpha" y Claude completó la versión (nombre `13 (0.5.6)`, notas es-419 y en-US de `play-store/notas-de-version.md`, sin incluir la 12, lanzamiento completo al 100 %) y **la envió a revisión** (1 cambio; Play Console: "Cambios en la etapa de revisión", con verificaciones rápidas previas de hasta 14 min). Sin errores ni advertencias en la revisión de la versión. **Aprobada** por Google y disponible para los testers el 14 dic 2026 a las 15:10.
**Antes** (10 dic 2026): app creada en Play Console (`Touched Block: toca y cuenta`, `app.touchedblock`, juego, gratis, claves de firma generadas por Google) y la **0.5.5** (`versionCode` 12) subida y publicada en la **prueba interna**. Las huellas de la clave de firma de apps están anotadas en `despliegue.md`, sección 5, y sus tres SHA-1 quedaron registradas en Google Cloud (10 dic 2026). Lo siguiente: instalar la 0.5.5 en un teléfono desde el enlace de la prueba interna y probar el login con Google (fase 2, paso 7). Para la cuenta de Google de quien revise la app se usará `revision@touchedblock.app` (reenvío de Cloudflare Email Routing, creado el 10 dic 2026).
**Antes** (8 dic 2026): **el AAB que hay que subir ahora es el de la 0.5.5** (`versionCode` 12, `entregas/touched-block-0.5.5.aab`; compilado y comprobado el 8 dic 2026, `despliegue.md`, sección 5): trae la app en español e inglés (idioma del dispositivo, selector "Idioma" en el Perfil e idioma por app en Android 13+). La **ficha en inglés (en-US)** está lista en `play-store/ficha.md` (nombre, descripciones, capturas en `play-store/capturas-en/`), y hay 4 capturas nuevas con fondos, paletas y efectos (07 a 10, en las dos fichas) con un orden propuesto de 8. Antes (7 dic 2026): la cuenta de Play Console está creada y espera la verificación de identidad. La **0.5.4** (`versionCode` 11) está lista en el código: token de sesión en el almacenamiento seguro, reglas de respaldo de Android y sin permisos de almacenamiento; el **AAB** y el APK se compilaron y comprobaron el 7 dic 2026 y se recompilaron ese mismo día, sin subirlos a ninguna parte, para bloquear también `USE_BIOMETRIC` y `USE_FINGERPRINT` (`entregas/touched-block-0.5.4.aab` y `.apk`; `despliegue.md`, sección 5). La ficha (`play-store/ficha.md`, con ícono, gráfico y 6 capturas más la 03b, el inicio alargado) y las respuestas de los formularios (`play-store/formularios.md`) están preparadas para revisar. Decididas la clave (la genera Google; 6 dic 2026), la edad, el tipo de cuenta, salir sin anuncios y, el 7 dic 2026, el nombre de la ficha (`Touched Block: toca y cuenta`), publicar la captura 04 con nombres inventados, el IARC "Interacción en línea": Sí. El 8 dic 2026: el correo de soporte de la ficha y del IARC es `contacto@touchedblock.app` (el mismo de la landing), declarado **comerciante** en Play Console y producción en todos los países. La clave de firma ya está respaldada fuera del PC (7 dic 2026).

**Decisiones tuyas pendientes**: las preguntas que sigan abiertas en `play-store/formularios.md`, sección 11.

## Lo que sigue para ti (7 dic 2026)

1. ~~Devolver la carpeta de la clave de firma a `~/.touched-block/` y respaldarla fuera del PC~~ (hecho: 7 dic 2026; con ella se compilaron el AAB y el APK de la 0.5.4). → fase 2, paso 1.
2. ~~Crear la cuenta personal en Play Console~~ (hecho: 7 dic 2026). Falta la verificación de identidad, del teléfono y del dispositivo. → fase 1.
3. **Ir juntando entre 15 y 20 testers** con Android y cuenta de Google. Avisarles que tendrán que desinstalar el APK actual (pierden los datos locales; lo que está en su cuenta se conserva) e instalar desde Play. → fase 7.
4. **Conectar el Motorola One Fusion** (Android 11) para instalarle la 0.5.3 (`entregas/touched-block-0.5.3.apk`) y ver la pantalla de arranque. → fase 3.
5. **Revisar la ficha y los formularios** (`play-store/ficha.md`, `play-store/formularios.md`) y decidir lo pendiente: categoría y las preguntas de la sección 11 (ya decididos: nombre, captura 04, correo de soporte y del IARC, IARC "Interacción en línea", países y declaración de comerciante). → fases 0, 5 y 6.
6. **Crear la cuenta de Google de prueba** para quien revise la app (sin verificación en 2 pasos, con algunas partidas) y escribir sus credenciales **solo en Play Console**, nunca en el repo. → fase 3 y `play-store/formularios.md`, sección 3.

**Cómo usarlo**: al terminar un paso, cambia `[ ]` por `[x]` y agrega la fecha al final, por ejemplo "(hecho: 5 dic 2026)". Cada paso dice quién lo hace: **Tú** (el dueño del proyecto) o **Claude**. Las fases van en orden, pero las de Claude (3, 4 y 5) pueden avanzar mientras se verifica la cuenta. Lo marcado sin fecha de "hecho" se comprobó en la revisión del 3 dic 2026 sobre el APK 0.5.1.

Los requisitos de Google cambian: antes de cada fase, revisar el enlace oficial. Este repo es público: aquí no van contraseñas, claves, correos personales ni direcciones.

## 0. Decisiones

- [x] **Tú** · **Clave de firma en Play: la genera Google** (decidido: 6 dic 2026; reemplaza la decisión del 3 dic de usar la clave actual). Es la opción por defecto y la recomendada por Google, que la guarda y protege. Costo aceptado: quien tiene el APK actual debe **desinstalarlo** (pierde los datos locales; lo guardado en su cuenta se conserva) e instalar desde Play, porque las firmas distintas no se actualizan entre sí. Los testers saben que el juego está en beta. La clave actual pasa a ser la clave de **subida** ([Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)); ver la fase 2.
- [x] **Tú** · **Público objetivo: 13 años o más** (decidido: 3 dic 2026), como dice la política de privacidad. Incluir menores de 13 activaría la [política de Familias](https://support.google.com/googleplay/android-developer/answer/9893335).
- [x] **Tú** · **Cuenta personal** (decidido: 3 dic 2026). Todavía no existe, así que le toca la prueba cerrada de la fase 7. Más adelante se puede convertir en cuenta de organización; ver "Pasar a cuenta de organización".
- [x] **Tú** · **Salir sin anuncios** (decidido: 3 dic 2026). Se evaluarán si el juego supera los 10 000 usuarios; ver "Si más adelante hay anuncios".
- [x] **Tú** · **Países** donde se publica (decidido: 8 dic 2026). **Prueba cerrada**: los países donde viven los testers (los agregas tú al crearla); cambiado el 11 dic 2026 a **todos los países**, porque solo pueden instalar los testers de las listas. **Producción**: **todos los países**; la versión en inglés está en curso. Distribuir en el Espacio Económico Europeo o el Reino Unido exige la declaración de comerciante, que ya está hecha (**comerciante**, fase 1), así que no hay que excluirlos.

## 1. Cuenta de Play Console

- [x] **Tú** · Crear la cuenta **personal** (hecho: 7 dic 2026; documentos enviados, esperando el correo de Google con la verificación de identidad antes de poder verificar el teléfono): USD 25, una sola vez, 18 años o más, sin tarjetas prepago ([registro](https://support.google.com/googleplay/android-developer/answer/6112435)). El pago de la Chrome Web Store es otro registro, con su propia cuota ([registro de Chrome](https://developer.chrome.com/docs/webstore/register)).
- [ ] **Tú** · Verificar la identidad con un documento oficial, y el correo y el teléfono con código ([verificación](https://support.google.com/googleplay/android-developer/answer/10841920)).
- [ ] **Tú** · Verificar el dispositivo con la app de Play Console en un celular Android 10 o superior, sin root (cuentas personales nuevas; [detalle](https://support.google.com/googleplay/android-developer/answer/14316361)).
- [x] **Tú** · Declarar si eres comerciante o no: declarado **comerciante** (hecho: 7 dic 2026), porque vas a publicar otra app de pago y quizá agregues anuncios más adelante. Se puede cambiar cuando cambie la situación ([trader status](https://support.google.com/googleplay/android-developer/answer/17594752)). Con esa declaración se puede distribuir en el EEE y el Reino Unido.
- [ ] **Tú** · Revisar qué queda público: como **comerciante** con cuenta personal, Google muestra en la ficha el nombre legal, la dirección, el teléfono y el correo de desarrollador ([información pública](https://support.google.com/googleplay/android-developer/answer/13628312)). Esos datos van solo en Play Console, nunca en este repo.
- [x] **Tú** · Crear la app en la consola como **juego**, gratis, en español. El paquete `app.touchedblock` queda fijo al subir el primer AAB. (hecho: 10 dic 2026; nombre `Touched Block: toca y cuenta`)

## 2. Clave de firma

Cómo funciona ([Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756), [firmar la app](https://developer.android.com/studio/publish/app-signing), consultados el 6 dic 2026): en una app nueva, Google **genera solo** la clave de firma y la inscribe en la firma híbrida (tres claves: una clásica para Android 16 o anterior, y una clásica y otra poscuántica para Android 17 o posterior). Nosotros firmamos el AAB con la clave de **subida**: "la clave con la que firmas tu primera versión pasa a ser tu clave de subida". Usamos la clave actual como clave de subida: ya está configurada (`plugins/withReleaseSigning.js`) y es distinta de la de Google, como pide el consejo oficial. Si se pierde, Google la puede restablecer.

- [x] **Claude** · El release se firma con la clave propia, no con la debug (firma del APK 0.5.3 comprobada el 7 dic 2026; `despliegue.md`, sección 5).
- [x] **Tú** · 1. Respaldar `~/.touched-block/` (el keystore y sus contraseñas) fuera del PC, en un gestor de contraseñas o una nube privada. Aunque se puede restablecer, sin ella no se puede subir nada mientras dure el trámite, ni firmar APK que actualicen los ya repartidos. (hecho: 7 dic 2026)
- [x] **Tú** · 2. Al crear la app en la consola, **no** tocar "Cambiar clave de firma": dejar la opción por defecto (claves generadas por Google). (hecho: 10 dic 2026)
- [x] **Claude** · 3. Generar el AAB firmado con la clave actual (fase 3) (hecho: 7 dic 2026; `entregas/touched-block-0.5.4.aab`).
- [x] **Claude** · 3b. AAB de la **0.5.5** (`versionCode` 12, español e inglés) generado y comprobado (hecho: 8 dic 2026; `entregas/touched-block-0.5.5.aab`). Reemplaza al de la 0.5.4, que no se llegó a subir.
- [x] **Tú** · 4. Subir **el AAB de la 0.5.5** a la prueba interna (Probar y publicar → Pruebas internas → Crear versión). Al subir la primera versión, Google crea la clave de firma y registra la nuestra como clave de subida. (hecho: 10 dic 2026; subida y publicada)
- [x] **Tú** · 5. En Probar y publicar → Configuración de la app → **Firma de apps de Play** (Play app signing), copiar las SHA-1 de las **tres** claves de la sección "Clave de firma de apps" y pasármelas (no son secretas). En "Certificado de la clave de subida" debe aparecer la SHA-1 `B5:7F:…:58:0A`. (hecho: 10 dic 2026; la consola movió la página a **Protegido con Play → Protección de Play Store → Administrar la firma de apps de Play**; se copiaron con "Copiar todas las huellas digitales del certificado")
- [x] **Tú** + **Claude** · 6. Registrar las tres SHA-1 en Google Cloud (fase 3, huellas) y anotarlas en `despliegue.md`. (hecho: 10 dic 2026; anotadas en `despliegue.md`, sección 5, y creados en el proyecto "touched-block" los clientes Android "Touched Block Android (Play 1)", "(Play 2)" y "(Play 3)", paquete `app.touchedblock`; Google avisa que puede tardar de 5 min a unas horas en aplicarse)
- [x] **Tú** + **Claude** · 7. Probar el login con Google instalando **desde Play** (fase 7). (hecho: 11 dic 2026; el dueño, en la lista "Yo" de la prueba interna, instaló la 0.5.5 desde Play en su teléfono y entró con Google)

## 3. Técnico

- [x] **Claude** · `targetSdk` 36, exigido desde el 31 ago 2026 ([API objetivo](https://support.google.com/googleplay/android-developer/answer/11926878)).
- [x] **Claude** · Librerías nativas alineadas a 16 KB; comprobación estática, sin ejecutar en un dispositivo de 16 KB ([tamaño de página](https://developer.android.com/guide/practices/page-sizes)).
- [x] **Claude** · Sin permisos de micrófono, superposición ni ID de publicidad.
- [x] **Claude** · Sin enlaces de descarga del APK ni actualizador propio en la app o la landing.
- [x] **Claude** · Generar el **AAB** de release (`app:bundleRelease`, con la misma limpieza y variables que el APK) y comprobar firma, `versionCode`, API y tamaño. Documentarlo en `despliegue.md` (hecho: 7 dic 2026; `entregas/touched-block-0.5.4.aab`, 63,7 MB, SHA-1 de la clave de subida, `versionCode` 11, `targetSdk` 36, API de producción).
- [x] **Tú** · Login con Google en un celular real: funcionó con la 0.5.1 en un Motorola One Fusion con Android 11 (informado: 3 dic 2026).
- [ ] **Tú** · Probar la 0.5.3 en el celular, repitiendo el login con Google.
- [ ] **Tú** · Pantalla de inicio (splash) propia: ya está configurada desde la 0.5.2 y se vio bien en el emulador (Android 16; también con la 0.5.3). Falta comprobarla en el Motorola One Fusion (Android 11), donde con la 0.5.1 salía la de Expo, y en un celular con Android 12 o posterior.
- [ ] **Tú** + **Claude** · Huellas para el login con Google: registrar en Google Cloud (proyecto Touched Block → Clientes) un cliente **Android** con el paquete `app.touchedblock` por cada una de las **tres** SHA-1 de firma que muestre Play Console (fase 2, paso 5). Google lo exige con la firma híbrida: "debes copiar las huellas de tres claves y registrar cada una" ([Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)). Los clientes "Android release APK" y "Android debug" **se mantienen**: cada cliente va por huella, así que siguen sirviendo para el APK repartido a mano y para desarrollo.
- [x] **Claude** · Respaldo de Android: el token de sesión pasó a `expo-secure-store` y las reglas de `plugins/withBackupRules.js` respaldan solo la base de expo-sqlite (hecho en el código: 7 dic 2026, 0.5.4; comprobado en el APK y el AAB compilados el 7 dic 2026: `allowBackup`, `fullBackupContent` y `dataExtractionRules` con las reglas `tb_*`). Detalle en `historia-y-decisiones.md`.
- [x] **Claude** · Comprobar que se aceptan los términos **antes** de crear el nombre de usuario, y agregarlo si falta ([contenido de usuarios](https://support.google.com/googleplay/android-developer/answer/9876937)) (hecho: 7 dic 2026; ya estaba: `LoginOptions` muestra `LegalConsent` junto a los botones de inicio de sesión, antes de crear la cuenta y elegir el nombre).
- [ ] **Tú** + **Claude** · Acceso para quien revise la app: el login en Android es solo con Google. Preparar una cuenta de prueba y las instrucciones; las credenciales van solo en Play Console ([requisitos](https://support.google.com/googleplay/android-developer/answer/10788890)). Abierto (7 dic 2026): la cuenta la crea el dueño; las instrucciones en inglés ya están en `play-store/formularios.md`, sección 3. Plan (10 dic 2026): la cuenta de Google de prueba va asociada a `revision@touchedblock.app`, un reenvío de Cloudflare Email Routing creado el 10 dic 2026. Cargada en Play Console el 11 dic 2026 (fase 6, Acceso a la app); falta que el dueño escriba la contraseña.
- [x] **Claude** · Opcional: quitar los permisos de almacenamiento (`READ/WRITE_EXTERNAL_STORAGE`), que no parecen necesarios, y probar compartir en Android 12 o anterior (hecho en el código: 7 dic 2026, `blockedPermissions` en `app.json`; comprobado el 7 dic 2026 con `aapt2` sobre el APK y el manifiesto del AAB: no aparecen; compartir funciona en el emulador con Android 16; falta probarlo en Android 12 o anterior). `USE_BIOMETRIC` y `USE_FINGERPRINT`, que agregaba `androidx.biometric` (dependencia de expo-secure-store), también van en `blockedPermissions`: el código de expo-secure-store solo usa la biometría con `requireAuthentication`, que la app no usa (hecho: 7 dic 2026; el APK y el AAB recompilados piden solo `INTERNET` y `VIBRATE`).

## 4. Textos legales y moderación

- [x] **Claude** · Política de privacidad, términos y soporte publicados en la landing y enlazados desde la app.
- [x] **Claude** · Borrado de cuenta en la app y en una página web pública, `https://touchedblock.app/eliminar-cuenta/` ([requisito](https://support.google.com/googleplay/android-developer/answer/13327111)).
- [x] **Claude** · Filtro de nombres, reportar y bloquear jugadores.
- [x] **Claude** · Agregar a la política de privacidad los logros que ahora son públicos en el perfil: mejor racha, partidas, días de reto y mejor reto (hecho: 7 dic 2026).
- [x] **Claude** · Cambiar "semana/mes/año" por los últimos 7/30/365 días en la privacidad, los términos y la landing (hecho: 7 dic 2026).
- [ ] **Tú** · Leer y aprobar los textos finales.

## 5. Ficha de la tienda

Medidas oficiales: [recursos gráficos](https://support.google.com/googleplay/android-developer/answer/9866151) y [ficha](https://support.google.com/googleplay/android-developer/answer/9859152).

- [x] **Claude** · Nombre: hasta 30 caracteres. (hecho: 7 dic 2026; en `play-store/ficha.md`)
- [x] **Claude** · Descripción corta: hasta 80 caracteres, sin emojis ni "el mejor", "n.º 1" o "nuevo". (hecho: 7 dic 2026; en `play-store/ficha.md`)
- [x] **Claude** · Descripción completa: hasta 4000 caracteres. (hecho: 7 dic 2026; en `play-store/ficha.md`)
- [x] **Claude** · Ícono: 512×512, PNG de 32 bits con alfa, hasta 1024 KB, cuadrado completo, sin esquinas redondeadas ni sombra. Sacarlo de `apps/client/assets/icono/icon-movil.png`, el diseño del ícono de la app. (hecho: 7 dic 2026; en `play-store/ficha.md`)
- [x] **Claude** · Gráfico de funciones (obligatorio): 1024×500, JPEG o PNG de 24 bits sin alfa. (hecho: 7 dic 2026; en `play-store/ficha.md`)
- [x] **Claude** · Capturas de teléfono: de 2 a 8, PNG o JPEG, hasta 8 MB, lados de 320 a 3840 px. Meta: al menos 3 verticales de 1080×1920 con el juego en marcha, para poder salir en recomendaciones. (hecho: 7 dic 2026; en `play-store/ficha.md`; el mismo día se agregó la 03b, el inicio entero en 1080×2160; el 8 dic 2026, las 07 a 10 con fondos, paletas y efectos, y un orden propuesto de 8). Play solo acepta capturas de teléfono 16:9 o 9:16, así que la 03b (2:1) no sirve; las dos fichas usan 01, 07, 02, 08, 03, 09, 04, 05 (11 dic 2026)
- [x] **Claude** · Ficha en **inglés (en-US)**: nombre `Touched Block: tap and count` (28), descripción corta (71) y completa (2758), las 10 capturas en inglés en `play-store/capturas-en/` y los pasos para agregarla como traducción (hecho: 8 dic 2026; en `play-store/ficha.md`). Falta, si se quiere, un gráfico de funciones en inglés (el actual tiene texto en español).
- [x] **Tú** · Revisar la ficha en inglés y el orden de las capturas; en Play Console, agregar la traducción en-US (Administrar traducciones) y subir `capturas-en/`. (hecho: 11 dic 2026; fichas es-419 y en-US guardadas; la en-US usa el gráfico de funciones en español; a la pregunta sobre recursos hechos con IA se respondió "No etiquetar recursos")
- [x] **Tú** · Correo de soporte público: `contacto@touchedblock.app` (hecho: 8 dic 2026; el mismo de la landing, ya reenviado con Cloudflare y desde el que se puede responder).
- [x] **Tú** · Nombre de la ficha: `Touched Block: toca y cuenta` (hecho: 7 dic 2026) y publicar la captura 04 con nombres inventados (hecho: 7 dic 2026).
- [x] **Tú** · Elegir la categoría. (hecho: 11 dic 2026; Juego › Arcade)
- [x] **Tú** · Aprobar textos e imágenes. (hecho: 11 dic 2026)
- [x] **Tú** · Datos de contacto de la tienda: correo `contacto@touchedblock.app` y sitio web `https://touchedblock.app` (hecho: 11 dic 2026; publicados).

## 6. Formularios de Play Console

Claude prepara las respuestas; tú las revisas y las envías. Las respuestas preparadas (7 dic 2026) están en `play-store/formularios.md`, con sus preguntas abiertas en la sección 11. Resumen oficial: [contenido de la app](https://support.google.com/googleplay/android-developer/answer/9859455).

- [x] **Claude** · Comprobado que no hay SDK de anuncios, analítica, reporte de fallos ni compras.
- [x] **Claude** + **Tú** · URL de la política de privacidad. (hecho: 11 dic 2026)
- [x] **Claude** + **Tú** · [Seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469): correo, identificador, nombre de usuario, país, partidas, seguidos, bloqueos y reportes; incluir a los invitados. (hecho: 11 dic 2026; guardada, sin datos compartidos)
- [x] **Claude** + **Tú** · URL de borrado de cuenta. (hecho: 11 dic 2026; va dentro de Seguridad de los datos)
- [x] **Claude** + **Tú** · [Clasificación de contenido (IARC)](https://support.google.com/googleplay/android-developer/answer/9898843): declarar los nombres y perfiles públicos. (hecho: 11 dic 2026; correo `contacto@`; interacción en línea, bloquear y reportar usuarios: Sí; moderación de chat: No, porque no hay chat; interacción limitada a amigos invitados: No)
- [x] **Claude** + **Tú** · [Público objetivo](https://support.google.com/googleplay/android-developer/answer/9867159): 13 años o más. (hecho: 11 dic 2026; 13–15, 16–17 y 18+)
- [x] **Claude** + **Tú** · Anuncios: no (según la fase 0). (hecho: 11 dic 2026)
- [x] **Tú** · Acceso a la app: cargar la cuenta de prueba y las instrucciones. "Sí, hay partes restringidas", cuenta `revision@touchedblock.app` e instrucciones en inglés y español (inglés primero); la contraseña está solo en Play Console. (hecho: 11 dic 2026)
- [x] **Claude** + **Tú** · Las demás declaraciones que muestre la consola. (hecho: 11 dic 2026; ID de publicidad: No; apps gubernamentales, financieras y de salud: No; estado de comerciante a nivel de app: Sí, con los términos `https://touchedblock.app/terminos/`)

## 7. Prueba cerrada

Nos toca, porque la cuenta será personal y nueva (obligatoria para las creadas después del 13 nov 2023): **12 testers inscritos durante 14 días seguidos** ([requisito](https://support.google.com/googleplay/android-developer/answer/14151465)). Quien se sale y vuelve empieza de cero.

- [x] **Tú** · Reunir de 15 a 20 personas con Android y cuenta de Google, como margen. (hecho: 11 dic 2026; lista "Mis Beta Testers", 17 amigos del dueño)
- [x] **Tú** + **Claude** · Subir el AAB a la prueba interna, instalarlo **desde Play** y probar el login con Google. (hecho: 11 dic 2026)
- [x] **Tú** · Crear la prueba cerrada "Prueba cerrada - Alpha" con la 0.5.5: los 177 países y el resto del mundo (solo pueden instalar los testers de las listas), listas "Mis Beta Testers" y "Yo", contacto para comentarios `contacto@touchedblock.app`. (hecho: 11 dic 2026)
- [x] **Tú** · Enviar a revisión los 18 cambios (prueba cerrada con la 0.5.5, fichas es-419 y en-US, todas las declaraciones). (hecho: 11 dic 2026)
- [ ] **Tú** · Esperar la aprobación de Google.
- [x] **Claude** · 0.5.6 (`versionCode` 13): APK compilado y comprobado (11 dic 2026; `entregas/touched-block-0.5.6.apk`) y AAB compilado y comprobado (hecho: 12 dic 2026; `entregas/touched-block-0.5.6.aab`, 63,5 MB, SHA-1 de la clave de subida, `versionCode` 13, `targetSdk` 36, API de producción; `despliegue.md`, sección 5). Notas de la versión (es-419 y en-US) en `play-store/notas-de-version.md`.
- [x] **Tú** + **Claude** · Subir el AAB de la 0.5.6 a "Prueba cerrada - Alpha" (Probar y publicar → Prueba cerrada → Crear versión), pegar las notas de `play-store/notas-de-version.md` y enviarla a revisión. (hecho: 14 dic 2026; el dueño subió el AAB, Claude guardó la versión `13 (0.5.6)` al 100 % y la envió a revisión desde Descripción general de la publicación)
- [x] **Tú** · Esperar la aprobación de Google de la 0.5.6 (enviada el 14 dic 2026). (hecho: aprobada y disponible para los testers el 14 dic 2026, 15:10)
- [x] **Claude** · 0.5.7 (`versionCode` 14): APK y AAB compilados y comprobados (hecho: 14 dic 2026; `entregas/touched-block-0.5.7.apk` y `.aab`, 63,5 MB el AAB, SHA-1 de la clave de subida, `versionCode` 14, `targetSdk` 36, API de producción; `despliegue.md`, sección 5). Notas de la versión (es-419 y en-US) en `play-store/notas-de-version.md`.
- [x] **Tú** + **Claude** · Subir el AAB de la 0.5.7 a "Prueba cerrada - Alpha" (el dueño sube `entregas/touched-block-0.5.7.aab` en Probar y publicar → Prueba cerrada → Crear versión); Claude termina la versión (nombre `14 (0.5.7)`, notas de `play-store/notas-de-version.md`, lanzamiento completo) y la envía a revisión. (hecho: 14 dic 2026; el dueño subió el AAB, Claude guardó la versión `14 (0.5.7)` al 100 %, con la 13 en "No incluidos", y la envió a revisión; sin errores ni advertencias)
- [ ] **Tú** · Esperar la aprobación de Google de la 0.5.7 (enviada el 14 dic 2026).
- [ ] **Tú** · Avisar a los testers: desinstalan el APK actual (pierden los datos locales; lo guardado en su cuenta se conserva al volver a entrar) e instalan desde Play. La versión de Play y el APK actual tienen firmas distintas y no se pueden instalar uno encima del otro.
- [ ] **Tú** + **Claude** · Comprobar en un celular que, después de desinstalar, la versión de Play se instala, el login funciona y la cuenta recupera sus datos del servidor.
- [ ] **Tú** · Para quien no pueda entrar a la prueba de Play: el APK universal firmado por Google se descarga en Probar y publicar → Últimas versiones y paquetes → el paquete → pestaña **Descargas** ([Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)). Mejor instalar desde la prueba cerrada: solo esa instalación cuenta para los 12 testers.
- [ ] **Tú** · Publicar la prueba cerrada y pasar el enlace. Fecha de inicio: ____ (enviada a revisión el 11 dic 2026; cuando Google la apruebe, pasar `https://play.google.com/apps/testing/app.touchedblock`)
- [ ] **Tú** · Mantener 12 o más inscritos por 14 días y pedirles que jueguen; Google mira la participación.
- [ ] **Tú** + **Claude** · Anotar los comentarios y qué se corrigió en [`../CAMBIOS-PRUEBA-CERRADA.md`](../CAMBIOS-PRUEBA-CERRADA.md) (cambios por versión y tabla de comentarios): se preguntan al pedir producción.

## 8. Solicitud de producción

- [ ] **Claude** · Redactar las respuestas: cómo fue la prueba, a quién va el juego y por qué está listo. Las preguntas exactas (comprobadas el 12 dic 2026) y los borradores están en [`../CAMBIOS-PRUEBA-CERRADA.md`](../CAMBIOS-PRUEBA-CERRADA.md); ese archivo se borra cuando Google apruebe el acceso a producción.
- [ ] **Tú** · Panel → Solicitar producción. La revisión suele tardar 7 días o menos.
- [ ] **Claude** · Preparar la versión final: subir `version` y `versionCode`, generar el AAB y escribir las notas.
- [ ] **Tú** · Enviar a producción en todos los países.

## 9. Después de publicar

- [ ] **Claude** · Cambiar los "Próximamente en Google Play" de la landing por el enlace real.
- [ ] **Claude** · Instalar desde Play y repasar login, rankings, compartir y borrado de cuenta.
- [ ] **Tú** · Avisar a quienes aún tienen el APK repartido a mano: desinstalarlo (pierden los datos locales; lo de su cuenta se conserva) e instalar desde la ficha de Play, que desde ahí se actualiza sola.
- [ ] **Tú** + **Claude** · Decidir si se siguen repartiendo APK a mano. Si sí, usar el APK universal firmado por Google (pestaña Descargas) para que se actualicen desde Play; un APK firmado con la clave de subida no se actualiza con la versión de Play.
- [ ] **Claude** · Opcional: App Links, para que los enlaces de reto abran la app. `assetlinks.json` va en `web.touchedblock.app`, el dominio de esos enlaces, con las huellas de firma de Play.
- [ ] **Claude** · Actualizar `CLAUDE.md`, `despliegue.md` y `pendientes.md`.

## Más adelante (consultado el 3 dic 2026)

### Pasar a cuenta de organización

- La cuenta personal **se convierte** desde la consola, sin crear otra ni transferir la app: Detalles de la cuenta → Acerca de ti → Cambiar tipo de cuenta. Pide la cuenta personal ya verificada, un sitio web de la organización verificado, número D-U-N-S (gratis) y datos de la organización. Después hay que esperar 72 horas antes de enviar apps nuevas ([conversión](https://support.google.com/googleplay/android-developer/answer/16260648)).
- **No tiene vuelta**: de organización a personal hay que crear otra cuenta y transferir la app.
- Una cuenta de organización muestra siempre nombre legal, dirección, teléfono, correo y D-U-N-S ([información pública](https://support.google.com/googleplay/android-developer/answer/13628312)).
- La otra vía es **transferir** la app a una cuenta nueva (otros USD 25; la cuota de la original se puede devolver si se cierra). Pasan usuarios, estadísticas, valoraciones, reseñas y ficha; no pasan los grupos de prueba ni algunos informes ([transferencia](https://support.google.com/googleplay/android-developer/answer/6230247)).

### Si más adelante hay anuncios

- **Dirección pública**: Google muestra la dirección completa de una cuenta personal "si monetizas en Google Play", sin definir si los anuncios solos cuentan ([información pública](https://support.google.com/googleplay/android-developer/answer/13628312)). Contar con que puede pasar.
- **Comerciante**: ya declarado (7 dic 2026; fase 1), así que los anuncios no cambian la declaración. Como comerciante con cuenta personal, Google ya muestra el nombre legal, la dirección, el teléfono y el correo, y se puede distribuir en el EEE y el Reino Unido ([trader status](https://support.google.com/googleplay/android-developer/answer/17594752)).
- **Consola**: declarar que hay anuncios (la ficha mostrará "Contiene anuncios", [declaración](https://support.google.com/googleplay/android-developer/answer/9859455)), el ID de publicidad, porque el SDK de anuncios de Google puede agregar el permiso `AD_ID` ([detalle](https://support.google.com/googleplay/android-developer/answer/6048248)), y en Seguridad de los datos lo que recoja ese SDK ([detalle](https://support.google.com/googleplay/android-developer/answer/10787469)). También habría que cambiar la política de privacidad.
- **Consentimiento**: para anuncios en el EEE, el Reino Unido y Suiza, AdMob exige una plataforma de consentimiento certificada ([requisito](https://support.google.com/admob/answer/13554020)).
- **13 a 17 años**: AdMob permite marcar las solicitudes como de adolescentes, sin anuncios personalizados ([etiqueta de edad](https://support.google.com/admob/answer/6219315)).
- **AdMob**: no encontramos un mínimo oficial de usuarios; los 10 000 son un criterio nuestro. Se cobra al pasar USD 100 (CLP 60 000 si la cuenta está en pesos) ([umbrales](https://support.google.com/admob/answer/2772208)). La app debe estar publicada en una tienda compatible y pasar una revisión, normalmente de 2 a 3 días ([revisión](https://support.google.com/admob/answer/10564477)), y tener `app-ads.txt` en el sitio del desarrollador ([exigido desde enero de 2025](https://support.google.com/admob/answer/15277574)).

## Sin confirmar

- Si la [verificación de desarrolladores](https://developer.android.com/developer-verification/guides) exige registrar aparte la clave de un APK repartido fuera de Play cuando es distinta de la de Play. La revisión del 3 dic 2026 lo indicaba; el 6 dic no se encontró en las páginas oficiales. Repartir el APK universal firmado por Google lo evita.
- Si el paquete `app.touchedblock` está disponible en Play.
- Si convertir la cuenta en organización antes de publicar quita la prueba de 12 testers: la página solo habla de cuentas personales y no trata la conversión.
- Si los anuncios solos, sin compras, cuentan como "monetizar" para mostrar la dirección.
- Cuánto tarda la verificación de identidad: no hay plazo oficial.
- Cuándo llega a Chile la [verificación de desarrolladores](https://developer.android.com/developer-verification/guides) para apps instaladas fuera de Play. El despliegue mundial empieza en enero de 2027; la cuenta de Play Console sirve para cumplirla.
