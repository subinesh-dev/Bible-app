import { StyleSheet, View } from 'react-native';
import { useTheme } from '../lib/theme';

/**
 * Vertical bars, centred on a horizontal axis. `levels` are 0–1.
 * Bars before `progress` (0–1) use the active colour, the rest are muted.
 */
export function Waveform({
  levels,
  height = 56,
  progress = 1,
  active,
  muted,
  barWidth = 3,
  gap = 3,
}: {
  levels: number[];
  height?: number;
  progress?: number;
  active?: string;
  muted?: string;
  barWidth?: number;
  gap?: number;
}) {
  const { colors } = useTheme();
  const on = active ?? colors.gold;
  const off = muted ?? colors.border;
  const cut = Math.round(progress * levels.length);
  return (
    <View style={[s.row, { height, gap }]} pointerEvents="none">
      {levels.map((l, i) => (
        <View
          key={i}
          style={{
            width: barWidth,
            height: Math.max(3, Math.min(1, l) * height),
            borderRadius: barWidth,
            backgroundColor: i < cut ? on : off,
          }}
        />
      ))}
    </View>
  );
}

/** Repeatable pseudo-random bar shape for a saved recording, so each one looks distinct. */
export function seededLevels(seed: string, count = 40): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    const r = ((h ^= h >>> 16) >>> 0) / 4294967295;
    const envelope = 0.45 + 0.55 * Math.sin((Math.PI * (i + 0.5)) / count);
    out.push(0.15 + 0.85 * r * envelope);
  }
  return out;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
