#!/usr/bin/env python3
"""Writes the pages search engines and AI tools read, from the public saree list.

  python3 tools/build_pages.py            # reads the public list, as the website does
  python3 tools/build_pages.py --data f   # reads {"skus": [...], "units": [...]} from a file
  Add --allow-drop when far fewer items or pieces than last time is really true.

Writes saree/<name>-<id>/index.html for every item (made from product.html),
saree/pages.js (item id -> page, and which small photos exist), small WebP copies of the
photos in saree/img/ (needs Pillow; with --data only file: photos are read, so tests stay
off the network), the piece list on each weave page, sitemap.xml,
the piece list in llms.txt, and google-products.xml for Google Merchant Center.
Visitors still get live price and stock: the pages' own scripts refresh them.
Run it again after stock, names or prices change. Same data = no file changes.
"""
import datetime, glob, html, io, json, os, re, shutil, sys, textwrap, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://meensha.in/"
TODAY = datetime.date.today().isoformat()
esc = lambda s: html.escape(str(s if s is not None else ""), quote=True)
path = lambda *p: os.path.join(ROOT, *p)
changed = []


def read(f):
    return open(path(f), encoding="utf-8").read() if os.path.exists(path(f)) else ""


def write(f, text):
    if read(f) == text:
        return
    os.makedirs(os.path.dirname(path(f)), exist_ok=True)
    open(path(f), "w", encoding="utf-8").write(text)
    changed.append(f)


def once(text, old, new):
    assert text.count(old) == 1, f"expected once, found {text.count(old)}: {old[:70]}"
    return text.replace(old, new)


def between(text, a, b, new):
    i = text.index(a) + len(a)
    return text[:i] + new + text[text.index(b, i):]


def ld(data):
    return json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")


def load():
    if "--data" in sys.argv:
        d = json.load(open(sys.argv[sys.argv.index("--data") + 1]))
        return d["skus"], d["units"]
    page = read("product.html")
    base, key = (re.search(rf"const {k} = '([^']+)'", page).group(1) for k in ("SB", "SK"))

    def get(q):
        rows = []
        while True:  # the database returns at most 1,000 rows at a time
            rq = urllib.request.Request(f"{base}/rest/v1/{q}&limit=1000&offset={len(rows)}", headers={"apikey": key, "Authorization": "Bearer " + key})
            part = json.load(urllib.request.urlopen(rq, timeout=30))
            rows += part
            if len(part) < 1000:
                return rows
    return get("public_skus?select=*&order=id"), get("public_units?select=sku_id&status=eq.available&order=id")


# ── names ──
def pretty(s):
    """KALAMKARI -> Kalamkari, for titles; the page itself shows the name as entered."""
    return re.sub(r"[A-Z]{3,}", lambda m: m[0].capitalize(), s or "")


def name(it):
    v = it.get("display_variant")
    return it["name"] + (f" ({v})" if v and v != "-" else "")


def is_dupatta(it):
    return "dupatta" in name(it).lower() or "-DPT" in str(it.get("sku_code")).upper()


def title(it):
    t = pretty(name(it))
    if not re.search("saree|dupatta", t, re.I):
        t += " Dupatta" if is_dupatta(it) else " Saree"
    m = pretty(it.get("display_material") or "").strip("- ")
    return t + (f" in {m}" if m and m.lower() not in t.lower() else "")


def slug(it, have):
    # Once a page exists its address stays, even if the item is renamed.
    tail = it["id"][:8]
    return have.get(tail) or re.sub(r"[^a-z0-9]+", "-", pretty(name(it)).lower()).strip("-") + "-" + tail


# ── data ──
skus, units = load()
skus.sort(key=lambda it: (it.get("sku_code") or "", it["id"]))
have = {os.path.basename(d)[-8:]: os.path.basename(d) for d in glob.glob(path("saree", "*-*")) if os.path.isdir(d)}
was = read("llms.txt").count("](" + SITE + "saree/") if have else 0  # in stock last time
ids = {u["sku_id"] for u in units}
now = sum(1 for it in skus if it["id"] in ids and it["india_available"])
if not skus or not units or "--allow-drop" not in sys.argv and (len(skus) < len(have) * .9 - 1 or now < was * .75 - 1):
    sys.exit(f"Stopped, nothing written: {len(skus)} items ({len(have)} pages now), {now} in stock ({was} last time)."
             + (" If that is right, add --allow-drop." if skus and units else ""))
