// Oshiwambo word book (owner, 2026-12-27): English to Oshiwambo and back, offline, every word marked Not checked until a named speaker checked it.
// The speaker file round trip (download, fill in, import), search both ways, owner edits, the menu row and Blaze's "translate bread to oshiwambo".
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p);
 const u=await p.evaluate(()=>{ const t=window.__t, o={};
   const all=t.wbAll(); o.n=all.length; o.noneChecked=all.every(w=>!w.checked); o.pesa=all.every(w=>w.src==='pesa');
   o.en=(t.wbSearch('Sell')[0]||{}).ndo; o.back=(t.wbSearch('landitha')[0]||{}).en;
   const rows=t.wbFileRows(); o.head=rows[0].join('|'); o.bread=rows.some(r=>r[0]==='Bread'&&r[1]===''); o.rows=rows.length;
   // a speaker fills in two words and signs one; an unchecked edit of a built in word is kept as Not checked
   const csv='English,Oshindonga,Oshikwanyama,Checked by (speaker name),Note\r\nBread,TESTNDO1,TESTKUA1,Speaker A,\r\nSugar,TESTNDO2,,,\r\nSell,Landitha,,,\r\nMilk,,,,\r\n';
   o.imp=t.wbImport(csv);
   const br=t.wbSearch('bread')[0]; o.br={ndo:br.ndo,kua:br.kua,checked:br.checked,by:br.by};
   const su=t.wbSearch('sugar')[0]; o.su={checked:su.checked}; o.fromKua=(t.wbSearch('testkua1')[0]||{}).en;
   o.dupe=t.wbAll().filter(w=>w.en==='Bread').length;
   o.noBy=t.wbSave({en:'Salt',ndo:'TESTNDO3',checked:true,by:''}).checked;
   o.bz=t.wbParse('translate bread to oshiwambo'); o.bz={text:o.bz.text,lines:o.bz.lines,run:typeof o.bz.run};
   o.doc=t.wbParse('translate the attached document to oshiwambo');
   o.ap=t.agentParse('what is sugar in oshiwambo'); o.ap={text:o.ap.text,lines:o.ap.lines};
   return o; });
 ck('Pesa\'s own Oshindonga screen words are in the book, none marked checked', u.n>50&&u.noneChecked&&u.pesa, u);
 ck('search works both ways (Sell gives Landitha, landitha gives Sell)', u.en==='Landitha'&&u.back==='Sell', u);
 ck('the speaker file has the columns and English shop words left blank for the speaker', /^English\|Oshindonga\|Oshikwanyama\|Checked by/.test(u.head)&&u.bread&&u.rows>150, u);
 ck('import adds 2 words, 1 checked by the named speaker, and skips unchanged and empty rows', u.imp.added===2&&u.imp.checked===1, u.imp);
 ck('a signed word shows both dialects and the speaker; an unsigned one stays Not checked', u.br.ndo==='TESTNDO1'&&u.br.kua==='TESTKUA1'&&u.br.checked&&u.br.by==='Speaker A'&&!u.su.checked, u);
 ck('Oshikwanyama finds the English too, and a word appears once', u.fromKua==='Bread'&&u.dupe===1, u);
 ck('a word cannot be marked checked without the speaker\'s name', u.noBy===false, u);
 ck('Blaze answers "translate bread to oshiwambo" from the book and says it is checked', /word book/.test(u.bz.text)&&/TESTNDO1/.test((u.bz.lines||[]).join(' '))&&/checked by Speaker A/.test((u.bz.lines||[]).join(' '))&&u.bz.run==='function', u.bz);
 ck('translating an attached document is left to the document job', u.doc===null, u.doc);
 ck('Blaze says when a word is not checked yet', /not checked/.test((u.ap.lines||[]).join(' ')), u.ap);
 // the page: menu row, search, labels
 await p.evaluate(()=>window.__t.handleDrawerAction('words')); await p.waitForSelector('#wbQ');
 await p.fill('#wbQ','bread'); await p.waitForTimeout(200);
 const pg=await p.evaluate(()=>({ rows:document.querySelectorAll('#wbList .wb-row').length, first:(document.querySelector('#wbList .wb-row')||{}).textContent||'', not:document.querySelectorAll('#wbList .wb-no').length, add:!!document.querySelector('#wbAdd') }));
 ck('the page finds Bread with both dialects and the speaker\'s name', pg.rows>=1&&/TESTNDO1/.test(pg.first)&&/TESTKUA1/.test(pg.first)&&/Checked by Speaker A/.test(pg.first), pg);
 ck('owners can add words', pg.add, pg);
 await p.fill('#wbQ','dashboard'); await p.waitForTimeout(200);
 const nc=await p.evaluate(()=>({ t:(document.querySelector('#wbList .wb-row')||{}).textContent||'' }));
 ck('a built in word says Not checked and where it came from', /Not checked/.test(nc.t)&&/Pesa's own screens/.test(nc.t), nc);
 await p.screenshot({path:(process.env.PESA_OUT||'')+'wbook_1.png'});
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
