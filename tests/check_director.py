"""Validate the camera sample's real sequence and depth-separated Animate export."""
import json
import sys
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from PIL import Image, ImageChops

base=Path(sys.argv[1])
project=json.loads((base/'放学后_窗边的电脑.json').read_text())
assert project['fps']==24 and project['length']==132
assert sum(bool(o.get('foreground')) for o in project['objects'])==52
assert project['layerOptions']['depth']
W,H=project['res']
paper=Image.new('RGBA',(W,H),'white')
with ZipFile(base/'放学后_分层.zip') as z,ZipFile(base/'demo.zip') as single:
    assert z.testzip() is None and single.testzip() is None
    assert z.read('Shot.xfl').strip()==b'PROXY-CS5'
    root=ET.fromstring(z.read('DOMDocument.xml'))
    assert int(root.get('width'))==W==1280 and int(root.get('height'))==H==720 and float(root.get('frameRate'))==24
    layers=root.findall('.//{*}DOMLayer')
    assert [l.get('name') for l in layers]==['前景','角色绘画','背景']
    refs={item.get('name'):'LIBRARY/'+item.get('href').removeprefix('LIBRARY/') for item in root.findall('.//{*}DOMBitmapItem')}
    assert len(refs)==264 and set(refs.values())=={p for p in z.namelist() if p.endswith('.png')}
    tracks=[]
    for i,l in enumerate(layers):
        frames=l.findall('.//{*}DOMFrame')
        assert sum(int(f.get('duration',1)) for f in frames)==132
        if i==1:
            assert l.get('locked')!='true' and not l.findall('.//{*}DOMBitmapInstance')
            continue
        assert l.get('locked')=='true'
        track=[]
        for j,f in enumerate(frames):
            assert int(f.get('index',0))==j
            data=refs[f.find('.//{*}DOMBitmapInstance').get('libraryItemName')]
            assert data.endswith(f'_{j+1:04d}.png')
            track.append(data)
        assert len(track)==132
        tracks.append(track)
    crcs=[]
    worst=0
    for f in range(1,133):
        name=f'background_{f:04d}.png'
        crcs.append(single.getinfo(name).CRC)
        main=Image.open(BytesIO(single.read(name))).convert('RGBA')
        front,back=[Image.open(BytesIO(z.read(t[f-1]))).convert('RGBA') for t in tracks]
        assert front.size==back.size==main.size==(W,H)
        merged=Image.alpha_composite(Image.alpha_composite(paper,back),front)
        r,g,b,a=ImageChops.difference(main,merged).split()
        avg=sum(i*n for i,n in enumerate(ImageChops.lighter(ImageChops.lighter(r,g),b).histogram()))/(W*H)
        worst=max(worst,avg)
        assert avg<1,(f,avg)
        if f==1:
            assert front.getchannel('A').getextrema()==(0,255)
    for a,b in [(1,6),(74,85),(86,88),(124,132)]:
        assert len(set(crcs[a-1:b]))==1
    assert crcs[84]!=crcs[85]
    print('Verified 132 frames, 264 depth-separated bitmaps, editable actor layer and hard cut at F86. Worst frame mean difference:',worst)

