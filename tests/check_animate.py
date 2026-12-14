"""Inspect the embedded XFL and the placement of all imported bitmaps without changing the FLA."""
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as E
from struct import unpack_from,pack_into
from io import BytesIO
import sys
buf=bytearray(Path(sys.argv[1]).read_bytes())
end=buf.rfind(b'PK\x05\x06')
size,start=unpack_from('<II',buf,end+12)
# Animate can retain a stale directory length on incremental save.
print("End of central directory",end,"size",size,"start",start,"difference",size+start-end)
if size+start!=end:
    assert buf[start:start+4]==b'PK\x01\x02'
    pack_into('<I',buf,end+12,end-start)
with ZipFile(BytesIO(buf)) as z:
 print(len(z.namelist()),'entries')
 assert z.testzip() is None
 d=E.fromstring(z.read('DOMDocument.xml'))
 print(d.attrib)
 print('bitmaps', len(d.findall('.//{*}DOMBitmapItem')))
 for l in d.findall('.//{*}DOMLayer'):
    f=l.findall('.//{*}DOMFrame')
    print(l.attrib,len(f),f[0].attrib,f[-1].attrib)
    bitmaps=l.findall('.//{*}DOMBitmapInstance')
    print('instances',len(bitmaps))
    if bitmaps:
        print(E.tostring(f[0],encoding='unicode')[:590])
        assert [b.get('libraryItemName') for b in bitmaps]==[f'background_{i:04d}.png' for i in range(1,97)]
        assert [int(k.get('index','0')) for k in f]==list(range(96))
        assert all(z.getinfo('LIBRARY/'+b.get('libraryItemName')).file_size>1024 for b in bitmaps)
