// Accounting in Afrikaans and German: nothing left in English on the screens or in the documents, every figure identical, and a choice in a list is saved the same in every language.
const { chromium } = require('playwright'), fs=require('fs'), cp=require('child_process'), os=require('os');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,1500):'')); if(!c){fail++;} };
const ENG=/\b(the|and|of|is|are|your|with|from|for|to|this|by|profit|loss|balance|sales|cash|stock|total|expenses?|payable|paid|filed|month|days?|report|records?)\b/i;
// words that are the same in the language, or names typed by the shop
const same={ af:/\b(is|of|by|OF|Dinner Shop|Fresh Foods|Gauze pack)\b/g, de:/\b(Dinner Shop|Fresh Foods|Gauze pack)\b/g };
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}); await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(__dirname+'/../../jspdf.umd.min.js')})); const p=await ctx.newPage(); await p.clock.install({ time: new Date('2026-12-30T10:00:00') });   /* a fixed day: this month is compared with the same days of last month, so the first days of a month or year gave other answers */ const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
  await p.fill('#rcCompanyName','Dinner Shop');
  await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
  await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.evaluate(()=>{ try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} });
  // make it a VAT vendor and seed Aug + Sep 2026 and a little of October
  await p.evaluate(async()=>{
    const T=window.__t, r=T.refs; const co=T.State.company||{};
    await r.company.set(Object.assign({}, co, {vatNumber:'VAT-NA-77123'}));
    await r.settings.set(Object.assign({}, T.State.settings, {fiscal:{tin:'1234567890'}}));
    const mk=async(o)=>{const d=r.products.doc(); await d.set(o); return d.id;};
    window.__ids={};
    window.__ids.milk=await mk({name:'Milk 1L',category:'Dairy',sellPrice:30,costPrice:20,stockQty:50});
    window.__ids.maize=await mk({name:'Maize meal 10kg',category:'Dry',sellPrice:60,costPrice:40,stockQty:50,taxCategory:'ZERO_RATED'});
    window.__ids.gauze=await mk({name:'Gauze pack',category:'Health',sellPrice:25,costPrice:15,stockQty:50,taxCategory:'EXEMPT'});
    const sup=r.suppliers.doc(); await sup.set({name:'Fresh Foods'}); window.__ids.sup=sup.id;
    const cust=r.customers.doc(); await cust.set({name:'Maria',balance:0,createdAt:'2026-08-01T08:00:00'}); window.__ids.cust=cust.id;
    let sid=0; const sale=async(date,method,lines,extra)=>{ const items=lines.map(([k,q,price,cost,cat])=>({productId:window.__ids[k],name:k,qty:q,unitPrice:price,cost:cost,lineTotal:q*price,taxCategory:cat})); const total=items.reduce((a,x)=>a+x.lineTotal,0), cost=items.reduce((a,x)=>a+x.cost*x.qty,0);
      await r.sales.doc('s'+(++sid)).set(Object.assign({items,total,cost,profit:total-cost,paymentMethod:method,createdAt:date+'T10:00:00'},extra||{})); };
    // August
    await sale('2026-08-05','cash',[['milk',2,30,20,'STANDARD'],['maize',1,60,40,'ZERO_RATED'],['gauze',1,25,15,'EXEMPT']]);   // 145 : std 60 -> vat 7.83
    await sale('2026-08-12','card',[['milk',1,30,20,'STANDARD']],{cashBack:100});
    await sale('2026-08-20','wallet',[['maize',3,60,40,'ZERO_RATED']]);
    // September
    await sale('2026-09-03','cash',[['milk',3,30,20,'STANDARD'],['gauze',2,25,15,'EXEMPT']]);   // 140
    await sale('2026-09-10','credit',[['milk',4,30,20,'STANDARD']],{customerId:window.__ids.cust,customerName:'Maria'});  // 120 on credit
    await sale('2026-09-18','card',[['maize',2,60,40,'ZERO_RATED'],['milk',1,30,20,'STANDARD']]);
    await sale('2026-09-28','cash',[['milk',1,33.33,20,'STANDARD']]);
    // October (current month, not filed)
    await sale('2026-10-02','cash',[['milk',2,30,20,'STANDARD']]);
    await r.expenses.doc('e1').set({category:'Rent',amount:1150,vat:150,paidFrom:'Bank',createdAt:'2026-08-31T09:00:00'});
    await r.expenses.doc('e2').set({category:'Wages',amount:800,paidFrom:'Cash drawer',createdAt:'2026-09-05T09:00:00'});
    await r.expenses.doc('e3').set({category:'Electricity',amount:345,vat:45,paidFrom:'Bank',createdAt:'2026-09-15T09:00:00'});
    await r.supplierInvoices.doc('i1').set({supplierId:window.__ids.sup,number:'FF-1',date:'2026-08-10',amount:1150,vat:150,createdAt:'2026-08-10T08:00:00'});
    await r.supplierPayments.doc('p1').set({supplierId:window.__ids.sup,date:'2026-09-12',amount:500,method:'Bank transfer',createdAt:'2026-09-12T08:00:00'});
    await r.wastage.doc('w1').set({productId:window.__ids.milk,productName:'Milk 1L',qty:2,reason:'Expired',unitCost:20,createdAt:'2026-09-20T08:00:00'});
    await r.wastage.doc('w2').set({productId:window.__ids.milk,productName:'Milk 1L',qty:1,reason:'Damaged',createdAt:'2026-09-21T08:00:00'});
    const led=r.customers.doc(window.__ids.cust).collection('ledger');
    await led.doc('l1').set({type:'charge',amount:120,note:'Sale on credit',createdAt:'2026-09-10T10:00:00',balanceAfter:120});
    await led.doc('l2').set({type:'payment',amount:20,note:'Cash',createdAt:'2026-09-25T10:00:00',balanceAfter:100});
    await r.customers.doc(window.__ids.cust).update({balance:100});
  });
  await p.waitForTimeout(800);
  await p.reload(); await p.waitForSelector('.hero-card',{timeout:15000}).catch(()=>{});
  await p.waitForFunction(()=>window.__t && window.__t.State.accountingPeriods.length>=2,null,{timeout:15000}).catch(()=>{});

  const D=fs.mkdtempSync(os.tmpdir()+'/acl');
  const figs=t=>(t.match(/-?N\$[\d,]+\.\d\d|(?<!\d)\d{1,3}(?: \d{3})+\.\d\d|\d+\.\d\d/g)||[]).join('|'), R={};
  const texts=()=>p.evaluate(()=>{ const o=document.querySelector('.sheet.ac-dark'), w=document.createTreeWalker(o,NodeFilter.SHOW_TEXT), out=[]; let n; while(n=w.nextNode()){ const q=n.parentNode; if(q.closest('style,script')||!q.getClientRects().length&&!q.closest('option,details')) continue; const t=n.nodeValue.trim(); if(t) out.push(t); } return out; });
  const eng=(lang,l)=>[...new Set(l.filter(x=>!/RUN\s*YOUR\s*WHOLE/i.test(x)&&ENG.test(x.replace(same[lang],''))))];
  for(const lang of ['en','af','de']){
    await p.evaluate(l=>{ const T=window.__t; T.closeModal&&T.closeModal(); T.State.settings=Object.assign({},T.State.settings,{language:l}); T.i18nRefresh(); },lang); await p.waitForFunction(()=>window.__t.State.settings.language==='en'||window.__t.tr('Profit')!=='Profit'); await p.evaluate(()=>window.__t.openAccountantSheet());
    await p.waitForFunction(()=>/✓|!|✗/.test((document.querySelector('#acDot')||{}).textContent||'')); await p.waitForTimeout(250);
    R[lang]={}; const hub=await texts(); if(lang!=='en') ck(lang+' main page has no English left',!eng(lang,hub).length,eng(lang,hub));
    for(const k of ['tb','bs','pl','fs','gl','jr']){
      await p.evaluate(k=>{ document.querySelector('[data-actile="'+k+'"]').click(); document.querySelector('[data-acper="year"]').click(); },k); await p.waitForTimeout(250);
      const l=await texts(); R[lang][k]=figs(l.join('\n'));
      if(lang!=='en'){ ck(lang+' '+k+' has no English left',!eng(lang,l).length,eng(lang,l)); ck(lang+' '+k+' shows the same figures as English',R[lang][k]===R.en[k]&&R.en[k].length>20,[R.en[k].slice(0,300),R[lang][k].slice(0,300)]); }
      ck(lang+' '+k+' fits the phone',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'/'+lang+'_'+k+'.png'});
      await p.waitForTimeout(150); p.evaluate(k=>document.querySelector(k==='pl'?'#acPlPdf':'#acViewDl').click(),k);
      await p.waitForSelector('#xpSel',{timeout:8000}); await p.selectOption('#xpSel','pdf');
      const [dl]=await Promise.all([p.waitForEvent('download',{timeout:30000}),p.click('#xpGo')]); const f=D+'/'+lang+k+'.pdf'; await dl.saveAs(f); await p.waitForTimeout(300);
      const t=cp.execFileSync('pdftotext',['-layout',f,'-'],{stdio:['ignore','pipe','ignore']}).toString(); R[lang][k+'pdf']=figs(t);
      if(process.env.SHOT) fs.copyFileSync(f,process.env.SHOT+'/'+lang+'_'+k+'.pdf');
      if(lang!=='en'){ const e=eng(lang,t.split('\n').map(x=>x.trim())); ck(lang+' '+k+' document has no English left',!e.length,e); const so=x=>x.split('|').sort().join('|');   /* a longer word can wrap, which moves a figure to another line of the text */ ck(lang+' '+k+' document has the same figures',so(R[lang][k+'pdf'])===so(R.en[k+'pdf']),[R.en[k+'pdf'].slice(0,300),R[lang][k+'pdf'].slice(0,300)]); }
      await p.evaluate(()=>document.querySelector('#acBack').click());
    }
  }
  await p.evaluate(()=>window.__t.closeModal());
  for(const lang of ['de','af','en']){
    await p.evaluate(l=>{ const T=window.__t; T.State.settings=Object.assign({},T.State.settings,{language:l}); T.i18nRefresh(); },lang); await p.waitForTimeout(100);
    // a choice in a list is saved the same in every language
    await p.evaluate(()=>window.__t.openExpenseSheet()); await p.waitForSelector('#efCat'); await p.waitForTimeout(150);
    await p.selectOption('#efCat',{index:0}); await p.selectOption('#efPaid',{index:0}); await p.fill('#efAmt','10'); await p.fill('#efNote','keuse '+lang);
    const shown=await p.evaluate(()=>document.querySelector('#efCat').selectedOptions[0].textContent);
    await p.evaluate(()=>{ const s=document.querySelector('#efCat').closest('.sheet'); [...s.querySelectorAll('button')].filter(x=>x.offsetParent&&/btn-(primary|accent)/.test(x.className)).pop().click(); }); await p.waitForTimeout(400);
    const e=await p.evaluate(l=>{ const x=window.__t.State.expenses.find(x=>x.note==='keuse '+l); return x&&[x.category,x.paidFrom]; },lang);
    ck(lang+' expense is saved as Stock purchase from the Cash drawer (shown: '+shown+')',e&&e[0]==='Stock purchase'&&e[1]==='Cash drawer'&&(lang==='en'||shown!=='Stock purchase'),e);
    await p.evaluate(()=>window.__t.closeModal()); await p.waitForTimeout(100);
  }
  ck('no page errors',!errs.length,errs);
  await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
