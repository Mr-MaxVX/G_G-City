// A tiny in-browser Git: enough of init/status/add/reset/commit/log/branch/remote/push/pull
// for Challenge mode, printing what real Git prints. run() is pure: it returns a new state.

const GIT_VERSION = 'git version 2.43.0';
const SUBCOMMANDS = ['add', 'branch', 'checkout', 'clone', 'commit', 'diff', 'fetch', 'help', 'init', 'log', 'merge',
    'mv', 'pull', 'push', 'rebase', 'remote', 'reset', 'restore', 'rm', 'show', 'stash', 'status', 'switch', 'tag'];

export function tokenize(line) {
    const argv = [];
    let cur = '', quote = null, started = false;
    for (const ch of line) {
        if (quote) { if (ch === quote) quote = null; else cur += ch; continue; }
        if (ch === '"' || ch === "'") { quote = ch; started = true; continue; }
        if (/\s/.test(ch)) { if (started) { argv.push(cur); cur = ''; started = false; } continue; }
        cur += ch; started = true;
    }
    if (quote) return { error: `bash: unexpected EOF while looking for matching \`${quote}'` };
    if (started) argv.push(cur);
    return { argv };
}

export function createRepo({ files, dir, remoteUrl, author }) {
    return {
        dir, remoteUrl, author, files: Object.keys(files).sort(), content: files,
        init: false, branch: 'master', index: [], head: [], commits: [],
        remotes: {}, upstream: null, tracking: {}, server: {}
    };
}

const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const headCommit = (s) => s.commits[s.commits.length - 1];
const untracked = (s) => s.files.filter((f) => !s.head.includes(f) && !s.index.includes(f));
const lines = (f, s) => s.content[f].split('\n').filter((l, i, a) => i < a.length - 1 || l).length;
// GitHub accepts the repo URL with or without .git, in any letter case
const repoKey = (u) => u.toLowerCase().replace(/\/+$/, '').replace(/\.git$/, '');
export const sameRepoUrl = (a, b) => repoKey(a) === repoKey(b);
const isGitHubRepo = (s, url) => sameRepoUrl(url, s.remoteUrl);

function gitDate(d = new Date()) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const p = (n) => String(n).padStart(2, '0');
    const off = -d.getTimezoneOffset();
    const tz = (off >= 0 ? '+' : '-') + p(Math.floor(Math.abs(off) / 60)) + p(Math.abs(off) % 60);
    return `${days[d.getDay()]} ${months[d.getMonth()]} ${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${d.getFullYear()} ${tz}`;
}

