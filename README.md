<div align="center">
<img src="public/icons/128.png" width="96" height="96" alt="WebPod">

# WebPod · وب‌پاد

**جعبه‌ابزار فارسی مرورگر** — از مجموعه‌ی YoRHa Software

</div>

## قابلیت‌ها

| | وضعیت |
|---|---|
| راست‌چین درست در چت‌های هوش مصنوعی (ChatGPT، Claude، Gemini، DeepSeek، Grok، Perplexity، Copilot، Qwen، Kimi، Poe، Mistral و…) | ✅ |
| کپی سالم: متن کپی‌شده با جهت و ساختار درست در Word و Google Docs | ✅ |
| فونت فارسی و تنظیم اندازه و فاصله‌ی خطوط | ✅ |
| فونت دلخواه روی همه‌ی سایت‌ها (بر پایه‌ی FontARA) | به‌زودی |
| ترجمه | به‌زودی |
| اسکرین‌شات | به‌زودی |

## ساخت و اجرا

```bash
npm install
npm run build      # خروجی در dist/
npm run dev        # ساخت خودکار هنگام تغییر
npm run check      # بررسی نوع، تست‌ها و ساخت
npm run zip        # بسته‌ی آماده‌ی انتشار در release/
```

در کروم: `chrome://extensions` ← Developer mode ← **Load unpacked** ← پوشه‌ی `dist`.

## ساختار

```
src/
├── shared/          تنظیمات، API مرورگر، ابزارهای متن
├── background/      سرویس پس‌زمینه (کوچک، فقط رویدادها)
├── modules/rtl/     راست‌چین و کپی سالم (اسکریپت صفحه، بدون فریم‌ورک)
└── ui/              پاپ‌آپ (Vue)
public/              فونت‌ها و آیکون‌ها
```

هر قابلیت یک ماژول جدا در `src/modules/` است با اسکریپت صفحه‌ی مستقل، تا
روی هر صفحه فقط همان کدی اجرا شود که لازم است.

## مجوز

AGPL-3.0-or-later. بخشی از کد از [Hamsoo](https://github.com/NaxonM/hamsoo) و
فونت‌ها از [FontARA](https://github.com/mimalef70/fontara) گرفته شده‌اند؛
جزئیات در [NOTICE.md](NOTICE.md). سیاست حریم خصوصی: [PRIVACY.md](PRIVACY.md).
