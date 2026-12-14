# Publishing to the stores

Every tag `vX.Y.Z` builds the packages, creates the GitHub release, then the **stores** job of `.github/workflows/release.yml` sends the packages to each store whose secrets are set. A store without secrets is skipped with a notice, so releases work before the accounts exist. To send a version again (for example after adding secrets), run the **Publish to stores** workflow by hand with the tag.

Store copies update themselves: the browser installs a new version once the store approves it. Copies installed by hand look for a new GitHub release once a day and show a notice.

The secrets are added in GitHub: repository → Settings → Secrets and variables → Actions → New repository secret. Never paste them into an issue, a chat or a file in the repository.

## 1. First version, by hand

The APIs only update an item that already exists, so the first version is submitted in each dashboard with the text and images in `LISTING.md`:

1. Run `npm ci && npm run zip`.
2. Chrome: https://chrome.google.com/webstore/devconsole → New item → upload `release/WebPod-Chrome.zip`. The one-time developer fee is 5 US dollars.
3. Firefox: https://addons.mozilla.org/developers/addon/submit/ → On this site → upload `release/WebPod-Firefox.zip`, then `release/WebPod-Source.zip` when it asks for source code.
4. Edge: https://partner.microsoft.com/dashboard/microsoftedge → Create new extension → upload `release/WebPod-Chrome.zip`. Free.

## 2. Secrets for automatic updates

### Chrome Web Store

| Secret | Where |
|---|---|
| `CHROME_PUBLISHER_ID` | Developer dashboard → Account → Publisher ID |
| `CHROME_EXTENSION_ID` | The item's ID (32 letters, in its dashboard address) |
| `CHROME_SERVICE_ACCOUNT` | The whole JSON key of a Google Cloud service account (below) |

Service account: in Google Cloud console, create a project, enable the **Chrome Web Store API**, create a service account and a JSON key for it. In the Chrome developer dashboard → Account → Service accounts, add the service account's email. Paste the JSON key file's content as the secret.

Instead of a service account, OAuth works too: `CHROME_CLIENT_ID`, `CHROME_CLIENT_SECRET` and `CHROME_REFRESH_TOKEN` (an OAuth client of type "Desktop app" and a refresh token for the scope `https://www.googleapis.com/auth/chromewebstore`).

### Firefox Add-ons

| Secret | Where |
|---|---|
| `AMO_JWT_ISSUER` | https://addons.mozilla.org/developers/addon/api/key/ → JWT issuer |
| `AMO_JWT_SECRET` | Same page → JWT secret |

### Microsoft Edge Add-ons

| Secret | Where |
|---|---|
| `EDGE_PRODUCT_ID` | Partner Center → the extension → Extension identity → Product ID |
| `EDGE_CLIENT_ID` | Partner Center → Microsoft Edge → Publish API → Client ID |
| `EDGE_API_KEY` | Same page → Create API credentials → API key (it expires; make a new one when it does) |

## 3. Releasing

1. Bump the version (`npm version X.Y.Z --no-git-tag-version`) and write `docs/releases/vX.Y.Z.md`.
2. Merge, then push the tag `vX.Y.Z` (`git tag vX.Y.Z && git push origin vX.Y.Z`). Without a command line: on GitHub, Releases → Draft a new release → Choose a tag → type `vX.Y.Z` → Create new tag on publish (target `main`) → Publish release. The title and notes can stay empty: the workflow fills them in and adds the packages within a few minutes.
3. Watch the **Release** workflow. The stores job lists each store as submitted, skipped or failed. Chrome and Edge review a version in a few hours to a few days; Firefox usually within a day.

## Store images

`node tools/store-images.cjs` (after `npm run build`) recreates `images/` from the current interface, using made-up demo pages and a local stand-in for the AI service.
