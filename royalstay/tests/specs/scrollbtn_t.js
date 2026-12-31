// Scroll buttons: a pair for the menu and a pair for whatever page or window is open, on every page, with a mouse, and on a phone while it moves.
const fs=require('fs');let s=fs.readFileSync(__dirname+'/blodge_t.js','utf8');s=s.slice(s.indexOf('const {chromium}'),s.indexOf('(async()=>{const x=await start()')).replace(/const (start|seed|BASE)=/g,'global.$1=').replace('const {chromium}=','global.pw=');s=s.replace('chromium.launch','pw.chromium.launch').replace('b.newContext({',"b.newContext({...(opt||{}),");eval(s);
(async()=>{const x=await start({width:1440,height:810});const {p,ev,ck,W}=x;await seed(x);await ev(()=>window.__t.render());await W(1300);
const st=()=>ev(()=>{const f=i=>{const d=document.getElementById(i),r=d.getBoundingClientRect();return {on:!d.hidden,l:r.left,r:r.right,t:r.top,b:r.bottom,free:!d.hidden&&[...d.children].every(b=>{const q=b.getBoundingClientRect();return b.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2));})};};return {pg:f('scrPage'),nav:f('scrNav'),c:document.querySelector('#content').scrollTop,s:document.querySelector('#appSidebar').scrollTop,w:innerWidth,h:innerHeight};});
const PIC=process.env.PIC;let a=await st();ck('both pairs show on the dashboard and can be clicked',a.pg.on&&a.nav.on&&a.pg.free&&a.nav.free,a);
if(PIC)await p.screenshot({path:PIC+'/sb_home.png'});
await p.click('#scrPage button:last-child');await W(900);let b=await st();ck('page down moves the page only',b.c>250&&b.s===a.s,b);
await p.click('#scrPage button:first-child');await W(900);b=await st();ck('page up brings it back',b.c===0,b);ck('at the top the up arrow is faded',await ev(()=>document.querySelector('#scrPage button').classList.contains('end')));
await p.click('#scrNav button:last-child');await W(900);b=await st();ck('menu down moves the menu only',b.s>250&&b.c===0,b);await p.click('#scrNav button:first-child');await W(900);b=await st();ck('menu up brings it back',b.s===0,b);
let bx=await p.locator('#scrNav button').last().boundingBox();await p.mouse.move(bx.x+9,bx.y+9);await p.mouse.down();await W(2600);await p.mouse.up();const h1=(await st()).s;await W(400);const h2=(await st()).s;ck('press and hold keeps moving, and stops when let go',h1>900&&h2-h1<40,[h1,h2]);
ck('the last menu rows can be brought above the buttons',await ev(()=>{const s=document.querySelector('#appSidebar');s.scrollTop=1e6;const l=[...s.children].filter(e=>e.offsetHeight).pop().getBoundingClientRect(),n=document.querySelector('#scrNav').getBoundingClientRect();return l.bottom<=n.top+4||[l.bottom,n.top];})===true);
await ev(()=>document.querySelector('#appSidebar').scrollTop=0);
// every page in the menu
const keys=await ev(()=>[...new Set([...document.querySelectorAll('#appSidebar [data-drawer-row]')].map(e=>e.dataset.drawerRow))].filter(k=>!/logout|lock|clock|print/i.test(k)));console.log('  menu entries',keys.length);
const bad=[],been=[];let n=0,win=0;await ev(()=>{window.__top=()=>{const vis=e=>e&&e.getClientRects().length;const l=[[...document.querySelectorAll('.overlay .sheet')].pop(),document.querySelector('#posRoot .pos-body'),document.querySelector('#content')];return l.find(vis);};});
for(const k of keys){await x.shut();await ev(()=>{const c=document.querySelector('#posClose,#posExit,#posBack,#posRoot [data-pos="close"]');if(c&&c.getClientRects().length)c.click();});await W(60);
 await ev(k=>{const e=document.querySelector('#appSidebar [data-drawer-row="'+k+'"]');if(e)e.click();},k);await W(480);
 const r=await ev(()=>{const t=window.__top(),d=document.querySelector('#scrPage');t.scrollTop=0;if(t.scrollHeight-t.clientHeight<24)return {can:false};const q=d.lastChild.getBoundingClientRect();return {can:true,win:t.matches('.sheet'),till:t.matches('.pos-body'),on:!d.hidden,hit:!d.hidden&&d.lastChild.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2))};});
 if(!r.can)continue;n++;been.push(k);if(r.win)win++;if(!r.on||!r.hit){bad.push(k+JSON.stringify(r));continue;}
 await p.locator('#scrPage button').last().click();await W(380);if(!await ev(()=>window.__top().scrollTop>5))bad.push(k+' did not move');if(PIC&&r.win&&win===1)await p.screenshot({path:PIC+'/sb_win.png'});}
console.log('  long ones:',been.join(' '));
ck('every long page and window scrolls with the button ('+n+' checked, '+win+' windows)',n>8&&!bad.length,bad);
await x.shut();await ev(()=>{window.__t.setLang&&0;});ck('no errors',!x.errs.length,x.errs);await x.b.close();
const y=await start({width:390,height:844},{hasTouch:true,isMobile:true});await y.W(2600);const hid=()=>y.ev(()=>document.querySelector('#scrPage').hidden);y.ck('phone: out of the way while nothing moves',await hid());
await y.ev(()=>document.querySelector('#content').scrollTop=200);await y.W(400);y.ck('phone: they show while the page moves',!await hid());if(PIC)await y.p.screenshot({path:PIC+'/sb_phone.png'});await y.W(3600);y.ck('phone: then they go away again',await hid());y.ck('phone: no errors',!y.errs.length,y.errs);await y.b.close();
console.log(x.fails+y.fails?'FAILED':'ALL OK');process.exit(x.fails+y.fails?1:0);})().catch(e=>{console.log('FAIL',e.stack);process.exit(1);});
