"""Independent arithmetic checks for JEYA VI. Run python checks/padrc.py.

Only Python's standard library and Node are needed. The frame's four basic
reaction cases are inputs here. This checks the footing idealization, not the
suitability of the site data, the frame itself, or regulatory compliance.
"""
import json
from itertools import product
from math import fsum, isclose, pi, sqrt
from pathlib import Path
import subprocess


def examples():
    js = """
    for (const name of ['architecture','archcheck','engine','design','imports','rules',
      'supervisor','store','revision','frame','mep','engineering','space','resistance',
      'analysis','standards','ground','spectrum','site','padrc'])
      require('./src/'+name+'.js');
    function model(name,groundEdit={},stemEdit={},rcEdit={}){
      const building=JeyaSite.padDemo().cad[1][0],e=building.arch.engineering;
      Object.assign(e.frame,stemEdit);
      Object.assign(e.siteStudy.ground,groundEdit);
      Object.assign(e.siteStudy.rc,rcEdit);
      const {report,ground,rc}=JeyaSite.run(building);
      const actions=Object.fromEntries(Object.entries(report.raw.cases)
        .map(([id,c])=>[id,c.reactions]));
      return {name,actions,params:report.params,frame:report.frame,ground,rc};
    }
    process.stdout.write(JSON.stringify([
      model('Chinor'),
      model('Rectangular, submerged',{width:2.45,length:2.7,depth:1.6,thickness:.49,
        water:.68,liveFactor:.4},{cw:.32,cd:.43}),
      model('Thin, variable bar counts',{width:2.45,length:2.7,depth:1.6,thickness:.32,
        water:.68,liveFactor:.4},{cw:.32,cd:.43},{dia:10,pitch:300,minRatio:.0006,rbt:.92}),
      model('Loss of contact',{width:2,length:2,depth:1.6,thickness:.5,water:2})
    ]));
    """
    return json.loads(subprocess.check_output(
        ["node", "-e", js], cwd=Path(__file__).resolve().parents[1]))


def close(actual, expected, label):
    if actual is None or not isclose(actual, expected, rel_tol=1e-9, abs_tol=1e-8):
        raise AssertionError(f"{label}: {actual} vs {expected}")


def gauss(a, b):
    """Two points integrate all polynomial terms here, up to degree three."""
    half = (b-a)/2
    return [((a+b)/2 + sign*half/sqrt(3), half) for sign in (-1, 1)]


def rectangle(x0, x1, y0, y1):
    for (x, wx), (y, wy) in product(gauss(x0, x1), gauss(y0, y1)):
        yield x, y, wx*wy


def integrate(points, pressure):
    forces = [(x, y, pressure(x, y)*weight) for x, y, weight in points]
    return (fsum(p for x, y, p in forces),
            fsum(y*p for x, y, p in forces),
            fsum(-x*p for x, y, p in forces))


def weight(soil, density, stem):
    """Integrate gravity actions independently over the installed profile."""
    z = fill = 0.
    height = soil["depth"]-soil["thickness"]
    for layer in soil["layers"]:
        end = min(height, z+layer["thickness"])
        split = min(end, max(z, soil["water"]))
        fill += (split-z)*layer["gamma"] + (end-split)*layer["gammaSat"]
        z = end
        if z == height:
            break
    pore = 9.81*max(soil["depth"]-soil["water"], 0)
    area = soil["width"]*soil["length"]
    distributed = fill + density*soil["thickness"] - pore
    return distributed, area*distributed+stem*(density*height-fill)


def punching(net, limits, contour, d):
    """Integrate four non-overlapping overhangs and the contour line stress."""
    a, b = limits
    h, k = contour
    regions = [(-a, -h, -b, b), (h, a, -b, b), (-h, h, -b, -k), (-h, h, k, b)]
    force, mx, my = integrate((p for r in regions for p in rectangle(*r)), net)
    # The contour is centered, so the three equilibrium equations decouple.
    line = [(x, y, w) for x in (-h, h) for y, w in gauss(-k, k)]
    line += [(x, y, w) for y in (-k, k) for x, w in gauss(-h, h)]
    u = fsum(w for x, y, w in line)
    ix = fsum(w*y*y for x, y, w in line)
    iy = fsum(w*x*x for x, y, w in line)
    # kN/m divided by depth in mm equals MPa.
    tau = max(abs(force/u + mx*y/ix - my*x/iy)
              for x, y in product((-h, h), (-k, k))) / d
    return dict(force=force, mx=mx, my=my, tau=tau)


def peak_ratio(ratio, length, depth):
    """Bracket and refine the inclined-section maximum without derivative roots."""
    # Seed the mesh with all capacity transitions, then refine each local
    # peak. This avoids assuming a single maximum for a sign-changing strip.
    cuts = sorted({0., min(.6*depth/1000, length), min(2.5*depth/1000, length), length})
    best = 0.
    for start, end in zip(cuts, cuts[1:]):
        x = [start + (end-start)*i/32 for i in range(33)]
        y = [ratio(c) for c in x]
        best = max(best, max(y))
        for i in range(len(x)):
            if (i and y[i] <= y[i-1]) or (i < 32 and y[i] < y[i+1]):
                continue
            lo, hi = x[max(i-1, 0)], x[min(i+1, 32)]
            for _ in range(44):
                left = (2*lo+hi)/3
                right = (lo+2*hi)/3
                if ratio(left) < ratio(right):
                    lo = left
                else:
                    hi = right
            best = max(best, ratio((lo+hi)/2))
    return best


