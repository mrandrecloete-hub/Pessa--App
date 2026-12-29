// One confirmation for a whole group, staff text by job title, and the assistant on logging in elsewhere.
const {chromium}=require('playwright');
const BASE=process.env.PESA_BASE||'http://localhost:8933/index.html';
const start=async(vp,opt)=>{const b=await chromium.launch();const c=await b.newContext({viewport:vp||{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});const p=await c.newPage();p.setDefaultTimeout(9000);const errs=[];p.on('pageerror',e=>errs.push(e.message+' '+String(e.stack).split('\n')[1]));p.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load/.test(m.text()))errs.push('C:'+m.text().slice(0,200));});
await p.goto(BASE);await p.waitForSelector('#rcCompanyName');await p.fill('#rcCompanyName','Kudu Lantern Lodge');await p.fill('#rcOwnerPassword','aaaa1111');await p.fill('#rcOwnerPassword2','aaaa1111');await p.click('#rcSubmit');await p.waitForSelector('#cnAgree');await p.click('#cnAgree');await p.click('#cnAccept');await p.waitForSelector('.hero-card');await p.waitForTimeout(900);
const x={b,c,p,errs};x.ev=(f,a)=>p.evaluate(f,a);x.W=n=>p.waitForTimeout(n||350);x.txt=()=>p.evaluate(()=>{const s=[...document.querySelectorAll('.overlay .sheet')].pop();return (s||document.querySelector('#posRoot')&&document.querySelector('#posRoot').innerText&&document.querySelector('#posRoot')||document.querySelector('#content')).innerText;});x.shut=()=>p.evaluate(()=>{for(let i=0;i<5;i++)window.__t.closeModal();});x.page=async k=>{await x.shut();await p.evaluate(k=>window.__t.vertDrawerAction(k),k);await x.W(450);};
x.fails=0;x.ck=(n,ok,i)=>{if(!ok)x.fails++;console.log((ok?'  ok   ':'  FAIL ')+n+(ok?'':'  -> '+(typeof i==='string'?i.slice(0,500):JSON.stringify(i)||'').slice(0,600)));};return x;};

