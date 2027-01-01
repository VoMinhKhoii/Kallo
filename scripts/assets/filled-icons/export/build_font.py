import json
import sys

from fontTools import version
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.pointInsidePen import PointInsidePen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

EM = 2400
GRID = EM // 24
FAMILY = "Kallo Filled"
FONT_EPOCH = 3850070400


def contours(d):
    for part in d.split("M")[1:]:
        recording = RecordingPen()
        parse_path("M" + part, TransformPen(recording, (GRID, 0, 0, -GRID, 0, EM)))
        yield recording


def make_glyph(d):
    pen = TTGlyphPen(None)
    paths = list(contours(d))
    for current in paths:
        x, y = current.value[0][1][0]
        off_vertex = (x, y + 0.125)
        nesting = PointInsidePen(None, off_vertex, evenOdd=True)
        for other in paths:
            if other is not current:
                other.replay(nesting)
        area = AreaPen(None)
        current.replay(area)
        hole = nesting.getResult()
        current.replay(Cu2QuPen(pen, max_err=0.5, reverse_direction=(area.value > 0) != hole))
    return pen.glyph()


def build(data):
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    cmap = {}
    for icon in data["glyphs"]:
        name = icon["name"]
        cmap[icon["code"]] = name
        glyphs[name] = make_glyph(icon["d"])

    builder = FontBuilder(EM, isTTF=True)
    builder.font["head"].created = builder.font["head"].modified = FONT_EPOCH
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics(
        {name: (EM, glyph.xMin) for name, glyph in glyphs.items()}
    )
    builder.setupHorizontalHeader(ascent=EM, descent=0)
    builder.setupNameTable(
        {
            "familyName": FAMILY,
            "styleName": "Regular",
            "fullName": FAMILY,
            "uniqueFontIdentifier": "KalloFilled-" + data["id"],
            "psName": "KalloFilled",
            "version": "Version 1.000",
            "licenseDescription": data["license"],
        }
    )
    builder.setupOS2(
        sTypoAscender=EM, sTypoDescender=0, usWinAscent=EM, usWinDescent=0,
        fsSelection=0xC0, version=4, fsType=0
    )
    builder.setupPost(keepGlyphNames=False)
    builder.save(sys.stdout.buffer)


if __name__ == "__main__":
    if version != "4.53.1":
        sys.exit("Rebuild with fonttools==4.53.1")
    build(json.load(sys.stdin))
