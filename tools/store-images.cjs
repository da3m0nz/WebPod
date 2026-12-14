// Store images for the Chrome Web Store, Firefox Add-ons and Edge Add-ons:
// five 1280 × 800 screenshots, the 440 × 280 small promo tile and the
// 1400 × 560 marquee, written to docs/store/images/.
//
// It loads the built extension (npm run build first) in Chromium with
// Playwright, opens made-up demo pages, captures the real interface, then
// sets each capture beside a Persian caption. The AI answers come from a
// small local stand-in, so no key is needed.
//
// Usage: npm run build && node tools/store-images.cjs
// Needs Playwright with Chromium (npx playwright install chromium).
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'docs/store/images');
const VAZIR = path.join(root, 'public/fonts/vazir/variable/Vazirmatn[wght].woff2');
const ICON = path.join(root, 'public/icons/128.png');
const DEMO = 'https://demo.example.org';

// ── demo pages (made up for the images) ─────────────────────────────────────
const shell = (body, extra = '', title = 'نمونه') => `<!doctype html><html lang="fa"><meta charset="utf-8"><title>${title}</title>
<style>@font-face{font-family:V;src:url(data:font/woff2;base64,${fs.readFileSync(VAZIR).toString('base64')})}
body{margin:0;font:16px/1.8 V,system-ui;background:#f7f8fb;color:#1f2937}${extra}</style><body>${body}</body></html>`;

