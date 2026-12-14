"""Read-only classroom audit. Usage: python3 tests/check_layers.py <output-directory>."""
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import sys
import xml.etree.ElementTree as ET
from PIL import Image, ImageChops

SIZE = (1920, 1080)
COUNT = 72
PIXELS = SIZE[0] * SIZE[1]
base = Path(sys.argv[1])
paper = Image.new('RGBA', SIZE, 'white')
actor = Image.new('RGBA', SIZE, '#2476c7')


def validate_xfl(z):
    assert z.read('Shot.xfl').strip() == b'PROXY-CS5'
    root = ET.fromstring(z.read('DOMDocument.xml'))
    assert tuple(int(root.get(k)) for k in ('width', 'height')) == SIZE
    assert float(root.get('frameRate')) == 24
    layers = root.findall('.//{*}DOMLayer')
    assert [l.get('name') for l in layers] == ['前景', '角色绘画', '背景']
    assert layers[1].get('locked') != 'true' and layers[1].get('current') == 'true'
    media = root.findall('.//{*}DOMBitmapItem')
    assert len(media) == 2 * COUNT
    refs = {m.get('name'): 'LIBRARY/' + m.get('href').removeprefix('LIBRARY/') for m in media}
    assert len(refs) == len(set(refs.values())) == len(media)
    assert set(refs.values()) == {n for n in z.namelist() if n.lower().endswith('.png')}
    tracks = []
    for idx, layer in enumerate(layers):
        frames = layer.findall('.//{*}DOMFrame')
        assert sum(int(f.get('duration', '1')) for f in frames) == COUNT
        if idx == 1:
            assert frames[0].get('index', '0') == '0'
            assert all(len(f.find('{*}elements')) == 0 for f in frames)
            continue
        assert layer.get('locked') == 'true'
        assert len(frames) == COUNT
        track = []
        for i, f in enumerate(frames):
            assert int(f.get('index', '0')) == i
            instances = f.findall('.//{*}DOMBitmapInstance')
            assert len(instances) == 1
            name = refs[instances[0].get('libraryItemName')]
            assert name.endswith(f'_{i + 1:04d}.png'), name
            assert ('foreground' if idx == 0 else 'background') in name, name
            track.append(name)
        assert len({z.getinfo(n).CRC for n in track}) == COUNT, 'Repeated frames'
        tracks.append(track)
    assert set(tracks[0] + tracks[1]) == set(refs.values())
    text = z.read('图层说明.txt').decode('utf-8-sig')
    members = [s.strip().split('、') for s in text.splitlines() if s.startswith('　　')]
    assert [len(group) for group in members] == [49, 44], [len(group) for group in members]
    assert len(set(members[0] + members[1])) == 93
    assert '各层完整绘制' in text
    print('XFL OK: 1920×1080, 24 fps, 72 frames, 144 bitmaps; front 49, empty actor, back 44.', flush=True)
    return tracks


def image(z, name, layered):
    with Image.open(BytesIO(z.read(name))) as raw:
        assert raw.format == 'PNG' and raw.size == SIZE, name
        if layered:
            assert 'A' in raw.getbands(), name
        im = raw.convert('RGBA')
    if layered:
        # Suppress rounding artifacts in almost transparent antialiased pixels.
        r, _, b, a = im.split()
        blue = ImageChops.multiply(ImageChops.subtract(b, r), a)
        assert blue.getextrema()[1] < 32, ('Unexpected blue stand-in/guide pixels', name)
        assert a.getextrema()[1] == 255, ('No opaque surface', name)
    return im


def compare(front, back, original):
    merged = Image.alpha_composite(Image.alpha_composite(paper, back), front)
    original = Image.alpha_composite(paper, original)
    r, g, b, _ = ImageChops.difference(merged, original).split()
    hist = ImageChops.lighter(ImageChops.lighter(r, g), b).histogram()
    return (sum(i*n for i, n in enumerate(hist)) / PIXELS, PIXELS - hist[0],
            sum(hist[13:]), max(i for i, n in enumerate(hist) if n))


