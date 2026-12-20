// Node test of the PDF link maker logic. Run: node tests/link_t.mjs
import { handleLink, safeName } from '../supabase/functions/_shared/linkhandler.mjs';
let fails = 0; const ok = (c, m) => { if(!c){ fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj').toString('base64');
let calls = [], failOn = null;
const fetchStub = async (u, o) => { calls.push({ u, o });
  if(failOn && u.indexOf(failOn.on) >= 0) return { ok:false, json: async () => failOn.body };
  if(u.indexOf('/object/sign/') >= 0) return { ok:true, json: async () => ({ signedURL:'/object/sign/pesa-docs/abc/x.pdf?token=TOK' }) };
  return { ok:true, json: async () => ({ Key:'pesa-docs/abc/x.pdf' }) }; };
const rnd = a => { for(let i = 0; i < a.length; i++) a[i] = i + 1; };
const deps = () => ({ key:'secret-key', url:'https://proj.supabase.co/', serviceKey:'SERVICE', fetch:fetchStub, now:() => 1000, hits:[], random:rnd });
const post = (body, key = 'secret-key', d = deps()) => handleLink({ method:'POST', headers:{ 'x-pesa-key':key }, body }, d);

ok(safeName('receipt INV-7') === 'receipt INV-7.pdf' && safeName('a/b\\c?.pdf') === 'a_b_c_.pdf' && safeName('') === 'document.pdf', 'file names are made safe');
ok((await handleLink({ method:'GET', headers:{}, body:{} }, deps())).status === 405, 'only POST');
ok((await handleLink({ method:'POST', headers:{}, body:{} }, { ...deps(), key:'' })).status === 503, 'not configured is reported');
ok((await post({ pdf:PDF }, 'wrong')).status === 401, 'wrong key refused');
ok((await post({ action:'ping' })).status === 200, 'ping with the right key');
ok((await post({ pdf:'' })).status === 400, 'no file refused');
ok((await post({ pdf:Buffer.from('not a pdf').toString('base64') })).status === 400, 'a file that is not a PDF is refused');
ok((await post({ pdf:Buffer.alloc(3100000, 1).toString('base64') })).status === 413, 'an oversize file is refused');
ok((await post({ pdf:'***' })).status === 400, 'broken base64 is refused');

calls = []; let r = await post({ pdf:PDF, filename:'Invoice INV-0001.pdf' });
ok(r.status === 200 && r.body.ok && r.body.days === 30, 'a good PDF gets a link valid for 30 days');
ok(calls.length === 2 && calls[0].u === 'https://proj.supabase.co/storage/v1/object/pesa-docs/0102030405060708090a0b0c0d0e0f10/Invoice%20INV-0001.pdf', 'the file is stored under a long random folder in the private bucket');
ok(calls[0].o.headers.Authorization === 'Bearer SERVICE' && calls[0].o.headers['Content-Type'] === 'application/pdf' && calls[0].o.headers['x-upsert'] === 'false', 'upload uses the service key, PDF type and never overwrites');
ok(JSON.parse(calls[1].o.body).expiresIn === 30 * 86400, 'the signed link expires after the chosen days');
ok(r.body.link === 'https://proj.supabase.co/storage/v1/object/sign/pesa-docs/abc/x.pdf?token=TOK', 'the returned link is a full address');
ok(!JSON.stringify(r.body).includes('SERVICE'), 'the service key is never returned');
r = await post({ pdf:PDF }, 'secret-key', { ...deps(), days:7 }); ok(r.body.days === 7, 'the number of days can be set');
r = await post({ pdf:PDF }, 'secret-key', { ...deps(), days:9999 }); ok(r.body.days === 365, 'links last at most a year');

failOn = { on:'/object/pesa-docs/', body:{ message:'Bucket not found' } }; r = await post({ pdf:PDF });
ok(r.status === 502 && r.body.error === 'bucket_missing', 'a missing bucket is explained');
failOn = { on:'/object/sign/', body:{} }; r = await post({ pdf:PDF });
ok(r.status === 502 && r.body.error === 'storage_error', 'a signing failure is reported');
failOn = null;
const d = deps(); d.hits = Array.from({ length:100 }, () => 1000);
ok((await post({ pdf:PDF }, 'secret-key', d)).status === 429, 'an hourly cap stops a leaked key');
process.exit(fails ? 1 : 0);
