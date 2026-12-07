// box/box.js — C3: the box, checkCommand and the command box

const CSS_ID = 'gg-box-style';
const BOX_CSS = `
  .gg-box svg { display: block; width: 100%; height: auto; overflow: visible; }
  /* Hidden by a spell: faint and shimmering until git init reveals it */
  .gg-box[data-state="empty"] svg { opacity: .35; filter: blur(1px) saturate(.4);
    animation: gg-box-hidden 2.4s ease-in-out infinite; }
  @keyframes gg-box-hidden { 50% { opacity: .55; filter: blur(.4px) saturate(.6); } }
  /* Staged: glowing gold, ready to be saved */
  .gg-box[data-state="staged"] svg { filter: drop-shadow(0 0 6px #f5c142) drop-shadow(0 0 12px rgba(245, 193, 66, .5)); }
  @media (prefers-reduced-motion: reduce) { .gg-box svg { animation: none !important; } }
`;
const LABEL_MAX = 14; // longer labels are cut so they fit on the sticker

function injectCSS() {
  if (document.getElementById(CSS_ID)) return;
  const style = document.createElement('style');
  style.id = CSS_ID;
  style.textContent = BOX_CSS;
  document.head.appendChild(style);
}

// create TheBox ---
export function createBox(container, svgUrl = 'box/box.svg') {
  injectCSS();
  const el = document.createElement('div');
  el.className = 'gg-box';
  container.appendChild(el);

  let state = 'empty';
  let label = '';

  function render() {
    el.dataset.state = state;
    el.querySelectorAll('[data-show]').forEach(layer => {
      const allowedStates = layer.dataset.show.split(' ');
      layer.style.display = allowedStates.includes(state) ? '' : 'none';
    });
    const textEl = el.querySelector('#box-label');
    if (textEl) {
      textEl.textContent = label.length > LABEL_MAX ? label.slice(0, LABEL_MAX - 1) + '…' : label;
    }
  }

  const ready = fetch(svgUrl)
    .then(res => res.text())
    .then(svgText => {
      el.innerHTML = svgText;
      render();
    });

  return {
    el,
    ready,
    state: () => state,
    setState(newState) {
      state = newState;
      render();
    },
    setLabel(newText) {
      label = String(newText ?? '');
      render();
    }
  };
}


// checkCommand ---
const DEFAULT_MATCHING = { trim: true, collapseSpaces: true, caseSensitive: true };

function normalize(text, m) {
  let s = String(text);
  if (m.trim) s = s.trim();
  if (m.collapseSpaces) s = s.replace(/\s+/g, ' ');
  if (!m.caseSensitive) s = s.toLowerCase();
  return s;
}

// The message of a commit command: git commit -m "first version" → first version
export function commitMessage(typed) {
  const m = String(typed).match(/-m\s+(?:"([^"]*)"|'([^']*)'|(\S+))/);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
}

export function checkCommand(input, lesson, matching = DEFAULT_MATCHING) {
  const n = t => normalize(t, matching);
  const typed = n(input);
  const result = (ok, feedback) => ({ ok, feedback, message: feedback, typed });

  if (!typed) {
    return result(false, lesson.cat.hint);
  }

  // Known mistakes first, so a pattern never accepts something the lesson calls wrong
  const mistake = (lesson.commonMistakes || []).find(m => n(m.input) === typed);
  if (mistake) return result(false, mistake.feedback);

  const accepted = lesson.accepted.some(a => n(a) === typed)
    || (lesson.acceptedPatterns || []).some(p => new RegExp(p, matching.caseSensitive ? '' : 'i').test(typed));
  if (accepted) {
    return result(true, lesson.cat.success);
  }

  return result(false, lesson.cat.failure);
}

//  creating Command Box ---
// onResult(result) is awaited; the input stays locked after a correct command.
export function createCommandBox(container, lesson, onResult, matching = DEFAULT_MATCHING, { runLabel = 'Run' } = {}) {
  const form = document.createElement('form');
  form.className = 'gg-command';
  form.dir = 'ltr';
  form.innerHTML = `
    <span class="gg-prompt">$</span>
    <input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command">
    <button type="submit"></button>
  `;
  form.querySelector('button').textContent = runLabel;
  container.appendChild(form);

  const input = form.querySelector('input');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (input.disabled) return;

    const result = checkCommand(input.value, lesson, matching);
    input.disabled = true;

    await onResult(result);

    if (!result.ok) {
      input.disabled = false;
      input.focus();
      input.select();
    }
  });

  return {
    el: form,
    focus: () => input.focus()
  };
}
