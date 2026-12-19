import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Cover } from '../../components/Cover';
import { dayChapters, useApp } from '../../lib/AppState';
import { Chapter, label, Verse, verses } from '../../lib/bible';
import { makeStyles, radius, serif, space, useTheme } from '../../lib/theme';

type Item =
  | { key: string; kind: 'chapter'; c: Chapter; count: number }
  | { key: string; kind: 'verse'; c: Chapter; v: Verse };

/** Listen | Read switch, as at the top of Dwell's read-along screen. */
function ModeSwitch() {
  const { colors } = useTheme();
  const s = useStyles();
  return (
    <View style={s.switch} accessibilityRole="tablist">
      <Pressable onPress={() => router.push('/player')} accessibilityRole="tab" accessibilityState={{ selected: false }} style={s.switchItem}>
        <Ionicons name="headset-outline" size={15} color={colors.muted} />
        <Text style={s.switchText}>Listen</Text>
      </Pressable>
      <View style={[s.switchItem, s.switchOn]} accessibilityRole="tab" accessibilityState={{ selected: true }}>
        <Ionicons name="reader" size={15} color={colors.onGold} />
        <Text style={[s.switchText, { color: colors.onGold }]}>Read</Text>
      </View>
    </View>
  );
}

export default function Read() {
  const { colors } = useTheme();
  const s = useStyles();
  const { day, spoken, active, paused, pos, play, seek } = useApp();
  const list = useRef<FlatList<Item>>(null);
  const lastDrag = useRef(0);

  const dayChs = dayChapters(day);
  const chs = spoken && active && !dayChs.some((c) => c[2] === spoken[2]) ? [spoken] : dayChs;

  const items = useMemo(() => {
    const out: Item[] = [];
    for (const c of chs) {
      const vs = verses(c);
      out.push({ key: c[2], kind: 'chapter', c, count: vs.length });
      for (const v of vs) out.push({ key: `${c[2]}:${v.n}`, kind: 'verse', c, v });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chs.map((c) => c[2]).join()]);

  // The segment being spoken right now, if it is in one of these chapters.
  const live = active && !paused && spoken ? spoken : null;
  const seg = live ? pos(live) : -1;
  const isLive = (it: Item) =>
    it.kind === 'verse' && !!live && it.c[2] === live[2] && it.v.firstSeg <= seg && seg <= it.v.lastSeg;
  const firstLive = live ? items.findIndex(isLive) : -1;

  // Follow the voice down the page, unless the reader has just scrolled by hand.
  useEffect(() => {
    if (firstLive < 0 || Date.now() - lastDrag.current < 5000) return;
    list.current?.scrollToIndex({ index: firstLive, viewPosition: 0.3, animated: true });
  }, [firstLive]);

  const jumpTo = (c: Chapter) => {
    const index = items.findIndex((it) => it.kind === 'chapter' && it.c[2] === c[2]);
    if (index >= 0) list.current?.scrollToIndex({ index, viewPosition: 0, animated: true });
  };

  const listenFrom = (c: Chapter, v: Verse) => {
    seek(c, v.firstSeg);
    if (!(active && spoken?.[2] === c[2])) play(chs.slice(chs.findIndex((x) => x[2] === c[2])));
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
      <FlatList
        ref={list}
        data={items}
        keyExtractor={(i) => i.key}
        contentContainerStyle={s.content}
        initialNumToRender={24}
        windowSize={11}
        onScrollBeginDrag={() => (lastDrag.current = Date.now())}
        onScrollToIndexFailed={(info) => {
          list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index: info.index, viewPosition: 0.3, animated: true }), 120);
        }}
        ListHeaderComponent={
          <View>
            <ModeSwitch />
            <Text style={s.tag}>Day {day + 1} · read along · WEB</Text>
            <View style={s.chips}>
              {chs.map((c) => {
                const on = live?.[2] === c[2];
                return (
                  <Pressable
                    key={c[2]}
                    onPress={() => jumpTo(c)}
                    accessibilityRole="button"
                    accessibilityLabel={`Go to ${label(c)}`}
                    style={({ pressed }) => [s.chip, on && s.chipOn, pressed && { opacity: 0.8 }]}
                  >
                    {on ? <Ionicons name="volume-high" size={13} color={colors.onGold} /> : null}
                    <Text style={[s.chipText, on && { color: colors.onGold }]}>{label(c)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.hint}>Tap any verse to hear it from there.</Text>
          </View>
        }
        renderItem={({ item }) => {
          if (item.kind === 'chapter')
            return (
              <View style={s.chapter}>
                <Cover title={item.c[0]} size={48} badge={String(item.c[1])} />
                <View style={{ flex: 1 }}>
                  <Text style={s.chapterTitle} accessibilityRole="header">
                    {label(item.c)}
                  </Text>
                  <Text style={s.chapterSub}>{item.count} verses</Text>
                </View>
              </View>
            );
          const on = isLive(item);
          const dim = !!live && live[2] === item.c[2] && !on;
          return (
            <Pressable
              onPress={() => listenFrom(item.c, item.v)}
              accessibilityRole="button"
              accessibilityHint="Plays from this verse"
              style={[s.verse, on && s.verseOn]}
            >
              <Text style={[s.verseText, dim && { color: colors.faint }, on && { color: colors.text }]}>{item.v.text}</Text>
              <Text style={[s.ref, on && { color: colors.gold }]}>
                {label(item.c)}:{item.v.n}
              </Text>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, paddingBottom: 56, maxWidth: 680, width: '100%', alignSelf: 'center' },
  switch: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 3,
    marginTop: space.sm,
  },
  switchItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg, height: 34, borderRadius: radius.pill },
  switchOn: { backgroundColor: colors.gold },
  switchText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  tag: { color: colors.gold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: '700', marginTop: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  hint: { color: colors.faint, fontSize: 12, marginTop: space.sm },
  chapter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.xl,
    marginBottom: space.sm,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chapterTitle: { color: colors.text, fontFamily: serif, fontSize: 24 },
  chapterSub: { color: colors.faint, fontSize: 12, marginTop: 2 },
  verse: { paddingVertical: space.sm, paddingHorizontal: space.sm, marginHorizontal: -space.sm, borderRadius: radius.sm },
  verseOn: { backgroundColor: colors.goldSoft },
  verseText: { color: colors.text, fontFamily: serif, fontSize: 19, lineHeight: 30, textAlign: 'justify' },
  ref: { color: colors.faint, fontSize: 11, marginTop: 4, letterSpacing: 0.3 },
}));
