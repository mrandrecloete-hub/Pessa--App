// Writes teach_more.jsonl: lodge questions with checked answers, taken from Blaze's lodge answer book (tools/blaze_book.js), in English, Afrikaans and German.
// It holds program text only: no record of any lodge and nothing from Pesa. Run again after changing the book: node tools/blaze_training/make_lodge_examples.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url)), src = fs.readFileSync(path.join(here, '../blaze_book.js'), 'utf8'), c = {}; vm.createContext(c); vm.runInContext(src.slice(0, src.indexOf('var _blBook')), c);
const lang = q => /\b(hoe|wat|jy|ek|gas|werk|kan|maak|deel|waar|kinders)\b/.test(q) ? 2 : /\b(wie|was|kann|wo|ich|du|gast|zimmer|gruppenbuchung|funktioniert)\b/.test(q) ? 3 : 1, out = [];
for (const b of c.BL_BOOK) for (const q of b[0].split('|')) { const l = lang(q), t = q[0].toUpperCase() + q.slice(1); out.push({ q: t + '?', answer: b[l] }, { q, answer: b[l] }); if (l === 1) out.push({ q: 'Blaze, ' + q + '?', answer: b[1] }, { q: 'Please help me. ' + t + '?', answer: b[1] }); }
fs.writeFileSync(path.join(here, 'teach_more.jsonl'), out.map(o => JSON.stringify(o)).join('\n') + '\n'); console.log(out.length + ' examples');