free = {}
for u in units:
    free[u["sku_id"]] = free.get(u["sku_id"], 0) + 1
weaves = json.loads("{" + re.sub(r"(\w+): \['([^']*)', '([^']*)'\]", r'"\1": ["\2", "\3"]', re.search(r"MSH_WEAVES = \{(.*?)\};", read("shop-nav.js"))[1]) + "}")
# Hindi weave names, by folder (MSH_HINDI in shop-nav.js).
_hindi = dict(re.findall(r"(\w+): '([^']+)'", re.search(r"MSH_HINDI = \{(.*?)\};", read("shop-nav.js"))[1]))
hindi = {weaves[k][0]: v for k, v in _hindi.items()}
text_of = lambda it: " ".join(str(it.get(k) or "") for k in ("name", "display_variant", "display_material", "pattern")).lower()
for it in skus:
    for k in ("name", "display_variant", "display_material"):
        v = re.sub(r"[\x00-\x1f\x7f]+", " ", it.get(k) or "").strip()
        it[k] = "" if v in ("-", "None") and k != "name" else v
    it["slug"], it["free"] = slug(it, have), free.get(it["id"], 0)
    it["weave"] = next((w for k, w in weaves.items() if k in text_of(it)), None)
    it["inr"] = float(it.get("sale_price") or 0) if it["india_available"] else 0
    it["url"] = f"{SITE}saree/{it['slug']}/"
    it["photos"] = it.get("photos") or []
rupees = lambda n: "₹" + re.sub(r"(?<=\d)(?=(\d\d)+\d{3}$)|(?<=\d)(?=\d{3}$)", ",", str(int(n))) + (f"{n % 1:.2f}"[1:] if n % 1 else "")
in_stock = [it for it in skus if it["free"] and it["india_available"]]


# ── small copies of the photos, for lists and search (mshThumb) ──
WIDTHS = (400, 720)


def small_photos(urls):
    """Make the missing copies; return {photo file name: widths on disk}. One bad photo never stops the rest."""
    try:
        from PIL import Image, ImageOps
    except ImportError:
        Image = None
        print("No new small photos: Pillow is not installed for this python.", file=sys.stderr)
    made = {}
    for url in urls:
        file = url.split("?")[0].split("/")[-1]
        out = {w: f"saree/img/{os.path.splitext(file)[0]}-{w}.webp" for w in WIDTHS}
        missing = [w for w in WIDTHS if not os.path.exists(path(out[w]))]
        if missing and Image and ("--data" not in sys.argv or url.startswith("file:")):
            try:
                with urllib.request.urlopen(url, timeout=30) as r:
                    photo = ImageOps.exif_transpose(Image.open(io.BytesIO(r.read()))).convert("RGB")
                os.makedirs(path("saree", "img"), exist_ok=True)
                for w in missing:
                    small = photo.copy()
                    small.thumbnail((w, w * 3))  # never enlarges
                    small.save(path(out[w] + ".part"), "WEBP", quality=55, method=6)
                    os.replace(path(out[w] + ".part"), path(out[w]))
                    changed.append(out[w])
            except Exception as e:
                print(f"Photo skipped, the site uses the original: {file}: {e}", file=sys.stderr)
        have_w = [w for w in WIDTHS if os.path.exists(path(out[w]))]
        if have_w:
            made[file] = have_w
    return made


thumbs = small_photos(sorted({u for it in skus for u in it["photos"]}))
def small(url, width):
    """The local copy of a photo (mshThumb in shop-nav.js), else the original."""
    file = url.split("?")[0].split("/")[-1]
    w = next((w for w in thumbs.get(file, []) if w >= width), None)
    return f"saree/img/{os.path.splitext(file)[0]}-{w}.webp" if w else url


def img_tag(url, width, up, alt, more):
    local = small(url, width)
    if local == url:
        return f'<img src="{esc(url)}" data-full="{esc(url)}" alt="{esc(alt)}"{more}>'
    return f'<img src="{up}{esc(local)}" data-full="{esc(url)}" alt="{esc(alt)}"{more} onerror="this.onerror=null;this.removeAttribute(\'srcset\');this.src=this.dataset.full">'


