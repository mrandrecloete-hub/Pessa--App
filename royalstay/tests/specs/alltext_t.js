// every text that goes through tr() has an Afrikaans and a German translation, with the same places for names and amounts
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..')+'/';global.window=global;let bad=0,ok=(c,m)=>{console.log((c?'  ok   ':'  FAIL ')+m);if(!c)bad++;};
const src=fs.readFileSync(R+'app.js','utf8'),i=src.indexOf('var LANGS = {'),j=src.indexOf('\n};',i)+3;global.__LL={af:[],de:[]};const L=eval('('+src.slice(i+12,j-1)+')');
for(const l of ['af','de']){eval(fs.readFileSync(R+'lang_'+l+'.js','utf8'));__LL[l].forEach(f=>f(L));}
const s=new Set();for(const m of src.matchAll(/\btr\(\s*('((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")\s*\)/g)){const t=eval(m[1]);if(/[a-z]{2}/i.test(t))s.add(t);}
ok(s.size>1000,'texts found: '+s.size);
for(const l of ['af','de']){const D=L[l].strings,miss=[...s].filter(t=>!D[t]&&!D[t.trim()]);ok(!miss.length,l+': every text is translated'+(miss.length?', missing '+miss.length+': '+miss.slice(0,5).join(' / '):''));
const ph=t=>(String(t).match(/\{\w+\}/g)||[]).sort().join();const w=Object.keys(D).filter(t=>t!=='{free}'&&!/ day before/.test(t)&&[...new Set(ph(t).split(','))].join()!==[...new Set(ph(D[t]).split(','))].join());ok(!w.length,l+': places for names and amounts are kept'+(w.length?' '+w.length+': '+w.slice(0,4).join(' / '):''));}
// alerts with a name or an amount inside are translated, and the name and the amounts stay exactly as they were
const c=src.indexOf('function i18nLookup'),cut=(a,b)=>src.slice(a,b),pa=src.indexOf('var I18N_PREFIX'),sy=src.indexOf('function i18nSay');
for(const [l,has] of [['af',['uit voorraad','Risikowaarskuwing: Sam: kassa','skuld']],['de',['ausverkauft','Risikowarnung: Sam: Kasse','schuldet']]]){const look=new Function('LANGS','I18N','langEnsure','currentLangCode',cut(pa,src.indexOf('\n',pa))+cut(c,src.indexOf('\n}',src.indexOf('function i18nSent',c))+2)+'\n'+cut(sy,src.indexOf('\n',sy))+';return i18nLookup;')(L,{dyn:{af:[],de:[]}},()=>{},()=>l);
['Milk 2L is out of stock, and 3 more products need restocking.','Risk warning: Sam: till short 3 times this week','2 customers have not paid for over 30 days, N$1,250.00 in all. Jane owes the most.'].forEach((t,i)=>{const r=look(t)||'';ok(r.includes(has[i])&&(t.match(/N\$[\d,.]+|\b\d+\b|Milk 2L|Sam|Jane/g)||[]).every(x=>r.includes(x)),l+': '+(r||'NOT TRANSLATED: '+t));});}
console.log(bad?'FAILED '+bad:'ALL OK');process.exit(bad?1:0);