def strips(net, limits, stem_faces, depths, cfg, fcd, case):
    """Check every face and transverse edge of a one-metre design strip."""
    out = {"inclined": 0., "strut": 0.}
    shear = []
    reported = []
    for axis, key in enumerate("xy"):
        edge = limits[1-axis]
        length = limits[axis]-stem_faces[axis]
        depth = depths[axis]
        moments = []
        for side, cross in product((-1, 1), (-edge, edge)):
            def load(s):
                pos = side*(stem_faces[axis]+s)
                return net(pos, cross) if axis == 0 else net(cross, pos)

            moments.append(fsum(w*s*load(s) for s, w in gauss(0, length)))
            # Find any interior extremum by bisecting the mean pressure
            # between a trial section and the free edge. Integrate from it.
            lo, hi = 0., length
            if load(length/2)*load(length) < 0:
                for _ in range(45):
                    mid = (lo+hi)/2
                    if load((mid+length)/2)*load(length) > 0:
                        hi = mid
                    else:
                        lo = mid
                moments.append(fsum(w*(s-lo)*load(s) for s, w in gauss(lo, length)))
            # The midpoint rule is exact for the linear pressure field.
            def force(c):
                return abs((length-c)*load((length+c)/2))

            def ratio(c):
                scale = 2.5 if c == 0 else max(.6, min(2.5, 1.5*depth/(1000*c)))
                return force(c)/(cfg["rbt"]*depth*scale)

            v = force(min(length, depth/1000))
            shear.append((v/(depth*cfg["shearLimit"]), v))
            out["inclined"] = max(out["inclined"], peak_ratio(ratio, length, depth))
            stress = force(0)/depth
            out["strut"] = max(out["strut"], stress/(.3*fcd*(1-fcd/100)))
            if case["inclinedAxis"] == key.upper():
                assert 0 <= case["critical"] <= length
                reported.append(ratio(case["critical"]))
        out[key+"b"] = max(0, max(moments))
        out[key+"t"] = max(0, -min(moments))
    out["shear"], out["v"] = max(shear)
    close(max(reported), out["inclined"], case["id"]+" critical location")
    return out


def verify_steel(pad, line, soil, cfg, params, frame, depths):
    key = line["key"]
    axis = "xy".index(key[0])
    bottom = key[1] == "b"
    assert line["axis"] == key[0].upper()
    assert line["face"] == ("bottom" if bottom else "top")
    size = (soil["width"], soil["length"])
    stem = (frame["cw"], frame["cd"])
    d, dia, cover = depths[axis], cfg["dia"], cfg["cover"]
    count = line["count"]
    assert isinstance(count, int) and count >= 2
    spacing = (1000*size[1-axis] - 2*cover - dia)/(count-1)
    length = size[axis] - 2*cover/1000
    z = -soil["depth"] + (soil["thickness"]-d/1000 if bottom else d/1000)
    area = pi*(dia/2)**2
    provided = 1000*area/spacing
    mass = length*count*area*7850e-6
    fyd, fcd = params["fyd"], params["fcd"]
    anchor = max((.7*fyd/fcd+11)*dia, 20*dia, 250)
    available = (size[axis]-stem[axis])*500-cover
    bending = {c["id"]: c[key] for c in pad["cases"]}
    moment = max(bending.values())
    if moment:
        close(bending[line["combo"]], moment, "governing combination")

    def resistance(as_mm2):
        tension = as_mm2*fyd
        compression_depth = tension/(1000*fcd)
        return tension*(d-.5*compression_depth)/1e6

    # Solve the force couple numerically, independent of the quadratic root.
    lo, hi = 0., cfg["xiLimit"]*d*1000*fcd/fyd
    assert resistance(hi) >= moment-1e-8
    for _ in range(60):
        mid = (lo+hi)/2
        if resistance(mid) < moment:
            lo = mid
        else:
            hi = mid
    required = max(cfg["minRatio"]*1000*d, hi)
    # Select the first feasible integer count by enumeration, including
    # the full transverse width and the local provided area per metre.
    def enough(n):
        pitch = (1000*size[1-axis]-2*cover-dia)/(n-1)
        return (pitch <= cfg["pitch"]+1e-8 and 1000*area/pitch >= required-1e-8
                and n*area >= required*size[1-axis]-1e-8)

    assert next((n for n in range(2, count+1) if enough(n)), None) == count
    assert spacing-dia >= max(dia, 25 if bottom else 30)-1e-8
    assert provided*fyd/(1000*fcd) <= d*cfg["xiLimit"]+1e-8
    assert available >= anchor-1e-8
    expected = dict(dia=dia, spacing=spacing, length=length, mass=mass, depth=d,
                    z=z, provided=provided, required=required, moment=moment,
                    capacity=resistance(provided), anchor=anchor, available=available)
    for field, value in expected.items():
        close(line[field], value, f"{pad['label']} {key} {field}")
    return count, mass


