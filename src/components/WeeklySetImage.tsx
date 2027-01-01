import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchWeeklySetImages, setSheetUrl, setStillUrl, type WeeklySetImageInfo } from '../api/weeklyImages';
import { LOOP_FRAME_MS } from '../utils/frogArt';
import { reducedMotion } from '../utils/motion';
import { NamedFrogRow } from './WeeklySetSprites';

// How far outside the table's visible area rows start loading.
const PRELOAD_MARGIN = '200px';

// A weekly set's picture for the Weekly Sets table: the worker's stored image,
// or the frogs drawn live if there isn't one. Only rows near the visible part of
// the table hold anything, which keeps long tables light.
export default function WeeklySetImage({ setId, names }: { setId: string; names: string[] }) {
  const { data: images, isPending } = useQuery({
    queryKey:  ['weekly-images'],
    queryFn:   fetchWeeklySetImages,
    staleTime: 5 * 60 * 1000,
    retry:     1,
  });
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [failedHash, setFailedHash] = useState<string | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // The table scrolls inside its own wrapper, so the margin is measured from that.
    const observer = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {
      root: box.closest('.table-wrapper'), rootMargin: PRELOAD_MARGIN,
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const image = images?.[setId];
  const stored = image && image.hash !== failedHash ? image : null;
  return (
    <div ref={boxRef} className="weekly-set-image frog-row-box">
      {!near || isPending || names.length === 0 ? null
        : stored ? <StoredImage key={stored.hash} image={stored} label={names.join(', ')} onError={() => setFailedHash(stored.hash)} />
        : <NamedFrogRow names={names} />}
    </div>
  );
}

function StoredImage({ image, label, onError }: { image: WeeklySetImageInfo; label: string; onError: () => void }) {
  const [sheetReady, setSheetReady] = useState(false);
  const moves = image.frames > 1 && !reducedMotion();

  // The still shows until the much larger sheet has loaded, or for good if it can't.
  useEffect(() => {
    if (!moves) return;
    let cancelled = false;
    const sheet = new Image();
    sheet.src = setSheetUrl(image.hash);
    sheet.decode().then(() => { if (!cancelled) setSheetReady(true); }).catch(() => {});
    return () => { cancelled = true; };
  }, [moves, image.hash]);

  const size = { width: image.width / 2, height: image.height / 2 };
  return moves && sheetReady
    ? <SheetPlayer image={image} label={label} />
    : <img src={setStillUrl(image.hash)} alt={label} {...size} onError={onError} />;
}

// Plays a sprite sheet by moving it behind a one-frame window: along a row, then
// down to the next. Both animations count from time zero on the page's clock
// rather than from when they start, so every set shows the same moment of the
// loop, and Chroma and Flagro also match frogs drawn live.
function SheetPlayer({ image, label }: { image: WeeklySetImageInfo; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { hash, frames, cols } = image;
  const width = image.width / 2, height = image.height / 2, rows = frames / cols;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const play = (property: string, distance: number, steps: number, duration: number) => {
      const animation = el.animate({ [property]: ['0px', `${-distance}px`] }, {
        duration, easing: `steps(${steps})`, iterations: Infinity,
      });
      animation.startTime = 0;
      return animation;
    };
    const across = play('backgroundPositionX', width * cols, cols, cols * LOOP_FRAME_MS);
    const down   = play('backgroundPositionY', height * rows, rows, frames * LOOP_FRAME_MS);
    return () => { across.cancel(); down.cancel(); };
  }, [width, height, cols, rows, frames]);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      style={{
        width, height,
        backgroundImage: `url("${setSheetUrl(hash)}")`,
        backgroundSize: `${width * cols}px ${height * rows}px`,
      }}
    />
  );
}
