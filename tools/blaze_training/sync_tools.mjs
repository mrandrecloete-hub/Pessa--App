// Single source of truth for Blaze's tools: supabase/functions/_shared/aihandler.mjs (the server whitelist).
// This script writes tools/blaze_training/tools.json (for training) and the BLAZE_TOOLS list inside tools/blaze.js (for the app),
// so training and the app can never drift apart. tests/check.js runs it with --check.
// Usage: node tools/blaze_training/sync_tools.mjs [--check]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS, propSchema, ACT_INTENT_SRC, ACT_EXTRA } from '../../supabase/functions/_shared/aihandler.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), check = process.argv.includes('--check');
const list = Object.keys(TOOLS).filter(n => TOOLS[n].where === 'phone').map(n => {
  const t = TOOLS[n], props = {};
  Object.keys(t.p).forEach(k => { props[k] = propSchema(t.p[k]); });
  const o = { name:n, description:t.d, parameters:{ type:'object', properties:props, required:t.req } };
  if(t.grp) o.group = t.grp;      // 'act': offered to Blaze only when the owner asks for something to be done
  return o;
});
const act = { source:ACT_INTENT_SRC, flags:'i', extra:ACT_EXTRA, confirm:Object.keys(TOOLS).filter(n => TOOLS[n].confirm) };
const json = JSON.stringify(list, null, 2) + '\n';
const bp = path.join(here, '..', 'blaze.js'); let src = fs.readFileSync(bp, 'utf8');
const block = '/*TOOLS:START*/\nvar BLAZE_TOOLS = ' + JSON.stringify(list) + ';\n/*TOOLS:END*/';
const actBlock = '/*ACT:START*/\nvar BLAZE_ACT = ' + JSON.stringify(act) + ';\n/*ACT:END*/';
const next = src.replace(/\/\*TOOLS:START\*\/[\s\S]*?\/\*TOOLS:END\*\//, () => block).replace(/\/\*ACT:START\*\/[\s\S]*?\/\*ACT:END\*\//, () => actBlock);
const tp = path.join(here, 'tools.json'); const cur = fs.existsSync(tp) ? fs.readFileSync(tp, 'utf8') : '';
const ap = path.join(here, 'act_intent.json'), actJson = JSON.stringify(act, null, 2) + '\n', curAct = fs.existsSync(ap) ? fs.readFileSync(ap, 'utf8') : '';
if(check){
  if(cur !== json || next !== src || curAct !== actJson){ console.error('Blaze tools are out of sync. Run: node tools/blaze_training/sync_tools.mjs'); process.exit(1); }
  console.log('blaze tools in sync (' + list.length + ')');
} else { fs.writeFileSync(tp, json); fs.writeFileSync(ap, actJson); fs.writeFileSync(bp, next); console.log('wrote tools.json, act_intent.json and tools/blaze.js with', list.length, 'tools'); }
