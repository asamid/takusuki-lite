import { readdir, readFile } from 'node:fs/promises';

const files = (await readdir('src')).filter((name) => name.endsWith('.mjs'));
for (const file of files) {
  const text = await readFile(`src/${file}`, 'utf8');
  if (text.includes('// @ts-ignore')) throw new Error(`${file}: @ts-ignore is prohibited`);
  if (!text.trim()) throw new Error(`${file}: empty source`);
}
console.info(`Checked ${files.length} JavaScript modules (runtime syntax checks run in lint).`);
