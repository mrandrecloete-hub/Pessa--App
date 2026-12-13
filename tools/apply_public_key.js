/* Puts the licence PUBLIC key into LIC_PUBLIC_KEY in app.js and royalstay/app.js.
   Usage:  node tools/apply_public_key.js '{"kty":"EC","crv":"P-256","x":"...","y":"..."}'
   The key is the one the admin page shows and the setup email carries. It must be the PUBLIC key: this tool refuses anything with a "d" in it.
   After it runs, release both apps as usual (tools/bump.js in royalstay, the Pesa release steps in CLAUDE.md). Licensing switches on with that release. */
const fs = require('fs'), path = require('path');
let pub; try { pub = JSON.parse(process.argv[2] || ''); } catch (e) { console.error('Give the public key as JSON in quotes.'); process.exit(1); }
if (pub.d || pub.p || pub.q) { console.error('That looks like a PRIVATE key. Stop: never put it in the app. Use the public key only.'); process.exit(1); }
const b64u = /^[A-Za-z0-9_-]{43}$/;
if (pub.kty !== 'EC' || pub.crv !== 'P-256' || !b64u.test(pub.x || '') || !b64u.test(pub.y || '')) { console.error('That is not a P-256 public key with x and y.'); process.exit(1); }
const clean = JSON.stringify({ kty:pub.kty, crv:pub.crv, x:pub.x, y:pub.y });
for (const f of ['app.js', 'royalstay/app.js']) {
  const p = path.join(__dirname, '..', f); let s = fs.readFileSync(p, 'utf8');
  const re = /^var LIC_PUBLIC_KEY = [^;\n]*;/m; if (!re.test(s)) { console.error('LIC_PUBLIC_KEY not found in ' + f); process.exit(1); }
  s = s.replace(re, () => 'var LIC_PUBLIC_KEY = ' + clean + ';'); fs.writeFileSync(p, s); console.log('LIC_PUBLIC_KEY set in ' + f);
}
console.log('Next: run the tests, bump both versions, push. Licensing is ON from that release.');
