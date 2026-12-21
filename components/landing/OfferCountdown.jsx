'use client';

import { useEffect, useState } from 'react';

/**
 * Time left on the offer. `endsAt` is one real moment, the same for everyone;
 * a clock that restarts for each visitor is false urgency. It disappears when
 * the time is up.
 */
export default function OfferCountdown({ endsAt, sample = false }) {
  // Null until mounted: the server's clock is not the visitor's.
  const [left, setLeft] = useState(null);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(endsAt).getTime() - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  if (left === 0) return null;

  const s = Math.floor((left || 0) / 1000);
  const days = Math.floor(s / 86400);
  const parts = [
    ...(days ? [['Days', days]] : []),
    ['Hours', Math.floor(s / 3600) % 24], ['Minutes', Math.floor(s / 60) % 60], ['Seconds', s % 60],
  ];

  return (
    <div className="mt-3">
      <p className="text-[14.5px] font-medium text-[#f3d58d]">Offer ends in</p>
      <div className="mt-1.5 flex justify-center gap-2.5 lg:justify-start" role="timer">
        {parts.map(([label, value]) => (
          <span key={label} className="w-[66px] rounded-lg border border-[#f3d58d]/50 bg-black/30 py-1 text-center">
            <span className="block text-[22px] font-bold leading-tight tabular-nums">{left === null ? '--' : String(value).padStart(2, '0')}</span>
            <span className="block text-[12px] text-white/80">{label}</span>
          </span>
        ))}
      </div>
      {sample ? <p className="mt-1.5 text-[12px] text-white/70">Sample timer, for design preview</p> : null}
    </div>
  );
}
