// Runs only for the bare address "/" and the video folders (run_worker_first in wrangler.jsonc); every other file is served directly, free and unlimited.
// pesanamibia.com and www open the website. app.pesanamibia.com opens Pesa, where shops keep their records. Any other host opens Pesa as before.
// iPhone and Safari only play a video when the server can send it in parts (Range). The file host always sends the whole file, so the parts are cut here.
async function media(request, env) {
  const want = request.headers.get('Range'), h = new Headers(request.headers); h.delete('Range'); h.delete('If-Range');
  const r = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: h })), out = new Headers(r.headers);
  if (r.status !== 200) return r;
  out.set('Accept-Ranges', 'bytes');
  const m = /^bytes=(\d*)-(\d*)$/.exec((want || '').trim()), same = request.headers.get('If-Range');
  if (request.method !== 'GET' || !m || (!m[1] && !m[2]) || (same && same !== r.headers.get('ETag'))) return new Response(r.body, { status: 200, headers: out });
  const all = await r.arrayBuffer(), size = all.byteLength;
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  out.delete('Content-Length');
  if (from >= size || from > to) { out.set('Content-Range', 'bytes */' + size); return new Response(null, { status: 416, headers: out }); }
  out.set('Content-Range', 'bytes ' + from + '-' + to + '/' + size);
  return new Response(all.slice(from, to + 1), { status: 206, headers: out });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/^\/(mula\/)?media\//.test(url.pathname)) return media(request, env);
    if (url.pathname === '/' && /^(www\.)?pesanamibia\.com$/i.test(url.hostname)) {
      return new Response(null, { status: 302, headers: { Location: 'https://pesanamibia.com/site/' + url.search, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Strict-Transport-Security': 'max-age=31536000' } });
    }
    if (url.pathname === '/') url.pathname = '/index.html';
    return env.ASSETS.fetch(new Request(url, request));
  }
};
