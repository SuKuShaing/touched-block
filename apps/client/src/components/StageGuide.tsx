import { StyleSheet, Text, View } from 'react-native';
import { stageGuideReached, stageGuideRows } from '@/lib/stageGuide';
import { C } from '@/theme';
import { SmallButton } from './form';

const ROWS = stageGuideRows();

/**
 * Tarjeta bajo el camino de etapas que explica sus tramos (números, sumas y restas,
 * multiplicaciones y divisiones, etapa final) y hasta dónde llegó el jugador. Sale sola la
 * primera vez (`tb_resexp1`) y se vuelve a abrir tocando la barra. No bloquea: va en el flujo
 * de la pantalla, con una punta que señala la barra.
 */
export function StageGuide({ reached, onClose }: { reached: number; onClose: () => void }) {
  const at = stageGuideReached(reached);
  return (
    <View style={styles.card}>
      <View style={styles.notch} />
      <Text style={styles.title} accessibilityRole="header">
        ¿Qué es esta barra?
      </Text>
      <Text style={styles.body}>Cada tramo es una etapa más difícil:</Text>
      <View style={styles.rows}>
        {ROWS.map((r) => (
          <View key={r.kind} style={[styles.row, r.kind === at.kind && styles.rowOn]} accessible accessibilityLabel={`${r.text} Desde ${r.from}.`}>
            <Text style={styles.icon} numberOfLines={1} selectable={false}>
              {r.icon}
            </Text>
            <Text style={styles.rowT}>{r.text}</Text>
            {/* "desde" en su propia columna: la tarjeta cabe a 360×740 sin tapar "Jugar de nuevo" */}
            <View style={styles.fromBox}>
              <Text style={styles.fromL} selectable={false}>
                desde
              </Text>
              <Text style={styles.from} selectable={false}>
                {r.from}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.foot}>
        <Text style={styles.reached}>{at.text}</Text>
        <SmallButton title="Entendido" kind="ghost" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    marginTop: 6,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.panelBorder,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 4,
  },
  notch: {
    position: 'absolute',
    top: -7,
    left: '50%',
    marginLeft: -6,
    width: 12,
    height: 12,
    backgroundColor: C.panel,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: C.panelBorder,
    transform: [{ rotate: '45deg' }],
  },
  title: { color: C.text, fontSize: 14, lineHeight: 18, fontWeight: '800' },
  body: { color: C.text, opacity: 0.75, fontSize: 13, lineHeight: 17 },
  rows: { gap: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingVertical: 3, paddingHorizontal: 4, borderRadius: 8 },
  rowOn: { backgroundColor: C.accentSoft },
  icon: { width: 54, color: C.accent, fontSize: 12, lineHeight: 16, fontWeight: '800', textAlign: 'center' },
  rowT: { flex: 1, minWidth: 0, color: C.text, opacity: 0.85, fontSize: 12.5, lineHeight: 16 },
  fromBox: { width: 36, alignItems: 'flex-end' },
  fromL: { color: C.text, opacity: 0.45, fontSize: 10, lineHeight: 12 },
  from: { color: C.text, opacity: 0.65, fontSize: 12, lineHeight: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reached: { flex: 1, minWidth: 0, color: C.text, fontSize: 13, lineHeight: 17, fontWeight: '700' },
});
