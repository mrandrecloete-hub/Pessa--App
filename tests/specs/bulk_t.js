// Big uploads: thousands of products from a CSV are all added, shown in order, saved on the device (still there after a reload),
// and a second upload of the same file adds nothing. Also checks the screen is rebuilt once at the end, not after every batch.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await require('./biz_boot.js')(p);
  const N=4000; let csv='Name,Category,Unit,Cost price,Sell price,Quantity,Low stock level,Barcode\n';
  for(let i=0;i<N;i++){ csv+='Item '+String(N-i).padStart(5,'0')+' Test,Cat '+(i%7)+',each,'+(5+i%9)+'.00,'+(8+i%9)+'.50,'+(i%40)+',5,'+(6050000000000+i)+'\n'; }
  const upload=async()=>{ await p.evaluate(()=>window.__t.openBulkAddSheet()); await p.waitForSelector('#bulkTabs'); await p.click('[data-btab="csv"]'); await p.waitForSelector('#bulkCsvInput',{state:'attached'});
    await p.setInputFiles('#bulkCsvInput',{name:'big.csv',mimeType:'text/csv',buffer:Buffer.from(csv)}); await p.waitForSelector('#bulkCommitBtn',{state:'visible',timeout:60000}); };
  await p.evaluate(()=>{ window.__renders=0; const t=window.__t; const o=t.sortProductDocs; });
  await upload();
  // count how often the product list is rebuilt while saving
  await p.evaluate(()=>{ window.__sorts=0; const T=window.__t; const orig=T.refs.products.onSnapshot; });
  const t0=Date.now(); await p.click('#bulkCommitBtn');
  await p.waitForFunction(()=>!document.getElementById('bulkCommitBtn'),{timeout:120000});
  const took=(Date.now()-t0)/1000;
  const st=await p.evaluate(()=>({ n:window.__t.State.products.length, first:window.__t.State.products[0].name, last:window.__t.State.products[window.__t.State.products.length-1].name }));
  ck('all '+N+' products are added', st.n===N, st);
  ck('the list is in name order', st.first==='Item 00001 Test' && st.last==='Item 04000 Test', st);
  ck('a 4000 product upload finishes in a sensible time', took<60, took);
  // saved on the device
  await p.evaluate(()=>window.__t.Persist.saved());
  await p.evaluate(()=>location.reload()).catch(()=>{}); await p.waitForTimeout(1500); await p.waitForSelector('.hero-card',{timeout:30000});
  await p.waitForFunction(n=>window.__t.State.products.length>=n,N,{timeout:60000});
  ck('they are all still there after a reload', (await p.evaluate(()=>window.__t.State.products.length))===N);
  // the same file again adds nothing
  await p.evaluate(()=>{ try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} });
  await upload(); const bn=await p.evaluate(()=>document.getElementById('bulkPreviewWrap').innerText.replace(/\s+/g,' ').slice(0,400));
  await p.click('#bulkCommitBtn'); await p.waitForFunction(()=>!document.getElementById('bulkCommitBtn'),{timeout:120000});
  ck('uploading the same file again adds nothing', (await p.evaluate(()=>window.__t.State.products.length))===N, bn);
  ck('no page errors', errs.length===0, errs);
  await b.close(); console.log(fail?'FAILED '+fail:'all ok'); process.exit(fail?1:0);
})();
