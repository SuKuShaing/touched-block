import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASE_LIVES, MAX_LIVES_CAP, tierRefForTicks } from '@tb/engine';
import { errorMessage, isApiError, localizeServerText } from '@/api/client';
import { checkUsername, deleteAccount, fetchMe, follow, logout, searchUsers, setInviter, unblockUser, unfollow, updateMe } from '@/api/endpoints';
import { useApiFeatures, useBlocks, useFollowing, useInvalidate, useMeRefresh, useViewer } from '@/api/hooks';
import type { CheckUsername, Me, SearchUser } from '@/api/types';
import { ConfirmModal } from '@/components/ConfirmModal';
import { notifyShare } from '@/components/EndPanel';
import { Hint, SmallButton, TextField } from '@/components/form';
import { Segmented } from '@/components/Segmented';
import { showsSilentTip, silentTip } from '@/components/silentTip';
import { Hearts } from '@/components/Hud';
import { InstallRow } from '@/components/InstallCard';
import { LegalLinks } from '@/components/LegalLinks';
import { LoginOptions } from '@/components/LoginOptions';
import { ProfileName } from '@/components/ProfileName';
import { BADGE_PX, TierBadge } from '@/components/TierBadge';
import { toast } from '@/components/Toast';
import { GhostButton, RecordPill } from '@/components/ui';
import { features } from '@/config';
import { type Lang, LANGS, intlLocale, setLang, useLang, useT } from '@/i18n';
import { useActiveCosmetics } from '@/cosmetics/active';
import { tierName, tierStepOf } from '@/cosmetics/tiers';
import { countryName, flag, sortedCountries } from '@/lib/countries';
import { loadBest, loadHist } from '@/lib/history';
import { REPORT_REVIEW_HOURS, moderationSoon, moderationUnavailable } from '@/lib/moderation';
import { levelFor, xpOf } from '@/lib/level';
import { useLocalStats } from '@/lib/stats';
import { replayView } from '@/lib/onboarding';
import { updateSettings, useSettings } from '@/lib/settings';
import { SITE_URL, inviteText } from '@/lib/shareText';
import { useTabBarSpace } from '@/lib/tabBar';
import { SEARCH_LIMIT, matchRange, searchKey } from '@/lib/userSearch';
import { fx } from '@/platform/fx';
import { share } from '@/platform/share';
import { C } from '@/theme';

/** Bloque con título dentro del perfil. */
export function ProfileSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const normUsername = (v: string) => v.trim().replace(/^@/, '').toLowerCase();
const fmtDay = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return iso.slice(0, 10);
  }
};

/** Debounce simple para búsquedas y verificaciones en vivo. */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// ---------------------------------------------------------------- usuario

