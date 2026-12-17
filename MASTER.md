# MedusaLabs website: MASTER.md

Read this first. It is the single source of truth for the whole project: what exists, how it works, how to rebuild it on a new PC, and how Claude and the owner work together. If you are Claude and the owner just handed you this folder on a fresh machine: read sections 1 to 4, then continue from "Open items" (section 13). Never put keys or passwords in this file.

Last updated: 2026-12-17 (dark-mode speed-up: Wind dark look batches strokes by colour (Path2D buckets), Hair flowers use a gradient halo instead of shadowBlur; Home background chooser is now a playful floating 'mood' button bottom-left (opens a card of swatch tiles; first-visit hint) instead of the bottom bar; manager LIVE url now https://medusalabs.dev/; GitHub Pages custom domain medusalabs.dev saved, DNS check passed, HTTPS enforced; Porkbun DNS records added; custom domain medusalabs.dev bought at Porkbun by the owner (2026-12-17, expires 2027-12-17); site/CNAME added; DNS + GitHub Pages custom-domain steps in the Custom domain note; About body paragraphs replaced with the owner's own text (journey from HDAs, 50:50 AI collaboration, creativity and engineering); Showreel now uses the digital slate style (chosen by the owner; picker removed) (classic and a realistic digital slate with a running red 7-segment timecode (play button on the slate; on play the stick claps, the whole slate fades dark, opens up to the full video frame size, then the video plays); curtains, lights-down, sim cache and title card were tried and rejected; picker `.reel-pick` is temporary until the owner chooses, `?reel=` forces one); Home page got a Showreel section (#showreel, between marquee and Films, nav item added): click-to-load YouTube embed of https://www.youtube.com/watch?v=8QYYeJOS9xQ via youtube-nocookie, so nothing loads from YouTube until played; YouTube channel https://www.youtube.com/@eia1355 linked in Home contact note and footer, with an inline red play-button icon (.ytlink); Home contact email set to the owner's Gmail (owner's request; tools.js CONTACT still placeholder); hero intro's last sentence now changes with the active background; job title at ILM is Creature TD (owner's correction) across title, meta, hero, film cards, story, About; Mufasa card keeps "CFX artist" (MPC role); skills/AI wording rewritten to show hands-on understanding while staying honest; film years set 2023–24 / 2025 / 2025–26; Home hero headline now rotates between four welcoming/humorous headings (Come on in, the sims are still caching / Welcome to my playground, stay a while / Mind the hair, it has strong opinions / Some amazing stuff happens in here) every 6.5 s, with a switch effect that follows the active background (Wind & Logo = blown across, Ink Flow = ink bleed, Hair Groom = strands drop, Silk Veil = curtain fold; see "Rotating hero headline" in the Home page notes); Home page text replaced with the owner's real bio, film credits, story and skills (index.html); three simulation backgrounds for the Home page; Silk Veil reworked into WebGL rendered silk, then given self-collision, shadow-mapped PBR lighting, drapery folds, an HDR render engine, six colourways and deeper fold shadows).

---

## 1. What this is

- **MedusaLabs**: demo website of a CFX / VFX / Houdini-tools studio. Owner: Somesh Das (Founder, CFX and Houdini TD).
- Free, real hosting: **GitHub Pages**. No Wix. Domain name not bought yet (later; free address for now).
- **Live site:** https://somu39.github.io/medusalabs-site/
- **GitHub repo (public, holds no secrets):** https://github.com/somu39/medusalabs-site  (branch `main`)
- Pages:
  - `index.html` Home: flow-field hero with the logo as a solid object and a "black hole" in the logo's circle, Film work & projects, Craft, Story, About (owner's photo), Contact.
  - `tools.html` Tools: sell/show Houdini tools, interactive cards, buy flow (payment links are placeholders).
  - `ai.html` **The AI Dev Dispatch**: newspaper-style page. Tabs: **All / AI Community / My Work**. AI Community is filled automatically by the news agent. My Work is the owner's own posts. Also a letters board and classifieds (browser-only, localStorage).
