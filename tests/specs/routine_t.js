// Blaze: recurring reminders, routines, spoken plan setting.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,600):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  const dn=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'], today=dn[new Date().getDay()], other=dn[(new Date().getDay()+3)%7];
  o.r1=P('remind me every day to check the fridge'); o.r2=P('remind me every '+today+' to order stock'); o.r3=P('remind me every '+other+' to pay the baker');
  o.list=P('my reminders'); o.due=t.docRemindersDue().map(x=>x.t).sort();
  const dd=P('done with check the fridge'); o.ddT=dd&&dd.text; if(dd&&dd.confirm) dd.confirm(); o.dueAfter=t.docRemindersDue().map(x=>x.t).sort(); o.listAfter=P('my reminders').lines.length;
  // routines
  o.teach=P('teach blaze when i say close up do end of day then chase debtors'); o.teachT=o.teach&&o.teach.text; if(o.teach&&o.teach.confirm) o.teach.confirm();
  o.bad=P('when I say quit do delete all then log out'); o.list2=P('my routines');
  S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0812222222',balance:150}];
  o.run=P('close up'); o.runLines=o.run&&o.run.lines;
  o.rt=P('when i say monday check do what should i do today, weekly summary'); if(o.rt&&o.rt.confirm) o.rt.confirm(); o.run2=P('monday check');
  const fg=P('forget routine close up'); o.fgT=fg&&fg.text; if(fg&&fg.confirm) fg.confirm(); o.gone=P('close up');
  o.on=P('speak my plan when i open pesa'); if(o.on&&o.on.confirm) o.on.confirm(); o.flag=localStorage.getItem('pesa_plan_open_v1'); o.off=P('stop speaking my plan'); o.flag2=localStorage.getItem('pesa_plan_open_v1');
  return o; });
 ck('recurring reminders: daily and today\'s weekday are due, another weekday is not', r.r1&&/every day/.test(r.r1.text)&&r.due.join('|')==='check the fridge|order stock', [r.r1&&r.r1.text,r.due]);
 ck('marking a repeating reminder done hides it for today only, and it stays on the list', /Mark 1/.test(r.ddT)&&r.dueAfter.join('|')==='order stock'&&r.listAfter===3, [r.ddT,r.dueAfter,r.listAfter]);
 ck('a routine is saved only after confirm and listed', /close up/.test(r.teachT)&&r.list2&&/1 routine/.test(r.list2.text), [r.teachT,r.list2&&r.list2.text]);
 ck('a routine with log out or delete is refused', r.bad&&/cannot include/.test(r.bad.text), r.bad);
 ck('running a routine does the read only steps and says which need you', r.run&&/Routine "close up"/.test(r.run.text)&&r.runLines.some(l=>/^end of day: End of day/.test(l)), r.run);
 ck('a routine of two read only steps runs both', r.run2&&/2 step\(s\) done/.test(r.run2.text), r.run2&&r.run2.text);
 ck('a forgotten routine falls back to the ready made one, not the taught steps', /Forget the routine/.test(r.fgT)&&r.gone&&/Routine "close up": [0-9]+ step/.test(r.gone.text)&&!(r.gone.lines||[]).some(l=>/chase debtors/.test(l)), [r.fgT,r.gone]);
 ck('spoken plan switch turns on after confirm and off', r.flag==='1'&&r.flag2===null, [r.flag,r.flag2]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
