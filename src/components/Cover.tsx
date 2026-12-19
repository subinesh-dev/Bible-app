import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { serif } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Rich, muted cover colours that sit well on the navy background. */
const TONES = ['#b8613e', '#3e5294', '#2e7a72', '#6b7a38', '#7b4068', '#a97b2c', '#4b6584', '#8f4430', '#3f6b4a', '#8a3a4a'];

export function toneFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

/** The book's initial: "Genesis" → "G", "1 Samuel" → "S". */
const initial = (name: string) => (name.replace(/^\d+\s*/, '')[0] ?? '·').toUpperCase();

/**
 * A book-cover tile: a coloured board with a darker spine, the title in small capitals
 * and a large serif initial running off the corner. Pass `icon` instead of a book for
 * covers that aren't books (prayers).
 */
export function Cover({
  title,
  size = 56,
  tone,
  icon,
  badge,
}: {
  title: string;
  size?: number;
  tone?: string;
  icon?: IconName;
  /** Small label in the corner, such as a chapter number. */
  badge?: string;
}) {
  const bg = tone ?? toneFor(title);
  const showTitle = size >= 64;
  return (
    <View
      style={[s.cover, { width: size, height: size, borderRadius: Math.max(6, size * 0.08), backgroundColor: bg }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* soft sheen band for a little texture */}
      <View style={[s.sheen, { top: size * 0.52, height: size * 0.3, width: size * 2, left: -size * 0.4 }]} />
      <View style={[s.spine, { width: Math.max(3, size * 0.06) }]} />
      {icon ? (
        <View style={s.iconWrap}>
          <Ionicons name={icon} size={size * 0.46} color="rgba(248,242,229,0.92)" />
        </View>
      ) : (
        <Text
          style={[
            s.letter,
            { fontSize: size * 0.95, lineHeight: size * 1.1, right: -size * 0.05, bottom: -size * 0.3 },
          ]}
        >
          {initial(title)}
        </Text>
      )}
      {showTitle ? (
        <Text style={[s.title, { fontSize: Math.max(8, size * 0.085), top: size * 0.09, left: size * 0.14 }]} numberOfLines={2}>
          {title.toUpperCase()}
        </Text>
      ) : null}
      {badge ? (
        <View style={[s.badge, { height: Math.min(24, Math.max(16, size * 0.24)), left: Math.min(10, size * 0.08), bottom: Math.min(10, size * 0.08) }]}>
          <Text style={[s.badgeText, { fontSize: Math.min(12, Math.max(9, size * 0.14)) }]}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  cover: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.22)' },
  sheen: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.06)', transform: [{ rotate: '-18deg' }] },
  letter: { position: 'absolute', fontFamily: serif, color: 'rgba(248,242,229,0.9)' },
  title: { position: 'absolute', right: 6, fontFamily: serif, letterSpacing: 1.2, color: 'rgba(248,242,229,0.92)' },
  iconWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    paddingHorizontal: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(16,26,37,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Covers are artwork, so they keep the same colours in light and dark mode.
  badgeText: { color: '#f8f2e5', fontWeight: '700' },
});
