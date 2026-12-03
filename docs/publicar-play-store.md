# Publicar en Google Play: pasos y pendientes

**Última actualización**: 3 dic 2026.
**Estado**: el código no tiene bloqueos conocidos; faltan las decisiones, la cuenta de Play Console, el AAB, la ficha y la prueba cerrada.

**Cómo usarlo**: al terminar un paso, cambia `[ ]` por `[x]` y agrega la fecha al final, por ejemplo "(hecho: 5 dic 2026)". Cada paso dice quién lo hace: **Tú** (el dueño del proyecto) o **Claude**. Las fases van en orden, pero las de Claude (3, 4 y 5) pueden avanzar mientras se verifica la cuenta. Lo marcado sin fecha de "hecho" se comprobó en la revisión del 3 dic 2026 sobre el APK 0.5.1.

Los requisitos de Google cambian: antes de cada fase, revisar el enlace oficial. Este repo es público: aquí no van contraseñas, claves, correos personales ni direcciones.

## 0. Decisiones

- [ ] **Tú** · **Por decidir: clave de firma en Play.** Recomendación: usar la misma del APK actual. Así quienes ya tienen el APK deberían poder actualizar sin desinstalar ni perder datos locales, y la SHA-1 registrada para el login debería seguir sirviendo. Si la genera Google, esos jugadores tienen que desinstalar. Se elige **antes** de la prueba abierta o de producción ([Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)).
- [ ] **Tú** · **Por decidir: público objetivo.** Recomendación: 13 años o más, como dice la política de privacidad. Incluir menores de 13 activa la [política de Familias](https://support.google.com/googleplay/android-developer/answer/9893335).
- [ ] **Tú** · **Por decidir: cuenta personal o de organización.** La de organización exige número D-U-N-S ([tipos de cuenta](https://support.google.com/googleplay/android-developer/answer/13634885)).
- [ ] **Tú** · **Por decidir: países** donde se publica. Distribuir en el Espacio Económico Europeo o el Reino Unido influye en la declaración de comerciante.

## 1. Cuenta de Play Console

- [ ] **Tú** · Crear la cuenta: USD 25, una sola vez, 18 años o más, sin tarjetas prepago ([registro](https://support.google.com/googleplay/android-developer/answer/6112435)). Si ya existe una, anotar aquí el tipo y si se creó antes o después del 13 nov 2023 (cambia la fase 7).
- [ ] **Tú** · Verificar la identidad con un documento oficial, y el correo y el teléfono con código ([verificación](https://support.google.com/googleplay/android-developer/answer/10841920)).
- [ ] **Tú** · Verificar el dispositivo con la app de Play Console en un celular Android 10 o superior, sin root (cuentas personales nuevas; [detalle](https://support.google.com/googleplay/android-developer/answer/14316361)).
- [ ] **Tú** · Declarar si eres comerciante o no ([trader status](https://support.google.com/googleplay/android-developer/answer/17594752)).
- [ ] **Tú** · Revisar qué queda público: en una cuenta personal, el nombre legal, el país y el correo de desarrollador; la dirección completa también si se monetiza o se declara comerciante ([información pública](https://support.google.com/googleplay/android-developer/answer/13628312)).
- [ ] **Tú** · Crear la app en la consola como **juego**, gratis, en español. El paquete `app.touchedblock` queda fijo al subir el primer AAB.

## 2. Clave de firma

- [x] **Claude** · El release se firma con la clave propia, no con la debug (firma del APK 0.5.2 comprobada; `despliegue.md`, sección 5).
- [ ] **Tú** · Respaldar `~/.touched-block/` (el keystore y sus contraseñas) fuera del PC, en un gestor de contraseñas o una nube privada.
- [ ] **Tú** + **Claude** · Configurar en Play App Signing la clave decidida en la fase 0. Si es la actual: "Cambiar clave" y subir una copia.
- [ ] **Claude** · Si se usa la clave actual, crear una clave de **subida** aparte (recomendación de Google) y respaldarla también.

## 3. Técnico

- [x] **Claude** · `targetSdk` 36, exigido desde el 31 ago 2026 ([API objetivo](https://support.google.com/googleplay/android-developer/answer/11926878)).
- [x] **Claude** · Librerías nativas alineadas a 16 KB; comprobación estática, sin ejecutar en un dispositivo de 16 KB ([tamaño de página](https://developer.android.com/guide/practices/page-sizes)).
- [x] **Claude** · Sin permisos de micrófono, superposición ni ID de publicidad.
- [x] **Claude** · Sin enlaces de descarga del APK ni actualizador propio en la app o la landing.
- [ ] **Claude** · Generar el **AAB** de release (`app:bundleRelease`, con la misma limpieza y variables que el APK) y comprobar firma, `versionCode`, API y tamaño. Documentarlo en `despliegue.md`.
- [ ] **Tú** · Probar la 0.5.2 en el celular, incluido el login con Google.
- [ ] **Tú** · Pantalla de inicio (splash) propia: ya está configurada en la 0.5.2 y se vio bien en el emulador (Android 16). Falta comprobarla en un celular con Android 11 o anterior y en uno con Android 12 o posterior.
- [ ] **Tú** + **Claude** · Huellas para el login con Google: registrar en Google Cloud un cliente Android por cada SHA-1 de **firma** que muestre Play Console. Con claves generadas por Google son tres; con la actual, confirmar si aparece alguna más ([Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)).
- [ ] **Claude** · Respaldo de Android: `allowBackup` está activo y el token de sesión se guarda en la base local. Excluirlo o desactivar el respaldo.
- [ ] **Claude** · Comprobar que se aceptan los términos **antes** de crear el nombre de usuario, y agregarlo si falta ([contenido de usuarios](https://support.google.com/googleplay/android-developer/answer/9876937)).
- [ ] **Tú** + **Claude** · Acceso para quien revise la app: el login en Android es solo con Google. Preparar una cuenta de prueba y las instrucciones; las credenciales van solo en Play Console ([requisitos](https://support.google.com/googleplay/android-developer/answer/10788890)).
- [ ] **Claude** · Opcional: quitar los permisos de almacenamiento (`READ/WRITE_EXTERNAL_STORAGE`), que no parecen necesarios, y probar compartir en Android 12 o anterior.

## 4. Textos legales y moderación

- [x] **Claude** · Política de privacidad, términos y soporte publicados en la landing y enlazados desde la app.
- [x] **Claude** · Borrado de cuenta en la app y en una página web pública, `https://touchedblock.app/eliminar-cuenta/` ([requisito](https://support.google.com/googleplay/android-developer/answer/13327111)).
- [x] **Claude** · Filtro de nombres, reportar y bloquear jugadores.
- [ ] **Claude** · Agregar a la política de privacidad los logros que ahora son públicos en el perfil: mejor racha, partidas, días de reto y mejor reto.
- [ ] **Claude** · Cambiar "semana/mes/año" por los últimos 7/30/365 días en la privacidad, los términos y la landing.
- [ ] **Tú** · Leer y aprobar los textos finales.

## 5. Ficha de la tienda

Medidas oficiales: [recursos gráficos](https://support.google.com/googleplay/android-developer/answer/9866151) y [ficha](https://support.google.com/googleplay/android-developer/answer/9859152).

- [ ] **Claude** · Nombre: hasta 30 caracteres.
- [ ] **Claude** · Descripción corta: hasta 80 caracteres, sin emojis ni "el mejor", "n.º 1" o "nuevo".
- [ ] **Claude** · Descripción completa: hasta 4000 caracteres.
- [ ] **Claude** · Ícono: 512×512, PNG de 32 bits con alfa, hasta 1024 KB, cuadrado completo, sin esquinas redondeadas ni sombra. Sacarlo de `apps/client/assets/icono/icon-movil.png`, el diseño del ícono de la app.
- [ ] **Claude** · Gráfico de funciones (obligatorio): 1024×500, JPEG o PNG de 24 bits sin alfa.
- [ ] **Claude** · Capturas de teléfono: de 2 a 8, PNG o JPEG, hasta 8 MB, lados de 320 a 3840 px. Meta: al menos 3 verticales de 1080×1920 con el juego en marcha, para poder salir en recomendaciones.
- [ ] **Tú** · Elegir la categoría y el correo de soporte público.
- [ ] **Tú** · Aprobar textos e imágenes.

## 6. Formularios de Play Console

Claude prepara las respuestas; tú las revisas y las envías. Resumen oficial: [contenido de la app](https://support.google.com/googleplay/android-developer/answer/9859455).

- [x] **Claude** · Comprobado que no hay SDK de anuncios, analítica, reporte de fallos ni compras.
- [ ] **Claude** + **Tú** · URL de la política de privacidad.
- [ ] **Claude** + **Tú** · [Seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469): correo, identificador, nombre de usuario, país, partidas, seguidos, bloqueos y reportes; incluir a los invitados.
- [ ] **Claude** + **Tú** · URL de borrado de cuenta.
- [ ] **Claude** + **Tú** · [Clasificación de contenido (IARC)](https://support.google.com/googleplay/android-developer/answer/9898843): declarar los nombres y perfiles públicos.
- [ ] **Claude** + **Tú** · [Público objetivo](https://support.google.com/googleplay/android-developer/answer/9867159), según la fase 0.
- [ ] **Claude** + **Tú** · Anuncios: no.
- [ ] **Tú** · Acceso a la app: cargar la cuenta de prueba y las instrucciones.
- [ ] **Claude** + **Tú** · Las demás declaraciones que muestre la consola.

## 7. Prueba cerrada

Obligatoria para cuentas personales creadas después del 13 nov 2023: **12 testers inscritos durante 14 días seguidos** ([requisito](https://support.google.com/googleplay/android-developer/answer/14151465)). Quien se sale y vuelve empieza de cero.

- [ ] **Tú** · Reunir de 15 a 20 personas con Android y cuenta de Google, como margen.
- [ ] **Tú** + **Claude** · Subir el AAB a la prueba interna, instalarlo **desde Play** y probar el login con Google.
- [ ] **Tú** + **Claude** · Comprobar que se instala encima del APK actual sin perder datos (si se usa la misma clave).
- [ ] **Tú** · Publicar la prueba cerrada y pasar el enlace. Fecha de inicio: ____
- [ ] **Tú** · Mantener 12 o más inscritos por 14 días y pedirles que jueguen; Google mira la participación.
- [ ] **Tú** + **Claude** · Anotar los comentarios y qué se corrigió: se preguntan al pedir producción.

## 8. Solicitud de producción

- [ ] **Claude** · Redactar las respuestas: cómo fue la prueba, a quién va el juego y por qué está listo.
- [ ] **Tú** · Panel → Solicitar producción. La revisión suele tardar 7 días o menos.
- [ ] **Claude** · Preparar la versión final: subir `version` y `versionCode`, generar el AAB y escribir las notas.
- [ ] **Tú** · Enviar a producción en los países elegidos.

## 9. Después de publicar

- [ ] **Claude** · Cambiar los "Próximamente en Google Play" de la landing por el enlace real.
- [ ] **Claude** · Instalar desde Play y repasar login, rankings, compartir y borrado de cuenta.
- [ ] **Tú** · Avisar a quienes tienen el APK: deben instalar o actualizar una vez desde la ficha para que Play lo actualice después.
- [ ] **Claude** · Opcional: App Links, para que los enlaces de reto abran la app. `assetlinks.json` va en `web.touchedblock.app`, el dominio de esos enlaces, con las huellas de firma de Play.
- [ ] **Claude** · Actualizar `CLAUDE.md`, `despliegue.md` y `pendientes.md`.

## Sin confirmar

- Si la firma híbrida de Google (tres huellas) también se aplica al usar la clave propia. Mirarlo en la consola.
- Que `bundleRelease` funcione y cuánto pese el AAB: no se ha ejecutado.
- Si ya existe una cuenta de Play Console, y si el paquete está disponible.
- Qué cuenta Google como "monetizar" para mostrar la dirección (por ejemplo, solo anuncios).
- Si las condiciones del login con Google permiten apps dirigidas a niños; importa solo si se incluye a menores de 13.
- Cuánto tarda la verificación de identidad: no hay plazo oficial.
- Cuándo llega a Chile la [verificación de desarrolladores](https://developer.android.com/developer-verification/guides) para apps instaladas fuera de Play. El despliegue mundial empieza en enero de 2027; la cuenta de Play Console sirve para cumplirla.
