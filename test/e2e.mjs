// Browser test of the whole workflow. Needs Playwright: npm i -D playwright && npx playwright install chromium
// Run: node test/e2e.mjs   (CHROME_PATH and NODE_MODULES are optional overrides)
import { createRequire } from 'module'; import assert from 'assert'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire((process.env.NODE_MODULES || path.join(here, '..', 'node_modules')) + '/');
const { chromium } = require('playwright');
const out = path.join(here, 'screenshots'); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage(); const errs = [];
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|net::ERR/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
const url = pathToFileURL(path.join(here, '..', 'dist', 'index.html')).href;
await page.goto(url); await page.waitForSelector('h1');
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
let n = 0; const ok = (c, msg) => { assert.ok(c, msg); n++; };
// 1. headline numbers
let t = await body(); ok(t.includes('₹19L') && t.includes('of 28 goal') && t.includes('of 55 goal') && t.includes('24/25'), 'measure tiles');
// 2. copilot: insight -> action -> task on board
await page.getByRole('button', { name: 'What should we do about our lagging revenue?' }).click();
await page.waitForSelector('text=In priority order');
await page.getByRole('button', { name: /Add task: Fast-track follow-up with 8 negotiating sponsors/ }).click();
await page.screenshot({ path: `${out}/chat-confirm.png` });
await page.getByRole('button', { name: /Confirm and add to board/ }).click();
await page.waitForSelector('text=Added to Execute as T-006');
await page.click('a[href="#execute"]'); t = await body();
ok(t.includes('Fast-track follow-up with 8 negotiating sponsors') && t.includes('8 linked deals: 8 still open') && t.includes('Copilot'), 'task landed on board with live links');
ok(/AT-RISK VALUE WITH A LIVE TASK ₹7\.2L/i.test(t), 'covered at-risk value updates: ' + t.slice(0, 200));
await page.screenshot({ path: `${out}/execute-after.png` });
// 3. guardrail
await page.getByRole('button', { name: /What is our attendee ticket price/ }).click();
await page.waitForSelector('text=I do not have access to attendee ticketing or event programming data');
// 4. changed data through the chat: confirm a deal, everything recalculates
await page.fill('#copilot-input', 'Mark Cedar Pantry as confirmed'); await page.keyboard.press('Enter');
await page.getByRole('button', { name: /Apply: Cedar Pantry stage Negotiating → Confirmed/ }).click();
await page.getByRole('button', { name: 'Apply', exact: true }).click();
await page.waitForSelector('text=Change applied');
await page.fill('#copilot-input', 'How many deals are in negotiating?'); await page.keyboard.press('Enter');
await page.waitForSelector('text=7 opportunities');
await page.fill('#copilot-input', 'and for Riya?'); await page.keyboard.press('Enter');
await page.waitForSelector('text=3 opportunities');
t = await body(); ok(t.includes('8 linked deals: 7 still open, 1 confirmed'), 'task card reflects data change');
await page.click('a[href="#measure"]'); t = await body(); ok(t.includes('₹20.05L') && t.includes('25 of 28 goal'.replace('25 ', '')) && /CONFIRMED PARTNERS 25/i.test(t), 'tiles recalculated: ' + t.slice(0, 400));
await page.screenshot({ path: `${out}/chat.png` });
// 5. edit a deal in the table
await page.click('a[href="#diagnose"]'); await page.getByText('Evergreen Living', { exact: true }).first().click();
await page.selectOption('#deal-stage', 'lost'); await page.getByRole('button', { name: 'Save change' }).click();
t = await body(); ok(t.includes('6 deals stuck in negotiating'), 'alert recalculated after edit');
// 6. open the 12 warm opportunities -> leak alert disappears, funnel grows
await page.getByRole('button', { name: 'Open 12 opportunities now' }).click(); await page.getByRole('button', { name: 'Confirm', exact: true }).click();
t = (await page.locator('main').innerText()).replace(/\s+/g, ' '); ok(!t.includes('qualified warm brands have no opportunity'), 'leak closed');
await page.click('a[href="#measure"]'); t = await body(); ok(/Opportunity opened 70/.test(t), 'funnel shows 70 opportunities: ' + (t.match(/Opportunity opened \d+/) || []));
// 7. persistence across reload
await page.reload(); await page.waitForSelector('h1'); t = await body(); ok(/CONFIRMED PARTNERS 25/i.test(t) && /Opportunity opened 70/.test(t), 'state persisted after reload');
await page.click('a[href="#data"]'); t = await body(); ok(t.includes('Cedar Pantry (O028): stage Negotiating → Confirmed') && t.includes('Opened opportunity N012'), 'change log');
await page.screenshot({ path: `${out}/data.png` });
// 8. constraints: change collection rate and negotiating limit
await page.fill('#pl-coll', '80'); await page.click('a[href="#measure"]'); t = await body(); ok(t.includes('₹16.88L'), 'collection rate constraint flows: ' + (t.match(/₹[\d.]+L modelled/) || []));
// 9. time travel
await page.getByRole('button', { name: /Goal revised/ }).click(); t = await body(); ok(/CONFIRMED PARTNERS 17/i.test(t) && t.includes('Showing the pipeline as it stood at the end of 15 Mar 2025'), 'time travel to 15 Mar');
await page.screenshot({ path: `${out}/timetravel.png` });
// 10. restore
await page.click('a[href="#data"]'); await page.getByRole('button', { name: /Restore original dataset/ }).click(); await page.getByRole('button', { name: 'Yes, restore' }).click();
await page.click('a[href="#measure"]'); t = await body(); ok(/CONFIRMED PARTNERS 24/i.test(t) && t.includes('₹19L'), 'restored');
// 11. add task manually + filter + status change
await page.click('a[href="#execute"]'); await page.getByRole('button', { name: 'Add task' }).click(); await page.fill('#task-title', 'Call alumni cell for BKC intros'); await page.selectOption('#task-owner', 'T03'); await page.selectOption('#task-priority', 'High'); await page.getByRole('button', { name: 'Save task' }).click();
t = await body(); ok(t.includes('Call alumni cell for BKC intros') && /OPEN TASKS 5/i.test(t), 'manual task');
await page.selectOption('#task-status-T-006', 'Done'); t = await body(); ok(/OPEN TASKS 4/i.test(t), 'status change updates health');
await page.selectOption('#task-f-owner', 'T03'); t = await body(); ok(t.includes('Call alumni cell') && !t.includes('Draft alumni intro request list'), 'owner filter');
await page.selectOption('#camp-status-SC01', 'Paused'); await page.click('a[href="#decide"]'); t = await body(); ok(t.includes('Marked paused by the team') && t.includes('Resume'), 'campaign status flows to Decide');
await page.getByRole('button', { name: 'Stretch plan' }).click(); t = await body(); ok(t.includes('₹34.91L') && t.includes('42.2'), 'stretch preset');
await page.screenshot({ path: `${out}/decide2.png`, fullPage: false });
console.log('e2e checks passed:', n, '| console errors:', errs);
// dark + mobile renders
const d = await browser.newPage({ viewport: { width: 1500, height: 950 }, colorScheme: 'dark' }); await d.goto(url); await d.waitForSelector('h1'); await d.screenshot({ path: `${out}/dark.png` });
const mob = await browser.newPage({ viewport: { width: 400, height: 800 } }); await mob.goto(url); await mob.waitForSelector('h1'); await mob.screenshot({ path: `${out}/mobile.png` });
const sw = await mob.evaluate(() => document.documentElement.scrollWidth); console.log('mobile scrollWidth', sw);
await browser.close();
