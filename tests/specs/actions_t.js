// Blaze actions by talking: customers, payments, several items, checkout, price changes with undo, write offs.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const w=ms=>p.waitForTimeout(ms);
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
   const prods=S.products.filter(x=>x.sellPrice>0&&x.stockQty>3); const A=prods[0], B=prods[1];
   // customer
   const ac=P('add customer Maria Shikongo 0812345678'); o.addText=ac&&ac.text; await ac.confirm(); await z(300);
   const cust=S.customers.find(c=>c.name==='Maria Shikongo'); o.cust=cust&&cust.phone; o.dup=P('add customer Maria Shikongo').text;
   // owes then pays
   await t.refs.customers.doc(cust.id).update({balance:500}); await z(300);
   const pay=P('Maria paid 200'); o.payText=pay&&pay.text; await pay.confirm(); await z(300);
   o.bal=S.customers.find(c=>c.id===cust.id).balance; o.pay2=P('received 50 from Maria')&&true; o.payNone=P('Zed paid 20');
   // several items into the cart, then complete
   const many=P('sell 2 '+A.name.toLowerCase()+' and 1 '+B.name.toLowerCase()); o.manyText=many&&many.text; await many.confirm(); await z(200);
   o.cart=S.cart.map(i=>i.qty); const comp=P('complete the sale by card'); o.compText=comp&&comp.text; const sb=S.sales.length; await comp.confirm(); await z(900);
   o.sold=S.sales.length-sb; o.method=S.sales[S.sales.length-1]&&S.sales.find(x=>x.createdAt===S.sales.map(y=>y.createdAt).sort().pop()).paymentMethod; o.cartAfter=S.cart.length; o.emptyComp=P('complete the sale')&&P('complete the sale').text;
   // single item and charge in one go
   const one=P('sell 1 '+A.name.toLowerCase()+' and 1 '+B.name.toLowerCase()+' cash'); const sb2=S.sales.length; await one.confirm(); for(let w=0;w<80&&S.sales.length===sb2;w++) await z(100); await z(1500); o.oneSold=S.sales.length-sb2;
   // clear cart
   t.addToCart(A.id); const cl=P('clear the cart'); await cl.confirm(); o.cleared=S.cart.length;
   // price change + undo
   const before=S.products.filter(x=>x.sellPrice>0&&!x.demo).map(x=>x.sellPrice), one0=S.products.find(x=>x.sellPrice>0&&!x.demo);
   const up=P('increase all prices by 10%'); o.upText=up&&up.text; await up.confirm(); await z(400);
   o.up=S.products.find(x=>x.id===one0.id).sellPrice; o.expectUp=Math.round(one0.sellPrice*1.1*100)/100;
   const un=P('undo the price change'); await un.confirm(); await z(400); o.undone=S.products.find(x=>x.id===one0.id).sellPrice===one0.sellPrice; o.badPct=P('raise all prices by 500%').text;
   // write off
   const stock0=S.products.find(x=>x.id===A.id).stockQty; o.soldA=0; const wo=P('write off 2 '+A.name.toLowerCase()+' as expired'); o.woText=wo&&wo.text; await wo.confirm(); await z(400); o.stock=S.products.find(x=>x.id===A.id).stockQty;
   o.woBig=P('write off 99999 '+A.name.toLowerCase()).text; o.how=P('how do I add a customer');
   return Object.assign(o,{ A:A.name, stock0 }); });
 ck('add customer asks, then saves the name and phone', /^Add customer Maria Shikongo \(0812345678\)/.test(r.addText)&&r.cust==='0812345678', r);
 ck('a second add of the same name is refused', /already a customer/.test(r.dup), r.dup);
 ck('"Maria paid 200" takes 200 off what she owes', /200\.00/.test(r.payText)&&r.bal===300&&r.pay2&&r.payNone===null, r);
 ck('"sell 2 X and 1 Y" puts them in the cart', /^Put in the cart/.test(r.manyText)&&r.cart.join()==='2,1', r);
 ck('"complete the sale by card" records one card sale and empties the cart', r.sold===1&&r.cartAfter===0&&/card/.test(r.compText), r);
 ck('completing with an empty cart says so', /cart is empty/.test(r.emptyComp), r.emptyComp);
 ck('selling two items with "cash" charges it in one go', r.oneSold===1, r.oneSold);
 ck('clear the cart empties it', r.cleared===0, r.cleared);
 ck('raising all prices by 10% works and undo puts them back', /Raise the selling price of \d+ products by 10%/.test(r.upText)&&r.up===r.expectUp&&r.undone, r);
 ck('a silly percentage is refused', /between 1 and 100/.test(r.badPct), r.badPct);
 ck('a write off takes stock off, and too many is refused', /^Write off 2 x /.test(r.woText)&&/spoilage/.test(r.woText)&&r.stock===r.stock0-2&&/only have/.test(r.woBig), r);
 ck('a how question is left alone', !(r.how&&r.how.confirm), r.how);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
