"""Adds one post to site/data/mywork.json from a GitHub issue form (or --file for local use).
Reads the issue body from env ISSUE_BODY, so nothing from the issue is ever run as a command."""
import argparse, datetime as dt, json, os, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "site" / "data" / "mywork.json"
KINDS = {"Tool news": ("tool", "Tool news", "stack"), "Research note": ("research", "Research", "wave"), "Project update": ("news", "Project update", "graph")}

def fields(body: str) -> dict:
    parts = re.split(r"^###\s+(.+?)\s*$", body.replace("\r", ""), flags=re.M)
    out = {}
    for i in range(1, len(parts) - 1, 2):
        v = parts[i + 1].strip()
        out[parts[i].strip().lower()] = "" if v == "_No response_" else v
    return out

def yt_id(s: str):
    m = re.search(r"(?:youtu\.be/|v=|embed/)([\w-]{11})", s or "")
    return m.group(1) if m else None

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--file")
    a = ap.parse_args()
    body = Path(a.file).read_text(encoding="utf-8") if a.file else os.environ.get("ISSUE_BODY", "")
    f = fields(body)
    title = f.get("title", "").strip()
    if not title:
        print("no title found; nothing added"); return 1
    summary = f.get("one-line summary", "").strip()
    paras = [p.strip() for p in re.split(r"\n\s*\n", f.get("details", "")) if p.strip()][:8]
    kind, cat, art = KINDS.get(f.get("type", ""), KINDS["Project update"])
    link = f.get("link", "").strip()
    link = link if re.match(r"^https?://", link) else ""
    pub = f.get("publish on (optional, yyyy-mm-dd)", "").strip()
    if pub:
        try:
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", pub):
                raise ValueError
            dt.date.fromisoformat(pub)
        except ValueError:
            print(f"'publish on' must be a real date like 2026-05-31, got {pub[:20]!r}; nothing added"); return 1
    now = dt.datetime.now(dt.timezone.utc)
    item = {"id": "w" + now.strftime("%y%m%d%H%M%S"), "section": "mywork", "kind": kind, "cat": cat, "hue": 24, "art": art,
            "read": max(1, round(sum(len(p.split()) for p in paras) / 200) + 1), "featured": f.get("pin as lead story?", "").lower().startswith("yes"),
            "title": title[:140], "blurb": (summary or (paras[0] if paras else title))[:200], "body": paras,
            "source": {"name": "MedusaLabs", "url": link}, "date": (pub or now.date().isoformat())}
    v = yt_id(f.get("video (youtube link, optional)", ""))
    if v:
        item["videos"] = [{"p": "youtube", "id": v}]
    if pub:
        item["publishAt"] = pub + "T06:00:00Z"
    data = json.loads(TARGET.read_text(encoding="utf-8-sig")) if TARGET.exists() else {"items": []}
    items = [i for i in data.get("items", []) if not i.get("sample")]  # first real post retires the placeholders
    if item["featured"]:
        for i in items:
            i["featured"] = False
    items.insert(0, item)
    data.update(items=items, updated=now.isoformat(timespec="seconds"))
    TARGET.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"added: {item['title']} ({'scheduled ' + item['publishAt'] if 'publishAt' in item else 'live on next deploy'})")
    return 0

if __name__ == "__main__":
    sys.exit(main())
