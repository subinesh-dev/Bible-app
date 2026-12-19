import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { toneFor } from '../../components/Cover';
import { Screen, Status } from '../../components/ui';
import { dayChapters, useApp } from '../../lib/AppState';
import { Chapter, DAY_COUNT, formatDate, gatewayUrl, label, listenSeconds, minutes, segmentCount } from '../../lib/bible';
import { makeStyles, radius, serif, space, useTheme } from '../../lib/theme';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** Subtle palette variation per card index so consecutive chapters of the same book look distinct. */
const CARD_TINTS = ['rgba(255,255,255,0.10)', 'rgba(15,28,45,0.18)', 'rgba(241,209,139,0.14)'];

/** "Genesis 1" → "G", "1 Samuel 2" → "S". */
const bookInitial = (name: string) => (name.replace(/^\d+\s*/, '')[0] ?? '·').toUpperCase();

/** Short duration pill label like Dwell's "6m". */
const shortMins = (seconds: number) => `${Math.max(1, Math.round(seconds / 60))}m`;

export default function Today() {
  const { colors, scheme, setMode } = useTheme();
  const s = useStyles();
  const { day, today, dateOf, goTo, pos, done, active, paused, spoken, error, play, togglePause } = useApp();
  const chs = dayChapters(day);
  const complete = chs.filter(done).length;
  const isToday = day === today;
  const dayMinutes = minutes(chs.reduce((a, c) => a + listenSeconds(c), 0));
  const now = active && spoken ? spoken : null;

  const [dayText, setDayText] = useState(String(day + 1));
  useEffect(() => setDayText(String(day + 1)), [day]);
  const commitDay = () => {
    const n = Number(dayText) - 1;
    if (Number.isInteger(n) && n >= 0 && n < DAY_COUNT) goTo(n);
    else setDayText(String(day + 1));
  };

  const playAll = () => {
    if (now) return togglePause();
    play(chs);
    router.push('/player');
  };

  return (
    <Screen>
      {/* Top bar */}
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={s.tag}>Bible in One Year</Text>
          <Text style={s.title} accessibilityRole="header">
            {greeting()}
          </Text>
        </View>
        <Pressable
          onPress={() => setMode(scheme === 'dark' ? 'light' : 'dark')}
          accessibilityRole="button"
          accessibilityLabel={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          hitSlop={8}
          style={({ pressed }) => [s.roundBtn, { marginRight: space.sm }, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name={scheme === 'dark' ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel="Settings and account"
          hitSlop={8}
          style={({ pressed }) => [s.roundBtn, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="settings-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Day picker, at the top */}
      <View style={s.stepper}>
        <Pressable
          onPress={() => goTo(day - 1)}
          disabled={day === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          hitSlop={8}
          style={({ pressed }) => [s.stepBtn, day === 0 && { opacity: 0.3 }, pressed && day > 0 && { opacity: 0.75 }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>

        <View style={s.calWrap}>
          <View style={s.calRings} pointerEvents="none">
            {[0, 1, 2, 3].map((k) => (
              <View key={k} style={s.calRing} />
            ))}
          </View>
          <View style={s.calCard}>
            <View style={s.calHead}>
              <Text style={s.calHeadText}>{isToday ? 'Day · Today' : 'Day'}</Text>
            </View>
            <View style={s.calBody}>
              <TextInput
                value={dayText}
                onChangeText={setDayText}
                onEndEditing={commitDay}
                onSubmitEditing={commitDay}
                keyboardType="number-pad"
                returnKeyType="done"
                maxLength={3}
                selectTextOnFocus
                accessibilityLabel="Plan day"
                style={s.dayInput}
              />
              <Text style={s.calOf}>of {DAY_COUNT}</Text>
              <Text style={s.stepDate}>{formatDate(dateOf(day))}</Text>
            </View>
            <View style={s.calFoot} />
          </View>
        </View>

        <Pressable
          onPress={() => goTo(day + 1)}
          disabled={day === DAY_COUNT - 1}
          accessibilityRole="button"
          accessibilityLabel="Next day"
          hitSlop={8}
          style={({ pressed }) => [s.stepBtn, day === DAY_COUNT - 1 && { opacity: 0.3 }, pressed && day < DAY_COUNT - 1 && { opacity: 0.75 }]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      </View>
      {!isToday ? (
        <Pressable onPress={() => goTo(today)} accessibilityRole="button" style={s.backToday}>
          <Ionicons name="return-down-back" size={14} color={colors.gold} />
          <Text style={s.backTodayText}>Back to today</Text>
        </Pressable>
      ) : null}

      {/* Listen now: Dwell-style horizontal chapter cards */}
      <View style={s.upNextHead}>
        <Pressable
          onPress={() => router.push('/player')}
          accessibilityRole="button"
          accessibilityLabel="Listen now. Open the player"
          style={({ pressed }) => [s.upNextTitleRow, pressed && { opacity: 0.7 }]}
        >
          <Text style={s.section} accessibilityRole="header">
            Listen now
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={playAll}
          accessibilityRole="button"
          accessibilityLabel={now ? (paused ? 'Resume listening' : 'Pause listening') : `Play all chapters, about ${dayMinutes}`}
          style={({ pressed }) => [s.playAllPill, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name={now && !paused ? 'pause' : 'play'} size={13} color={colors.text} />
          <Text style={s.playAllText}>{now ? (paused ? 'Resume' : 'Pause') : `${complete}/${chs.length} · ${dayMinutes}`}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.carouselWrap}
        contentContainerStyle={s.carousel}
        decelerationRate="fast"
      >
        {chs.map((c: Chapter, i: number) => {
          const p = pos(c);
          const n = segmentCount(c) || 1;
          const pct = Math.min(1, p / n);
          const isDone = done(c);
          const playingThis = active && spoken?.[2] === c[2];
          const durSec = listenSeconds(c);
          const sub = isDone
            ? 'Heard'
            : playingThis
              ? `${paused ? 'Paused' : 'Playing'} · ${Math.round(pct * 100)}%`
              : p
                ? `${Math.round(pct * 100)}% · ≈ ${minutes(durSec * (1 - pct))} left`
                : `≈ ${minutes(durSec)}`;
          const pillLabel = playingThis ? (paused ? 'Resume' : 'Pause') : isDone ? 'Again' : shortMins(durSec);
          const base = toneFor(c[0]);
          const tint = CARD_TINTS[i % CARD_TINTS.length];
          return (
            <Pressable
              key={c[2]}
              onPress={() => router.push('/read')}
              accessibilityRole="button"
              accessibilityLabel={`${label(c)}. Read chapter`}
              style={({ pressed }) => [s.upCard, { backgroundColor: base }, pressed && { transform: [{ scale: 0.985 }] }]}
            >
              {/* Subtle editorial artwork layer */}
              <View style={[s.cardTint, { backgroundColor: tint }]} pointerEvents="none" />
              <View style={[s.cardSheen, { top: i % 2 === 0 ? 54 : 118 }]} pointerEvents="none" />
              <Text
                style={[
                  s.cardWatermark,
                  i % 2 === 1 ? { left: -12, right: undefined, bottom: 26 } : { right: -10, bottom: 18 },
                ]}
                pointerEvents="none"
              >
                {bookInitial(c[0])}
              </Text>
              <LinearGradient
                colors={['rgba(10,16,24,0.18)', 'rgba(10,16,24,0.06)', 'rgba(10,16,24,0.88)']}
                locations={[0, 0.38, 1]}
                style={s.cardScrim}
                pointerEvents="none"
              />

              {/* Top row: book label + Bible Gateway link */}
              <View style={s.cardTop}>
                <Text style={s.cardBook} numberOfLines={1}>
                  {c[0].toUpperCase()}
                </Text>
                <Pressable
                  onPress={() => Linking.openURL(gatewayUrl([c]))}
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${label(c)} in the NKJV on Bible Gateway`}
                  hitSlop={8}
                  style={({ pressed }) => [s.cardLinkBtn, pressed && { opacity: 0.75 }]}
                >
                  <Ionicons name="globe-outline" size={16} color="#f8f2e5" />
                </Pressable>
              </View>

              {/* Bottom overlay: meta, title, Dwell-style play pill + read button */}
              <View style={s.cardBottom}>
                <View style={s.cardKickerRow}>
                  {playingThis && !paused ? <View style={s.liveDot} /> : null}
                  {isDone ? <Ionicons name="checkmark-circle" size={12} color="#9fdcae" /> : null}
                  <Text style={s.cardKicker}>{playingThis ? (paused ? 'Paused' : 'Playing') : isDone ? 'Heard' : isToday ? 'Today' : `Day ${day + 1}`}</Text>
                </View>
                <Text style={s.cardTitle} numberOfLines={2}>
                  {label(c)}
                </Text>
                <Text style={s.cardSub} numberOfLines={1}>
                  {sub}
                </Text>
                <View style={s.cardActions}>
                  <Pressable
                    onPress={() => (playingThis ? togglePause() : play([c]))}
                    accessibilityRole="button"
                    accessibilityLabel={playingThis ? (paused ? `Resume ${label(c)}` : `Pause ${label(c)}`) : `Play ${label(c)}`}
                    hitSlop={6}
                    style={({ pressed }) => [s.cardPlayPill, playingThis && s.cardPlayPillOn, pressed && { opacity: 0.85 }]}
                  >
                    <Ionicons
                      name={playingThis && !paused ? 'pause' : isDone ? 'refresh' : 'play'}
                      size={14}
                      color={playingThis ? '#f8f2e5' : '#16212f'}
                    />
                    <Text style={[s.cardPlayText, playingThis && { color: '#f8f2e5' }]}>{pillLabel}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push('/read')}
                    accessibilityRole="button"
                    accessibilityLabel={`Read ${label(c)}`}
                    hitSlop={6}
                    style={({ pressed }) => [s.cardReadBtn, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons name="book-outline" size={16} color="#f8f2e5" />
                  </Pressable>
                </View>
              </View>

              {p > 0 ? (
                <View style={s.cardTrack}>
                  <View style={[s.cardFill, { width: `${pct * 100}%` }, isDone && { backgroundColor: '#9fdcae' }]} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Status text={error} tone="error" />

      <Text style={s.footer}>
        Read aloud by your phone’s own voice, offline. A chapter counts as heard once it has played to the end. World English
        Bible · public domain.
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  tag: { color: colors.gold, letterSpacing: 1.6, textTransform: 'uppercase', fontSize: 11, fontWeight: '700' },
  title: { color: colors.text, fontFamily: serif, fontSize: 30, lineHeight: 38, marginTop: 2 },
  roundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },

  upNextHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.xl,
    marginBottom: space.md,
  },
  upNextTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  section: { color: colors.text, fontSize: 19, fontWeight: '800' },
  playAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  playAllText: { color: colors.text, fontSize: 12, fontWeight: '700' },

  carouselWrap: { marginHorizontal: -space.lg },
  carousel: { paddingHorizontal: space.lg, gap: space.md, paddingBottom: 4 },
  upCard: {
    width: 224,
    height: 292,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'space-between',
    padding: space.md,
  },
  cardTint: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  cardSheen: {
    position: 'absolute',
    left: -60,
    width: 360,
    height: 82,
    backgroundColor: 'rgba(255,255,255,0.08)',
    transform: [{ rotate: '-18deg' }],
  },
  cardWatermark: {
    position: 'absolute',
    fontFamily: serif,
    fontSize: 210,
    lineHeight: 220,
    color: 'rgba(248,242,229,0.22)',
  },
  cardScrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardBook: { color: 'rgba(248,242,229,0.88)', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, flex: 1, marginRight: 8 },
  cardLinkBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(10,16,24,0.34)',
    borderWidth: 1,
    borderColor: 'rgba(248,242,229,0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBottom: { gap: 2 },
  cardKickerRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#9fdcae' },
  cardKicker: { color: 'rgba(248,242,229,0.86)', fontSize: 11, fontWeight: '700' },
  cardTitle: { color: '#f8f2e5', fontFamily: serif, fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 1 },
  cardSub: { color: 'rgba(248,242,229,0.75)', fontSize: 12 },
  cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  cardPlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: '#f8f2e5',
  },
  cardPlayPillOn: { backgroundColor: '#1f3048', borderWidth: 1, borderColor: 'rgba(248,242,229,0.32)' },
  cardPlayText: { color: '#16212f', fontSize: 13, fontWeight: '800' },
  cardReadBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(248,242,229,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(248,242,229,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(248,242,229,0.20)' },
  cardFill: { height: 4, backgroundColor: '#f1d18b' },

  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xl,
    marginTop: space.lg,
  },
  stepBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calWrap: { position: 'relative', paddingTop: 6 },
  calRings: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    zIndex: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  calRing: {
    width: 7,
    height: 14,
    borderRadius: 3.5,
    backgroundColor: colors.text,
    borderWidth: 1,
    borderColor: colors.bg,
  },
  calCard: {
    width: 152,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  calHead: {
    backgroundColor: colors.gold,
    paddingTop: 11,
    paddingBottom: 5,
    alignItems: 'center',
  },
  calHeadText: {
    color: colors.onGold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  calBody: { alignItems: 'center', paddingTop: space.xs, paddingBottom: space.sm, paddingHorizontal: space.sm },
  dayInput: {
    width: 84,
    height: 38,
    padding: 0,
    textAlign: 'center',
    color: colors.text,
    fontFamily: serif,
    fontSize: 30,
    fontWeight: '800',
  },
  calOf: { color: colors.faint, fontSize: 11, marginTop: -2 },
  stepDate: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 3 },
  calFoot: { height: 4, backgroundColor: colors.border, opacity: 0.45 },
  backToday: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingVertical: space.sm },
  backTodayText: { color: colors.gold, fontSize: 13, fontWeight: '700' },

  footer: { color: colors.faint, fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: space.xl },
}));
