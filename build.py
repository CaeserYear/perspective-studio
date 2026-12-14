from pathlib import Path
import json
base = Path(__file__).resolve().parent
src = base/'src'
legacy = (base/'original.html').read_text()
def part(a,b):
    return legacy[legacy.index(a):legacy.index(b,legacy.index(a))]
core = '\n'.join([part('const add=', 'let state,'),part('const cameraFields=', 'function inputFields'),part('function basis(', 'function tinted'),part('function transform(', 'const faceIndices'),part('function groundAt(', 'function syncPlace'),part('function dl(', 'function png(')])
def read(name):
    return (src/name).read_text()
demo = json.loads((base/'examples'/'放学后_窗边的电脑.json').read_text())
sample = 'const directorSample='+json.dumps(demo,ensure_ascii=False,separators=(',',':'))+';'
script = '\n'.join([core,sample]+[read(f+'.js') for f in ('models','terrain','library','renderer','motion','guides','project','position','catalogue','sculpt','interface','stage','timeline','animate','layers','palette','files','cine','shotmap','shotstrip','shotui','cinecanvas','director','app')])
assert '</script' not in script.lower()
html = read('index.html').replace('/* styles */',read('ui.css')+'\n'+read('world.css')+'\n'+read('palette.css')+'\n'+read('shotstrip.css')+'\n'+read('director.css')).replace('/* studio */',script)
assert '/* studio */' not in html
(base/'perspective-studio.html').write_text(html)
