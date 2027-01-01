import { useEffect, useState, type ReactNode } from 'react';
import { loadDownloadChoices, saveDownloadChoices, type SetDownloadChoices } from '../utils/setDownloadChoices';
import type { SetImageMode } from '../utils/setImage';
import type { MenuOption } from './OptionMenu';

// Picks what a Set Builder download shows, starting from the choices last
// downloaded with. Ones the current set can't use are greyed out but kept.
export default function SetDownloadDialog({ hasTitle, canAnimate, modes, pageMode, onDownload, onClose }: {
  hasTitle:    boolean;
  canAnimate:  boolean;
  modes:       readonly MenuOption<SetImageMode>[];
  pageMode:    SetImageMode; // the background until one has been downloaded with
  onDownload:  (choices: SetDownloadChoices, mode: SetImageMode) => void;
  onClose:     () => void;
}) {
  const [saved] = useState(() => loadDownloadChoices(pageMode));
  const [choices, setChoices] = useState(saved.choices);
  const [mode, setMode] = useState(saved.mode);
  const change = (part: Partial<SetDownloadChoices>) => setChoices(c => ({ ...c, ...part }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function submit() {
    saveDownloadChoices(choices, mode);
    onDownload({ ...choices, animated: choices.animated && canAnimate }, mode);
  }

  const check = (key: 'title' | 'minLevel' | 'list' | 'names' | 'levels' | 'ids', label: ReactNode, disabled = false) => (
    <label className={`set-download-check${disabled ? ' is-disabled' : ''}`}>
      <input
        type="checkbox"
        checked={choices[key] && !disabled}
        disabled={disabled}
        onChange={e => change({ [key]: e.target.checked })}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <div className="lightbox-overlay" onClick={onClose}>
      <div
        className="crop-modal verify-modal set-download-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="set-download-title"
        onClick={e => e.stopPropagation()}
      >
        <h2 id="set-download-title">Customize download</h2>
        <form onSubmit={e => { e.preventDefault(); submit(); }}>
          <label className="set-download-field">
            <span>Type</span>
            <select
              className="search-input"
              autoFocus
              value={choices.animated && canAnimate ? 'animated' : 'still'}
              onChange={e => change({ animated: e.target.value === 'animated' })}
            >
              <option value="still">Still (PNG)</option>
              <option value="animated" disabled={!canAnimate}>
                {canAnimate ? 'Animated (GIF)' : 'Animated (no animated frogs in this set)'}
              </option>
            </select>
          </label>
          <label className="set-download-field">
            <span>Background</span>
            <select className="search-input" value={mode} onChange={e => setMode(e.target.value as SetImageMode)}>
              {modes.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
          <label className="set-download-field">
            <span>Set string</span>
            <select
              className="search-input"
              value={choices.code}
              onChange={e => change({ code: e.target.value as SetDownloadChoices['code'] })}
            >
              <option value="none">None</option>
              <option value="app">App String</option>
              <option value="pfdb">PFDB String</option>
            </select>
          </label>

          {check('title', hasTitle ? 'Title' : 'Title (none entered)', !hasTitle)}
          {check('minLevel', 'Minimum level')}
          {check('list', 'Frog list')}
          {choices.list && (
            <div className="set-download-columns" role="group" aria-label="Frog list columns">
              {check('names', 'Names')}
              {check('levels', 'Levels')}
              {check('ids', 'IDs')}
              {!choices.names && !choices.levels && !choices.ids && (
                <p className="search-hint">Choose at least one for the list to show.</p>
              )}
            </div>
          )}

          <div className="crop-footer">
            <span />
            <div className="crop-buttons">
              <button type="submit" className="csv-btn">Download</button>
              <button type="button" className="csv-btn" onClick={onClose}>Cancel</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
