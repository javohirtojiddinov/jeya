"""Optional differential check. Run python checks/space.py with Node, NumPy and SciPy.

On Chinor's centreline frame, integrate strain energy in global coordinates. This
oracle uses cubic Hermite interpolation, Gaussian quadrature and a pivoted LU
solve. It does not reuse JS element matrices, assembly or result recovery.
See TU Delft's Euler-Bernoulli beam elements, equations 4.29 and 4.30:
https://teachbooks.tudelft.nl/computational-modelling/structural_linear/euler_bernouilli.html
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy import linalg, special


def demo():
    command = """
    for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor',
          'store','revision','frame','mep','engineering','space','resistance','analysis'])
      require('./src/'+key+'.js');
    const b=JeyaEngineering.demo().cad[1][0],p=JeyaAnalysis.defaults();
    const {input,raw,combos,members,levels,weight,dead,live,baseX,baseY,area}=JeyaAnalysis.run(b,p);
    const envelopes=Object.fromEntries(members.map(m=>[m.id,m.envelope]));
    const stations=members.map(m=>[m.id,combos.map(c=>[0,.317,1].map(t=>
       JeyaAnalysis.at(m,c.id,m.length*t)))]);
    process.stdout.write(JSON.stringify({p,input,cases:raw.cases,modes:raw.modes,combos,levels,
       weight,dead,live,baseX,baseY,area,envelopes,stations:Object.fromEntries(stations)}));
    """
    return json.loads(subprocess.check_output(
        ["node", "-e", command], cwd=Path(__file__).resolve().parents[1]))


def torsion(width, depth):
    # Saint-Venant rectangle series, summing the exponentially small remainder
    # from the odd zeta(5) sum rather than truncating the original tanh series.
    # https://proceedings.challengingglass.com/index.php/cgc/article/download/599/429/2028#page=10
    t, b = sorted((width, depth))
    n = np.arange(1., 15., 2.)
    odd = 31/32 * special.zeta(5) - np.sum(2*special.expit(-n*np.pi*b/t) / n**5)
    return b*t**3/3 * (1-192*t*odd/(np.pi**5*b))


def element(chord, width, depth, young, poisson):
    length = np.linalg.norm(chord)
    axis = chord/length
    # Chinor uses positive axis-aligned members only. Each entry expresses
    # local x, y, z as components in the global system.
    basis = {
        (1, 0, 0): np.eye(3),
        (0, 1, 0): np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1]]),
        (0, 0, 1): np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]]),
    }[tuple(axis)]
    _, y, z = basis
    shear = young/(2*(1+poisson))
    area = width*depth
    inertia = area/12 * (depth**2*np.outer(y, y) + width**2*np.outer(z, z))
    ua, ra, ub, rb = np.split(np.eye(12), 4)
    along = np.outer(axis, axis)
    normal = np.eye(3)-along
    extension = axis @ (ub-ua)/length
    twist = axis @ (rb-ra)/length
    stiffness = young*area*length*np.outer(extension, extension)
    stiffness += shear*torsion(width, depth)*length*np.outer(twist, twist)
    load = np.zeros((12, 3))
    # End slopes are rotation cross tangent. Two points integrate both the
    # cubic load interpolation and the quadratic curvature product exactly.
    sa, sb = (length*np.cross(r.T, axis).T for r in (ra, rb))
    for s in (.5-.5/np.sqrt(3), .5+.5/np.sqrt(3)):
        lateral = (1-3*s**2+2*s**3)*ua + (3*s**2-2*s**3)*ub
        lateral += (s-2*s**2+s**3)*sa + (s**3-s**2)*sb
        field = along @ ((1-s)*ua+s*ub) + normal @ lateral
        load += length/2 * field.T
        second = (12*s-6)*(ua-ub) + (6*s-4)*sa + (6*s-2)*sb
        curvature = np.cross(axis, second.T).T/length**2
        stiffness += (young*length/2) * curvature.T @ inertia @ curvature
    return stiffness, load, basis


def assemble(model, loads):
    """Full frame matrices before imposing supports, shared by both static checks."""
    nodes = model["nodes"]
    xyz = {n["id"]: np.array([n[k] for k in "xyz"]) for n in nodes}
    count = 6*len(nodes)
    dofs = {n["id"]: np.arange(6*i, 6*i+6) for i, n in enumerate(nodes)}
    free = np.repeat([not n["fixed"] for n in nodes], 6)
    K = np.zeros((count, count))
    rhs = np.zeros((count, len(loads)))
    for j, case in enumerate(loads):
        for key, forces in case["nodal"].items():
            rhs[dofs[key], j] += forces
    recovery = {}
    for e in model["elements"]:
        key, a, b = e["id"], e["a"], e["b"]
        ix = np.r_[dofs[a], dofs[b]]
        delta = xyz[b]-xyz[a]
        k, shape, basis = element(delta, e["width"], e["depth"], model["E"], model["nu"])
        q = np.array([c["distributed"].get(key, [0]*3) for c in loads]).T
        K[np.ix_(ix, ix)] += k
        rhs[ix] += shape @ q
        recovery[key] = (ix, k, shape @ q, basis, basis @ q, np.linalg.norm(delta))
    return dofs, free, K, rhs, recovery


def reference(model, loads):
    dofs, free, K, rhs, recovery = assemble(model, loads)
    u = np.zeros_like(rhs)
    u[free] = linalg.solve(K[np.ix_(free, free)], rhs[free], assume_a="gen")
    reactions = K @ u - rhs
    ends = {}
    for key, (ix, k, f, basis, q, length) in recovery.items():
        actions = np.vstack([basis @ vec for vec in np.split(k @ u[ix]-f, 4)])
        ends[key] = (actions, q, length)
    return dofs, u, reactions, ends, K[np.ix_(free, free)]


def combined(base, combo):
    """Solve factored loads directly, independent of response superposition."""
    out = {"id": combo["id"], "nodal": {}, "distributed": {}}
    for case in base:
        for kind in ("nodal", "distributed"):
            for key, force in case[kind].items():
                scaled = combo[case["id"]]*np.array(force)
                out[kind][key] = out[kind].get(key, 0)+scaled
    return out


def close(actual, ref, atol=1e-8):
    np.testing.assert_allclose(actual, ref, rtol=1e-9, atol=atol, equal_nan=False)
    return np.max(np.abs(np.asarray(actual)-ref))


def loads_check(data):
    # Independent totals from the L-shaped example, omitting the X4/Y1 column.
    # Per floor 7 beams run along X and 8 along Y, all between column faces.
    p = data["p"]
    area = 14*10 - 3.5*3
    net = (9.25+2*13.05+3*9.2+3.55) - 15*.35
    volume = 11*.35**2*(3.3-.18) + net*.25*.42
    dead = 2*(volume*p["density"]+area*p["dead"])
    live = 2*area*p["live"]
    weight = dead + p["psi"]*live
    base = weight*np.array([p["cx"], p["cy"]])
    close([data[k] for k in ("area", "dead", "live", "weight", "baseX", "baseY")],
          [area, dead, live, weight, *base])
    # Equal storey weights for this particular sample. Check the applied
    # lateral forces and their overturning moments at the support plane.
    factors = np.array([1., 2.])**p["k"]
    forces = np.outer(factors/factors.sum(), base)
    lateral = {c["id"]: c["nodal"] for c in data["input"]["cases"] if c["id"] in ("X", "Y")}
    for i, level in enumerate(data["levels"]):
        at_level = [n["id"] for n in data["input"]["nodes"] if n["z"] == (i+1)*3.3]
        close([sum(lateral[cid].get(k, [0]*6)[axis] for k in at_level)
               for axis, cid in enumerate(("X", "Y"))], forces[i])
        close([level[k] for k in ("weight", "fx", "fy", "vx", "vy")],
              [weight/2, *forces[i], *forces[i:].sum(axis=0)])
    for key, axis, sign in (("X", 1, -1), ("Y", 0, 1)):
        reactions = data["cases"][key]["reactions"]
        moment = np.zeros(3)
        for n in data["input"]["nodes"]:
            if n["fixed"]:
                r = reactions[n["id"]]
                moment += np.cross([n["x"], n["y"], 0], r[:3])+r[3:]
        close(moment[axis], sign*np.dot([3.3, 6.6], forces[:, 1-axis]))
    return {"G": [0, 0, dead], "Q": [0, 0, live],
            "X": [-base[0], 0, 0], "Y": [0, -base[1], 0]}


def sections(actions, q, length, envelope=False):
    # Cut the member at each station and balance the right-hand piece.
    f, m = np.split(actions[6:], 2)
    arms = [length, .683*length, 0.]
    if envelope and q[2] and 0 < -f[2]/q[2] < length:
        arms.append(-f[2]/q[2])  # zero shear at possible extreme My
    for arm in arms:
        moment = -m - np.cross([arm, 0, 0], f+q*arm/2)
        yield np.r_[-f-q*arm, moment]


def modes_check(result, stiffness):
    """Compare periods and translational effective masses for complete eigenspaces."""
    model = result["input"]
    masses = np.array([model["masses"][n["id"]] for n in model["nodes"] if not n["fixed"]])
    assert np.all(masses > 0)
    close(masses.sum()*9.80665, result["weight"])
    translated = np.arange(len(stiffness)) % 6 < 2
    # Condense the massless DOFs. Solve Kc phi = omega^2 M phi, then verify
    # frequencies by independently weighting the full system's flexibility.
    ktt = stiffness[np.ix_(translated, translated)]
    krt = stiffness[np.ix_(~translated, translated)]
    krr = stiffness[np.ix_(~translated, ~translated)]
    mass = np.repeat(masses, 2)
    eigen, phi = linalg.eigh(ktt-krt.T @ linalg.solve(krr, krt), np.diag(mass))
    A = np.eye(len(stiffness))[:, translated]*np.sqrt(mass)
    flex = A.T @ linalg.solve(stiffness, A)
    close(linalg.eigvalsh(flex)[::-1], 1/eigen, 1e-12)
    period = 2*np.pi/np.sqrt(eigen)
    # scipy.linalg.eigh returns M-normalized mode shapes.
    # https://openseespydoc.readthedocs.io/en/latest/src/modalProperties.html
    unit = np.tile(np.eye(2), (len(masses), 1))
    fractions = (phi.T @ (mass[:, None]*unit))**2/masses.sum()
    close(fractions.sum(axis=0), [1, 1], 1e-12)
    actual = result["modes"]
    count = len(actual)
    assert count == 6
    error = close([mode["period"] for mode in actual], period[:count], 1e-10)
    uxuy = np.array([[m["massX"], m["massY"]] for m in actual])
    assert np.all(uxuy >= 0)
    worst = 0.
    start = 0
    # When a repeated frequency is split across the report cutoff, only a
    # partial projection is available and it cannot exceed the complete one.
    while start < count:
        stop = start+1
        while stop < len(eigen) and np.isclose(eigen[stop], eigen[start], rtol=1e-8, atol=0):
            stop += 1
        got = uxuy[start:stop].sum(axis=0)
        expected = fractions[start:stop].sum(axis=0)
        if stop <= count:
            worst = max(worst, close(got, expected, 1e-8))
        else:
            assert np.all(got <= expected+1e-8)
        start = stop
    print(f"PASS {count} modes, max period error {error:.3e} s, mass fraction error {worst:.3e}")


def check():
    result = demo()
    model, p = result["input"], result["p"]
    nodes = model["nodes"]
    close([model["E"], model["nu"]], [p["E"]*1e6, p["nu"]])
    expected = {(x, y, z) for x in (.4, 6.2, 9.65, 13.45) for y in (.4, 6.05, 9.6)
                for z in (0, 3.3, 6.6) if (x, y) != (13.45, .4)}
    assert {(n["x"], n["y"], n["z"]) for n in nodes} == expected
    assert len(nodes) == 33 and len(model["elements"]) == 52
    fixed = [n["id"] for n in nodes if n["fixed"]]
    assert len(fixed) == 11 and all(n["fixed"] == (n["z"] == 0) for n in nodes)
    below = {(n["x"], n["y"], n["z"]): n["id"] for n in nodes}
    pairs = [(n["id"], below[n["x"], n["y"], n["z"]-3.3]) for n in nodes if not n["fixed"]]
    expected_reaction = loads_check(result)
    base = model["cases"]
    assert len(base) == 4 and {c["id"] for c in base} == set(expected_reaction)
    combos = [combined(base, c) for c in p["combos"]]
    assert [c["id"] for c in result["combos"]] == [c["id"] for c in combos]
    loads = base + combos
    dofs, u, reactions, ends, stiffness = reference(model, loads)
    maxima = np.zeros(4)
    keys = ("N", "Vy", "Vz", "T", "My", "Mz")
    envelopes = {k: np.zeros(6) for k in ends}
    for j, case in enumerate(loads):
        key = case["id"]
        basic = j < len(base)
        i = j-len(base)
        actual = result["cases"][key] if basic else result["combos"][i]
        disp = np.array([actual["displacements"][n["id"]] for n in nodes])
        ref = u[:, j].reshape(-1, 6)
        errors = [close(disp[:, :3], ref[:, :3], 1e-12), close(disp[:, 3:], ref[:, 3:], 1e-12)]
        supports = np.array([actual["reactions"][k] for k in fixed])
        errors.append(close(supports, [reactions[dofs[k], j] for k in fixed]))
        if basic:
            close(supports[:, :3].sum(axis=0), expected_reaction[key])
            errors.append(max(close(actual["forces"][k], r[:, j]) for k, (r, _, _) in ends.items()))
        else:
            drift = np.max([abs(u[dofs[a][:2], j]-u[dofs[b][:2], j]) for a, b in pairs], axis=0)/3.3
            close([actual[k] for k in ("ux", "uy", "uz", "driftX", "driftY")],
                  [*np.max(abs(ref[:, :3]), axis=0)*1000, *drift], 1e-11)
            expected_stations, actual_stations = [], []
            for k, (actions, q, length) in ends.items():
                expected_stations.extend(sections(actions[:, j], q[:, j], length))
                for v in sections(actions[:, j], q[:, j], length, envelope=True):
                    envelopes[k] = np.maximum(envelopes[k], abs(v))
                actual_stations.extend([[s[t] for t in keys]
                                        for s in result["stations"][k][i]])
            errors.append(close(actual_stations, expected_stations))
        maxima = np.maximum(maxima, errors)
    for k, env in envelopes.items():
        close([result["envelopes"][k][name] for name in keys], env)
    print("PASS Chinor, 33 nodes, 52 elements, 4 basic cases,", len(combos), "combinations")
    print("Maximum absolute errors in m, rad, reactions and member actions (kN or kN m):",
          *(f"{x:.3e}" for x in maxima))
    modes_check(result, stiffness)


if __name__ == "__main__":
    check()
