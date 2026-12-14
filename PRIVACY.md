# WebPod privacy policy

_Last updated: 2026-12-13_

WebPod runs in your browser. It has no server, no account, no analytics and no tracking.

## What stays on your device

- **Settings** (including any API keys you enter) are stored in the browser's extension storage.
- **Page content** is read only to fix text direction and fonts. It never leaves your device.
- **Your fonts** (uploaded, or downloaded once from Google Fonts when you press Add) are stored in the extension's local storage on this device and are never sent anywhere. Adding a Google font sends only its name to fonts.googleapis.com. Listing the fonts installed on your computer happens only when you press List, after the browser asks you.
- **Translation history**: the translations you ask for (not whole-page translation), up to 300, kept in extension storage. Turn it off or clear it in the translation settings.
- **Screenshots** are kept in the extension's local storage (the 10 most recent) until you download or copy them.
- **AI usage numbers:** on claude.ai, chatgpt.com, grok.com and cursor.com, WebPod asks the site for your own usage with your existing sign-in, the same request the site's usage page makes, and stores the numbers in extension storage. They are never sent anywhere else.
- **Chat export** reads the open conversation only when you press export, and saves the file on your device.
- **Page assistant:** when you ask for a summary of a page or ask a question about it, the page's main text, its title and address, and your question go to the AI service you chose in the settings (Google Gemini or the OpenAI-compatible address you entered), with your own key. Nothing is sent until you ask, and the conversation is not stored: it is gone when the side panel closes.
- **New version check:** a copy installed by hand (not from a store) asks GitHub's public API (`api.github.com`) for WebPod's latest release once a day. Nothing about you or your browsing is sent; it can be turned off in Settings → About. Store copies are updated by the store and make no such request.
- **Backups** are files you save and open yourself; they never leave your computer through WebPod. API keys are put in a backup only when you turn that on.
- **Prompts** you save are kept in extension storage. Putting one into a page writes it into that page's text box only when you click it; if there is no box, it is copied to your clipboard instead.
- **Writing assistant:** the text in the box you are typing in is checked on your device for Persian writing rules. Only if you turn on LanguageTool in the settings is that text sent to LanguageTool's public service (api.languagetool.org, run by LanguageTooler GmbH) while you type. Only when you press a rewrite button is the text (or the part you selected) sent to the AI service you chose, with your own key. Words you add to its dictionary stay in extension storage.
- **Find in page** and the **rial to toman** label read the page's text on your device only, and change nothing on the page.
- **Persian tools, form number labels and numbers in words** work on your device only. The form label reads the number you type in a national ID, card, Sheba, mobile or postal code field to check it; it is not stored or sent.
- **Text in screenshots** ("Text in the image") is read on your device. The first time, Tesseract's Persian and English language data (about 5 MB) is downloaded from raw.githubusercontent.com (the tesseract-ocr project on GitHub) and kept in the browser; the screenshot is never sent.
- **QR code** of the page is drawn on your device.
- **Clipboard:** with clean copy on, WebPod rewrites what *you* copy on the sites where right-to-left is on into clean HTML. It never reads your clipboard.

## What is sent, and where

Only when you ask for a translation, the text to translate is sent to the translation service you chose in settings:

| Service | Address | Key |
|---|---|---|
| Google (default) | translate.googleapis.com | none |
| Microsoft | edge.microsoft.com | none |
| Google Gemini | generativelanguage.googleapis.com | yours |
| OpenAI-compatible | the address you enter | yours |
| DeepL | api-free.deepl.com or api.deepl.com | yours |
| Browser's built-in translator | nothing is sent: it runs on your device | none |

These services' own privacy policies apply to that text.

If you press "Translate the text in the image" in the screenshot editor, that screenshot (scaled down) is sent to the AI service whose key you entered (Gemini or the OpenAI-compatible address) to read and translate its text.

If you turn on LanguageTool in the writing assistant, the text of the box you are typing in goes to api.languagetool.org to be checked; LanguageTool's privacy policy applies to it. Rewriting sends the text to your AI service, as above.

If you press "More exact with AI" on the address tool, the Persian address and its draft in English are sent to your AI service with your own key.

If you enter a DeepSeek or OpenRouter key for the usage meter, WebPod sends it only to that service (api.deepseek.com, openrouter.ai) to read your balance. Nothing else is sent anywhere.

## Permissions

- `storage` — settings.
- `unlimitedStorage` — room for fonts you upload.
- `activeTab`, `scripting` — screenshots of the tab you choose, the RTL fix on sites you add, Persian find and putting a prompt into the page, only when you ask.
- `contextMenus` — right-click entries for translation and screenshots.
- `downloads` — saving screenshots and exported chats.
- `sidePanel`, `offscreen` (Chrome) — the translation side panel, and a hidden page that runs the browser's built-in translator.
- `alarms`, `notifications` — refreshing the usage meter every 15 minutes and telling you when a limit is near or has reset.
- Access to all sites — the Persian font, text-selection translation, the Persian writing fixer (including Latin digits in number fields), Jalali dates and the rial to toman label work on every page; the right-to-left fix runs on the built-in sites (and any you add). "Every site" mode asks once for access to all sites so the right-to-left fix can run everywhere; it reads pages only on your device and sends nothing.
- Fonts are handed to pages as bytes from the extension, not as file addresses, so the extension's files are not open to websites.
- Access to the translation services listed above.

Questions: https://github.com/da3m0nz/WebPod/issues
