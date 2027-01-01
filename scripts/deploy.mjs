// Builds the site and publishes dist/ to the gh-pages branch (GitHub Pages).
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
await import('./build-single.mjs');

const remote = git(['remote', 'get-url', 'origin']);
// Fixed GitHub identity for generated commits
const identity = [
  '-c', 'user.name=MrDinhHoa',
  '-c', 'user.email=68648708+MrDinhHoa@users.noreply.github.com',
];
const message = ['Deploy ' + new Date().toISOString().slice(0, 16), ...process.argv.slice(2)].join('\n\n');
const dir = mkdtempSync(join(tmpdir(), 'robot-pages-'));
try {
  cpSync('dist', dir, { recursive: true });
  writeFileSync(join(dir, '.nojekyll'), '');
  git(['init', '-q', '-b', 'gh-pages'], dir);
  git(['-c', 'core.autocrlf=false', 'add', '-A'], dir);
  git([...identity, 'commit', '-q', '-m', message], dir);
  // gh-pages only ever holds generated files, so each deploy replaces it
  git(['push', '--force', remote, 'gh-pages'], dir);
  console.log('Đã đẩy lên nhánh gh-pages.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
