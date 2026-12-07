// Speedrun leaderboard: best time per GitHub user, fastest first.
// Stored in this browser (localStorage). Other open tabs update live through the "storage" event.
// To share it between players later, swap this file for one with the same API that talks to a server.
const BOARD_KEY = 'gg-city-leaderboard';

const byTime = (a, b) => a.time - b.time || a.at - b.at;
// GitHub logins are case-insensitive: "Octocat" and "octocat" are the same player
export const sameLogin = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(BOARD_KEY));
    return Array.isArray(list) ? list.filter((e) => e && e.login && Number.isFinite(e.time)) : [];
  } catch { return []; }
}

export function createLeaderboard() {
  const subscribers = new Set();
  const list = () => read().sort(byTime);
  const emit = () => { const l = list(); subscribers.forEach((fn) => fn(l)); };
  addEventListener('storage', (e) => { if (e.key === BOARD_KEY || e.key === null) emit(); });

  // Keeps only the player's best run. Returns { improved, rank, best }
  function submit({ login, name, avatar, time, mistakes = 0 }) {
    const all = read();
    const i = all.findIndex((e) => sameLogin(e.login, login));
    const entry = { login, name, avatar, time: Math.round(time), mistakes, at: Date.now() };
    const improved = i < 0 || entry.time < all[i].time;
    if (i < 0) all.push(entry);
    else if (improved) all[i] = entry;
    const kept = all.sort(byTime); // keep everyone, so a best below the top N is never forgotten
    try { localStorage.setItem(BOARD_KEY, JSON.stringify(kept)); } catch {}
    emit();
    const rank = kept.findIndex((e) => sameLogin(e.login, login)) + 1;
    return { improved, rank, best: kept[rank - 1] || entry };
  }

  function subscribe(fn) {
    subscribers.add(fn);
    fn(list());
    return () => subscribers.delete(fn);
  }

  return { list, submit, subscribe };
}

export function formatTime(ms) {
  ms = Math.max(0, Math.round(ms));
  const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
