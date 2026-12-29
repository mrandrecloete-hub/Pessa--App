// The same as cloud_mock.js, but every request goes to a real PostgREST with the table from docs/provisioning/01_pesa_sync_table.sql. Used when PESA_REST is set, for example PESA_REST=http://localhost:3900
module.exports = function () {
  const C = { real: true, log: [], before: null, loseAnswer: null, async handler(r) {
    const q = r.request(), u = new URL(q.url()), h = {}; ['content-type', 'prefer', 'x-pesa-code'].forEach(k => { if (q.headers()[k]) h[k] = q.headers()[k]; });
    if (C.before) await C.before(q.method(), u, q);
    const a = await fetch(process.env.PESA_REST + u.pathname.replace('/rest/v1', '') + u.search, { method: q.method(), headers: h, body: q.postData() || undefined }), t = await a.text();
    C.log.push(q.method() + ' ' + a.status); if (a.status >= 400) console.log('  cloud said', a.status, t.slice(0, 200));
    if (C.loseAnswer && C.loseAnswer(q.method(), u)) return r.abort();
    return r.fulfill({ status: a.status, contentType: 'application/json', body: t }); } };
  return C;
};
