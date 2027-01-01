import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { fetchTable } from '../api/teable';
import ComboBox from '../components/ComboBox';
import FrogRowSlots from '../components/FrogRow';
import FrogTextInput from '../components/FrogTextInput';
import { IconMoon, IconPhone, IconSun } from '../components/IconTheme';
import IconVerified from '../components/IconVerified';
import SetDownloadDialog from '../components/SetDownloadDialog';
import OptionMenu, { type MenuOption } from '../components/OptionMenu';
import { useFrogEntry } from '../hooks/useFrogEntry';
import { useFrogLook } from '../hooks/useFrogLook';
import { useFrogOptions, type FrogOptions } from '../hooks/useFrogOptions';
import { breedLevel } from '../utils/breeds';
import {
  EMPTY_FROG, MAX_SET_FROGS, decodeFrogParam, encodeFrogParam, frogId, frogName, gameSetCode, isComplete,
  type CompleteFrogSel, type FrogSel,
} from '../utils/frogIds';
import { setLoopSeconds } from '../utils/frogArt';
import { BASIC_DOWNLOAD, DETAILED_DOWNLOAD, type SetDownloadChoices } from '../utils/setDownloadChoices';
import { downloadSetGif } from '../utils/setGif';
import { downloadSetImage, type SetImageMode, type SetText } from '../utils/setImage';

const MAX_TITLE = 40;
const URL_DELAY_MS = 300; // browsers limit how often a page may rewrite its URL

const MODES: MenuOption<SetImageMode>[] = [
  { value: 'light', label: 'Light theme', icon: <IconSun /> },
  { value: 'dark',  label: 'Dark theme',  icon: <IconMoon /> },
  { value: 'app',   label: 'App theme',   icon: <IconPhone /> },
];

type CopyFormat = 'url' | 'app' | 'pfdb';
const COPY_FORMATS: MenuOption<CopyFormat>[] = [
  { value: 'url',  label: 'Full URL' },
  { value: 'app',  label: 'App String' },
  { value: 'pfdb', label: 'PFDB String' },
];

type DownloadKind = 'image' | 'gif' | 'detailed-image' | 'detailed-gif' | 'custom';

const BUTTON_RESET_MS = 2000; // how long a menu button shows what it just did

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

// Puts a copy of a frog directly below it.
function withClone(s: SetState, key: number): SetState {
  const i = s.frogs.findIndex(f => f.key === key);
  if (i < 0 || s.frogs.length >= MAX_SET_FROGS) return s;
  return { ...s, frogs: s.frogs.toSpliced(i + 1, 0, { key: s.nextKey, sel: s.frogs[i].sel }), nextKey: s.nextKey + 1 };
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

function IconInfo() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/>
      <path d="M12 16v-5M12 8h.01"/>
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

function IconClone() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="9" cy="12" r="7"/>
      <circle cx="15" cy="12" r="7"/>
    </svg>
  );
}

// A menu button's text, and what replaces it for a moment after it's used.
function SwapText({ text, swapped, showSwapped }: { text: string; swapped: string; showSwapped: boolean }) {
  return (
    <span className="set-menu-text">
      <span style={{ visibility: showSwapped ? 'hidden' : undefined }}>{text}</span>
      <span style={{ visibility: showSwapped ? undefined : 'hidden' }}>{swapped}</span>
    </span>
  );
}

// ── One slot ──────────────────────────────────────────────────────────────────

