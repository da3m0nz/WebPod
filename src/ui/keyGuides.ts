/** How to get each API key WebPod asks for: short steps in Persian, with the page to open. */

export interface KeyGuide {
  name: string;
  /** The page where the key is made. */
  url: string;
  /** Steps; `{link}` stands for the page above, shown as a link. */
  steps: string[];
  notes: string[];
}

export const KEY_GUIDES = {
  gemini: {
    name: 'Gemini',
    url: 'https://aistudio.google.com/apikey',
    steps: [
      'صفحه‌ی {link} را باز کنید و با حساب گوگل خود وارد شوید.',
      'روی «Create API key» بزنید. اگر پروژه‌ای خواست، یک پروژه‌ی تازه بسازید یا یکی را انتخاب کنید.',
      'کلید ساخته‌شده را کپی کنید و در کادر بالا بچسبانید.',
    ],
    notes: [
      'رایگان است و کارت بانکی نمی‌خواهد؛ فقط سهمیه‌ی روزانه دارد.',
      'از ایران، هم این صفحه و هم خود سرویس Gemini فقط با فیلترشکن کار می‌کنند.',
    ],
  },
  openai: {
    name: 'OpenAI',
    url: 'https://platform.openai.com/api-keys',
    steps: [
      'صفحه‌ی {link} را باز کنید و وارد حساب OpenAI شوید.',
      'روی «Create new secret key» بزنید، یک نام دلخواه بدهید و کلید را بسازید.',
      'کلید را همان لحظه کپی کنید؛ دوباره نشان داده نمی‌شود.',
      'در بخش Billing حساب، کمی اعتبار بخرید؛ بدون اعتبار کلید کار نمی‌کند.',
    ],
    notes: ['به‌جای OpenAI می‌توانید از OpenRouter یا DeepSeek استفاده کنید؛ با دکمه‌های پایین نشانی و مدل خودشان پر می‌شود.'],
  },
  openrouter: {
    name: 'OpenRouter',
    url: 'https://openrouter.ai/settings/keys',
    steps: [
      'صفحه‌ی {link} را باز کنید و با حساب گوگل یا ایمیل وارد شوید.',
      'روی «Create API Key» بزنید، نامی بدهید و کلید را کپی کنید.',
    ],
    notes: ['مدل‌هایی که در پایان نامشان free آمده رایگان‌اند؛ بقیه اعتبار می‌خواهند.'],
  },
  deepseek: {
    name: 'DeepSeek',
    url: 'https://platform.deepseek.com/api_keys',
    steps: [
      'صفحه‌ی {link} را باز کنید و ثبت‌نام کنید یا وارد شوید.',
      'روی «Create new API key» بزنید و کلید را همان لحظه کپی کنید؛ دوباره نشان داده نمی‌شود.',
      'برای استفاده، از بخش Top up حساب کمی اعتبار بخرید.',
    ],
    notes: [],
  },
  deepl: {
    name: 'DeepL',
    url: 'https://www.deepl.com/your-account/keys',
    steps: [
      'در deepl.com طرح «DeepL API Free» را انتخاب کنید (نه DeepL Pro) و ثبت‌نام کنید.',
      'DeepL برای تأیید حساب یک کارت بانکی بین‌المللی می‌خواهد، ولی طرح رایگان هزینه‌ای ندارد.',
      'صفحه‌ی {link} را باز کنید و کلید را کپی کنید؛ در پایان کلیدهای رایگان، حروف fx آمده است.',
    ],
    notes: ['طرح رایگان ماهی ۵۰۰ هزار حرف ترجمه دارد.'],
  },
} satisfies Record<string, KeyGuide>;

export type KeyGuideId = keyof typeof KEY_GUIDES;
