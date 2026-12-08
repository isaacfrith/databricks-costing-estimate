import { useState } from 'react';

type Status = 'idle' | 'copied' | 'failed';

const LABELS: Record<Status, string> = {
  idle: 'Copy share link',
  copied: 'Link copied',
  failed: 'Copy the address bar to share',
};

/** The address bar always holds the whole Estimate, so sharing is copying the URL. */
export function ShareButton({ disabled }: { disabled: boolean }) {
  const [status, setStatus] = useState<Status>('idle');

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    window.setTimeout(() => setStatus('idle'), 2500);
  };

  return (
    <button type="button" className="button" onClick={share} disabled={disabled} aria-live="polite">
      {LABELS[status]}
    </button>
  );
}
