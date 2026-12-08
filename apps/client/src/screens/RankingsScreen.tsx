import { useFocusEffect, useRouter } from 'expo-router';
import { Fragment, type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/api/client';
import { useDailyLeaderboard } from '@/api/dailyHooks';
import { useLeaderboard, useMyRuns, useViewer } from '@/api/hooks';
import type { LeaderboardEntry, Period, Scope } from '@/api/types';
import { SmallButton } from '@/components/form';
import { LoginOptions } from '@/components/LoginOptions';
import { type PlayerMenu, PlayerHoverArea, playerLongPress, usePlayerMenu } from '@/components/PlayerMenu';
import { Segmented } from '@/components/Segmented';
import { TierBadge } from '@/components/TierBadge';
import { features } from '@/config';
import { type Strings, fmtInt, useT } from '@/i18n';
import { browserCountry, countryName, flag } from '@/lib/countries';
import { dailyInfo, dailyVisible, playedRuns, todayLine, useToday, useUnlockRemembered } from '@/lib/daily';
import { fmtDate } from '@/lib/format';
import { type HistEntry, loadHist } from '@/lib/history';
import { type PagerState, pager, rankText, showAsOf } from '@/lib/leaderboardPages';
import { onNewVisit, registerVisit, visitCount } from '@/lib/onboarding';
import { PERIOD_EMPTY, PERIODS, periodStart } from '@/lib/periods';
import { useLocalStats } from '@/lib/stats';
import { useTabBarSpace } from '@/lib/tabBar';
import { C } from '@/theme';

type Tab = 'me' | Scope;
/** Ranking general (por período) o el del reto diario de hoy. */
type BoardKind = 'general' | 'daily';

const TAB_ORDER: Tab[] = ['me', 'country', 'world', 'friends'];

/** Pestañas en el idioma actual. El reto diario no tiene historial propio ("Tú"): solo mundo, país y amigos. */
const tabsOf = (t: Strings, daily: boolean): { value: Tab; label: string }[] =>
  TAB_ORDER.filter((v) => !daily || v !== 'me').map((value) => ({ value, label: t.account.rankings.tabs[value] }));

const boardsOf = (t: Strings): { value: BoardKind; label: string }[] => [
  { value: 'general', label: t.account.rankings.boards.general },
  { value: 'daily', label: t.account.rankings.boards.daily },
];

function Center({ children }: { children: ReactNode }) {
  return <View style={styles.center}>{children}</View>;
}

function Loading() {
  const t = useT();
  return (
    <Center>
      <ActivityIndicator color={C.text} />
      <Text style={styles.muted}>{t.account.ui.loading}</Text>
    </Center>
  );
}

function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useT();
  return (
    <Center>
      <Text style={styles.muted}>{errorMessage(error)}</Text>
      <SmallButton title={t.account.ui.retry} kind="ghost" onPress={onRetry} />
    </Center>
  );
}

/** Fila de historial personal: fecha, destruidos (★ si es el mejor), escapados. */
function RunRow({ date, killed, missed, best, last }: { date: number; killed: number; missed: number; best: boolean; last: boolean }) {
  const t = useT();
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Text style={styles.date}>{fmtDate(date)}</Text>
      <Text style={[styles.k, best && styles.gold]}>
        {best ? <Text style={styles.star}>★ </Text> : null}
        {killed}
      </Text>
      <Text style={styles.m}>{t.account.ui.escShort(missed)}</Text>
    </View>
  );
}

