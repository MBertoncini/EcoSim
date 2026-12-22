// Pubblica dist/ sul ramo gh-pages, da cui GitHub Pages serve il sito. Non tocca i file né il ramo corrente.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const index = join(mkdtempSync(join(tmpdir(), 'ecosim-')), 'index');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, GIT_INDEX_FILE: index }, stdio: ['ignore', 'pipe', 'inherit'] }).trim();

if (execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()) {
  console.error('Ci sono modifiche non salvate in un commit: il sito deve corrispondere a un commit preciso.');
  process.exit(1);
}
const from = git('rev-parse', '--short', 'HEAD');
writeFileSync('dist/.nojekyll', '');
git('-c', 'core.autocrlf=false', '--work-tree=dist', 'add', '-A', '-f', '.');
const tree = git('write-tree');
const old = git('ls-remote', 'origin', 'refs/heads/gh-pages').split(/\s/)[0];
if (old) git('fetch', '-q', 'origin', 'gh-pages');
const commit = git('commit-tree', tree, ...(old ? ['-p', old] : []), '-m', `Pubblica ${from}`);
git('push', '-q', 'origin', `${commit}:refs/heads/gh-pages`);
rmSync(join(index, '..'), { recursive: true });
console.log(`Pubblicato ${from}: https://mbertoncini.github.io/EcoSim/`);