def sharp(url):
    """Phones with dense screens take the 720 px copy, others the 400 px one."""
    a, b = small(url, 400), small(url, 720)
    return f' srcset="{esc(a)} 400w, {esc(b)} 720w" sizes="(max-width:759px) 80vw, 50vw"' if a != url and b not in (url, a) else ""


# ── one page per item ──
def price_html(it, tag):
    n, m = it["inr"], float(it.get("mrp") or 0)
    el = f'<s class="wv-mrp">{rupees(m)}</s>' if tag == "s" else f'<span class="pd-mrp">{rupees(m)}</span>'
    if not n:
        return "Price on request" if it["india_available"] else "Not available in India"
    return rupees(n) + (el if m > n else "")


def offer(it):
    return {"@type": "Offer", "url": it["url"], "priceCurrency": "INR", "price": f"{it['inr']:.2f}",
            "availability": "https://schema.org/" + ("InStock" if it["free"] else "OutOfStock"),
            "itemCondition": "https://schema.org/NewCondition", "seller": {"@type": "Organization", "name": "Meensha"}}


# The weave text describes the usual fibre, so it is left off pieces made of another.
OTHER_FIBRE = {"kota-doria": "viscose", "mangalgiri": "silk"}


def mini(url):
    """A 240 px copy for the three small tiles, cut from the 400 px one; else that copy or the original."""
    src = small(url, 400)
    out = src.replace("-400.webp", "-240.webp")
    if out != src and not os.path.exists(path(out)):
        try:
            from PIL import Image
            photo = Image.open(path(src)).convert("RGB")
            photo.thumbnail((240, 720))
            photo.save(path(out), "WEBP", quality=45, method=6)
            changed.append(out)
        except ImportError:
            pass
    return out if os.path.exists(path(out)) else src


def tile(x):
    url = (x["photos"] or [""])[0]
    ph = (f'<img src="{esc(mini(url))}" data-full="{esc(url)}" alt="{esc(name(x))}" width="3" height="4" loading="lazy" decoding="async"'
          ' onerror="this.onerror=null;this.src=this.dataset.full">') if url else "<i>Photo coming soon</i>"
    price = f"<b>{rupees(x['inr'])}</b>" if x["inr"] else "<b>Price on request</b>"
    return f'<a href="saree/{x["slug"]}/">{ph}<span>{esc(pretty(name(x)))}</span>{price}</a>'


# ── the story of each weave, and material, design and heritage for each saree ──
# Words and sources: tools/weave_stories.json and tools/saree_lines.json. Every fact there has its source.
stories = json.loads(read("tools/weave_stories.json"))
lines3 = json.loads(read("tools/saree_lines.json"))
news = json.loads(read("tools/weave_news.json"))


def three(it):
    folder, plural = it["weave"] or ("", "")
    story = stories["weaves"].get(folder)
    code = it.get("sku_code") or ""
    fibre = it.get("display_material") or ""
    past = lines3["heritage"].get(code) or (story["heritage_line"] if story else "")
    if story:
        past += f'<br><a href="sarees/{folder}/#making">See how {esc(plural[:-7])} is made</a>'
    rows = [("Material", esc(lines3["material"].get(fibre) or fibre)), ("Design", esc(lines3["design"].get(code))), ("Heritage", past)]
    body = "".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in rows if v)
    return f'<dl class="pd-three">{body}</dl>' if body else ""


