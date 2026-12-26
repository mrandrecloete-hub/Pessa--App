// A pretend pesa_docs table that answers like PostgREST: one time for every row of an upload (the trigger uses now()), rows only for the
// workspace in x-pesa-code, uploads that merge or ignore duplicates, and PATCH that changes only the rows its filters match.
module.exports = function (opt) {
  opt = opt || {}; const store = opt.store || new Map(), step = opt.step || 60000; let tick = 0; const key = r => r.ws + '|' + r.coll + '|' + r.id;
  const C = { store, log: [], before: null, loseAnswer: null,
    now() { tick++; return new Date(1790000000000 + tick * step).toISOString(); },
    add(row) { store.set(key(row), Object.assign({ deleted: false }, row, { updated_at: C.now() })); },
    match(u, hdr) {
      const f = [...u.searchParams].filter(([k]) => ['ws', 'coll', 'id', 'updated_at', 'deleted'].includes(k)), ok = (x, k, v) => {
        const i = v.indexOf('.'), op = v.slice(0, i), a = v.slice(i + 1), y = x[k];
        if (op === 'eq') return String(y) === a; if (op === 'gt') return y > a; if (op === 'is') return String(!!y) === a;
        if (op === 'in') return JSON.parse('[' + a.slice(1, -1) + ']').includes(y); throw new Error('filter ' + v); };
      return [...store.values()].filter(x => x.ws === hdr && f.every(([k, v]) => ok(x, k, v))); },
    async handler(r) {
      const q = r.request(), u = new URL(q.url()), h = q.headers(), hdr = h['x-pesa-code'] || '', m = q.method(), pf = h.prefer || '', js = (s, d) => r.fulfill({ status: s, contentType: 'application/json', body: d === undefined ? '' : JSON.stringify(d) });
      C.log.push(m); if (C.before) { const x = await C.before(m, u, q); if (x === 'fail') return r.abort(); }
      const send = async (s, d) => { if (C.loseAnswer && C.loseAnswer(m, u)) return r.abort(); return js(s, d); };
      if (m === 'POST') { const rows = JSON.parse(q.postData()); if (rows.some(w => w.ws !== hdr)) return js(401, {}); const at = C.now(), out = [];
        rows.forEach(w => { if (/ignore-duplicates/.test(pf) && store.has(key(w))) return; store.set(key(w), Object.assign({}, w, { updated_at: at })); out.push({ id: w.id }); }); return send(201, /return=representation/.test(pf) ? out : undefined); }
      const hit = C.match(u, hdr);
      if (m === 'PATCH') { const at = C.now(), p = JSON.parse(q.postData()); hit.forEach(x => store.set(key(x), Object.assign({}, x, p, { updated_at: at }))); return send(200, /return=representation/.test(pf) ? hit.map(x => ({ id: x.id })) : undefined); }
      const o = (u.searchParams.get('order') || '').split(',').map(s => s.split('.')[0]).filter(Boolean), off = +u.searchParams.get('offset') || 0;
      hit.sort((a, b) => { for (const k of o) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1; return 0; });
      return js(200, hit.slice(off, off + (+u.searchParams.get('limit') || 1000)));
    } };
  return C;
};
