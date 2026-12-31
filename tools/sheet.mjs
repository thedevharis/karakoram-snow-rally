// node tools/sheet.mjs out.jpg a.jpg b.jpg ... -> contact sheet for reviewing frames
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const [out, ...f] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome' }), n = Math.min(f.length, 5), rows = Math.ceil(f.length / n), p = await b.newPage({ viewport: { width: n * 380, height: rows * 676 } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${n},380px);background:#000">` + f.map((x) => `<img width=376 height=672 src="data:image/jpeg;base64,${fs.readFileSync(x, 'base64')}">`).join('')); await p.waitForTimeout(300);
await p.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
