"""Optional CAD interoperability check. Run python checks/dxf.py with ezdxf installed."""
import json
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import ezdxf
from ezdxf.lldxf.encoding import decode_dxf_unicode


def check():
    root = Path(__file__).resolve().parents[1]
    building = {
        "kind": "building", "name": "O‘quv binosi", "id": "2-17",
        "points": [[20, 10], [26, 18], [22, 21], [16, 13]],
        "floors": 3, "height": 10.5,
    }
    project = {"width": 100, "depth": 80}
    plan = {"items": [building]}
    command = (
        "require('./src/exports.js');"
        "process.stdout.write(JeyaExport.dxf(...JSON.parse(require('fs').readFileSync(0,'utf8'))))"
    )
    data = subprocess.check_output(["node", "-e", command], cwd=root,
                                   input=json.dumps([project, plan]).encode())
    with TemporaryDirectory() as directory:
        file = Path(directory) / "rotated.dxf"
        file.write_bytes(data)
        doc = ezdxf.readfile(file)

    assert doc.units == 6  # metres
    audit = doc.audit()
    assert not audit.errors and not audit.fixes, (audit.errors, audit.fixes)
    model = doc.modelspace()
    outer = model.query('LWPOLYLINE[layer=="BUILDING"]').first
    inner = model.query('LWPOLYLINE[layer=="WALL_INNER"]').first
    assert outer.closed and inner.closed
    assert list(outer.get_points("xy")) == [(20, 70), (26, 62), (22, 59), (16, 67)]
    assert list(inner.get_points("xy")) == [(19.96, 69.72), (25.72, 62.04),
                                            (22.04, 59.28), (16.28, 66.96)]
    for layer, values in [("SITE_DIM", [100, 80]), ("BLDG_DIM", [10, 5])]:
        dims = model.query(f'DIMENSION[layer=="{layer}"]')
        assert len(dims) == len(values)
        for dim, expected in zip(dims, values):
            assert math.isclose(dim.get_measurement(), expected, abs_tol=1e-7)
            assert math.isclose(dim.dxf.actual_measurement, expected, abs_tol=1e-7)
            assert any(entity.dxftype() == "TEXT" for entity in dim.virtual_entities())
    for item in [outer, inner, *dims, *model.query('TEXT[layer=="BLDG_LABEL"]')]:
        tags = item.get_xdata("JEYA")
        assert tags[0].value == building["id"]
        assert decode_dxf_unicode(tags[1].value) == building["name"]
        assert tags[2].value == building["floors"]
        assert tags[3].value == building["height"]
    print("PASS DXF audit (0 errors, 0 fixes), metre coordinates, dimensions, offsets and JEYA tags")


if __name__ == "__main__":
    check()
