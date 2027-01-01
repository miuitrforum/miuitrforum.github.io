"""Arama motorları için statik sayfalar üretir (SEO).

Site tek sayfalık (#/t/12) çalıştığından Google konuları ayrı sayfa olarak göremez.
Bu betik her konu ve bölüm için gerçek, taranabilir bir HTML sayfası, tüm konuların
arşiv sayfası ve sitemap.xml yazar. Sayfalar ziyaretçiye de görünen gerçek içeriktir
(gizli metin yoktur; Google gizli anahtar kelimeyi cezalandırır).

Kullanım: python tools/prerender.py   (GitHub Actions 6 saatte bir otomatik çalıştırır)
"""
import datetime
import html
import json
import pathlib
import re
import shutil
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from backup import dump_table  # noqa: E402  (aynı anon anahtar ve sayfalama)
from seo_govde import RICH_TAG_RE, body_html, description, first_image  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://miuiforum.tr'
NAME = 'MIUITR Forum'
OUT_DIRS = ['konu', 'forum', 'konular', 'hakkinda', 'gizlilik', 'kurallar', 'iletisim', 'sorumluluk-reddi', 'yardim']
THIN_WORDS = 180  # bu kadar kelimenin altındaki konular arama motoruna kapatılır (zayıf içerik sayılmasın)
MAX_TEXT = 5000  # JSON-LD gövde uzunluğu
MAX_DEVICES = 6  # bir konuda öne çıkarılan cihaz sayısı
MAX_RELATED = 10  # sayfa altında bağlanan gerçek konu sayısı
DEFAULT_IMAGE = f'{SITE}/img/paylasim.jpg'

TR_MAP = str.maketrans('çğıöşüÇĞİÖŞÜ', 'cgiosuCGIOSU')

# Başlıktan cihaz adı yakalama (ör. "Xiaomi 17 Pro Max", "Redmi Note 14 Pro+", "POCO F7")
DEVICE_RE = re.compile(
    r'\b((?:Xiaomi Pad|Redmi Pad|POCO Pad|Redmi Note|Xiaomi|Redmi|POCO|Poco)\s?'
    r'(?:[A-Z]\d{1,2}|\d{1,2})[A-Za-z]?(?:\s(?:Pro\+?|Pro Max|Max|Ultra|Lite|Plus|S|T|Turbo|5G|C|X|GT)\b)*)')


def slugify(text):
    s = text.translate(TR_MAP).lower()
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return s[:70].rstrip('-') or 'konu'


def topic_path(t):
    return f'/konu/{t["id"]}-{slugify(t["title"])}/'


def strip_markup(body):
    """Forum biçiminden düz metin (açıklama ve JSON-LD için)"""
    s = re.sub(r'!\[[^\]]*\]\([^)]*\)(\{tam\})?', ' ', body or '')
    s = re.sub(r'\[([^\]\n]+)\]\([^)\s]+\)(\{\w+\})?', r'\1', s)
    s = re.sub(RICH_TAG_RE, '', s)
    s = re.sub(r'[*~`#>|]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def devices_of(t, text=''):
    found = [m.group(1).strip() for m in DEVICE_RE.finditer(f"{t['title']} {text}")]
    found += [d for d in [(t.get('rom') or {}).get('device', '')] if d]
    out, seen = [], set()
    for d in found:
        d = re.sub(r'\s*\(.*?\)', '', d).strip()
        if d and d.lower() not in seen:
            seen.add(d.lower())
            out.append(d)
    return out[:MAX_DEVICES]


def related_topics(t, visible):
    """Ortak etiketi veya bölümü olan gerçek konular (en çok ortak etiket önce)"""
    tags = set(t.get('tags') or [])
    score = lambda o: 2 * len(tags & set(o.get('tags') or [])) + (o['forum_id'] == t['forum_id'])  # noqa: E731
    near = [o for o in visible if o['id'] != t['id'] and score(o)]
    return sorted(near, key=lambda o: (-score(o), -o['id']))[:MAX_RELATED]


def breadcrumb_ld(items):
    return {'@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': n, 'item': SITE + path} for i, (n, path) in enumerate(items, 1)]}