/** "Tú": historial del servidor (con sesión) o el local de este dispositivo (invitado). */
function MyHistory({ period, refreshKey }: { period: Period; refreshKey: number }) {
  const r = useT().account.rankings;
  const viewer = useViewer();
  const runs = useMyRuns(period, viewer.loggedIn);

  const local = useMemo(() => {
    if (viewer.loggedIn) return null;
    const from = periodStart(period);
    const list = loadHist().filter((g) => g.d >= from);
    let best: HistEntry | null = null;
    for (const g of list) if (!best || g.k > best.k || (g.k === best.k && g.m < best.m)) best = g;
    return { list, best };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer.loggedIn, period, refreshKey]);

  if (local) {
    return (
      <>
        <Text style={styles.note}>{r.guestNote}</Text>
        {local.list.length === 0 ? (
          <Center>
            <Text style={styles.muted}>{r.noRunsLocal(PERIOD_EMPTY[period])}</Text>
          </Center>
        ) : (
          <View style={styles.list}>
            {local.list.map((g, i) => (
              <RunRow key={g.d + ':' + i} date={g.d} killed={g.k} missed={g.m} best={g === local.best && g.k > 0} last={i === local.list.length - 1} />
            ))}
          </View>
        )}
      </>
    );
  }
  if (runs.isPending) return <Loading />;
  if (runs.isError) return <Failed error={runs.error} onRetry={() => void runs.refetch()} />;
  const list = runs.data.runs;
  if (!list.length)
    return (
      <Center>
        <Text style={styles.muted}>{r.noRunsRanked(PERIOD_EMPTY[period])}</Text>
      </Center>
    );
  return (
    <View style={[styles.list, runs.isPlaceholderData && styles.stale]}>
      {list.map((r, i) => (
        <RunRow key={r.id} date={Date.parse(r.finishedAt)} killed={r.killed} missed={r.missed} best={r.isBest} last={i === list.length - 1} />
      ))}
    </View>
  );
}

/** Mi fila fuera del tope ("#4.500 · Tú"), al final de la última página. */
interface OutOfTop {
  rankText: string;
  killed: number;
  missed: number;
}

/**
 * Ancho de la columna "#": 30 alcanza hasta "100"; "1.000" (histórico) necesita más. Con páginas se
 * mide con el mayor puesto posible del ranking (`maxRank`), para que la columna del nombre no se
 * corra al cambiar de página; sin él (API vieja, reto diario), con los puestos de la lista.
 */
const rankWidth = (entries: LeaderboardEntry[], maxRank?: number) =>
  Math.max(30, ...[...entries.map((e) => e.rank), maxRank ?? 0].map((r) => 9 * fmtInt(r).length + 4));

