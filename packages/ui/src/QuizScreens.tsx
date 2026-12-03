import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Banner } from './Banner';
import { BodyText, Eyebrow, Heading, Secondary, Title } from './Text';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { ListGroup } from './ListGroup';
import { ListRow } from './ListRow';
import { ProgressSegments } from './ProgressSegments';
import { Spinner } from './Spinner';
import { useT } from './i18n';
import { makeStyles, useTheme } from './theme';

/**
 * `FE-W221` — a quiz: a short check at the end of a lesson, a module, or the course. One question at a
 * time; the rep chooses, presses "Check my answer", and the SERVER says whether it was right and why.
 *
 * **Every sentence is true of what the server said.** Right or wrong comes from `answer_quiz_question`,
 * never from the phone: the phone never holds the answer key. The result is the server's percent and
 * pass mark; the strengths and "to revisit" lists are worked out from the rep's own answers.
 *
 * **Colour never means anything alone (§02).** A right answer carries a tick and the words "Correct
 * answer"; a wrong one carries a cross and "Your answer — not right"; the chosen one carries a filled
 * mark and the word "Selected".
 *
 * **Private to the rep (C27).** The result is theirs and their company admin's: the intro and result
 * both say so, and nothing here is ever drawn on a manager's screen.
 */

const useStyles = makeStyles((theme) => ({
  head: { gap: tokens.space.xs },
  stack: { gap: tokens.space.md },
  options: { gap: tokens.space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: tokens.space.md,
    minHeight: tokens.target.secondary,
    borderRadius: tokens.radius.card,
    borderWidth: 2,
    borderColor: theme.color.wash,
    backgroundColor: theme.color.surface,
  },
  optionSelected: { borderColor: theme.color.accent },
  optionRight: { borderColor: theme.color.success, backgroundColor: theme.color.successFill },
  optionWrong: { borderColor: theme.color.critical, backgroundColor: theme.color.criticalFill },
  optionDim: { opacity: 0.6 },
  mark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.color.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { borderColor: theme.color.accent },
  markDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.color.accent },
  words: { flex: 1, gap: tokens.space.xxs },
  foot: { gap: tokens.space.sm, paddingTop: tokens.space.sm },
  section: { gap: tokens.space.xs, paddingTop: tokens.space.sm },
}));

type Failure =
  | { readonly kind: 'offline'; readonly onRetry: () => void }
  | { readonly kind: 'error'; readonly onRetry: () => void };

export type QuizOptionState = 'idle' | 'selected' | 'right' | 'wrong' | 'dim';

export interface QuizOptionView {
  readonly id: string;
  readonly label: string;
  readonly state: QuizOptionState;
  /** Absent once the question is answered: an answer is locked. */
  readonly onPress?: (() => void) | undefined;
}

export interface QuizLessonLink {
  readonly title: string;
  readonly detail: string;
  readonly onOpen: () => void;
}

export type QuizView =
  | { readonly kind: 'loading' }
  | { readonly kind: 'not_found' }
  | {
      readonly kind: 'intro';
      readonly title: string;
      /** "5 questions · pass mark 80%". */
      readonly facts: string;
      /** The rep's best finished attempt, already worded, or null when they have none. */
      readonly best: string | null;
      readonly onStart: () => void;
    }
  | {
      readonly kind: 'question';
      readonly title: string;
      readonly position: number;
      readonly total: number;
      readonly prompt: string;
      readonly options: readonly QuizOptionView[];
      /** True while "Check my answer" is with the server. */
      readonly checking: boolean;
      /** Null until an option is chosen; then "Check my answer" is offered. */
      readonly onCheck: (() => void) | null;
      /** Set once the server has answered. */
      readonly feedback: {
        readonly correct: boolean;
        readonly explanation: string;
        readonly revisit: QuizLessonLink | null;
        readonly last: boolean;
        readonly onNext: () => void;
      } | null;
      /** Set when the last check did not reach the server. */
      readonly notice: string | null;
    }
  | {
      readonly kind: 'result';
      readonly title: string;
      readonly percent: number;
      readonly passPercent: number;
      readonly correctCount: number;
      readonly totalCount: number;
      readonly passed: boolean;
      /** Lessons every question of which was right, as words. */
      readonly strengths: readonly string[];
      readonly revisit: readonly QuizLessonLink[];
      readonly onRetry: () => void;
      readonly onBack: () => void;
    }
  | Failure;

const OptionRow = ({ option }: { readonly option: QuizOptionView }): ReactNode => {
  const { t } = useT();
  const theme = useTheme();
  const styles = useStyles();
  const word =
    option.state === 'right'
      ? t('learning.quizOptionRight')
      : option.state === 'wrong'
        ? t('learning.quizOptionWrong')
        : option.state === 'selected'
          ? t('learning.quizOptionSelected')
          : null;
  return (
    <Pressable
      accessibilityLabel={word === null ? option.label : `${option.label}. ${word}`}
      accessibilityRole="radio"
      accessibilityState={{
        selected: option.state === 'selected' || option.state === 'wrong',
        disabled: option.onPress === undefined,
      }}
      disabled={option.onPress === undefined}
      onPress={option.onPress}
      style={[
        styles.option,
        option.state === 'selected' ? styles.optionSelected : null,
        option.state === 'right' ? styles.optionRight : null,
        option.state === 'wrong' ? styles.optionWrong : null,
        option.state === 'dim' ? styles.optionDim : null,
      ]}
    >
      {option.state === 'right' ? (
        <Icon color={theme.color.success} name="tick" size={22} />
      ) : option.state === 'wrong' ? (
        <Icon color={theme.color.critical} name="x" size={22} />
      ) : (
        <View style={[styles.mark, option.state === 'selected' ? styles.markOn : null]}>
          {option.state === 'selected' ? <View style={styles.markDot} /> : null}
        </View>
      )}
      <View style={styles.words}>
        <BodyText>{option.label}</BodyText>
        {word === null ? null : <Secondary>{word}</Secondary>}
      </View>
    </Pressable>
  );
};