(async()=>{const x=await start();const {ev,ck,txt,W,p,shut}=x;
await ev(()=>{const t=window.__t,at=new Date().toISOString(),d=t.todayKey(),D=n=>t.vAddDays(d,n);
 const bk=(id,o)=>t.vSave('hosBookings',id,Object.assign({guestName:'Tour',phone:'0811234567',customerId:'',roomId:'r'+id,roomName:'Room '+id,checkIn:D(3),checkOut:D(5),rate:400,adults:2,status:'reserved',createdAt:at,groupId:'g1',payV:1},o||{}));
 ['1','2','3'].forEach(i=>t.vSave('hosRooms','r'+i,{name:'Room '+i,type:'Double',capacity:2,rate:400,status:'clean',active:true}));
 bk('1',{pm_1:{at,amount:500,method:'bank'}});bk('2',{rate:600,checkOut:D(4)});bk('3',{status:'cancelled'});bk('4',{hold:true,holdUntil:D(1)});
 bk('5',{groupId:'g2',status:'out',checkIn:D(-1),checkOut:d,paidTotal:400,receiptNo:'R9'});bk('6',{groupId:'g2',status:'out',checkIn:D(-1),checkOut:d,rate:600,paidTotal:600,receiptNo:'R9'});
 t.State.sales.push({id:'s9',createdAt:at,items:[],receiptNo:'R9',bookingId:'5',bookingIds:['5','6'],total:1000,paymentMethod:'credit',payments:[{method:'card',amount:700},{method:'credit',amount:300}]});
 bk('7',{groupId:'g3',status:'out',checkIn:D(-1),checkOut:d,paidTotal:400,receiptNo:'A1'});bk('8',{groupId:'g3',status:'out',checkIn:D(-1),checkOut:d,paidTotal:400,receiptNo:'A2'});});
const m=await ev(()=>{const t=window.__t,g=id=>t.lgBk(id),o={};const a=t.lgSetAuto(g('1'));o.ids=a.map(b=>b.id);o.msg=t.lgMessage(g('1'),a);const q=t.lgStayPdf(g('1'),a);o.rows=q[5].map(r=>r.join('|'));o.bold=q[6];o.h=t.lgSetAuto(g('4')).map(b=>b.id);o.out=t.lgMessage(g('5'),t.lgSetAuto(g('5')));o.sep=t.lgSetAuto(g('7')).length;o.one=t.lgMessage(g('1'));return o;});
ck('live rooms together: no cancelled and no held room',m.ids.join()==='1,2'&&m.h.join()==='4',[m.ids,m.h]);
ck('hand figures: 800 + 600 = 1400, 500 paid, 900 to pay',/Total: N\$1,400\.00/.test(m.msg)&&/Paid: N\$500\.00/.test(m.msg)&&/Balance to pay: N\$900\.00/.test(m.msg)&&/Room 1/.test(m.msg)&&/Room 2/.test(m.msg),m.msg);
ck('the PDF adds up too',m.rows.some(r=>/^Total\|\|\|N\$1,400/.test(r))&&/Balance to pay\|\|\|N\$900/.test(m.rows[m.rows.length-1])&&m.bold[m.bold.length-1]===m.rows.length-1,[m.rows,m.bold]);
ck('group checked out in one go: 700 paid, 300 on the account',/Total: N\$1,000\.00/.test(m.out)&&/Paid: N\$700\.00/.test(m.out)&&/N\$300\.00/.test(m.out),m.out);
ck('rooms that were charged apart keep their own bill',m.sep===1);ck('one room still reads as before',/Total: N\$800\.00/.test(m.one)&&!/Room 2/.test(m.one),m.one);
await ev(()=>window.__t.openStayDocs(window.__t.lgBk('1')));await W();ck('the tick is on and shows the group',await p.isChecked('#sdAll')&&/1,400\.00/.test(await txt()),await txt());
await p.click('#sdAll');await W(500);ck('without the tick: only this room',!(await p.isChecked('#sdAll'))&&/800\.00/.test(await txt())&&!/1,400/.test(await txt()),await txt());
await p.click('#sdAll');await W(500);ck('and back again',/1,400\.00/.test(await txt()));
await p.click('#sdPdf');await p.waitForSelector('#xpGo');await p.selectOption('#xpSel','pdf');const [f]=await Promise.all([p.waitForEvent('download',{timeout:9000}).catch(()=>null),p.click('#xpGo')]);
ck('the group PDF is made',!!f&&/^booking-group-/.test(f.suggestedFilename()),f&&f.suggestedFilename());if(f&&process.env.PDF_OUT)await f.saveAs(process.env.PDF_OUT);
// staff form
await shut();await ev(()=>window.__t.openStaffSheet(null));await W();const info=async(j,r)=>{if(r)await p.selectOption('#sfRole',r);await p.fill('#sfJob',j);await W(120);return p.innerText('#sfRoleInfo');};
const hk=await info('Housekeeper','cashier');ck('housekeeper: room cleaning, not bookings or a till',/Room cleaning/.test(hk)&&!/room bookings|own till/i.test(hk),hk);
const wt=await info('Kelner');ck('waiter: tables and an own till',/Tables and tabs/.test(wt)&&/own till/.test(wt)&&!/Room cleaning/.test(wt),wt);
const rc=await info('Receptionist');ck('receptionist keeps the general text',/room bookings/i.test(rc),rc);
await p.fill('#sfJob','Housekeeper');await p.check('#sfAllPages');await W(120);ck('every department ticked: the general text',/room bookings/i.test(await p.innerText('#sfRoleInfo')));
const pin=await ev(()=>{const e=document.querySelector('[data-sfmode="direct"]');e.click();return 1;});await p.fill('#sfPass','4821');await p.fill('#sfJob','Waiter');ck('typing the job keeps the PIN that was typed',await p.inputValue('#sfPass')==='4821');
// the assistant
const A=q=>ev(q=>{const r=window.__t.agentParse(q);return [r.text,r.go||'',(r.lines||[]).length];},q);
for(const q of ['how do i log in on another phone','can my staff use the app on their own phones','how do I use RoyalStay on two devices',"hoe teken ek op 'n ander foon in",'wie melde ich mich auf einem anderen Handy an'])ck('answers: '+q,/^Yes\. You can open/.test((await A(q))[0]),await A(q));
ck('a lost phone is answered honestly',/^It depends/.test((await A('i lost my phone, how do i get my lodge back'))[0]));ck('recovery key',/^The recovery key opens/.test((await A('what is the recovery key'))[0]),await A('what is the recovery key'));
for(const q of ['how much did i sell today','what is the price of a new phone','who owes me money','open stock','how many phones do i have in stock'])ck('left alone: '+q,!/recovery|another phone, tablet|It depends/.test((await A(q))[0]),await A(q));
await shut();for(const l of ['af','de']){await ev(l=>window.__t.btSave({language:l}),l);await W(900);}const un=await ev(()=>{const t=window.__t,o=[];['af','de'].forEach(l=>['how do i log in on another phone','i lost my phone, how do i open my lodge','recovery key'].forEach(q=>{const r=t.agentParse(q);[r.text].concat(r.lines).forEach(s=>{if(!t.LANGS[l].strings[s])o.push(l+': '+s);});}));return o;});ck('every line has Afrikaans and German',!un.length,un);
ck('no page errors',!x.errs.length,x.errs);await x.b.close();console.log(x.fails?x.fails+' PROBLEMS':'ALL OK');process.exit(x.fails?1:0);})().catch(e=>{console.log('CRASH',e.message.slice(0,500));process.exit(1);});
