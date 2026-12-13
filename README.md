<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/brand/banner-dark.svg">
    <img src=".github/brand/banner-light.svg" alt="WebPod · Persian text, translation and screenshots" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#install"><img src=".github/brand/badge-install.svg" alt="Install from source" height="24"></a>
  <img src=".github/brand/badge-platforms.svg" alt="Platforms" height="24">
  <a href="https://github.com/da3m0nz"><img src=".github/brand/badge-yorha.svg" alt="Made by YoRHa Software" height="24"></a>
</p>

<p align="center">
  <a href="#screenshots"><b>Screenshots</b></a> &nbsp;·&nbsp;
  <a href="#install"><b>Install</b></a> &nbsp;·&nbsp;
  <a href="#features"><b>Features</b></a> &nbsp;·&nbsp;
  <a href="#build-from-source"><b>Build from source</b></a> &nbsp;·&nbsp;
  <a href="PRIVACY.md"><b>Privacy</b></a> &nbsp;·&nbsp;
  <a href="#فارسی"><b>فارسی</b></a>
</p>

**WebPod** is a Persian reading and writing extension for Chrome 120 and later. It sets the direction of each paragraph in AI chats, keeps code left to right and preserves formatting when you copy a reply into Word or Google Docs.

## Screenshots

<table>
<tr>
<td width="72%" valign="top"><img src="docs/screenshots/direction.webp" alt="Persian text direction settings and supported chat sites" width="100%"></td>
<td width="28%" valign="top"><img src="docs/screenshots/popup.webp" alt="WebPod popup with site controls, translation and screenshot tools" width="100%"></td>
</tr>
</table>

The settings page and toolbar popup use the built extension UI with default preferences and a sample active tab.

## Install