export const QuizScreen = ({ view }: { readonly view: QuizView }): ReactNode => {
  const { t } = useT();
  const styles = useStyles();
  switch (view.kind) {
    case 'loading':
      return <Spinner label={t('learning.quizLoading')} />;
    case 'offline':
    case 'error':
      return (
        <Card>
          <BodyText>
            {view.kind === 'offline' ? t('learning.quizOffline') : t('learning.quizError')}
          </BodyText>
          <Button label={t('common.tryAgain')} onPress={view.onRetry} variant="secondary" />
        </Card>
      );
    case 'not_found':
      return (
        <Banner
          detail={t('learning.quizNotFoundDetail')}
          title={t('learning.quizNotFoundTitle')}
          tone="info"
        />
      );
    case 'intro':
      return (
        <View style={styles.stack}>
          <View style={styles.head}>
            <Title>{view.title}</Title>
            <Secondary>{view.facts}</Secondary>
            {view.best === null ? null : <Badge icon="check" label={view.best} tone="info" />}
          </View>
          <Card>
            <BodyText>{t('learning.quizHow')}</BodyText>
            <Secondary>{t('learning.quizPrivate')}</Secondary>
          </Card>
          <View style={styles.foot}>
            <Button label={t('learning.quizStart')} onPress={view.onStart} />
          </View>
        </View>
      );
    case 'question':
      return (
        <View style={styles.stack}>
          <View style={styles.head}>
            <Eyebrow>{view.title}</Eyebrow>
            <Secondary>
              {t('learning.quizProgress', { position: view.position, total: view.total })}
            </Secondary>
            <ProgressSegments
              filled={view.feedback === null ? view.position - 1 : view.position}
              total={view.total}
            />
          </View>
          <Title>{view.prompt}</Title>
          <View accessibilityRole="radiogroup" style={styles.options}>
            {view.options.map((option) => (
              <OptionRow key={option.id} option={option} />
            ))}
          </View>
          {view.feedback === null ? (
            <View style={styles.foot}>
              {view.onCheck === null ? (
                <Secondary>{t('learning.quizChoose')}</Secondary>
              ) : (
                <Button
                  label={view.checking ? t('learning.quizChecking') : t('learning.quizCheck')}
                  loading={view.checking}
                  onPress={view.onCheck}
                />
              )}
              {view.notice === null ? null : <Secondary>{view.notice}</Secondary>}
            </View>
          ) : (
            <View style={styles.stack}>
              <Banner
                detail={view.feedback.explanation}
                title={
                  view.feedback.correct
                    ? t('learning.quizRightTitle')
                    : t('learning.quizWrongTitle')
                }
                tone={view.feedback.correct ? 'info' : 'attention'}
              />
              {view.feedback.revisit === null ? null : (
                <ListGroup>
                  <ListRow
                    detail={view.feedback.revisit.detail}
                    icon="book"
                    onPress={view.feedback.revisit.onOpen}
                    title={view.feedback.revisit.title}
                  />
                </ListGroup>
              )}
              <View style={styles.foot}>
                <Button
                  label={view.feedback.last ? t('learning.quizSeeResult') : t('learning.quizNext')}
                  onPress={view.feedback.onNext}
                />
              </View>
            </View>
          )}
        </View>
      );
    case 'result':
      return (
        <View style={styles.stack}>
          <View style={styles.head}>
            <Title>{view.title}</Title>
            <Badge
              icon={view.passed ? 'tick' : 'target'}
              label={view.passed ? t('learning.quizPassed') : t('learning.quizNotYet')}
              tone={view.passed ? 'success' : 'attention'}
            />
          </View>
          <Card>
            <Heading>{t('learning.quizScore', { percent: view.percent })}</Heading>
            <BodyText>
              {t('learning.quizScoreDetail', {
                correct: view.correctCount,
                total: view.totalCount,
                pass: view.passPercent,
              })}
            </BodyText>
            <Secondary>{t('learning.quizPrivate')}</Secondary>
          </Card>
          {view.strengths.length === 0 ? null : (
            <View style={styles.section}>
              <Eyebrow>{t('learning.quizStrengths')}</Eyebrow>
              {view.strengths.map((line) => (
                <BodyText key={line}>{line}</BodyText>
              ))}
            </View>
          )}
          {view.revisit.length === 0 ? null : (
            <View style={styles.section}>
              <Eyebrow>{t('learning.quizRevisit')}</Eyebrow>
              <ListGroup>
                {view.revisit.map((link) => (
                  <ListRow
                    detail={link.detail}
                    icon="book"
                    key={link.title}
                    onPress={link.onOpen}
                    title={link.title}
                  />
                ))}
              </ListGroup>
            </View>
          )}
          <View style={styles.foot}>
            <Button
              label={view.passed ? t('learning.quizTakeAgain') : t('learning.quizTryAgain')}
              onPress={view.onRetry}
              variant={view.passed ? 'secondary' : 'primary'}
            />
            <Button
              label={t('learning.quizBackToCourse')}
              onPress={view.onBack}
              variant={view.passed ? 'primary' : 'secondary'}
            />
          </View>
        </View>
      );
  }
};