CSS = """:root{color-scheme:dark}body{margin:0;font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f1115;color:#e7e9ee}
a{color:#ff8a3d}header{background:#151820;border-bottom:1px solid #262b36;padding:12px 16px}header a{color:#fff;text-decoration:none;font-weight:800}
header b{color:#ff6900}main{max-width:920px;margin:0 auto;padding:20px 16px}.crumb{font-size:13px;color:#9aa3b2}.crumb a{color:#9aa3b2}
h1{font-size:26px;line-height:1.3;margin:10px 0}.pfx{display:inline-block;background:#ff6900;color:#fff;border-radius:6px;padding:0 8px;font-size:14px;margin-right:8px;vertical-align:4px}
.meta{color:#9aa3b2;font-size:14px}.post{background:#151820;border:1px solid #262b36;border-radius:12px;padding:16px;margin:14px 0;overflow-wrap:anywhere}
.post .who{font-weight:700;margin-bottom:8px}.post img{max-width:100%;height:auto;border-radius:8px}.cta{display:inline-block;background:#ff6900;color:#fff;border-radius:10px;padding:12px 20px;font-weight:700;text-decoration:none;margin:10px 0}
.chips a,.chips span{display:inline-block;border:1px solid #262b36;border-radius:999px;padding:2px 10px;margin:3px;font-size:13px;color:#c9ced8;text-decoration:none}
h2{font-size:20px;line-height:1.35;margin:22px 0 8px}code{background:#262b36;border-radius:4px;padding:1px 5px}.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #262b36;padding:7px 10px;text-align:left}blockquote{margin:12px 0;padding:8px 14px;border-left:3px solid #ff6900}hr{border:0;border-top:1px solid #262b36}ul.list{padding-left:18px}ul.list li{margin:6px 0}footer{color:#9aa3b2;font-size:13px;text-align:center;padding:30px 16px}"""


def page(title, desc, path, body, ld=None, keywords='', image='', index=True):
    url = SITE + path
    ld_json = json.dumps(ld, ensure_ascii=False).replace('</', '<\\/') if ld else ''
    ld_tag = f'<script type="application/ld+json">{ld_json}</script>' if ld else ''
    kw = f'<meta name="keywords" content="{html.escape(keywords)}">' if keywords else ''
    return f"""<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">{kw}
<link rel="canonical" href="{url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="{NAME}"><meta property="og:locale" content="tr_TR">
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{html.escape(image or DEFAULT_IMAGE)}">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="{'index,follow,max-image-preview:large' if index else 'noindex,follow'}">
<link rel="icon" type="image/png" href="/img/favicon.png?v=2"><link rel="apple-touch-icon" href="/img/logo-180.png?v=2"><meta name="theme-color" content="#12304a">
<style>{CSS}</style>{ld_tag}<script type="module" src="/js/sayac.js"></script><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4466305699687991" crossorigin="anonymous"></script></head>
<body><header><a href="/"><img src="/img/logo-96.webp?v=2" width="34" height="34" alt="" style="border-radius:8px;vertical-align:middle;margin-right:9px"><span>MIUITR</span> <b>Forum</b></a></header><main>{body}</main>
<footer>© {datetime.date.today().year} {NAME}. Tüm hakları saklıdır. · <a href="/konular/">Tüm konular</a> · <a href="/hakkinda/">Hakkında</a> · <a href="/kurallar/">Şartlar ve kurallar</a> · <a href="/gizlilik/">Gizlilik</a> · <a href="/iletisim/">İletişim</a> · <a href="/sorumluluk-reddi/">Sorumluluk reddi</a><br><small>Bağımsız kullanıcı topluluğudur; Xiaomi, Redmi, POCO, MIUI, HyperOS ve mi.com ile resmi bir bağı yoktur. Markalar sahiplerine aittir.</small></footer></body></html>"""


