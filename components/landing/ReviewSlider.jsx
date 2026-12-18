'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Horizontal review slider: CSS scroll-snap does the sliding (and swiping on
 * phones); the arrows and dots only scroll the track. Children are the cards.
 */
export default function ReviewSlider({ children }) {
  const track = useRef(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    function update() {
      const total = Math.max(1, Math.round(el.scrollWidth / el.clientWidth));
      setPages(total);
      setPage(Math.round(el.scrollLeft / el.clientWidth));
      setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    }
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  function go(dir) {
    const el = track.current;
    el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  }

  const arrow =
    'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink-900 shadow-md ring-1 ring-line transition hover:text-primary-700 disabled:pointer-events-none disabled:opacity-0 md:flex';

  return (
    <div className="relative">
      <button type="button" aria-label="Previous reviews" onClick={() => go(-1)} disabled={edges.start} className={`${arrow} -left-5`}>
        <ChevronLeft size={20} aria-hidden="true" />
      </button>

      <div
        ref={track}
        className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>

      <button type="button" aria-label="Next reviews" onClick={() => go(1)} disabled={edges.end} className={`${arrow} -right-5`}>
        <ChevronRight size={20} aria-hidden="true" />
      </button>

      {pages > 1 ? (
        <div className="mt-5 flex justify-center gap-2">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => track.current.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })}
              className={`h-2 rounded-full transition-all ${i === page ? 'w-6 bg-primary-600' : 'w-2 bg-line-strong hover:bg-ink-300'}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