- Everything is a plain static site (HTML, CSS, JS). No build step.

## 2. Folder map (this folder = `Mywebpage/`, the only thing that needs backing up)

```
Mywebpage/
  MASTER.md            this file
  PUBLISHING.md        one-time GitHub setup steps
  README.md            older short note (this file supersedes it)
  .gitignore           keeps backups/, manager/, logs and secrets out of GitHub
  .github/
    workflows/daily.yml     cloud: daily news agent run (+ deploy)
    workflows/deploy.yml    cloud: publish site/ to GitHub Pages
    workflows/post.yml      cloud: phone form -> new My Work post
    ISSUE_TEMPLATE/post-mywork.yml   the phone form ("Post to My Work")
  site/                the ONLY folder that goes live (published root)
    index.html tools.html ai.html  style.css tools.css ai.css  script.js tools.js ai.js
    assets/        logo_mark_perfect.svg, logo_mark_white.svg, somesh.jpg (owner photo)
    backgrounds/   swappable hero backgrounds + halftone.js engine
    data/          community.json (agent writes), mywork.json (owner posts), settings.json (backgrounds)
  agent/               the news agent (Python, stdlib only)
    run.py config.json post_mywork.py set-key.ps1 state.json schedule.json README.md
    overrides.json (optional, created by the manager: hidden links, pinned lead)
    out/ logs/ (generated, not uploaded)
  manager/             offline control panel (never uploaded to GitHub)
    manager.py ui.html "Start Manager.cmd" README.md
  backups/             zip snapshots (never uploaded). Auto-pruned to the newest 40 "snap-*.zip"
```

Outside this folder (not backed up, recreate on a new PC):
- Gemini key: `%LOCALAPPDATA%\MedusaManager\secrets.json` (on purpose outside the Drive-synced folder).
- Claude Code memory notes (the rules in section 4 are copied here so nothing is lost).
- Git sign-in (Windows Credential Manager).

## 3. Rebuild on a new PC (hard drive crashed, only `Mywebpage/` was backed up)

