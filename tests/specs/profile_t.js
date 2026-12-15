// Blaze fills in the company profile and fetches lists for download or print.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
   const a=P('set my business phone to 0811234567, email info@example.com, town Windhoek'); o.aText=a&&a.text; o.aLines=a&&a.lines; await a.confirm(); await z(400);
   o.co=[S.company.phone,S.company.email,S.company.town];
   const v=P('my VAT number is 12345678'); await v.confirm(); await z(300); o.vat=S.company.vatNumber;
   const sl=P('update my slogan to Quality you can trust'); await sl.confirm(); await z(300); o.slogan=S.settings.businessSlogan;
   o.badMail=P('set my email to nonsense').text; o.show=P('show my company details'); o.how=P('how do I change my phone number');
   o.stock=P('get my stock list and print it'); o.low=P('fetch the low stock'); o.deb=P('who owes us'); o.cust=P('download the customers list'); o.sales=P('get sales for this month');
   o.stockText=o.stock&&o.stock.text; await o.stock.confirm(); await z(400);
   o.sheet=!!document.querySelector('#dfCsv')&&!!document.querySelector('#dfPdf')&&!!document.querySelector('#dfPr'); o.rows=document.querySelectorAll('.overlay tbody tr').length;
   const me=P('my name is Bjorn Test and my phone number is 0812223333'); o.meLines=me&&me.lines; await me.confirm(); await z(400); const u=S.users.find(x=>x.id===S.session.userId); o.me=u&&[u.name,u.phone]; o.call=P('call me Boss')&&P('call me Boss').lines;
   o.bizPhone=S.company.phone;
   return o; });
 ck('own name and phone are saved on the signed in user, not the company', r.me&&r.me.join()==='Bjorn Test,0812223333'&&r.bizPhone==='0811234567'&&/call me|Boss/i.test(JSON.stringify(r.call)), r);
 ck('profile fields are asked about, then saved', /^Save this/.test(r.aText)&&r.aLines.length===3&&r.co.join()==='0811234567,info@example.com,Windhoek', r);
 ck('VAT number and slogan are saved', r.vat==='12345678'&&r.slogan==='Quality you can trust', r);
 ck('a bad email is refused', /does not look like an email/.test(r.badMail), r.badMail);
 ck('show my company details reads it back', r.show&&/12345678/.test(JSON.stringify(r.show.lines)), r.show);
 ck('a how question is not an action', r.how===null||!/Save this/.test(r.how&&r.how.text||''), r.how);
 ck('fetch requests are understood', !!r.stock&&/products/.test(r.stockText)&&!!r.sales&&!!r.cust, r);
 ck('the list opens with Download CSV, PDF and Print', r.sheet&&r.rows>0, r);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
