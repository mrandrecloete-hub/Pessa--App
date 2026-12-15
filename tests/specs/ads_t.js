// Blaze makes adverts, posters and social posts for the Pesa app from the website slides.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
   const a=P('make an advert for Pesa'), b=P('create a story ad about the Pesa stock screen'), c=P('design a poster for the Pesa app'), d=P('make a Facebook banner for Pesa'), e=P('marketing post for the pesa app about credit');
   o.a=a&&a.run&&a.text; o.b=b&&b.text; o.c=c&&c.text; o.d=d&&d.text; o.e=e&&e.text;
   o.price=P('make a poster for bread'); o.how=P('how do I make an advert for Pesa');
   a.run(); await z(900);
   o.sheet=!!document.querySelector('#adCv'); o.cap=(document.querySelector('#adCap')||{}).value; o.w=(document.querySelector('#adCv')||{}).width;
   document.querySelector('#adFmt').value='story'; document.querySelector('#adFmt').dispatchEvent(new Event('change')); await z(600); o.story=[document.querySelector('#adCv').width,document.querySelector('#adCv').height];
   document.querySelector('#adNext').click(); await z(600); o.head=document.querySelector('#adHead').value;
   o.dash=/[–—]|\s-\s/.test(o.cap+o.head);
   return o; });
 ck('advert, story, poster, banner and caption requests are understood', /Square post/.test(r.a)&&/Story/.test(r.b)&&/stock screen/.test(r.b)&&/A4 poster$|A4 poster\. /.test(r.c)&&!/selling/.test(r.c)&&/Facebook banner/.test(r.d)&&/credit screen/.test(r.e), r);
 ck('a price poster for a shop product is left to the studio and a how question is not an action', !(r.price&&/Ad Maker/.test(r.price.text))&&!(r.how&&/Ad Maker/.test(r.how.text||'')), r);
 ck('the sheet draws a picture and a ready caption', r.sheet&&r.w===1080&&/#Pesa/.test(r.cap)&&/your mula/i.test(r.cap), r);
 ck('story size is 1080 by 1920 and Next screen changes the headline', r.story.join()==='1080,1920'&&r.head&&r.head!=='Know what your shop earned today.', r);
 ck('no dashes in the wording', !r.dash, r.cap);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