def write(path, content):
    f = ROOT / path.strip('/') / 'index.html'
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(content, encoding='utf8', newline='\n')


def topic_ld(t, forum, posts, plain, devs, path, name, image):
    author = name(t['author_id'])
    posting = {
        '@type': 'DiscussionForumPosting',
        'headline': t['title'][:110], 'text': plain[:MAX_TEXT], 'url': SITE + path,
        'datePublished': t['created_at'], 'dateModified': t.get('last_post_at') or t['created_at'],
        'author': {'@type': 'Person', 'name': author, 'url': f'{SITE}/#/u/{author}'},
        'isPartOf': {'@type': 'WebPage', 'name': forum['name'], 'url': f'{SITE}/forum/{forum["slug"]}/'},
        'keywords': ', '.join((t.get('tags') or []) + devs),
        'interactionStatistic': [
            {'@type': 'InteractionCounter', 'interactionType': 'https://schema.org/CommentAction', 'userInteractionCount': t.get('reply_count') or 0},
            {'@type': 'InteractionCounter', 'interactionType': 'https://schema.org/LikeAction', 'userInteractionCount': t.get('like_count') or 0},
        ],
        'comment': [{'@type': 'Comment', 'text': strip_markup(p['body'])[:1000], 'datePublished': p['created_at'],
                     'author': {'@type': 'Person', 'name': name(p['author_id'])}} for p in posts[1:20]],
    }
    if image:
        posting = {**posting, 'image': image}
    trail = breadcrumb_ld([('Forum', '/'), (forum['name'], f'/forum/{forum["slug"]}/'), (t['title'], path)])
    return {'@context': 'https://schema.org', '@graph': [posting, trail]}


def topic_words(posts):
    return sum(len(strip_markup(p['body']).split()) for p in posts)


def render_topic(t, forum, posts, users, visible, paths):
    first = posts[0]['body'] if posts else ''
    plain = strip_markup(first)
    image = first_image(first)
    devs = devices_of(t, plain)
    desc = description(first, strip_markup, t['title'])
    name = lambda uid: ((users.get(uid) or {}).get('username') or 'Üye') + (' (yapay zekâ destekli editör)' if (users.get(uid) or {}).get('is_editor') else '')  # noqa: E731
    path = topic_path(t)
    spa = f'/#/t/{t["id"]}'
    posts_html = ''.join(
        f'<article class="post" id="m{p["id"]}"><div class="who">{html.escape(name(p["author_id"]))} '
        f'<span class="meta">· <time datetime="{p["created_at"]}">{p["created_at"][:10]}</time></span></div>{body_html(p["body"], paths, t["title"])}</article>'
        for p in posts)
    tags = ''.join(f'<span>#{html.escape(g)}</span>' for g in t.get('tags') or [])
    rel_html = ''.join(f'<li><a href="{paths[o["id"]]}">{html.escape(o["title"])}</a></li>' for o in related_topics(t, visible))
    pfx = f'<span class="pfx">{html.escape(t["prefix"])}</span>' if t.get('prefix') else ''
    body = f"""<nav class="crumb"><a href="/">Forum</a> › <a href="/forum/{forum['slug']}/">{html.escape(forum['name'])}</a></nav>
<h1>{pfx}{html.escape(t['title'])}</h1>
<div class="meta">{html.escape(name(t['author_id']))} · {t['created_at'][:10]} · {t.get('reply_count') or 0} cevap · {t.get('views') or 0} görüntülenme</div>
<a class="cta" href="{spa}">💬 Konuyu forumda aç ve cevap yaz</a>
{posts_html}
{f'<div class="chips">{tags}</div>' if tags else ''}
{f'<h2>İlgili konular</h2><ul class="list">{rel_html}</ul>' if rel_html else ''}
<a class="cta" href="{spa}">Tartışmaya katıl →</a>"""
    keywords = ', '.join(dict.fromkeys((t.get('tags') or []) + devs))
    write(path, page(f'{t["title"]} | {NAME}', desc, path, body, topic_ld(t, forum, posts, plain, devs, path, name, image), keywords, image,
                     index=topic_words(posts) >= THIN_WORDS))