function SetRow({
  n, sel, inSet, disabled, level, options, onChange, onFilled, onUp, onDown, onRemove, onClone, cloneTitle = 'Clone',
}: {
  n: number;
  sel: FrogSel;
  inSet: boolean;    // already one of the set's frogs, so it must stay a valid one
  disabled: boolean;
  level: number | null;
  options: FrogOptions;
  onChange: (sel: FrogSel) => void;
  onFilled?: (change: 1 | -1) => void; // counts the row's boxes holding text
  onUp?: () => void; // each control is greyed out without its handler
  onDown?: () => void;
  onRemove?: () => void;
  onClone?: () => void;
  cloneTitle?: string;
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
            onFilled={onFilled}
          />
        ) : (
          <>
            <ComboBox label={`Frog ${n} Base Color`} placeholder="Base Color" options={options.baseOpts} presorted
              disabled={disabled} initialSelection={sel.base} onFilled={onFilled} onSelect={o => onChange({ ...sel, base: o })} />
            <ComboBox label={`Frog ${n} Secondary Color`} placeholder="Secondary Color" options={options.secOpts} presorted
              disabled={disabled} initialSelection={sel.sec} onFilled={onFilled} onSelect={o => onChange({ ...sel, sec: o })} />
            <ComboBox label={`Frog ${n} Breed`} placeholder="Breed" options={options.breedOpts} presorted
              disabled={disabled} initialSelection={sel.breed} onFilled={onFilled} onSelect={o => onChange({ ...sel, breed: o })} />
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
        <button type="button" disabled={!onClone} onClick={onClone} aria-label={`Clone frog ${n}`} title={cloneTitle}><IconClone /></button>
      </div>
    </li>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SetBuilder() {
  const location = useLocation();
  const navigate = useNavigate();
  const options = useFrogOptions();
  const { lookup } = options;
  const { data: breeds } = useQuery({ queryKey: ['table', 'breeds'], queryFn: () => fetchTable('breeds') });

  const [set, setSet] = useState<SetState>(initialState);
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<SetImageMode>(pageTheme);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(0); // copies made since the button last reset
  const [started, setStarted] = useState(0); // the same for downloads
  const [makingGif, setMakingGif] = useState(false);
  const [customizing, setCustomizing] = useState(false);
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
  const frogString = lookup ? encodeFrogParam(complete, lookup) : ''; // the site's own format, as in the URL
  const ids = complete.map(s => lookup && frogId(s, lookup));
  const setCode = gameSetCode(ids.filter(id => id !== null)); // the game's format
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
    const timer = setTimeout(() => setCopied(0), BUTTON_RESET_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(() => setStarted(0), BUTTON_RESET_MS);
    return () => clearTimeout(timer);
  }, [started]);

  const levelByBreed = useMemo(() => new Map((breeds ?? []).map(b => [b.id, breedLevel(b)])), [breeds]);
  const levelOf = (sel: FrogSel): number | null => {
    const level = isComplete(sel) ? levelByBreed.get(sel.breed.id) : undefined;
    return level !== undefined && Number.isFinite(level) ? level : null;
  };
  // The level a player needs to complete the set alone: its highest frog's.
  const levels = frogs.map(f => levelOf(f.sel)).filter((n): n is number => n !== null);
  const minLevel = levels.length ? Math.max(...levels) : null;

  async function copy(format: CopyFormat) {
    // The URL is built here because the address bar's lags a moment behind edits.
    const text = {
      url:  window.location.origin + location.pathname + search,
      app:  setCode,
      pfdb: frogString,
    }[format];
    setNotice(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(n => n + 1);
    } catch {
      setNotice(`Your browser blocked copying. The set's ${format === 'url' ? 'URL' : 'string'} is ${text}`);
    }
  }

  // GIFs are offered only when something in the set moves.
  const lookOf = useFrogLook();
  const looks = complete.map(s => lookOf(s.base.id, s.sec.id, s.breed.id));
  const animated = setLoopSeconds(looks) !== null;

  function downloadText(c: SetDownloadChoices): SetText {
    const columns = [
      { on: c.names,  strong: true, texts: complete.map(frogName) },
      { on: c.levels, texts: complete.map(s => `Lvl:${levelOf(s) ?? '—'}`) },
      { on: c.ids,    texts: ids.map(id => id ?? '—') },
    ];
    return {
      title:    c.title ? cleanTitle : '',
      minLevel: c.minLevel ? `Min Lvl: ${minLevel ?? '—'}` : '',
      code:     { none: '', pfdb: frogString, app: setCode }[c.code],
      list:     c.list ? columns.filter(col => col.on) : [],
    };
  }

  async function download(choices: SetDownloadChoices, background: SetImageMode, suffix: string) {
    const shared = { text: downloadText(choices), mode: background, fileName: { title: cleanTitle, suffix } };
    setNotice(null);
    setStarted(n => n + 1);
    setMakingGif(choices.animated);
    try {
      if (choices.animated) await downloadSetGif({ looks, ...shared });
      else await downloadSetImage({ slots: [...(rowRef.current?.children ?? [])] as HTMLElement[], ...shared });
    } catch (e) {
      setNotice((e as Error).message);
      setStarted(0);
    } finally {
      setMakingGif(false);
    }
  }

  const closeCustomize = useCallback(() => setCustomizing(false), []);

  function pickDownload(kind: DownloadKind) {
    if (kind === 'custom') { setCustomizing(true); return; }
    const detailed = kind.startsWith('detailed');
    void download(
      { ...(detailed ? DETAILED_DOWNLOAD : BASIC_DOWNLOAD), animated: kind.endsWith('gif') },
      mode,
      detailed ? ' (detailed)' : '',
    );
  }

  const gifOption = { disabled: !animated, title: animated ? undefined : 'Only for sets with an animated frog' };
  const downloadOptions: MenuOption<DownloadKind>[] = [
    { value: 'image',          label: 'Basic Image' },
    { value: 'gif',            label: 'Basic GIF', ...gifOption },
    { value: 'detailed-image', label: 'Detailed Image' },
    { value: 'detailed-gif',   label: 'Detailed GIF', ...gifOption },
    { value: 'custom',         label: 'Customize' },
  ];

  // A clone may not push out a frog that's being entered in the last free slot.
  const [draftBoxes, countDraftBox] = useReducer((n: number, change: 1 | -1) => n + change, 0);
  const canClone = frogs.length + (draftBoxes > 0 ? 1 : 0) < MAX_SET_FROGS;

  const last = frogs.length - 1;
  const emptyRows = Array.from({ length: MAX_SET_FROGS - frogs.length }, (_, i) =>
    (i === 0 ? set.draft : { key: `empty-${frogs.length + i}`, sel: EMPTY_FROG }));

  return (
    <div>
      <h1>Set Builder</h1>
      <p className="search-hint" style={{ marginTop: 0 }}>
        This page allows you to design and share your own frog sets. As frogs are added, their preview appears in the
        box below. Frogs can be reordered, removed, or cloned with the icons beside them. Use the options below the
        set preview box to download and share.</p>
      <div className={`set-stage is-${mode}`}>
        <OptionMenu label="Background (also used for downloads)" options={MODES} value={mode} onChange={setMode} iconOnly />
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
        {/* TODO: save to the user's account (signing in first) once that's designed. */}
        <button type="button" className="csv-btn" disabled title="Feature coming soon.">
          Save to Account
        </button>
        <OptionMenu
          label="Copy to clipboard as"
          options={COPY_FORMATS}
          onChange={format => void copy(format)}
          disabled={!ready}
          text={<SwapText text="Copy to Clipboard" swapped="Copied!" showSwapped={copied > 0} />}
        />
        <OptionMenu
          label="Download"
          options={downloadOptions}
          onChange={pickDownload}
          disabled={!ready || makingGif}
          text={<SwapText text="Download" swapped="Initiating..." showSwapped={started > 0 || makingGif} />}
        />
      </div>
      {customizing && (
        <SetDownloadDialog
          hasTitle={cleanTitle !== ''}
          canAnimate={animated}
          modes={MODES}
          pageMode={mode}
          onDownload={(choices, background) => { setCustomizing(false); void download(choices, background, ' (custom)'); }}
          onClose={closeCustomize}
        />
      )}
      <p className="set-notice" role="status">{notice}</p>
      <div className="set-min-level">
        <button type="button" className="set-info" aria-label="About the minimum level" aria-describedby="set-min-level-help">
          <IconInfo />
        </button>
        <span className="set-info-text" role="tooltip" id="set-min-level-help">
          The minimum player level required to complete the set without gifted frogs. This will match the highest level frog in the set.
        </span>
        Minimum Level: {minLevel ?? '—'}
      </div>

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
            onClone={canClone && isComplete(f.sel) ? () => setSet(s => withClone(s, f.key)) : undefined}
            cloneTitle={canClone ? undefined : `A set holds up to ${MAX_SET_FROGS} frogs`}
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
            onFilled={i === 0 ? countDraftBox : undefined}
          />
        ))}
      </ol>
    </div>
  );
}
