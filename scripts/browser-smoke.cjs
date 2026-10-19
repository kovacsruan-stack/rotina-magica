const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

function findChromium() {
  const expected = chromium.executablePath();
  if (fs.existsSync(expected)) return expected;
  const root = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (!fs.existsSync(root)) return undefined;
  const candidates = fs.readdirSync(root)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))
    .map((name) => path.join(root, name, 'chrome-win64', 'chrome.exe'));
  return candidates.find((candidate) => fs.existsSync(candidate));
}

async function main() {
  const executablePath = findChromium();
  if (!executablePath) {
    throw new Error('Chromium não encontrado. Execute npx playwright install chromium antes do smoke test.');
  }
  const browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox'] });
  const results = [];
  try {
    for (const viewport of [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'mobile', width: 390, height: 844 }
    ]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      const response = await page.goto(process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3001/', {
        waitUntil: 'networkidle', timeout: 20000
      });
      if (!response || response.status() >= 400) {
        throw new Error(viewport.name + ': a página inicial não respondeu com sucesso.');
      }
      const info = await page.evaluate(() => ({
        title: document.title,
        h1: [...document.querySelectorAll('h1')].map((element) => element.innerText.trim()).filter(Boolean),
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth
      }));
      if (!info.title || info.h1.length === 0) throw new Error(viewport.name + ': título ou H1 principal ausente.');
      if (info.horizontalOverflow) {
        throw new Error(viewport.name + ': overflow horizontal (' + info.documentWidth + 'px > ' + info.viewportWidth + 'px).');
      }
      results.push({ viewport: viewport.name, status: response.status(), ...info, browserErrors: errors });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify({ ok: results.every((item) => item.browserErrors.length === 0), results }, null, 2));
  if (results.some((item) => item.browserErrors.length > 0)) process.exitCode = 1;
}
main().catch((error) => {
  console.error('[browser-smoke] ' + error.message);
  process.exitCode = 1;
});