def render_lists(forums, visible):
    for f in forums.values():
        items = sorted((t for t in visible if t['forum_id'] == f['id']), key=lambda t: t.get('last_post_at') or '', reverse=True)
        lis = ''.join(f'<li><a href="{topic_path(t)}">{html.escape(t["title"])}</a></li>' for t in items) or '<li>Henüz konu yok.</li>'
        desc = f.get('description') or f'{f["name"]} bölümü: Xiaomi, Redmi ve POCO için Türkçe konular, ROM ve rehberler.'
        write(f'/forum/{f["slug"]}/', page(f'{f["name"]} | {NAME}', desc, f'/forum/{f["slug"]}/',
              f'<nav class="crumb"><a href="/">Forum</a></nav><h1>{html.escape(f["name"])}</h1><p>{html.escape(desc)}</p>'
              f'<a class="cta" href="/#/f/{f["slug"]}">Bölümü forumda aç</a><ul class="list">{lis}</ul>', index=bool(items)))
    lis = ''.join(f'<li><a href="{topic_path(t)}">{html.escape(t["title"])}</a> <span class="meta">· {html.escape(forums[t["forum_id"]]["name"])}</span></li>'
                  for t in sorted(visible, key=lambda t: t['id'], reverse=True))
    write('/konular/', page(f'Tüm konular | {NAME}', 'MIUITR Forum konu arşivi: Xiaomi, Redmi, POCO stock ROM, global ROM, Türkçe ROM, HyperOS, recovery ve rehberler.',
          '/konular/', f'<h1>Tüm konular</h1><a class="cta" href="/">Foruma git</a><ul class="list">{lis}</ul>'))


# Kurallar, gizlilik vb. metinler tek kaynaktan (js/views.js) okunur; Google bunları ayrı sayfa olarak görür
STATIC_UPDATED = '2027-01-01'
STATIC_PAGES = [  # (adres, başlık, views.js sabiti ya da None, açıklama)
    ('hakkinda', 'Hakkında', None, 'MIUITR Forum nedir, kimler yazar, içerikler nasıl hazırlanır ve denetlenir.'),
    ('kurallar', 'Şartlar ve Kurallar', 'RULES_HTML', 'MIUITR Forum kullanım şartları ve topluluk kuralları.'),
    ('gizlilik', 'Gizlilik Politikası', 'PRIVACY_HTML', 'MIUITR Forum gizlilik politikası: toplanan veriler, çerezler ve reklamlar (KVKK).'),
    ('iletisim', 'Bize Ulaşın', 'CONTACT_HTML', 'MIUITR Forum yönetimine ulaşma, içerik kaldırma ve hesap silme yolları.'),
    ('sorumluluk-reddi', 'Sorumluluk Reddi', 'DISCLAIMER_HTML', 'MIUITR Forum sorumluluk reddi ve marka bildirimi.'),
    ('yardim', 'Yardım', 'HELP_HTML', 'MIUITR Forum kullanımıyla ilgili sık sorulan sorular.'),
]
SPA_LINKS = {'#/rules': '/kurallar/', '#/privacy': '/gizlilik/', '#/contact': '/iletisim/', '#/disclaimer': '/sorumluluk-reddi/', '#/help': '/yardim/'}

