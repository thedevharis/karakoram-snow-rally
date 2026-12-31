// npm run deploy -> builds the game and puts it live on GitHub Pages (the gh-pages branch)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim(), root = process.cwd(), url = git(root, 'remote', 'get-url', 'origin'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
fs.cpSync('dist', dir, { recursive: true }); fs.writeFileSync(path.join(dir, '.nojekyll'), '');
git(dir, 'init', '-q', '-b', 'gh-pages'); for (const k of ['user.name', 'user.email']) git(dir, 'config', k, git(root, 'config', k)); git(dir, 'config', 'core.autocrlf', 'false');
git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'Publish the built game'); git(dir, 'push', '-q', '--force', url, 'gh-pages'); fs.rmSync(dir, { recursive: true, force: true }); console.log('Published. The live page updates in a minute or two.');