def buzz_html(folder):
    """Recent reports about the weave: tools/weave_news.json. Our own title, paper and date; the picture is one of our sarees, never a press photo."""
    about = news.get(folder, {})
    shown = [it for it in skus if it["photos"] and it["weave"]]
    own = list(dict.fromkeys(it["photos"][0] for it in sorted(shown, key=lambda it: it["weave"][0] != folder)))  # a weave with too few photos borrows
    rows = "".join(f'\n    <li><a href="{esc(x["url"])}" target="_blank" rel="noopener nofollow"><i><img src="../../{small(ph, 400)}" alt="" width="400" height="533" loading="lazy" decoding="async"></i>'
                   f'<span class="ws-by">{esc(x["paper"])}<br>{datetime.date.fromisoformat(x["date"]):%-d %b %Y}</span><b>{esc(x["text"])}</b><span class="ws-go">Read the story</span></a></li>'
                   for x, ph in zip(sorted(about.get("items", []), key=lambda x: x["date"], reverse=True), own))
    return f'\n  <h2 id="buzz">Recent buzz on {esc(about.get("about") or stories["weaves"][folder]["name"])}</h2>\n  <ul class="ws-buzz">{rows}\n  </ul>\n  <p class="ws-note">Pictures: pieces from our own collection. The stories open on other websites and are not about Meensha.</p>' if rows else ""


def when_pic(x):
    p = x.get("pic")
    if not p:
        return ""
    credit = (f'{p.get("kind", "Photo")}: <a href="{esc(p["page"])}" target="_blank" rel="noopener nofollow">{esc(p["by"])}</a>, <a href="{esc(p["licence_url"])}" target="_blank" rel="noopener nofollow">{esc(p["licence"])}</a>, cropped'
              if "by" in p else "From our own collection")
    return (f'<figure><img src="../../{p["file"]}" alt="{esc(p["alt"])}" width="600" height="450" loading="lazy" decoding="async">'
            f'<figcaption>{esc(p["alt"])}. {credit}</figcaption></figure>')


def story_html(folder):
    s = stories["weaves"].get(folder)
    if not s:
        return ""
    row = lambda items, f: "".join(f"\n    <li>{f(x)}</li>" for x in items)
    n = iter(range(1, 99))
    pic = lambda x: f'<svg viewBox="0 0 96 72" aria-hidden="true">{stories["pictures"][x["icon"]]}</svg>'
    past = (f'\n  <h2 id="story">The story of {s["name"]}</h2>\n  <ol class="ws-time">' + row(s["timeline"], lambda x: f'<b>{x["when"]}</b>{when_pic(x)}<p>{x["text"]}</p>') + '\n  </ol>') if s["timeline"] else ""
    return ('<div class="ws">' + past + buzz_html(folder) + f'\n  <h2>{s["facts_heading"]}</h2>\n  <ul class="ws-facts">' + row(s["facts"], lambda x: f'<b>{x["title"]}</b> {x["text"]}')
            + '\n  </ul>' + ('\n  <h2>The people</h2>' if s["people"] else "") + "".join(f'\n  <p>{x["text"]}</p>' for x in s["people"])
            + '\n  <h2 id="making">How it is made</h2>\n  <ol class="ws-steps" tabindex="0">' + row(s["steps"], lambda x: f'{pic(x)}<b>{next(n)}. {x["title"]}</b><p>{x["text"]}</p>')
            + f'\n  </ol>\n  <p class="ws-note">{s.get("note") or stories["note"]}</p>'
            + '\n  </div>')


def seen_html(folder):
    seen = stories["weaves"].get(folder, {}).get("seen")
    return f"""<aside class="ws-seen">
    <svg viewBox="0 0 48 44" aria-hidden="true"><rect x="4" y="13" width="40" height="26" rx="4"/><path d="M15 3l9 10 9-10M16 43h16"/><path d="M21 20v12l10-6z"/></svg>
    <div><h2>As seen on</h2><p>{seen["text"]}</p><p class="ws-note">Not a Meensha saree. <a href="{esc(seen["src"])}" target="_blank" rel="noopener nofollow">Read the report</a></p></div>
  </aside>""" if seen else ""


def photo_html(folder):
    """The craft at work, beside the opening words. The credit is part of the photo's free licence."""
    ph = stories["weaves"].get(folder, {}).get("photo")
    return (f'<figure class="wv-pic"><img src="../../craft/{folder}.webp" alt="{esc(ph["alt"])}" width="1000" height="750" fetchpriority="high">'
            f'<figcaption><span>{esc(ph["alt"])}. </span>Photo: <a href="{esc(ph["page"])}" target="_blank" rel="noopener nofollow">{esc(ph["by"])}</a>, <a href="{esc(ph["licence_url"])}" target="_blank" rel="noopener nofollow">{esc(ph["licence"])}</a>, cropped</figcaption></figure>' if ph else "")


