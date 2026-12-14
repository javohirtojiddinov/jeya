"""JEYA VII static checks. Run python checks/stability.py with Node, NumPy and SciPy.

Rebuild Chinor's global frame by strain energy (space.py). Distribute soil springs
over each footing and retain their forces as unknowns in a mixed linear solve.
The JS six-spring reduction, rigid offset matrix, response superposition, contact
moments and interpolation code are not used to obtain the reference numbers.
This is a regression check of the idealization, not geotechnical certification.
"""
import json
import subprocess
from itertools import product
from pathlib import Path

import numpy as np
from scipy import integrate, interpolate, linalg

from padrc import rectangle, weight
from space import assemble, close, combined


def examples():
    js = """
    for(const file of ['architecture','archcheck','engine','design','imports','rules','supervisor',
        'store','revision','frame','mep','engineering','space','resistance','analysis','standards',
        'ground','spectrum','padrc','bearing','stability','working','joint','site'])
      require('./src/'+file+'.js');
    function sample(name,geo={},study={},loads={}){
      const b=JeyaSite.stabilityDemo().cad[1][0],s=b.arch.engineering.siteStudy;
      Object.assign(b.arch.engineering.analysis,loads);
      Object.assign(s.ground,geo);
      Object.assign(s.stability,study);
      const {report,ground,stability,joint}=JeyaSite.run(b);
      const {input,params,frame,raw,combos}=report;
      const {fixed,fixedGround,...results}=stability;
      return {name,input,params,frame,settings:s,ground,results,cases:raw.cases,combos,drawn:joint.drawn};
    }
    process.stdout.write(JSON.stringify([
      sample('Chinor'),
      sample('Submerged, manual',{width:2.45,length:2.7,water:.68,liveFactor:.4},
        {mode:'manual',ks:16500,kh:7250,phi:27.5,friction:17,cohesion:9,soilType:'silty',category:3}),
      sample('Dry, integrated',{width:2.65,length:2.4,water:12,depth:1.8},
        {mode:'auto',phi:31.5,friction:23,cohesion:0,soilType:'sand',category:4}),
      sample('Contact loss',{width:2.3,length:2.3},{mode:'auto',kh:8000},{cx:.2,cy:.12})
    ]));
    """
    return json.loads(subprocess.check_output(
        ["node", "-e", js], cwd=Path(__file__).resolve().parents[1]))


# SHNQ 2.02.01-24, §150 table 12. Only the nodes bounding these examples.
# https://lex.uz/uz/docs/-7480344
table = interpolate.RegularGridInterpolator(([25., 30., 35.], [0., 5., 10.]), np.array([
    [[5.87, 10.66, 20.72], [4.50, 9.17, 17.53], [3.18, 7.65, 14.26]],
    [[12.39, 18.40, 30.14], [9.43, 15.63, 25.34], [6.72, 12.94, 20.68]],
    [[27.50, 33.30, 46.12], [20.58, 27.86, 38.36], [14.63, 22.77, 31.09]],
]))


def soil_data(d):
    soil, cfg = d["settings"]["ground"], d["settings"]["stability"]
    b, l, depth, water = (soil[k] for k in ("width", "length", "depth", "water"))
    layers = soil["layers"]
    bounds = np.cumsum([layer["thickness"] for layer in layers])

    def layer(z):
        return layers[np.searchsorted(bounds, z, side="right")]

    def effective(z):
        return layer(z)["gamma"] if z < water else layer(z)["gammaSat"]-9.81

    def flexibility(z):
        h = z-depth
        return b*l/((b+h)*(l+h)*layer(z)["modulus"]*1000)

    q = integrate.quad(effective, 0, depth, points=[water, *bounds])[0]
    ks = 1/integrate.quad(flexibility, depth, bounds[-1], points=bounds)[0]
    if cfg["mode"] == "manual":
        ks = cfg["ks"]
    kh = cfg["kh"]
    stem = d["frame"]["cw"]*d["frame"]["cd"]
    added = weight(soil, d["params"]["density"], stem)[1]
    preload = added-b*l*q
    gamma = min(layer(depth)["gamma"], effective(depth+max(b, l)-1e-9))
    gc = {"sand": 1., "silty": .9}[cfg["soilType"]]
    gn = {2: 1.2, 3: 1.15, 4: 1.1}[cfg["category"]]
    close([d["ground"]["overburden"], d["ground"]["addWeight"]], [q, added])
    close([d["results"][k] for k in ("ks", "kh", "preload", "gamma", "gammaC", "gammaN")],
          [ks, kh, preload, gamma, gc, gn])
    return ks, kh, preload, q, gamma, gc/gn


