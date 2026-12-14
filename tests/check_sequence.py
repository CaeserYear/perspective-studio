from pathlib import Path
from zipfile import ZipFile
import struct,sys
base=Path(sys.argv[1])
for sample,n in [('classroom',72),('street',96)]:
    with ZipFile(base/(sample+'.zip')) as z:
        assert z.testzip() is None
        assert z.namelist()==[f'background_{i:04d}.png' for i in range(1,n+1)]
        assert len({e.CRC for e in z.infolist()})==n
        assert b'24 fps' in z.comment
        for name in z.namelist():
            data=z.read(name)
            assert data[:8]==bytes.fromhex('89504e470d0a1a0a')
            assert struct.unpack('>II',data[16:24])==(1920,1080)
        print(sample,'passed',n,'unique 1920×1080 frames, 24 fps')
