import type { ReactNode } from 'react';
import FrogSprite from './FrogSprite';
import { frogName, isComplete, type FrogSel } from '../utils/frogIds';

export interface FrogRowItem {
  key: string | number;
  sel: FrogSel | null;
}

// A set drawn as in the game: a row of frogs, alternately facing up and down,
// with every pair of eyes on one line. Goes inside a .frog-row, which centers
// and sizes it. A frog that can't be drawn keeps its place, so the rest don't flip.
export default function FrogRowSlots({ frogs }: { frogs: FrogRowItem[] }): ReactNode {
  return frogs.map(({ key, sel }) => (
    <span key={key} className="frog-row-slot">
      {sel && isComplete(sel) && (
        <FrogSprite baseId={sel.base.id} secId={sel.sec.id} breedId={sel.breed.id} title={frogName(sel)} />
      )}
    </span>
  ));
}
