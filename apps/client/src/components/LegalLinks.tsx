import { StyleSheet, Text, View } from 'react-native';
import { type LegalPage, openExternal, openLegal } from '@/lib/legal';
import { useT } from '@/i18n';
import { C } from '@/theme';

function LegalLink({ page, children, small }: { page: LegalPage; children: string; small?: boolean }) {
  return (
    <Text accessibilityRole="link" onPress={() => openLegal(page)} style={[styles.link, small && styles.small]} suppressHighlighting>
      {children}
    </Text>
  );
}

/** "Al entrar aceptas las Condiciones y la Política de privacidad" y la confirmación de edad para crear cuenta (13+; en Chile, bajo 14 con autorización), junto a las opciones de login. */
export function LegalConsent() {
  const l = useT().account.legal;
  // solo cambian los textos: las páginas legales siguen siendo las mismas (en español)
  return (
    <Text style={styles.consent}>
      {l.consentA}
      <LegalLink page="terminos">{l.consentTerms}</LegalLink>
      {l.consentB}
      <LegalLink page="privacidad">{l.consentPrivacy}</LegalLink>
      {l.consentC}
    </Text>
  );
}

/** Pie del Perfil: enlaces discretos a las dos páginas legales y los créditos (los mismos que el pie de la landing). */
export function LegalLinks() {
  const l = useT().account.legal;
  return (
    <View style={styles.foot}>
      <View style={styles.row}>
        <LegalLink small page="terminos">{l.terms}</LegalLink>
        <Text style={styles.dot}>·</Text>
        <LegalLink small page="privacidad">{l.privacy}</LegalLink>
      </View>
      <View style={styles.credits}>
        <Text style={styles.creditLine}>{l.idea}</Text>
        <Text style={styles.creditLine}>
          {l.devBy}{' '}
          <Text accessibilityRole="link" onPress={() => openExternal(CREDITS_URL)} style={styles.creditLink} suppressHighlighting>
            Sebastián Sanhueza
          </Text>
        </Text>
      </View>
    </View>
  );
}

const CREDITS_URL = 'https://sanhueza.pro';

const styles = StyleSheet.create({
  consent: { color: C.text, opacity: 0.6, fontSize: 12, lineHeight: 17, textAlign: 'center', maxWidth: 300 },
  link: { color: C.accent, textDecorationLine: 'underline' },
  small: { fontSize: 13 },
  foot: { alignItems: 'center', gap: 10 },
  credits: { alignItems: 'center', gap: 2, opacity: 0.6 },
  creditLine: { color: C.text, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  creditLink: { color: C.text, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8, opacity: 0.75 },
  dot: { color: C.text, opacity: 0.5, fontSize: 12 },
});
