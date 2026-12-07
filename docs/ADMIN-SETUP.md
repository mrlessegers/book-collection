# Admin login and saving (Vercel + GitHub token)

The editing pages are protected on the server. The GitHub token lives in Vercel, never in the browser.

## 1. Create a GitHub token
GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens.
- Repository access: **Only select repositories** > `book-collection`
- Permissions: **Contents: Read and write** (nothing else)
- Set an expiry (for example 90 days) and put a reminder in your calendar.

## 2. Add environment variables in Vercel
Project > Settings > Environment Variables (apply to Production):

| Name | Value |
|---|---|
| `ADMIN_PASSWORD` | your admin passphrase (long) |
| `SESSION_SECRET` | a random string, 32+ characters |
| `GITHUB_TOKEN` | the token from step 1 |
| `GITHUB_REPO` | optional, default `mrlessegers/book-collection` |
| `GITHUB_BRANCH` | optional, default `main` |
| `SESSION_HOURS` | optional, default `12` |

Mark `ADMIN_PASSWORD`, `SESSION_SECRET` and `GITHUB_TOKEN` as **Sensitive**. Then **Redeploy** (variables only apply to new deployments).

## 3. Use it
Open `/login.html`, enter the passphrase. The Reading List and Edit records pages appear, and **Save to GitHub** in the editor works. Log out from the footer.

## What is and isn't protected
- Saves: only a logged-in admin can save, only to the catalogue CSV and cover images, only on the configured branch.
- The login cookie is HttpOnly, Secure and SameSite=Strict, and expires after `SESSION_HOURS`.
- The catalogue itself (the CSV, the pages) is public by design. The edit pages' code is public in the repository, so hiding the menu links is only a convenience.

## Rotating
- New passphrase: change `ADMIN_PASSWORD` and redeploy.
- Log everyone out: change `SESSION_SECRET` and redeploy.
- New GitHub token: change `GITHUB_TOKEN` and redeploy. Revoke the old one on GitHub.
