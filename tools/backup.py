"""Forum yedeği: herkese açık tabloları JSON, yüklenen görselleri dosya olarak indirir.

Yalnızca sitedeki herkese açık anahtarı (anon) kullanır; gizli anahtar gerekmez.
Kullanım: python tools/backup.py [çıktı_klasörü]
GitHub Actions bunu ayda bir otomatik çalıştırır (.github/workflows/yedek.yml).
"""
import json
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONFIG = (ROOT / 'js' / 'config.js').read_text(encoding='utf8')
URL = re.search(r"SUPABASE_URL = '([^']+)'", CONFIG).group(1)
KEY = re.search(r"SUPABASE_ANON_KEY = '([^']+)'", CONFIG).group(1)
HEADERS = {'apikey': KEY, 'Authorization': f'Bearer {KEY}'}

# Tablo -> sabit sayfalama için sıralama. Doğum tarihleri, bildirimler ve sohbet gizli olduğundan
# herkese açık anahtarla okunamaz; bu yedekte bulunmaz.
TABLES = {
    'categories': 'id', 'forums': 'id', 'topics': 'id', 'posts': 'id', 'profiles': 'id', 'badges': 'id',
    'likes': 'post_id,user_id', 'follows': 'follower_id,following_id', 'user_badges': 'user_id,badge_id',
}
BUCKETS = ['post-images', 'avatars']
PAGE = 1000


def request(url, data=None):
    body = json.dumps(data).encode() if data is not None else None
    headers = {**HEADERS, **({'Content-Type': 'application/json'} if body else {})}
    with urllib.request.urlopen(urllib.request.Request(url, body, headers), timeout=60) as r:
        return r.read()


def dump_table(name, order):
    """Tablonun tüm satırlarını sabit sırayla 1000'erli sayfalarla çeker"""
    rows, start = [], 0
    while True:
        chunk = json.loads(request(f'{URL}/rest/v1/{name}?select=*&order={order}&offset={start}&limit={PAGE}'))
        rows += chunk
        if len(chunk) < PAGE:
            return rows
        start += PAGE


def list_bucket(bucket, prefix=''):
    """Kovadaki tüm dosya yollarını (alt klasörler dahil) döndürür"""
    items, offset = [], 0
    while True:
        chunk = json.loads(request(f'{URL}/storage/v1/object/list/{bucket}', {'prefix': prefix, 'limit': PAGE, 'offset': offset}))
        items += chunk
        if len(chunk) < PAGE:
            break
        offset += PAGE
    paths = []
    for it in items:
        path = f'{prefix}{it["name"]}'
        paths += list_bucket(bucket, f'{path}/') if it.get('id') is None else [path]
    return paths


def main():
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'yedek')
    (out / 'veri').mkdir(parents=True, exist_ok=True)
    summary = {}
    for t, order in TABLES.items():
        rows = dump_table(t, order)
        (out / 'veri' / f'{t}.json').write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf8')
        summary[t] = len(rows)
    for b in BUCKETS:
        paths = list_bucket(b)
        for p in paths:
            dest = out / 'gorseller' / b / p
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(request(f'{URL}/storage/v1/object/public/{b}/{p}'))
        summary[f'{b} (dosya)'] = len(paths)
    (out / 'ozet.json').write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding='utf8')
    for k, v in summary.items():
        print(f'{k}: {v}')


if __name__ == '__main__':
    main()
