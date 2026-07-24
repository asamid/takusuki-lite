import { gzipSync } from 'node:zlib';
import { readFile, stat } from 'node:fs/promises';

const js = await readFile('public/settings.js');
const css = await readFile('public/app.css');
const report = { clientJsRaw: js.length, clientJsGzip: gzipSync(js).length, cssRaw: css.length, cssGzip: gzipSync(css).length };
console.info(JSON.stringify(report, null, 2));
if (report.clientJsGzip > 50 * 1024) process.exitCode = 1;
if ((await stat('public/settings.js')).size > 100 * 1024) process.exitCode = 1;
