import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { APP_FONT } from '@/components/appFont';
import { COUNTDOWN_FROM, runCountdown } from '@/game/countdown';
import { useT } from '@/i18n';
import { C } from '@/theme';

/** Número grande: entra con un golpe corto de escala. Con "reducir movimiento" aparece quieto. */
function BigNumber({ n }: { n: number }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) p.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [p, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: 0.3 + 0.7 * p.value, transform: [{ scale: 1.5 - 0.5 * p.value }] }));
  return (
    <Animated.Text style={[styles.number, style]} selectable={false}>
      {n}
    </Animated.Text>
  );
}

/**
 * Cuenta regresiva antes de la partida, centrada en el campo. `pending`: hay una partida por
 * empezar; `running`: además se está viendo. Si deja de verse se detiene, y al volver parte de nuevo
 * desde el principio. No recibe toques.
 *
 * Se monta siempre (vacía sin partida por empezar): los lectores de pantalla solo anuncian los
 * cambios de una región activa que ya existía.
 */
export function Countdown({
  pending,
  running,
  onNumber,
  onDone,
}: {
  pending: boolean;
  running: boolean;
  onNumber?(n: number): void;
  onDone(): void;
}) {
  const t = useT();
  const [n, setN] = useState(COUNTDOWN_FROM);
  const h = useRef({ onNumber, onDone, ready: t.game.countdown.ready });
  h.current = { onNumber, onDone, ready: t.game.countdown.ready };

  useEffect(() => {
    if (!running) {
      setN(COUNTDOWN_FROM);
      return;
    }
    return runCountdown({
      onNumber: (v) => {
        setN(v);
        h.current.onNumber?.(v);
        // iOS no tiene regiones activas: se anuncia a mano
        if (Platform.OS === 'ios') {
          try {
            AccessibilityInfo.announceForAccessibility(v === COUNTDOWN_FROM ? `${h.current.ready} ${v}` : String(v));
          } catch {}
        }
      },
      onDone: () => h.current.onDone(),
    });
  }, [running]);

  return (
    <View style={styles.layer} pointerEvents="none" accessibilityLiveRegion="assertive">
      {pending ? (
        <>
          <Text style={styles.ready} selectable={false}>
            {t.game.countdown.ready}
          </Text>
          <BigNumber key={n} n={n} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ready: { color: C.text, opacity: 0.85, fontSize: 22, lineHeight: 28, fontWeight: '800', textAlign: 'center' },
  number: {
    ...APP_FONT,
    color: C.accent,
    fontSize: 128,
    lineHeight: 144,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
});
