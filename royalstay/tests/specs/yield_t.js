// Kitchen weights and plates: ingredients by weight, preparation offcuts to wastage, yield, plate cost, serving plates.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let fail = 0; const ck = (n, c) => { console.log((c ? '  ok   ' : '  FAIL ') + n); if (!c) fail++; };
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({ viewport:{ width:390, height:900 }, serviceWorkers:'block' }); const p = await ctx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await boot(p, { name:'Oryx Lodge' });
  const T = (fn, a) => p.evaluate(fn, a);
  // the page is in the menu and the dashboard
  ck('the menu has Kitchen weights and plates', await T(() => /Kitchen weights and plates/.test(window.__t.menuRowsHtml())));
  ck('the dashboard has a Kitchen weights tile', await T(() => { window.__t.render(); return !!document.querySelector('[data-vq="kitchen"]'); }));
  // starter list
  await T(() => window.__t.openKitchenWeights('ing')); await p.click('#vkStarter'); await p.waitForTimeout(400);
  ck('starter list adds eight ingredients, none priced yet', await T(() => window.__t.State.kitIngredients.length === 8 && window.__t.State.kitIngredients.every(i => !i.costPerKg)));
  await T(() => window.__t.closeModal());
  const tom = await T(() => window.__t.State.kitIngredients.find(i => i.name === 'Tomatoes'));
  const oni = await T(() => window.__t.State.kitIngredients.find(i => i.name === 'Onions'));
  // price and opening stock of tomatoes (10 kg at N$20 a kg)
  await T(id => window.__t.openVkIngForm(window.__t.State.kitIngredients.find(i => i.id === id)), tom.id);
  await p.fill('#ifCost', '20'); await p.fill('#ifStock', '10'); await p.click('#ifSave'); await p.waitForTimeout(400);
  ck('tomatoes saved at N$20 a kg with 10 kg raw stock', await T(id => { const i = window.__t.State.kitIngredients.find(x => x.id === id); return i.costPerKg === 20 && i.stockG === 10000; }, tom.id));
  // receive 10 kg for N$300 more: average price becomes (10x20 + 300) / 20 = 25
  await T(id => window.__t.openVkReceive(window.__t.State.kitIngredients.find(x => x.id === id)), tom.id);
  await p.fill('#rcW', '10'); await p.fill('#rcPaid', '300'); await p.click('#rcSave'); await p.waitForTimeout(400);
  ck('receiving stock adds the weight and averages the price', await T(id => { const i = window.__t.State.kitIngredients.find(x => x.id === id); return i.stockG === 20000 && Math.abs(i.costPerKg - 25) < 0.01; }, tom.id));
  // set the price back to 20 for round numbers
  await T(id => window.__t.vPatch('kitIngredients', id, { costPerKg:20, stockG:10000 }), tom.id);
  // prepare 2 kg tomatoes, weigh 300 g of heads cut off
  await T(id => window.__t.openVkPrep(id), tom.id);
  await p.fill('#pvRaw', '2'); await p.selectOption('#pvOtherU', 'g'); await p.fill('#pvOther', '300'); await p.selectOption('#pvKind', 'Tops and heads');
  ck('the live result shows the offcut and usable percentages', /15%/.test(await T(() => document.querySelector('#pvLive').innerText)) && /85%/.test(await T(() => document.querySelector('#pvLive').innerText)));
  await p.click('#pvSave'); await p.waitForTimeout(500);
  const r1 = await T(id => { const t = window.__t.State, pr = t.kitPreps[0], w = t.wastage.find(x => x.source === 'kitchen'), i = t.kitIngredients.find(x => x.id === id); return { pr, w, stock:i.stockG, prep:i.prepG }; }, tom.id);
  ck('the weighing is saved: raw 2000 g, offcuts 300 g, usable 1700 g', r1.pr && r1.pr.rawG === 2000 && r1.pr.offcutG === 300 && r1.pr.usableG === 1700);
  ck('the offcuts went to wastage in grams at the ingredient cost', r1.w && r1.w.qty === 300 && r1.w.unit === 'g' && r1.w.productName === 'Tomatoes (offcuts)' && Math.abs(r1.w.unitCost - 0.02) < 1e-9);
  ck('raw stock went down and prepared stock went up', r1.stock === 8000 && r1.prep === 1700);
  // second preparation, weighing what is left: 1 kg raw, 800 g left, so 200 g of offcuts
  await T(id => window.__t.openVkPrep(id), tom.id);
  await p.fill('#pvRaw', '1'); await p.selectOption('#pvMode', 'use'); await p.selectOption('#pvOtherU', 'g'); await p.fill('#pvOther', '800'); await p.click('#pvSave'); await p.waitForTimeout(500);
  const r2 = await T(() => window.__t.State.kitPreps.map(x => x.offcutG).sort((a, b) => a - b).join(','));
  ck('weighing what is left works out the offcuts (200 g)', r2 === '200,300');
  // an impossible weight is refused
  await T(id => window.__t.openVkPrep(id), oni.id); await p.fill('#pvRaw', '1'); await p.selectOption('#pvOtherU', 'g'); await p.fill('#pvOther', '5000'); await p.click('#pvSave');
  ck('offcuts bigger than the raw weight are refused', await T(() => /cannot be more/.test(document.querySelector('#pvErr').innerText)) && await T(() => window.__t.State.kitPreps.length === 2));
  await T(() => window.__t.closeModal());
  // yield: 3000 raw, 2500 usable = 83.3 percent, so a usable kg costs 24
  const y = await T(id => { const i = window.__t.State.kitIngredients.find(x => x.id === id); return { y:window.__t.vkYield(i), c:window.__t.vkUsableKgCost(i) }; }, tom.id);
  ck('yield is 83.3 percent and a usable kg costs N$24', Math.abs(y.y - 2500 / 3000) < 1e-6 && Math.abs(y.c - 24) < 0.001);
  // a plate: 150 g of tomatoes costs 3.60
  await T(() => window.__t.openVkDish(null)); await p.fill('#dfName', 'Tomato salad'); await p.fill('#dfPrice', '40');
  await p.selectOption('[data-lsel="0"]', tom.id); await p.fill('[data-lg="0"]', '150');
  const live = await T(() => document.querySelector('#dfLive').innerText);
  ck('the plate shows its cost, food cost and profit', /3\.60/.test(live) && /9%/.test(live) && /36\.40/.test(live));
  await p.click('#dfSave'); await p.waitForTimeout(500);
  const d = await T(() => window.__t.State.kitDishes[0]);
  ck('the plate is saved with the weight of each ingredient', d && d.name === 'Tomato salad' && d.lines.length === 1 && d.lines[0].grams === 150 && d.price === 40);
  ck('plates you can make = prepared stock / plate weight (1700 + 800 = 2500 g / 150 = 16)', await T(() => window.__t.vkDishPossible(window.__t.State.kitDishes[0])) === 16);
  // serve 4 plates: 600 g off prepared stock
  await T(() => window.__t.openVkServe(window.__t.State.kitDishes[0])); await p.fill('#svN', '4'); await p.click('#svSave'); await p.waitForTimeout(500);
  ck('serving 4 plates takes 600 g off prepared stock and logs the plates', await T(id => window.__t.State.kitIngredients.find(x => x.id === id).prepG === 1900 && window.__t.State.kitPlates.length === 1 && window.__t.State.kitPlates[0].plates === 4, tom.id));
  // serving more than is prepared asks first
  await T(() => window.__t.openVkServe(window.__t.State.kitDishes[0])); await p.fill('#svN', '100'); await p.click('#svSave');
  ck('serving more than the prepared stock warns before recording', await T(() => /not enough prepared stock/.test(document.querySelector('#svErr').innerText)) && await T(() => window.__t.State.kitPlates.length === 1));
  await T(() => window.__t.closeModal());
  // the Wastage page shows the offcuts in grams and counts their cost
  await T(() => window.__t.openWastageSheet()); await p.waitForTimeout(300);
  const wt = await T(() => document.body.innerText);
  ck('Wastage lists the tomato offcuts in grams with their cost (500 g x N$20/kg = N$10)', /Tomatoes \(offcuts\)/.test(wt) && /-300 g/.test(wt) && /10\.00/.test(wt));
  await T(() => window.__t.closeModal());
  // the tabs draw without errors
  for (const tab of ['ing', 'prep', 'dish', 'sum']) { await T(t => { window.__t.closeModal(); window.__t.openKitchenWeights(t); }, tab); await p.waitForTimeout(150); }
  ck('the summary shows the offcuts and yield', /offcuts to wastage/i.test(await T(() => document.body.innerText)) && /83\.3%/.test(await T(() => document.body.innerText)));
  ck('no page errors', p.__errs.length === 0); if (p.__errs.length) console.log(p.__errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();
