import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { zipSync } from 'fflate';

const files = Object.create(null);
function collect(directory = '') {
  for (const entry of readdirSync(join('dist', directory), { withFileTypes: true })) {
    const name = posix.join(directory, entry.name);
    if (entry.isDirectory()) collect(name);
    else if (entry.isFile()) files[name] = readFileSync(join('dist', name));
  }
}
collect();

for (const name of ['index.html', '_headers', 'fonts/OFL.txt']) {
  if (!files[name]?.length) throw new Error(`Missing or empty dist/${name}`);
}

const output = 'kingdom-expedition-release.zip';
writeFileSync(output, zipSync(files));
console.log(`${output} (${Object.keys(files).length} files)`);