def motion(x, y, depth):
    """Rigid displacement of a point at the underside for six unit motions at grade."""
    return np.c_[np.eye(3), np.cross(np.eye(3), [x, y, -depth]).T]


def solve(d, ks, kh, preload):
    model, soil = d["input"], d["settings"]["ground"]
    b, l, depth = (soil[k] for k in ("width", "length", "depth"))
    base, combos = model["cases"], d["params"]["combos"]
    service = dict(id="SLS", G=1, Q=soil["liveFactor"], X=0, Y=0)
    loads = base+[combined(base, c) for c in combos+[service]]
    dead = np.array([float(c["id"] == "G") for c in base]+[c["G"] for c in combos]+[1.])
    dofs, _, K, rhs, recovery = assemble(model, loads)
    supports = [n["id"] for n in model["nodes"] if n["fixed"]]
    assert len(supports) == 11 and len(K) == 198
    # Gauss points integrate the work of linear soil tractions exactly.
    # H maps the frame motions into spring elongations scaled by sqrt(k).
    samples = list(rectangle(-b/2, b/2, -l/2, l/2))
    W = np.sqrt(np.array([[a*kh, a*kh, a*ks] for x, y, a in samples]))
    local = np.vstack([w[:, None]*motion(x, y, depth) for (x, y, _), w in zip(samples, W)])
    underside = np.vstack([w[:, None]*motion(x, y, 0) for (x, y, _), w in zip(samples, W)])
    close(underside.T @ underside, np.diag(d["results"]["k"]))
    H = np.zeros((len(supports)*len(local), len(K)))
    f = rhs.copy()
    for i, uid in enumerate(supports):
        H[i*len(local):(i+1)*len(local), dofs[uid]] = local
        f[dofs[uid][2]] -= dead*preload
    # No fixed DOFs. The second block encodes spring constitutive equations.
    A = np.block([[K, H.T], [H, -np.eye(len(H))]])
    z = linalg.solve(A, np.vstack([f, np.zeros((len(H), len(dead)))]), assume_a="gen")
    u, tension = np.split(z, [len(K)])
    close(H @ u, tension)
    reaction = K @ u-rhs
    close(reaction, f-rhs-H.T @ tension)
    peaks = np.zeros(3)
    assert [c["id"] for c in d["combos"]] == [c["id"] for c in combos]
    for j, case in enumerate([d["cases"][c["id"]] for c in base]+d["combos"]):
        disp = np.vstack([case["displacements"][uid] for uid in dofs])
        err = close(disp, u[:, j].reshape(-1, 6), 1e-12)
        force = close([case["reactions"][uid] for uid in supports],
                      [reaction[dofs[uid], j] for uid in supports])
        member = 0.
        if j < len(base):
            for key, (ix, k, equiv, basis, _, _) in recovery.items():
                end = (k @ u[ix, j]-equiv[:, j]).reshape(4, 3) @ basis.T
                member = max(member, close(case["forces"][key], end.ravel()))
        peaks = np.maximum(peaks, [err, force, member])
    return {uid: u[dofs[uid], len(base):].T for uid in supports}, samples, peaks


