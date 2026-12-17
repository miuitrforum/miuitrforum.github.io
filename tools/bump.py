"""Her yayından önce çalıştır: JS/CSS dosyalarına içerik özetine göre sürüm ekler.
Böylece tarayıcı eski ve yeni dosyaları asla karıştırmaz (F5 gerekmez)."""
import hashlib, json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
h = lambda p: hashlib.sha1(p.read_bytes()).hexdigest()[:10]
imports = {f"./js/{p.name}": f"./js/{p.name}?v={h(p)}" for p in sorted((root / 'js').glob('*.js'))}
styles = sorted((root / 'css').glob('*.css'))
index = root / 'index.html'
s = index.read_text(encoding='utf8')
block = '<script type="importmap">' + json.dumps({'imports': imports}, ensure_ascii=False) + '</script>'
s = re.sub(r'[ \t]*<script type="importmap">.*?</script>\n?', '', s, flags=re.S)
s = s.replace('  <link rel="stylesheet"', f'  {block}\n  <link rel="stylesheet"', 1)
for css in styles:
    s = re.sub(rf'css/{re.escape(css.name)}(\?v=\w+)?', f'css/{css.name}?v={h(css)}', s)
s = re.sub(r'src="(\./)?js/app\.js(\?v=\w+)?"', f'src="{imports["./js/app.js"]}"', s)
build = hashlib.sha1(json.dumps(imports).encode() + ''.join(map(h, styles)).encode()).hexdigest()[:10]
s = re.sub(r'\s*<meta name="build" content="\w*">', '', s)
s = s.replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n  <meta name="build" content="{build}">', 1)
with open(index, 'w', encoding='utf8', newline='\n') as fh:
    fh.write(s)
print(f'{len(imports)} modül sürümlendi')
