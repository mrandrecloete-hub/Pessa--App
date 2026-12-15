// Stock file reader: messy files are sorted out (separator, header, columns, number formats, barcodes), shown to the owner, and nothing is added without a confirm.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c){fail++;} };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(()=>{ const t=window.__t, o={};
   // 1 semicolons, decimal commas, thousands spaces, currency, Afrikaans headers
   const a=t.stkParse('Produk;Strepieskode;Kosprys;Verkoopprys;Voorraad;Kategorie\nBrood 700g;6001234567890;N$ 9,50;13,00;20;Bakery\nMelk 1L;6009876543210;12,5;1 234,50;1.500;bakery\n');
   o.a={n:a.rows.length,d:a.info.delimiter,r0:a.rows[0],r1:a.rows[1]};
   // 2 tabs and no header row
   const b2=t.stkParse('Cola 330ml\t5.5\t9.95\t48\nChips Large\t8\t14\t30\n');
   o.b=b2.rows.map(x=>[x.name,x.costPrice,x.sellPrice,x.stockQty]); o.bh=b2.info.hasHeader;
   // 3 Excel damaged barcode, negative stock, sell below cost, duplicate, empty line, German headers, quoted comma and quotes
   const c=t.stkParse('Artikel,EAN,Einkaufspreis,Preis,Bestand\n"Salz, fein ""Marke""",6.00123E+12,5,4,-3\nSalz Grob,0123456789012,2,3,10\nSalz Grob,0123456789012,2,3,10\n,,,,\n');
   o.c={rows:c.rows.map(x=>[x.name,x.barcode,x.costPrice,x.sellPrice,x.stockQty]),issues:c.issues.map(x=>x.text)};
   // 3b names and quantities exactly as written
   const xq=t.stkParse('Name,Qty\n  Mielie  Meel   10kg ,12.75\nCOLA 330ml (Dozen),-3\nBrood,abc\n');
   o.xq={rows:xq.rows.map(x=>[x.name,x.stockQty]),issues:xq.issues.map(x=>x.text)};
   // 4 the Pesa template round trip and a price hidden in the name
   const d=t.stkParse('Name,Cost price,Selling price,Stock,Category,Unit,Barcode\nBread loaf,9,13,20,Bakery,loaf,6001234567890\nOmaere 500ml N$ 12.50,8,,24,Drinks,bottle,\n');
   o.d=d.rows.map(x=>[x.name,x.costPrice,x.sellPrice,x.stockQty,x.category,x.unit,x.barcode]);
   // 5 number reader
   o.n=['1 234,50','1,234.50','N$ 12.5','(45)','12,5','1.234.567','0,5','1,500','abc',''].map(s=>t.stkNum(s).v);
   // 6 a large file is read in one go
   let big='Name,Price,Qty\n'; for(let i=0;i<30000;i++) big+='Item '+i+','+(i%90+1)+','+(i%40)+'\n';
   const t0=performance.now(); const e=t.stkParse(big); o.e={n:e.rows.length,ms:Math.round(performance.now()-t0)};
   // 7 swapped columns are flagged
   const f=t.stkParse('Name,Cost,Price\nA,20,10\nB,30,5\n'); o.f=f.issues.map(x=>x.text);
   return o; });
 ck('semicolon file with Afrikaans headers is read', r.a.n===2&&r.a.d===';'&&r.a.r0.name==='Brood 700g'&&r.a.r0.barcode==='6001234567890'&&r.a.r0.costPrice===9.5&&r.a.r0.sellPrice===13&&r.a.r0.stockQty===20, r.a);
 ck('1 234,50 is 1234.5 and 1.500 stock stays 1.5 (a dot is a decimal point)', r.a.r1.sellPrice===1234.5&&r.a.r1.stockQty===1.5&&r.a.r1.costPrice===12.5, r.a.r1);
 ck('category spelling is tidied to one form', r.a.r1.category==='Bakery', r.a.r1);
 ck('tab file without a header is read by what the cells look like', !r.bh&&JSON.stringify(r.b)===JSON.stringify([['Cola 330ml',5.5,9.95,48],['Chips Large',8,14,30]]), r.b);
 ck('German headers, quoted comma and quotes are kept in the name', r.c.rows[0][0]==='Salz, fein "Marke"'&&r.c.rows[0][2]===5&&r.c.rows[0][3]===4, r.c.rows[0]);
 ck('an Excel damaged barcode is left empty and the owner is told', r.c.rows[0][1]===''&&r.c.issues.some(x=>/damaged by Excel/.test(x)), r.c.issues);
 ck('a leading zero barcode stays text', r.c.rows[1][1]==='0123456789012', r.c.rows[1]);
 ck('negative stock is kept as written and reported, a duplicate is reported, a selling price below cost is reported', r.c.rows[0][4]<0&&r.c.issues.some(x=>/kept exactly/.test(x))&&r.c.issues.some(x=>/more than once/.test(x))&&r.c.issues.some(x=>/less than/.test(x)), r.c.issues);
 ck('the Pesa template is read and a name with a price inside is kept exactly', r.d[0][0]==='Bread loaf'&&r.d[1][0]==='Omaere 500ml N$ 12.50'&&r.d[1][5]==='bottle', r.d);
 ck('names keep their spacing and capitals, decimal and negative quantities are exact, an unreadable quantity is named', r.xq.rows[0][0]==='Mielie  Meel   10kg'&&r.xq.rows[0][1]===12.75&&r.xq.rows[1][0]==='COLA 330ml (Dozen)'&&r.xq.rows[1][1]===-3&&r.xq.rows[2][1]===0&&r.xq.issues.some(x=>/could not be read for 1 product.*Brood/.test(x)), r.xq);
 ck('numbers in every common format', JSON.stringify(r.n)===JSON.stringify([1234.5,1234.5,12.5,-45,12.5,1234567,0.5,1500,0,0]), r.n);
 ck('30,000 rows are read quickly', r.e.n===30000&&r.e.ms<3000, r.e);
 ck('cost and selling price that look swapped are flagged', r.f.some(x=>/swapped/.test(x)), r.f);
 // the import sheet shows how the file was read and the owner can change a column
 const flow=await p.evaluate(async()=>{ const t=window.__t, o={}; t.openBulkAddSheet(); document.querySelector('#bulkTabs [data-btab="csv"]').click();
   t.bulkLoadCsvText('Item;Cost;Sell;Qty\nBread;9;13;20\nMilk;12;18;10\n', document.getElementById('bulkCsvStatus')); await new Promise(x=>setTimeout(x,200));
   const txt=document.getElementById('bulkCsvStatus').innerText; o.card=/How I read your file/.test(txt)&&/2 products found/.test(txt); o.rows=t.Bulk.rows.length;
   const sel=[...document.querySelectorAll('[data-stkcol]')].find(s=>s.parentElement.textContent.startsWith('Sell')); sel.value='cost'; sel.dispatchEvent(new Event('change')); await new Promise(x=>setTimeout(x,200));
   const rr=t.Bulk.rows; o.swapped=rr.length===2&&rr[0].costPrice===13&&rr[0].sellPrice===0; o.before=t.State.products.length; return o; });
 ck('the import sheet shows how the file was read and fills the preview', flow.card&&flow.rows===2, flow);
 ck('changing a column meaning re-reads the file without adding anything', flow.swapped, flow);
 // the assistant takes over: ask, attach, confirm, preview, add
 const asst=await p.evaluate(async()=>{ const t=window.__t, o={}; t.closeModal();
   const ask=t.docSmartParse('import my stock'); o.ask=ask.go==='stockfile'&&typeof ask.run==='function'&&!ask.confirm;
   o.how=t.docSmartParse('how do I import stock').go!=='stockfile';
   t._ai.doc='Product,Selling price,Quantity\nTest Alpha,10,5\nTest Beta,20,7\n'; t._ai.docName='stock.csv';
   o.isStock=t.stkIsStockFile(t._ai.doc);
   const r=t.docSmartParse('please migrate my stock from this file'); o.read=!!r.confirm&&/sorted it out/.test(r.text)&&r.lines.some(l=>/2 products found/.test(l));
   o.none=t.State.products.filter(p=>/^Test (Alpha|Beta)$/.test(p.name)).length;
   r.confirm(); await new Promise(x=>setTimeout(x,900)); o.preview=!!document.getElementById('bulkCommitBtn')&&t.Bulk.rows.length===2;
   document.getElementById('bulkCommitBtn').click(); await new Promise(x=>setTimeout(x,1500));
   o.added=t.State.products.filter(p=>/^Test (Alpha|Beta)$/.test(p.name)).map(p=>[p.name,p.sellPrice,p.stockQty]); t._ai.doc=null; return o; });
 ck('"import my stock" offers the file picker, "how do I import" still explains', asst.ask&&asst.how, asst);
 ck('an attached stock file is recognised and read when asked', asst.isStock&&asst.read, asst);
 ck('nothing is added until the owner confirms the preview', asst.none===0&&asst.preview, asst);
 ck('after Add the products are in stock with the right numbers', JSON.stringify(asst.added.sort())===JSON.stringify([['Test Alpha',10,5],['Test Beta',20,7]]), asst.added);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
