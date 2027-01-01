import type { SetImageMode } from './setImage';

// What a Set Builder download shows. The Customize dialog's choices, and its
// background, are kept in the browser for next time.

export interface SetDownloadChoices {
  animated: boolean;
  title:    boolean;
  minLevel: boolean;
  code:     'none' | 'pfdb' | 'app'; // the set's string, in the site's or the game's format
  list:     boolean;
  names:    boolean; // the list's columns
  levels:   boolean;
  ids:      boolean;
}

export const BASIC_DOWNLOAD: SetDownloadChoices = {
  animated: false, title: true, minLevel: false, code: 'none', list: false, names: true, levels: false, ids: true,
};
export const DETAILED_DOWNLOAD: SetDownloadChoices = { ...BASIC_DOWNLOAD, code: 'app', list: true };

const STORAGE_KEY = 'setDownload';

// Anything missing or unrecognized falls back to the detailed download's choice.
// The background falls back to the page's.
export function loadDownloadChoices(pageMode: SetImageMode): { choices: SetDownloadChoices; mode: SetImageMode } {
  let saved: Partial<Record<keyof SetDownloadChoices | 'mode', unknown>> = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}; } catch { /* unreadable or unavailable */ }
  const d = DETAILED_DOWNLOAD;
  const flag = (key: Exclude<keyof SetDownloadChoices, 'code'>) => {
    const value = saved[key];
    return typeof value === 'boolean' ? value : d[key];
  };
  const choices: SetDownloadChoices = {
    animated: flag('animated'),
    title:    flag('title'),
    minLevel: flag('minLevel'),
    code:     saved.code === 'none' || saved.code === 'pfdb' || saved.code === 'app' ? saved.code : d.code,
    list:     flag('list'),
    names:    flag('names'),
    levels:   flag('levels'),
    ids:      flag('ids'),
  };
  const { mode } = saved;
  return { choices, mode: mode === 'light' || mode === 'dark' || mode === 'app' ? mode : pageMode };
}

export function saveDownloadChoices(choices: SetDownloadChoices, mode: SetImageMode): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...choices, mode })); } catch { /* storage unavailable */ }
}
