import json
import re
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

src = Path(__file__).resolve().parent.parent / 'src'
text = ''.join((src / f).read_text(encoding='utf-8') for f in ('ui.js', 'app.js', 'editor.js', 'watch.js'))
words = set(re.findall(r"'([a-z][a-z0-9_]+)'", text))

font = TTFont(sys.argv[1])
cmap = font.getBestCmap()
ligatures = {}
for lookup in font['GSUB'].table.LookupList.Lookup:
    for sub in lookup.SubTable:
        sub = getattr(sub, 'ExtSubTable', sub)
        for first, items in getattr(sub, 'ligatures', {}).items():
            for item in items:
                ligatures[(first, *item.Component)] = item.LigGlyph

found = {}
for word in sorted(words):
    key = tuple(cmap.get(ord(c)) for c in word)
    if key in ligatures:
        found[word] = ligatures[key]

options = Options()
options.layout_features = []
options.glyph_names = True
sub = Subsetter(options)
sub.populate(glyphs=list(found.values()))
sub.subset(font)
font = instantiateVariableFont(font, {'FILL': 0, 'wght': 400, 'GRAD': 0, 'opsz': 24})
glyphs = font.getGlyphSet()
scale = 960 / font['head'].unitsPerEm

out = {}
for word, glyph in found.items():
    pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
    glyphs[glyph].draw(TransformPen(pen, (scale, 0, 0, -scale, 0, 960)))
    out[word] = pen.getCommands()

(src / 'icons.js').write_text('window.ICONS = ' + json.dumps(out, separators=(',', ':')) + ';\n', encoding='utf-8')
print(len(out), 'icons')
