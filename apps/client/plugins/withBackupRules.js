// Config plugin (Android): reglas propias de la copia de seguridad automática (Auto Backup y
// transferencia entre dispositivos).
//
// Qué se respalda: solo la base de expo-sqlite (`files/SQLite/`), donde viven los récords, el
// historial, las estadísticas y los ajustes del jugador (las mismas claves `tb_*` que en la web).
// Así un invitado que cambia de teléfono recupera su progreso.
// Qué NO: todo lo demás, y en particular el refresh token de la sesión, que va en
// expo-secure-store (SharedPreferences "SecureStore", cifradas con una clave del Keystore que no
// sale del teléfono; `src/platform/sessionToken.native.ts`). Una copia restaurada nunca trae la
// sesión: la persona vuelve a iniciar sesión.
//
// Por qué reglas propias: las que trae expo-secure-store (`configureAndroidBackup`) incluyen solo
// las SharedPreferences, con lo que la base de sqlite (los récords) dejaría de respaldarse. Por eso
// en app.json va `configureAndroidBackup: false` y estas reglas lo reemplazan.
// Decisión del 7 dic 2026 (docs/historia-y-decisiones.md).
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const BACKUP = 'tb_backup_rules'; // Android 11 o anterior (fullBackupContent)
const EXTRACTION = 'tb_data_extraction_rules'; // Android 12 o posterior (dataExtractionRules)

// Solo un include: con eso Android respalda nada más que esa carpeta (las SharedPreferences, con
// SecureStore, quedan fuera). Un exclude de algo no incluido lo marca el lint de Android como error.
const RULES = `
    <include domain="file" path="SQLite/" />`;

const BACKUP_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- Generado por plugins/withBackupRules.js: no editar a mano. Android 11 o anterior. -->
<full-backup-content>${RULES}
</full-backup-content>
`;

const EXTRACTION_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- Generado por plugins/withBackupRules.js: no editar a mano. Android 12 o posterior. -->
<data-extraction-rules>
  <cloud-backup>${RULES.replace(/\n {4}/g, '\n      ')}
  </cloud-backup>
  <device-transfer>${RULES.replace(/\n {4}/g, '\n      ')}
  </device-transfer>
</data-extraction-rules>
`;

module.exports = function withBackupRules(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${BACKUP}.xml`), BACKUP_XML);
      fs.writeFileSync(path.join(dir, `${EXTRACTION}.xml`), EXTRACTION_XML);
      return cfg;
    },
  ]);
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.$['android:allowBackup'] = 'true';
    app.$['android:fullBackupContent'] = `@xml/${BACKUP}`;
    app.$['android:dataExtractionRules'] = `@xml/${EXTRACTION}`;
    return cfg;
  });
};