def check(model):
    frame, params = model["frame"], model["params"]
    ground, rc = model["ground"], model["rc"]
    soil, cfg = ground["config"], rc["config"]
    limits = soil["width"]/2, soil["length"]/2
    faces = frame["cw"]/2, frame["cd"]/2
    depths = [1000*soil["thickness"]-cfg["cover"]-n*cfg["dia"] for n in (.5, 1.5)]
    d = sum(depths)/2
    contour = [a+d/2000 for a in faces]
    for k, value in zip(("dx", "dy", "d", "ux", "uy"), (*depths, d, *(2*c for c in contour))):
        close(rc[k], value, k)
    top, weight_added = weight(soil, params["density"], frame["cw"]*frame["cd"])
    close(ground["addWeight"], weight_added, "effective dead weight")
    a, b = limits
    pts = list(rectangle(-a, a, -b, b))
    area = fsum(w for x, y, w in pts)
    ix = fsum(y*y*w for x, y, w in pts)
    iy = fsum(x*x*w for x, y, w in pts)
    combos = {c["id"]: c for c in params["combos"]}
    assert len(combos) == rc["combinations"]
    service = {p["id"]: p for p in ground["pads"]}
    assert len(rc["pads"]) == len(service) == len(model["actions"]["G"])
    valid = rejected = bars = drawn = 0
    total_mass = 0.
    for pad in rc["pads"]:
        uid, mark = pad["id"], pad["label"]
        assert pad["serviceOK"] == (service[uid]["status"] == "within")
        cases = {c["id"]: c for c in pad["cases"]}
        assert len(cases) == len(pad["cases"]) and cases.keys() == combos.keys()
        for cid, c in cases.items():
            factors = combos[cid]
            rx, ry, rz, tx, ty, _ = [
                fsum(factors[k]*model["actions"][k][uid][i] for k in "GQXY")
                for i in range(6)]
            normal = rz + factors["G"]*weight_added
            mx = tx - soil["depth"]*ry
            my = ty + soil["depth"]*rx

            def gross(x, y):
                return normal/area + mx*y/ix - my*x/iy

            def net(x, y):
                return gross(x, y) - factors["G"]*top

            for got, value in zip(integrate(pts, gross), (normal, mx, my)):
                close(got, value, f"{mark} {cid} equilibrium")
            corners = [gross(x, y) for x, y in product((-a, a), (-b, b))]
            close(c["qmin"], min(corners), f"{mark} {cid} qmin")
            close(c["qmax"], max(corners), f"{mark} {cid} qmax")
            assert c["contact"] == (min(corners) > 0 and rz > 0)
            if not c["contact"]:
                assert not pad["draw"] and not pad["lines"]
                assert all(c[k] is None for k in ("force", "mx", "my", "tau", "punch",
                                                   "shear", "v", "xb", "yb", "xt", "yt",
                                                   "inclined", "strut"))
                rejected += 1
                continue
            expected = punching(net, limits, contour, d)
            expected.update(strips(net, limits, faces, depths, cfg, params["fcd"], c))
            expected["punch"] = expected["tau"]/cfg["rbt"]
            for k, value in expected.items():
                close(c[k], value, f"{mark} {cid} {k}")
            valid += 1
        for k, control in (("punch", "controlP"), ("shear", "controlV"),
                           ("inclined", "controlI"), ("strut", "controlS")):
            if all(c["contact"] for c in cases.values()):
                peak = max(c[k] for c in cases.values())
                close(pad[k], peak, mark+" "+k)
                close(cases[pad[control]][k], peak, mark+" "+control)
            else:
                assert pad[k] is None and pad.get(control) is None
        if not pad["draw"]:
            assert not pad["lines"]
            continue
        assert pad["serviceOK"] and all(pad[k] <= 1 for k in ("punch", "shear", "inclined", "strut"))
        drawn += 1
        assert sorted(line["key"] for line in pad["lines"]) == ["xb", "xt", "yb", "yt"]
        pad_mass = 0.
        for line in pad["lines"]:
            count, mass = verify_steel(pad, line, soil, cfg, params, frame, depths)
            bars += count
            pad_mass += mass
        close(pad["mass"], pad_mass, mark+" mass")
        total_mass += pad_mass
    assert rc["drawn"] == drawn and rc["bars"] == bars
    close(rc["mass"], total_mass, "total steel")
    assert valid > 0 and drawn > 0
    if model["name"] == "Loss of contact":
        assert rejected > 0
    print(f"PASS {model['name']}: {valid} pressure planes, {rejected} rejected cases, "
          f"{drawn} schedules, {bars} bars, {total_mass:.3f} kg")


if __name__ == "__main__":
    for example in examples():
        check(example)
