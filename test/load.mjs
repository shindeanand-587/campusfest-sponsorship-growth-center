import fs from 'fs';
import { fileURLToPath } from 'url';
const p = fileURLToPath(new URL('../dist/data.js', import.meta.url));
const src = fs.readFileSync(p, 'utf8');
export const RAW = JSON.parse(src.slice(src.indexOf('=') + 1, src.lastIndexOf(';')));
export const GT = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./ground_truth.json', import.meta.url)), 'utf8'));
