// Runs only for the bare address "/" (run_worker_first in wrangler.jsonc); every other file is served directly, free and unlimited.
// pesanamibia.com and www open the website. app.pesanamibia.com opens Pesa, where shops keep their records. Any other host opens Pesa as before.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' && /^(www\.)?pesanamibia\.com$/i.test(url.hostname)) {
      return new Response(null, { status: 302, headers: { Location: 'https://pesanamibia.com/site/' + url.search, 'Cache-Control': 'no-cache' } });
    }
    if (url.pathname === '/') url.pathname = '/index.html';
    return env.ASSETS.fetch(new Request(url, request));
  }
};
