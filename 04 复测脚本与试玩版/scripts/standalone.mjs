import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve(process.argv[2] ?? 'dist');
const output = resolve(process.argv[3] ?? 'kingdom-expedition.html');
const read = (name) => readFileSync(resolve(source, name));
const embedded = (name) => {
  const mime = name.endsWith('.ttf') ? 'font/ttf' : 'image/svg+xml';
  return 'data:' + mime + ';base64,' + read(name).toString('base64');
};

let html = read('index.html').toString();
const script = html.match(/<script [^>]*src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/);
if (!script || !style) throw Error('Expected one Vite stylesheet and one module');
const js = read(script[1]).toString().replace(/<\/script/gi, '<\\/script');
const css = read(style[1]).toString()
  .replace(/url\(\.\.\/([^()]+)\)/g, (_, name) => 'url(' + embedded(name) + ')');
const license = read('fonts/OFL.txt').toString();
html = html
  .replace(script[0], '')
  .replace(/<link rel="(?:manifest|preload)"[^>]*>/g, '')
  .replaceAll('./favicon.svg', embedded('favicon.svg'))
  .replaceAll('./art/crest.svg', embedded('art/crest.svg'))
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace('</body>', () => '<script type="module">' + js + '</script>\n<!--\n' + license + '\n-->\n</body>');
writeFileSync(output, html);
