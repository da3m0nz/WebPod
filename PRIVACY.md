# WebPod privacy policy

_Last updated: 2026-12-13_

WebPod runs in your browser. It has no server, no account, no analytics and no tracking.

## What stays on your device

- **Settings** (including any API keys you enter) are stored in the browser's extension storage.
- **Page content** is read only to fix text direction and fonts. It never leaves your device.
- **Uploaded fonts** are stored in the extension's local storage on this device and are never sent anywhere.
- **Screenshots** are kept in the extension's local storage (the 10 most recent) until you download or copy them.
- **AI usage numbers:** on claude.ai, chatgpt.com, grok.com and cursor.com, WebPod asks the site for your own usage with your existing sign-in, the same request the site's usage page makes, and stores the numbers in extension storage. They are never sent anywhere else.
- **Chat export** reads the open conversation only when you press export, and saves the file on your device.
- **Clipboard:** with clean copy on, WebPod rewrites what *you* copy on the sites where right-to-left is on into clean HTML. It never reads your clipboard.

## What is sent, and where

Only when you ask for a translation, the text to translate is sent to the translation service you chose in settings:

| Service | Address | Key |
|---|---|---|
| Google (default) | translate.googleapis.com | none |
| Microsoft | edge.microsoft.com | none |
| Google Gemini | generativelanguage.googleapis.com | yours |
| OpenAI-compatible | the address you enter | yours |

These services' own privacy policies apply to that text.

If you press "Translate the text in the image" in the screenshot editor, that screenshot (scaled down) is sent to the AI service whose key you entered (Gemini or the OpenAI-compatible address) to read and translate its text.

If you enter a DeepSeek or OpenRouter key for the usage meter, WebPod sends it only to that service (api.deepseek.com, openrouter.ai) to read your balance. Nothing else is sent anywhere.

## Permissions

- `storage` — settings.
- `unlimitedStorage` — room for fonts you upload.
- `activeTab`, `scripting` — screenshots of the tab you choose, and the RTL fix on sites you add.
- `contextMenus` — right-click entries for translation and screenshots.
- `downloads` — saving screenshots and exported chats.
- `alarms`, `notifications` — refreshing the usage meter every 15 minutes and telling you when a limit is near or has reset.
- Access to all sites — the Persian font, text-selection translation, the Persian writing fixer and Jalali dates work on every page; the right-to-left fix runs on the built-in sites (and any you add).
- Access to the translation services listed above.

Questions: https://github.com/da3m0nz/WebPod/issues
