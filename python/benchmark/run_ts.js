import fs from 'fs';
import { vectorizeRGBA } from './ts/vectorizer.js';
const [,, rawPath, W, H, optJson, outPrefix] = process.argv;
const data = new Uint8Array(fs.readFileSync(rawPath));
const t=Date.now();
const r = vectorizeRGBA({width:+W,height:+H,data}, JSON.parse(optJson));
fs.writeFileSync(outPrefix+'.svg', r.svg);
fs.writeFileSync(outPrefix+'.xml', r.xml);
fs.writeFileSync(outPrefix+'.json', JSON.stringify({stats:r.stats, layers:r.layers.length, ms:Date.now()-t}));
