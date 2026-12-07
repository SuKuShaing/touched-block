import { storage } from '@/platform/storage';
import type { SessionToken } from './sessionToken.types';

// Web: el refresh token sigue en localStorage con la clave de siempre (`tb_rt1`), que también
// usa la mudanza desde la web vieja (`tb-mudanza` en public/index.html).
const KEY = 'tb_rt1';

export const sessionToken: SessionToken = {
  get: () => storage.get(KEY),
  set: (value) => storage.set(KEY, value),
  remove: () => storage.remove(KEY),
};