ABOUT_HTML = """
<p><b>MIUITR Forum</b>, Xiaomi, Redmi ve POCO telefon kullanan Türkçe konuşan kullanıcıların bir araya geldiği bağımsız bir topluluktur.
Amacımız; HyperOS güncellemeleri, resmî ROM sürümleri, bootloader, recovery, root ve günlük kullanım sorunları hakkında
<b>doğru, denenmiş ve anlaşılır Türkçe bilgi</b> sunmaktır.</p>
<h2>Burada neler bulursunuz?</h2>
<ul class="list">
<li>Adım adım kurulum ve sorun giderme rehberleri (bootloader açma, Mi Flash hataları, açılışta takılma, güncelleme sorunları).</li>
<li>Cihazlara göre kod adları, bölge kodları ve resmî yazılım kaynakları.</li>
<li>Kullanıcıların kendi deneyimlerini paylaştığı tartışma ve soru-cevap konuları.</li>
<li>Telefon ve işlemci karşılaştırma araçları, ADB/Fastboot komut rehberleri.</li>
</ul>
<h2>İçerikler nasıl hazırlanır?</h2>
<p>Rehberler site yönetimi tarafından hazırlanır. Konu seçiminde Türk ve yabancı kullanıcı topluluklarında en çok sorulan
sorular esas alınır; metinler resmî kaynaklarla karşılaştırılarak özgün biçimde yazılır ve araştırma ile yazım sürecinde
yapay zekâ araçlarından yararlanılır. Eskiyen bilgiler güncellenir, hata bildirildiğinde düzeltilir.</p>
<p>Forumda bir dönem kısa cevaplar yazan <b>yapay zekâ destekli editör</b> hesapları adlarının yanında açıkça etiketlidir;
bu hesaplar artık yeni içerik yazmamaktadır.</p>
<p>Güvenliğiniz için ROM ve dosya paylaşımı yalnızca yönetim tarafından yapılır; kaynağı belirsiz dosyalara bağlantı verilmez.
Hukuka aykırı ya da yanıltıcı içerik <a href="/iletisim/">bildirildiğinde</a> incelenir ve kaldırılır.</p>
<h2>Bağımsızlık</h2>
<p>MIUITR Forum bir kullanıcı topluluğudur. Xiaomi, Redmi, POCO, MIUI ve HyperOS markalarıyla resmî bir bağı yoktur ve bu kuruluşlarca
onaylanmaz. Site, giderlerini karşılamak için reklam gösterebilir; reklamlar içeriği ve yönlendirmelerimizi etkilemez.
Ayrıntılar için <a href="/gizlilik/">Gizlilik Politikası</a> ve <a href="/kurallar/">Şartlar ve Kurallar</a> sayfalarına bakabilirsiniz.</p>
"""


def views_html(name):
    """js/views.js içindeki `export const NAME = `...`;` metnini okur, ${...} yer tutucularını çözer."""
    src = (ROOT / 'js' / 'views.js').read_text(encoding='utf8')
    consts = dict(re.findall(r"const (\w+) = '([^']*)';", src))
    body = re.search(r'export const ' + name + r' = `(.*?)`;', src, re.S).group(1)
    body = re.sub(r'\$\{(\w+)\}', lambda m: views_html(m.group(1)) if m.group(1).endswith('_HTML') else consts.get(m.group(1), ''), body)
    for spa, real in SPA_LINKS.items():
        body = body.replace(f'href="{spa}"', f'href="{real}"')
    return re.sub(r'href="#/', 'href="/#/', body).replace('<h3>', '<h2>').replace('</h3>', '</h2>')


def render_static():
    for slug, title, const, desc in STATIC_PAGES:
        html_body = ABOUT_HTML if const is None else views_html(const)
        path = f'/{slug}/'
        write(path, page(f'{title} | {NAME}', desc, path,
                         f'<nav class="crumb"><a href="/">Forum</a></nav><h1>{html.escape(title)}</h1>{html_body}'))


# Başlığı değişen konuların arama motorlarında kayıtlı eski adresleri
OLD_PATHS = {
    16: '/konu/16-fmkos-prime-xiaomi-17-pro-pandora-global-kararli-rom/',
    17: '/konu/17-fmkos-prime-xiaomi-17-pro-max-popsicle-global-kararli-rom/',
    18: '/konu/18-fmkos-prime-xiaomi-17-ultra-nezha-global-kararli-rom/',
}


