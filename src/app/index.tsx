import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Header, ProgressBar, Screen, Small, Status } from '../components/ui';
import { dayChapters, useApp } from '../lib/AppState';
import { Chapter, DAY_COUNT, days, formatDate, gatewayUrl, label, segmentCount, todayIndex } from '../lib/bible';
import { colors, radius, serif, space } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** "Genesis 7, 8, 9" or "Jeremiah 50, 51, 52 · Lamentations 1". */
function chapterSummary(chs: Chapter[]) {
  const groups: { book: string; nums: number[] }[] = [];
  for (const [book, n] of chs) {
    const last = groups[groups.length - 1];
    if (last?.book === book) last.nums.push(n);
    else groups.push({ book, nums: [n] });
  }
  return groups.map((g) => `${g.book} ${g.nums.join(', ')}`).join(' · ');
}

export default function Today() {
  const { day, goTo, pos, done, active, paused, spoken, error, start, togglePause, stop } = useApp();
  const chs = dayChapters(day);
  const complete = chs.filter(done).length;
  const heard = chs.reduce((a, c) => a + pos(c), 0);
  const total = chs.reduce((a, c) => a + segmentCount(c), 0);
  const isToday = day === todayIndex();

  const [dayText, setDayText] = useState(String(day + 1));
  useEffect(() => setDayText(String(day + 1)), [day]);
  const commitDay = () => {
    const n = Number(dayText) - 1;
    if (Number.isInteger(n) && n >= 0 && n < DAY_COUNT) goTo(n);
    else setDayText(String(day + 1));
  };

  const status =
    complete === chs.length
      ? 'Day complete'
      : `${paused ? 'Paused · ' : active ? 'Listening · ' : ''}${complete} of ${chs.length} chapters complete`;

  const slots: [string, IconName, Chapter[]][] = [
    ['Morning', 'sunny-outline', chs.slice(0, -2)],
    ['Evening', 'partly-sunny-outline', chs.slice(-2, -1)],
    ['Night', 'moon-outline', chs.slice(-1)],
  ];

  return (
    <Screen>
      <Header tag="Scripture & reflection" title="Bible in One Year" subtitle="Genesis to Revelation · 365 days" />

      {/* Day navigator + today's reading */}
      <Card style={s.navCard}>
        <View style={s.navRow}>
          <Button variant="ghost" icon="chevron-back" accessibilityLabel="Previous day" onPress={() => goTo(day - 1)} disabled={day === 0} />
          <View style={s.navCenter}>
            <Text style={s.navLabel}>PLAN DAY</Text>
            <View style={s.navInputRow}>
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
              <Text style={s.navOf}>/ {DAY_COUNT}</Text>
            </View>
          </View>
          <Button variant="ghost" icon="chevron-forward" accessibilityLabel="Next day" onPress={() => goTo(day + 1)} disabled={day === DAY_COUNT - 1} />
        </View>
        <View style={s.navDateRow}>
          <Ionicons name="calendar-outline" size={14} color={colors.muted} />
          <Text style={s.navDate}>{formatDate(days[day][0])}</Text>
          {isToday ? (
            <Text style={s.navToday}>· Today</Text>
          ) : (
            <Pressable onPress={() => goTo(todayIndex())} accessibilityRole="button" hitSlop={10}>
              <Text style={s.todayLinkText}>· Back to today</Text>
            </Pressable>
          )}
        </View>
        <View style={s.reading}>
          <Text style={s.readingText} numberOfLines={2}>
            {chapterSummary(chs)}
          </Text>
          <Pressable
            onPress={() => Linking.openURL(gatewayUrl(chs))}
            accessibilityRole="link"
            accessibilityLabel="Open the day's chapters on Bible Gateway, NKJV"
            accessibilityHint="Opens the browser. Tap the speaker icon there for recorded narration."
            hitSlop={6}
            style={({ pressed }) => [s.nkjv, pressed && { opacity: 0.85 }]}
          >
            <Text style={s.nkjvText}>NKJV</Text>
            <Ionicons name="open-outline" size={15} color={colors.onGold} />
          </Pressable>
        </View>
        <ProgressBar value={total ? heard / total : 0} />
        <Status text={status} />
      </Card>

      {/* Offline device voice */}
      <Card>
        <View style={s.voiceHead}>
          <View style={s.voiceIcon}>
            <Ionicons name="volume-high-outline" size={20} color={colors.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.voiceTitle} accessibilityRole="header">
              Offline device voice
            </Text>
            <Small>World English Bible · read aloud</Small>
          </View>
        </View>
          <Button
            variant="primary"
            icon="play"
            title={complete ? 'Play remaining' : 'Play all'}
            onPress={() => start(chs)}
            disabled={active || complete === chs.length}
            style={s.full}
          />
          <View style={s.split}>
            <Button
              icon={paused ? 'play-outline' : 'pause'}
              title={paused ? 'Resume' : 'Pause'}
              onPress={togglePause}
              disabled={!active}
              style={s.half}
            />
            <Button icon="stop" title="Stop" onPress={stop} disabled={!active} style={s.half} />
          </View>
          {spoken ? (
            <Small style={[s.center, { marginTop: space.sm, color: colors.gold }]}>
              {paused ? 'Paused on' : 'Now reading'} {label(spoken)}
            </Small>
          ) : null}
          <Status text={error} tone="error" />

          <Text style={s.sectionLabel}>Listen by time of day</Text>
          <View style={s.slots}>
            {slots.map(([name, ic, c]) => {
              const off = active || c.every(done);
              return (
                <Pressable
                  key={name}
                  onPress={() => start(c)}
                  disabled={off}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}: ${c.map(label).join(', ')}`}
                  style={({ pressed }) => [s.slot, off && { opacity: 0.4 }, pressed && { opacity: 0.75 }]}
                >
                  <Ionicons name={c.every(done) ? 'checkmark-circle' : ic} size={22} color={colors.gold} />
                  <Text style={s.slotName}>{name}</Text>
                  <Text style={s.slotChapters} numberOfLines={2}>
                    {c.map(label).join(', ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={s.sectionLabel}>Chapters</Text>
          {chs.map((c, i) => {
            const p = pos(c);
            const n = segmentCount(c);
            const isDone = done(c);
            const now = spoken?.[2] === c[2];
            return (
              <View key={c[2]} style={[s.chapter, i > 0 && s.chapterBorder, now && s.chapterNow]}>
                <Ionicons
                  name={isDone ? 'checkmark-circle' : now ? 'volume-high' : 'ellipse-outline'}
                  size={22}
                  color={isDone ? colors.success : now || p ? colors.gold : colors.faint}
                />
                <View style={{ flex: 1 }}>
                  <Text style={s.chapterTitle}>{label(c)}</Text>
                  <Small>{isDone ? 'Complete' : now && !paused ? `Listening · ${Math.round((p / n) * 100)}%` : p ? `In progress · ${Math.round((p / n) * 100)}%` : 'Not started'}</Small>
                </View>
                {!isDone ? <Button icon="headset-outline" title="Listen" onPress={() => start([c])} disabled={active} /> : null}
              </View>
            );
          })}
      </Card>

      <Small style={[s.center, { marginTop: space.md, color: colors.faint }]}>
        Audio uses your device’s voice. Completion tracks played audio, not attention. Progress and reflections stay on this device. World English
        Bible (Protestant Edition) · public domain.
      </Small>
    </Screen>
  );
}

const s = StyleSheet.create({
  center: { textAlign: 'center' },
  navCard: { paddingVertical: space.md },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navDateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  navDate: { color: colors.muted, fontSize: 14 },
  navToday: { color: colors.gold, fontSize: 14, fontWeight: '600' },
  reading: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, marginBottom: space.md },
  readingText: { flex: 1, color: colors.gold, fontFamily: serif, fontSize: 20, lineHeight: 27 },
  nkjv: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.gold, borderRadius: 4, paddingHorizontal: 12, minHeight: 40 },
  nkjvText: { color: colors.onGold, fontWeight: '800', fontSize: 14, letterSpacing: 0.5 },
  navCenter: { flex: 1, alignItems: 'center' },
  navLabel: { color: colors.faint, fontSize: 11, letterSpacing: 1.5, marginBottom: 4 },
  navInputRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navOf: { color: colors.muted, fontSize: 16 },
  dayInput: {
    width: 64,
    height: 44,
    padding: 0,
    textAlign: 'center',
    color: colors.text,
    fontSize: 26,
    fontWeight: '700',
  },
  todayLinkText: { color: colors.gold, fontSize: 14, fontWeight: '600' },
  voiceHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  voiceIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  voiceTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  full: { marginTop: space.xs },
  split: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  half: { flex: 1 },
  sectionLabel: {
    color: colors.gold,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginTop: space.lg,
    marginBottom: space.sm,
  },
  slots: { flexDirection: 'row', gap: space.sm },
  slot: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    gap: 4,
  },
  slotName: { color: colors.text, fontWeight: '600', fontSize: 14 },
  slotChapters: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  chapter: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.xs },
  chapterBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  chapterNow: { backgroundColor: colors.goldSoft, borderRadius: radius.sm },
  chapterTitle: { color: colors.text, fontSize: 16 },
});