1. Install **Python 3.11+** (python.org or Microsoft Store) and **Git**. Node is optional (only for `node --check`).
2. Copy the folder back anywhere. It contains a `.git` folder, so history and the GitHub link come with it.
3. In the folder: `git remote -v` should show `https://github.com/somu39/medusalabs-site.git`. If not: `git remote add origin https://github.com/somu39/medusalabs-site.git` (or `set-url`).
4. `git pull --rebase origin main` to fetch the daily-news commits made while the PC was gone. Git opens a browser for GitHub sign-in; the owner signs in.
5. Gemini key: run `powershell -File agent\set-key.ps1` (hidden prompt, saves outside the folder). A new key from https://aistudio.google.com/apikey if the old one is lost. The cloud copy lives in GitHub (repo Settings, Secrets and variables, Actions, `GEMINI_API_KEY`); it is not lost with the PC.
6. Start the manager: double-click `manager\Start Manager.cmd` (opens http://127.0.0.1:5300). Preview tab, Start offline preview.
7. If the GitHub repo itself is gone: follow `PUBLISHING.md` (new public repo, push, Pages source = GitHub Actions, add secret, workflow permissions = Read and write).
8. Tell Claude: "Read MASTER.md in Mywebpage, then continue." Claude must follow section 4.

## 4. Working agreement (for Claude)

- **Edit offline, then publish.** All changes happen in `site/` (or `agent/`, `manager/`), are previewed offline, and go live only when the owner chooses (manager **Publish**, or an explicit "push it"). Never push, deploy or publish on your own.
- Always give the owner a preview after a change: the offline server is `python -m http.server 5199 --directory site` (the manager can start it; the Claude preview entry `mywebpage` in `.claude/launch.json` does the same with `Mywebpage/site`). State the URLs (`http://localhost:5199/index.html`, `tools.html`, `ai.html`).
- Take a snapshot (`manager` does it automatically, or zip `site/` into `backups/`) before large changes.
- The owner signs in to GitHub, Google etc. themselves. Never enter or ask for passwords or keys in chat; keys go through `agent/set-key.ps1`, the manager Keys tab, or GitHub secrets.
- Keep things easy for the owner: prefer one-click / one-command flows and plain-language steps.
- Home marquee strip (between hero and films) scrolls short phrases, not skill names: "Frame by frame", "Physics, then feeling", "Motion you believe", "Made with patience", "Always one more iteration"; edit in `index.html` `.marquee .track`.
- Home page copy is real (owner-supplied 2026-12-17, layout from the owner's reference screenshots): hero; **Films I've helped dress** (`#work`: Mandalorian and Grogu/ILM, Moana/ILM, Mufasa/MPC highlighted, IMDb link); film cards have a poster slot (`site/assets/posters/mandalorian-and-grogu.jpg`, `moana.jpg`, `mufasa.jpg`, portrait ~600x900; downloaded 2026-12-17 from each film's Apple TV listing as 416x900 JPG key art (textless phone artwork, shown 3:4 cropped from the top); owner can swap in official posters by replacing the files; a titled gradient shows if a file is missing); film order is chronological, oldest to newest, then the locked cards (Mufasa 2024, Mandalorian and Grogu May 2026, Moana Jul 2026, Coming soon); the film row is a sideways carousel (`.film-wrap`/`.film-grid`, tall thin bare chevron arrows in the side gutters as the owner drew them (round buttons only on narrow screens) + keyboard arrows, script in `script.js`) with three blurred, locked **Coming soon** cards after Mufasa in the same card style (`.soon-card`, placeholder "Title under wraps", no real titles: owner has not named upcoming films; hovering/focusing/tapping the top-right corner of a locked card makes the locked cards try to swap places and spring back, with a lock shake and a "Can't shuffle yet" tip; pure CSS via `:has`; honours reduced-motion); **Things I build while the sim caches** (`#builds`: skill pills with HTML/CSS/Electron highlighted + cards for Medusa Capture (PySide6 screen recorder/GIF creator, installed v0.2.3; note written from its install folder and settings), Medusa Play (EXR/sequence player with saved `.medusa` sessions; note inferred from its session file) and Workflow Manager (WFM; Electron desktop app in development, first tool of the "Houdini External Suite"; note written from the owner's description 2026-12-17). Owner's earlier BIDFLOW, Inkwell, Dino Runner were removed from this section); Craft; (the numbers/stats strip was removed at the owner's request); My story (`#story`, was `#process`); About; Contact. New CSS classes `.fcard/.film-grid/.credits/.pills/.bcard/.build-grid` are at the end of `style.css`. The owner's own brand in the bio is "Medusa Studio" while the site is MedusaLabs: unresolved.

Rotating hero headline: `index.html` `h1.rot` holds four `.hset` headings (keep each line about 15 characters or fewer so it stays 3 lines); they stack in one grid cell so the hero height never jumps. `script.js` (last block) splits them into `.u` letters/gradient words, swaps every 6.5 s (paused when the tab is hidden or the hero is off-screen; no rotation with reduced motion) and sets `h1[data-fx]` from `<html data-homebg>` (set by the background loader): wind / ink / hair / silk, styled at the end of `style.css`. To add a heading, copy an `.hset` block; to change the pace edit `HOLD` in script.js. `window.__heroNext()` forces a switch for testing.

Mood picker (Home): `.mood` in style.css + script.js (settings.json home.switcher true shows it). Floating sparkle button bottom-left, hint bubble on first visit (localStorage medusa-mood-seen), card of tiles per background; MOODS map in script.js gives each background a tagline and swatch colours (optional for new backgrounds). The AI and Tools pages still use the old .bgswitch bar.

Custom domain (bought 2026-12-17 at Porkbun, renews about $12.87/yr, expires 2027-12-17): **medusalabs.dev**. `site/CNAME` contains the domain. Setup (owner does these): (1) Porkbun > Details > DNS: delete the default parking ALIAS/CNAME records for the root and `www`, then add four A records for the root host to 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153, and a CNAME `www` to `somu39.github.io`. (2) GitHub repo somu39/medusalabs-site > Settings > Pages > Custom domain: `medusalabs.dev`, Save, wait for the DNS check, then tick Enforce HTTPS. (3) Verify https://medusalabs.dev. The site uses relative links, so nothing else changes. .dev requires HTTPS (GitHub Pages provides it).

Hero joke line: `.hero .quip` in the intro paragraph is filled by `script.js` from `QUIPS` (keyed by background id) or from a `quip` property on the background's `MedusaBG` entry. **Every new Home background must get its own themed line** (keep the "Nothing here bites…" opening, new joke fitted to the theme, never a copy of another one).
- Placeholders still in place (do not present as real): payment links, contact email, prices, sample content (`"sample": true`).
- Auto-curated content = short summary plus link to the original, labelled as AI-curated. Never copy articles.
- Gotchas when previewing in a browser: caches are aggressive. After edits do `await fetch(file,{cache:'reload'}); location.reload()`. A hash-only navigation does not reload the page.
- **Always update this file (MASTER.md) in the same turn as any new feature, page, background, setting, workflow, file or manager change**, including the "Last updated" date and section 13. The owner relies on it to restore everything on a new PC.
- Do not kill processes you did not start (the owner may have the manager running on port 5300).

## 5. The site (`site/`)

- **Theme:** `<html data-theme="light|dark">`, default light, stored in localStorage `medusa-theme`. Toggling reloads the page. Fonts: Plus Jakarta Sans, DM Sans, Newsreader (`--serif`). Brand gradient orange to pink to violet (`--a --b --c`). Palette is deliberately professional, not neon.
- **`script.js` (shared):** scroll reveal, custom cursor, theme button, logo injection via `data-mark`, home flow-field hero (logo is a solid SDF obstacle; swirl/black hole at the logo's circle), and the **header**: floating "islands" (logo capsule | link dock with a gliding gradient lens and progress line, hides on scroll | actions with gradient CTA and theme button). Alternative "notch" header: `?nav=notch` (stored in `medusa-nav`; `?nav=island` returns).
- **Backgrounds:** each file in `site/backgrounds/` registers `window.MedusaBG['id'] = {label, start(canvas, reduce) -> stop}`.
  - **Home page** (`index.html`, hero canvas `#field`): `flow-field` = the original wind-around-the-logo hero (its code stays in `script.js`, wrapped in `startFlow()`; `backgrounds/flow-field.js` is only a registry stub), plus three simulation backgrounds that react to the mouse:
    - `home-ink` **Ink Flow**: GPU Stable Fluids (WebGL2: advection, vorticity, pressure solve), brand-coloured dye. Tuned CALM: slow soft pools drift on their own, low vorticity so motion dies away quickly; the cursor gently stirs and mixes the colour, click = soft pour. Palette is gold, rose, violet, teal, champagne, coral (`PAL5`), Glitter exists ONLY in the gold liquid: the amount of glitter rides in the dye's alpha channel (only gold splats add to it, see `goldW`/`GOLD()`), so it is advected and mixed with the paint; the `show` shader draws gold metallic paint with soft twinkling flakes where that alpha is high. Other colours are plain smooth paint. Calmness is set by the `CFG` line (curl, vdis, ddis, force) and the dye amounts in `home-ink.js`. Falls back to Hair Groom if WebGL2/float targets are missing.
    - `home-hair` **Hair Groom** (CFX hair): ~500-780 Verlet strands rooted along the bottom, travelling wind wave, cursor = comb, click = gust. Every strand is its own cantilever beam: natural frequency w = w_ref*(r/r_ref)*(L_ref/L)^2*sqrt(E) (about 0.85-4.5 Hz), damping ratio grows for thin/long strands, push response ~ 1/r, bending spring between segments plus a weak pull to the groom shape, floppy strands rest more curved. About 6-9% of the strands are flower stems (`FLOWER_SHARE`, only right of 34% of the width so the text stays clear): taller, thicker, stiffer (full stiffness to ~72% of the length), almost unaffected by the cursor (`FLOWER_COMB`=.06) but swaying gently in the gust fronts; each carries a six-petal flower with a golden eye drawn by `drawFlower()`, in colours `FLOWER_COLORS` (cream white, pale yellow, buttercup, blush, lavender, pale blue). Colour scheme is a natural meadow: grass uses `GRASS` (deep green to fresh green to lime/straw), not the brand orange-pink-violet gradient. The ordinary grass is blended halfway toward the flower stems' material (`GRASS_FLOWERISH`=.5 in `build()`: stiffer bending, longer fully stiff root section, about half the cursor response), with its wind multiplier raised (1.55) so the gust waves stay visible. Grass-like tuning: moderate damping (strands spring and ring 1-2 gentle swings), natural frequency about 1.1-4.2 Hz, structural damping (`SD`) that smooths velocity along the strand to kill high-frequency vibration, a stiffness map along each strand (stiffness 1.0 from the root up to `STIFF_HOLD`=40% of the length, +-`STIFF_HOLD_VAR`=5% random per strand, then a smooth fade to `STIFF_TIP`=.8 at the tip; constants at the top of `home-hair.js`, applied to both the bending and groom springs), and wind comes as 3 smooth gust fronts (`G`, built in `build()`; each is a gaussian push downwind that enters and leaves off-screen, no fast oscillation) so only the strands under a front lean and spring back while the rest stay nearly still. Per-strand material is computed in `build()` (r, Erel, om, zeta); a headless check script lived in the scratchpad (not saved in the project).
    - `home-silk` **Silk Veil** (CFX cloth, physically based render): WebGL2. SIM (JS position based dynamics, 2 substeps/frame, ~84x76 particles, 52x64 on phones): sheet hung from a gathered header (`GATHER=.64` = pin width / fabric width, irregular pleat period/amplitude in `build()`), structural + shear + bending constraints, gravity, aerodynamic wind (force ~ n.(wind-v)) + rolling gust fronts, velocity cap, wall behind (`ZW`). Cursor = a SOFT air-flow, not a solid object: gaussian field (`CUR_R`) that drags the silk along with the pointer velocity (`CUR_ADV`) and puffs it gently away (`CUR_PUSH`); click = wind gust. Verified with an edge-vs-triangle self-intersection counter under a wild scribble + gusts every 15 frames: 0 intersections (counter itself proven by a deliberately pierced test). SELF-COLLISION via spatial hash (`selfCollide`, thickness `TH` from mesh size) so folds never pass through each other. RENDER ENGINE: linear HDR pipeline. Three shadow-mapped lights (key 2048 / fill+top 1024, half on phones); key uses PCSS (contact-hardening: sharp where silk touches, soft far away) for folds and the wall shadow, fill/top give ambient-occlusion-like shading in valleys. Scene is MSAA RGBA16F -> resolve -> bloom (bright pass + 2 blur scales) -> ACES + dither composited over the wall (needs EXT_color_buffer_float; otherwise direct tone-mapped fallback). Specular anti-aliasing (lobes widen with normal variation) removes shimmer. Adaptive resolution: if frames stay >26 ms the buffer scales down to 56% (never back up); `?silkq=1` (or any number) forces a fixed quality for testing. procedural studio lighting (key/fill/top softboxes + sky) for diffuse and anisotropic reflections; Filament-style bent-normal anisotropic spec, Charlie sheen, shot-silk colour (warp dye facing viewer, darker weft at grazing), thin-fabric transmission, brushed micro-detail along threads, ACES tone map + dithering. Colours: `dA/dB/dC` warp dye, `dW` weft, `dS` sheen tint; `EXPO` per theme. Falls back to Hair Groom if WebGL2 is missing. ~6.5 ms sim/frame on the dev PC. COLOURWAYS: six presets (magenta = default, emerald, sapphire, amber, ruby, peacock) in `PALS`; `?bg=home-silk&silkpal=<number|name>` picks one for testing and the P key cycles them live; each also tints the wall glow. The default stays magenta until the owner picks one. DEPTH: deeper fold-valley AO, darker fill/top shadow floors, stronger key contrast and a darker wall shadow.
    All three read `window.MedusaTheme` (light = ink on paper, dark = glow) and pause when off-screen or when the tab is hidden.
  - Tools page: `node-network`, `tool-graph`.
  - AI Dev page: `dot-matrix`, `dot-tide`, `dot-galaxy`, `dot-morph` (all built on the shared `halftone.js` engine), plus `ai-layers` (Neural Layers) and `neuron-bloom`.
  - **Which one visitors see is set in `site/data/settings.json`:** `{"home":{"background":"flow-field","switcher":true},"ai":{"background":"dot-morph","switcher":false},"tools":{"background":"node-network","switcher":false}}` (keys: `home`, `ai`, `tools`). `switcher:true` shows a "Background" button row to visitors (their pick is saved only in their own browser). Pages read it at load (`script.js` for home, `ai.js`, `tools.js`; fallbacks in code). On the home page the switcher stores the choice in localStorage `medusa-home-bg` and reloads. `?bg=<id>` in the URL forces a background for testing.
  - To add a background: new file in `backgrounds/`, add its `<script>` tag to the page, register under a unique id. The manager Backgrounds tab discovers it automatically from the script tags.
- **`ai.js` data flow:** loads `data/community.json` and `data/mywork.json` (`fetch` with `cache:'no-cache'`), drops items with `hidden` or with `publishAt` in the future, sorts by date. Sections `all|community|mywork`. `kind` = `news|research|brief|tool`. Briefs render as "Good to know". Story sheet = A4-style modal (`.mpanel.nmodal`), with an "At a glance" row, click-to-play videos (YouTube/Vimeo ids only, privacy-friendly embeds), key points, topics, "Read the original" link (http/https only). The lead story slides open inline unless it has videos (then it opens the sheet). All user text is escaped.
- **Item schema** (both data files): `id, section, kind, cat, hue, art, read, featured, title, blurb, body[] (paragraphs), takeaways[], topics[], videos[{p:'youtube|vimeo',id}], source{name,url}, date, publishAt?, hidden?, sample?, auto?, depth?`.
- Relative paths only (the site is served under `/medusalabs-site/`). Do not add absolute `/path` URLs.

## 6. The news agent (`agent/run.py`)

Runs daily in the cloud (and on demand locally via the manager). Python 3.9+, stdlib only.

1. **Fetch** sources in `config.json` (RSS, arXiv, Hacker News): AI labs and news, MIT, Google Research, NVIDIA, Ars, STAT (health AI), VFX/CG sites (fxguide, Cartoon Brew, 80 Level, Blender, ...). A failing source is skipped. SideFX and CG Channel are currently disabled (`enabled:false`).
2. **Clean and de-duplicate** (URL normalisation, title similarity). `state.json` remembers links already shown (21 days) so repeats are not re-run.
3. **Score**: VFX/CG/simulation keywords boosted, general AI weighted lower, tutorials/listicles/"how to"/awards penalised, recency bonus.
4. **Select (rules, balanced):** 1 lead, N stories, N briefs; limits in `config.json` (`max_vfx`, `min_general`, `max_research`, `max_per_source` ...). The rules choose. The AI does **not** choose (it ignored balance quotas when allowed to).
5. **Write text:** provider chain `providers` (`claude` then `gemini` then `rules`). The article page text is read (never published as is) and sent to the model, which returns per item: category, **depth** (deep/standard/short, chosen by the model; briefs always short), summary, paragraphs, takeaways, why-it-matters. Strict JSON, validated, retried up to 3 times; models may fail with 503 (retry/fallback to the next model). `rules` fallback always works with no key.
6. **Videos:** YouTube/Vimeo ids found in the article body are stored on the item.
7. **Publish rules:** if fewer than `min_items_to_publish` candidates, the page is left untouched. `autopublish:false` queues to `agent/out/pending.json` (apply with `--apply-pending`). **Old stories are replaced each run, not archived** (history lives in git commits and manager snapshots).

CLI: `python -X utf8 -I agent/run.py [--dry-run | --no-llm | --apply-pending | --enrich]`. Output log: `agent/logs/last-run.json`; dry-run output: `agent/out/preview.json`.

Models: Gemini `models: ["gemini-3.5-flash","gemini-3.5-flash-lite"]` (older `gemini-2.5-flash` was retired for new accounts and returned 404). Model names change: list what a key can use with `GET https://generativelanguage.googleapis.com/v1beta/models` (header `x-goog-api-key`). Claude: `claude-sonnet-5-5` when an Anthropic key exists (never tested; owner has only a Pro subscription, no API yet).

`overrides.json` (made by the manager): `{"hide":["<url>"], "pin_lead":"<url>"}` so hiding/pinning survives the daily rewrite.

## 7. Keys and secrets

- Local: `%LOCALAPPDATA%\MedusaManager\secrets.json` with `GEMINI_API_KEY` and optional `ANTHROPIC_API_KEY`. Also read from environment variables of the same names. Written by `agent\set-key.ps1` (hidden input) or the manager Keys tab.
- Cloud: GitHub repo secrets of the same names. Local and cloud copies are separate; update both when a key changes.
- Keys never go in this folder, in the repo, in chat or in this file.

## 8. GitHub (cloud automation)

- **Pages:** Source = GitHub Actions. `deploy.yml` publishes `site/` on every push touching `site/**` and when called.
- **`daily.yml`:** scheduled run (cron lines, UTC, edited by the manager Schedule card; currently 05:20 UTC = 10:50 IST every day), also manual (Actions, Daily AI news, Run workflow). Steps: run agent with the secrets, commit `site/data` and `agent/state.json` to `main`, then deploy. On failure it opens an issue "Daily news run failed" and the site keeps the previous page. **Kill switch:** repo variable `AGENT_ENABLED` = `false` pauses it (vacation or problems).
- **`post.yml` + the issue form "Post to My Work":** works from a phone. Only the repository owner's issues count. Fields: title, summary, details, type, link, YouTube video, "publish on" date (scheduled posts), pin as lead. `agent/post_mywork.py` parses the issue body (read from an environment variable, never executed) and writes `site/data/mywork.json`, then closes the issue and deploys. The first real post removes the sample posts.
- Repo settings needed: Pages source GitHub Actions; Actions workflow permissions "Read and write"; the "create and approve pull requests" box stays OFF.
- Scheduled GitHub runs can start 5 to 30 minutes late. Public repos keep scheduled workflows alive only while there is repo activity (the daily commits count).

## 9. The manager (offline control panel)

- Start: `manager\Start Manager.cmd` (needs Python). Opens http://127.0.0.1:5300. Local only: binds 127.0.0.1, checks the Host header and a per-run token on every request. Never exposed to the internet. Closing the black window stops it.
- Tabs:
  - **Home:** live link, unpublished files, ahead/behind vs GitHub (Check GitHub), agent status, keys status, preview status.
  - **Preview:** start/stop the offline server (port 5199), Offline / Live / Side by side, Desktop (1440px scaled to fit) / Tablet / Phone, page picker (Home, Tools, AI Dev are hardcoded in `ui.html`, add new pages there).
  - **Content:** hide / make lead / delete (delete only for My Work) for every story.
  - **Backgrounds:** per page (Home, AI Dev, Tools) dropdown + visitor-switcher checkbox + thumbnail; saved to `site/data/settings.json`.
  - **Post (test form):** same code path as the phone form (`agent/post_mywork.py`), offline only.
  - **News agent:** run safe preview / run and update offline site / rules only, settings (provider order, autopublish, counts, sources on or off), **Schedule** card (times, days, local time zone; writes cron lines in `daily.yml`, goes live on Publish), last-run output.
  - **Keys:** save/test/remove keys (stored outside the folder).
  - **Backups & Publish:** run checks, **Publish**, pull from GitHub, snapshots (take / restore).
- **Publish** = snapshot, check (JSON valid, linked local files exist, pages present), `git add -A`, commit, `git pull --rebase origin main` (to include the daily news commits), `git push origin main`. If the merge fails it aborts and publishes nothing. Anything under `site/` goes live (the whole site is rebuilt from the folder); `manager/`, `backups/`, logs and secrets are never uploaded.
- Snapshots are zips of `site/` + `agent/config.json` + `agent/overrides.json` in `backups/`, taken automatically before publish, restore, post, agent run, config/schedule/background changes. Restore overwrites the offline files only; nothing goes live until Publish.

## 10. Day-to-day workflows

- **Daily news:** automatic (cloud). Nothing to do.
- **Post your own news (desk):** manager, Post tab, preview side by side, Publish.
- **Post from phone:** GitHub, Issues, New issue, "Post to My Work".
- **Change a background / hide a story / reorder lead:** manager tabs, check Preview, Publish.
- **Add a page or a new background, or any design change:** ask Claude. Claude builds it in `site/`, owner checks it in Preview, owner presses Publish.
- **Vacation:** leave everything on (it runs in the cloud). To freeze: set `AGENT_ENABLED=false`, or turn autopublish off in the agent settings and Publish.
- **Before editing on the PC:** manager, Backups & Publish, Pull from GitHub (the daily run adds commits).

## 11. Design decisions to keep

- Professional, not intimidating: restrained colour, motion kept, light theme default.
- Logo is a solid object for the hero particles; no glow on the logo; no black dot in the circle.
- AI Dev is a newspaper (masthead, numbers strip, page 1 news, page 2 letters, page 3 classifieds). Story sheets are A4 portrait; long text scrolls inside.
- VFX/CG weighted but the page must stay balanced with other AI sectors.

## 12. Things learned (gotchas)

- Preview server serving the wrong folder after the restructure was fixed by restarting it on `Mywebpage/site`.
- The page's Background buttons only save in the visitor's own browser; the site-wide choice is `settings.json` (manager Backgrounds tab).
- `git push` rejected on the first push because the GitHub repo had an auto-created README; fixed with `git pull origin main --allow-unrelated-histories`.
- Pages deploy failed until Pages Source was set to GitHub Actions in repo settings.
- Gemini returns occasional malformed JSON and 503s: handled by retry, model fallback, then rules.
- If the manager shows 404 for a new feature, the black window is the old version: close and start it again.

## 13. Open items

- Owner decisions: which home background to publish (`settings.json` home.background; currently `flow-field` with the switcher ON so visitors can try all four, turn it off when decided), which backgrounds to keep (then delete unused files and set `switcher:false`), real prices/email/payment links, About text, custom domain, keep or remove the `?nav=notch` variant, default theme.
- Optional builds: a permanent **archive** of old AI Community stories ("Past stories"), Claude API provider test (needs an Anthropic API key), a `/post-mywork` chat shortcut, making the manager's page list dynamic, more manager site settings (nav style, default theme, contact details in one config).
- Tested locally but never observed running in the cloud: the phone post form and the failure-issue step of the daily run.

- **AI disclosure tone (owner's request 2026-12-17, later):** copy should show the owner understands the technology (structure, logic, testing, pipeline fit) and uses AI as a coding partner, not sound like zero knowledge. It still states honestly that tools, apps and the site are a roughly 50:50 collaboration with AI. Footer: "Built by Somesh, with AI as a partner".
- **AI disclosure (owner's request 2026-12-17):** the owner's tools, apps and this site are built with Claude and other AI technologies, and the site says so, in the About paragraph as a "50:50 contribution from AI and me" in the owner's own wording (About lead + second paragraph, Craft "Tools & Pipeline", note under the builds cards, footer). Keep this wording honest when editing copy; do not present the tools as hand-written solo work.