function similar(word) {
    const dist = (a, b) => {
        const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
        for (let j = 1; j <= b.length; j++) m[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
            m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return m[a.length][b.length];
    };
    const best = SUBCOMMANDS.map((c) => [c, dist(word, c)]).filter(([, d]) => d <= 2).sort((a, b) => a[1] - b[1]);
    return best.length ? best.filter(([, d]) => d === best[0][1]).map(([c]) => c) : [];
}

/** Run one command line. Returns { state, out, error, sub, argv }. `out` is plain text. */
export function run(prev, line) {
    const s = structuredClone(prev);
    const t = tokenize(line.trim());
    const res = (out, error = false, sub = null) => ({ state: error ? prev : s, out, error, sub, argv: t.argv || [] });
    if (t.error) return res(t.error, true);
    const [cmd, ...args] = t.argv;
    if (!cmd) return res('');

    switch (cmd) {
        case 'clear': return { ...res(''), clear: true };
        case 'pwd': return res(`/home/gg/${s.dir}`);
        case 'ls': {
            const all = args.some((a) => /^-\w*a/.test(a));
            return res([...(all ? ['.', '..'].concat(s.init ? ['.git'] : []) : []), ...s.files].join('  '));
        }
        case 'cat': {
            if (!args.length) return res('');
            const f = args[0];
            return s.content[f] !== undefined ? res(s.content[f].replace(/\n$/, '')) : res(`cat: ${f}: No such file or directory`, true);
        }
        case 'help': return res('Git commands work here like in a real terminal, plus: ls, cat <file>, pwd, clear.\nUse ↑ / ↓ to bring back earlier commands.');
        case 'git': return git(s, args, res);
        default: return res(`${cmd}: command not found`, true);
    }
}

function git(s, args, res) {
    const [sub, ...a] = args;
    if (!sub || sub === '--help' || sub === '-h' || sub === 'help')
        return res('usage: git [--version] [--help] <command> [<args>]\n\nstart a working area:  init\nwork on the current change:  add, restore, reset, rm\nexamine the history and state:  status, log, diff\ngrow, mark and tweak your history:  branch, commit, switch\ncollaborate:  remote, push, pull, fetch', false, 'help');
    if (sub === '--version' || sub === 'version') return res(GIT_VERSION, false, 'version');
    if (sub.startsWith('-')) return res(`unknown option: ${sub}\nusage: git [--version] [--help] <command> [<args>]`, true);

    const r = (out, error = false) => res(out, error, sub);
    if (!SUBCOMMANDS.includes(sub)) {
        const near = similar(sub);
        let msg = `git: '${sub}' is not a git command. See 'git --help'.`;
        if (near.length) msg += `\n\nThe most similar command${near.length > 1 ? 's are' : ' is'}\n${near.map((c) => '\t' + c).join('\n')}`;
        return res(msg, true);
    }
    if (sub === 'init') {
        const path = `/home/gg/${s.dir}/.git/`;
        if (s.init) return r(`Reinitialized existing Git repository in ${path}`);
        s.init = true;
        return r(`hint: Using 'master' as the name for the initial branch. This default branch name\nhint: is subject to change. To configure the initial branch name to use in all\nhint: of your new repositories, which will suppress this warning, call:\nhint:\nhint: \tgit config --global init.defaultBranch <name>\nhint:\nhint: Names commonly chosen instead of 'master' are 'main', 'trunk' and\nhint: 'development'. The just-created branch can be renamed via this command:\nhint:\nhint: \tgit branch -m <name>\nInitialized empty Git repository in ${path}`);
    }
    if (sub === 'clone') return r(`fatal: destination path '.' already exists and is not an empty directory.`, true);
    if (!s.init) return r('fatal: not a git repository (or any of the parent directories): .git', true);

    switch (sub) {
        case 'status': return r(status(s, a));
        case 'add': return add(s, a, r);
        case 'reset': return reset(s, a, r);
        case 'restore': return restore(s, a, r);
        case 'rm': return rm(s, a, r);
        case 'commit': return commit(s, a, r);
        case 'log': return log(s, a, r);
        case 'diff': return r(diff(s, a));
        case 'branch': return branch(s, a, r);
        case 'switch': case 'checkout': return switchTo(s, sub, a, r);
        case 'remote': return remote(s, a, r);
        case 'push': return push(s, a, r);
        case 'pull': case 'fetch': return pull(s, sub, a, r);
        case 'show': return headCommit(s) ? log(s, ['-1'], r) : r(`fatal: your current branch '${s.branch}' does not have any commits yet`, true);
        default: return r(`'git ${sub}' isn't part of this challenge.`, true);
    }
}

function tracking(s) {
    if (!s.upstream) return '';
    const local = headCommit(s), up = s.tracking[s.upstream];
    if (!up) return `Your branch is based on '${s.upstream}', but the upstream is gone.\n  (use "git branch --unset-upstream" to fixup)\n`;
    const ahead = s.commits.length - 1 - s.commits.findIndex((c) => c.hash === up);
    return ahead > 0 && local.hash !== up
        ? `Your branch is ahead of '${s.upstream}' by ${plural(ahead, 'commit')}.\n  (use "git push" to publish your local commits)\n`
        : `Your branch is up to date with '${s.upstream}'.\n`;
}

function status(s, a) {
    const staged = [...s.index].sort(), un = untracked(s), born = s.commits.length > 0;
    if (a.some((x) => x === '-s' || x === '--short' || /^-s?b/.test(x) || x === '-sb')) {
        const out = [];
        if (a.some((x) => /b/.test(x.replace(/^--/, '')) || x === '--branch'))
            out.push(born ? `## ${s.branch}${s.upstream ? '...' + s.upstream : ''}` : `## No commits yet on ${s.branch}`);
        staged.forEach((f) => out.push(`A  ${f}`));
        un.forEach((f) => out.push(`?? ${f}`));
        return out.join('\n');
    }
    let out = `On branch ${s.branch}\n`;
    if (born) out += tracking(s);
    if (!born) out += '\nNo commits yet\n';
    if (staged.length) {
        out += `\nChanges to be committed:\n  (use "${born ? 'git restore --staged' : 'git rm --cached'} <file>..." to unstage)\n`;
        out += staged.map((f) => `\tnew file:   ${f}`).join('\n') + '\n';
    }
    if (un.length) {
        out += '\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)\n';
        out += un.map((f) => '\t' + f).join('\n') + '\n';
    }
    if (!staged.length) {
        if (un.length) out += '\nnothing added to commit but untracked files present (use "git add" to track)';
        else out += born ? '\nnothing to commit, working tree clean' : '\nnothing to commit (create/copy files and use "git add" to track)';
    }
    return out.replace(/\n+$/, '').replace(/^(On branch \S+\n)\n(nothing)/, '$1$2');
}

function pathspec(s, paths, pool) {
    const want = new Set();
    for (const p of paths) {
        if (p === '.' || p === '*' || p === ':/' || p === './') { pool.forEach((f) => want.add(f)); continue; }
        const f = p.replace(/^\.\//, '');
        if (!s.files.includes(f)) return { bad: p };
        if (pool.includes(f)) want.add(f);
    }
    return { files: [...want] };
}

function add(s, a, r) {
    const flags = a.filter((x) => x.startsWith('-')), paths = a.filter((x) => !x.startsWith('-'));
    const bad = flags.find((x) => !['-A', '--all', '-v', '--verbose', '.'].includes(x));
    if (bad) return r(`error: unknown option \`${bad.replace(/^-+/, '')}'\nusage: git add [<options>] [--] <pathspec>...`, true);
    const all = flags.includes('-A') || flags.includes('--all');
    if (!all && !paths.length) return r("Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?\nhint: Turn this message off by running\nhint: \"git config advice.addEmptyPathspec false\"");
    const pool = untracked(s);
    const pick = all && !paths.length ? { files: pool } : pathspec(s, paths, pool);
    if (pick.bad) return r(`fatal: pathspec '${pick.bad}' did not match any files`, true);
    s.index = [...new Set([...s.index, ...pick.files])].sort();
    const verbose = flags.includes('-v') || flags.includes('--verbose');
    return r(verbose ? pick.files.map((f) => `add '${f}'`).join('\n') : '');
}

function unstage(s, paths) {
    const pick = paths.length ? pathspec(s, paths, s.index) : { files: s.index };
    if (pick.bad) return pick;
    s.index = s.index.filter((f) => !pick.files.includes(f));
    return pick;
}

function reset(s, a, r) {
    let rest = a.filter((x) => x !== '--' && x !== '--mixed' && x !== '-q');
    if (rest.some((x) => x === '--hard' || x === '--soft')) {
        if (!s.commits.length) return r("fatal: ambiguous argument 'HEAD': unknown revision or path not in the working tree.", true);
        if (rest.includes('--hard')) { s.index = []; return r(`HEAD is now at ${headCommit(s).hash} ${headCommit(s).msg}`); }
        return r('');
    }
    if (rest[0] === 'HEAD') {
        if (!s.commits.length) return r("fatal: ambiguous argument 'HEAD': unknown revision or path not in the working tree.\nUse '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'", true);
        rest = rest.slice(1);
    }
    const pick = unstage(s, rest);
    if (pick.bad) return r(`fatal: ambiguous argument '${pick.bad}': unknown revision or path not in the working tree.`, true);
    return r('');
}

function restore(s, a, r) {
    const paths = a.filter((x) => !x.startsWith('-'));
    if (!paths.length) return r('fatal: you must specify path(s) to restore', true);
    if (!a.includes('--staged') && !a.includes('-S')) {
        const p = pathspec(s, paths, s.files);
        return p.bad ? r(`error: pathspec '${p.bad}' did not match any file(s) known to git`, true) : r('');
    }
    if (!s.commits.length) return r("fatal: could not resolve HEAD", true);
    const pick = unstage(s, paths);
    if (pick.bad) return r(`error: pathspec '${pick.bad}' did not match any file(s) known to git`, true);
    return r('');
}

function rm(s, a, r) {
    const paths = a.filter((x) => !x.startsWith('-'));
    if (!paths.length) return r('usage: git rm [<options>] [--] <file>...', true);
    if (!a.includes('--cached')) return r(`error: 'git rm' without --cached deletes files. In this challenge use: git rm --cached <file>`, true);
    if (paths.includes('.') && !a.includes('-r')) return r("fatal: not removing '.' recursively without -r", true);
    const pick = pathspec(s, paths, [...s.index, ...s.head]);
    if (pick.bad) return r(`fatal: pathspec '${pick.bad}' did not match any files`, true);
    if (pick.files.some((f) => s.head.includes(f))) return r("Untracking committed files isn't part of this challenge.", true);
    s.index = s.index.filter((f) => !pick.files.includes(f));
    return r(pick.files.map((f) => `rm '${f}'`).join('\n'));
}

function commit(s, a, r) {
    let msg = null, all = false, extra = [];
    for (let i = 0; i < a.length; i++) {
        const x = a[i];
        if (x === '-m' || x === '--message' || x === '-am') {
            if (x === '-am') all = true;
            if (i + 1 >= a.length) return r(`error: switch \`m' requires a value`, true);
            msg = (msg ? msg + '\n\n' : '') + a[++i];
        } else if (x.startsWith('--message=')) msg = x.slice(10);
        else if (/^-m./.test(x)) msg = x.slice(2);
        else if (x === '-a' || x === '--all') all = true;
        else if (x.startsWith('-')) return r(`error: unknown switch \`${x.replace(/^-+/, '')[0]}'\nusage: git commit [-a | --interactive | --patch] [-s] [-v] [-u<mode>] [--amend]\n                  [--dry-run] [(-c | -C | --squash) <commit> | --fixup [(amend|reword):]<commit>]\n                  [-F <file> | -m <msg>] [--reset-author] [--allow-empty]\n\n    -m, --message <message>\n                          commit message`, true);
        else extra.push(x);
    }
    if (extra.length) return r(extra.map((p) => `error: pathspec '${p}' did not match any file(s) known to git`).join('\n'), true);
    if (!s.index.length) {
        const un = untracked(s);
        if (un.length) return r(status(s, []).replace(/nothing added to commit but untracked files present \(use "git add" to track\)$/, 'nothing added to commit but untracked files present (use "git add" to track)'), true);
        return r(s.commits.length ? `On branch ${s.branch}\n${tracking(s)}nothing to commit, working tree clean` : status(s, []), true);
    }
    if (msg === null) return r('hint: Waiting for your editor to close the file...\nAborting commit due to empty commit message.\n(Tip: add a message with  git commit -m "your message")', true);
    if (!msg.trim()) return r('Aborting commit due to empty commit message.', true);
    const files = [...s.index], root = !s.commits.length, hash = hex(40);
    s.commits.push({ hash, msg, date: gitDate(), files });
    s.head = [...new Set([...s.head, ...files])];
    s.index = [];
    const ins = files.reduce((n, f) => n + lines(f, s), 0);
    return r(`[${s.branch}${root ? ' (root-commit)' : ''} ${hash.slice(0, 7)}] ${msg.split('\n')[0]}\n ${plural(files.length, 'file')} changed, ${ins} insertion${ins === 1 ? '' : 's'}(+)\n` +
        files.map((f) => ` create mode 100644 ${f}`).join('\n'));
}

function decorate(s, c, i) {
    const d = [];
    if (i === s.commits.length - 1) d.push(`HEAD -> ${s.branch}`);
    Object.entries(s.tracking).forEach(([ref, h]) => { if (h === c.hash) d.push(ref); });
    return d.length ? ` (${d.join(', ')})` : '';
}

function log(s, a, r) {
    if (!s.commits.length) return r(`fatal: your current branch '${s.branch}' does not have any commits yet`, true);
    const one = a.includes('--oneline');
    const n = Number((a.find((x) => /^-\d+$/.test(x)) || '-0').slice(1)) || Infinity;
    const list = s.commits.map((c, i) => [c, i]).reverse().slice(0, n);
    if (one) return r(list.map(([c, i]) => `${c.hash.slice(0, 7)}${decorate(s, c, i)} ${c.msg.split('\n')[0]}`).join('\n'));
    return r(list.map(([c, i]) => `commit ${c.hash}${decorate(s, c, i)}\nAuthor: ${s.author.name} <${s.author.email}>\nDate:   ${c.date}\n\n${c.msg.split('\n').map((l) => '    ' + l).join('\n')}`).join('\n\n'));
}

function diff(s, a) {
    if (!a.includes('--staged') && !a.includes('--cached')) return '';
    return s.index.map((f) => {
        const body = s.content[f].replace(/\n$/, '').split('\n');
        return `diff --git a/${f} b/${f}\nnew file mode 100644\nindex 0000000..${hex(7)}\n--- /dev/null\n+++ b/${f}\n@@ -0,0 +1,${body.length} @@\n${body.map((l) => '+' + l).join('\n')}`;
    }).join('\n');
}

function branch(s, a, r) {
    const flag = a.find((x) => x.startsWith('-'));
    const names = a.filter((x) => !x.startsWith('-'));
    if (flag === '-M' || flag === '-m' || flag === '--move') {
        const [from, to] = names.length >= 2 ? names : [s.branch, names[0]];
        if (!to) return r('fatal: branch name required', true);
        if (from !== s.branch) return r(`error: refname refs/heads/${from} not found\nfatal: Branch rename failed`, true);
        if (s.upstream && from !== to) s.upstream = s.upstream;
        s.branch = to;
        return r('');
    }
    if (flag === '-a' || flag === '-r' || flag === '-v' || flag === '-vv' || !a.length) {
        const local = s.commits.length ? [`* ${s.branch}`] : [];
        const remote = Object.keys(s.tracking).map((ref) => `  remotes/${ref}`);
        if (flag === '-r') return r(Object.keys(s.tracking).map((ref) => `  ${ref}`).join('\n'));
        if (flag === '-v' || flag === '-vv') {
            if (!s.commits.length) return r('');
            const c = headCommit(s);
            const up = flag === '-vv' && s.upstream ? ` [${s.upstream}]` : '';
            return r(`* ${s.branch} ${c.hash.slice(0, 7)}${up} ${c.msg.split('\n')[0]}`);
        }
        return r([...local, ...(flag === '-a' ? remote : [])].join('\n'));
    }
    if (flag && flag.startsWith('--set-upstream-to=')) {
        const ref = flag.split('=')[1];
        if (!s.tracking[ref]) return r(`fatal: the requested upstream branch '${ref}' does not exist`, true);
        s.upstream = ref;
        return r(`branch '${s.branch}' set up to track '${ref}'.`);
    }
    if (flag) return r(`error: unknown option \`${flag.replace(/^-+/, '')}'`, true);
    if (!s.commits.length) return r(`fatal: not a valid object name: '${s.branch}'`, true);
    return r(`'git branch ${names[0]}' isn't part of this challenge: G&G City ships from one branch.`, true);
}

function switchTo(s, sub, a, r) {
    const name = a.filter((x) => !x.startsWith('-'))[0];
    if (!name) return r(sub === 'switch' ? 'fatal: missing branch or commit argument' : '', !!(sub === 'switch'));
    if (name === s.branch) return r(`Already on '${name}'`);
    return r(`'git ${sub} ${a.join(' ')}' isn't part of this challenge: G&G City ships from one branch.`, true);
}

function remote(s, a, r) {
    const [op, ...rest] = a;
    if (!op) return r(Object.keys(s.remotes).join('\n'));
    if (op === '-v' || op === '--verbose') return r(Object.entries(s.remotes).map(([n, u]) => `${n}\t${u} (fetch)\n${n}\t${u} (push)`).join('\n'));
    if (op === 'add') {
        const [name, url] = rest.filter((x) => !x.startsWith('-'));
        if (!name || !url) return r('usage: git remote add [<options>] <name> <url>', true);
        if (s.remotes[name]) return r(`error: remote ${name} already exists.`, true);
        s.remotes[name] = url;
        return r('');
    }
    if (op === 'remove' || op === 'rm') {
        const [name] = rest;
        if (!name || !s.remotes[name]) return r(`error: No such remote: '${name || ''}'`, true);
        delete s.remotes[name];
        Object.keys(s.tracking).forEach((ref) => { if (ref.startsWith(name + '/')) delete s.tracking[ref]; });
        if (s.upstream && s.upstream.startsWith(name + '/')) s.upstream = null;
        return r('');
    }
    if (op === 'set-url') {
        const [name, url] = rest;
        if (!name || !url) return r('usage: git remote set-url [--push] <name> <newurl> [<oldurl>]', true);
        if (!s.remotes[name]) return r(`error: No such remote '${name}'`, true);
        s.remotes[name] = url;
        return r('');
    }
    if (op === 'get-url') {
        const [name] = rest;
        return s.remotes[name] ? r(s.remotes[name]) : r(`error: No such remote '${name || ''}'`, true);
    }
    if (op === 'show') {
        const [name] = rest;
        if (!s.remotes[name]) return r(`fatal: '${name || ''}' does not appear to be a git repository`, true);
        return r(`* remote ${name}\n  Fetch URL: ${s.remotes[name]}\n  Push  URL: ${s.remotes[name]}\n  HEAD branch: ${Object.keys(s.server)[0] || '(unknown)'}`);
    }
    return r(`error: Unknown subcommand: ${op}\nusage: git remote [-v | --verbose]\n   or: git remote add [-t <branch>] [-m <master>] [-f] [--tags | --no-tags] [--mirror=<fetch|push>] <name> <url>`, true);
}

function reach(s, name) {
    const url = s.remotes[name];
    if (!url) return { error: `fatal: '${name}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.` };
    if (!isGitHubRepo(s, url)) return { error: `remote: Repository not found.\nfatal: repository '${url.replace(/\.git$/, '')}/' not found` };
    return { url };
}

function push(s, a, r) {
    const setUp = a.includes('-u') || a.includes('--set-upstream');
    const bad = a.find((x) => x.startsWith('-') && !['-u', '--set-upstream', '-f', '--force'].includes(x));
    if (bad) return r(`error: unknown option \`${bad.replace(/^-+/, '')}'`, true);
    let [name, ref] = a.filter((x) => !x.startsWith('-'));
    if (!name) {
        if (!Object.keys(s.remotes).length) return r('fatal: No configured push destination.\nEither specify the URL from the command-line or configure a remote repository using\n\n    git remote add <name> <url>\n\nand then push using the remote name\n\n    git push <name>', true);
        if (!s.upstream) return r(`fatal: The current branch ${s.branch} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream ${Object.keys(s.remotes)[0]} ${s.branch}\n`, true);
        [name, ref] = s.upstream.split('/');
    }
    if (!ref) {
        if (!s.upstream) return r(`fatal: The current branch ${s.branch} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream ${name} ${s.branch}\n`, true);
        ref = s.upstream.split('/')[1];
    }
    if (ref === 'HEAD') ref = s.branch;
    const [src, dst = src] = ref.split(':').map((x) => x.replace(/^refs\/heads\//, ''));
    const there = reach(s, name);
    if (there.error) return r(there.error, true);
    if (src !== s.branch || !s.commits.length) return r(`error: src refspec ${src} does not match any\nerror: failed to push some refs to '${there.url}'`, true);
    const c = headCommit(s), known = s.server[dst];
    let out;
    if (known === c.hash) out = 'Everything up-to-date';
    else {
        const objs = s.head.length + 2;
        out = `Enumerating objects: ${objs}, done.\nCounting objects: 100% (${objs}/${objs}), done.\nDelta compression using up to 8 threads\nCompressing objects: 100% (${objs - 1}/${objs - 1}), done.\nWriting objects: 100% (${objs}/${objs}), ${180 + objs * 61} bytes | ${180 + objs * 61}.00 KiB/s, done.\nTotal ${objs} (delta 0), reused 0 (delta 0), pack-reused 0\nTo ${there.url}\n` +
            (known ? `   ${known.slice(0, 7)}..${c.hash.slice(0, 7)}  ${src} -> ${dst}` : ` * [new branch]      ${src} -> ${dst}`);
        s.server[dst] = c.hash;
    }
    s.tracking[`${name}/${dst}`] = c.hash;
    if (setUp) {
        s.upstream = `${name}/${dst}`;
        out += `\nbranch '${s.branch}' set up to track '${name}/${dst}'.`;
    }
    return r(out);
}

function pull(s, sub, a, r) {
    let [name, ref] = a.filter((x) => !x.startsWith('-'));
    const viaUpstream = !name && !!s.upstream;
    if (!name) {
        if (!Object.keys(s.remotes).length) return r(sub === 'fetch' ? '' : 'fatal: No remote repository specified.  Please, specify either a URL or a\nremote name from which new revisions should be fetched.', sub !== 'fetch');
        if (s.upstream) [name, ref] = s.upstream.split('/');
        else if (sub === 'fetch') name = Object.keys(s.remotes)[0];
        else return r(`There is no tracking information for the current branch.\nPlease specify which branch you want to merge with.\nSee git-pull(1) for details.\n\n    git pull <remote> <branch>\n\nIf you wish to set tracking information for this branch you can do so with:\n\n    git branch --set-upstream-to=${Object.keys(s.remotes)[0]}/<branch> ${s.branch}\n`, true);
    }
    const there = reach(s, name);
    if (there.error) return r(there.error, true);
    const from = `From ${there.url.replace(/\.git$/, '')}`;
    if (sub === 'fetch') {
        Object.entries(s.server).forEach(([b, h]) => { s.tracking[`${name}/${b}`] = h; });
        return r('');
    }
    if (!ref) ref = s.branch;
    if (!s.server[ref]) return r(`fatal: couldn't find remote ref ${ref}`, true);
    s.tracking[`${name}/${ref}`] = s.server[ref];
    return r(viaUpstream ? 'Already up to date.' : `${from}\n * branch            ${ref.padEnd(10)} -> FETCH_HEAD\nAlready up to date.`);
}