function UsernameEditor({ me }: { me: Me }) {
  const t = useT();
  const p = t.account.profile;
  const [value, setValue] = useState(me.username);
  const [check, setCheck] = useState<{ for: string; res: CheckUsername | null; err?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const norm = normUsername(value);
  const deb = useDebounced(norm, 400);
  const changed = norm !== me.username;

  useEffect(() => setValue(me.username), [me.username]);

  useEffect(() => {
    if (!deb || deb === me.username) {
      setCheck(null);
      return;
    }
    const ctrl = new AbortController();
    checkUsername(deb, ctrl.signal).then(
      (res) => setCheck({ for: deb, res }),
      (e: unknown) => {
        if (!ctrl.signal.aborted) setCheck({ for: deb, res: null, err: errorMessage(e) });
      },
    );
    return () => ctrl.abort();
  }, [deb, me.username]);

  const current = check && check.for === norm ? check : null;
  const ok = !!current?.res?.valid && !!current.res.available;
  const save = async () => {
    setSaving(true);
    setErr(null);
    try {
      await updateMe({ username: norm });
      toast(p.usernameSaved);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  let status: ReactNode = null;
  if (changed && norm) {
    if (!current) status = <Hint>{p.checking}</Hint>;
    else if (current.err) status = <Hint tone="bad">{current.err}</Hint>;
    else if (ok) status = <Hint tone="ok">{p.available(current.res!.username)}</Hint>;
    else status = <Hint tone="bad">{localizeServerText(current.res?.message) ?? p.unavailable}</Hint>;
  }

  return (
    <View style={styles.stack}>
      <View style={styles.inline}>
        <TextField
          prefix="@"
          value={value}
          onChangeText={(t) => {
            setValue(t);
            setErr(null);
          }}
          maxLength={21}
          accessibilityLabel={p.usernameA11y}
          onSubmitEditing={() => ok && void save()}
        />
        <SmallButton title={p.save} onPress={save} disabled={!changed || !ok} busy={saving} />
      </View>
      {status}
      {err ? <Hint tone="bad">{err}</Hint> : null}
      <Hint>{p.usernameRules}</Hint>
    </View>
  );
}

// ---------------------------------------------------------------- país

function CountryPicker({ me }: { me: Me }) {
  const t = useT();
  const p = t.account.profile;
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const all = useMemo(() => sortedCountries(lang), [lang]);
  const f = filter
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  const list = f
    ? all.filter(
        (c) =>
          c.code.toLowerCase() === f ||
          c.name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .includes(f),
      )
    : all;
  const lockedUntil = me.nextCountryChangeAt && Date.parse(me.nextCountryChangeAt) > Date.now() ? me.nextCountryChangeAt : null;

  const pick = async (code: string) => {
    setOpen(false);
    if (code === me.country) return;
    setSaving(true);
    setErr(null);
    try {
      await updateMe({ country: code });
      toast(p.countryToast(countryName(code)));
    } catch (e) {
      const next = isApiError(e) && typeof e.body.nextCountryChangeAt === 'string' ? e.body.nextCountryChangeAt : null;
      setErr(errorMessage(e) + (next ? p.countryNextErr(fmtDay(next)) : ''));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.stack}>
      <View style={styles.inline}>
        <Text style={[styles.value, styles.flex1]}>{me.country ? `${flag(me.country)} ${countryName(me.country)}` : p.noCountry}</Text>
        <SmallButton title={p.change} kind="ghost" onPress={() => setOpen(true)} disabled={!!lockedUntil} busy={saving} />
      </View>
      {err ? <Hint tone="bad">{err}</Hint> : null}
      <Hint>
        {lockedUntil
          ? p.countryLocked(fmtDay(lockedUntil))
          : p.countryHint}
      </Hint>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel={t.account.ui.close} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{p.pickCountry}</Text>
            <View style={styles.inline}>
              <TextField value={filter} onChangeText={setFilter} placeholder={p.searchCountry} accessibilityLabel={p.searchCountry} autoFocus />
            </View>
            <FlatList
              data={list}
              keyExtractor={(c) => c.code}
              style={styles.sheetList}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void pick(item.code)}
                  style={({ pressed }) => [styles.countryRow, item.code === me.country && styles.countryOn, pressed && styles.pressed]}
                >
                  <Text style={styles.countryT}>
                    {flag(item.code)} {item.name}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.muted}>{p.noCountries}</Text>}
            />
            <SmallButton title={t.account.ui.cancel} kind="ghost" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------------------------------------------------------------- quién te invitó

/** "@usuario" con la parte que calza con la búsqueda resaltada. */
function MatchedName({ username, query }: { username: string; query: string }) {
  const r = matchRange(username, query);
  if (!r) return <>@{username}</>;
  return (
    <>
      @{username.slice(0, r[0])}
      <Text style={styles.match}>{username.slice(r[0], r[1])}</Text>
      {username.slice(r[1])}
    </>
  );
}

/**
 * Búsqueda en vivo (con debounce) contra GET /users/search: el texto puede calzar en
 * cualquier parte del usuario y la API pone primero los que empiezan con él.
 * `results` es null mientras no hay nada escrito.
 */
function useUserSearch(text: string, excludeId: string) {
  const key = searchKey(text);
  const deb = useDebounced(key, 250);
  const [state, setState] = useState<{ key: string; users: SearchUser[]; full: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!deb) {
      setState(null);
      setErr(null);
      return;
    }
    const ctrl = new AbortController();
    searchUsers(deb, ctrl.signal).then(
      (r) => {
        setState({ key: deb, users: r.users.filter((u) => u.id !== excludeId), full: r.users.length >= SEARCH_LIMIT });
        setErr(null);
      },
      (e: unknown) => !ctrl.signal.aborted && setErr(errorMessage(e)),
    );
    return () => ctrl.abort();
  }, [deb, excludeId]);

  const results = key && state ? state.users : null;
  // buscando: lo escrito todavía no tiene respuesta
  const pending = !!key && !err && state?.key !== key;
  const setResults = (fn: (us: SearchUser[]) => SearchUser[]) => setState((s) => (s ? { ...s, users: fn(s.users) } : s));
  return { key, results, pending, err, setResults, more: !!state?.full };
}

