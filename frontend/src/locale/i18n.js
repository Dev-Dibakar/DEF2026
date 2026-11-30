import { useSyncExternalStore } from 'react';
import bn from './bn';

// Tiny language + theme store. `tr()` works anywhere (components, constants, helpers);
// the app root remounts when the language changes so every screen re-renders.
const read = (k, d) => {
  try { return window.localStorage.getItem(k) || d; } catch { return d; }
};
const write = (k, v) => {
  try { window.localStorage.setItem(k, v); } catch { /* private mode */ }
};

const subs = new Set();
const notify = () => subs.forEach((f) => f());
const subscribe = (cb) => { subs.add(cb); return () => subs.delete(cb); };

let lang = read('ui_lang', 'en');
let theme = read('ui_theme', 'light');

export const getLang = () => lang;
export const getTheme = () => theme;
export const setLang = (l) => { lang = l; write('ui_lang', l); document.documentElement.lang = l; notify(); };
export const setTheme = (t) => { theme = t; write('ui_theme', t); document.documentElement.dataset.theme = t; notify(); };

export const tr = (s) => (lang === 'bn' && s && bn[s] ? bn[s] : s);

export const useLang = () => useSyncExternalStore(subscribe, getLang);
export const useTheme = () => useSyncExternalStore(subscribe, getTheme);

document.documentElement.lang = lang;
document.documentElement.dataset.theme = theme;
