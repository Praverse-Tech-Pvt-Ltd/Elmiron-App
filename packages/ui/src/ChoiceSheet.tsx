import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { BottomSheet } from './BottomSheet';
import { BodyText, Secondary } from './Text';
import { makeStyles } from './theme';

/**
 * A short list of choices that opens from a row, in the bottom sheet.
 *
 * `Select` is a labelled field with its own control; this is the same sheet for a place that already
 * has its own way in — a row on Me that says what it is set to and opens the choices when pressed.
 * Phase 1 §05 applies unchanged: the options rise from the bottom, inside the thumb's reach, and the
 * chosen one is marked by a check as well as by a tint, because a tint alone is a colour carrying
 * meaning by itself.
 *
 * Pressing an option chooses it and closes the sheet; the caller decides what choosing means.
 */
export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
  /** A line under the label, for an option that needs one in words. */
  readonly detail?: string;
}

export interface ChoiceSheetProps {
  readonly visible: boolean;
  readonly title: string;
  readonly options: readonly ChoiceOption[];
  /** The option in force; its row carries the check. */
  readonly value: string;
  readonly onChoose: (value: string) => void;
  readonly onDismiss: () => void;
}

/** The check on the chosen row: a short arm and a long one, drawn in `View`s as `Select` draws its. */
const CHECK_SHORT = 6;
const CHECK_LONG = 12;
const CHECK_STROKE = 2;

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.sm,
    borderRadius: tokens.radius.well,
    minHeight: tokens.target.row,
  },
  rowPressed: { backgroundColor: theme.color.wash },
  rowChosen: { backgroundColor: theme.color.successFill },
  words: { flex: 1, gap: tokens.space.xxs },
  check: {
    width: CHECK_SHORT,
    height: CHECK_LONG,
    borderRightWidth: CHECK_STROKE,
    borderBottomWidth: CHECK_STROKE,
    borderColor: theme.color.accent,
    transform: [{ rotate: '45deg' }],
    marginTop: -CHECK_STROKE,
    marginRight: tokens.space.xs,
  },
}));

export const ChoiceSheet = ({
  visible,
  title,
  options,
  value,
  onChoose,
  onDismiss,
}: ChoiceSheetProps): ReactNode => {
  const styles = useStyles();
  return (
    <BottomSheet onDismiss={onDismiss} title={title} visible={visible}>
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            key={option.value}
            onPress={() => {
              onChoose(option.value);
            }}
            style={({ pressed }) => [
              styles.row,
              chosen ? styles.rowChosen : null,
              pressed ? styles.rowPressed : null,
            ]}
          >
            <View style={styles.words}>
              <BodyText>{option.label}</BodyText>
              {option.detail === undefined || option.detail === '' ? null : (
                <Secondary>{option.detail}</Secondary>
              )}
            </View>
            {chosen ? (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={styles.check}
                testID="choice-chosen-check"
              />
            ) : null}
          </Pressable>
        );
      })}
    </BottomSheet>
  );
};
