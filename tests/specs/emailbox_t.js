// The EmailJS boxes: a wrong value is named under its box, is never saved or sent, and the message says what is missing.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d).slice(0, 400)); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let sent = 0, status = 200; await p.route('**/api.emailjs.com/**', r => { sent++; r.fulfill({ status, body: status === 200 ? 'OK' : 'The template ID not found' }); });
  await boot(p, { demo: true });
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/email/i.test(k)) console.log(k); });
  const open = async () => { await p.evaluate(() => { try { window.__t.closeModal(); } catch (e) {} window.__t.openSettingsSheet(); }); await p.waitForSelector('#eaTpl', { state: 'attached' }); await p.evaluate(() => { for (let e = document.getElementById('eaTpl'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }); await p.waitForTimeout(300); };
  const set = (id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
  const bad = id => p.evaluate(id => { const e = document.getElementById(id + 'Bad'); return e && e.style.display !== 'none' ? e.textContent : ''; }, id);
  const tap = id => p.evaluate(id => document.getElementById(id).click(), id); const txt = id => p.evaluate(id => document.getElementById(id).innerText, id);
  await open();
  await set('eaTo', 'owner@example.com'); await p.evaluate(() => document.querySelector('[data-ea="on"]').click());
  ck('no warning on an empty box', !(await bad('eaTpl')));
  await set('eaTpl', 'owner@example.com'); ck('an email address in the Template ID box is named at once', /email address.*Template ID/.test(await bad('eaTpl')), await bad('eaTpl'));
  if (process.env.PESA_OUT) { await p.evaluate(() => document.getElementById('eaTpl').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.screenshot({ path: process.env.PESA_OUT + 'emailbox.png' }); }
  await tap('eaSave'); ck('saving says so', /email address/.test(await txt('eaMsg')), await txt('eaMsg'));
  await tap('eaTest'); ck('and nothing is sent', sent === 0 && /email address/.test(await txt('eaMsg')));
  ck('the wrong value is not kept', !(await p.evaluate(() => Object.keys(localStorage).some(k => /"template":"owner@/.test(localStorage.getItem(k) || '')))));
  await set('eaTpl', 'service_ab12cd3'); ck('a Service ID there is named', /Service ID box/.test(await bad('eaTpl')));
  await set('eaTpl', 'my_alerts'); ck('an ID the owner made up is accepted', !(await bad('eaTpl')));
  await set('eaTpl', 'template_ab12cd3'); await tap('eaSave'); ck('both missing values are named, and where they go', /Service ID and the Public Key are still missing.*Password reset email/.test(await txt('eaMsg')), await txt('eaMsg'));
  await set('emSvc', 'owner@example.com'); await set('emKey', 'template_ab12cd3'); ck('the reset boxes warn as well', /Service ID/.test(await bad('emSvc')) && /Template ID box/.test(await bad('emKey')));
  await tap('emSave'); ck('and are not saved', /Not saved/.test(await txt('emMsg')), await txt('emMsg'));
  await set('emSvc', 'service_ab12cd3'); await set('emKey', ''); await tap('emSave'); await tap('eaSave'); ck('then only the Public Key is missing', /^\s*The Public Key is still missing/.test(await txt('eaMsg')), await txt('eaMsg'));
  await set('emKey', 'aB3dE_fGh-1'); await tap('emSave'); await tap('eaSave'); ck('all right: alerts are saved', /Email alerts saved/.test(await txt('eaMsg')), await txt('eaMsg'));
  await tap('eaTest'); await p.waitForTimeout(400); ck('the test alert is sent', sent === 1 && /Test alert sent/.test(await txt('eaMsg')), await txt('eaMsg'));
  status = 400; await tap('eaTest'); await p.waitForTimeout(400); ck('a refusal shows its reason', /template ID not found/.test(await txt('eaMsg')), await txt('eaMsg'));
  ck('the browser is asked not to fill them', await p.evaluate(() => ['emSvc', 'emTpl', 'emKey', 'eaTpl'].every(i => document.getElementById(i).autocomplete === 'off')));
  // a wrong value from before this version
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/"template":"template_ab12cd3"/.test(localStorage.getItem(k) || '')) localStorage.setItem(k, localStorage.getItem(k).replace('template_ab12cd3', 'owner@example.com')); });
  await open(); ck('an old wrong value is pointed out when the settings open', /email address/.test(await bad('eaTpl')), await bad('eaTpl'));
  ck('no page errors', !errs.length, errs); console.log(fail ? 'FAILED ' + fail : 'ALL PASS'); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e.message); process.exit(1); });
