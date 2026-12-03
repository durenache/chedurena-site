# chedurena.com

Che Durena's website. It costs nothing to run: GitHub hosts it for free, and the
only bill is the yearly domain renewal (about $10 to $20).

Every 6 hours it refreshes itself:

- **Tour dates** from punchup.live/chedurena
- **Latest YouTube videos** from youtube.com/@chedurena (Shorts left out)
- **Latest 2 Goons episodes** from the podcast's public feed

If a source is down or returns something that looks wrong, the site keeps the
last good copy instead of going blank.

## What to edit

Everything that doesn't update on its own lives in `site.config.json`: the
tagline, the special, social links and the contact emails. Save a change on
GitHub and the site republishes in about two minutes.

To use a real photo in the top section, add it as `assets/hero.jpg` (a tall
photo works best). Until then the top shows a drawn stage.

## One-time setup

1. Make a free account at github.com.
2. Create a new **public** repository called `chedurena-site` and upload every
   file in this folder, including the `.github` folder.
3. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
4. Open the **Actions** tab, choose **Update and publish site**, and press
   **Run workflow**. The first run fills in tour dates, videos and episodes.
5. Your site is now live at `https://<your-username>.github.io/chedurena-site`.
   Check it before you switch the domain.

## Moving chedurena.com off Wix

1. In Wix, go to **Domains**. If the domain was bought through Wix, unlock it,
   get the transfer code, and transfer it to a registrar such as Cloudflare or
   Namecheap. If it was bought elsewhere, skip this step.
2. At the registrar, set these DNS records:
   - `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` for `www` → `<your-username>.github.io`
3. In the repo, **Settings → Pages → Custom domain**, enter `chedurena.com`,
   then tick **Enforce HTTPS** once it's offered.
4. When chedurena.com shows the new site, cancel the Wix Premium plan.

## Running it on a computer (optional)

    npm install && npx playwright install chromium
    node scripts/update-data.mjs   # refresh data/
    node scripts/build.mjs         # build into dist/