def about(it):
    if not it["weave"]:
        return '<section class="wv-copy pd-about"><p><a href="sarees/">Browse all weaves</a></p></section>'
    folder, plural = it["weave"]
    weave = esc(plural[:-7])
    copy = re.search(r'<section class="wv-copy">(.*?)</section>', read(f"sarees/{folder}/index.html"), re.S)[1]
    paras = re.findall(r"<p>.*?</p>", copy, re.S)[:2]
    if OTHER_FIBRE.get(folder, "\n") in text_of(it):
        paras = []
    text = "".join(paras[:1]) + (f'\n<details class="wv-fold"><summary>Read more about {weave}</summary>{paras[1]}</details>' if paras[1:] else "")
    more = [x for x in in_stock if x["weave"] == it["weave"] and x is not it][:6]
    links = "".join(f'<a href="saree/{x["slug"]}/">{esc(pretty(name(x)))}</a>' for x in more[3:])
    return (f'<section class="wv-copy pd-about msh-thread"><h2>About {weave}</h2>\n{text}\n'
            f'<p><a href="sarees/{folder}/">All {esc(plural)}</a></p></section>'
            + (f'<section class="wv-more pd-rel"><h2>More in {weave}</h2><div class="pd-trio">{"".join(map(tile, more[:3]))}</div>'
               + (f'<div class="wv-links">{links}</div>' if links else "") + '</section>' if more else ""))


def own_words(it):
    """What sets this saree apart, for search results: the admin description, else its design line."""
    said = it.get("description") or re.sub(r"<[^>]+>", "", lines3["design"].get(it.get("sku_code") or "") or "")
    return " ".join(f"{title(it)}: {said or 'photos, price and availability.'} Order online or on WhatsApp from Meensha.".split())