function Board({
  entries,
  emptyText,
  onUser,
  stale,
  menu,
  outOfTop,
  scrollMark,
  maxRank,
}: {
  entries: LeaderboardEntry[];
  emptyText: string;
  onUser: (u: string) => void;
  stale?: boolean;
  /** Reportar/bloquear: "⋯" al pasar el mouse o toque sostenido en la fila. */
  menu: PlayerMenu;
  outOfTop?: OutOfTop | null;
  /** Para desplazarse hasta mi fila (`useScrollToMe`). */
  scrollMark?: ScrollMark;
  /** Mayor puesto que puede mostrar este ranking (ancho fijo de la columna "#" entre páginas). */
  maxRank?: number;
}) {
  const t = useT();
  const r = t.account.rankings;
  if (!entries.length)
    return (
      <Center>
        <Text style={styles.muted}>{emptyText}</Text>
      </Center>
    );
  const rw = rankWidth(entries, maxRank);
  return (
    <View style={[styles.list, stale && styles.stale]} onLayout={scrollMark?.onList}>
      <View style={[styles.row, styles.head]}>
        <Text style={[styles.rank, { width: rw }, styles.headT]}>#</Text>
        <Text style={[styles.user, styles.headT, styles.flex1]}>{r.colPlayer}</Text>
        <Text style={[styles.k, styles.headT]}>{r.colBlocks}</Text>
        <Text style={[styles.m, styles.headT]}>{r.colEsc}</Text>
      </View>
      {entries.map((e, i) => (
        <Fragment key={e.userId}>
          {e.isMe && scrollMark ? <ScrollMarker key={'mark:' + scrollMark.token} mark={scrollMark} /> : null}
          <PlayerHoverArea
            menu={menu}
            user={e.isMe ? null : e}
            style={[styles.row, e.isMe && styles.rowMe, i === entries.length - 1 && !outOfTop && styles.rowLast]}
          >
            <Text style={[styles.rank, { width: rw }, e.rank <= 3 && styles.gold]}>{fmtInt(e.rank)}</Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t.account.ui.viewProfileOf(e.username)}
              onPress={() => onUser(e.username)}
              style={styles.userBtn}
              hitSlop={4}
              {...(e.isMe ? {} : playerLongPress(menu, e))}
            >
              <View style={styles.userRow}>
                <Text style={[styles.user, e.isMe && styles.me]} numberOfLines={1}>
                  {flag(e.country)} {e.username}
                </Text>
                <TierBadge tier={e.tier} size="sm" />
              </View>
            </Pressable>
            <Text style={styles.k}>{e.killed}</Text>
            <Text style={styles.m}>{e.missed}</Text>
          </PlayerHoverArea>
        </Fragment>
      ))}
      {outOfTop ? (
        <>
          <View style={styles.row}>
            <Text style={[styles.rank, { width: rw }, styles.gap]}>…</Text>
          </View>
          {scrollMark ? <ScrollMarker key={'mark:' + scrollMark.token} mark={scrollMark} /> : null}
          <View
            style={[styles.row, styles.rowMe, styles.rowLast]}
            accessible
            accessibilityLabel={r.outOfTopA11y(outOfTop.rankText, outOfTop.killed, outOfTop.missed)}
          >
            <Text style={[styles.user, styles.me, styles.flex1]} numberOfLines={1}>
              {r.outOfTop(outOfTop.rankText)}
            </Text>
            <Text style={styles.k}>{outOfTop.killed}</Text>
            <Text style={styles.m}>{outOfTop.missed}</Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

/** "Anterior" · "2 / 4" · "Siguiente". */
function Pager({ state, onPage }: { state: PagerState; onPage: (p: number) => void }) {
  const r = useT().account.rankings;
  if (!state.show) return null;
  return (
    <View style={styles.pager}>
      <SmallButton
        title={r.prev}
        kind="ghost"
        disabled={!state.canPrev}
        onPress={() => onPage(state.page - 1)}
        accessibilityLabel={r.prevA11y}
      />
      <Text style={styles.pagerT} accessibilityLabel={r.pageA11y(state.page, state.pages)}>
        {state.page} / {state.pages}
      </Text>
      <SmallButton
        title={r.next}
        kind="ghost"
        disabled={!state.canNext}
        onPress={() => onPage(state.page + 1)}
        accessibilityLabel={r.nextA11y}
      />
    </View>
  );
}

// ---- Desplazarse hasta mi fila al abrir una página (provisorio: todo está aquí, fácil de quitar) ----

interface ScrollMark {
  /** Cambia con cada página nueva: el marcador se vuelve a montar y avisa su posición. */
  token: string;
  onList: (e: LayoutChangeEvent) => void;
  onMe: (token: string, y: number) => void;
}

/** Marca sin alto justo antes de mi fila: su `y` es la de la fila dentro de la lista. */
function ScrollMarker({ mark }: { mark: ScrollMark }) {
  return <View style={styles.marker} onLayout={(e) => mark.onMe(mark.token, e.nativeEvent.layout.y)} />;
}

/**
 * Con cada página nueva (`token`), si trae mi fila se desplaza hasta ella; si no, y la eligió el
 * jugador con "Anterior"/"Siguiente", vuelve arriba. `token` null = todavía no hay datos nuevos.
 */
function useScrollToMe(scrollRef: RefObject<ScrollViewInstance | null>, token: string | null, hasMe: boolean, userPage: boolean): ScrollMark {
  const pos = useRef<{ list: number | null; me: { token: string; y: number } | null; pending: string | null }>({ list: null, me: null, pending: null });
  const tryScroll = useCallback(() => {
    const p = pos.current;
    if (!p.pending || p.list == null || p.me?.token !== p.pending) return;
    p.pending = null;
    scrollRef.current?.scrollTo({ y: Math.max(0, p.list + p.me.y - 120), animated: false });
  }, [scrollRef]);
  useEffect(() => {
    if (!token) return;
    if (hasMe) {
      pos.current.pending = token;
      tryScroll();
    } else {
      pos.current.pending = null;
      if (userPage) scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  const onList = useCallback(
    (e: LayoutChangeEvent) => {
      pos.current.list = e.nativeEvent.layout.y;
      tryScroll();
    },
    [tryScroll],
  );
  const onMe = useCallback(
    (t: string, y: number) => {
      pos.current.me = { token: t, y };
      tryScroll();
    },
    [tryScroll],
  );
  return useMemo(() => ({ token: token ?? '', onList, onMe }), [token, onList, onMe]);
}

/** Lo que necesita la fila fija: mi posición (o null) y el total del ranking. */
interface MeData {
  me?: { rank: number; killed: number; missed: number } | null;
  total: number;
}

/** Fila fija abajo con mi posición. */
function MeRow({
  data,
  loggedIn,
  onLogin,
  noScoreText,
}: {
  data: MeData | undefined;
  loggedIn: boolean;
  onLogin: () => void;
  /** "Sin puntaje en los últimos 7 días.", "Todavía no juegas el reto de hoy." */
  noScoreText: string;
}) {
  const t = useT();
  const r = t.account.rankings;
  if (!loggedIn) {
    return (
      <View style={styles.meRow}>
        <Text style={[styles.meT, styles.flex1]}>{r.loginToRank}</Text>
        <SmallButton title={r.signIn} onPress={onLogin} />
      </View>
    );
  }
  if (!data) return null;
  return (
    <View style={styles.meRow} accessibilityLabel={r.myPos}>
      <Text style={styles.meCap}>{r.myPos}</Text>
      {data.me ? (
        <>
          <Text style={styles.meRank}>{rankText(data.me.rank)}</Text>
          <Text style={[styles.meT, styles.flex1]}>{r.ofTotal(fmtInt(data.total))}</Text>
          <Text style={styles.k}>{data.me.killed}</Text>
          <Text style={styles.m}>{t.account.ui.escShort(data.me.missed)}</Text>
        </>
      ) : (
        <Text style={[styles.meT, styles.flex1]}>{noScoreText}</Text>
      )}
    </View>
  );
}

export function RankingsScreen() {
  const t = useT();
  const r = t.account.rankings;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const viewer = useViewer();
  const menu = usePlayerMenu();
  const [tab, setTab] = useState<Tab>('world');
  const [period, setPeriod] = useState<Period>('week');
  const [kind, setKind] = useState<BoardKind>('general');
  const today = useToday();

  // El reto diario se presenta desde la 2.ª visita o la 3.ª partida (la 1.ª es solo para jugar).
  // Una vez desbloqueado queda así en el dispositivo; una visita nueva con la pantalla abierta también cuenta.
  const [visits, setVisits] = useState(() => {
    registerVisit();
    return visitCount();
  });
  useEffect(() => onNewVisit(() => setVisits(visitCount())), []);
  const localStats = useLocalStats();
  const remembered = useUnlockRemembered();
  const showDaily = dailyVisible({ accounts: features.accounts, visits, runs: playedRuns(localStats.runs, viewer.user), remembered });
  const daily = showDaily && kind === 'daily';
  const pickKind = (k: BoardKind) => {
    setKind(k);
    if (k === 'daily' && tab === 'me') setTab('world');
  };

  const myCountry = viewer.loggedIn ? (viewer.user?.country ?? null) : browserCountry();
  const scope: Scope = tab === 'me' ? 'world' : tab;
  const needsCountry = scope === 'country' && !myCountry;
  const needsLogin = scope === 'friends' && !viewer.loggedIn;
  const canFetch = !needsCountry && !needsLogin;
  const lbCountry = scope === 'country' ? myCountry : null;
  // Página elegida con "Anterior"/"Siguiente" (null = la mía, around=me). Vale solo para el ranking
  // en que se eligió: al cambiar pestaña, período, tipo o país se vuelve a abrir en la mía.
  const ctx = [tab, period, kind, lbCountry].join('|');
  const [picked, setPicked] = useState<{ ctx: string; page: number } | null>(null);
  const page = picked?.ctx === ctx ? picked.page : null;
  const general = useLeaderboard(scope, period, lbCountry, page, !daily && tab !== 'me' && canFetch);
  const dailyLb = useDailyLeaderboard(today, scope, scope === 'country' ? myCountry : null, daily && canFetch);
  const lb = daily ? dailyLb : general;
  // Sin los datos provisorios (los del filtro anterior), para no mostrar sus números de página.
  const pg = pager(general.isPlaceholderData ? undefined : general.data, daily);
  const gData = general.data;
  // Mayor puesto del ranking paginado: min(total, tope) o, en amigos, el total.
  const maxRank = gData?.visibleTotal ?? (gData?.cap != null ? Math.min(gData.cap, gData.total) : undefined);
  const asOf = showAsOf(general.data, daily);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const gd = !daily && general.isSuccess && !general.isPlaceholderData ? general.data : null;
  const meShown = !!gd && (gd.entries.some((e) => e.isMe) || !!pg.outOfTop);
  const scrollMark = useScrollToMe(scrollRef, gd && typeof gd.page === 'number' ? `${ctx}|${gd.page}` : null, meShown, page != null);
  const todayInfo = useMemo(() => dailyInfo(today), [today, t]); // t: el título va en el idioma actual

  // Al volver a la pestaña se relee el historial local (los datos del servidor se invalidan al
  // terminar cada partida).
  const [focusTick, setFocusTick] = useState(0);
  useFocusEffect(useCallback(() => setFocusTick((t) => t + 1), []));

  const openUser = (u: string) => router.push({ pathname: '/u/[username]', params: { username: u } });
  const goProfile = () => router.navigate('/perfil');

  const emptyText = daily ? r.emptyDaily : r.empty(PERIOD_EMPTY[period]);
  const noScoreText = daily ? r.noScoreDaily : r.noScore(PERIOD_EMPTY[period]);

  let body: ReactNode;
  if (tab === 'me' && !daily) body = <MyHistory period={period} refreshKey={focusTick} />;
  else if (needsLogin)
    body = (
      <Center>
        <Text style={styles.muted}>{r.friendsLogin}</Text>
        <LoginOptions />
      </Center>
    );
  else if (needsCountry)
    body = (
      <Center>
        <Text style={styles.muted}>
          {viewer.loggedIn ? r.pickCountry : r.noCountry}
        </Text>
        {viewer.loggedIn ? <SmallButton title={r.goProfile} kind="ghost" onPress={goProfile} /> : null}
      </Center>
    );
  else if (lb.isPending) body = <Loading />;
  else if (lb.isError) body = <Failed error={lb.error} onRetry={() => void lb.refetch()} />;
  else
    body = (
      <>
        {scope === 'friends' && lb.data.total <= 1 ? (
          <Text style={styles.note}>{r.followHint}</Text>
        ) : null}
        {asOf ? <Text style={styles.note}>{r.asOf}</Text> : null}
        <Board
          entries={lb.data.entries}
          emptyText={emptyText}
          onUser={openUser}
          stale={lb.isPlaceholderData}
          menu={menu}
          outOfTop={!daily && pg.outOfTop && general.data?.me ? { ...pg.outOfTop, killed: general.data.me.killed, missed: general.data.me.missed } : null}
          scrollMark={daily ? undefined : scrollMark}
          maxRank={daily ? undefined : maxRank}
        />
        <Pager state={pg} onPage={(p) => setPicked({ ctx, page: p })} />
      </>
    );

  const showMeRow = (daily || tab !== 'me') && !needsLogin && !needsCountry && (lb.isSuccess || !viewer.loggedIn);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: tabSpace }]}>
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">
          {r.title}
        </Text>
        {showDaily ? <Segmented label={r.kindLabel} chips options={boardsOf(t)} value={kind} onChange={pickKind} /> : null}
        <Segmented label={r.scopeLabel} options={tabsOf(t, daily)} value={tab} onChange={setTab} />
        {daily ? (
          <Text style={styles.sub}>
            {r.dailyLine(todayInfo.number, todayLine(todayInfo.title))}
          </Text>
        ) : (
          <Segmented label={r.periodLabel} chips options={PERIODS} value={period} onChange={setPeriod} />
        )}
        {scope === 'country' && myCountry && (daily || tab !== 'me') ? (
          <Text style={styles.sub}>
            {flag(myCountry)} {countryName(myCountry)}
            {viewer.loggedIn ? '' : r.byBrowser}
          </Text>
        ) : null}
      </View>
      <ScrollView ref={scrollRef} style={styles.flex1} contentContainerStyle={styles.content}>
        {body}
      </ScrollView>
      {showMeRow ? <MeRow data={lb.data} loggedIn={viewer.loggedIn} onLogin={goProfile} noScoreText={noScoreText} /> : null}
      {menu.node}
    </View>
  );
}

const styles = StyleSheet.create({
  // datos del filtro anterior mientras llegan los nuevos
  stale: { opacity: 0.45 },
  screen: { flex: 1, backgroundColor: C.bg },
  flex1: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, gap: 10, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { color: C.text, fontSize: 28, fontWeight: '800' },
  sub: { color: C.text, opacity: 0.75, fontSize: 14, textAlign: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 10, width: '100%', maxWidth: 520, alignSelf: 'center' },
  center: { alignItems: 'center', gap: 12, paddingVertical: 32, paddingHorizontal: 8 },
  muted: { color: C.text, opacity: 0.65, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  note: { color: C.text, opacity: 0.55, fontSize: 13, textAlign: 'center' },
  list: { backgroundColor: C.panel, borderRadius: 12, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.rowBorder,
  },
  head: { paddingVertical: 7 },
  headT: { fontSize: 11, opacity: 0.55, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  rowLast: { borderBottomWidth: 0 },
  rowMe: { backgroundColor: C.accentSoft },
  rank: { width: 30, color: C.text, opacity: 0.8, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  userBtn: { flex: 1, minWidth: 0 },
  // nombre + insignia: el nombre se corta antes que la insignia
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  // minWidth 0: en la web el nombre largo se corta con "…" en vez de empujar la insignia
  user: { flexShrink: 1, minWidth: 0, color: C.text, fontSize: 15, fontWeight: '600' },
  me: { color: C.accent },
  date: { flex: 1, color: C.text, opacity: 0.7, fontSize: 14, fontVariant: ['tabular-nums'] },
  k: { color: C.text, fontSize: 17, fontWeight: '800', minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  m: { color: C.text, opacity: 0.5, fontSize: 12, minWidth: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  gold: { color: C.gold, opacity: 1 },
  star: { fontSize: 12 },
  meRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: C.panel,
    borderTopWidth: 1,
    borderTopColor: C.accent,
  },
  meCap: { color: C.accent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  meRank: { color: C.accent, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  meT: { color: C.text, opacity: 0.8, fontSize: 14 },
  gap: { opacity: 0.5 },
  marker: { height: 0 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  pagerT: { color: C.text, opacity: 0.75, fontSize: 14, minWidth: 48, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
