// Who is playing: a GitHub user (public profile, no password) or a guest. Saved in this browser only.
// No backend yet: "Continue with GitHub" looks up the public profile, it does not prove the account is yours.
const USER_KEY = 'gg-city-user';
const CSS_ID = 'gg-auth-css';
const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/; // GitHub's username rules

const CSS = `
  .gg-login { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px;
    background: rgba(10, 11, 14, .82); }
  .gg-login-card { width: min(420px, 100%); box-sizing: border-box; padding: 24px; border-radius: 16px;
    background: #1d2127; border: 1px solid #3a414d; color: #e9edf2; box-shadow: 0 0 40px rgba(245, 193, 66, .15); }
  .gg-login-card h2 { margin: 0 0 4px; color: #f5c142; font-size: 22px; }
  .gg-login-card p { margin: 0 0 16px; color: #9aa5b3; line-height: 1.4; }
  .gg-login-card label { display: block; font-size: 13px; color: #9aa5b3; margin-bottom: 6px; }
  .gg-login-row { display: flex; gap: 8px; }
  .gg-login-row input { flex: 1; min-width: 0; padding: 8px 10px; border-radius: 8px; border: 1px solid #444;
    background: #111; color: #e9edf2; font: 15px system-ui, sans-serif; }
  .gg-login-row input:focus { outline: 2px solid #f5c142; outline-offset: 1px; }
  .gg-login-gh { display: inline-flex; align-items: center; gap: 6px; }
  .gg-login-gh svg { width: 16px; height: 16px; }
  .gg-login-error { min-height: 20px; margin: 6px 0 0; color: #f2555a; font-size: 13px; }
  .gg-login-or { display: flex; align-items: center; gap: 10px; margin: 14px 0; color: #6b7480; font-size: 13px; }
  .gg-login-or::before, .gg-login-or::after { content: ""; flex: 1; height: 1px; background: #3a414d; }
  .gg-login-guest { width: 100%; }
  .gg-login-note { margin: 10px 0 0 !important; font-size: 13px; }
  .gg-account { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .gg-chip { display: inline-flex; align-items: center; gap: 6px; color: #e9edf2; font-weight: 600; font-size: 14px; }
  .gg-chip img { width: 26px; height: 26px; border-radius: 50%; border: 1px solid #3a414d; }
  .gg-chip .gg-guest { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
    background: #2a2f38; color: #9aa5b3; font-size: 13px; }
`;
const GH_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';

function injectCSS() {
  if (document.getElementById(CSS_ID)) return;
  const style = document.createElement('style');
  style.id = CSS_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

const fill = (text, values) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);

export function currentUser() {
  try {
    const u = JSON.parse(localStorage.getItem(USER_KEY));
    return u && (u.type === 'guest' || u.type === 'github') ? u : null;
  } catch { return null; }
}

function save(user) {
  try { localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch {}
  return user;
}

export function signOut() {
  try { localStorage.removeItem(USER_KEY); } catch {}
}

export function signInGuest() {
  return save({ type: 'guest' });
}

// Resolves with the user, or rejects with Error('invalid' | 'not-found')
export async function signInGitHub(login) {
  login = String(login || '').trim().replace(/^@/, '');
  if (!LOGIN_RE.test(login)) throw new Error('invalid');
  let profile = null;
  try {
    const r = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`);
    if (r.status === 404) throw new Error('not-found');
    if (r.ok) profile = await r.json();
  } catch (e) {
    if (e.message === 'not-found') throw e;
    // Offline or rate-limited: still let them in with what they typed
  }
  return save({
    type: 'github',
    login: profile?.login || login,
    name: profile?.name || profile?.login || login,
    avatar: profile?.avatar_url || `https://github.com/${encodeURIComponent(login)}.png?size=80`
  });
}

// Shows the sign-in card over the page; resolves with the chosen user
export function showLogin(text) {
  injectCSS();
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gg-login';
    wrap.innerHTML = `
      <form class="gg-login-card" role="dialog" aria-modal="true" aria-labelledby="gg-login-title">
        <h2 id="gg-login-title"></h2>
        <p class="gg-login-sub"></p>
        <label for="gg-login-name"></label>
        <div class="gg-login-row">
          <input id="gg-login-name" autocomplete="username" autocapitalize="off" spellcheck="false">
          <button type="submit" class="gg-login-gh">${GH_ICON}<span></span></button>
        </div>
        <p class="gg-login-error" aria-live="polite"></p>
        <div class="gg-login-or"></div>
        <button type="button" class="alt gg-login-guest"></button>
        <p class="gg-login-note"></p>
      </form>`;
    const $ = (s) => wrap.querySelector(s);
    $('h2').textContent = text.title;
    $('.gg-login-sub').textContent = text.subtitle;
    $('label').textContent = text.githubLabel;
    $('input').placeholder = text.githubPlaceholder;
    $('.gg-login-gh span').textContent = text.githubButton;
    $('.gg-login-or').textContent = text.or;
    $('.gg-login-guest').textContent = text.guestButton;
    $('.gg-login-note').textContent = text.guestNote;
    // Everything behind the card is unreachable (no Tab to "Start over") until a choice is made
    const behind = [...document.body.children].filter((c) => !c.inert);
    behind.forEach((c) => { c.inert = true; });
    document.body.appendChild(wrap);
    $('input').focus();

    const done = (user) => { behind.forEach((c) => { c.inert = false; }); wrap.remove(); resolve(user); };
    const ghBtn = $('.gg-login-gh'), guestBtn = $('.gg-login-guest');
    $('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const login = $('input').value;
      ghBtn.disabled = guestBtn.disabled = true; // one choice at a time: the lookup saves the user when it finishes
      $('.gg-login-error').textContent = text.checking;
      try {
        done(await signInGitHub(login));
      } catch (err) {
        $('.gg-login-error').textContent = fill(err.message === 'not-found' ? text.notFound : text.invalid,
          { login: login.trim() });
        ghBtn.disabled = guestBtn.disabled = false;
        $('input').focus();
      }
    });
    guestBtn.addEventListener('click', () => done(signInGuest()));
  });
}

// Avatar + name, any extra buttons, and Sign out
export function renderAccount(container, user, text, extras = []) {
  injectCSS();
  container.classList.add('gg-account');
  container.innerHTML = '';
  const chip = document.createElement('span');
  chip.className = 'gg-chip';
  if (user.type === 'github') {
    const img = document.createElement('img');
    img.src = user.avatar;
    img.alt = '';
    chip.append(img, user.name);
    chip.title = '@' + user.login;
  } else {
    chip.innerHTML = '<span class="gg-guest" aria-hidden="true">?</span>';
    chip.append(text.guestName);
  }
  const out = document.createElement('button');
  out.type = 'button';
  out.className = 'alt';
  out.textContent = text.signOut;
  out.onclick = () => { signOut(); location.reload(); };
  container.append(chip, ...extras, out);
}