with ZipFile(base / 'classlayers.zip') as z, ZipFile(base / 'classroom.zip') as ref:
    for archive in (z, ref):
        assert len(archive.namelist()) == len(set(archive.namelist()))
        assert archive.testzip() is None
        assert b'24 fps' in archive.comment
    singles = [f'background_{i:04d}.png' for i in range(1, COUNT+1)]
    assert sorted(ref.namelist()) == singles
    assert len({ref.getinfo(n).CRC for n in singles}) == COUNT
    fronts, backs = validate_xfl(z)
    stats, covered, gaps = [], [], []
    for i, (fn, bn, sn) in enumerate(zip(fronts, backs, singles), 1):
        front, back, single = image(z, fn, True), image(z, bn, True), image(ref, sn, False)
        # Simulate a blue actor filling the drawing plane. Pure white over blue
        # demonstrates white opaque geometry, untouched blue demonstrates space.
        probe = Image.alpha_composite(actor, front)
        white = ImageChops.darker(probe.getchannel('R'), probe.getchannel('B')).histogram()[255]
        clear = front.getchannel('A').histogram()[0]
        assert white > 1000 and clear > 1000, (fn, white, clear)
        assert probe.getchannel('R').histogram()[36] >= clear
        covered.append(white)
        gaps.append(clear)
        stats.append(compare(front, back, single))
        if i in (1, 36, 72):
            print(f'Frame {i}: foreground opaque white={white:,}, clear={clear:,}, '
                  f'mean max-channel difference={stats[-1][0]:.5f}/255', flush=True)
    print('CRC and PNG checks passed. No blue preview detected in 144 layers.')
    print(f'White pixels/frame {min(covered):,}–{max(covered):,}, '
          f'transparent pixels/frame {min(gaps):,}–{max(gaps):,}.')
    worst = max(range(COUNT), key=lambda j: stats[j][0])
    print(f'Composite vs single on white ({COUNT} frames): mean max-channel absolute error '
          f'{sum(s[0] for s in stats)/COUNT:.6f}/255, worst frame {worst+1} '
          f'({stats[worst][0]:.6f}/255), peak {max(s[3] for s in stats)}/255, '
          f'changed pixels {sum(s[1] for s in stats)/(COUNT*PIXELS):.5%}, '
          f'error >12 {sum(s[2] for s in stats)/(COUNT*PIXELS):.5%}.')


def verify_clip(filename, size, start, end, stack):
    with ZipFile(base / filename) as z:
        assert z.testzip() is None
        doc = ET.fromstring(z.read('DOMDocument.xml'))
        tracks = doc.findall('.//{*}DOMLayer')
        assert [t.get('name') for t in tracks] == stack
        refs = set()
        for layer in tracks:
            frames = layer.findall('.//{*}DOMFrame')
            assert sum(int(f.get('duration', '1')) for f in frames) == end - start + 1
            if layer.get('name') == '角色绘画':
                assert not layer.findall('.//{*}DOMBitmapInstance')
                continue
            for i, frame in enumerate(frames):
                assert int(frame.get('index')) == i
                name = 'LIBRARY/' + frame.find('.//{*}DOMBitmapInstance').get('libraryItemName')
                refs.add(name)
                assert name.endswith(f'_{start+i:04d}.png')
                im = Image.open(BytesIO(z.read(name)))
                assert im.size == size and im.mode == 'RGBA'
                if '_item_0003/' in name:
                    assert im.getchannel('A').getbbox() is None
                else:
                    assert im.getchannel('A').getbbox() is not None
                if filename == 'only.zip':
                    assert im.getchannel('R').getextrema()[1] < 80
        assert refs == {p for p in z.namelist() if p.endswith('.png')}
        print(filename, len(refs), 'PNGs OK', stack)


verify_clip('split.zip', (640, 360), 7, 9,
            ['透视辅助线', '讲桌面板 · 0023', '讲桌台面 · 0022', '讲桌桌身 · 0021', '角色绘画', '背景'])
verify_clip('only.zip', (640, 360), 1, 2, ['前景', '角色绘画'])
verify_clip('hidden.zip', (320, 240), 1, 2, ['讲桌桌身 · 0001', '移出画面<&> · 0003', '角色绘画'])
