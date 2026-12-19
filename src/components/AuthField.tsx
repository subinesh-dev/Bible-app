import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { makeStyles, radius, space, useTheme } from '../lib/theme';

export const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/** A labelled field for the sign-in forms, with a show/hide toggle and an inline problem message. */
export function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  problem,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  secure?: boolean;
  problem?: string;
  autoComplete?: 'email' | 'password' | 'name' | 'new-password';
  keyboardType?: 'email-address' | 'default';
  autoFocus?: boolean;
}) {
  const { colors } = useTheme();
  const s = useStyles();
  const [shown, setShown] = useState(false);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputWrap, !!problem && { borderColor: colors.danger }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          secureTextEntry={secure && !shown}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          style={s.input}
          {...rest}
        />
        {secure ? (
          <Pressable
            onPress={() => setShown((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            hitSlop={8}
            style={s.eye}
          >
            <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {problem ? <Text style={s.problem}>{problem}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  field: { marginTop: space.lg },
  label: { color: colors.muted, fontSize: 13, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.sm,
    backgroundColor: colors.inputBg,
    paddingRight: space.md,
  },
  input: { flex: 1, minHeight: 48, paddingHorizontal: space.md, color: colors.text, fontSize: 15 },
  eye: { padding: 4 },
  problem: { color: colors.danger, fontSize: 12, marginTop: 6 },
}));
