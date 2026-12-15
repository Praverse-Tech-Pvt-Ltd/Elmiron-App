import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import { Label, Secondary } from './Text';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { useT } from './i18n';
import { makeStyles, useTheme } from './theme';

/**
 * Phase 1 §05: 60pt, a 19pt value, and a label that is always visible.
 *
 * **Never placeholder-only.** A placeholder disappears the moment the field has a
 * value, so a form filled in a corridor becomes a column of numbers with nothing
 * saying which is the odometer. The label is a sibling of the input, not a hint
 * inside it, and there is no prop here to turn it off.
 *
 * The value is 19pt against a 16pt body — larger than the copy around it, because
 * it is the part that gets checked at arm's length before a tap on Save.
 *
 * `error` carries the correction, not just the failure: §05's own example is
 * "Needs 5 digits — yesterday you ended at 41,208". A message that says a value is
 * wrong without saying what right looks like sends the MR back to a paper log.
 */
export interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly secure?: boolean;
  /**
   * `FE-W213`. A password, whether its letters are hidden or shown. `secure` alone is not enough:
   * with "Show password" on, `secure` is false and the keyboard treated the field as ordinary
   * prose -- autocorrecting it, suggesting it, and adding it to the words the keyboard has learned.
   */
  readonly password?: boolean;
  readonly autoCapitalize?: 'none' | 'sentences';
  readonly keyboardType?: 'default' | 'email-address' | 'number-pad';
  readonly editable?: boolean;
  /** What is wrong and what right looks like. Renders the field in `critical`. */
  readonly error?: string;
  /** Supporting line when there is no error — "set by your manager". */
  readonly help?: string;
  /** Adds a clear affordance inside the field. Omit and none is shown. */
  readonly onClear?: () => void;
  /**
   * A field for a few sentences — a call report's notes. It opens about four lines tall and grows,
   * because a 60pt single line hides everything but the last few words of a real note.
   */
  readonly multiline?: boolean;
  /** Celadon: a line icon inside the field, before the text — the search glyph on a search field. */
  readonly icon?: IconName;
}

const useStyles = makeStyles((theme) => ({
  lead: { marginRight: 10 },
  group: { gap: tokens.space.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: tokens.target.primary / 2,
    paddingHorizontal: tokens.space.md,
    backgroundColor: theme.color.surface,
    minHeight: tokens.target.primary,
  },
  // Focus thickens the same edge rather than adding a ring outside it, so the
  // field does not shift the layout of a form when the keyboard opens. The two extra points of
  // edge are taken back out of the padding, or the value would jump sideways on focus.
  focused: {
    borderColor: theme.color.accent,
    borderWidth: 3,
    paddingHorizontal: tokens.space.md - 2,
  },
  multiline: { alignItems: 'flex-start', minHeight: tokens.target.primary * 2 },
  multilineInput: { textAlignVertical: 'top', minHeight: tokens.target.primary * 2 - 2 },
  errored: { borderColor: theme.color.critical },
  disabled: { backgroundColor: theme.color.wash, opacity: 0.7 },
  input: {
    flex: 1,
    color: theme.color.textPrimary,
    fontSize: tokens.typography.value.size,
    fontFamily: fontFamilyFor(tokens.typography.value.weight),
    lineHeight: tokens.typography.value.lineHeight,
    paddingVertical: tokens.space.sm,
  },
  clear: {
    width: tokens.target.floor,
    height: tokens.target.floor,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -tokens.space.sm,
    borderRadius: tokens.radius.pill,
  },
  // `FE-W184`. §05: a press darkens the fill — it never fades. This faded the ✕ to half.
  clearPressed: { backgroundColor: theme.color.wash },
  clearGlyph: { fontSize: 18, color: theme.color.textSecondary },
  // `FE-W178`. The correction is a sentence, in the same slot as the help line, so it is set at
  // the same prose step; the label weight keeps it a step firmer than the help it replaces.
  error: {
    color: theme.color.critical,
    fontSize: tokens.typography.secondary.size,
    lineHeight: tokens.typography.secondary.lineHeight,
    fontWeight: tokens.typography.label.weight,
    fontFamily: fontFamilyFor(tokens.typography.label.weight),
  },
}));

export const TextField = ({
  label,
  value,
  onChangeText,
  secure = false,
  password = false,
  autoCapitalize = 'sentences',
  keyboardType = 'default',
  editable = true,
  error,
  help,
  onClear,
  multiline = false,
  icon,
}: TextFieldProps): ReactNode => {
  const { t } = useT();
  const theme = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.group}>
      <Label>{label}</Label>
      {/*
        **FE-D9. `collapsable={false}` is load-bearing.** The disabled style's `opacity` makes this
        view a Fabric stacking context only while the field is disabled, and that flip makes Fabric
        reparent the input. On a screen that is leaving the stack, react-native-screens holds every
        view in an Android view transition, the reparent's remove does not take, and the insert
        kills the app: signing back in after a sign-out did exactly that. Pinned to always form a
        stacking context, a disabled field is a prop change, never a reparent. It draws the same.
        `text-field-flattening.test.tsx`.
      */}
      <View
        collapsable={false}
        style={[
          styles.field,
          multiline ? styles.multiline : null,
          focused ? styles.focused : null,
          error === undefined ? null : styles.errored,
          editable ? null : styles.disabled,
        ]}
      >
        {icon === undefined ? null : (
          <View style={styles.lead}>
            <Icon color={theme.color.textSecondary} name={icon} size={24} />
          </View>
        )}
        <TextInput
          accessibilityLabel={label}
          autoCapitalize={autoCapitalize}
          editable={editable}
          // A shown password asks Android for the keyboard that does not predict or learn.
          keyboardType={password && !secure ? 'visible-password' : keyboardType}
          {...(password
            ? { autoCorrect: false, spellCheck: false, autoComplete: 'current-password' as const }
            : {})}
          onBlur={() => {
            setFocused(false);
          }}
          onChangeText={onChangeText}
          onFocus={() => {
            setFocused(true);
          }}
          multiline={multiline}
          secureTextEntry={secure}
          style={[styles.input, multiline ? styles.multilineInput : null]}
          value={value}
        />
        {onClear === undefined || value === '' ? null : (
          <Pressable
            accessibilityLabel={t('common.clearField', { field: label })}
            accessibilityRole="button"
            onPress={onClear}
            style={({ pressed }) => [styles.clear, pressed ? styles.clearPressed : null]}
          >
            <Text style={styles.clearGlyph}>✕</Text>
          </Pressable>
        )}
      </View>
      {error === undefined ? (
        help === undefined ? null : (
          // `FE-W178`. Help is a sentence ("About this lesson — not about a patient."): prose step.
          <Secondary>{help}</Secondary>
        )
      ) : (
        <Text style={styles.error}>{error}</Text>
      )}
    </View>
  );
};
