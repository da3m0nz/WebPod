<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/brand/banner-dark.svg">
    <img src=".github/brand/banner-light.svg" alt="WebPod: Persian on the web, done right." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/da3m0nz/WebPod/releases/latest"><img src=".github/brand/badge-download.svg" alt="Download the latest release" height="24"></a>
  <img src=".github/brand/badge-platforms.svg" alt="Platforms" height="24">
  <a href="https://github.com/da3m0nz"><img src=".github/brand/badge-yorha.svg" alt="Made by YoRHa Software" height="24"></a>
</p>

<p align="center">
  <a href="#download"><b>Download</b></a> &nbsp;·&nbsp;
  <a href="#features"><b>Features</b></a> &nbsp;·&nbsp;
  <a href="#build-from-source"><b>Build from source</b></a> &nbsp;·&nbsp;
  <a href="#contributors"><b>Contributors</b></a> &nbsp;·&nbsp;
  <a href="#فارسی"><b>فارسی</b></a>
</p>

WebPod (وب‌پاد) is a free browser extension that makes the web work in Persian: right-to-left text and clean copying on popular sites, Persian fonts everywhere, translation and screenshots. It runs in Chrome, Edge, Brave, Opera and Firefox, and its interface is in Persian.

<p align="center"><img src="docs/screenshots/options.png" alt="WebPod settings: right-to-left on sites" width="820"></p>

## Download

