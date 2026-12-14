"""Validate actual exported, non-overlapping, constant-color PNG sequences."""
from io import BytesIO
import json,sys
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageChops

z=ZipFile(Path(sys.argv[1])/'窗边工作台_AE色组.zip')
assert z.testzip() is None
m=json.loads(z.read('palette.json'))
assert m['width']==1280 and m['height']==720 and m['fps']==24
assert (m['from'],m['to'])==(1,48) and m['layers'][0]['role']=='ink'
assert len(m['layers'])==9 and len(z.namelist())==435
assert 'ADBE Fill' in z.read('导入色组.jsx').decode('utf-8')
layers=m['layers']
counts=[[] for i in layers]
for frame in range(1,49):
    opaque=Image.new('L',(1280,720))
    for i,item in enumerate(layers):
        data=z.read(f"{item['folder']}/{item['prefix']}{frame:04d}.png")
        im=Image.open(BytesIO(data))
        assert im.mode=='RGBA' and im.size==(1280,720)
        a=im.getchannel('A')
        counts[i].append(1280*720-a.histogram()[0])
        if i:
            assert sum(a.histogram()[1:-1])==0
            assert ImageChops.multiply(opaque,a).getbbox() is None
            opaque=ImageChops.lighter(opaque,a)
            rgb=tuple(bytes.fromhex(item['color'][1:]))
            assert all(color[:3]==rgb or color[3]==0 for _,color in im.getcolors(3))
assert min(counts[0])>1000
for i,item in enumerate(layers):
    assert min(counts[i])>0,item['name']
    print(item['name'], 'min / max / frames with pixels', min(counts[i]),max(counts[i]),sum(x>0 for x in counts[i]))
print('OK: 48 × 9 aligned RGBA frames; visibility, pure color and alpha checked.')

