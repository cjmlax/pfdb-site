import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from 'react-oidc-context';
import { useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { fetchTable } from '../api/teable';
import ComboBox from '../components/ComboBox';
import FrogRowSlots from '../components/FrogRow';
import FrogTextInput from '../components/FrogTextInput';
import { IconMoon, IconSun } from '../components/IconTheme';
import IconVerified from '../components/IconVerified';
import { useFrogEntry } from '../hooks/useFrogEntry';
import { useFrogLook } from '../hooks/useFrogLook';
import { useFrogOptions, type FrogOptions } from '../hooks/useFrogOptions';
import { breedLevel } from '../utils/breeds';
import {
  EMPTY_FROG, decodeFrogParam, encodeFrogParam, frogName, isComplete, type CompleteFrogSel, type FrogSel,
} from '../utils/frogIds';
import { setLoopSeconds } from '../utils/frogArt';
import { downloadSetGif } from '../utils/setGif';
import { downloadSetImage, type SetImageMode } from '../utils/setImage';

const MAX_SET_FROGS = 8;
const MAX_TITLE = 40;
const URL_DELAY_MS = 300; // browsers limit how often a page may rewrite its URL

interface Row { key: number; sel: FrogSel }

// `frogs` are the set's frogs in order. One can be incomplete, but only while
// it's being changed. `draft` is the next empty slot; it joins `frogs` once it's
// a whole frog, so the list fills from the top without gaps.
interface SetState { frogs: Row[]; draft: Row; nextKey: number }

function initialState(sels: FrogSel[] = [], firstKey = 0): SetState {
  const frogs = sels.slice(0, MAX_SET_FROGS).map((sel, i) => ({ key: firstKey + i, sel }));
  const next = firstKey + frogs.length;
  return { frogs, draft: { key: next, sel: EMPTY_FROG }, nextKey: next + 1 };
}

function withSel(s: SetState, key: number, sel: FrogSel): SetState {
  if (key !== s.draft.key) return { ...s, frogs: s.frogs.map(f => (f.key === key ? { key, sel } : f)) };
  if (!isComplete(sel) || s.frogs.length >= MAX_SET_FROGS) return { ...s, draft: { key, sel } };
  return {
    frogs:   [...s.frogs, { key, sel }],
    draft:   { key: s.nextKey, sel: EMPTY_FROG },
    nextKey: s.nextKey + 1,
  };
}

function withMove(s: SetState, from: number, to: number): SetState {
  const frogs = [...s.frogs];
  [frogs[from], frogs[to]] = [frogs[to], frogs[from]];
  return { ...s, frogs };
}

// The page's theme, from the saved setting: on a fresh load the page's theme
// class isn't applied yet when this runs.
function pageTheme(): SetImageMode {
  const saved = localStorage.getItem('theme');
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function IconArrow({ down = false }: { down?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {down ? <path d="M12 5v14M5 12l7 7 7-7"/> : <path d="M12 19V5M5 12l7-7 7 7"/>}
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>
    </svg>
  );
}

// ── One slot ──────────────────────────────────────────────────────────────────

function SetRow({
  n, sel, inSet, disabled, level, options, onChange, onUp, onDown, onRemove,
}: {
  n: number;
  sel: FrogSel;
  inSet: boolean;    // already one of the set's frogs, so it must stay a valid one
  disabled: boolean;
  level: number | null;
  options: FrogOptions;
  onChange: (sel: FrogSel) => void;
  onUp?: () => void; // each control is greyed out without its handler
  onDown?: () => void;
  onRemove?: () => void;
}) {
  const { entry } = useFrogEntry();
  const complete = isComplete(sel);
  const statusText = complete ? 'Matches a known frog' : 'This entry is not a complete frog';
  return (
    <li className="set-row">
      <span className="set-row-label">Frog {n}</span>
      <div className="set-row-inputs">
        {entry === 'text' ? (
          <FrogTextInput
            label={`Frog ${n} ID or Name`}
            sel={sel}
            onChange={onChange}
            lookup={options.lookup}
            disabled={disabled}
            required={inSet}
          />
        ) : (
          <>
            <ComboBox label={`Frog ${n} Base Color`} placeholder="Base Color" options={options.baseOpts} presorted
              disabled={disabled} initialSelection={sel.base} onSelect={o => onChange({ ...sel, base: o })} />
            <ComboBox label={`Frog ${n} Secondary Color`} placeholder="Secondary Color" options={options.secOpts} presorted
              disabled={disabled} initialSelection={sel.sec} onSelect={o => onChange({ ...sel, sec: o })} />
            <ComboBox label={`Frog ${n} Breed`} placeholder="Breed" options={options.breedOpts} presorted
              disabled={disabled} initialSelection={sel.breed} onSelect={o => onChange({ ...sel, breed: o })} />
            {/* The text box has its own check mark or X. */}
            <span className="set-row-status">
              {inSet && (
                <span className={`set-row-mark is-${complete ? 'ok' : 'bad'}`} role="img" aria-label={statusText} title={statusText}>
                  <IconVerified ok={complete} />
                </span>
              )}
            </span>
          </>
        )}
      </div>
      <span className="set-row-level">Level: {level ?? '—'}</span>
      <div className="set-row-actions">
        <button type="button" disabled={!onUp} onClick={onUp} aria-label={`Move frog ${n} up`} title="Move up"><IconArrow /></button>
        <button type="button" disabled={!onDown} onClick={onDown} aria-label={`Move frog ${n} down`} title="Move down"><IconArrow down /></button>
        <button type="button" className="is-remove" disabled={!onRemove} onClick={onRemove} aria-label={`Remove frog ${n}`} title="Remove"><IconTrash /></button>
      </div>
    </li>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SetBuilder() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const options = useFrogOptions();
  const { lookup } = options;
  const { data: breeds } = useQuery({ queryKey: ['table', 'breeds'], queryFn: () => fetchTable('breeds') });

  const [set, setSet] = useState<SetState>(initialState);
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<SetImageMode>(pageTheme);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [gifPercent, setGifPercent] = useState<number | null>(null); // while a GIF is being made
  const rowRef = useRef<HTMLDivElement>(null);

  // The set lives in the URL (?frogs=18:11:0_18:4:0&title=…) so it can be shared
  // and survives signing in. It's read on arrival and on any later navigation,
  // except the page's own rewrites below (marked `own`).
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const own = (location.state as { own?: boolean } | null)?.own === true;
  if (lookup && loadedKey !== location.key && (loadedKey === null || !own)) {
    const params = new URLSearchParams(location.search);
    setLoadedKey(location.key);
    setSet(s => initialState(decodeFrogParam(params.get('frogs'), lookup), s.nextKey));
    setTitle((params.get('title') ?? '').slice(0, MAX_TITLE));
    setNotice(null);
  }

  const frogs = set.frogs;
  const complete = frogs.map(f => f.sel).filter((s): s is CompleteFrogSel => isComplete(s));
  const allValid = complete.length === frogs.length;
  const ready = allValid && frogs.length > 0;
  const frogString = lookup ? encodeFrogParam(complete, lookup) : '';
  const cleanTitle = title.trim();
  // Written by hand to keep the Frog_IDs' colons readable, as in frogSearch.
  const parts = [frogString && `frogs=${frogString}`, cleanTitle && new URLSearchParams({ title: cleanTitle }).toString()].filter(Boolean);
  const search = parts.length ? `?${parts.join('&')}` : '';

  // A frog that's mid-change leaves the last valid set in the URL.
  const loaded = loadedKey !== null;
  useEffect(() => {
    if (!loaded || !allValid || search === location.search) return;
    const timer = setTimeout(() => navigate({ search }, { replace: true, state: { own: true } }), URL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [loaded, allValid, search, location.search, navigate]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const levelByBreed = useMemo(() => new Map((breeds ?? []).map(b => [b.id, breedLevel(b)])), [breeds]);
  const levelOf = (sel: FrogSel): number | null => {
    const level = isComplete(sel) ? levelByBreed.get(sel.breed.id) : undefined;
    return level !== undefined && Number.isFinite(level) ? level : null;
  };
  // The level a player needs to complete the set alone: its highest frog's.
  const levels = frogs.map(f => levelOf(f.sel)).filter((n): n is number => n !== null);
  const minLevel = levels.length ? Math.max(...levels) : null;

  function save() {
    if (!auth.isAuthenticated) {
      void auth.signinRedirect({ state: { returnTo: location.pathname + search } });
      return;
    }
    // TODO: save to the user's account once that's designed.
    setNotice('Saving sets to your account is coming soon.');
  }

  async function copy() {
    setNotice(null);
    try {
      await navigator.clipboard.writeText(frogString);
      setCopied(true);
    } catch {
      setNotice(`Your browser blocked copying. The set's string is ${frogString}`);
    }
  }

  async function download(detailed: boolean) {
    setNotice(null);
    try {
      await downloadSetImage({
        slots: [...(rowRef.current?.children ?? [])] as HTMLElement[],
        title: cleanTitle,
        mode,
        details: detailed
          ? { frogs: complete.map(s => ({ name: frogName(s), level: levelOf(s) })), minLevel }
          : undefined,
      });
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  // Offered only when something in the set moves.
  const lookOf = useFrogLook();
  const looks = complete.map(s => lookOf(s.base.id, s.sec.id, s.breed.id));
  const animated = setLoopSeconds(looks) !== null;

  async function downloadGif() {
    setNotice(null);
    setGifPercent(0);
    try {
      await downloadSetGif({ looks, title: cleanTitle, mode, onProgress: f => setGifPercent(Math.floor(f * 100)) });
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setGifPercent(null);
    }
  }

  const last = frogs.length - 1;
  const nextMode = mode === 'dark' ? 'light' : 'dark';
  const emptyRows = Array.from({ length: MAX_SET_FROGS - frogs.length }, (_, i) =>
    (i === 0 ? set.draft : { key: `empty-${frogs.length + i}`, sel: EMPTY_FROG }));

  return (
    <div>
      <h1>Set Builder</h1>
      <p className="search-hint" style={{ marginTop: 0 }}>
        Design your own set of up to {MAX_SET_FROGS} frogs. Frogs appear left to right in the order they're listed, and the
        same frog can be used more than once. The page's link always holds your set, so you can bookmark or share it.
      </p>

      <div className={`set-stage is-${mode}`}>
        <button
          type="button"
          className="set-stage-mode"
          onClick={() => setMode(nextMode)}
          aria-label={`Switch to a ${nextMode} background`}
          title={`Switch to a ${nextMode} background (also used for downloads)`}
        >
          {mode === 'dark' ? <IconSun /> : <IconMoon />}
        </button>
        <div className="frog-row-box">
          <div className="frog-row" ref={rowRef}>
            <FrogRowSlots frogs={frogs} />
          </div>
        </div>
        {loaded && frogs.length === 0 && <p className="set-stage-empty">Enter a frog below to display the set</p>}
      </div>

      <div className="set-toolbar">
        <input
          className="search-input set-title"
          type="text"
          value={title}
          maxLength={MAX_TITLE}
          placeholder="Set Title"
          aria-label="Set title"
          disabled={!loaded}
          onChange={e => setTitle(e.target.value)}
        />
        <button type="button" className="csv-btn" onClick={save}>
          {auth.isAuthenticated ? 'Save to Account' : 'Sign in to Save'}
        </button>
        <button type="button" className="csv-btn" disabled={!ready} onClick={() => void copy()}>
          {copied ? 'Copied!' : 'Copy String to Clipboard'}
        </button>
        <button type="button" className="csv-btn" disabled={!ready} onClick={() => void download(false)}>Download Frog Image</button>
        <button type="button" className="csv-btn" disabled={!ready} onClick={() => void download(true)}>Download Detailed Set Image</button>
        {(animated || gifPercent !== null) && (
          <button type="button" className="csv-btn" disabled={!ready || gifPercent !== null} onClick={() => void downloadGif()}>
            {gifPercent === null ? 'Download Animated GIF' : `Creating GIF… ${gifPercent}%`}
          </button>
        )}
      </div>
      <p className="set-notice" role="status">{notice}</p>
      <p className="set-min-level">Minimum Level: {minLevel ?? '—'}</p>

      <ol className="set-rows">
        {frogs.map((f, i) => (
          <SetRow
            key={f.key}
            n={i + 1}
            sel={f.sel}
            inSet
            disabled={false}
            level={levelOf(f.sel)}
            options={options}
            onChange={sel => setSet(s => withSel(s, f.key, sel))}
            onUp={i > 0 ? () => setSet(s => withMove(s, i, i - 1)) : undefined}
            onDown={i < last ? () => setSet(s => withMove(s, i, i + 1)) : undefined}
            onRemove={() => setSet(s => ({ ...s, frogs: s.frogs.filter(x => x.key !== f.key) }))}
          />
        ))}
        {emptyRows.map((r, i) => (
          <SetRow
            key={r.key}
            n={frogs.length + i + 1}
            sel={r.sel}
            inSet={false}
            disabled={i > 0 || !loaded || !allValid}
            level={null}
            options={options}
            onChange={sel => setSet(s => withSel(s, set.draft.key, sel))}
          />
        ))}
      </ol>
    </div>
  );
}
