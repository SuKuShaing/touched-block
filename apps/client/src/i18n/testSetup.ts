import { beforeEach, vi } from 'vitest';
import { resetLangForTests } from './lang';

// Los tests del cliente corren en español (el idioma original) salvo que fijen otro. Node trae
// navigator.language ('en-US'), que elegiría el inglés: se deja un navegador en español (también
// para los tests con vi.resetModules, que leen una copia nueva del módulo de idioma).
beforeEach(() => {
  vi.stubGlobal('navigator', { language: 'es-CL', languages: ['es-CL', 'es'], userAgent: 'vitest' });
  resetLangForTests('es');
});
