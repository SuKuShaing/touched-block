import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACHIEVEMENT_MATERIALS } from '@tb/engine';
import { errorMessage, isApiError } from '@/api/client';
import { follow, unblockUser, unfollow } from '@/api/endpoints';
import { useInvalidate, useProfile, useViewer } from '@/api/hooks';
import type { PublicProfile } from '@/api/types';
import { AchievementIcon } from '@/components/AchievementIcon';
import { SmallButton } from '@/components/form';
import { type PlayerMenu, PlayerHoverArea, playerLongPress, usePlayerMenu } from '@/components/PlayerMenu';
import { PrizeModal, type PrizeRef } from '@/components/PrizeModal';
import { TierBadge } from '@/components/TierBadge';
import { toast } from '@/components/Toast';
import { EMPTY_CATALOG_STATS } from '@/cosmetics/catalog';
import { MATERIAL_COLOR, tierColor, tierName, tierStepOf } from '@/cosmetics/tiers';
import { fmtInt, useT } from '@/i18n';
import { countryName, flag } from '@/lib/countries';
import { moderationSoon, moderationUnavailable } from '@/lib/moderation';
import { type PublicAchievement, type PublicAchievements, publicAchievements } from '@/lib/publicAchievements';
import { C } from '@/theme';

/** Lado de la insignia grande de la cabecera. */
const BADGE = 84;
/** Lado del icono de cada logro. */
const ACH_PX = 60;
/** Tamaño del nombre: parte en `NAME_MAX` y se achica hasta `NAME_MIN` si no cabe (después, "…"). */
const NAME_MAX = 24;
const NAME_MIN = 15;
/** Margen para que la medida no quede justa (redondeos y la última letra en negrita). */
const SLACK = 4;
/** Ancho de las tarjetas (igual que la Colección). */
const MAX_W = 480;

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{fmtInt(value)}</Text>
      <Text style={styles.statL}>{label}</Text>
    </View>
  );
}

/**
 * `@usuario` en una línea: mide su ancho natural (con un `Text` invisible, igual en la web y en la
 * app) y achica la letra hasta que quepa al lado de la insignia; si ni así cabe, lo corta con "…".
 */
function FitName({ username }: { username: string }) {
  const [avail, setAvail] = useState(0);
  const [natural, setNatural] = useState(0);
  const measured = avail > 0 && natural > 0;
  const fit = measured && natural + SLACK > avail ? Math.floor((NAME_MAX * (avail - SLACK)) / natural) : NAME_MAX;
  const size = Math.max(NAME_MIN, Math.min(NAME_MAX, fit));
  const text = '@' + username;
  return (
    <View style={styles.nameBox} onLayout={(e: LayoutChangeEvent) => setAvail(Math.floor(e.nativeEvent.layout.width))}>
      <View style={styles.measureBox} pointerEvents="none" aria-hidden>
        <Text style={[styles.name, { fontSize: NAME_MAX }]} numberOfLines={1} onLayout={(e) => setNatural(Math.ceil(e.nativeEvent.layout.width))}>
          {text}
        </Text>
      </View>
      <Text
        style={[styles.name, { fontSize: size }, !measured && styles.hidden]}
        accessibilityRole="header"
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {text}
      </Text>
    </View>
  );
}

/**
 * Cabecera: insignia en grande a la izquierda; a la derecha el usuario, su insignia y su país.
 * Tocar la insignia (o el "?" si no tiene) la abre en grande con la ventana de la Colección, de
 * solo lectura. El toque sostenido sobre ella sigue abriendo "Reportar o bloquear".
 */
