# News agent (AI Community tab)

Fills `site/data/community.json` every day. Stdlib Python only.

    python agent/run.py --dry-run       preview picks in agent/out/preview.json (touches nothing)
    python agent/run.py                 publish to site/data/community.json (offline preview first, live only when you publish the site)
    python agent/run.py --no-llm        rules only, no AI calls
    python agent/run.py --apply-pending publish a queued selection (when autopublish is false)

## How it chooses
1. Fetches the sources in `config.json` (RSS, arXiv, Hacker News). A failing source is skipped.
2. Cleans, removes duplicates and anything already shown in the last days.
3. Scores: VFX / CG / simulation words are boosted, general AI words count less, tutorials and listicles are penalised, newer is better.
4. Picks a balanced page: 1 lead, 6 stories, 4 short briefs. At most 4 VFX/CG items overall, at least 2 general AI stories (other sectors), at most 2 papers.
5. Summaries: the first provider that works in `providers` (`claude` -> `gemini` -> `rules`). `rules` needs no key and always works. Summaries are short and link to the original; articles are never copied.

If fewer than 5 fresh candidates are found, or every source fails, the page keeps yesterday's data.

## Keys (optional, they only make summaries and picks smarter)
Environment variables `GEMINI_API_KEY` and `ANTHROPIC_API_KEY`, or `%LOCALAPPDATA%\MedusaManager\secrets.json`
(`{"GEMINI_API_KEY": "...", "ANTHROPIC_API_KEY": "..."}`). Keep keys OUT of this folder: it is backed up to Drive and may go on GitHub.
On GitHub they go in Settings > Secrets, never in files.

## Your controls
- `config.json`: sources, weights, limits, provider order, `autopublish` (false = queue for approval).
- `overrides.json` (optional): `{"hide": ["https://url-to-hide"], "pin_lead": "https://url-to-make-lead"}`.
- `logs/last-run.json`: what happened on the last run.
