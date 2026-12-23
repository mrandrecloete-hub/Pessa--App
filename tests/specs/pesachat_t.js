// Pesa Chat: one chat for each person, the team chat and Blaze; replies, reactions, tasks, votes, live cards, smart answers, send later, search and who may write to whom.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + String(JSON.stringify(x)).slice(0, 500))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p, { demo: true }); const ev = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms), shot = n => process.env.SHOTS ? p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }) : 0;
  await ev(async () => { const T = window.__t; await T.refs.users.doc('sam').set({ name: 'Sam', role: 'cashier', passHash: 'x', active: true, jobTitle: 'Till' }); await T.refs.users.doc('ste').set({ name: 'Stella', role: 'stockclerk', passHash: 'x', active: true }); await T.refs.users.doc('man').set({ name: 'Maria', role: 'manager', passHash: 'x', active: true }); });
  await wait(300);
  await ev(() => { window.__owner = window.__t.State.session; const k = Object.keys(localStorage).find(k => /consent/i.test(k)), v = localStorage.getItem(k); ['sam', 'ste', 'man'].forEach(i => localStorage.setItem(k.replace(window.__owner.userId, i), v)); });
  const as = async (id) => { await ev(id => { const T = window.__t; T.closeModal(); const u = id ? T.State.users.find(x => x.id === id) : null; T.State.session = u ? { userId: u.id, name: u.name, role: u.role } : window.__owner; T.openInboxSheet(); }, id || ''); await wait(120); };
  const open = async id => { await p.click('[data-thread="' + id + '"]'); await p.waitForSelector('#mvComp > *'); await wait(80); };
  const say = async t => { await p.fill('#mvText', t); await wait(330); await p.click('#mvSend'); await wait(200); };
  const last = () => ev(() => { const l = window.__t.State.messages.filter(m => m.kind !== 'sig'); return l.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]; });
  // new chat with a person
  await as(); await p.click('#mvNew'); await p.waitForSelector('.mv-c-pop'); ck('the owner can pick the team and everybody', (await p.$$('.mv-c-pop [data-pi]')).length === 4);
  await p.fill('[data-pq]', 'sam'); await wait(60); await p.click('.mv-c-pop [data-pi]'); await p.waitForSelector('#mvText'); await say('Hello *Sam*, welcome <b>x</b>');
  const h1 = await p.innerHTML('#mvChat .mv-txt'); ck('bold works and typed code stays plain text', /<b>Sam<\/b>/.test(h1) && /&lt;b&gt;/.test(h1), h1);
  await say('How many brown bread left?');
  // Sam answers from real stock
  await as('sam'); ck('Sam sees one chat with 2 unread', (await p.innerText('.mv-badge')).trim() === '2'); await shot('c1_list_staff');
  const ownerId = await ev(() => window.__owner.userId); await open(ownerId);
  const bq = await ev(() => window.__t.State.products.find(x => x.name === 'Brown Bread').stockQty); const q0 = await p.getAttribute('#pcSug [data-q]', 'data-q'); ck('the first answer comes from the live stock', q0 === 'Brown Bread: ' + bq + ' left', q0); await shot('c2_smart_reply'); await p.click('#pcSug [data-q]'); await wait(200); ck('it is sent as the answer', (await last()).body === q0); await shot('dbg');
  await say('Can I leave at 16:30 tomorrow?');
  await as(); await shot('c3_list_owner'); await open('sam'); const sm = await p.innerText('.mv-c-smart'); ck('a time in a message offers a reminder', /Remind me/.test(sm), sm);
  // quote reply and reaction
  await p.click('#mvChat [data-mm] >> nth=-1'); await p.click('[data-o="re"]'); await p.waitForSelector('[data-un="re"]'); await say('Yes, that is fine'); const rp = await last(); ck('a reply keeps what it answers', rp.re && /16:30/.test(rp.re.text) && rp.to === 'sam', rp);
  await ev(() => { const T = window.__t, m = T.State.messages.find(x => /16:30/.test(x.body)); T.pcSig('react', m, '👍'); }); await wait(150); ck('a reaction shows on the message', (await p.innerText('.mv-c-re')).includes('👍')); ck('a reaction is not counted as a message', await ev(() => window.__t.State.messages.filter(m => window.__t.msgVisible(m, 'sam') && m.kind === 'sig').length) === 0);
  // task from the words
  await p.fill('#mvText', 'Please count the milk by 23:59'); await p.waitForSelector('[data-mk]'); await shot('c4_task_hint'); await p.click('[data-mk]'); await p.waitForSelector('[data-un="task"]'); await p.click('#mvSend'); await wait(250); const tk = await last(); ck('Pesa makes it a task with the time', tk.task && /T23:59$/.test(tk.task.due) && /count the milk/.test(tk.body), tk);
  await as('sam'); ck('his catch up names the task', /1 task for you/.test(await p.innerText('.mv-c-brief')), await p.innerText('#pcList')); await open(ownerId); await p.click('[data-task="done"]'); await wait(200);
  await as(); await open('sam'); ck('the owner sees it done', /Done/.test(await p.innerText('.mv-c-task.ok'))); await shot('c5_chat');
  // live product card
  await p.click('#mvClip'); await shot('c6_attach'); await p.click('[data-att="product"]'); await p.fill('[data-pq]', 'milk'); await wait(60); await p.click('.mv-c-pop [data-pi]'); await p.click('#mvSend'); await wait(250); const c1 = await p.innerText('.mv-c-card'); await ev(async () => { const T = window.__t, x = T.State.products.find(q => /Milk/.test(q.name)); await T.refs.products.doc(x.id).update({ stockQty: 3 }); }); await wait(1900); const c2 = await p.innerText('.mv-c-card'); ck('a product card follows the stock', !/\b3 left/.test(c1) && /\b3 left/.test(c2) && /21\.99/.test(c2), [c1, c2]);
  await as('sam'); await open(ownerId); await p.click('[data-cact="sell"]'); await wait(200); ck('the cashier puts it in the cart from the chat', await ev(() => window.__t.State.cart.length === 1 && /Milk/.test(window.__t.State.cart[0].name))); await ev(() => { window.__t.State.cart = []; });
  // team chat, votes, who may write
  await as(); await open('all'); await say('Stock take on Saturday'); await p.click('#mvClip'); await p.click('[data-att="poll"]'); await p.fill('[data-pq]', 'Who can work Saturday?'); const po = await p.$$('[data-po]'); await po[0].fill('I can'); await po[1].fill('Not me'); await p.click('[data-pok]'); await wait(250);
  await as('sam'); await open('all'); ck('staff cannot write in the team chat by default', !(await p.$('#mvText'))); await p.click('[data-vote="0"]'); await wait(150); await as('ste'); await open('all'); await p.click('[data-vote="0"]'); await wait(100); await p.click('[data-vote="1"]'); await wait(150); const vt = await p.innerText('.mv-c-poll'); ck('everybody has one vote and can change it', /2 votes/.test(vt) && /Sam/.test(vt) && /Stella/.test(vt), vt); await shot('c7_team');
  await p.click('#mvChat .mv-row [data-mm]'); await p.click('[data-o="re"]'); await p.waitForSelector('[data-un="re"]'); await say('I will bring the lists'); const pv = await last(); ck('staff answer a team message in private', pv.to === ownerId && pv.re && /Saturday/.test(pv.re.text), pv);
  ck('Sam cannot see what Stella wrote', await ev(id => !window.__t.msgVisible(window.__t.State.messages.find(m => m.id === id), 'sam'), pv.id));
  await as('sam'); await p.click('#mvNew'); await wait(80); const who = await p.innerText('.mv-c-pop'); ck('staff can start a chat with the bosses only', /Maria/.test(who) && !/Stella/.test(who) && !/Whole team/.test(who), who);
  await ev(() => window.__t.btSave({ teamChat: true })); await as('sam'); await open('all'); ck('with the switch on staff write in the team chat', !!(await p.$('#mvText'))); await say('Hi all');
  // who has read
  await as(); await open('all'); const inf = await ev(() => { const T = window.__t, m = T.State.messages.find(x => x.body === 'Stock take on Saturday'); return Object.keys(m.readBy).sort().join(); }); ck('it is known who has read it', inf === 'sam,ste', inf);
  // send later
  await p.click('#mvClip'); await p.click('[data-att="later"]'); await p.click('[data-ok]'); await say('Good morning team'); const lt = await last(); ck('a message can be sent later', !!lt.sendAt && new Date(lt.sendAt) > new Date(), lt);
  await as('sam'); ck('nobody sees it before the time', !/Good morning/.test(await p.innerText('#pcList'))); await ev(id => { const T = window.__t, m = T.State.messages.find(x => x.id === id); m.sendAt = m.createdAt = new Date(Date.now() - 1000).toISOString(); T.pcRepaint(); }, lt.id); ck('it arrives when the time comes', /Good morning/.test(await p.innerText('#pcList')));
  // search, draft, star, pin
  await as(); await p.fill('#pcFind', 'lists'); await wait(250); ck('search finds words inside chats', /I will bring the lists/.test(await p.innerText('#pcList'))); await p.click('[data-jump]'); await p.waitForSelector('.mv-bub.hit'); ck('and opens the chat at that message', /lists/.test(await p.innerText('.mv-bub.hit'))); await p.fill('#mvText', 'half a thought'); await wait(400); await p.click('#mvBack'); await p.fill('#pcFind', ''); await wait(250); ck('an unfinished message is kept as a draft', /half a thought/.test(await p.innerText('#pcList')));
  // Blaze in the chat
  await open('pesa-ai'); await say('How many rice left?'); ck('Blaze answers in his own chat', /Rice 2kg: \d+ left/.test(await p.innerText('#mvChat')), await p.innerText('#mvChat')); await shot('c8_blaze'); const n0 = await ev(() => window.__t.State.expenses.length); await say('add expense 150 for transport'); ck('Blaze changes nothing from the chat', (await ev(() => window.__t.State.expenses.length)) === n0);
  await p.click('#mvBack'); await open('sam'); await say('@Blaze price of rice'); ck('@Blaze answers only me', /Rice 2kg: N\$45\.00/.test(await p.innerText('.mv-c-pop'))); await p.click('[data-use]'); ck('and the answer can go in the message', /Rice/.test(await p.inputValue('#mvText')));
  // reading words
  const w = await ev(() => { const T = window.__t, n = new Date(2026, 11, 23, 10, 0), f = t => { const d = T.pcWhen(t, n.getTime()); return d ? T.pcIso(d) : ''; }; return [f('by 17:00'), f('at 5pm'), f('tomorrow at 8am'), f('before friday'), f('call 0811234567'), f('at 09:00'), f('moet môre klaar wees')]; });
  ck('times are read the way people write them', w.join() === '2026-12-23T17:00,2026-12-23T17:00,2026-12-24T08:00,2026-12-25T17:00,,2026-12-24T09:00,2026-12-24T17:00', w);
  ck('30,000 products stay quick', await ev(() => { const T = window.__t, k = T.State.products; T.State.products = Array.from({ length: 30000 }, (_, i) => ({ id: 'x' + i, name: 'Item' + (i % 900) + ' Test ' + i, sellPrice: 1, stockQty: 1 })); T.pcProducts('do we have item7 test 907'); const t0 = performance.now(); for (let i = 0; i < 50; i++) T.pcProducts('do we have item7 test 907'); const ms = performance.now() - t0; T.State.products = k; return ms < 400; }));
  // phone alerts: who is told, how often, and never the words
  await ev(() => { const T = window.__t; window.__pushForce = true; T.setShop({ api: 'http://localhost:8933/shopapi' }); T.btSave({ pesaShop: { slug: 'x-shop', token: 'k'.repeat(40), published: true } }); window.__calls = []; const f = window.fetch; window.fetch = (u, o) => /shopapi/.test(String(u)) ? (window.__calls.push([String(u).split('a=')[1], JSON.parse(o.body)]), Promise.resolve(new Response('{"ok":true}'))) : f(u, o); Object.keys(T.PC_PING).forEach(k => delete T.PC_PING[k]); T.pcSend('sam', { body: 'private words' }); T.pcSend('sam', { body: 'again' }); T.pcSend('sam', { body: 'now', urgent: true }); T.pcSend('ste', { body: 'later', sendAt: new Date(Date.now() + 3600000).toISOString() }); T.pcSend('all', { body: 'team' }); });
  await wait(200); const pc = await ev(() => window.__calls.filter(c => c[0] === 'pushchat').map(c => c[1])); ck('one alert a minute for a chat, urgent ones always, none for a message for later', pc.length === 3 && pc[0].to.join() === 'sam' && pc[1].urgent && pc[2].team && pc[2].to.includes('ste') && !pc[2].to.includes(ownerId), pc); ck('the words stay in Pesa', !/private words|again|"body"/.test(JSON.stringify(pc)), pc);
  await as('sam'); await p.click('#pcBell'); ck('staff can open their own alerts page', /somebody writes to you/.test(await p.innerText('#modalRoot'))); await as();
  // wide screen: list and chat side by side
  await p.setViewportSize({ width: 1280, height: 800 }); await as(); await open('sam'); await wait(200); ck('on a computer the list and the chat are side by side', (await p.isVisible('#pcList')) && (await p.isVisible('#mvText'))); await shot('c9_wide');
  const over = await ev(() => { const s = document.querySelector('.mv-c-sheet'); return s.scrollWidth - s.clientWidth; }); ck('the Blaze button does not cover the chat', await ev(() => [...document.querySelectorAll('.ai-dock')].every(e => getComputedStyle(e).display === 'none'))); ck('nothing sticks out', over <= 1, over);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