function InviterEditor({ me }: { me: Me }) {
  const t = useT();
  const p = t.account.profile;
  const router = useRouter();
  const [value, setValue] = useState('');
  const [picked, setPicked] = useState<SearchUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const invalidate = useInvalidate();
  const search = useUserSearch(value, me.id);

  const save = async () => {
    if (!picked) return;
    setSaving(true);
    setErr(null);
    try {
      const r = await setInviter(picked.username);
      setDone(p.inviterDone(r.inviter.username));
      setPicked(null);
      await fetchMe().catch(() => {});
      invalidate('following', 'lb', 'profile');
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (me.invitedBy) {
    return (
      <View style={styles.stack}>
        {done ? <Hint tone="ok">{done}</Hint> : null}
        <Text style={styles.value}>
          {p.invitedBy}{' '}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/u/[username]', params: { username: me.invitedBy!.username } })}
          >
            @{me.invitedBy.username}
          </Text>
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.stack}>
      <Hint>{p.inviterHint}</Hint>
      <View style={styles.inline}>
        <TextField
          prefix="🔍"
          value={value}
          onChangeText={setValue}
          placeholder={p.inviterPlaceholder}
          maxLength={40}
          accessibilityLabel={p.inviterSearchA11y}
        />
      </View>
      {search.err ? <Hint tone="bad">{search.err}</Hint> : null}
      {search.pending && !search.results ? <Hint>{t.account.ui.searching}</Hint> : null}
      {search.results ? (
        search.results.length ? (
          <>
            <View style={[styles.userList, search.pending && styles.stale]}>
              {search.results.map((u) => (
                <Pressable
                  key={u.id}
                  accessibilityRole="button"
                  accessibilityLabel={p.pickInviterA11y(u.username)}
                  onPress={() => {
                    setErr(null);
                    setPicked(u);
                  }}
                  style={({ pressed }) => [styles.userRow, pressed && styles.pressed]}
                >
                  <Text style={[styles.userT, styles.flex1]} numberOfLines={1}>
                    {flag(u.country)} <MatchedName username={u.username} query={search.key} />
                  </Text>
                  <Text style={styles.pickT}>{p.pick}</Text>
                </Pressable>
              ))}
            </View>
            {search.more ? <Hint>{p.moreUsers}</Hint> : null}
          </>
        ) : search.pending ? (
          <Hint>{t.account.ui.searching}</Hint>
        ) : (
          <Hint>{p.noUsers(value.trim())}</Hint>
        )
      ) : null}
      <ConfirmModal
        visible={!!picked}
        title={picked ? p.inviterConfirmTitle(picked.username) : ''}
        message={p.inviterConfirmMsg}
        confirmText={p.inviterConfirmOk}
        busy={saving}
        error={err}
        onConfirm={() => void save()}
        onCancel={() => setPicked(null)}
      />
    </View>
  );
}

// ---------------------------------------------------------------- invitar

function InviteBox({ me }: { me: Me }) {
  const p = useT().account.profile;
  const copy = async () => {
    const ok = await share.copyText('@' + me.username);
    toast(ok ? p.copied : p.copyFail);
  };
  const invite = async () => notifyShare(await share.shareText(inviteText(me.username), SITE_URL));
  return (
    <View style={styles.stack}>
      <View style={styles.heartsRow}>
        <Hearts lives={me.maxLives} max={MAX_LIVES_CAP} size={24} />
      </View>
      <Text style={[styles.value, styles.centerT]}>
        {p.heartsLine(me.maxLives, me.invitedCount)}
      </Text>
      <Hint>{p.heartsHint(BASE_LIVES, MAX_LIVES_CAP)}</Hint>
      <View style={styles.inviteUser}>
        <Text style={styles.value}>
          {p.inviteUser}
          <Text style={styles.strong}>@{me.username}</Text>
        </Text>
      </View>
      <View style={styles.inlineCenter}>
        <SmallButton title={p.copyUser} kind="ghost" onPress={copy} />
        <SmallButton title={p.inviteFriends} onPress={invite} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- seguir

function UserRow({
  user,
  query = '',
  following,
  onToggle,
  busy,
}: {
  user: { id: string; username: string; country: string | null };
  query?: string;
  following: boolean;
  onToggle: () => void;
  busy: boolean;
}) {
  const t = useT();
  const router = useRouter();
  return (
    <View style={styles.userRow}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t.account.ui.viewProfileOf(user.username)}
        style={styles.flex1}
        onPress={() => router.push({ pathname: '/u/[username]', params: { username: user.username } })}
      >
        <Text style={styles.userT} numberOfLines={1}>
          {flag(user.country)} <MatchedName username={user.username} query={query} />
        </Text>
      </Pressable>
      <SmallButton
        title={following ? t.account.ui.following : t.account.ui.follow}
        kind={following ? 'ghost' : 'primary'}
        accessibilityLabel={following ? t.account.ui.unfollowA11y(user.username) : t.account.ui.followA11y(user.username)}
        onPress={onToggle}
        busy={busy}
      />
    </View>
  );
}

function Follows({ me }: { me: Me }) {
  const t = useT();
  const p = t.account.profile;
  const [q, setQ] = useState('');
  const search = useUserSearch(q, me.id);
  const results = search.results;
  const [busyId, setBusyId] = useState<string | null>(null);
  const following = useFollowing();
  const invalidate = useInvalidate();
  const followingIds = new Set(following.data?.users.map((u) => u.id) ?? []);

  const toggle = async (u: { id: string }, isF: boolean) => {
    setBusyId(u.id);
    try {
      if (isF) await unfollow(u.id);
      else await follow(u.id);
      search.setResults((rs) => rs.map((r) => (r.id === u.id ? { ...r, isFollowing: !isF } : r)));
      invalidate('following', 'lb', 'profile', 'me', 'missions');
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={styles.stack}>
      <View style={styles.inline}>
        <TextField prefix="🔍" value={q} onChangeText={setQ} placeholder={p.searchUser} accessibilityLabel={p.searchUser} maxLength={40} />
      </View>
      {search.err ? <Hint tone="bad">{search.err}</Hint> : null}
      {search.pending && !results ? <Hint>{t.account.ui.searching}</Hint> : null}
      {results ? (
        results.length ? (
          <View style={[styles.userList, search.pending && styles.stale]}>
            {results.map((u) => {
              const isF = u.isFollowing ?? followingIds.has(u.id);
              return (
                <UserRow
                  key={u.id}
                  user={u}
                  query={search.key}
                  following={isF}
                  busy={busyId === u.id}
                  onToggle={() => void toggle(u, isF)}
                />
              );
            })}
          </View>
        ) : (
          search.pending ? (
            <Hint>{t.account.ui.searching}</Hint>
          ) : (
            <Hint>{p.noUsers(q.trim())}</Hint>
          )
        )
      ) : null}

      <Text style={styles.subTitle}>{p.followingTitle}{following.data ? ` (${following.data.users.length})` : ''}</Text>
      {following.isPending ? (
        <ActivityIndicator color={C.text} />
      ) : following.isError ? (
        <Hint tone="bad">{errorMessage(following.error)}</Hint>
      ) : following.data.users.length === 0 ? (
        <Hint>{p.noFollowing}</Hint>
      ) : (
        <View style={styles.userList}>
          {following.data.users.map((u) => (
            <UserRow key={u.id} user={u} following busy={busyId === u.id} onToggle={() => void toggle(u, true)} />
          ))}
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- bloqueados

/** Jugadores que bloqueé, con "Desbloquear", y cómo reportar o bloquear (guía 1.2 de Apple). */
function Blocked() {
  const t = useT();
  const router = useRouter();
  const blocks = useBlocks();
  const invalidate = useInvalidate();
  // varias filas pueden estar desbloqueándose a la vez: cada una lleva su propio "ocupado"
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());

  const unblock = async (u: { id: string; username: string }) => {
    if (busyIds.has(u.id)) return;
    setBusyIds((prev) => new Set(prev).add(u.id));
    try {
      await unblockUser(u.username);
      invalidate('blocks', 'lb', 'dailyLb', 'following', 'profile', 'search', 'me');
      toast(t.account.ui.unblocked(u.username));
    } catch (e) {
      toast(moderationUnavailable(e) ? moderationSoon() : errorMessage(e));
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(u.id);
        return next;
      });
    }
  };

  return (
    <View style={styles.stack}>
      {blocks.isPending ? (
        <ActivityIndicator color={C.text} />
      ) : blocks.isError ? (
        <Hint tone="bad">{moderationUnavailable(blocks.error) ? moderationSoon() : errorMessage(blocks.error)}</Hint>
      ) : blocks.data.users.length === 0 ? (
        <Hint>{t.account.profile.noBlocked}</Hint>
      ) : (
        <View style={styles.userList}>
          {blocks.data.users.map((u) => (
            <View key={u.id} style={styles.userRow}>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={t.account.ui.viewProfileOf(u.username)}
                style={styles.flex1}
                onPress={() => router.push({ pathname: '/u/[username]', params: { username: u.username } })}
              >
                <Text style={styles.userT} numberOfLines={1}>
                  {flag(u.country)} @{u.username}
                </Text>
              </Pressable>
              <SmallButton
                title={t.account.ui.unblock}
                kind="ghost"
                accessibilityLabel={t.account.ui.unblockA11y(u.username)}
                busy={busyIds.has(u.id)}
                onPress={() => void unblock(u)}
              />
            </View>
          ))}
        </View>
      )}
      <Hint>{t.account.profile.blockedHint(REPORT_REVIEW_HOURS)}</Hint>
    </View>
  );
}

// ---------------------------------------------------------------- en este dispositivo

function SettingSwitch({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.setRow}>
      <Text style={[styles.value, styles.flex1]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: C.barBg, true: C.accent }}
        thumbColor={C.text}
        // react-native-web usa su propio color (verde azulado) para el botón encendido
        {...({ activeThumbColor: C.text } as object)}
      />
    </View>
  );
}

/**
 * Fila de la Colección con la insignia y el nivel. La insignia es la pública: con sesión la de la
 * cuenta (`Me.tier`); sin sesión, la de este dispositivo. El nivel es el de la Colección de este
 * dispositivo (el máximo entre lo local y la cuenta).
 */
function CollectionRow({ onPress }: { onPress: () => void }) {
  const p = useT().account.profile;
  const viewer = useViewer();
  const local = useLocalStats();
  const { stats } = useActiveCosmetics();
  const tier = features.accounts && viewer.user ? (viewer.user.tier ?? null) : local.runs > 0 ? tierRefForTicks(local.bestTicks) : null;
  const step = tierStepOf(tier);
  const lv = levelFor(xpOf(stats));
  const what = `${step ? tierName(step) : p.noBadge} · ${p.level(lv.level)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.collectionA11y(what)}
      onPress={onPress}
      style={({ pressed }) => [styles.setRow, styles.linkRow, pressed && styles.pressed]}
    >
      {step ? <TierBadge tier={step} size="md" /> : <View style={styles.noBadge} />}
      <View style={styles.flex1}>
        <Text style={styles.value}>{p.collection}</Text>
        <Text style={styles.collSub}>{what}</Text>
        <View style={styles.lvBar}>
          <View style={[styles.lvFill, { width: `${Math.max(0, Math.min(1, lv.progress)) * 100}%` }]} />
        </View>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

/** Sonido, vibración, Colección e instalar: ajustes que valen solo en este dispositivo. */
/** Idioma del juego: cada opción con su nombre en su propio idioma; cambia toda la interfaz al instante. */
function LanguageSetting() {
  const t = useT();
  const lang = useLang();
  const options = LANGS.map((value) => ({ value, label: t.common.langName[value] }));
  return (
    <View style={styles.setRow}>
      <Text style={styles.value}>{t.common.langLabel}</Text>
      <View style={styles.flex1}>
        <Segmented<Lang> label={t.common.langLabel} options={options} value={lang} onChange={setLang} />
      </View>
    </View>
  );
}

/** Idioma, sonido, vibración, Colección e instalar: ajustes que valen solo en este dispositivo. */
function DeviceSettings() {
  const p = useT().account.profile;
  const router = useRouter();
  const { sound, haptics } = useSettings();
  return (
    <View style={styles.stack}>
      <LanguageSetting />
      <SettingSwitch
        label={p.sound}
        value={sound}
        onChange={(v) => {
          updateSettings({ sound: v });
          if (v) {
            fx.beep(660, 0.08, 'triangle', 0.06);
            silentTip();
          }
        }}
      />
      {sound && showsSilentTip() ? <Hint>{p.silentTip}</Hint> : null}
      <SettingSwitch
        label={p.vibration}
        value={haptics}
        onChange={(v) => {
          updateSettings({ haptics: v });
          if (v) fx.buzz(30);
        }}
      />
      {/* con cuentas la Colección es una pestaña; sin API (sin barra) se llega desde aquí */}
      {features.accounts ? null : <CollectionRow onPress={() => router.push('/coleccion')} />}
      <InstallRow />
    </View>
  );
}

// ---------------------------------------------------------------- pantalla

/**
 * Perfil. Para invitados: login y datos locales. Con sesión: usuario, país, "¿Quién te
 * invitó?", corazones, invitar, seguir, cerrar sesión y eliminar cuenta. "Ver tutorial de
 * nuevo" está siempre.
 */
export function ProfileScreen() {
  const t = useT();
  const p = t.account.profile;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const viewer = useViewer();
  const qc = useQueryClient();
  const { moderation } = useApiFeatures();
  useMeRefresh();
  const best = loadBest();
  const games = loadHist().length;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const me = viewer.user;

  const doLogout = async () => {
    await logout();
    qc.clear();
    toast(p.loggedOut);
  };
  const doDelete = async () => {
    setDeleting(true);
    setDeleteErr(null);
    try {
      await deleteAccount();
      qc.clear();
      setConfirmDelete(false);
      toast(p.deleted);
    } catch (e) {
      setDeleteErr(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {features.accounts ? null : (
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.account.ui.back} hitSlop={10} onPress={back} style={styles.backBtn}>
            <Text style={styles.backT}>{t.account.ui.backArrow}</Text>
          </Pressable>
        </View>
      )}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom + tabSpace, paddingTop: features.accounts ? 24 : 8 }]}
        keyboardShouldPersistTaps="handled"
      >
        {features.accounts && viewer.loggedIn ? (
          <>
            {/* sin foto (decisión del usuario): solo usuario, insignia y país */}
            {me ? (
              <ProfileName username={me.username} tier={me.tier} fontSize={28} isMe />
            ) : (
              <Text style={styles.title} accessibilityRole="header">
                {p.title}
              </Text>
            )}
            {me?.country ? (
              <Text style={styles.sub}>
                {flag(me.country)} {countryName(me.country)}
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.title} accessibilityRole="header">
            {p.title}
          </Text>
        )}

        {!features.accounts ? (
          <Text style={styles.muted}>{p.guest}</Text>
        ) : !viewer.loggedIn ? (
          <ProfileSection title={p.sections.account}>
            <Text style={styles.muted}>{p.guestLogin}</Text>
            <LoginOptions />
          </ProfileSection>
        ) : !me ? (
          <ActivityIndicator color={C.text} />
        ) : (
          <>
            <ProfileSection title={p.sections.username}>
              <UsernameEditor me={me} />
            </ProfileSection>
            <ProfileSection title={p.sections.country}>
              <CountryPicker me={me} />
            </ProfileSection>
            <ProfileSection title={p.sections.inviter}>
              <InviterEditor me={me} />
            </ProfileSection>
            <ProfileSection title={p.sections.invite}>
              <InviteBox me={me} />
            </ProfileSection>
            <ProfileSection title={p.sections.follow}>
              <Follows me={me} />
            </ProfileSection>
            {moderation ? (
              <ProfileSection title={p.sections.blocked}>
                <Blocked />
              </ProfileSection>
            ) : null}
          </>
        )}

        <ProfileSection title={p.sections.device}>
          <View style={styles.stats}>
            <RecordPill best={best} />
            <Text style={styles.muted}>
              {p.games(games)}
            </Text>
          </View>
          <DeviceSettings />
        </ProfileSection>

        <ProfileSection title={p.sections.help}>
          {/* si ya vio los dos tutoriales, repasa el completo (básico y luego avanzado); si no, el básico */}
          <GhostButton title={p.replayTutorial} onPress={() => router.push({ pathname: '/como-jugar', params: { nivel: replayView() } })} />
        </ProfileSection>

        {features.accounts && viewer.loggedIn ? (
          <ProfileSection title={p.sections.session}>
            <View style={styles.inlineCenter}>
              <SmallButton title={p.logout} kind="ghost" onPress={() => void doLogout()} />
              <SmallButton title={p.deleteAccount} kind="danger" onPress={() => setConfirmDelete(true)} />
            </View>
          </ProfileSection>
        ) : null}

        <LegalLinks />
      </ScrollView>

      <ConfirmModal
        visible={confirmDelete}
        title={p.deleteTitle}
        message={p.deleteMsg}
        confirmText={p.deleteOk}
        danger
        busy={deleting}
        error={deleteErr}
        onConfirm={() => void doDelete()}
        onCancel={() => {
          setConfirmDelete(false);
          setDeleteErr(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  top: { height: 52, justifyContent: 'center', paddingHorizontal: 12 },
  backBtn: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 6 },
  backT: { color: C.accent, fontSize: 17, fontWeight: '600' },
  content: { alignItems: 'center', gap: 16, paddingHorizontal: 20 },
  title: { color: C.text, fontSize: 28, fontWeight: '800' },
  sub: { color: C.text, opacity: 0.75, fontSize: 15, marginTop: -8 },
  muted: { color: C.text, opacity: 0.65, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  section: { width: '100%', maxWidth: 360, backgroundColor: C.panel, borderRadius: 16, padding: 16, gap: 12, alignItems: 'center' },
  sectionTitle: {
    alignSelf: 'flex-start',
    color: C.text,
    opacity: 0.6,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
  },
  subTitle: { alignSelf: 'flex-start', color: C.text, opacity: 0.8, fontSize: 14, fontWeight: '700', marginTop: 4 },
  stats: { alignItems: 'center', gap: 8 },
  stack: { alignSelf: 'stretch', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineCenter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' },
  flex1: { flex: 1 },
  value: { color: C.text, fontSize: 16 },
  strong: { fontWeight: '800', color: C.accent },
  centerT: { textAlign: 'center' },
  link: { color: C.accent, fontWeight: '700' },
  heartsRow: { alignItems: 'center' },
  inviteUser: { alignItems: 'center', paddingVertical: 4 },
  userList: { backgroundColor: C.bg, borderRadius: 12, overflow: 'hidden' },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 6,
    borderBottomWidth: 1,
    borderBottomColor: C.rowBorder,
  },
  userT: { color: C.text, fontSize: 15, fontWeight: '600' },
  match: { color: C.accent, fontWeight: '800' },
  pickT: { color: C.accent, fontWeight: '700', fontSize: 14, paddingVertical: 10, paddingHorizontal: 8 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: 1, borderTopColor: C.rowBorder, paddingTop: 8 },
  linkRow: { paddingBottom: 2 },
  chevron: { color: C.text, opacity: 0.5, fontSize: 24, lineHeight: 26, paddingHorizontal: 4 },
  // mismo hueco que la insignia "md" (TierBadge), para que la fila no salte al ganar la primera
  noBadge: { width: BADGE_PX.md, height: BADGE_PX.md, borderRadius: BADGE_PX.md / 2, backgroundColor: C.barBg },
  collSub: { color: C.text, opacity: 0.65, fontSize: 13, marginTop: 1 },
  lvBar: { height: 4, borderRadius: 2, backgroundColor: C.barBg, overflow: 'hidden', marginTop: 5, marginBottom: 2 },
  lvFill: { height: '100%', backgroundColor: C.accent },
  stale: { opacity: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  sheet: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '85%',
    backgroundColor: C.panel,
    borderRadius: 18,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: C.panelBorder,
  },
  sheetTitle: { color: C.text, fontSize: 20, fontWeight: '800' },
  sheetList: { flexGrow: 0, maxHeight: 420 },
  countryRow: { paddingVertical: 11, paddingHorizontal: 10, borderRadius: 10 },
  countryOn: { backgroundColor: C.accentSoft },
  countryT: { color: C.text, fontSize: 16 },
  pressed: { opacity: 0.6 },
});
