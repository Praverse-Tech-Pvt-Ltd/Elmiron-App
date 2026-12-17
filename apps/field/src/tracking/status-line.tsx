import type { ReactNode } from 'react';
import { Banner, useT } from '@fieldforce/ui';
import { useLiveTracker } from './tracker';

/**
 * `FE-W71` — live location is never silent. Whatever state it is in, this line says so, on Today and
 * on Me, with the way to the notice and the controls. Renders nothing only when the build has live
 * tracking off or the user is not a rep — when there is nothing to be silent about.
 */
export const LiveTrackingStatusLine = ({
  onOpen,
  compact = false,
}: {
  readonly onOpen: () => void;
  /** Today: the start/stop button sits right under this card, so the notice link is left to Me. */
  readonly compact?: boolean;
}): ReactNode => {
  const { t } = useT();
  const tracker = useLiveTracker();
  if (tracker === null) return null;
  const { line, status } = tracker;
  const controlsBelow = compact && status !== null && status.notice !== null && status.accepted;
  return (
    <Banner
      tone={line.tone}
      title={line.title}
      {...(line.detail === null ? {} : { detail: line.detail })}
      // While today is open the Stop button sits right under this card, and the link only opens the
      // notice the rep has already accepted: dropping it keeps Today on one screen.
      {...(controlsBelow ? {} : { action: { label: t('tracking.open'), onPress: onOpen } })}
    />
  );
};