def write_redirects(paths):
    for topic_id, old in OLD_PATHS.items():
        new = paths.get(topic_id)
        if not new or new == old:
            continue
        write(old, f'<!DOCTYPE html>\n<html lang="tr"><head><meta charset="utf-8"><title>Konu taşındı | {NAME}</title>'
                   f'<link rel="canonical" href="{SITE}{new}"><meta http-equiv="refresh" content="0; url={new}"></head>'
                   f'<body><a href="{new}">Konunun yeni adresi</a></body></html>\n')


def write_sitemap(forums, visible, indexed):
    today = datetime.date.today().isoformat()
    urls = [(f'{SITE}/', today, '1.0'), (f'{SITE}/konular/', today, '0.8')]
    latest = {}  # bölüm tarihi = bölümdeki son hareket (her gün "bugün" yazmak yanıltıcıdır)
    for t in visible:
        day = (t.get('last_post_at') or t['created_at'])[:10]
        latest = {**latest, t['forum_id']: max(day, latest.get(t['forum_id'], ''))}
    # Konusu olmayan bölümler boş sayfadır, haritaya girmez
    urls += [(f'{SITE}/forum/{f["slug"]}/', latest[f['id']], '0.7') for f in forums.values() if f['id'] in latest]
    urls += [(SITE + topic_path(t), (t.get('last_post_at') or t['created_at'])[:10], '0.9' if t.get('pinned') else '0.6') for t in indexed]
    urls += [(f'{SITE}/{slug}/', STATIC_UPDATED, '0.3') for slug, *_ in STATIC_PAGES]
    xml = ''.join(f'<url><loc>{html.escape(u)}</loc><lastmod>{m}</lastmod><priority>{p}</priority></url>\n' for u, m, p in urls)
    (ROOT / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{xml}</urlset>\n',
                                      encoding='utf8', newline='\n')
    return len(urls)


def write_rss(visible, users):
    """Son 30 konunun RSS 2.0 beslemesi (/rss.xml)."""
    from email.utils import format_datetime
    latest = sorted(visible, key=lambda t: t['created_at'], reverse=True)[:30]
    items = ''
    for t in latest:
        when = format_datetime(datetime.datetime.fromisoformat(t['created_at'].replace('Z', '+00:00')))
        who = (users.get(t.get('author_id')) or {}).get('username', '')
        items += (f'<item><title>{html.escape(t["title"])}</title><link>{SITE}{topic_path(t)}</link>'
                  f'<guid>{SITE}{topic_path(t)}</guid><pubDate>{when}</pubDate><dc:creator>{html.escape(who)}</dc:creator></item>\n')
    (ROOT / 'rss.xml').write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>{NAME}</title>'
        f'<link>{SITE}/</link><description>MIUITR Forum son konular</description><language>tr-TR</language>\n{items}</channel></rss>\n',
        encoding='utf8', newline='\n')


def main():
    forums = {f['id']: f for f in dump_table('forums', 'id')}
    topics = dump_table('topics', 'id')
    posts = dump_table('posts', 'id')
    users = {u['id']: u for u in dump_table('profiles', 'id')}
    by_topic = {}
    for p in posts:
        by_topic.setdefault(p['topic_id'], []).append(p)
    for d in OUT_DIRS:
        shutil.rmtree(ROOT / d, ignore_errors=True)  # silinen konular da düşsün
    visible = [t for t in topics if t['forum_id'] in forums]
    paths = {t['id']: topic_path(t) for t in visible}
    for t in visible:
        render_topic(t, forums[t['forum_id']], by_topic.get(t['id'], []), users, visible, paths)
    write_redirects(paths)
    render_lists(forums, visible)
    render_static()
    indexed = [t for t in visible if topic_words(by_topic.get(t['id'], [])) >= THIN_WORDS]
    n = write_sitemap(forums, visible, indexed)
    write_rss(indexed, users)
    print(f'{len(visible)} konu ({len(visible) - len(indexed)} kısa konu dizine kapalı), {len(forums)} bölüm sayfası, sitemap {n} adres')


if __name__ == '__main__':
    main()
