"""Forum biçimindeki mesajı arama motorlarının okuyabileceği temiz HTML'e çevirir.

prerender.py kullanır. Tüm girdi önce kaçışlanır; yalnızca aşağıdaki etiketler üretilir.
"""
import html
import re

RICH_TAG_RE = re.compile(r'\[/?(?:u|color|size|font|left|center|right|justify|spoiler)(?:=[^\]]*)?\]')
IMAGE_RE = re.compile(r'!\[([^\]\n]*)\]\((https://[^\s)"]+)\)(?:\{tam\})?')
LINK_RE = re.compile(r'\[([^\]\n]+)\]\((https?://[^\s)"]+|#/[^\s)"]*)\)(?:\{\w+\})?')
LIST_RE = re.compile(r'^(?:[-•]|\d{1,3}\.) (.+)$')
MIN_DESC, MAX_DESC = 60, 155


def _href(url, topic_paths):
    """Uygulama içi (#/…) adresi taranabilir statik adrese çevirir"""
    topic = re.match(r'#/t/(\d+)', url)
    if topic:
        return topic_paths.get(int(topic[1]), '/' + url)
    forum = re.match(r'#/f/([\w-]+)$', url)
    return f'/forum/{forum[1]}/' if forum else '/' + url


def _link(match, topic_paths):
    label, url = match[1], match[2]
    if url.startswith('#'):
        return f'<a href="{_href(url, topic_paths)}">{label}</a>'
    return f'<a href="{url}" rel="nofollow ugc noopener" target="_blank">{label}</a>'


def _inline(text, topic_paths, alt):
    s = IMAGE_RE.sub(lambda m: f'<img src="{m[2]}" alt="{m[1] or alt}" loading="lazy">', text)
    s = LINK_RE.sub(lambda m: _link(m, topic_paths), s)
    s = re.sub(r'`([^`\n]+)`', r'<code>\1</code>', s)
    s = re.sub(r'\*\*([^*\n]+)\*\*', r'<strong>\1</strong>', s)
    return re.sub(r'(^|[^*\w])\*([^*\n]+)\*', r'\1<em>\2</em>', s)


def _table(lines, inline):
    rows = [[inline(c.strip()) for c in line.strip().strip('|').split('|')] for line in lines]
    has_head = len(lines) > 1 and re.fullmatch(r'[\s|:-]+', lines[1])
    head = ''.join(f'<th>{c}</th>' for c in rows[0]) if has_head else ''
    body = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in (rows[2:] if has_head else rows))
    return f'<div class="tbl"><table>{f"<thead><tr>{head}</tr></thead>" if head else ""}<tbody>{body}</tbody></table></div>'


def _kind(line):
    if re.match(r'^#{1,3} ', line):
        return 'head'
    if line.strip() == '---':
        return 'hr'
    if line.startswith('|') and line.rstrip().endswith('|'):
        return 'table'
    if line.startswith('&gt;'):
        return 'quote'
    if LIST_RE.match(line):
        return 'ol' if line[0].isdigit() else 'ul'
    return 'p' if line.strip() else 'blank'


def _block(kind, lines, inline):
    if kind == 'head':
        return ''.join(f'<h2>{inline(re.sub(r"^#{1,3} ", "", x))}</h2>' for x in lines)
    if kind == 'table':
        return _table(lines, inline)
    if kind in ('ul', 'ol'):
        return f'<{kind}>' + ''.join(f'<li>{inline(LIST_RE.match(x)[1])}</li>' for x in lines) + f'</{kind}>'
    if kind == 'quote':
        return '<blockquote>' + '<br>'.join(inline(re.sub(r'^&gt; ?', '', x)) for x in lines) + '</blockquote>'
    if kind == 'p':
        return '<p>' + '<br>'.join(inline(x) for x in lines) + '</p>'
    return '<hr>' if kind == 'hr' else ''


def body_html(body, topic_paths, alt=''):
    """Mesaj gövdesi: başlık, liste, tablo, alıntı, görsel ve site içi bağlantılar"""
    source = RICH_TAG_RE.sub('', html.escape((body or '').replace('\r\n', '\n')))
    safe_alt = html.escape(alt)
    inline = lambda text: _inline(text, topic_paths, safe_alt)  # noqa: E731
    out, group, current = [], [], None
    for line in source.split('\n'):
        kind = _kind(line)
        if kind != current and group:
            out.append(_block(current, group, inline))
            group = []
        current = kind
        group.append(line)
    if group:
        out.append(_block(current, group, inline))
    return '\n'.join(x for x in out if x)


def first_image(body):
    found = IMAGE_RE.search(body or '')
    return found[2] if found else ''


def description(body, strip_markup, fallback):
    """Arama sonucunda görünen özet: başlık/tablo/buton satırı değil, ilk gerçek paragraf"""
    for line in (body or '').split('\n'):
        if re.match(r'^(#|\||>|---|!\[|\*\*FMKOS Prime serisi)', line) or line.count('](') > 1:
            continue
        text = strip_markup(re.sub(r'^(?:[-•]|\d{1,3}\.) ', '', line))
        if len(text) >= MIN_DESC:
            return text if len(text) <= MAX_DESC else text[:MAX_DESC].rsplit(' ', 1)[0] + '…'
    plain = strip_markup(body)
    return (plain[:MAX_DESC].rsplit(' ', 1)[0] + '…') if len(plain) > MAX_DESC else (plain or fallback)
