// Offline build: esbuild bundles React + app, Tailwind 4 compiles only the classes the source uses.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url));
const NM = process.env.NODE_MODULES || path.join(here, 'node_modules');
const require = createRequire(NM + '/');
const esbuild = require('esbuild');
const { compile } = await import(NM + '/tailwindcss/dist/lib.mjs');
await esbuild.build({ entryPoints: [path.join(here, 'src/main.jsx')], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: path.join(here, 'dist/app.js'), nodePaths: [NM], jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', logLevel: 'warning' });
const twBase = NM + '/tailwindcss/';
const css = fs.readFileSync(path.join(here, 'src/styles.css'), 'utf8');
const compiler = await compile(css, { base: here, loadStylesheet: async (id, base) => { const p = id === 'tailwindcss' ? twBase + 'index.css' : path.resolve(base, id); return { path: p, base: path.dirname(p), content: fs.readFileSync(p, 'utf8') }; } });
const cands = new Set();
for (const f of fs.readdirSync(path.join(here, 'src'))) if (/\.(jsx?|html)$/.test(f)) for (const m of fs.readFileSync(path.join(here, 'src', f), 'utf8').matchAll(/[^\s"'`]+/g)) { cands.add(m[0]); for (const x of m[0].split(/[<>{}=;]/)) cands.add(x); }
fs.writeFileSync(path.join(here, 'dist/app.css'), compiler.build([...cands]));
fs.copyFileSync(path.join(here, 'src/index.html'), path.join(here, 'dist/index.html'));
const kb = (f) => (fs.statSync(path.join(here, 'dist', f)).size / 1024).toFixed(0) + ' KB';
console.log('built dist/: index.html', kb('index.html'), '| app.js', kb('app.js'), '| app.css', kb('app.css'), '| data.js', kb('data.js'));
