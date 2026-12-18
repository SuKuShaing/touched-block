# Revisión de Apple: información para el revisor, cuenta de prueba y declaración de comerciante

Preparado el 15 dic 2026. Va en App Store Connect → la app → la versión → **Información para la revisión de la app** (*App Review Information*). **Este repo es público: aquí no van contraseñas, ni el teléfono, la dirección o el correo personal del dueño.** Todo eso lo escribe el dueño directamente en App Store Connect.

## Lo que se comprobó en el código (15 dic 2026)

| Requisito de Apple | Estado | Dónde |
|---|---|---|
| **5.1.1(v)**: si se puede crear una cuenta, se tiene que poder **eliminar dentro de la app** | **Cumple** | Perfil → sección "Sesión" → "Eliminar cuenta" → confirmar (`apps/client/src/screens/ProfileScreen.tsx`, `deleteAccount()` → `DELETE /me`). Borra la cuenta y todos sus datos al instante (`apps/api/src/users/users.service.ts`, `deleteMe`) y, si se entró con Apple, **revoca el token de Sign in with Apple** (`appleTokens.revokeForUser`), como pide Apple. También existe la página `https://touchedblock.app/en/delete-account/` (`/eliminar-cuenta/`). Probado en la web el 19 nov 2026 (la app desaparece de "Iniciar sesión con Apple"); falta probarlo en el iPhone (fase B, paso 5). |
| **4.8**: si hay login con Google, ofrecer también un login equivalente que proteja la privacidad (Sign in with Apple) | **Cumple** | `apps/client/src/components/AppleSignInButton.ios.tsx` (botón oficial de `expo-apple-authentication`), en `LoginOptions.tsx`: en iPhone, Apple va **primero**, arriba del de Google. El prebuild de iOS genera el *entitlement* de Sign in with Apple (`publicar-app-store.md`, "Comprobado sin Mac"). API: `POST /auth/apple`. Falta probarlo en el iPhone (fase B). |
| **1.2** (contenido generado por usuarios): filtro, reporte, bloqueo y contacto | **Cumple** | Filtro de nombres (`apps/api/src/users/username-filter.ts`), reportar y bloquear con toque sostenido (500 ms; el menú se abre al soltar) en el nombre o la fila de un jugador en los rankings, o en la cabecera de un perfil público (nombre o insignia), reportes revisados por el desarrollador, contacto `contacto@touchedblock.app` en el soporte. |
| **2.1**: acceso completo para el revisor | Cumple con la cuenta de prueba (abajo) | |
| Cifrado (exportación) | Listo | `ITSAppUsesNonExemptEncryption = false` (`app.json`, `ios.config.usesNonExemptEncryption`): App Store Connect no pide documentos. |

**No hay bloqueos** por eliminación de cuenta ni por Sign in with Apple. Lo único pendiente es probar los dos en el iPhone real con el build de desarrollo.

## Inicio de sesión requerido y cuenta de prueba

**Recomendación: sí, dar una cuenta de prueba**, y **sí, sirve la misma cuenta de Google que se le dio a Google Play** (la que está en Play Console → Acceso a la app).

- Por qué darla: Apple (guía 2.1) pide una cuenta de prueba cuando hay funciones que requieren iniciar sesión (aquí: guardar puntajes en el ranking, seguir, misiones, cambiar nombre y país, reportar, bloquear y eliminar la cuenta). Sin ella es común un rechazo por "no pudimos revisar todas las funciones".
- Por qué sirve la de Google: el juego crea la cuenta solo al primer login, con cualquier cuenta de Google o Apple. Es la misma cuenta, con el mismo fin (revisión de la tienda); no hace falta crear otra. Además, el revisor puede usar **Sign in with Apple con su propio Apple ID**, que es lo que suelen probar en iPhone; se lo decimos en las notas.
- Cuidado con la cuenta de Google:
  - Que siga **sin verificación en 2 pasos** y que no pida confirmar el teléfono: el revisor entra desde otro país y otro dispositivo, y Google puede pedir una verificación extra que el revisor no puede completar. Conviene entrar una vez con ella desde un navegador nuevo antes de enviar, para ver que no pida nada.
  - **No cambiarle la contraseña** mientras estén las dos tiendas revisando (`pendientes.md`). Si cambia, actualizarla en Play Console **y** en App Store Connect.
- En App Store Connect, en Información para la revisión:
  - **"Se requiere iniciar sesión"** (*Sign-in required*): **marcado**.
  - **Nombre de usuario**: el correo de esa cuenta de Google (el mismo de Play Console → Acceso a la app; no se repite aquí).
  - **Contraseña**: la escribe el dueño, **solo en App Store Connect** (nunca en el repo ni en un chat).
- **Datos de contacto** (nombre, apellido, teléfono y correo de quien atiende a Apple durante la revisión): los escribe el dueño; no se publican, pero tampoco van en el repo.

## Notas para el revisor (en inglés, para pegar en "Notas")

