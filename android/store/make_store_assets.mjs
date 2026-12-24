#!/usr/bin/env node
// Google Play assets for Eudora Exam Prep: 512 px icon, 1024x500 feature graphic and phone screenshots (1080x1920)
// from the LOCAL dev server (wrangler dev on 127.0.0.1:8799) with a throwaway "Demo" account, never real users.
//   cd exams && wrangler dev --port 8799   (then)   node exams/android/store/make_store_assets.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..');
const pw = ['eudora-pro', 'zinaricollections', 'eudoralk/tools'].map((p) => join(REPO, p, 'node_modules', 'playwright-core')).find((p) => existsSync(p));
const { chromium } = createRequire(import.meta.url)(pw);
const BASE = process.env.EP_BASE ?? 'http://127.0.0.1:8799';
mkdirSync(join(HERE, 'play'), { recursive: true });

const CHECK = '<path d="M37,56L48,67L71,42" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
const GRAD = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#ea580c"/></linearGradient></defs>';
const ICON = `<html><body style="margin:0"><svg width="512" height="512" viewBox="0 0 108 108">${GRAD}<rect width="108" height="108" fill="url(#g)"/><g transform="translate(-10.8 -10.8) scale(1.2)">${CHECK}</g></svg></body></html>`;
const FEATURE = `<html><head><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;800&display=swap" rel="stylesheet"></head>
<body style="margin:0;width:1024px;height:500px;background:radial-gradient(120% 140% at 100% 0%,rgba(234,88,12,.55),transparent 55%),linear-gradient(135deg,#4f46e5,#312e81);font-family:'Plus Jakarta Sans',sans-serif;color:#fff;display:flex;align-items:center;gap:48px;padding:0 72px;box-sizing:border-box">
<svg width="200" height="200" viewBox="0 0 108 108" style="flex:none">${GRAD}<rect width="108" height="108" rx="24" fill="url(#g)"/>${CHECK}</svg>
<div><div style="font-size:66px;font-weight:800;letter-spacing:-1.5px">Exam Prep</div>
<div style="font-size:28px;font-weight:500;opacity:.92;margin-top:12px;line-height:1.35">Theory, practice exams and flashcards<br>for Huawei Cloud, AWS, Azure and Kubernetes.</div></div></body></html>`;

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
const profile = mkdtempSync(join(tmpdir(), 'ep-store-'));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
let port = null;
for (let i = 0; i < 300 && !port; i++) {
  await new Promise((r) => setTimeout(r, 100));
  try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* not yet */ }
}
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
try {
  const ctx = browser.contexts()[0];
  const shot = async (html, w, h, file) => {
    const p = await ctx.newPage();
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(html, { waitUntil: 'networkidle' });
    await p.screenshot({ path: join(HERE, file) });
    await p.close();
    console.log('wrote', file);
  };
  await shot(ICON, 512, 512, 'icon-512.png');
  await shot(FEATURE, 1024, 500, 'feature-graphic-1024x500.png');

  // Phone: 405x720 CSS px at 2.667x = 1080x1920.
  const phone = await browser.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 2.6667, isMobile: true, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce' });
  const p = await phone.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const pin = 'demo-' + Math.random().toString(36).slice(2, 10);
  await p.evaluate(async (pin) => {
    const body = (create) => JSON.stringify({ name: 'Demo', pin, create });
    let r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body(true) });
    if (r.status === 409) throw new Error('A local "Demo" account already exists; reset the local D1 (.wrangler) first.');
  }, pin);
  const go = async (hash, file, prep) => {
    await p.goto(`${BASE}/${hash}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    if (prep) await prep();
    await p.screenshot({ path: join(HERE, 'play', file) });
    console.log('wrote play/' + file);
  };
  await go('#/', '1-home.png');
  await go('#/exam/hccda-cloud-native', '2-exam.png');
  // A practice round: answer the first question so the selection shows.
  await p.goto(`${BASE}/#/exam/hccda-cloud-native`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.getByText('New round').click();
  await p.waitForURL(/#\/round\//);
  await p.waitForTimeout(1200);
  await p.locator('.opt').nth(2).click();
  await p.waitForTimeout(300);
  await p.locator('.quiz-nav .btn').first().click(); // back to question 1 to show the selected answer
  await p.waitForTimeout(800);
  await p.screenshot({ path: join(HERE, 'play', '3-question.png') });
  console.log('wrote play/3-question.png');
  await go('#/theory/az-104/d2', '4-theory.png', async () => {
    await p.waitForSelector('figure.diagram svg', { timeout: 15000 }).catch(() => {});
    await p.evaluate(() => { const f = document.querySelector('figure.diagram'); if (f) window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 140); });
    await p.waitForTimeout(500);
  });
  await go('#/cards/hccda-cloud-native', '5-flashcards.png', async () => { await p.locator('.flip').click(); await p.waitForTimeout(900); });
  await go('#/settings', '6-themes.png');
  await phone.close();
} finally {
  await browser.close().catch(() => undefined);
  edge.kill();
  for (let i = 0; i < 10; i++) {
    try { rmSync(profile, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 300)); }
  }
}
