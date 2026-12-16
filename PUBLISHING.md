# Going live (free): GitHub + GitHub Pages

Everything below is done by you, once. Nothing is published until you do step 3.

## 1. Make the repository
1. Sign in at github.com and create a **new public repository** (name e.g. `medusalabs-site`), empty, no README.
   (Public is required for free GitHub Pages. It holds only the website, never keys.)
2. In this folder (`Mywebpage`) only, run once:
   ```
   git init -b main
   git add .
   git commit -m "MedusaLabs site"
   git remote add origin https://github.com/<you>/<repo>.git
   ```
   `.gitignore` keeps `backups/`, `manager/`, logs and any secrets out.

## 2. Settings on GitHub (repo > Settings)
- **Pages**: Source = **GitHub Actions**.
- **Secrets and variables > Actions > New repository secret**: `GEMINI_API_KEY` (paste your key there, not in any file).
  Later `ANTHROPIC_API_KEY` the same way.
- **Actions > General > Workflow permissions**: Read and write.

## 3. Publish
`git push -u origin main`  -> the Deploy workflow runs, the site is live at `https://<you>.github.io/<repo>/`.

## What then runs by itself (PC can be off)
- **Daily 05:20 UTC**: agent fetches news, Gemini writes it, data is committed, site redeploys. Run it now: Actions > Daily AI news > Run workflow.
- **Post from your phone**: GitHub app/website > Issues > New issue > "Post to My Work" form. Within about a minute it is on the site. Only your account can post. "Publish on" schedules it for a date.
- **Failure**: if the daily run breaks, an issue "Daily news run failed" is opened (you get an email) and the site keeps yesterday's page.

## Vacation / kill switch
- Pause everything: Settings > Secrets and variables > Actions > **Variables** > `AGENT_ENABLED` = `false`. Set `true` (or delete) to resume.
- Approval mode instead of auto: set `"autopublish": false` in `agent/config.json`.