1. [Build the extension](#build-from-source) with Node.js 22 and npm.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Choose **Load unpacked** and select the generated `dist/` directory.
4. Pin WebPod to the toolbar and reload any chat tabs that were already open.

## Features

| Task | How to use it |
|---|---|
| Read mixed Persian and English | Toggle chat direction with `Alt+Shift+R`. Choose sites, fonts, digit styles and line spacing in settings. |
| Change the typeface | Pick a Persian font for websites and exclude individual domains. Code blocks keep their own font. |
| Translate | Select text, use the popup or press `Alt+Shift+T` for the page. Switch back to the original text at any time. |
| Save a screenshot | Press `Alt+Shift+S` to select an area, or capture the viewport or full page. Annotate, blur or crop before copying or exporting a PNG or JPEG. |

### Privacy

Settings and the last ten captures stay in extension storage. Translation sends the requested text to the provider you choose. Google and Microsoft work without your own key. Gemini and OpenAI-compatible services require one. Read the [privacy policy](PRIVACY.md) before translating sensitive text.

## Build from source

```bash
npm ci
npm run check
```

The check runs type checking, tests and a production build. Use `npm run dev` to rebuild while editing, `npm run build` for a single build or `npm run zip` to create a local package in `release/`.

## License

WebPod uses [AGPL-3.0-or-later](LICENSE). See [NOTICE.md](NOTICE.md) for Hamsoo, FontARA and font credits.

---

<div dir="rtl">

## ‏فارسی

‏**وب‌پاد** افزونهٔ فارسی برای کروم ۱۲۰ و بالاتر است. وقتی پاسخ یک گفت‌وگو فارسی، انگلیسی و کد را کنار هم دارد، وب‌پاد جهت هر بند را جدا تنظیم می‌کند. کد چپ‌چین می‌ماند و متن با ساختار خودش به Word یا Google Docs منتقل می‌شود.

### ‏نصب

‏با Node.js 22 در پوشهٔ پروژه ابتدا `npm ci` و سپس `npm run check` را اجرا کنید. در `chrome://extensions` حالت **Developer mode** را روشن کنید، **Load unpacked** را بزنید و پوشهٔ `dist` را انتخاب کنید. صفحه‌های گفت‌وگوی باز را دوباره بارگذاری کنید.

‏[تنظیمات راست‌چین](docs/screenshots/direction.webp) · [پنجرهٔ افزونه](docs/screenshots/popup.webp)

### ‏امکانات

‏**راست‌چین چت‌های هوش مصنوعی** — ChatGPT، Claude، Gemini، AI Studio، NotebookLM، DeepSeek، Grok، Perplexity، Copilot، Qwen، Kimi، Poe، Mistral و هر سایتی که خودتان اضافه کنید.
- ‏تشخیص جهت هر پاراگراف، کلمه‌های انگلیسی سر جایشان، کد چپ‌چین، لیست و جدول راست‌چین
- ‏**کپی سالم:** متن کپی‌شده (با Ctrl+C یا دکمه‌ی کپی خود سایت) در Word و Google Docs با جهت و ساختار درست چسبانده می‌شود
- ‏قلم فارسی، اندازه، فاصله‌ی خطوط، ضخامت، تراز دوطرفه، اعداد فارسی، جهت خودکار کادر نوشتن

‏**قلم فارسی برای همه‌ی سایت‌ها** — ۱۵ قلم فارسی؛ کد، فرمول و آیکون‌ها دست نمی‌خورند؛ فهرست سایت‌های مستثنی.

‏**ترجمه** — دکمه‌ی ترجمه کنار متن انتخاب‌شده یا فشردن Shift، معنی واژه‌ها، ترجمه‌ی کل صفحه (فقط بخش‌های دیده‌شده، با برگشت به متن اصلی)، ترجمه‌ی سریع در پاپ‌آپ. سرویس‌ها: گوگل و مایکروسافت (رایگان)، Gemini و OpenAI و سرویس‌های سازگار (با کلید خودتان).

‏**اسکرین‌شات** — ناحیه‌ی دلخواه، قسمت دیده‌شده، تمام صفحه؛ ویرایشگر با فلش، کادر، خط، قلم، متن فارسی، محو کردن، برش، واگرد؛ دانلود PNG/JPG یا کپی.

‏**میان‌برها:** راست‌چین Alt+Shift+R · اسکرین‌شات ناحیه Alt+Shift+S · ترجمه‌ی صفحه Alt+Shift+T

### ‏حریم خصوصی

‏تنظیمات و ده تصویر آخر در فضای ذخیره‌سازی افزونه می‌مانند. هنگام ترجمه، متن درخواستی برای سرویس انتخابی شما فرستاده می‌شود. [سیاست حریم خصوصی](PRIVACY.md) را بخوانید.

### ‏ساختار

```
src/
├── shared/            تنظیمات، پیام‌رسانی، قلم‌ها، زبان‌ها
├── background/        سرویس پس‌زمینه: ترجمه، اسکرین‌شات، منوها، میان‌برها
├── modules/
│   ├── rtl/           راست‌چین و کپی سالم (فقط روی چت‌ها)
│   ├── fonts/         قلم سایت‌ها (فقط CSS)
│   ├── translate/     ترجمه‌ی انتخاب و صفحه
│   └── capture/       ابزار انتخاب ناحیه (فقط هنگام اسکرین‌شات تزریق می‌شود)
└── ui/                پاپ‌آپ، تنظیمات، ویرایشگر تصویر (Vue)
```

‏اسکریپت‌های صفحه بدون فریم‌ورک نوشته شده‌اند و هر کدام چند کیلوبایت‌اند؛ Vue فقط در صفحه‌های خود افزونه بارگذاری می‌شود.

### ‏مجوز

‏AGPL-3.0-or-later. موتور راست‌چین از [Hamsoo](https://github.com/NaxonM/hamsoo) و قلم‌ها از
[FontARA](https://github.com/mimalef70/fontara) گرفته شده‌اند؛ جزئیات در [NOTICE.md](NOTICE.md).
‏سیاست حریم خصوصی: [PRIVACY.md](PRIVACY.md).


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
<p align="center"><sub>Designed by <a href="https://github.com/da3m0nz">Da3m0nZ</a> · © 2026 YoRHa Software</sub></p>
