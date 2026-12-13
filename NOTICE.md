# WebPod — notices

WebPod is © 2026 YoRHa Software and contributors, licensed under the
GNU Affero General Public License v3.0 or later (see `LICENSE`).

WebPod includes or is derived from the following works. Their copyright
notices are kept here as their licenses require.

## Hamsoo

The RTL engine in `src/modules/rtl/` (direction detection, Latin-run
isolation, code detection, digit localisation, shadow-DOM handling) is
adapted from Hamsoo.

- Copyright © NaxonM and contributors
- License: AGPL-3.0-or-later
- Source: https://github.com/NaxonM/hamsoo

## Readability

The page assistant (`src/modules/assist/read.ts`) bundles Mozilla's
Readability to find a page's main text. It is injected only when the user
asks for a summary or a question.

- Copyright © 2010 Arc90 Inc and Mozilla contributors
- License: Apache-2.0 (`licenses/READABILITY-APACHE-2.0.txt`)
- Source: https://github.com/mozilla/readability

## PersianToolbox

The writing assistant's Persian rules (`src/modules/write/check.ts`) follow
the cleanup rules of PersianToolbox's writing studio: Arabic letters and
digits, half-spaces, Persian punctuation and its spacing, extra spaces,
keshide, repeated words and punctuation, and text statistics. The rules were
written anew to report positions; no code was copied.

- Copyright 2024-2026 Alireza Safaei
- License: Apache-2.0
- Source: https://github.com/alirezasafaei-dev/persiantoolbox

## FontARA

Font assets and their provenance records in `public/fonts/` are taken from
FontARA.

- Copyright © 2026 Mostafa Alahyari
- License: MIT (`licenses/FONTARA-MIT.txt`)
- Source: https://github.com/mimalef70/fontara

The list of icon-font selectors excluded from font replacement in
`src/modules/fonts/content.ts` follows FontARA's (same MIT notice).

## Dynamic RTL

Some ideas in the right-to-left fix follow Dynamic RTL: "every site" mode
that wakes only when Persian or Arabic text shows up, marking new text
before the next paint within a time budget, per-line direction in text
boxes through `unicode-bidi: plaintext`, leaving pages that are right to
left already alone (its list of right-to-left languages), giving the font to
inner spans that set their own, building the font from bytes instead of an
extension URL, and a grey toolbar icon where the fix is off. WebPod's code
for them is its own.

- Copyright © soroush5
- License: MIT
- Source: https://github.com/soroush5/Dynamic-RTL

## Translate It

WebPod's translation code is its own. The keyless Google and Microsoft
endpoints it calls are the ones documented by the Translate It project
(Apache-2.0, © 2025 Mohammad Khani and iSegaro,
https://github.com/Translate-It-App/Translate-It); no code was copied.

## Bundled fonts

Every font file in `public/fonts/` is distributed unmodified under the SIL
Open Font License 1.1 (`licenses/OFL-1.1.txt`). Each file's family, version,
upstream source and SHA-256 are listed in `public/fonts/provenance.json`.
Copyright statements and Reserved Font Names remain embedded in the binaries.

Upstream projects: Vazirmatn, Estedad, Sahel, Shabnam, Samim, Gandom, Tanha,
Nahid, Parastoo (Saber Rastikerdar and Amin Abedi), Mikhak (Amin Abedi), Arad
(Mohammad Darvishi), Behdad, Nika, GanjNamehSans, Shahab (Persian Font
Store / Saleh Souzanchi), and Dastkhat and Dastkhat Round (The Dastkhat Project
Authors, https://github.com/dastyar-io/dastkhat-font, version 1.220; its own
OFL notice is in `public/fonts/dastkhat/OFL.txt`).

## Runtime libraries

- Vue 3 — MIT — https://github.com/vuejs/core
- Phosphor Icons (bold and fill paths, generated into `src/ui/icons.ts` by `tools/icons.mjs`) — MIT — https://phosphoricons.com (`licenses/PHOSPHOR-MIT.txt`)
