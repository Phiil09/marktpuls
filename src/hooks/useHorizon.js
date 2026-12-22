import { useSyncExternalStore } from 'react';
import { HORIZONS } from '../lib/forecast.js';

// Gewählte Haltedauer in Jahren – gilt überall in der App und bleibt gespeichert.
const KEY = 'marktpuls-horizon';
let value = 10;
try { const s = Number(localStorage.getItem(KEY)); if (HORIZONS.includes(s)) value = s; } catch { /* privater Modus */ }
const subs = new Set();
const set = (v) => { value = v; try { localStorage.setItem(KEY, String(v)); } catch { /* ignore */ } subs.forEach((f) => f()); };
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

export const useHorizon = () => [useSyncExternalStore(subscribe, () => value), set];
