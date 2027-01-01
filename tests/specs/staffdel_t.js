// The login email goes out by itself for an approved business, and HR can delete an onboarded employee.
const { chromium } = require('playwright'); const boot=require('./biz_boot.js');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[], mails=[]; let answer={ status:200, body:{ ok:true } };
 p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/functions/v1/mail**', r=>{ const q=r.request(), h={'access-control-allow-origin':'*','access-control-allow-headers':'*'}; if(q.method()==='OPTIONS') return r.fulfill({status:204,headers:h}); if(q.url().includes('a=staff')){ mails.push(JSON.parse(q.postData())); return r.fulfill({status:answer.status,headers:h,contentType:'application/json',body:JSON.stringify(answer.body)}); } r.fulfill({status:200,headers:h,contentType:'application/json',body:'{"ready":true}'}); });
 await boot(p); const ev=(f,a)=>p.evaluate(f,a), clear=()=>ev(()=>{ document.querySelector('#modalRoot').innerHTML=''; });
 const users=()=>ev(()=>window.__t.State.users.map(u=>u.name+':'+u.role));
 await ev(async()=>{ const t=window.__t; t.State.settings.accessPass='PESA1.test.pass'; const iso=new Date().toISOString(), h=t.State.users[0].passHash; for(const [n,r] of [['Hilma','hr'],['Mara','manager'],['Hans','hr'],['Tino','stockclerk']]) await t.refs.users.doc().set({name:n,role:r,passHash:h,active:true,createdAt:iso,employeeNo:'E00'+(t.State.users.length+1)}); });
 await p.waitForTimeout(500);
 const as=async n=>{ await clear(); await ev(n=>{ const t=window.__t, u=t.State.users.find(x=>n?x.name===n:x.role==='owner'); try{ localStorage.setItem(Object.keys(localStorage).find(k=>/consent/i.test(k)).replace(t.State.session.userId,u.id), localStorage.getItem(Object.keys(localStorage).find(k=>/consent/i.test(k)))); }catch(e){} t.State.session={userId:u.id,name:u.name,role:u.role}; },n); };
 const add=async(name,mail)=>{ await clear(); await ev(()=>window.__t.openStaffSheet(null)); await p.fill('#sfName',name); await p.fill('#sfTempMail',mail); await p.click('#sfSave'); await p.waitForSelector('#tlDone'); };
 await as('Hilma'); await add('Paulus Nangolo','paulus@example.com');
 ck('HR adds a cashier and the login is emailed with no setup', mails.length===1 && mails[0].to==='paulus@example.com' && mails[0].pin===true && /^\d{4}$/.test(mails[0].secret) && mails[0].pass==='PESA1.test.pass', mails);
 ck('it says sent, and does not show the PIN', !(await p.$('#tlRetry')) && !(await p.$('#tlPass')));
 answer={ status:502, body:{ error:'mail_failed' } }; await add('Selma','selma@example.com');
 ck('when it fails it says so', await p.isVisible('#tlRetry')); const m=mails[1];
 ck('and gives the login to pass on another way', (await p.textContent('#tlPass'))===m.secret && (await p.isVisible('#tlWa')) && decodeURIComponent(await p.getAttribute('#tlApp','href')).includes('Temporary PIN: '+m.secret));
 answer={ status:200, body:{ ok:true } }; await p.click('#tlRetry'); await p.waitForFunction(()=>document.querySelector('#tlDone')&&!document.querySelector('#tlRetry')); ck('trying again sends the same login', mails.length===3 && mails[2].secret===m.secret);
 const nos=await ev(()=>window.__t.State.users.map(u=>u.employeeNo).filter(Boolean)); ck('employee numbers are not repeated', new Set(nos).size===nos.length, nos);
 // delete
 const prof=async n=>{ await clear(); await ev(n=>{ const t=window.__t; t.openEmployeeProfile(t.State.users.find(u=>u.name===n).id); },n); await p.waitForSelector('#epBack'); };
 for(const n of ['Mara','Hans','Hilma']){ await prof(n); ck('HR cannot delete '+n, !(await p.$('#epDel'))); }
 await prof(await ev(()=>window.__t.State.users.find(u=>u.role==='owner').name)); ck('nobody deletes the owner', !(await p.$('#epDel')));
 await ev(()=>{ const t=window.__t, o=t.State.users.find(u=>u.role==='owner'), k=t.State.users.find(u=>u.name==='Mara'); try{ t.refs.users.doc(o.id).delete(); }catch(e){} try{ t.refs.users.doc(k.id).delete(); }catch(e){} }); await p.waitForTimeout(300);
 ck('and the data layer refuses it too', (await users()).filter(x=>/:owner|Mara/.test(x)).length===2, await users());
 const uid=await ev(()=>{ const t=window.__t, u=t.State.users.find(x=>x.name==='Paulus Nangolo'); t.refs.clockLogs.doc().set({userId:u.id,userName:u.name,inAt:new Date().toISOString(),outAt:null,createdAt:new Date().toISOString()}); t.refs.tills.doc('tl1').set({cashierId:u.id,cashierName:u.name,openedAt:new Date().toISOString(),status:'open',float:0}); return u.id; }); await p.waitForTimeout(300);
 await prof('Paulus Nangolo'); if(process.env.SHOT){ await p.waitForTimeout(3500); await p.locator('#epDel').scrollIntoViewIfNeeded(); await p.screenshot({path:process.env.SHOT}); }
 await p.click('#epDel'); await p.waitForTimeout(300); ck('an open till stops the delete', !(await p.$('#cfOk')));
 await ev(()=>window.__t.refs.tills.doc('tl1').update({status:'closed',closedAt:new Date().toISOString()})); await p.waitForTimeout(300);
 await p.click('#epDel'); await p.waitForSelector('#cfOk'); await p.click('#cfOk'); await p.waitForSelector('#apPass'); await p.fill('#apPass','wrong999'); await p.click('#apOk'); await p.waitForTimeout(500);
 ck('a wrong password deletes nobody', (await users()).some(x=>/Paulus/.test(x))); await p.fill('#apPass','aaaa1111'); await p.click('#apOk'); await p.waitForTimeout(900);
 const after=await ev(id=>{ const t=window.__t, d=(t.State.deletedRecords||[]).find(x=>x.recId===id); return { gone:!t.State.users.some(u=>u.id===id), copy:!!d&&d.data.name==='Paulus Nangolo', hash:d&&d.data.passHash, open:t.State.clockLogs.filter(l=>l.userId===id&&!l.outAt).length, logs:t.State.clockLogs.filter(l=>l.userId===id).length, till:t.State.tillSessions.some(x=>x.cashierId===id) }; },uid);
 ck('HR deletes the employee: profile and login gone', after.gone, after); ck('a copy is kept without the PIN', after.copy && !after.hash, after); ck('the open shift is ended, hours and till records stay', after.open===0 && after.logs===1 && after.till, after);
 ck('back on the employee list', !!(await p.$('#emBack')));
 await as('Mara'); await prof('Hilma'); ck('a manager cannot delete HR', !(await p.$('#epDel'))); await prof('Selma'); ck('a manager can delete a cashier', !!(await p.$('#epDel')));
 // the deleted person is signed out
 await as('Tino'); await ev(()=>{ const t=window.__t, u=t.State.users.find(x=>x.name==='Tino'); t.guardRun(()=>t.refs.users.doc(u.id).delete()); }); await p.waitForTimeout(2300);
 ck('a deleted person does not stay signed in', await ev(()=>!window.__t.State.session));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