| Platform | File | Installs to |
|---|---|---|
| Chrome, Edge, Brave, Opera | [`WebPod-Chrome.zip`](https://github.com/da3m0nz/WebPod/releases/latest/download/WebPod-Chrome.zip) | Browser extensions |
| Firefox 128+ | [`WebPod-Firefox.zip`](https://github.com/da3m0nz/WebPod/releases/latest/download/WebPod-Firefox.zip) | Browser add-ons |

WebPod will also be published in the Chrome Web Store, Firefox Add-ons and Edge Add-ons; until then, load the zip by hand as described below.

All versions are on the [Releases](https://github.com/da3m0nz/WebPod/releases) page, each with a `SHA256SUMS.txt` file.

## Installation notice

WebPod is free and open source. Until it is in the browser stores, you load it by hand. This is expected: every release is built by GitHub Actions straight from this repository.

### Chrome, Edge, Brave, Opera
1. Download `WebPod-Chrome.zip` and unzip it into a folder you'll keep.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.
5. The browser may remind you that developer-mode extensions are on. This is normal for extensions loaded by hand.

### Firefox
1. Download `WebPod-Firefox.zip`.
2. Open `about:debugging#/runtime/this-firefox` and click **Load Temporary Add-on…**.
3. Choose the zip. Firefox removes temporary add-ons when it closes; the signed version will come through Firefox Add-ons.

### Verify your download (optional)
Each release includes a `SHA256SUMS.txt` file. Compare it with:
- **Windows (PowerShell):** `Get-FileHash .\WebPod-Chrome.zip`
- **macOS / Linux:** `shasum -a 256 -c SHA256SUMS.txt --ignore-missing`

## Features

**Right-to-left on popular sites.** Persian paragraphs, lists and tables read right to left, English words stay in place and code stays left to right. Built in for 43 sites, in six groups:
- **AI:** ChatGPT, Claude, Gemini, AI Studio, NotebookLM, DeepSeek, Grok, Perplexity, Copilot, Qwen, Kimi, Poe, Le Chat, OpenRouter, LMArena
- **Development:** GitHub, GitLab, Stack Overflow, Jira and Confluence
- **Writing and reading:** WordPress (any site's `wp-admin`), Blogger, Medium, Wikipedia, Notion
- **Social:** X, YouTube, LinkedIn, Reddit, Instagram, Facebook, Threads
- **Messaging and mail:** Telegram Web, WhatsApp Web, Slack, Discord, Gmail, Outlook
- **Search and work:** Google Search, DuckDuckGo, Trello, Todoist, TickTick, Goodreads

Turn on **every site** and Persian text is fixed anywhere: pages without Persian are not touched, and sites that are right to left already are left alone unless you turn them on. Text is marked before the page is painted, so it opens right to left with no flash; in text boxes **each line takes its own direction**; the toolbar icon turns grey where the fix is off. Any other site can be added from the popup or the settings, or just **one part of a page**: right-click → "Set a part of the page right to left", click the part, and it stays right to left on later visits. **Clean copy** keeps direction and structure when you paste into Word or Google Docs, from Ctrl + C or the site's own copy button. Font, size, line height, weight, justified text, Persian digits and automatic direction while typing are all adjustable.

**Persian font on every site.** 17 bundled Persian fonts, including Vazirmatn, Estedad, Sahel and Dastkhat, or add your own: **upload a file** (woff2, woff, ttf, otf), **download one from Google Fonts** (Persian-capable families such as Lalezar, Markazi Text, Amiri, Noto Naskh Arabic), or **use a font installed on your computer** (B Nazanin, IRANSans…). A size setting makes the letters larger or smaller without moving the layout, and each site can have **its own font and size**. Code, maths and icons keep their fonts; any site can be excluded. WebPod's own pages and the boxes it opens on sites (translation, find, the toman label) use Vazirmatn, or the font you choose under Appearance.

**Translation.** A translate button next to selected text (or press Shift), dictionary senses for single words, translation of the whole page (only the parts you see, with a way back to the original) and quick translation in the popup. **Double-click a word** for its meaning. **Translate one part of a page** by clicking it. **Translate what you write** in a text field before sending it (right-click the field): write Persian, send English. A **side panel** keeps translation open next to the page, with a searchable **history** of your translations, stored only in the browser. Google, Microsoft and the **browser's built-in translator** (Chrome 138+, on the device, no internet) are free; DeepL, Gemini and OpenAI-compatible services use your own key.

**Screenshots.** A region, the visible part or the whole page, then an editor with arrows, boxes, lines, a pen, Persian text, blur, crop and undo. Save as PNG, JPG or **PDF**, or copy; a **3, 5 or 10 second delay** lets you open a menu first. **Translate the text in a screenshot** with your Gemini or OpenAI key.

**Persian writing fixer.** While you type, Arabic ي and ك become Persian ی and ک, and «می» can get its half-space on its own. Press Alt + Shift + F (or right-click a text field) to tidy a field: half-spaces before «ها» and «تر», Persian comma and question mark, spacing around punctuation. Typed on the wrong keyboard layout? «sghl» turns into «سلام», and back.

**Writing assistant.** In any text box, a small badge in the corner counts what could be better. Missing half-spaces, Arabic letters and digits, Latin punctuation in Persian, stray spaces, doubled words and straight quotes get a wavy line; put the caret on one for a one-click fix, or open the badge for every issue, a fix-all button, word, character and sentence counts, and AI rewriting (fix mistakes, clearer, formal, friendly, shorter) with your own Gemini or OpenAI-compatible key. Persian is checked on your device. English and other languages can be checked by LanguageTool if you turn it on. Add your own words to a dictionary, or turn it off per site. Google Docs draws its text on a canvas, so it is not supported.

**Persian tools.** A tools page (popup → Persian tools) with the Jalali calendar and Iran's official holidays and events (lunar holidays after 1405 are estimates and can move by a day), conversion between Jalali, Gregorian and Hijri dates, the time between two dates and your age, checks for national ID, bank card (with the bank), Sheba (with the bank), mobile number (with the operator) and postal code, numbers in words (Persian and English) and in Persian, English and Arabic digits, and a Persian address written in English for foreign forms (more exact with your own AI key). On sites, form fields for these numbers get a small label that says whether the number is right and names the bank or operator, and right-click on a selected number shows it in words and every digit form. Calendar data comes from RoozPod.

**Text in screenshots and a QR code.** In the screenshot editor, "Text in the image" reads Persian and English together on your device (Tesseract), with no key: the language data (about 5 MB) is downloaded from GitHub the first time and kept. The popup shows a QR code of the page you are on, to copy or save.

**Page assistant.** In the side panel, get a summary of the page you are reading (short, medium or long) and ask questions about it, such as "what is the final price?". It reads only the article, not menus and ads, and answers in Persian from the page. It works with your own Gemini key (Google gives a free quota) or any OpenAI-compatible service; the page text is sent only when you ask. Open it from the popup, the right-click menu or a shortcut you choose.

**Persian find in page.** The browser's own find misses Persian written with Arabic ي and ك, half-spaces or short vowels. WebPod's find bar (right-click, the popup or a shortcut you choose) treats ي/ی, ك/ک, Persian and Latin digits, spaces and half-spaces alike, so «می خواهم» finds «می‌خواهم». Matches are painted without changing the page.

**Digits in forms.** In phone, card, code and other number fields, Persian digits become 0–9 as you type or paste, since many sites refuse ۰۹۱۲.

**Rials and tomans.** Rest the mouse on a price in rials to see it in tomans, and big amounts in words (۱۲٫۵ میلیون تومان).

**Prompt library.** Keep the prompts you write often and put one into the text box of ChatGPT, Claude or any site with one click from the popup. Edit them in the settings; they stay in the browser.

**Jalali dates.** Gregorian dates on any site (Dec 13, 2026, 13 December 2026, 2026-12-13, GitHub's Dec 13) are shown in the Persian calendar, 22 Azar 1405; hover to see the original. Off per site from the popup.

**AI chat export.** Save a conversation from ChatGPT, Claude, Gemini, DeepSeek, Grok, Perplexity or Le Chat as Markdown, Word or PDF, with the right direction for every paragraph and code kept left to right.

**AI usage meter.** How much of each limit is used, how much is left and when it resets, with a notice near the limit (80% by default) and when it refills:
- **Claude** (and Claude Code): the 5-hour and weekly windows. **ChatGPT and Codex:** Codex's 5-hour and weekly limits. **Grok** (grok.com): queries left per mode. **Cursor:** monthly credit or fast requests.
- **DeepSeek** and **OpenRouter:** API balance, with your own key.
- The numbers come from your own signed-in session on each site, read in the browser while the site is open in a tab; they are not sent anywhere. These sites' usage endpoints are not public APIs and can change.
- Not possible yet: Gemini and Antigravity (no published numbers; Antigravity and Gemini CLI are desktop apps), Grok inside X, GitHub Copilot.

**Shortcuts:** right-to-left Alt + Shift + R · region screenshot Alt + Shift + S · translate page Alt + Shift + T · fix Persian text Alt + Shift + F · Persian find: choose your own in the browser's shortcut settings.

A short **welcome page** opens after installing: what WebPod does, pinning it, the "every site" choice and the shortcuts.

**Backup and updates.** Save every setting, prompt, translation and added font to one file and bring them back in another browser (Settings → About; API keys only if you choose). Store copies update themselves; a copy installed from the zip looks for a new release on GitHub once a day and tells you when there is one.

## Build from source

You need Node.js 22 and Rust (https://rustup.rs) with the WebAssembly target. The fastest parts (Persian find and the calendar) are written in Rust and compiled to WebAssembly; the rest is TypeScript.

```bash
rustup target add wasm32-unknown-unknown
npm ci
npm run build   # the extension, in dist/
npm run dev     # rebuilds on every change
npm run check   # typecheck, tests and build
npm run zip     # release/WebPod-Chrome.zip, release/WebPod-Firefox.zip, SHA256SUMS.txt
```

In Chrome, open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and choose `dist`.

## Builds and releases

GitHub Actions checks every pull request: typecheck, tests, both packages, a Firefox lint and the right-to-left check on the Markdown files. Pushing a `vX.Y.Z` tag publishes a release with both zips and `SHA256SUMS.txt`; its notes come from `docs/releases/vX.Y.Z.md`. The same workflow then sends the packages to the Chrome Web Store, Firefox Add-ons and Microsoft Edge Add-ons (`scripts/publish.mjs`); each store is skipped until its secrets are added. Store text, permission answers and images are in [docs/store](docs/store/LISTING.md), and the steps and secrets in [docs/store/PUBLISHING.md](docs/store/PUBLISHING.md). [BUILD.md](BUILD.md) explains how to rebuild the store packages from source.

## How it stays light

Page scripts are plain TypeScript with no framework, a few kilobytes each, and every feature runs only where it is needed. Fonts are declared but downloaded only when text uses them; page translation works only on the parts you see. Vue is used only in the extension's own pages. Everything WebPod changes on a page is marked and undone the moment you turn it off, without a reload.

## Privacy

WebPod has no servers, no analytics and no accounts. Text goes to the service you chose only when you ask for a translation, a summary or an answer. The usage meter reads your own numbers from the AI sites you are signed in to and keeps them in the browser. See [PRIVACY.md](PRIVACY.md).

## Contributors

<table>
  <tr>
    <td align="center" width="140">
      <a href="https://github.com/da3m0nz"><img src="https://github.com/da3m0nz.png?size=160" width="72" alt=""><br><b>Da3m0nZ</b></a><br>
      <sub>Design · Product</sub>
    </td>
    <td align="center" width="140">
      <a href="https://github.com/claude"><img src="https://github.com/claude.png?size=160" width="72" alt=""><br><b>Claude</b></a><br>
      <sub>Engineering</sub>
    </td>
  </tr>
</table>

Ideas, bug reports and pull requests are welcome. See [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

WebPod is free software under the [GNU Affero General Public License v3.0 or later](LICENSE). Its right-to-left engine is adapted from [Hamsoo](https://github.com/NaxonM/hamsoo) (AGPL-3.0) and its font set comes from [FontARA](https://github.com/mimalef70/fontara) (MIT). The bundled fonts keep their own SIL Open Font License 1.1, including [Dastkhat](https://github.com/dastyar-io/dastkhat-font). Details are in [NOTICE.md](NOTICE.md).

## ‏فارسی

<div dir="rtl">

‏وب‌پاد افزونه‌ای رایگان برای مرورگر است که وب را برای فارسی‌زبان‌ها درست می‌کند: راست‌چین و کپی سالم در سایت‌های پرکاربرد، قلم فارسی در همه‌ی سایت‌ها، ترجمه و اسکرین‌شات. محیط افزونه فارسی است.

### ‏دریافت

| ‏مرورگر | ‏پرونده |
|---|---|
| کروم، اج، بریو، اپرا | [`WebPod-Chrome.zip`](https://github.com/da3m0nz/WebPod/releases/latest/download/WebPod-Chrome.zip) |
| فایرفاکس ۱۲۸ به بعد | [`WebPod-Firefox.zip`](https://github.com/da3m0nz/WebPod/releases/latest/download/WebPod-Firefox.zip) |

### ‏نکته‌ی نصب

‏تا وقتی وب‌پاد در فروشگاه مرورگرها منتشر نشده، آن را دستی نصب می‌کنید. همه‌ی نسخه‌ها را GitHub Actions مستقیماً از همین مخزن می‌سازد.

- ‏**کروم و مرورگرهای مشابه:** پرونده را از حالت فشرده خارج کنید، به `chrome://extensions` بروید، **Developer mode** را روشن کنید، روی **Load unpacked** بزنید و پوشه را انتخاب کنید.
- ‏**فایرفاکس:** به `about:debugging#/runtime/this-firefox` بروید، روی **Load Temporary Add-on** بزنید و پرونده‌ی zip را انتخاب کنید. این نصب با بستن فایرفاکس پاک می‌شود؛ نسخه‌ی امضاشده از فروشگاه فایرفاکس می‌آید.

‏برای اطمینان از سالم بودن پرونده، آن را با `SHA256SUMS.txt` همان نسخه مقایسه کنید.

### ‏امکانات

- ‏**راست‌چین سایت‌ها:** پاراگراف، فهرست و جدول فارسی راست‌چین می‌شود، کلمه‌های انگلیسی سر جایشان می‌مانند و کد چپ‌چین می‌ماند. ۴۳ سایت آماده: چت‌های هوش مصنوعی، گیت‌هاب، گیت‌لب، استک‌اورفلو، پیشخوان وردپرس، ویکی‌پدیا، نوشن، ایکس، یوتیوب، لینکدین، تلگرام وب، واتس‌اپ وب، اسلک، دیسکورد، جیمیل و بیشتر. با روشن کردن **همه‌ی سایت‌ها**، متن فارسی در هر سایتی درست می‌شود: صفحه‌ای که فارسی ندارد دست نمی‌خورد و سایت‌هایی که خودشان راست‌چین‌اند هم، مگر اینکه خودتان روشنشان کنید. متن پیش از نمایش صفحه علامت می‌خورد، پس صفحه از همان اول راست‌چین باز می‌شود و پرشی دیده نمی‌شود. در کادرهای نوشتن **هر خط جهت خودش را می‌گیرد** و جایی که راست‌چین خاموش است، آیکن افزونه خاکستری می‌شود. هر سایت دیگری را هم می‌توانید اضافه کنید، یا فقط **یک بخش از صفحه** را: راست‌کلیک، «راست‌چین کردن یک بخش از صفحه» و کلیک روی همان بخش؛ در بازدیدهای بعد هم راست‌چین می‌ماند.
- ‏**کپی سالم:** متن کپی‌شده، با Ctrl + C یا دکمه‌ی کپی خود سایت، در Word و Google Docs جهت و ساختار درست را نگه می‌دارد.
- ‏**قلم فارسی در همه‌ی سایت‌ها:** ۱۷ قلم آماده، از جمله وزیرمتن، استعداد، ساحل و دستخط، یا قلم خودتان: **بارگذاری پرونده** (woff2، woff، ttf، otf)، **دانلود از Google Fonts** (قلم‌هایی با حروف فارسی مثل لاله‌زار، مرکزی، امیری و نوتو نسخ) یا **قلمی که روی رایانه نصب است** (بی‌نازنین، ایران‌سنس و…). اندازه‌ی حروف بدون به هم ریختن چیدمان سایت تنظیم می‌شود و هر سایت می‌تواند **قلم و اندازه‌ی خودش** را داشته باشد. کد، فرمول و آیکون‌ها دست نمی‌خورند. صفحه‌های وب‌پاد و کادرهایی که روی سایت‌ها باز می‌کند (ترجمه، جست‌وجو، قیمت تومانی) وزیرمتن دارند، یا قلمی که در بخش ظاهر انتخاب کنید.
- ‏**ترجمه:** دکمه‌ی ترجمه کنار متن انتخاب‌شده یا کلید Shift، ترجمه‌ی کل صفحه یا **فقط یک بخش** از آن، و ترجمه‌ی سریع در پنجره‌ی افزونه. با **دو بار کلیک** روی یک واژه، معنی‌اش می‌آید. **نوشته‌ی خودتان را پیش از فرستادن ترجمه کنید:** فارسی بنویسید، روی کادر راست‌کلیک کنید و انگلیسی بفرستید. **پنل کناری** ترجمه کنار صفحه باز می‌ماند و **تاریخچه‌ی** جستجوپذیر ترجمه‌ها را دارد که فقط در همین مرورگر می‌ماند. گوگل، مایکروسافت و **ترجمه‌ی داخلی مرورگر** (کروم ۱۳۸ به بعد، روی همین رایانه و بدون اینترنت) رایگان‌اند؛ DeepL، Gemini و سرویس‌های سازگار با OpenAI با کلید خودتان.
- ‏**اسکرین‌شات:** ناحیه‌ی دلخواه، بخش دیده‌شده یا کل صفحه، با ویرایشگر فلش، کادر، خط، قلم، متن فارسی، محو کردن و برش؛ ذخیره به PNG، JPG یا **PDF**. با **تأخیر ۳، ۵ یا ۱۰ ثانیه** می‌توانید اول منویی را باز کنید. **متن داخل تصویر** هم با کلید Gemini یا OpenAI خوانده و ترجمه می‌شود.
- ‏**نوشته‌ی فارسی درست:** هنگام نوشتن، «ي» و «ك» عربی به «ی» و «ک» فارسی تبدیل می‌شوند و «می» می‌تواند خودکار نیم‌فاصله بگیرد. با Alt + Shift + F یا راست‌کلیک روی کادر متن، نیم‌فاصله‌ی «ها» و «تر»، ویرگول و علامت سؤال فارسی و فاصله‌ی نشانه‌ها درست می‌شود. اگر با صفحه‌کلید انگلیسی نوشته باشید، «sghl» به «سلام» تبدیل می‌شود و برعکس.
- ‏**دستیار نگارش:** در هر کادر متن، نشان کوچکی در گوشه‌ی کادر تعداد ایرادها را می‌گوید. نیم‌فاصله‌ی جاافتاده، حرف و رقم عربی، نشانه‌ی انگلیسی در متن فارسی، فاصله‌ی اضافه، واژه‌ی تکراری و گیومه‌ی انگلیسی خط موج‌دار می‌گیرند. نشانگر را روی ایراد ببرید تا با یک کلیک درست شود، یا نشان را باز کنید تا همه‌ی ایرادها، دکمه‌ی «اصلاح همه»، شمار واژه‌ها، نویسه‌ها و جمله‌ها و بازنویسی با هوش مصنوعی (اصلاح غلط‌ها، روان‌تر، رسمی، دوستانه، کوتاه‌تر) را با کلید Gemini یا OpenAI خودتان ببینید. فارسی در همین مرورگر بررسی می‌شود؛ انگلیسی و زبان‌های دیگر اگر بخواهید با LanguageTool. واژه‌های خودتان را به واژه‌نامه اضافه کنید یا دستیار را در هر سایت خاموش کنید. Google Docs متن را روی بوم می‌کشد و پشتیبانی نمی‌شود.
- ‏**ابزارهای فارسی:** صفحه‌ای جدا (پنجره‌ی افزونه ← ابزارهای فارسی) با تقویم شمسی و تعطیلی‌ها و مناسبت‌های رسمی ایران (تعطیلی‌های قمری بعد از ۱۴۰۵ پیش‌بینی است و ممکن است یک روز جابه‌جا شود)، تبدیل تاریخ شمسی و میلادی و قمری، فاصله‌ی دو تاریخ و سن، بررسی کد ملی، شماره‌ی کارت (با نام بانک)، شبا (با نام بانک)، موبایل (با اپراتور) و کد پستی، عدد به حروف فارسی و انگلیسی و تبدیل رقم، و نشانی فارسی به انگلیسی برای فرم‌های خارجی (دقیق‌تر با کلید هوش مصنوعی خودتان). در سایت‌ها هم زیر کادر این شماره‌ها برچسب کوچکی درستی شماره و نام بانک یا اپراتور را می‌گوید، و با راست‌کلیک روی عدد انتخاب‌شده، آن را به حروف و با همه‌ی رقم‌ها می‌بینید. داده‌های تقویم از روزپاد است.
- ‏**متن تصویر و کد QR:** در ویرایشگر اسکرین‌شات، «متن تصویر» متن فارسی و انگلیسی را با هم و روی همین دستگاه می‌خواند (Tesseract)، بدون کلید؛ داده‌ی زبان (حدود ۵ مگابایت) بار اول از GitHub دریافت و نگه داشته می‌شود. پنجره‌ی افزونه کد QR صفحه‌ی باز را برای کپی یا ذخیره نشان می‌دهد.
- ‏**دستیار صفحه:** در پنل کناری، خلاصه‌ی صفحه‌ای را که می‌خوانید (کوتاه، متوسط یا مفصل) بگیرید و درباره‌اش سؤال بپرسید؛ مثلاً «قیمت نهایی چند است؟». فقط متن اصلی صفحه خوانده می‌شود، نه منو و تبلیغ، و پاسخ به فارسی و از روی همان صفحه است. با کلید Gemini خودتان (گوگل سهمیه‌ی رایگان می‌دهد) یا هر سرویس سازگار با OpenAI کار می‌کند و متن صفحه فقط وقتی خودتان بخواهید فرستاده می‌شود. از پنجره‌ی افزونه، راست‌کلیک یا میان‌بری که خودتان انتخاب کنید باز می‌شود.
- ‏**جست‌وجوی فارسی در صفحه:** جست‌وجوی خود مرورگر متنی را که با «ي» و «ك» عربی، نیم‌فاصله یا اعراب نوشته شده پیدا نمی‌کند. نوار جست‌وجوی وب‌پاد (از راست‌کلیک، پنجره‌ی افزونه یا میان‌بری که خودتان انتخاب کنید) «ي» و «ی»، «ك» و «ک»، رقم فارسی و انگلیسی، فاصله و نیم‌فاصله را یکی می‌داند؛ «می خواهم» هم «می‌خواهم» را پیدا می‌کند. چیزی در صفحه عوض نمی‌شود.
- ‏**رقم درست در فرم‌ها:** در کادر شماره‌ی موبایل، کارت، کد تأیید و دیگر کادرهای عددی، رقم فارسی هنگام نوشتن یا چسباندن انگلیسی می‌شود؛ بسیاری از سایت‌ها ۰۹۱۲ را قبول نمی‌کنند.
- ‏**ریال و تومان:** نشانگر موس را روی قیمتی به ریال نگه دارید تا معادلش به تومان، و مبلغ‌های بزرگ به حروف (۱۲٫۵ میلیون تومان)، نشان داده شود.
- ‏**کتابخانه‌ی پرامپت:** پرامپت‌هایی که زیاد می‌نویسید را نگه دارید و از پنجره‌ی افزونه، با یک کلیک در کادر نوشتن ChatGPT، Claude یا هر سایتی بگذارید. ویرایششان در تنظیمات است و فقط در مرورگر می‌مانند.
- ‏**تاریخ شمسی:** تاریخ‌های میلادی همه‌ی سایت‌ها (مثل Dec 13, 2026 یا 2026-12-13 در گیت‌هاب و جیمیل) شمسی نشان داده می‌شوند: ۲۲ آذر ۱۴۰۵. با نگه داشتن موس روی تاریخ، اصل آن دیده می‌شود.
- ‏**خروجی گفتگوی هوش مصنوعی:** گفتگو در ChatGPT، Claude، Gemini، DeepSeek، Grok، Perplexity و Le Chat به Markdown، Word یا PDF، با جهت درست هر پاراگراف.
- ‏**میزان مصرف هوش مصنوعی:** چقدر از هر سهمیه مصرف شده، چقدر مانده و کی دوباره پر می‌شود، با خبر نزدیک سقف (پیش‌فرض ۸۰٪) و هنگام پر شدن دوباره. Claude و Claude Code، ChatGPT و Codex، Grok، Cursor، و موجودی API در DeepSeek و OpenRouter. عددها از حساب خودتان در همان سایت خوانده می‌شوند و جایی فرستاده نمی‌شوند. Gemini، Antigravity، Grok در X و GitHub Copilot عدد مصرف را در دسترس نمی‌گذارند.
- ‏**میان‌برها:** راست‌چین Alt + Shift + R، اسکرین‌شات ناحیه Alt + Shift + S، ترجمه‌ی صفحه Alt + Shift + T، مرتب کردن نوشته‌ی فارسی Alt + Shift + F؛ میان‌بر جست‌وجوی فارسی را خودتان در تنظیمات میان‌برهای مرورگر انتخاب کنید.
- ‏**صفحه‌ی خوش‌آمد:** بعد از نصب، یک صفحه‌ی کوتاه سه‌مرحله‌ای باز می‌شود: وب‌پاد چه می‌کند، سنجاق کردن، راست‌چین در همه‌ی سایت‌ها و میان‌برها.
- ‏**پشتیبان‌گیری و به‌روزرسانی:** همه‌ی تنظیمات، پرامپت‌ها، تاریخچه‌ی ترجمه و قلم‌های افزوده را در یک پرونده ذخیره کنید و در مرورگر دیگری برگردانید (تنظیمات ← درباره؛ کلیدهای API فقط اگر خودتان بخواهید). نسخه‌ی فروشگاه خودش به‌روز می‌شود؛ نسخه‌ای که از پرونده‌ی zip نصب شده، روزی یک بار نسخه‌های گیت‌هاب را نگاه می‌کند و از نسخه‌ی تازه خبرتان می‌کند.

### ‏ساخت از کد

‏با Node.js 22 و Rust (از rustup.rs، همراه با `rustup target add wasm32-unknown-unknown`)، دستور `npm ci` و بعد `npm run build` را اجرا کنید و پوشه‌ی `dist` را در مرورگر بارگذاری کنید. `npm run check` بررسی نوع، تست‌ها و ساخت را انجام می‌دهد. بخش‌های سریع‌تر (جست‌وجوی فارسی و تقویم) به Rust نوشته شده‌اند و به WebAssembly تبدیل می‌شوند.

### ‏حریم خصوصی

‏وب‌پاد سرور، آمارگیر و حساب کاربری ندارد. متن فقط وقتی خودتان ترجمه، خلاصه یا پاسخ بخواهید به سرویسی که انتخاب کرده‌اید فرستاده می‌شود. سنجش مصرف، عددهای حساب خودتان را از سایت‌های هوش مصنوعی می‌خواند و در همین مرورگر نگه می‌دارد.

### ‏مجوز

‏وب‌پاد نرم‌افزار آزاد با مجوز AGPL-3.0 یا بالاتر است. موتور راست‌چین از هم‌سو آمده و چند ایده‌اش از Dynamic RTL، و قلم‌ها از فونت‌آرا آمده‌اند و قلم‌ها مجوز OFL خودشان را دارند. جزئیات در [NOTICE.md](NOTICE.md).

</div>

---

<p align="center">
  <a href="https://github.com/da3m0nz">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/brand/logo-paper.svg">
      <img src=".github/brand/logo-ink.svg" alt="YoRHa Software" height="40">
    </picture>
  </a>
</p>
<p align="center"><sub>Designed by <a href="https://github.com/da3m0nz">Da3m0nZ</a> · Built with <a href="https://github.com/claude">Claude</a> · © 2026 YoRHa Software</sub></p>
