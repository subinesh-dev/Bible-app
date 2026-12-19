import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps, ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { makeStyles, radius, serif, space, useTheme, withAlpha } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const styles = useUiStyles();
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

export function Header({
  tag,
  title,
  subtitle,
  right,
}: {
  tag: string;
  title: string;
  subtitle?: string;
  /** Optional control shown at the top right, such as the settings button. */
  right?: ReactNode;
}) {
  const styles = useUiStyles();
  return (
    <View style={{ marginBottom: space.sm, flexDirection: 'row', alignItems: 'flex-start' }}>
      <View style={{ flex: 1 }}>
        <Text style={styles.tag}>{tag}</Text>
        <Text style={styles.h1} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useUiStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

export function H2({ children }: { children: ReactNode }) {
  const styles = useUiStyles();
  return (
    <Text style={styles.h2} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const styles = useUiStyles();
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Small({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const styles = useUiStyles();
  return <Text style={[styles.small, style]}>{children}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useUiStyles();
  return <View style={[styles.row, style]}>{children}</View>;
}

type ButtonProps = {
  title?: string;
  icon?: IconName;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, icon, onPress, variant = 'secondary', disabled, accessibilityLabel, style }: ButtonProps) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const primary = variant === 'primary';
  const fg = primary ? colors.onGold : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        primary && styles.buttonPrimary,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'danger' && styles.buttonDanger,
        !title && styles.iconButton,
        pressed && { opacity: 0.75 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      {title ? <Text style={[styles.buttonText, { color: fg }, primary && { fontWeight: '700' }]}>{title}</Text> : null}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.faint}
        accessibilityLabel={label}
        {...props}
        style={[styles.input, props.multiline && styles.textarea, props.style]}
      />
    </View>
  );
}

export function Collapsible({
  title,
  subtitle,
  icon,
  children,
  initiallyOpen = false,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  children: ReactNode;
  initiallyOpen?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.collapsible}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.collapsibleHead, pressed && { opacity: 0.8 }]}
      >
        {icon ? <Ionicons name={icon} size={18} color={colors.gold} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.collapsibleTitle}>{title}</Text>
          {subtitle ? <Text style={styles.small}>{subtitle}</Text> : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? <View style={styles.collapsibleBody}>{children}</View> : null}
    </View>
  );
}

export function Status({ text, tone = 'normal' }: { text: string; tone?: 'normal' | 'error' }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  if (!text) return null;
  return (
    <Text
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      style={[styles.status, tone === 'error' && { color: colors.danger }]}
    >
      {text}
    </Text>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const styles = useUiStyles();
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }]} />
    </View>
  );
}

const useUiStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: 40, maxWidth: 640, width: '100%', alignSelf: 'center' },
  tag: { color: colors.gold, letterSpacing: 1.8, textTransform: 'uppercase', fontSize: 12, fontWeight: '600' },
  h1: { color: colors.text, fontFamily: serif, fontSize: 30, lineHeight: 38, marginTop: 4, marginBottom: 2 },
  h2: { color: colors.text, fontFamily: serif, fontSize: 22, lineHeight: 30, marginBottom: space.sm },
  body: { color: colors.text, fontSize: 16, lineHeight: 25 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  label: { color: colors.muted, fontSize: 14, marginBottom: 6 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
    marginVertical: space.sm,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.inputBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  buttonPrimary: { backgroundColor: colors.gold, borderColor: colors.gold },
  buttonGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  buttonDanger: { backgroundColor: 'transparent', borderColor: withAlpha(colors.danger, 0.5) },
  iconButton: { width: 44, paddingHorizontal: 0 },
  buttonText: { fontSize: 15, color: colors.text },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.inputBg,
    color: colors.text,
    fontSize: 16,
  },
  textarea: { minHeight: 96, textAlignVertical: 'top' },
  collapsible: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    marginVertical: space.sm,
    overflow: 'hidden',
  },
  collapsibleHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  collapsibleTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  collapsibleBody: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  status: { color: colors.muted, fontSize: 14, lineHeight: 21, marginVertical: space.sm },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.gold },
}));