def item_page(it):
    nm, t, ph = name(it), title(it), it["photos"]
    alt = nm + (f" – {it['display_material']}" if it.get("display_material") else "")
    full = own_words(it)
    desc = textwrap.shorten(full, 155, placeholder="…")
    trail = [("Home", ""), ("Sarees", "sarees/")] + ([(it["weave"][1], f"sarees/{it['weave'][0]}/")] if it["weave"] else []) + [(nm, f"saree/{it['slug']}/")]
    prod = {"@context": "https://schema.org", "@type": "Product", "name": nm, "sku": it.get("sku_code") or it["id"][:8], "description": full,
            "brand": {"@type": "Brand", "name": "Meensha"}}
    if ph:
        prod["image"] = ph
    if it.get("display_material"):
        prod["material"] = it["display_material"]
    if it["inr"]:
        prod["offers"] = offer(it)
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(trail)]}
    tags = it.get("tags") or []
    note = next((x[5:] for x in tags if x.startswith("note:")), "") or "Image generated by AI. Each piece is handmade by craftsmen, so the actual saree will differ."
    strip = "".join(img_tag(p, 400, "", f"{alt} — photo {i + 1}", f' loading="lazy" data-src="{esc(p)}"') for i, p in enumerate(ph)) if len(ph) > 1 else ""
    big = img_tag(ph[0], 720, "", alt, ' id="pd-img" fetchpriority="high"' + sharp(ph[0])) if ph else ""
    main = f'<a class="pd-zoom" href="{esc(ph[0])}" aria-label="Open the whole photo">{big}</a>' if ph else ""
    buy = it["free"] and it["inr"]
    sku = it.get("sku_code") or it["id"][:8]
    ask = urllib.parse.quote(f"Hi Meensha! Interested in: {nm} — {sku}\nCould you share details?", safe="-_.!~*'()")
    views = ('<div class="pd-views msh-glass" role="group" aria-label="Photo view"><button type="button" aria-pressed="false">Whole saree</button>'
             '<button type="button" aria-pressed="true">Close up</button></div>') if ph else ""
    kind = f'<p class="pd-weave"><b lang="hi">{hindi[it["weave"][0]]}</b> {esc(it["weave"][1][:-7])}</p>' if it["weave"] else ""
    body = f"""<div class="pd">
      <div>
        <div class="pd-stage"><i class="msh-selv" aria-hidden="true"></i><div class="pd-main msh-closer msh-sheen">{main or '<span>Photo coming soon</span>'}</div>{views}</div>
        {f'<div class="pd-thumbs">{strip}</div>' if strip else ''}
      </div>
      <div>
        <div class="pd-bar msh-buybar msh-glass">
          {kind}
          <h1>{esc(nm)}</h1>
          <p class="pd-price">{price_html(it, 'span')}</p>
          {'' if it["free"] else '<p class="pd-sold">Sold out — ask us about similar pieces</p>'}
          <div class="pd-btns">
            {f'<a class="pd-btn primary" rel="nofollow" href="./?buy={it["id"]}">Add to Cart</a>' if buy else ''}
            <a class="pd-btn" href="https://wa.me/918709525218?text={ask}" target="_blank" rel="noopener">Ask on WhatsApp</a>
          </div>
          {f'<p class="pd-note"><strong>Pre-book.</strong> {esc(note)}</p>' if 'prebook' in tags else ''}
        </div>
        {f'<p class="pd-desc">{esc(it["description"])}</p>' if it.get("description") else ''}
        {three(it)}
      </div>
    </div>"""
    p = read("product.html")
    p = once(p, '<meta charset="UTF-8">', '<meta charset="UTF-8">\n<!-- Made by tools/build_pages.py from product.html: edit those, not this file. -->\n<base href="../../">')
    head = t if len(t) <= 55 else t.split(" in ")[0]  # search results cut long titles
    p = once(p, "<title>Saree — Meensha</title>", f"<title>{esc(head)} | Meensha</title>")
    p = once(p, '<meta name="description" content="Handloom and heritage sarees from Meensha, sourced weaver-direct.">',
             f'<meta name="description" content="{esc(desc)}">\n<link rel="canonical" href="{it["url"]}">\n<meta property="og:url" content="{it["url"]}">\n<meta property="og:description" content="{esc(desc)}">')
    p = once(p, '<meta property="og:title" content="Saree — Meensha">', f'<meta property="og:title" content="{esc(head)} | Meensha">')
    if ph:
        p = once(p, 'content="https://meensha.in/og-image.jpg"', f'content="{esc(ph[0])}"')
    p = once(p, "</head>", f'<script type="application/ld+json" id="pd-ld">{ld([prod, crumbs])}</script>\n</head>')
    p = once(p, "<body>", f'<body data-id="{it["id"]}">')
    weave = f'<a href="sarees/{it["weave"][0]}/">{it["weave"][1]}</a> › ' if it["weave"] else ""
    p = once(p, '<span id="pd-crumb">Saree</span>', f'{weave}<span id="pd-crumb">{esc(nm)}</span>')
    p = once(p, '<p class="wv-empty">Loading…</p></div>', body + "</div>\n  " + about(it))
    return p


for it in skus:
    write(f"saree/{it['slug']}/index.html", item_page(it))
for tail, d in have.items():  # items no longer on the public list
    if d not in {it["slug"] for it in skus}:
        shutil.rmtree(path("saree", d))
        changed.append(f"saree/{d}/ removed")


write("saree/pages.js", "// Made by tools/build_pages.py: each item's own page. Newer items fall back to product.html.\n"
      "window.MSH_THUMBS = " + json.dumps(thumbs, sort_keys=True, separators=(",", ":")) + ";\n"
      "window.MSH_ITEMS = " + json.dumps({it["id"]: it["slug"] for it in sorted(skus, key=lambda x: x["id"])}, indent=0) + ";\n"
      "window.mshItem = id => window.MSH_ITEMS[id] ? `saree/${window.MSH_ITEMS[id]}/` : `product.html?id=${encodeURIComponent(id)}`;\n")


