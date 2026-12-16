import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Button, Header, Row, Screen, Small } from '../components/ui';
import { dayChapters, useApp } from '../lib/AppState';
import { chapterText, label } from '../lib/bible';
import { colors, radius, serif, space } from '../lib/theme';

type Item = { key: string; kind: 'chapter' | 'para'; text: string };

export default function Read() {
  const { day, spoken, active, paused, togglePause, stop } = useApp();
  const chs = spoken ? [spoken] : dayChapters(day);

  const items = useMemo(() => {
    const out: Item[] = [];
    for (const c of chs) {
      out.push({ key: c[2], kind: 'chapter', text: label(c) });
      chapterText(c[2])
        .split('\n')
        .map((p) => p.trim())
        .filter((p) => p && !/^Chapter \d+\.$/.test(p) && p !== c[0] + '.')
        .forEach((p, i) => out.push({ key: `${c[2]}-${i}`, kind: 'para', text: p }));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chs.map((c) => c[2]).join()]);

  return (
    <Screen scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        contentContainerStyle={s.content}
        initialNumToRender={30}
        ListHeaderComponent={
          <View>
            <Header tag="Read along offline · WEB" title={`Day ${day + 1}`} subtitle={dayChapters(day).map(label).join(' · ')} />
            {spoken ? (
              <View style={s.banner}>
                <Small style={{ color: colors.text }}>
                  {paused ? 'Paused on' : 'Now listening to'} {label(spoken)}
                </Small>
                <Row>
                  <Button icon={paused ? 'play' : 'pause'} accessibilityLabel={paused ? 'Resume' : 'Pause'} onPress={togglePause} disabled={!active} />
                  <Button icon="stop" accessibilityLabel="Stop" onPress={stop} disabled={!active} />
                </Row>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) =>
          item.kind === 'chapter' ? (
            <Text style={s.chapter} accessibilityRole="header">
              {item.text}
            </Text>
          ) : (
            <Text style={s.para} selectable>
              {item.text}
            </Text>
          )
        }
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 48, maxWidth: 680, width: '100%', alignSelf: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    marginVertical: space.sm,
  },
  chapter: {
    color: colors.gold,
    fontFamily: serif,
    fontSize: 24,
    marginTop: space.xl,
    marginBottom: space.sm,
    paddingBottom: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  para: { color: colors.text, fontFamily: serif, fontSize: 18, lineHeight: 30, marginBottom: space.sm, textAlign: 'justify' },
});
