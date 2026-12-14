"""Numerical regression for JEYA V. Run python checks/site.py with Node, NumPy and SciPy.

Use Chinor's exported centreline geometry, loads and masses, but an independent
frame assembly (space.py), a full generalized eigenproblem, oscillator covariance
for CQC, and numerical quadrature for soil and pad checks. This checks consistency
of the implementation. It cannot establish site inputs or code compliance.
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy import integrate, linalg

from space import close, combined, reference


def examples():
    js = """
    for(const file of ['architecture','archcheck','engine','design','imports','rules','supervisor',
      'store','revision','frame','mep','engineering','space','resistance','analysis','spectrum','ground'])
      require('./src/'+file+'.js');
    const r=JeyaAnalysis.run(JeyaEngineering.demo().cad[1][0]);
    const spectra=[{}, {method:'SRSS'}, {count:4,damping:.08,target:.99,
      points:[[0,.1],[.2,.5],[.36,.35],[1,.12],[5,.04]]}]
      .map(o=>JeyaSpectrum.run(r,{...JeyaSpectrum.defaults(),...o}));
    const ground=[{}, {width:2.25,length:2.45,water:.65,liveFactor:.65,thickness:.45,
      layers:[
        {name:'A',thickness:1,gamma:17,gammaSat:19,modulus:12,bearing:115},
        {name:'B',thickness:3,gamma:18,gammaSat:20,modulus:18,bearing:180},
        {name:'C',thickness:8,gamma:19,gammaSat:21,modulus:32,bearing:245}
      ]}].map(o=>JeyaGround.run(r,{...JeyaGround.defaults(),...o}));
    process.stdout.write(JSON.stringify({model:r.input,spectra,ground}));
    """
    return json.loads(subprocess.check_output(
        ["node", "-e", js], cwd=Path(__file__).resolve().parents[1]))


def correlation(omega, damping):
    """CQC from stationary covariance of oscillators under common white noise.

    This avoids copying the closed-form frequency-ratio calculation.
    https://nehrpsearch.nist.gov/static/files/NSF/PB97159552.pdf#page=100
    """
    size = len(omega)
    a = np.block([[np.zeros((size, size)), np.eye(size)],
                  [-np.diag(omega**2), np.diag(-2*damping*omega)]])
    b = np.repeat([0., 1.], size)
    cov = linalg.solve_continuous_lyapunov(a, -np.outer(b, b))[:size, :size]
    sd = np.sqrt(np.diag(cov))
    return cov / np.outer(sd, sd)


def spectrum_check(model, result, stiffness):
    cfg = result["config"]
    free = [n for n in model["nodes"] if not n["fixed"]]
    fixed = [n["id"] for n in model["nodes"] if n["fixed"]]
    masses = np.array([model["masses"][n["id"]] for n in free])
    mass = np.kron(masses, [1., 1., 0., 0., 0., 0.])
    count = min(cfg["count"], 2*len(free))
    assert len(result["modes"]) == count
    # Solve M phi = K phi / omega^2, keeping even the massless DOFs.
    # eigh normalizes with respect to K, so convert to unit modal mass.
    reciprocal, basis = linalg.eigh(np.diag(mass), stiffness)
    omega = 1 / np.sqrt(reciprocal[::-1][:count])
    modes = basis[:, ::-1][:, :count]*omega
    close(modes.T @ (modes*mass[:, None]), np.eye(count))
    periods = 2*np.pi/omega
    ts, acc = np.transpose(cfg["points"])
    assert ts[0] <= periods.min() <= periods.max() <= ts[-1]
    sa = np.interp(periods, ts, acc)
    close([[v["period"], v["sa"]] for v in result["modes"]], np.c_[periods, sa], 1e-10)
    rho = (correlation(omega, cfg["damping"]) if cfg["method"] == "CQC" else np.eye(count))

    def peak(signed):
        return np.sqrt(np.einsum('...i,ij,...j->...', signed, rho, signed))

    # Reconstruct all signed support responses under independent unit mode loads.
    modal_loads = []
    for shape in modes.T:
        loads = (mass*shape).reshape(-1, 6)
        modal_loads.append({"nodal": {n["id"]: q for n, q in zip(free, loads)}, "distributed": {}})
    dofs, _, reactions, _, _ = reference(model, modal_loads)
    coords = {(n["x"], n["y"], n["z"]): i for i, n in enumerate(free)}
    heights = np.array([n["z"] for n in free])
    errors = np.zeros(4)
    coverage = []
    for axis, key in enumerate("XY"):
        influence = np.arange(len(mass)) % 6 == axis
        participation = modes.T @ (mass*influence)
        scale = participation*sa*9.80665
        effective = participation**2/masses.sum()
        base = participation*scale
        coverage.append(effective.sum())
        close([m["mass"+key] for m in result["modes"]], effective)
        close([m["base"+key] for m in result["modes"]], base, 1e-7)
        close(result["mass"+key], effective.sum())
        errors[0] = max(errors[0], close(result["base"+key], peak(base)))
        # Modal displacement relation, OpenSees 3.2.11.1.
        # https://opensees.github.io/OpenSeesDocumentation/user/manual/analysis/responseSpectrumAnalysis.html
        signed = (modes*(scale/omega**2)).reshape(len(free), 6, count)
        node_peaks = peak(signed)
        errors[1] = max(errors[1], close([result["displacements"][key][n["id"]]
                                          for n in free], node_peaks, 1e-11))
        supports = reactions[[dofs[k] for k in fixed]]*scale
        close(-supports[:, axis].sum(axis=0), base, 1e-7)
        errors[2] = max(errors[2], close([result["reactions"][key][k] for k in fixed],
                                         peak(supports), 1e-7))
        inertia = (modes[influence]*masses[:, None])*scale
        below = 0.
        assert len(result["levels"]) == len(np.unique(heights))
        for level, z in zip(result["levels"], np.unique(heights)):
            close(level["z"], z)
            ix = np.flatnonzero(heights == z)
            du = signed[ix, axis].copy()
            if below:
                lower = [coords[free[i]["x"], free[i]["y"], below] for i in ix]
                du -= signed[lower, axis]
            side = key.lower()
            close([level["f"+side], level["v"+side]],
                  [peak(inertia[ix].sum(axis=0)), peak(inertia[heights >= z].sum(axis=0))])
            close(level["u"+side], 1000*node_peaks[ix, axis].max())
            errors[3] = max(errors[3], close(level["drift"+key], peak(du).max()/(z-below), 1e-11))
            below = z
    assert result["covered"] == (min(coverage) >= cfg["target"])
    print(f"PASS {cfg['method']}, {count} modes, X and Y. Max errors in base shear, "
          "displacements, reactions and drift", *(f"{x:.3e}" for x in errors))


def foundation_check(model, result):
    cfg = result["config"]
    width, length, depth = (cfg[k] for k in ("width", "length", "depth"))
    area, stem_height = width*length, depth-cfg["thickness"]
    support = {n["id"]: n for n in model["nodes"] if n["fixed"]}
    pads = {pad["id"]: pad for pad in result["pads"]}
    assert support.keys() == pads.keys() and len(result["pads"]) == len(support)
    edges = np.cumsum([0]+[s["thickness"] for s in cfg["layers"]])
    layers = cfg["layers"]
    assert depth < edges[-1]

    def layer(z):
        return layers[np.searchsorted(edges[1:], z, side="right")]

    # Integrate the total vertical stress through the original profile and
    # through a pad model. Include a 350 x 350 mm stem and 25 kN/m³ concrete
    # from the Chinor sample, independently of the JS subtotal returned.
    def soil(z):
        return layer(z)["gamma" if z < cfg["water"] else "gammaSat"]

    def installed(z):
        concrete = .35**2 if z < stem_height else area
        return concrete*25 + (area-concrete)*soil(z)

    splits = [v for v in [*edges, stem_height, cfg["water"]] if 0 < v < depth]
    water = 9.81*max(depth-cfg["water"], 0)
    effective = integrate.quad(soil, 0, depth, points=splits)[0]-water
    add = integrate.quad(installed, 0, depth, points=splits)[0]-area*water
    close([result["pore"], result["overburden"], result["addWeight"]], [water, effective, add])

    # Numerical quadrature over the supplied profile only. Stress influence
    # by 2:1 distribution, FHWA GEC 6, Section 5 and Figure 5-12.
    # https://www.fhwa.dot.gov/engineering/geotech/pubs/010943.pdf#page=84
    def strain(z):
        d = z-depth
        return area/((width+d)*(length+d)*layer(z)["modulus"])

    compliance = integrate.quad(strain, depth, edges[-1], points=edges[edges > depth])[0]
    case = combined(model["cases"], {"id": "service", "G": 1, "Q": cfg["liveFactor"],
                                     "X": 0, "Y": 0})
    dofs, _, reactions, _, _ = reference(model, [case])
    # Infer the affine pressure from three integral equilibrium conditions.
    # Tensor-product Gauss integration is exact through degree three.
    # Counterclockwise in the analytical X/Y frame, starting from (-X,-Y).
    signs = [(-1,-1), (1,-1), (1,1), (-1,1)]
    corners = np.array([[1., i*width/2, j*length/2] for i, j in signs])
    gauss = corners / [1, np.sqrt(3), np.sqrt(3)]
    balance = gauss.T @ gauss * (area/4)
    errors = np.zeros(3)
    for key, node in support.items():
        pad = pads[key]
        close([pad["x"], pad["y"]], [node["x"], node["y"]])
        reaction = reactions[dofs[key], 0]
        errors[0] = max(errors[0], close(pad["reaction"], reaction))
        moment = reaction[3:]+np.cross([0., 0., depth], reaction[:3])
        normal = reaction[2]+add
        close([pad["N"], pad["Mx"], pad["My"], pad["ex"], pad["ey"]],
              [normal, *moment[:2], -moment[1]/normal, moment[0]/normal])
        pressure = corners @ linalg.solve(balance, [normal, -moment[1], moment[0]])
        assert pressure.min() > 0 and pad["contact"]
        avg = pressure.mean()
        net = avg-effective
        settlement = net*compliance
        bearing = layer(depth)["bearing"]
        errors[1] = max(errors[1], close(pad["corners"], pressure))
        close([pad[k] for k in ("qmin", "qmax", "qavg", "qnet", "bearing", "ratio")],
              [pressure.min(), pressure.max(), avg, net, bearing, pressure.max()/bearing])
        errors[2] = max(errors[2], close(pad["settlement"], settlement))
        flagged = pressure.max() > bearing or settlement > cfg["limit"]
        assert pad["status"] == ("review" if flagged else "within")
    close(result["maxPressure"], max(p["qmax"] for p in pads.values()))
    close(result["maxSettlement"], max(p["settlement"] for p in pads.values()))
    print(f"PASS {len(pads)} pads, groundwater depth {cfg['water']} m. "
          "Max errors in reactions, pressures and settlements", *(f"{x:.3e}" for x in errors))


def check():
    data = examples()
    model = data["model"]
    _, _, _, _, stiffness = reference(model, model["cases"])
    for result in data["spectra"]:
        spectrum_check(model, result, stiffness)
    for result in data["ground"]:
        foundation_check(model, result)


if __name__ == "__main__":
    check()
