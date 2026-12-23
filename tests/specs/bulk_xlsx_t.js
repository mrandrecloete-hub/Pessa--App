// Stock import also reads an Excel (.xlsx) file: the first sheet goes through the same check and preview as a .csv.
const { chromium } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + String(JSON.stringify(x)).slice(0, 400))); if (!c) fail++; };
(async () => {
  const f = path.join(os.tmpdir(), 'pesa-stock-test.xlsx');
  execFileSync('python3', ['-I', '-c', `
import zipfile,sys
z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)
z.writestr('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')
ss=['Name','Cost price','Selling price','Stock','Barcode','Maize Meal 10kg','Rice 2kg']
z.writestr('xl/sharedStrings.xml','<sst>'+''.join('<si><t>%s</t></si>'%s for s in ss)+'</sst>')
rows=['<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row>',
'<row r="2"><c r="A2" t="s"><v>5</v></c><c r="B2"><v>68</v></c><c r="C2"><v>89.99</v></c><c r="D2"><v>40</v></c><c r="E2"><v>6001234567890</v></c></row>',
'<row r="3"><c r="A3" t="s"><v>6</v></c><c r="B3"><v>38</v></c><c r="C3"><v>49.99</v></c><c r="D3"><v>25</v></c><c r="E3"><v>6009876543210</v></c></row>']
z.writestr('xl/worksheets/sheet1.xml','<worksheet><sheetData>'+''.join(rows)+'</sheetData></worksheet>')
z.close()`, f]);
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p);
  await p.evaluate(() => window.__t.openBulkAddSheet()); await p.waitForSelector('#bulkTabs'); await p.click('[data-btab="csv"]'); await p.waitForSelector('#bulkCsvInput', { state: 'attached' });
  ck('the file box accepts Excel files', /xlsx/.test(await p.getAttribute('#bulkCsvInput', 'accept')));
  await p.setInputFiles('#bulkCsvInput', f); await p.waitForSelector('#bulkCommitBtn', { state: 'visible', timeout: 15000 });
  const rows = await p.evaluate(() => window.__t.Bulk.rows.map(r => JSON.stringify(r)));
  ck('both products were read with their numbers', rows.length === 2 && /Maize Meal 10kg/.test(rows[0]) && /89\.99/.test(rows[0]) && /Rice 2kg/.test(rows[1]), rows);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