function Header({ p, menu, onOpen }: { p: PublicProfile; menu: PlayerMenu; onOpen(prize: PrizeRef): void }) {
  const pp = useT().account.publicProfile;
  const step = tierStepOf(p.tier);
  const label = `${step ? pp.badgeA11y(tierName(step), p.username) : p.isMe ? pp.noBadgeMe : pp.noBadgeOtherA11y(p.username)}. ${pp.viewBadge}`;
  return (
    <View style={styles.headRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        {...playerLongPress(menu, p.isMe ? null : p)}
        onPress={() => onOpen({ kind: 'tier', index: step ? step.index : -1 })}
        style={({ pressed }) => [pressed && styles.badgePressed]}
      >
        {step ? (
          <TierBadge tier={step} size={BADGE} />
        ) : (
          <View style={styles.noBadge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={styles.noBadgeT}>?</Text>
          </View>
        )}
      </Pressable>
      <View style={styles.info}>
        <FitName username={p.username} />
        <Text style={[styles.tierT, step ? { color: tierColor(step) } : styles.dimText]} numberOfLines={1}>
          {step ? pp.badgeName(tierName(step)) : p.isMe ? pp.noBadgeMe : pp.noBadgeOther}
        </Text>
        {p.country ? (
          <Text style={styles.country} numberOfLines={1}>
            {flag(p.country)} {countryName(p.country)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Siete puntos: los materiales alcanzados, del color del material actual. */
function Pips({ level, color }: { level: number; color: string }) {
  return (
    <View style={styles.pips} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ACHIEVEMENT_MATERIALS.map((m, i) => (
        <View key={m} style={[styles.pip, i < level && { backgroundColor: color, borderColor: color }]} />
      ))}
    </View>
  );
}

/** Tarjeta de un logro; al tocarla se ve en grande (como en la Colección), con los datos de este jugador. */
function AchievementTile({ a, onOpen }: { a: PublicAchievement; onOpen(prize: PrizeRef): void }) {
  const pp = useT().account.publicProfile;
  const got = a.level > 0;
  const color = a.material ? MATERIAL_COLOR[a.material] : C.panelBorder;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.name}: ${got ? `${a.materialName}, ${a.detail}` : pp.achNotYet}. ${pp.viewAch}`}
      onPress={() => onOpen({ kind: 'achievement', id: a.id, level: a.level })}
      style={({ pressed }) => [styles.tile, got ? { borderColor: color + '55' } : styles.tileOff, pressed && styles.badgePressed]}
    >
      <View style={!got && styles.dim}>
        <AchievementIcon id={a.id} level={a.level} size={ACH_PX} />
      </View>
      <Text style={[styles.tileName, !got && styles.dimText]} numberOfLines={2}>
        {a.name}
      </Text>
      {got ? (
        <>
          <Text style={[styles.mat, { color }]}>{a.materialName}</Text>
          <Pips level={a.level} color={color} />
          <Text style={styles.tileDetail} numberOfLines={2}>
            {a.detail}
          </Text>
        </>
      ) : (
        <Text style={[styles.tileDetail, styles.dimText]}>{a.detail}</Text>
      )}
    </Pressable>
  );
}

/** Logros del jugador. Sin el campo en la API (versión anterior) no se muestra. */
function Achievements({ data, isMe, onOpen }: { data: PublicAchievements | null; isMe: boolean; onOpen(prize: PrizeRef): void }) {
  const pp = useT().account.publicProfile;
  if (!data) return null;
  const total = data.list.length;
  return (
    <View style={styles.card}>
      <View style={styles.capRow}>
        <Text style={styles.cap} accessibilityRole="header">
          {pp.achievements}
        </Text>
        <Text style={[styles.count, data.unlocked === 0 && styles.dimText]}>
          {pp.countOf(data.unlocked, total)}
        </Text>
      </View>
      {data.unlocked === 0 ? <Text style={styles.muted}>{isMe ? pp.noAchMe : pp.noAchOther}</Text> : null}
      <View style={styles.grid}>
        {data.list.map((a) => (
          <AchievementTile key={a.id} a={a} onOpen={onOpen} />
        ))}
      </View>
    </View>
  );
}

/**
 * Perfil público `/u/[username]`: insignia en grande con el usuario y su país, récord, seguidores,
 * botón para seguir y sus logros (tocar uno lo muestra en grande). Pasando el mouse por la cabecera (botón "⋯") o con un toque
 * sostenido: reportar o bloquear (PlayerMenu).
 */
export function PublicProfileScreen() {
  const t = useT();
  const pp = t.account.publicProfile;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { username: raw } = useLocalSearchParams<{ username: string }>();
  const username = String(raw ?? '').replace(/^@/, '');
  const viewer = useViewer();
  const q = useProfile(username);
  const invalidate = useInvalidate();
  const [busy, setBusy] = useState(false);
  const menu = usePlayerMenu();
  // insignia o logro que se está viendo en grande (null = ventana cerrada)
  const [shown, setShown] = useState<PrizeRef | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const toggleFollow = async () => {
    if (!q.data) return;
    setBusy(true);
    try {
      if (q.data.isFollowing) await unfollow(q.data.id);
      else await follow(q.data.id);
      invalidate('profile', 'following', 'lb', 'me', 'search', 'missions');
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const doUnblock = async () => {
    if (!q.data) return;
    setBusy(true);
    try {
      await unblockUser(q.data.username);
      invalidate('blocks', 'lb', 'dailyLb', 'following', 'profile', 'search', 'me');
      toast(t.account.ui.unblocked(q.data.username));
    } catch (e) {
      toast(moderationUnavailable(e) ? moderationSoon() : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (q.isPending) body = <ActivityIndicator color={C.text} style={styles.pad} />;
  else if (q.isError)
    body = (
      <View style={styles.center}>
        <Text style={styles.muted}>
          {isApiError(q.error) && q.error.code === 'user_not_found' ? pp.userNotFound(username) : errorMessage(q.error)}
        </Text>
        {!(isApiError(q.error) && q.error.status === 404) ? <SmallButton title={t.account.ui.retry} kind="ghost" onPress={() => void q.refetch()} /> : null}
      </View>
    );
  else {
    const p = q.data;
    const achievements = publicAchievements(p.achievements);
    body = (
      <>
        {/* caja del ancho de las tarjetas: así el "⋯" del menú queda dentro de la cabecera también en pantallas anchas */}
        <View style={styles.headBox}>
          <PlayerHoverArea menu={menu} user={p.isMe ? null : p} style={styles.head} moreStyle={styles.more} a11yLabel={pp.profileA11y(p.username)}>
            <Header p={p} menu={menu} onOpen={setShown} />
          </PlayerHoverArea>
        </View>

        {p.isMe ? (
          <SmallButton title={pp.isYou} kind="ghost" onPress={() => router.navigate('/perfil')} />
        ) : viewer.loggedIn && p.isBlocked ? (
          <>
            <Text style={styles.muted}>{pp.blockedMsg(p.username)}</Text>
            <SmallButton title={t.account.ui.unblock} kind="ghost" accessibilityLabel={t.account.ui.unblockA11y(p.username)} busy={busy} onPress={doUnblock} />
          </>
        ) : viewer.loggedIn ? (
          <SmallButton
            title={p.isFollowing ? t.account.ui.following : t.account.ui.follow}
            kind={p.isFollowing ? 'ghost' : 'primary'}
            accessibilityLabel={p.isFollowing ? t.account.ui.unfollowA11y(p.username) : t.account.ui.followA11y(p.username)}
            busy={busy}
            onPress={toggleFollow}
          />
        ) : (
          <Text style={styles.muted}>{pp.loginToFollow(p.username)}</Text>
        )}

        <View style={styles.card}>
          <Text style={[styles.cap, styles.capCenter]}>{pp.best}</Text>
          {p.best ? (
            <Text style={styles.best}>
              {fmtInt(p.best.killed)} <Text style={styles.bestU}>{pp.blocksUnit(p.best.killed)}</Text>
            </Text>
          ) : (
            <Text style={styles.muted}>{p.isMe ? pp.noScoreMe : pp.noScoreOther}</Text>
          )}
          <View style={styles.divider} />
          <View style={styles.stats}>
            <Stat value={p.followersCount} label={pp.followers(p.followersCount)} />
            <Stat value={p.followingCount} label={pp.followingStat} />
            <Stat value={p.invitedCount} label={pp.invited(p.invitedCount)} />
          </View>
        </View>

        <Achievements data={achievements} isMe={!!p.isMe} onOpen={setShown} />

        {/* la ventana de la Colección, de solo lectura: sin compartir ni las estadísticas de este dispositivo;
            los logros muestran los valores de este jugador que manda la API */}
        <PrizeModal
          prize={shown}
          stats={EMPTY_CATALOG_STATS}
          owner={{ username: p.username, isMe: !!p.isMe, values: achievements?.values ?? null }}
          onClose={() => setShown(null)}
        />
      </>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.account.ui.back}
          hitSlop={10}
          onPress={back}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Text style={styles.backT}>{t.account.ui.backArrow}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 28 + insets.bottom }]}>{body}</ScrollView>
      {menu.node}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  top: { height: 52, justifyContent: 'center', paddingHorizontal: 10 },
  backBtn: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10 },
  pressed: { opacity: 0.6 },
  // como la insignia de la Colección al tocarla (también los logros)
  badgePressed: { opacity: 0.7 },
  backT: { color: C.accent, fontSize: 17, fontWeight: '600' },
  content: { alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 4 },
  pad: { marginTop: 40 },
  center: { alignItems: 'center', gap: 12, marginTop: 40 },
  muted: { color: C.text, opacity: 0.65, fontSize: 14, textAlign: 'center' },
  dim: { opacity: 0.4 },
  dimText: { color: C.text, opacity: 0.5 },
  hidden: { opacity: 0 },

  // cabecera (zona del menú reportar/bloquear): el "⋯" queda a la derecha, a media altura
  headBox: { width: '100%', maxWidth: MAX_W },
  head: { backgroundColor: C.panel, borderRadius: 16, padding: 16 },
  more: { right: 10 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  noBadge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
    borderColor: C.panelBorder,
    borderStyle: 'dashed',
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noBadgeT: { color: C.text, opacity: 0.3, fontSize: 30, fontWeight: '800' },
  // minWidth 0: en la web, sin esto el texto no se encoge y empuja la tarjeta
  info: { flex: 1, minWidth: 0, gap: 4 },
  nameBox: { alignSelf: 'stretch', overflow: 'hidden' },
  // fuera de la vista y muy ancha para que el texto no se ajuste al medir
  measureBox: { position: 'absolute', left: 0, top: 0, width: 4000, opacity: 0, flexDirection: 'row', alignItems: 'flex-start' },
  name: { color: C.text, fontWeight: '800' },
  tierT: { fontSize: 15, fontWeight: '700' },
  country: { color: C.text, opacity: 0.75, fontSize: 14 },

  card: { width: '100%', maxWidth: MAX_W, backgroundColor: C.panel, borderRadius: 16, padding: 16, gap: 10 },
  capRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cap: { color: C.text, opacity: 0.6, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.9 },
  capCenter: { textAlign: 'center' },
  count: { color: C.gold, fontSize: 13, fontWeight: '800' },
  best: { color: C.gold, fontSize: 34, fontWeight: '800', textAlign: 'center' },
  bestU: { fontSize: 16, fontWeight: '600' },
  divider: { height: 1, backgroundColor: C.rowBorder, alignSelf: 'stretch' },
  stats: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  stat: { alignItems: 'center', flex: 1 },
  statN: { color: C.text, fontSize: 20, fontWeight: '800' },
  statL: { color: C.text, opacity: 0.6, fontSize: 12 },

  // logros: dos columnas en el celular
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: C.bg,
  },
  tileOff: { borderColor: C.rowBorder, borderStyle: 'dashed' },
  tileName: { color: C.text, fontSize: 13, fontWeight: '700', textAlign: 'center', lineHeight: 17, marginTop: 2 },
  mat: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  pips: { flexDirection: 'row', gap: 3 },
  pip: { width: 6, height: 6, borderRadius: 3, borderWidth: 1, borderColor: C.panelBorder, backgroundColor: 'transparent' },
  tileDetail: { color: C.text, opacity: 0.75, fontSize: 12, textAlign: 'center' },
});
