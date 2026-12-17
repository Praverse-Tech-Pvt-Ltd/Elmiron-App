import type { ReactNode } from 'react';
import { BodyText, Button, Card, Heading, Screen, Secondary, t, useLanguage } from '@fieldforce/ui';
import { elapsedLabel } from '../src/capture/recording';
import { useOwnVoiceNotes } from '../src/capture/own-voice-notes-device';
import { useBack } from '../src/navigation/back';
import { usePulledStore } from '../src/sync/pulled-store';
import { doctorsFromStore, visitsFromStore } from '../src/sync/selectors';
import { clockIn, dayMonthOfDate } from '../src/today/territory-day';

/**
 * My voice notes — every note the rep has sent, newest first, each with Play.
 *
 * The only other way to a note was the voice-note screen of its own visit, which is reached while
 * the visit is open. This is the place to come back to. The list and the playing are
 * `own-voice-notes-device.ts`: read as the signed-in rep, and every play is logged by the server.
 * The doctor and the day come from the visits already on the phone, so nothing here is fetched
 * twice; a note whose visit is not on this phone still plays, and just says "A visit".
 */
export default function VoiceNotes(): ReactNode {
  useLanguage();
  const back = useBack();
  const { store, zone } = usePulledStore();
  const own = useOwnVoiceNotes(null, 0);

  const visits = visitsFromStore(store);
  const doctors = doctorsFromStore(store);

  const lineFor = (visitId: string, recordedAt: string): string => {
    const visit = visits.find((candidate) => candidate.id === visitId);
    const doctor =
      visit === undefined
        ? undefined
        : doctors.find((candidate) => candidate.id === visit.doctorId);
    const day = visit?.visitDay == null ? null : dayMonthOfDate(visit.visitDay);
    const clock = clockIn(recordedAt, zone);
    return t('voiceNote.listLine', {
      doctor: doctor?.fullName ?? t('voiceNote.thisVisit'),
      when: day === null ? clock : `${day}, ${clock}`,
    });
  };

  return (
    <Screen scrollable onBack={back}>
      <Heading>{t('voiceNote.listTitle')}</Heading>
      <Secondary>{t('voiceNote.earlierHint')}</Secondary>
      {own.notes.length === 0 ? (
        <Card>
          <BodyText>{t('voiceNote.listEmpty')}</BodyText>
        </Card>
      ) : (
        own.notes.map((note) => (
          <Card key={note.id}>
            <BodyText>{lineFor(note.visitId, note.recordedAt)}</BodyText>
            <Secondary>
              {t('voiceNote.listLength', { length: elapsedLabel(note.seconds) })}
            </Secondary>
            <Button
              label={own.playingId === note.id ? t('voiceNote.playing') : t('voiceNote.play')}
              loading={own.playingId === note.id}
              onPress={() => {
                own.play(note.id);
              }}
              variant="secondary"
            />
          </Card>
        ))
      )}
      {own.problem === null ? null : <Secondary>{own.problem}</Secondary>}
    </Screen>
  );
}