def resistance(c, cfg, sizes, q, gamma, factor, normal, shear):
    """Compare both potential loss directions under the static gravity combination."""
    angle = np.degrees(np.arctan2(shear, normal))
    assert shear/normal < np.sin(np.radians(cfg["phi"]))
    coeff = table([cfg["phi"], angle])[0]
    close([c[k] for k in ("delta", "ng", "nq", "nc")], [angle, *coeff])
    capacities = {}
    for axis, (b, l) in zip("XY", (sizes, sizes[::-1])):
        inverse = min(1, b/l) if l <= 5*b else 0
        shape = 1+inverse*np.array([-.25, 1.5, .3])
        terms = coeff*shape*[b*gamma, q, cfg["cohesion"]]
        capacities[axis] = b*l*sum(terms)*factor
    best = min(capacities.values())
    close([c["capacity"], c["bearing"], capacities[c["axis"]]], [best, normal/best, best])
    close([c["bEff"], c["lEff"]], sizes if c["axis"] == "X" else sizes[::-1])


def check(d):
    ks, kh, preload, q, gamma, factor = soil_data(d)
    disp, samples, errors = solve(d, ks, kh, preload)
    cfg, soil = d["settings"]["stability"], d["settings"]["ground"]
    b, l, depth = (soil[k] for k in ("width", "length", "depth"))
    friction = np.tan(np.radians(cfg["friction"]))
    service = {p["id"]: p for p in d["ground"]["pads"]}
    pads = {p["id"]: p for p in d["results"]["pads"]}
    assert disp.keys() == pads.keys() == service.keys()
    corners = [motion(x, y, depth)[2] for x, y in product((-b/2, b/2), (-l/2, l/2))]
    combos = d["params"]["combos"]
    bearing = lost = 0
    for uid, movements in disp.items():
        # Gross pressure equals spring increment plus effective overburden.
        pressures = q-ks*(corners @ movements[-1])
        p, pad = service[uid], pads[uid]
        close([p["qmin"], p["qmax"]], [min(pressures), max(pressures)])
        if cfg["mode"] == "auto":
            close(p["settlement"], -1000*movements[-1, 2])
        assert [c["id"] for c in pad["cases"]] == [c["id"] for c in combos]
        for u, c, load in zip(movements[:-1], pad["cases"], combos):
            # Integrate substrate tractions directly, without translating the
            # frame's reported reaction or reusing its overturning moments.
            forces, moments = np.zeros(3), np.zeros(3)
            for x, y, a in samples:
                force = -a*np.array([kh, kh, ks])*(motion(x, y, depth) @ u)
                force[2] += a*load["G"]*q
                forces += force
                moments += np.cross([x, y, 0], force)
            n, h = forces[2], np.linalg.norm(forces[:2])
            mx, my = moments[:2]
            ex, ey = -my/n, mx/n
            assert n > 0
            close([c[k] for k in ("N", "H", "Mx", "My", "ex", "ey", "edgeX", "edgeY")],
                  [n, h, mx, my, ex, ey, 2*abs(ex)/b, 2*abs(ey)/l])
            contact = min(load["G"]*q-ks*(corners @ u)) > 0
            assert c["contact"] == contact
            if not contact:
                assert c["slide"] is None and c["capacity"] is None and c["bearing"] is None
                assert pad["status"] == "review" and c["issues"]
                lost += 1
                continue
            close(c["slide"], h/(n*friction*factor))
            if load["X"] or load["Y"]:
                assert not c["gravity"] and c["capacity"] is None and c["bearing"] is None
            else:
                assert c["gravity"]
                resistance(c, cfg, [b-2*abs(ex), l-2*abs(ey)], q, gamma, factor, n, h)
                bearing += 1
        for field, suffix in zip(("bearing", "slide", "edgeX", "edgeY"), "BSXY"):
            values = {c["id"]: c[field] for c in pad["cases"] if field != "bearing" or c["gravity"]}
            if None in values.values():
                assert pad[field] is None and pad["control"+suffix] is None
                continue
            close(pad[field], max(values.values()))
            close(values[pad["control"+suffix]], max(values.values()))
    assert bearing == len(pads)
    assert d["results"]["invalid"] == (lost > 0) == (d["name"] == "Contact loss")
    if lost:
        assert d["drawn"] == 0
    print(f"PASS {d['name']}, {len(pads)*len(combos)} cases, {lost} contact losses, "
          f"{bearing} gravity capacities. Max motion, reaction and member errors:",
          *(f"{x:.3e}" for x in errors))


if __name__ == "__main__":
    for example in examples():
        check(example)
