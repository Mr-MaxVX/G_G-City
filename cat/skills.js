// cat/skills.js — C2 (Sprint 2 · Issue-18 · Issue-11)
const CSS_ID = 'cat-skills-style';
const SKILL_CSS = `
  :is(.gg-cat, .cat) .gg-bubble {
    position: absolute; bottom: 100%; left: 0;       /* starts at the cat, grows right */
    width: max-content; max-width: min(320px, 70vw); margin-bottom: 8px;
    padding: 8px 12px; border-radius: 14px; background: #fff; color: #1d2127;
    font: 15px/1.5 system-ui, sans-serif; white-space: pre-line; unicode-bidi: plaintext;
    box-shadow: 0 4px 12px rgba(0, 0, 0, .18);
  }
  :is(.gg-cat, .cat) .gg-bubble[hidden] { display: none; }
  @media (max-width: 600px) {
    :is(.gg-cat, .cat) .gg-bubble { font-size: 12px; padding: 6px 9px; }
  }

  :is(.gg-cat, .cat).spell-fail svg { animation: gg-shake .3s 2; } /* svg, not .gg-cat */
  @keyframes gg-shake { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }

  :is(.gg-cat, .cat) svg:not([data-mood]) #mouth,
  :is(.gg-cat, .cat) svg:not([data-mood]) #brows,
  :is(.gg-cat, .cat) svg:not([data-mood]) #eyelids {
    transform-box: fill-box; transform-origin: center; transition: transform .2s;
  }
  :is(.gg-cat, .cat)[data-mood="happy"] svg:not([data-mood]) #mouth   { transform: scale(1.15, 1.3); }
  :is(.gg-cat, .cat)[data-mood="sad"]   svg:not([data-mood]) #brows   { transform: rotate(10deg); }
  :is(.gg-cat, .cat)[data-mood="think"] svg:not([data-mood]) #eyelids { transform: translateY(3px); }

  @media (prefers-reduced-motion: reduce) {
    :is(.gg-cat, .cat).spell-fail svg { animation: none; }
  }
`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function addSkills(cat) {
  if (!document.getElementById(CSS_ID)) {
    const s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = SKILL_CSS;
    document.head.appendChild(s);
  }

  const bubble = document.createElement('div');
  bubble.className = 'gg-bubble';
  bubble.hidden = true;
  cat.el.appendChild(bubble);

  let hideTimer = null;
  let moodTimer = null;

  const getSvg = () => cat.svg || cat.el.querySelector('svg');

  cat.say = (text, seconds = 0) => {
    clearTimeout(hideTimer);
    bubble.textContent = text || '';
    bubble.hidden = !text;
    if (seconds > 0) hideTimer = setTimeout(() => { bubble.hidden = true; }, seconds * 1000);
    return cat;
  };

  cat.mood = (name = 'normal') => {
    clearTimeout(moodTimer);
    cat.el.dataset.mood = name;
    const svg = getSvg();
    if (svg && 'mood' in svg.dataset) {
      if (name === 'normal') {
        svg.dataset.mood = 'idle';
        svg.dataset.pose = 'idle';
      } else if (name === 'think') {
        svg.dataset.mood = 'idle';
        svg.dataset.pose = 'think';
      } else {
        svg.dataset.mood = name;
        svg.dataset.pose = 'idle';
      }
    }
    return cat;
  };

  cat.charge = async () => {
    clearTimeout(moodTimer);
    if (cat._ggWake) cat._ggWake();
    const wand = cat._ggWand;                      // S2's wand, if equipWand() ran
    const svg = getSvg();
    cat.mood('think');
    if (svg) {
      svg.style.setProperty('--spell', '#f5c142');
      svg.dataset.glow = 'charge';
    }
    if (wand) {
      wand.setSpell('#f5c142');
      await wand.swirl();
    } else {
      await wait(400);
    }
  };

  cat.spell = async (ok) => {
    clearTimeout(moodTimer);
    if (cat._ggWake) cat._ggWake();
    const wand = cat._ggWand;
    const svg = getSvg();
    const color = ok ? '#5fd38d' : '#f2555a';
    if (wand) wand.setSpell(color);
    if (svg) {
      svg.style.setProperty('--spell', color);
      svg.dataset.glow = ok ? 'success' : 'fail';
    }
    cat.mood(ok ? 'happy' : 'sad');
    if (!ok) {
      cat.el.classList.remove('spell-fail');
      void cat.el.offsetWidth;                     // replay shake if called twice in a row
      cat.el.classList.add('spell-fail');
    }
    await wait(700);
    cat.el.classList.remove('spell-fail');
    if (wand) {
      wand.setSpell(null);
      wand.rest();
    }
    if (svg) {
      svg.dataset.glow = 'off';
      svg.style.removeProperty('--spell');
    }
    if (cat._ggPoke) cat._ggPoke();
    moodTimer = setTimeout(() => cat.mood('normal'), 1500);
  };
}

export default addSkills;
