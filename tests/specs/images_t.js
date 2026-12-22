// Every picture built into app.js and index.html must still open and be complete. A text change across the whole file once damaged them (2026.10.527).
// PNG chunk checksums are checked, because a browser can still show a damaged PNG in part.
const fs = require('fs'), path = require('path'), zlib = require('zlib'); let fail = 0, n = 0;
const T = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const png = b => { let p = 8, idat = [], end = false; while (p + 12 <= b.length) { const len = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8); if (p + 12 + len > b.length) return 'cut off'; if (crc(b.subarray(p + 4, p + 8 + len)) !== b.readUInt32BE(p + 8 + len)) return 'bad checksum in ' + t; if (t === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + len)); if (t === 'IEND') end = true; p += 12 + len; } if (!end) return 'no end'; try { zlib.inflateSync(Buffer.concat(idat)); } catch (e) { return e.message; } return ''; };
for (const f of ['app.js', 'index.html']) { const s = fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
  for (const m of s.matchAll(/data:image\/(png|jpe?g|webp);base64,([^"'`)\\\s<]{40,})/g)) { n++; const line = s.slice(0, m.index).split('\n').length; let bad = /^[A-Za-z0-9+/]+=*$/.test(m[2]) ? '' : 'text inside the picture data'; const b = Buffer.from(m[2], 'base64');
    if (!bad) bad = m[1] === 'png' ? png(b) : m[1] === 'webp' ? (b.toString('latin1', 0, 4) === 'RIFF' && b.readUInt32LE(4) + 8 <= b.length + 1 ? '' : 'damaged') : (b[0] === 0xFF && b[1] === 0xD8 && b[b.length - 2] === 0xFF && b[b.length - 1] === 0xD9 ? '' : 'damaged');
    if (bad) { fail++; console.log('FAIL ' + f + ':' + line + ' ' + m[1] + ' ' + bad); } } }
console.log((n > 5 ? 'ok   ' : 'FAIL ') + n + ' built in pictures checked'); if (n <= 5) fail++; console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
