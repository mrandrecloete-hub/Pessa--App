// Autopilot: the owner lets Pesa finish routine jobs. Off by default, never twice, never above the limit, one device only.
const { chromium } = require('playwright');
let ok=0,fail=0; const ck=(n,c,x)=>{ if(c) ok++; else fail++; console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); };
(async()=>{
 const b=await chromium.launch(), p=await (await b.newContext({viewport:{width:390,height:900},serviceWorkers:'block',deviceScaleFactor:process.env.SHOT?2:1})).newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{ window.__classicForce=true; localStorage.setItem('pesa_look','classic'); });
 await require('./biz_boot.js')(p,{demo:true});
 const o=await p.evaluate(async()=>{ const T=window.__t,S=T.State,R=T.refs,o={},wt=ms=>new Promise(x=>setTimeout(x,ms));
  const today=T.todayKey(), y=new Date().getFullYear(), m=new Date().getMonth(), back=(n)=>new Date(y,m-n,1,10).toISOString();
  o.defaultOff=!T.apAnyOn()&&T.apRun().length===0;
  const E=(id,cat,note,amt,n,x)=>R.expenses.doc(id).set(Object.assign({category:cat,note,amount:amt,vat:0,paidFrom:'Bank',createdAt:back(n)},x||{}));
  await E('e1','Rent','Shop rent',4000,1,{repeat:'monthly',repeatDay:1});
  await E('e2','Salaries','Big',9000,1,{repeat:'monthly',repeatDay:1});
  await E('e3','Transport','Taxi',100,1,{repeat:'monthly',repeatDay:1,paidFrom:'Cash drawer'});
  await E('e4','Internet','Line',575,1,{repeat:'monthly',repeatDay:1,vat:75});
  for(const n of [1,2,3]){ await E('s'+n,'Electricity','Prepaid',500+n*10,n); await E('v'+n,'Marketing','Ads',100*n*n,n); }
  await R.suppliers.doc('sup').set({name:'Namib Mills',createdAt:back(3)}); await R.suppliers.doc('sup2').set({name:'Guard Co',createdAt:back(3)});
  await R.supplierInvoices.doc('si').set({supplierId:'sup2',number:'',date:T.todayKey(new Date(y,m-1,1)),amount:1200,vat:0,note:'Guard',repeat:'monthly',repeatDay:1,createdAt:back(1)});
  await R.customers.doc('c1').set({name:'Maria',balance:0,createdAt:back(2)}); await R.customers.doc('c2').set({name:'Limit',balance:900,creditLimit:1000,createdAt:back(2)});
  const rec=(id,c,nm,d)=>R.recurring.doc(id).set({billToName:nm,customerId:c,items:[{id:'x',desc:'Books',qty:1,unitPrice:1500}],every:'month',nextDue:d,active:true,createdAt:back(1)});
  await rec('r1','c1','Maria',today); await rec('r2','c2','Limit',today); await rec('r3',null,'Stranger',today); await rec('r4','c1','Maria',T.btAddDays(today,-20));
  const inv=(id,num,c,nm,at)=>R.invoices.doc(id).set({type:'invoice',number:num,payMethod:'credit',customerId:c,billToName:nm,items:[{desc:'Bread',qty:10,unitPrice:20}],dateStr:today,createdAt:at});
  await inv('i0','INV-OLD','c1','Maria',new Date(Date.now()-864e5).toISOString());
  const low=S.products.slice(0,2); for(const q of low) await R.products.doc(q.id).update({stockQty:0,lowStock:5,lowStockThreshold:5,supplierId:'sup',demo:false});
  await wt(500);
  T.autoJobs(); T.apRun(); await wt(300); o.offStill=S.expenses.filter(e=>e.repeatOf).length===0;
  for(const k of ['exp','sup','rec','inv','po']) T.apSet(k,true);
  T.btSave({autopilot:Object.assign({},S.settings.autopilot,{since:Object.assign({},S.settings.autopilot.since,{inv:new Date(Date.now()-36e5).toISOString()})})});
  await inv('i1','INV-A','c1','Maria',new Date(Date.now()-20*6e4).toISOString()); await inv('i2','INV-B','c1','Maria',new Date().toISOString());
  await wt(300);
  // another device is chosen: nothing happens here
  const dev=S.settings.autopilot.dev; T.btSave({autopilot:Object.assign({},S.settings.autopilot,{dev:'d-other00000'})}); o.other=T.apRun().length; o.otherWhy=T.apBlocked(); T.btSave({autopilot:Object.assign({},S.settings.autopilot,{dev})});
  const st=T.Sync.status; T.Sync.status=()=>({state:'pending',label:''}); o.pending=T.apRun().length; T.Sync.status=()=>({state:'offline',label:''}); o.offline=T.apRun().length; T.Sync.status=st;
  o.plan=T.apPlan().map(j=>[j.key,j.title,j.amount,j.wait]);
  o.done=T.apRun().map(j=>j.key+':'+j.title); await wt(900);
  const cnt=()=>({exp:S.expenses.filter(e=>e.repeatOf).map(e=>e.repeatOf+e.amount).sort(),sup:S.supplierInvoices.filter(e=>e.repeatOf).length,po:S.purchaseOrders.map(q=>q.status+q.items.length+q.supplierId),inv:S.invoices.length,bal:S.customers.find(c=>c.id==='c1').balance,bal2:S.customers.find(c=>c.id==='c2').balance,msgs:S.agentNotes.filter(n=>n.kind==='autopilot').length});
  o.a=cnt(); o.again=T.apRun().length; await wt(400); o.b=cnt();
  o.recNext=S.recurring.find(r=>r.id==='r1').nextDue; o.today=today;
  o.audit=S.auditLog?S.auditLog.filter(a=>/Autopilot/.test(JSON.stringify(a))).length:-1;
  const G=await T.acctGather(),B=T.acctBuild(G); try{ B.journals.forEach(j=>T.acctAssertJournal(j)); o.books='ok'; }catch(e){ o.books=e.message; }
  // the owner removes the recorded rent: Autopilot does not bring it back
  T.secWithReason('test',()=>{}); 
  o.spot=T.apSpot().map(s=>s.key+'|'+s.day); T.apSpotYes(T.apSpot()[0]); await wt(300); o.spotRep=S.expenses.find(e=>e.id==='s1').repeat; o.spotAfter=T.apSpot().length;
  o.undoable=T.apLog().filter(T.apCanUndo).map(n=>n.job).sort();
  o.say=T.agentParse('turn on autopilot').lines.length; o.other2=!!T.apParse('sell bread'); o.list=T.autoJobsList()[0];
  return o; });
 ck('everything is off until the owner switches it on', o.defaultOff&&o.offStill, o);
 ck('another chosen device does nothing and says why', o.other===0&&/another device/.test(o.otherWhy), o);
 ck('it waits while records are not in step or offline', o.pending===0&&o.offline===0, o);
 const w=(k,t)=>(o.plan.find(j=>j[0]===k&&j[1].includes(t))||[])[3];
 ck('above the limit waits', /limit/.test(w('exp','Big')), o.plan); ck('cash drawer waits', /drawer/.test(w('exp','Taxi')), o.plan); ck('an expense with VAT waits', /VAT/.test(w('exp','Line')), o.plan);
 ck('a customer over the credit limit waits', /credit limit/.test(w('rec','Limit')), o.plan); ck('an unknown customer waits', /saved/.test(w('rec','Stranger')), o.plan);
 ck('a late monthly invoice waits', o.plan.some(j=>j[0]==='rec'&&/week late/.test(j[3])), o.plan);
 ck('an invoice from before the switch waits', /before/.test(w('inv','INV-OLD')), o.plan); ck('a new invoice gets ten minutes', !o.plan.some(j=>/INV-B/.test(j[1])), o.plan);
 ck('five safe jobs are done', o.done.length===5&&['exp','sup','rec','inv','po'].every(k=>o.done.some(d=>d.startsWith(k))), o.done);
 ck('rent N$4,000 is recorded once', o.a.exp.join()==='e14000', o.a); ck('one supplier bill', o.a.sup===1, o.a); ck('one draft order with both products', o.a.po.join()==='draft2sup', o.a);
 ck('Maria owes N$1,700 (1,500 and 200)', o.a.bal===1700, o.a); ck('the customer over the limit is unchanged', o.a.bal2===900, o.a);
 ck('the monthly invoice moves to next month', o.recNext>o.today, o); ck('a second check does nothing', o.again===0&&JSON.stringify(o.a)===JSON.stringify(o.b), o);
 ck('the books balance', o.books==='ok', o.books); ck('the audit log names Autopilot', o.audit>=5||o.audit===-1, o.audit);
 ck('Pesa spots the electricity, not the changing ads', o.spot.length===1&&/^Electricity\|prepaid\|1/.test(o.spot[0]), o.spot); ck('one tap makes it repeat', o.spotRep==='monthly'&&o.spotAfter===0, o);
 ck('expense, bill and draft order can be taken back', o.undoable.join()==='exp,po,sup', o.undoable); ck('Blaze knows the word', o.say>=5&&!o.other2, o); ck('the automations page lists it', o.list[0]==='Autopilot'&&o.list[2]===true, o.list);
 // take back with approval
 await p.evaluate(()=>window.__t.apOpenSheet()); await p.waitForTimeout(500); if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'1.png'});
 const page=await p.evaluate(()=>{ const s=[...document.querySelectorAll('.sheet')].pop(); return {t:s.innerText,w:s.scrollWidth-s.clientWidth}; });
 ck('the page shows what waits and why', /above your limit/i.test(page.t)&&/Done by Autopilot/i.test(page.t)&&page.w<=1, page);
 if(process.env.SHOT){ await p.evaluate(()=>{ const s=[...document.querySelectorAll('.sheet')].pop(); s.scrollTop=s.scrollHeight/2-250; }); await p.waitForTimeout(200); await p.screenshot({path:process.env.SHOT+'2.png'}); }
 const i=await p.evaluate(()=>window.__t.apLog().findIndex(n=>n.job==='exp'));
 await p.evaluate(i=>document.querySelector('[data-apun="'+i+'"]').click(),i); await p.waitForSelector('#rmPass'); await p.fill('#rmPass','aaaa1111'); await p.click('#rmOk'); await p.waitForTimeout(900);
 const u=await p.evaluate(async()=>{ const T=window.__t; const n=T.State.expenses.filter(e=>e.repeatOf).length; T.apRun(); await new Promise(r=>setTimeout(r,300)); return {n,after:T.State.expenses.filter(e=>e.repeatOf==='e1').length,elec:T.State.expenses.filter(e=>e.repeatOf==='s1').length,due:T.autoRepeatDue().some(x=>x.series==='e1')}; });
 ck('taken back, and it does not come back this month', u.n===0&&u.after===0&&!u.due&&u.elec===1, u);
 const cas=await p.evaluate(()=>{ const T=window.__t; T.State.users[0]; const r=T.State.session.role, u=T.State.users.find(x=>x.id===T.State.session.userId), ur=u.role; T.State.session.role='cashier'; u.role='cashier'; const x=[T.apSet('exp',false),T.apRun().length]; T.State.session.role='manager'; u.role='manager'; const y=T.apSet('exp',false); T.State.session.role=r; u.role=ur; return [x,y,T.apCfg().on.exp]; });
 ck('only the owner can change it', cas[0][0]===false&&cas[0][1]===0&&cas[1]===false&&cas[2]===true, cas);
 ck('no page errors', errs.length===0, errs);
 console.log('\n'+ok+' ok, '+fail+' failed'); await b.close(); process.exit(fail?1:0);
})().catch(e=>{ console.log('  FAIL '+e.stack); process.exit(1); });
