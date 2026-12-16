import { stripTypeScriptTypes } from 'node:module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..', '..', 'src', 'lib', 'vectorizer.ts');
fs.mkdirSync(path.join(here, 'ts'), { recursive: true });
fs.writeFileSync(path.join(here, 'ts', 'vectorizer.js'), stripTypeScriptTypes(fs.readFileSync(src, 'utf8'), { mode: 'strip' }));
console.log('ts/vectorizer.js siap');
