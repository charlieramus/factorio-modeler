"""Build one icon sheet for the canvas: src/generated/icons.webp and icons.json (id -> [column, row]). Neither is committed.
usage: uv run --with pillow python tools/build_icons.py <Factorio folder> [--no-download]

Icons come from the local game first, then the Factorio wiki by display name. Downloads are cached outside the repo.
The art is copyright Wube Software; see "Icons" in README.md before publishing a build that includes it."""
import io, json, math, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path.home() / '.cache' / 'factorio-modeler-icons'
OUT = ROOT / 'src' / 'generated'
SIZE, API, HOST = 64, 'https://wiki.factorio.com/api.php', 'wiki.factorio.com'
AGENT = {'User-Agent': 'icon-sheet-builder/1.0'}
MAX_BYTES, MAX_SIDE = 2_000_000, 1024

# ids whose wiki file is not simply their display name
WIKI = {
    'battery-mk3-equipment': 'Personal battery MK3', 'capture-robot-rocket': 'Capture bot rocket', 'teslagun': 'Tesla gun',
    'fusion-reactor-equipment': 'Portable fusion reactor', 'fusion-plasma': 'Plasma',
    'fluoroketone-cold': 'Fluoroketone (cold)', 'fluoroketone-hot': 'Fluoroketone (hot)',
    'fluoroketone-cold-barrel': 'Fluoroketone (cold) barrel', 'fluoroketone-hot-barrel': 'Fluoroketone (hot) barrel',
}


def open_png(raw):
    """Decode only what is really a PNG of sane size; everything else is refused."""
    if len(raw) > MAX_BYTES or raw[:8] != b'\x89PNG\r\n\x1a\n': raise ValueError('not a PNG of sane size')
    im = Image.open(io.BytesIO(raw), formats=['PNG'])
    if not (8 <= im.width <= MAX_SIDE * 4 and 8 <= im.height <= MAX_SIDE): raise ValueError(f'odd size {im.size}')
    return im.convert('RGBA')


def square(im):
    """Mipmap strips hold the icon at full size first, then ever smaller copies to its right."""
    s = min(im.width, im.height)
    im = im.crop((0, 0, s, s))
    return im if s == SIZE else im.resize((SIZE, SIZE), Image.LANCZOS)


def get(url, limit=MAX_BYTES):
    if urllib.parse.urlparse(url).hostname != HOST or not url.startswith('https://'): raise ValueError('unexpected address ' + url)
    for last in (False, True):   # one retry: the wiki now and then stalls on a file
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=8) as r: raw = r.read(limit + 1)
            break
        except TimeoutError:
            if last: raise
    if len(raw) > limit: raise ValueError('too large')
    return raw


def wiki_urls(names):
    """Display name -> file address, 50 names to a request."""
    found, names = {}, sorted(set(names))
    for k in range(0, len(names), 50):
        q = {'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|size|mime', 'titles': '|'.join('File:' + n + '.png' for n in names[k:k + 50])}
        for p in json.loads(get(API + '?' + urllib.parse.urlencode(q)))['query']['pages'].values():
            for i in p.get('imageinfo', []):
                if i['mime'] == 'image/png' and i['size'] <= MAX_BYTES: found[p['title'][5:-4]] = i['url']
    return found


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1: sys.exit(__doc__)
    graphics = Path(args[0]) / 'data'
    if not graphics.is_dir(): sys.exit(f'No data folder in {args[0]}')
    want, games = {}, {}
    for game in ('base', 'sa'):
        d = json.loads((ROOT / 'src' / 'data' / f'{game}.json').read_text(encoding='utf8'))
        ids = {i: v['n'] for i, v in d['items'].items() if not v.get('h') and i != 'fluid-unknown'}
        ids.update({i: v['n'] for i, v in d['machines'].items()})
        if game == 'sa': ids.update({'planet:' + i: p['n'] for i, p in d['planets'].items()})
        games[game] = ids; want.update(ids)
    files = {}
    for f in sorted(graphics.glob('*/graphics/icons/**/*.png'), key=lambda f: len(f.parts), reverse=True): files[f.stem] = f   # the shallowest file wins
    icons, source = {}, {}
    for i in want:
        f = files.get(i.split(':')[-1])
        if f: icons[i] = square(open_png(f.read_bytes())); source[i] = 'local'

    name = {i: WIKI.get(i, want[i][:1].upper() + want[i][1:]) for i in want if i not in icons}
    CACHE.mkdir(parents=True, exist_ok=True)
    path = lambda n: CACHE / (urllib.parse.quote(n, safe=' ') + '.png')
    todo = {n for n in name.values() if not path(n).exists()}
    if todo and '--no-download' not in sys.argv:
        def fetch(item):
            n, url = item
            try: raw = get(url); open_png(raw); path(n).write_bytes(raw)
            except Exception as e: print('skipped', n, '-', e)
        with ThreadPoolExecutor(4) as pool: list(pool.map(fetch, wiki_urls(todo).items()))
    for i, n in name.items():
        if path(n).exists(): icons[i] = square(open_png(path(n).read_bytes())); source[i] = 'wiki'

    ids = sorted(icons); cols = math.ceil(math.sqrt(len(ids))); rows = math.ceil(len(ids) / cols)
    sheet, index = Image.new('RGBA', (cols * SIZE, rows * SIZE)), {}
    for k, i in enumerate(ids): index[i] = [k % cols, k // cols]; sheet.paste(icons[i], (k % cols * SIZE, k // cols * SIZE))
    OUT.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / 'icons.webp', quality=90, method=6)
    (OUT / 'icons.json').write_text(json.dumps({'cols': cols, 'rows': rows, 'at': index}, separators=(',', ':')), encoding='utf8')
    for game, g in games.items():
        gone = [i for i in g if i not in icons]
        print(f'{game}: {len(g) - len(gone)} / {len(g)} icons, {sum(source.get(i) == "local" for i in g)} from the game, {sum(source.get(i) == "wiki" for i in g)} from the wiki; missing: {", ".join(gone) or "none"}')
    print(f'icons.webp {(OUT / "icons.webp").stat().st_size / 1024:.0f} KB, {cols} x {rows}')


main()
