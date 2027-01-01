// Inlines the Vite build into one offline HTML file that runs from file://.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

await build({ logLevel: 'warn' });
const asset = (href) => readFileSync(`dist/${href.replace(/^\.\//, '')}`, 'utf8');

// Replacement must be a callback: minified Three.js contains "$'" and "$&" sequences.
const html = readFileSync('dist/index.html', 'utf8')
  .replace(/\s*<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace(/\s*<a class="btn web-only"[\s\S]*?<\/a>/, '')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => `<style>\n${asset(href)}\n</style>`)
  .replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
    (_, src) => `<script type="module">\n${asset(src).replace(/<\/script>/gi, '<\\/script>')}\n</script>`
  );
if (/(?:src|href)="\.?\/?assets\//.test(html)) throw new Error('Còn tham chiếu file ngoài trong bản HTML đơn');

mkdirSync('dist-single', { recursive: true });
for (const dir of ['dist-single', 'dist']) writeFileSync(`${dir}/robot_mecanum_3d_studio.html`, html);
console.log(`dist-single/robot_mecanum_3d_studio.html (${(html.length / 1024).toFixed(0)} KB)`);
