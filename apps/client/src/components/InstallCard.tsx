import { useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { tr, useT } from '@/i18n';
import { registerVisit, visitCount } from '@/lib/onboarding';
import { updateSettings, useSettings } from '@/lib/settings';
import { install } from '@/platform/install';
import type { InstallState } from '@/platform/install.types';
import { C } from '@/theme';
import { Hint, SmallButton } from './form';
import { toast } from './Toast';

/** Desde qué visita se ofrece instalar en el inicio. */
export const INSTALL_FROM_VISIT = 2;

/** Estado de instalación de la web, se vuelve a dibujar al cambiar. */
export function useInstall(): InstallState {
  return useSyncExternalStore(install.subscribe, install.get, install.get);
}

async function doPrompt() {
  const r = await install.prompt();
  if (r === 'accepted') toast(tr().game.install.done);
}

/**
 * ¿Se ofrece instalar en el inicio? Desde la 2.ª visita, si no se descartó, no está instalada y
 * el navegador lo permite. (El inicio muestra como máximo una tarjeta: ver `homeCard` en `lib/daily.ts`.)
 */
export function useInstallOffer(): boolean {
  const st = useInstall();
  const { installDismissed } = useSettings();
  // registerVisit es idempotente: así la visita de esta carga ya está contada al leerla
  const [visits] = useState(() => {
    registerVisit();
    return visitCount();
  });
  return !(installDismissed || st.installed || st.kind === 'none' || visits < INSTALL_FROM_VISIT);
}

/**
 * Tarjeta del inicio para instalar la web (desde la 2.ª visita). Se puede descartar para
 * siempre; no aparece si ya está instalada o si el navegador no permite instalarla.
 */
export function InstallCard() {
  const t = useT().game.install;
  const st = useInstall();
  const offer = useInstallOffer();
  if (!offer) return null;
  const dismiss = () => updateSettings({ installDismissed: true });

  return (
    <View style={styles.card} accessibilityLabel={t.cardA11y}>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.body}>
        {st.kind === 'ios' ? `${t.body} ${t.iosSteps}` : t.body}
      </Text>
      <View style={styles.actions}>
        {st.kind === 'prompt' ? (
          <>
            <SmallButton title={t.install} onPress={() => void doPrompt()} />
            <SmallButton title={t.noThanks} kind="ghost" onPress={dismiss} />
          </>
        ) : (
          <SmallButton title={t.ok} kind="ghost" onPress={dismiss} />
        )}
      </View>
    </View>
  );
}

/** Fila fija del Perfil para instalar la web (o saber que ya está instalada). Nada en la app nativa. */
export function InstallRow() {
  const t = useT().game.install;
  const st = useInstall();
  // en la app nativa ya está "instalada": no se dice nada
  if (Platform.OS !== 'web') return null;
  if (st.installed) return <Hint>{t.installed}</Hint>;
  if (st.kind === 'prompt') {
    return (
      <View style={styles.row}>
        <Text style={[styles.body, styles.flex1]}>{t.prompt}</Text>
        <SmallButton title={t.install} onPress={() => void doPrompt()} />
      </View>
    );
  }
  if (st.kind === 'ios') return <Hint>{t.ios(t.iosSteps)}</Hint>;
  return <Hint>{t.other}</Hint>;
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.panelBorder,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  title: { color: C.text, fontSize: 15, fontWeight: '800' },
  body: { color: C.text, opacity: 0.75, fontSize: 14, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' },
  flex1: { flex: 1 },
});
