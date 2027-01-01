// Pictures of the weekly sets, drawn and stored by the worker.
import { API_BASE } from './base';

export interface WeeklySetImageInfo {
  hash:   string; // names the files; a changed picture gets a new one
  width:  number; // of one frame, in image pixels (twice the size it's shown)
  height: number;
  frames: number; // 1 when nothing in the set moves
  cols:   number; // frames per row of the sheet
}

// Keyed by the set's record id. Sets that haven't been drawn yet are missing.
export async function fetchWeeklySetImages(): Promise<Record<string, WeeklySetImageInfo>> {
  const res = await fetch(`${API_BASE}/api/weekly-images`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Weekly set images failed: ${res.status}`);
  return res.json() as Promise<Record<string, WeeklySetImageInfo>>;
}

export const setStillUrl = (hash: string) => `${API_BASE}/api/weekly-images/${hash}.webp`;
export const setSheetUrl = (hash: string) => `${API_BASE}/api/weekly-images/${hash}.sheet.webp`;
