'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from '@/lib/useSession';
import dynamic from 'next/dynamic';

// The popup's code is fetched when it is about to be shown, not with the page.
const RequestWizard = dynamic(() => import('./RequestWizard'));

/**
 * Opens the enquiry popup for signed-out visitors, as the current site does.
 *
 * The current site fires it 12 seconds after every page load, so the same delay
 * is used and nothing is remembered between loads — a refresh brings it back.
 * It is skipped for anyone signed in, who has already told us who they are, and on the bottle page: the popup asks about
 * purifiers and repairs, which is not what its visitors came for.
 */

const DELAY_MS = 12_000;
const QUIET_PATH = '/personalised-water-bottle'; // and its /preview

export default function RequestWizardTrigger() {
  const { user, loading } = useSession();
  const quiet = usePathname().startsWith(QUIET_PATH);
  const [open, setOpen] = useState(false);

  // Opened once per page load. Without this the timer would restart the moment
  // the popup was closed and it would keep coming back on the same page.
  const [alreadyOpened, setAlreadyOpened] = useState(false);

  useEffect(() => {
    if (quiet || loading || user || alreadyOpened) return undefined;

    const timer = setTimeout(() => {
      setOpen(true);
      setAlreadyOpened(true);
    }, DELAY_MS);

    return () => clearTimeout(timer);
  }, [quiet, loading, user, alreadyOpened]);

  if (!open || quiet) return null;
  return <RequestWizard onClose={() => setOpen(false)} />;
}
