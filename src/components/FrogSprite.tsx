import { useEffect, useMemo, useRef } from 'react';
import { useFrogLook } from '../hooks/useFrogLook';
import { reducedMotion } from '../utils/motion';
import { VIEW_W, VIEW_H } from '../utils/frogArt';
import { createFrogRenderer, startAnimating, stopAnimating } from '../utils/frogRenderer';

// Renders a frog from its base color, secondary color and breed record ids.
// Renders nothing until the breed has sprites uploaded, so pages are unchanged
// for breeds without them.
export default function FrogSprite({
  baseId, secId, breedId, className, title,
}: {
  baseId: string | null; secId: string | null; breedId: string | null;
  className?: string; title?: string;
}) {
  const lookOf = useFrogLook();
  const look = useMemo(() => lookOf(baseId, secId, breedId), [lookOf, baseId, secId, breedId]);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // A stable key so a refetched-but-identical table doesn't restart the render.
  const lookKey = look ? JSON.stringify(look) : '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!look || !canvas) return;
    let cancelled = false;
    delete canvas.dataset.drawn; // set once the frog is on the canvas (setImage.ts checks it)
    let observer: IntersectionObserver | null = null;
    let renderer: Awaited<ReturnType<typeof createFrogRenderer>> | null = null;

    createFrogRenderer(canvas, look).then(r => {
      if (cancelled) return;
      renderer = r;
      r.draw(performance.now() / 1000);
      canvas.dataset.drawn = 'true';
      // Moving frogs only animate while on screen, and never under reduced motion.
      if (!r.animated || reducedMotion()) return;
      observer = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) startAnimating(r); else stopAnimating(r);
      });
      observer.observe(canvas);
    }).catch(() => {
      if (!cancelled) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (renderer) stopAnimating(renderer);
    };
    // lookKey stands in for look's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookKey]);

  if (!look) return null;
  return (
    <canvas
      ref={canvasRef}
      className={className}
      width={VIEW_W}
      height={VIEW_H}
      role="img"
      aria-label={title ?? 'Frog'}
    />
  );
}