# ── weave pages: the pieces, already in the page ──
def card(i, it):
    alt = name(it) + (f" – {it['display_material']}" if it.get("display_material") else "")
    load = ' fetchpriority="high"' if i < 2 else ' loading="lazy"'
    img = img_tag(it["photos"][0], 400, "../../", alt, f' width="400" height="533"{load} decoding="async"') if it["photos"] else "<span>Photo coming soon</span>"
    btn = f'<a class="wv-btn" href="../../?buy={it["id"]}" rel="nofollow">Add to Cart</a>' if it["inr"] else '<a class="wv-btn" href="https://wa.me/918709525218" target="_blank" rel="noopener">Ask on WhatsApp</a>'
    return (f'<div class="wv-item"><a href="../../saree/{it["slug"]}/"><div class="wv-img">{img}</div><div class="wv-nm">{esc(name(it))}</div>'
            f'<div class="wv-fab">{esc(it.get("display_material"))}</div><div class="wv-pr">{price_html(it, "s")}</div></a>{btn}</div>')


for folder, _ in weaves.values():
    f = f"sarees/{folder}/index.html"
    p = read(f)
    term = re.search(r'data-term="([^"]*)"', p)[1].lower()
    items = [it for it in in_stock if term in text_of(it)]  # same rule as weave.js
    p = between(p, "<!--pieces-->", "<!--/pieces-->", "".join(card(i, it) for i, it in enumerate(items)) or '<p class="wv-empty">Nothing in stock right now. <a href="https://wa.me/918709525218">Message us on WhatsApp</a> and we\'ll source one for you.</p>')
    listing = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": it["url"], "name": name(it)} for i, it in enumerate(items)]}
    p = between(p, '<script type="application/ld+json" id="wv-ld">', "</script>", ld(listing) if items else "{}")
    # the large Hindi name above the English heading, and the craft text folded after its first paragraph
    p = re.sub(r'(?:<p class="wv-hi"[^>]*>[^<]*</p>\s*)?<h1>', lambda m: f'<p class="wv-hi" lang="hi" aria-hidden="true">{hindi[folder]}</p>\n  <h1>', p)
    copy = re.search(r'<section class="wv-copy">(.*?)</section>', p, re.S)[1]
    flat = re.sub(r'<details class="wv-fold"><summary>[^<]*</summary>\n|\n</details>', "", copy)
    first = flat.index("</p>") + 4
    if "<p>" in flat[first:]:
        flat = (flat[:first] + f'\n<details class="wv-fold"><summary>Read more about {esc(re.search(r"<h1>(.*?) Sarees</h1>", p)[1])}</summary>'
                + flat[first:].rstrip() + "\n</details>\n  ")
    p = p.replace(copy, flat)
    p = between(p, "<!--story-->", "<!--/story-->", story_html(folder))
    p = between(p, "<!--seen-->", "<!--/seen-->", seen_html(folder))
    p = between(p, "<!--photo-->", "<!--/photo-->", photo_html(folder))
    share = next((it["photos"][0] for it in items if it["photos"]), None)
    if share:  # shared links show a saree of this weave
        p = between(p, '<meta property="og:image" content="', '"', esc(share))
    write(f, p)

# ── all weaves: one photo of a real piece each ──
def cover(url, folder):
    """A very small 3:4 copy in the weave's own folder, cut from the 400 px copy; else that copy or the original."""
    src = small(url, 400)
    out = f"{folder}/{os.path.splitext(url.split('?')[0].split('/')[-1])[0]}.webp"
    if src != url:
        try:
            from PIL import Image, ImageOps
            data = io.BytesIO()
            ImageOps.fit(Image.open(path(src)).convert("RGB"), (168, 224)).save(data, "WEBP", quality=16, method=6)
            f = path("sarees", out)
            if not os.path.exists(f) or open(f, "rb").read() != data.getvalue():
                open(f, "wb").write(data.getvalue())
                changed.append("sarees/" + out)
        except ImportError:
            pass
    return out if os.path.exists(path("sarees", out)) else src if src == url else "../" + src


p = read("sarees/index.html")
picks, used = {}, set()
for folder, _ in weaves.values():  # MSH_WEAVES order: the narrower name (khaddi) chooses before the wider one
    term = re.search(r'data-term="([^"]*)"', read(f"sarees/{folder}/index.html"))[1].lower()
    # A piece of this weave: in stock and a saree before anything else; never a Pre-book (AI) picture.
    own = sorted((it for it in skus if term in text_of(it) and it["photos"] and "prebook" not in (it.get("tags") or [])),
                 key=lambda it: (not it["weave"] or it["weave"][0] != folder, it not in in_stock, is_dupatta(it)))
    it = next((x for x in own if x["photos"][0] not in used), own[0] if own else None)
    if it:
        picks[folder] = it
        used.add(it["photos"][0])
