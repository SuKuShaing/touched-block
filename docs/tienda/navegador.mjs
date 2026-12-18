// Abre Chromium con playwright-core sin agregarlo al proyecto. Uso: ver la cabecera de componer.mjs.
import { createRequire } from 'node:module';
import { join } from 'node:path';

export async function abrirChromium() {
  const base = process.env.PLAYWRIGHT_DIR ?? process.cwd();
  let pw;
  try {
    pw = createRequire(join(base, 'x.js'))('playwright-core');
  } catch {
    throw new Error('No encuentro playwright-core: instalarlo en una carpeta temporal y apuntar PLAYWRIGHT_DIR a ella (ver la cabecera de docs/tienda/componer.mjs).');
  }
  return pw.chromium.launch({ headless: true });
}