```
Touched Block is a reflex and mental math game. Blocks show a number or an operation ("2+3", "8÷2"); tap each block as many times as its result before it disappears. Red numbers and subtractions that equal zero or less are traps and must not be tapped. Tapping empty space costs a life. Every game ends; the goal is to last as long as possible.

NO ACCOUNT NEEDED TO PLAY
The whole game works as a guest, without signing in: tap "Play" on the home screen. The first launch shows a short interactive tutorial (it can be replayed from Profile > "Watch tutorial again"). Rankings, the daily challenge, friend challenges and public profiles can also be viewed as a guest. The app follows the device language (English or Spanish); it can be changed in Profile > Language.

SIGNING IN (OPTIONAL)
Open the "Profile" tab. You can sign in with Google, using the demo account provided in the sign-in fields (it is a Google account), or with Apple, using your own Apple Account ("Hide My Email" works). One demo account is enough: every account has the same features. The first sign-in creates the game account automatically; no other codes, payments or invitations are needed. Signing in adds: saving scores to the world, country and friends rankings, choosing a username and country, following players, daily missions, and reporting/blocking players. Sign in with Apple is offered because the app also offers Google sign-in (Guideline 4.8).

ACCOUNT DELETION (Guideline 5.1.1(v))
Profile tab > "Session" section > "Delete account" > confirm. Deletion is immediate and permanent and removes all account data from our server; for Apple accounts we also revoke the Sign in with Apple token. Signing in again afterwards creates a new, empty account. Web alternative: https://touchedblock.app/en/delete-account/

USER-GENERATED CONTENT (Guideline 1.2)
The only user-generated content is the username shown in rankings and public profiles. There is no chat or messaging. Usernames go through an offensive-word filter.

HOW TO REPORT OR BLOCK A PLAYER
There is no visible button: the menu opens with a LONG PRESS (touch and hold) on a player's name.
From the rankings:
1. Open the "Rankings" tab (it opens on "World"; if the list is empty, choose "All-time").
2. Touch and hold another player's name for about one second, until the iPhone vibrates, then lift your finger. A short tap opens the profile instead.
3. A menu appears with "Report name" and "Block player".
4. "Report name": choose a reason and tap "Send report". "Block player": tap "Block" to confirm.
From a profile:
1. In "Rankings", tap a player's name to open their profile.
2. Touch and hold the name or the badge at the top of the profile, then lift your finger. The same menu appears.
The menu does not open on your own name. Guests can open it too, and are asked to sign in before reporting or blocking. To unblock: Profile tab > "Blocked players". Reports are reviewed by the developer within 24 hours. Contact: contacto@touchedblock.app

OTHER
No ads, no in-app purchases, no tracking. The game is free. iPhone only (on iPad it runs in iPhone compatibility mode). An internet connection is used to validate scores on our server and show rankings.
```

**Comprobar antes de enviar** (dueño o Claude con el build de TestFlight): que los rótulos en inglés sigan iguales en la versión que se envía: "Play", "Profile", "Session", "Delete account", "Watch tutorial again", "Language", "Rankings", "World", "All-time", "Report name", "Block player", "Send report", "Block", "Blocked players" (de `apps/client/src/i18n/strings/*.ts`; si cambian, corregir las notas). El revisor suele tener el iPhone en inglés.

Archivo adjunto (opcional): un video corto de una partida ayuda poco aquí; no hace falta.

## Cifrado (exportación)

Ya está resuelto en el build: `usesNonExemptEncryption: false` en `app.json` (solo HTTPS, exento). App Store Connect no debería preguntar; si pregunta al elegir el build en la versión ("¿Tu app usa cifrado?"), responder **"Ninguno de los algoritmos mencionados"** / solo cifrado exento, sin documentos.

## Declaración de comerciante (DSA, Unión Europea)

La Ley de Servicios Digitales (DSA) obliga a Apple a mostrar en la ficha de la UE los datos de contacto de quien publica como **comerciante** (*trader*). Fuente: [Manage EU Digital Services Act trader requirements](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements) (consultada el 15 dic 2026).

**Qué declarar**: el dueño ya decidió que la cuenta es de **comerciante** (publicará más adelante una app de pago, y en Play ya se declaró comerciante el 8 dic 2026). Touched Block no cobra, pero el estado se declara para la cuenta; se puede ajustar por app después, aunque lo más simple y coherente es dejar las dos como comerciante.

**Dónde**:
1. **Cuenta**: App Store Connect → **Negocios** (*Business*) → pestaña **Acuerdos** (*Agreements*) → bajar a **Cumplimiento** (*Compliance*) → "Completar requisitos de cumplimiento" junto a *Digital Services Act*. Lo puede hacer el titular de la cuenta (*Account Holder*) o un administrador.
2. **Por app** (opcional): Apps → Touched Block → General → **Cumplimiento de la app** (*App Compliance*) → Digital Services Act → Editar. Si no se ha hecho, App Store Connect lo pregunta al enviar la app nueva.

**Qué pide** (cuenta de **persona**, que es el caso del dueño; las organizaciones usan la dirección de su D-U-N-S):
- **Dirección** (o casilla postal), **teléfono** y **correo**. **Se muestran públicamente** en la ficha de la App Store en los 27 países de la UE.
  - Correo: se puede usar `contacto@touchedblock.app` (ya es público y llega al dueño); así no se expone el correo personal.
  - Teléfono: tiene que poder verificarse (código por SMS o llamada; si no recibe códigos, se pide verificación manual).
  - Dirección: si se usa una casilla postal u otra dirección distinta de la de la cuenta, hay que subir un comprobante de que es del dueño (recibo o cuenta).
- Verificar el correo y el teléfono con códigos, y subir un **documento actual que acredite el nombre y la dirección** (p. ej. un comprobante de domicilio o documento del Servicio de Impuestos Internos).
- Datos de pago, si no están (para la app de pago futura se necesitan igual: acuerdo de apps de pago, banco e impuestos).
- Certificar que solo se ofrecen productos que cumplen la ley de la UE.

Son **datos personales que solo escribe el dueño** en App Store Connect: Claude no los escribe ni los guarda en el repo. Si no se declara, la app no se puede distribuir en la UE (y App Store Connect lo vuelve a pedir en cada envío).