tiles = []
for i, (folder, plural) in enumerate(sorted(weaves.values())):
    img = ""
    it = picks.get(folder)
    if it:
        url = it["photos"][0]
        src = cover(url, folder)
        back = f' data-full="{esc(url)}" onerror="this.onerror=null;this.src=this.dataset.full"' if src != url else ""
        load = "" if i < 6 else ' loading="lazy"'
        img = f'<img src="{esc(src)}" alt="{esc(name(it))}" width="168" height="224"{load} decoding="async"{back}>'
    tiles.append(f'<a class="wv-weave" href="{folder}/"><div class="msh-themed">{img or "<span>Photo coming soon</span>"}</div><h2><b lang="hi">{hindi[folder]}</b> {esc(plural[:-7])}</h2></a>')
grid = "".join(tiles)
p = between(p, "<!--weaves-->", "<!--/weaves-->", grid)
# one folded line about each weave: the first paragraph of its own page
folds = ""
for folder, plural in sorted(weaves.values()):
    first = re.search(r'<section class="wv-copy">.*?<p>(.*?)</p>', read(f"sarees/{folder}/index.html"), re.S)[1]
    folds += f'<details class="wv-fold"><summary><b>{esc(plural[:-7])}</b><span>{first}</span></summary><p>{first}</p><p><a href="{folder}/">All {esc(plural)}</a></p></details>\n'
p = between(p, "<!--about-->", "<!--/about-->", folds)
write("sarees/index.html", p)
for f in glob.glob(path("sarees", "*", "*.webp")):
    if f'"{os.path.relpath(f, path("sarees"))}"' not in grid:
        os.remove(f)
        changed.append(os.path.relpath(f, ROOT) + " removed")

# ── llms.txt ──
lines = [f"- [{title(it)}]({it['url']}): " + (rupees(it["inr"]) if it["inr"] else "price on request") for it in in_stock]
head = read("llms.txt").split("\n## Pieces in stock")[0].rstrip("\n")
write("llms.txt", head + "\n\n## Pieces in stock\nPrices in Indian rupees. The page shows today's price and stock.\n" + "\n".join(lines) + "\n")

# ── Google Merchant Center: in stock, priced, photographed; no Pre-book pieces (AI images) ──
feed = []
for it in in_stock:
    if not it["inr"] or not it["photos"] or "prebook" in (it.get("tags") or []):
        continue
    g = [("id", it["id"]), ("title", title(it)), ("description", own_words(it)), ("link", it["url"]), ("image_link", it["photos"][0])]
    g += [("additional_image_link", p) for p in it["photos"][1:10]]
    g += [("availability", "in_stock"), ("price", f"{it['inr']:.2f} INR"), ("brand", "Meensha"), ("condition", "new"), ("identifier_exists", "no"),
          ("google_product_category", "177" if is_dupatta(it) else "8248"), ("gender", "female"), ("age_group", "adult")]
    if it.get("display_material"):
        g.append(("material", it["display_material"]))
    feed.append("<item>" + "".join(f"<g:{k}>{esc(v)}</g:{k}>" for k, v in g) + "</item>")
write("google-products.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Meensha</title>'
      f"<link>{SITE}</link><description>Meensha sarees in stock</description>\n" + "\n".join(feed) + "\n</channel></rss>\n")

# ── sitemap: a page's date moves only when the page itself changed ──
dates = dict(re.findall(r"<loc>([^<]+)</loc><lastmod>([^<]+)</lastmod>", read("sitemap.xml")))
main = [u for u in dates if "/saree/" not in u]
rows = []
for u in main + [it["url"] for it in skus]:
    f = u[len(SITE):]
    f += "index.html" if not f or f.endswith("/") else ""
    rows.append(f"  <url><loc>{u}</loc><lastmod>{TODAY if f in changed or u not in dates else dates[u]}</lastmod></url>")
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n")
print(f"{len(skus)} item pages, {len(in_stock)} in stock, {len(feed)} in the Google file; {len(changed)} files changed")
