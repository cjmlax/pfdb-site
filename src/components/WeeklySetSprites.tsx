import { useMemo } from 'react';
import { Link } from 'react-router';
import FrogRowSlots from './FrogRow';
import { useFrogOptions } from '../hooks/useFrogOptions';
import { matchFrogText } from '../utils/frogIds';

// A weekly set drawn live as a row of frogs. `names` are the set's frog fullnames
// in slot order, without the empty slots. Goes inside a .frog-row-box. With `to`,
// the row is a link; it's out of the tab order because it repeats the set name's.
export function NamedFrogRow({ names, to }: { names: string[]; to?: string }) {
  const { lookup } = useFrogOptions();
  const joined = names.join('\n');
  const frogs = useMemo(
    () => joined.split('\n').map((name, i) => ({ key: i, sel: lookup && matchFrogText(name.trim(), lookup) })),
    [joined, lookup],
  );
  return to
    ? <Link to={to} className="frog-row plain-link" tabIndex={-1}><FrogRowSlots frogs={frogs} /></Link>
    : <div className="frog-row"><FrogRowSlots frogs={frogs} /></div>;
}

// The home page card's picture of the current set.
export default function WeeklySetSprites({ names, to }: { names: string[]; to: string }) {
  return (
    <div className="frog-row-box weekly-sprites">
      <NamedFrogRow names={names} to={to} />
    </div>
  );
}
