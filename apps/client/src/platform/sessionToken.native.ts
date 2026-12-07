import * as SecureStore from 'expo-secure-store';
import { storage } from '@/platform/storage';
import type { SessionToken } from './sessionToken.types';

// App: el refresh token va en expo-secure-store (Keystore de Android / Keychain de iOS), no en el
// almacén clave/valor de expo-sqlite. Motivo (7 dic 2026, publicación en Google Play): la app deja
// la copia de seguridad de Android activada para que los récords del invitado viajen a un teléfono
// nuevo, y las reglas de `plugins/withBackupRules.js` respaldan solo la carpeta de expo-sqlite (las
// SharedPreferences de SecureStore quedan fuera); así una copia restaurada nunca trae la sesión.
// Detalle en docs/historia-y-decisiones.md.
//
// Migración: hasta la 0.5.3 el token estaba en expo-sqlite con la clave `tb_rt1`. La primera vez
// que se lee se pasa a SecureStore y se borra de ahí (quien actualiza encima sigue con su sesión).
// Si SecureStore falla en un dispositivo, se sigue usando expo-sqlite: mejor eso que dejar a la
// persona sin poder iniciar sesión. Todo con try/catch: nunca lanza.
const KEY = 'tb_rt1';

/** undefined = aún no se leyó. */
let cache: string | null | undefined;

function secureGet(): string | null {
  try {
    return SecureStore.getItem(KEY) || null;
  } catch {
    return null;
  }
}

function secureSet(value: string): boolean {
  try {
    SecureStore.setItem(KEY, value);
    return true;
  } catch {
    return false;
  }
}

export const sessionToken: SessionToken = {
  get() {
    if (cache !== undefined) return cache;
    let value = secureGet();
    if (!value) {
      const old = storage.get(KEY);
      if (old) {
        if (secureSet(old)) storage.remove(KEY);
        value = old;
      }
    }
    cache = value;
    return value;
  },
  set(value) {
    cache = value;
    if (secureSet(value)) storage.remove(KEY);
    else storage.set(KEY, value);
  },
  remove() {
    cache = null;
    storage.remove(KEY);
    // SecureStore no tiene borrado síncrono: si mientras tanto se guardó otro token (nuevo
    // inicio de sesión), se vuelve a escribir para que el borrado no se lo lleve.
    try {
      void SecureStore.deleteItemAsync(KEY)
        .then(() => {
          if (cache) secureSet(cache);
        })
        .catch(() => {});
    } catch {}
  },
};
