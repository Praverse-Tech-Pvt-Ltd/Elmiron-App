import { useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { BodyText, Heading, Label } from './Text';
import { Button } from './Button';
import { Card } from './Card';
import { CitationSpan } from './CitationSpan';
import type { CitationSpanProps } from './CitationSpan';
import { TextField } from './TextField';
import { useT } from './i18n';
import type { TextKey } from './i18n';
import { makeStyles } from './theme';

/**
 * Phase 1 §05: "what happened · the evidence · your reply." In that order, and all
 * three every time.
 *
 * `citation` is required, not optional. §05 calls the citation the atom of
 * contestability and says every finding has one; a `FindingCard` that could render
 * without evidence would be a coaching claim the MR cannot check, which is the
 * thing this design is built to prevent.
 *
 * The reply is the MR's, and the footer says plainly who sees it and when. The
 * sequence matters: the MR reads the finding *before* their manager acts on it,
 * and their reply travels with it. That is written on the card rather than in a
 * help page because it is the difference between coaching and surveillance, and it
 * is only true if the MR knows it.
 *
 * Nothing here is a score and nothing is compared to anyone else — so this
 * component has no rating, no numeric field and no place to put one.
 */
export type FindingKind = 'worked-well' | 'try-this';

export interface FindingCardProps {
  readonly kind: FindingKind;
  /** What happened, in one sentence. */
  readonly summary: string;
  readonly citation: CitationSpanProps;
  /** The MR's reply, once written. Undefined means they have not replied yet. */
  readonly reply?: string;
  readonly onReply: (reply: string) => void;
}

const TITLES: Readonly<Record<FindingKind, TextKey>> = {
  'worked-well': 'analysis.workedWell',
  'try-this': 'analysis.oneThingToTry',
};

const useStyles = makeStyles((theme) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: tokens.space.sm },
  keel: { width: 3, alignSelf: 'stretch', borderRadius: tokens.radius.pill },
  workedWell: { backgroundColor: theme.color.success },
  tryThis: { backgroundColor: theme.color.attention },
  footer: {
    borderTopWidth: 1,
    borderTopColor: theme.color.hairline,
    paddingTop: tokens.space.sm,
    gap: tokens.space.xs,
  },
  composer: { gap: tokens.space.sm },
  row: { flexDirection: 'row', gap: tokens.space.sm },
  grow: { flex: 1 },
}));

export const FindingCard = ({
  kind,
  summary,
  citation,
  reply,
  onReply,
}: FindingCardProps): ReactNode => {
  const styles = useStyles();
  const { t } = useT();
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState(reply ?? '');

  return (
    <Card>
      <View style={styles.head}>
        <View style={[styles.keel, kind === 'worked-well' ? styles.workedWell : styles.tryThis]} />
        <Heading>{t(TITLES[kind])}</Heading>
      </View>

      <BodyText>{summary}</BodyText>

      <CitationSpan {...citation} />

      {reply === undefined ? null : (
        <View>
          <Label muted>{t('reply.title')}</Label>
          <BodyText>{reply}</BodyText>
        </View>
      )}

      {composing ? (
        <View style={styles.composer}>
          <TextField label={t('reply.composeLabel')} onChangeText={setDraft} value={draft} />
          <View style={styles.row}>
            <View style={styles.grow}>
              <Button
                label={t('reply.send')}
                onPress={() => {
                  onReply(draft);
                  setComposing(false);
                }}
              />
            </View>
            <Button
              label={t('common.cancel')}
              onPress={() => {
                setDraft(reply ?? '');
                setComposing(false);
              }}
              variant="quiet"
            />
          </View>
        </View>
      ) : (
        <Button
          label={reply === undefined ? t('reply.add') : t('reply.edit')}
          onPress={() => {
            setComposing(true);
          }}
          variant="secondary"
        />
      )}

      <View style={styles.footer}>
        <Label muted>{t('analysis.seenFirstFooter')}</Label>
        <Label muted>{t('analysis.notAScore')}</Label>
      </View>
    </Card>
  );
};
