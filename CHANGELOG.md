# Changelog

## Sprint 3

Scrum Master: Rwad. Completion and issue fixing mainly by Bassam and Faris; fixes validated by Rwad.

### Story mode (`index.html`) — PR #1
- Engine fixed: every part is imported as an ES module (`createCat`, `createBox`, `createScenes`, `cat/skills.js`), duplicate box code removed from `scenes/scenes.js`, **Start over** button added.
- Opening story: the cat sleeps next to the hidden box, wakes up, says she slept a long time and that something strange is in the room, and asks for `git init`.
- 14 lessons across 4 areas: Workshop (Working Directory), Back Yard (Staging Area), Cargo Parking (Local Repository), GitHub Warehouse (Remote Repository).
  `git init` → `git status` → `git add .` → `git status` → `git reset` (undo) → `git add .` → `git commit -m "..."` → `git log --oneline` → `git branch -M main` → `git remote add origin …` → `git remote -v` → `git push -u origin main` → `git pull origin main` → `git status`.
  Advancing, undoing and checking commands recompiled and checked by Rwad and Bassam.
- Box: all five looks (empty, initialized, staged, committed, pushed), shimmer while hidden, commit message on the label.
- Golden energy (Bassam): golden dots appear around the wand and fly straight into it while typing; a correct command fires a gold beam that carries the box to the next area. A wrong command hurts the cat and the energy fades in red.
- Hints: every wrong command ends with "Type exactly: …". `git restore --staged .` before the first commit and `git push origin main` without `-u` get their own explanations.
- New delivery truck (Bassam): `scenes/truck.svg` with cab, stripe, wooden flatbed and spinning wheels. It carries the box to the GitHub Warehouse.
- Progress saved in `localStorage` (`gg-city-progress`) and restored after reload.
- Accessibility: the cat's lines are announced to screen readers; on phones they appear below the scene; no overflow at 320px.

### Area names — PR #2
- Area names (Rwad): a banner such as "Back Yard (Staging Area)" at the top middle of the scene. It fades after about 4.5 s and returns while typing or hovering over the box. Names live in the `phase` field of `data/lessons.json`.

### Sign-in, Challenge mode and leaderboard — PR #3
- Sign-in (Faris), `auth/auth.js`: enter a GitHub username (name and avatar loaded from the public GitHub API) or play as a guest. This is a name lookup with no password, not a verified login. Guests play Story mode only.
- Challenge mode, `challenge.html`: a speedrun of 14 goals with no story. The timer starts at the first key, wrong commands count as mistakes, and **Show command** adds 2 seconds.
- Git simulator, `challenge/gitsim.js`: a terminal that behaves like real Git (`status`, `add`, `reset`, `restore --staged`, `rm --cached`, `commit -m`, `log`, `diff --staged`, `branch`, `remote`, `push`, `pull`, `fetch`, plus `ls`, `cat`, `pwd`, `clear`, ↑/↓ history). It prints real Git output and errors. Every run ships the `GG_City` folder to `https://github.com/gg-city/GG_City.git`. Goals are checked against the repository state, so any commit message works; check commands (`git status`, `git log`, `git remote -v`) never count as mistakes.
- Leaderboard (idea by Bassam), `challenge/leaderboard.js`: best time per player, fastest first, with a live "You (running)" row. Saved in the browser (`gg-city-leaderboard`) and synced across open tabs; not shared between computers (no backend).
- Review fixes: page behind the sign-in card made inert, all players kept on the leaderboard, guest button disabled during a GitHub lookup, logins matched without letter case, and simulator fixes for `git add -A <path>`, remote URLs with `.git`/capitals, `refs/heads/main`, `git rm --cached` on committed files and `git remote -v`.

### Docs
- `Sprint 3/Sprint 3 Report - G&G City.docx`: Sprint 3 report built from the course template.
- Site published with GitHub Pages from `main`.