const PAGES = {
  '/chat': shell(`<div style="max-width:760px;margin:0 auto;padding:28px 24px">
    <div class="m u"><p>Can you explain the difference between let and const in JavaScript? لطفاً فارسی توضیح بده.</p></div>
    <div class="m a"><p>حتماً. در JavaScript هر دو برای تعریف متغیر به کار می‌روند، ولی یک فرق مهم دارند:</p>
    <ul><li>متغیری که با <code>let</code> تعریف شود، بعداً می‌تواند مقدار تازه بگیرد.</li><li>متغیر <code>const</code> فقط یک بار مقدار می‌گیرد و دوباره مقداردهی نمی‌شود.</li><li>هر دو فقط داخل همان بلوک <code>{ }</code> در دسترس‌اند.</li></ul>
    <pre>const name = "WebPod";\nlet count = 0;\ncount = count + 1;</pre>
    <p>به‌طور کلی بهتر است پیش‌فرض را const بگذارید و فقط وقتی لازم شد سراغ let بروید.</p></div></div>`,
    `.m{margin:0 0 18px;padding:14px 18px;border-radius:16px}.u{background:#e8eefc;margin-inline-start:120px}.a{background:#fff;border:1px solid #e5e7eb}
     code{font-family:ui-monospace,monospace;background:#f1f3f7;padding:1px 6px;border-radius:6px}pre{background:#0f172a;color:#e2e8f0;padding:14px;border-radius:12px;font-family:ui-monospace,monospace;font-size:14px}`),
  '/news': shell(`<header style="background:#fff;border-bottom:1px solid #e5e7eb;padding:14px 32px;font-weight:600">خبرنامه‌ی شهر · خانه · فرهنگ · اقتصاد</header>
    <article style="max-width:720px;margin:28px auto;padding:0 24px"><h1 style="font-size:28px;line-height:1.5">ساعت کار تازه‌ی کتابخانه‌ی مرکزی در فصل امتحان</h1>
    ${['کتابخانه‌ی مرکزی شهر اعلام کرد که از شنبه‌ی آینده سالن‌های مطالعه تا ساعت ۲۲ باز می‌مانند تا دانشجویان در فصل امتحان جای بیشتری برای درس خواندن داشته باشند.',
      'به گفته‌ی مدیر کتابخانه، سالن تازه‌ای با ۱۲۰ صندلی هم آماده شده و رزرو صندلی از سامانه‌ی کتابخانه انجام می‌شود. این برنامه تا پایان خرداد ادامه دارد.',
      'هزینه‌ی عضویت سالانه ۲۵۰ هزار تومان تعیین شده و دانشجویان با کارت دانشجویی ۳۰ درصد تخفیف می‌گیرند. اعضای فعلی می‌توانند عضویت خود را در همان سامانه تمدید کنند.',
      'کتابخانه همچنین در روزهای جمعه از ساعت ۹ تا ۱۴ برای امانت و بازگرداندن کتاب باز است.'].map((p) => `<p>${p}</p>`).join('')}</article>`, '', 'ساعت کار تازه‌ی کتابخانه‌ی مرکزی'),
  '/shop': shell(`<div style="max-width:880px;margin:24px auto;padding:0 24px"><h2 style="margin:0 0 16px">گوشی‌های پرفروش</h2>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${[
      ['گوشی مدل آلفا ۱۲۸ گیگ', '۱۸۵,۰۰۰,۰۰۰ ریال', 'Dec 10, 2026'],
      ['گوشی مدل بتا ۲۵۶ گیگ', '۲۴۹,۹۰۰,۰۰۰ ریال', 'Dec 12, 2026'],
      ['گوشی مدل گاما ۶۴ گیگ', '۹۷,۵۰۰,۰۰۰ ریال', 'Nov 28, 2026'],
    ].map(([n, p, d]) => `<div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:16px"><div style="height:120px;border-radius:12px;background:linear-gradient(135deg,#dbe7ff,#f3e8ff)"></div>
      <p style="margin:12px 0 4px;font-weight:600">${n}</p><p style="margin:0" class="price">${p}</p><p style="margin:4px 0 0;color:#6b7280;font-size:14px">Updated ${d}</p></div>`).join('')}</div></div>`),
};

const SUMMARY = 'کتابخانه‌ی مرکزی در فصل امتحان تا ساعت ۲۲ باز می‌ماند و یک سالن تازه هم آماده کرده است.\n\n- سالن‌های مطالعه از شنبه تا ساعت ۲۲ باز هستند.\n- سالن تازه‌ای با ۱۲۰ صندلی آماده شده است.\n- رزرو صندلی از سامانه‌ی کتابخانه است.\n- عضویت سالانه ۲۵۰ هزار تومان است و دانشجویان ۳۰ درصد تخفیف دارند.\n- جمعه‌ها از ۹ تا ۱۴ برای امانت کتاب باز است.';
const ANSWER = 'طبق صفحه، عضویت سالانه ۲۵۰ هزار تومان است.\n- دانشجویان با کارت دانشجویی ۳۰ درصد تخفیف می‌گیرند، یعنی ۱۷۵ هزار تومان.';

// ── captions ────────────────────────────────────────────────────────────────
const SHOTS = [
  { file: '1-rtl.png', title: 'فارسی، درست و راست‌چین', text: 'پاسخ‌های ChatGPT، Claude، Gemini و ده‌ها سایت دیگر راست‌چین و با قلم فارسی؛ کد و انگلیسی چپ‌چین می‌مانند.' },
  { file: '2-assist.png', title: 'خلاصه و پرسش از هر صفحه', text: 'خلاصه‌ی صفحه را بگیرید و درباره‌اش سؤال بپرسید؛ با کلید هوش مصنوعی خودتان.' },
  { file: '3-find.png', title: 'جست‌وجوی فارسی که پیدا می‌کند', text: '«ي» و «ی»، نیم‌فاصله و رقم فارسی و انگلیسی یکی حساب می‌شوند.' },
  { file: '4-money.png', title: 'ریال به تومان، میلادی به شمسی', text: 'قیمت ریالی با نگه داشتن موس به تومان، و تاریخ‌ها به شمسی نشان داده می‌شوند.' },
  { file: '5-settings.png', title: 'قلم فارسی دلخواه', text: 'بیش از بیست قلم فارسی، یا قلم خودتان؛ ترجمه، اسکرین‌شات و ابزار فارسی‌نویسی هم هست.' },
];

const frame = (w, h, inner) => `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>
@font-face{font-family:V;src:url(file://${VAZIR})}
*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
body{font-family:V,sans-serif;color:#1F1E1C;background:#F3F5FA;position:relative}
body::before,body::after{content:'';position:absolute;border-radius:50%;filter:blur(90px);opacity:.45}
body::before{width:620px;height:620px;background:#70ACFF;top:-260px;left:-160px}
body::after{width:520px;height:520px;background:#B7A6FF;bottom:-280px;right:-140px;opacity:.3}
.wrap{position:relative;z-index:1;display:flex;align-items:center;gap:48px;height:100%;padding:0 64px}
.copy{flex:0 0 360px}.brand{display:flex;align-items:center;gap:12px;font-size:22px;font-weight:600;margin-bottom:28px}
.brand img{width:40px;height:40px;border-radius:10px}h1{margin:0 0 16px;font-size:40px;line-height:1.4;font-weight:700}
p{margin:0;font-size:20px;line-height:1.8;color:#4B4A45}.art{flex:1;display:flex;justify-content:center;align-items:center;gap:20px;height:100%}
.art img{display:block;border-radius:16px;box-shadow:0 24px 60px rgba(20,30,60,.18),0 2px 8px rgba(20,30,60,.08);border:1px solid rgba(15,23,42,.08)}
</style><body>${inner}</body></html>`;

function shotHtml(s, images) {
  const imgs = images.map((im) => `<img src="file://${im.path}" style="width:${im.w}px">`).join('');
  return frame(1280, 800, `<div class="wrap"><div class="copy"><div class="brand"><img src="file://${ICON}">وب‌پاد</div><h1>${s.title}</h1><p>${s.text}</p></div><div class="art">${imgs}</div></div>`);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'webpod-store-'));
  const ext = path.join(tmp, 'ext');
  fs.cpSync(path.join(root, 'dist'), ext, { recursive: true });
  const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
  mf.host_permissions = ['<all_urls>'];
  fs.writeFileSync(path.join(ext, 'manifest.json'), JSON.stringify(mf));

  const ai = http.createServer((req, res) => {
    let b = '';
    req.on('data', (d) => (b += d));
    req.on('end', () => {
      const last = JSON.parse(b).messages.at(-1).content;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: /Summarise this page/.test(last) ? SUMMARY : ANSWER } }] }));
    });
  });
  await new Promise((r) => ai.listen(8799, '127.0.0.1', r));

  const ctx = await chromium.launchPersistentContext(path.join(tmp, 'profile'), {
    headless: true,
    channel: 'chromium',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    viewport: { width: 900, height: 640 },
    deviceScaleFactor: 2,
  });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  await ctx.route(`${DEMO}/**`, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGES[new URL(r.request().url()).pathname] ?? '' }));
  await sw.evaluate(async (demo) => {
    const rtl = (await chrome.storage.local.get('rtl')).rtl ?? {};
    await chrome.storage.local.set({
      rtl: { ...rtl, enabled: true, customSites: [`${demo}/*`] },
      translate: { openaiKey: 'demo', openaiUrl: 'http://127.0.0.1:8799/v1', openaiModel: 'demo', provider: 'google' },
      assist: { provider: 'openai', length: 'medium' },
      ui: { theme: 'light', accent: 'blue', checkUpdates: false },
    });
  }, DEMO);
  await new Promise((r) => setTimeout(r, 1500));
  const cap = (name) => path.join(tmp, `${name}.png`);
  const tabOf = (url) => sw.evaluate(async (u) => {
    const [t] = await chrome.tabs.query({ url: u });
    return { id: t.id, url: t.url, title: t.title, windowId: t.windowId };
  }, url);

  // 1. RTL on an AI chat, with the popup.
  const chat = await ctx.newPage();
  await chat.setViewportSize({ width: 760, height: 560 });
  await chat.goto(`${DEMO}/chat`);
  await chat.waitForTimeout(1200);
  await chat.screenshot({ path: cap('chat') });
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 400, height: 600 });
  const chatTab = await tabOf(`${DEMO}/chat`);
  await pop.addInitScript((t) => {
    chrome.tabs.query = async () => [t];
    window.close = () => {};
  }, chatTab);
  await pop.goto(`chrome-extension://${id}/ui/popup/index.html`);
  await pop.waitForTimeout(900);
  await pop.screenshot({ path: cap('popup') });
  await pop.close();

  // 2. Page assistant beside a news page.
  const news = await ctx.newPage();
  await news.setViewportSize({ width: 760, height: 640 });
  await news.goto(`${DEMO}/news`);
  await news.waitForTimeout(500);
  await news.screenshot({ path: cap('news') });
  const newsTab = await tabOf(`${DEMO}/news`);
  const side = await ctx.newPage();
  await side.setViewportSize({ width: 380, height: 860 });
  await side.addInitScript((t) => {
    const q = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = async (o) => (o && o.active ? [{ ...t, favIconUrl: '' }] : q(o));
    localStorage.setItem('wp-side-view', 'assist');
  }, newsTab);
  await side.goto(`chrome-extension://${id}/ui/sidepanel/index.html`);
  await side.waitForTimeout(500);
  await side.click('text=خلاصه کن');
  await side.waitForSelector('.result .blocks');
  await side.fill('.ask textarea', 'هزینه‌ی عضویت چقدر است؟');
  await side.press('.ask textarea', 'Enter');
  await side.waitForFunction(() => document.querySelectorAll('.msg.model .blocks').length === 1);
  await side.waitForTimeout(400);
  await side.screenshot({ path: cap('side') });

  // 3. Persian find.
  await news.bringToFront();
  await sw.evaluate((tid) => chrome.scripting.executeScript({ target: { tabId: tid }, files: ['content/find.js'] }), newsTab.id);
  await news.waitForTimeout(300);
  await news.keyboard.type('کتابخانه ی مرکزي', { delay: 20 });
  await news.waitForTimeout(500);
  await news.screenshot({ path: cap('find') });

  // 4. Rials to tomans, Jalali dates.
  const shop = await ctx.newPage();
  await shop.setViewportSize({ width: 720, height: 420 });
  await shop.goto(`${DEMO}/shop`);
  await shop.waitForTimeout(1200);
  await shop.locator('.price').nth(1).hover();
  await shop.waitForTimeout(600);
  await shop.screenshot({ path: cap('shop') });

  // 5. Settings: fonts.
  const opt = await ctx.newPage();
  await opt.setViewportSize({ width: 1000, height: 760 });
  await opt.goto(`chrome-extension://${id}/ui/options/index.html#fonts`);
  await opt.waitForTimeout(1200);
  await opt.screenshot({ path: cap('options') });
  await ctx.close();
  ai.close();

  // ── compose ──
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const art = {
    '1-rtl.png': [{ path: cap('chat'), w: 520 }, { path: cap('popup'), w: 270 }],
    '2-assist.png': [{ path: cap('news'), w: 440 }, { path: cap('side'), w: 320 }],
    '3-find.png': [{ path: cap('find'), w: 760 }],
    '4-money.png': [{ path: cap('shop'), w: 760 }],
    '5-settings.png': [{ path: cap('options'), w: 760 }],
  };
  for (const s of SHOTS) {
    const file = path.join(tmp, `${s.file}.html`);
    fs.writeFileSync(file, shotHtml(s, art[s.file]));
    await page.goto(`file://${file}`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, s.file) });
    console.log(`docs/store/images/${s.file}`);
  }
  const promo = (w, h, big) =>
    frame(w, h, `<div class="wrap" style="justify-content:center;gap:${big ? 40 : 18}px;padding:0 ${big ? 80 : 28}px">
      <img src="file://${ICON}" style="width:${big ? 160 : 88}px;height:${big ? 160 : 88}px;border-radius:${big ? 36 : 20}px;box-shadow:0 16px 40px rgba(20,30,60,.2)">
      <div><div style="font-size:${big ? 64 : 34}px;font-weight:700;line-height:1.3">وب‌پاد</div>
      <p style="font-size:${big ? 26 : 15}px;line-height:1.7">${big ? 'جعبه‌ابزار فارسی مرورگر: راست‌چین، قلم فارسی، ترجمه، خلاصه‌ی صفحه و اسکرین‌شات' : 'فارسی درست در هر سایتی'}</p></div></div>`);
  for (const [name, w, h, big] of [['promo-small.png', 440, 280, false], ['marquee.png', 1400, 560, true]]) {
    const file = path.join(tmp, `${name}.html`);
    fs.writeFileSync(file, promo(w, h, big));
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`file://${file}`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, name) });
    console.log(`docs/store/images/${name}`);
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
