// User-entered concept limits. Measurements are local metres. A matching value
// only describes this plan against the supplied target, never legal compliance.
(() => {
  'use strict';
  const specs = [
    ['setback', 'Uchastka chegarasidan masofa', 'm', 100000, true],
    ['gap', 'Binolar orasidagi masofa', 'm', 100000, true],
    ['height', 'Bino balandligi', 'm', 10000, false],
    ['coverage', 'Qurilish izi ulushi', '%', 100, false],
    ['far', 'Qavatlar maydonining yer maydoniga nisbati (FAR)', '', 1000, false]
  ];
  function validate(rules) {
    if (rules == null) rules = {};
    if (typeof rules !== 'object' || Array.isArray(rules)) throw TypeError('Loyiha cheklovlarini tekshiring.');
    const result = {};
    for (const [key, label, unit, max] of specs) {
      const raw = Object.hasOwn(rules, key) ? rules[key] : null;
      if (raw == null || (typeof raw === 'string' && !raw.trim())) {
        result[key] = null;
        continue;
      }
      const value = typeof raw === 'string' && /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw.trim())
        ? Number(raw.trim().replace(',', '.')) : raw;
      if (!Number.isFinite(value) || value < 0 || value > max) {
        throw RangeError(label + ' uchun 0 dan ' + max + (unit ? ' ' + unit : '') + ' gacha son kiriting.');
      }
      result[key] = value;
    }
    const source = Object.hasOwn(rules,'source') ? rules.source ?? '' : '';
    if (typeof source !== 'string' || source.trim().length > 240 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(source)) {
      throw TypeError('Manba va bandni 240 belgigacha matn bilan kiriting.');
    }
    result.source = source.trim().replace(/\s+/g, ' ');
    return result;
  }

  const cross = ([ax,ay],[bx,by],[x,y]) => (bx-ax)*(y-ay)-(by-ay)*(x-ax);
  const area = pts => Math.abs(pts.reduce((s,a,i) => s+cross(pts[0],a,pts[(i+1)%pts.length]),0))/2;
  const same = (a,b) => a[0] === b[0] && a[1] === b[1];
  // Inputs come from the engine's simple polygon validation. Also accept a
  // repeated closing vertex when evaluating an imported test footprint.
  function ring(points) {
    if (!Array.isArray(points) || points.length < 3 ||
        !points.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) return null;
    const pts = same(points[0],points.at(-1)) ? points.slice(0,-1) : points;
    if (pts.length < 3 || pts.some((p,i) => same(p,pts[(i+1)%pts.length]))) return null;
    const size = area(pts);
    return Number.isFinite(size) && size > 0 ? pts : null;
  }
  function inside([x,y], pts) {
    let flag = false;
    for (let i=0, j=pts.length-1; i<pts.length; j=i++) {
      const [a,b] = pts[j], [c,d] = pts[i];
      if ((b>y) !== (d>y) && x < a+(y-b)*(c-a)/(d-b)) flag = !flag;
    }
    return flag;
  }
  function pointDistance([x,y],[a,b],[c,d]) {
    const dx = c-a, dy = d-b;
    const t = Math.max(0, Math.min(1, ((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-a-t*dx,y-b-t*dy);
  }
  // Distances are between edges, not centres, bounding boxes or vertices.
  // Endpoint projection also covers tangencies and collinear overlap.
  function distance(left, right, toSite) {
    let min = Infinity;
    for (let i=0; i<left.length; i++) {
      const a = left[i], b = left[(i+1)%left.length];
      for (let j=0; j<right.length; j++) {
        const c = right[j], d = right[(j+1)%right.length];
        if (cross(a,b,c)*cross(a,b,d) < 0 && cross(c,d,a)*cross(c,d,b) < 0) return 0;
        min = Math.min(min, pointDistance(a,c,d), pointDistance(b,c,d),
          pointDistance(c,a,b), pointDistance(d,a,b));
        if (min <= 1e-9) return 0;
      }
    }
    // A detached footprint entirely outside the parcel has no valid setback.
    if (toSite) return inside(left[0],right) ? min : null;
    return inside(left[0],right) || inside(right[0],left) ? 0 : min;
  }

  function check(project, plan) {
    const rules = validate(project.rules);
    const items = Array.isArray(plan.items) ? plan.items : [];
    const buildings = items.filter(item => item?.kind === 'building').map((item,i) => ({
      id: item.id ?? 'B'+(i+1), name: item.name || 'Bino', points: ring(item.points),
      height: item.height, floors: item.floors
    }));
    const {width:w, depth:d} = project;
    const rectangle = w > 0 && d > 0 ? [[0,0],[w,0],[w,d],[0,d]] : null;
    const site = ring(plan.boundary ?? project.boundary ?? project.site?.boundary ?? rectangle);
    const total = plan.area ?? (site ? area(site) : null);
    const knownArea = Number.isFinite(total) && total > 0;
    const count = buildings.length;
    const metrics = {setback:null, gap:null, height:null, coverage:null, far:null};
    const involved = {setback:buildings, gap:buildings, height:buildings, coverage:buildings, far:buildings};
    const validShapes = buildings.every(b => b.points);
    if (count && validShapes && site) {
      for (const b of buildings) {
        const value = distance(b.points,site,true);
        if (value === null) { metrics.setback = null; involved.setback = [b]; break; }
        if (metrics.setback === null || value < metrics.setback) {
          metrics.setback = value;
          involved.setback = [b];
        }
      }
    }
    if (validShapes) {
      for (let i=0; i<count; i++) for (let j=i+1; j<count; j++) {
        const a = buildings[i], b = buildings[j];
        const value = distance(a.points,b.points,false);
        if (metrics.gap === null || value < metrics.gap) {
          metrics.gap = value;
          involved.gap = [a,b];
        }
      }
    }
    if (count && buildings.every(b => Number.isFinite(b.height) && b.height > 0)) {
      const tallest = buildings.reduce((a,b) => b.height > a.height ? b : a);
      metrics.height = tallest.height;
      involved.height = [tallest];
    }
    // Engine builtArea already uses the union of overlapping building polygons.
    // For a partial plan without that total, never double-count touching or
    // overlapping footprints: only sum footprints known to be disjoint.
    if (knownArea) {
      const footprint = plan.builtArea ?? (validShapes && (count < 2 || metrics.gap > 0)
        ? buildings.reduce((s,b) => s+area(b.points),0) : null);
      const floors = plan.floorArea ?? (validShapes && buildings.every(b => Number.isInteger(b.floors) && b.floors > 0)
        ? buildings.reduce((s,b) => s+area(b.points)*b.floors,0) : null);
      if (Number.isFinite(footprint) && footprint >= 0) metrics.coverage = 100*footprint/total;
      if (Number.isFinite(floors) && floors >= 0) metrics.far = floors/total;
    }
    const issues = [], source = rules.source;
    const checks = specs.map(([key,label,unit,,isMinimum]) => {
      const value = metrics[key], limit = rules[key];
      const ids = involved[key].map(b => b.id);
      const pass = limit === null || value === null ? null :
        (isMinimum ? value >= limit-1e-9 : value <= limit+1e-9);
      if (limit !== null && pass !== true) {
        const names = involved[key].map(b => b.name+' ('+b.id+')').join(', ');
        const requirement = (isMinimum ? 'Kamida ' : 'Ko‘pi bilan ') + format(limit,unit) + '.';
        const detail = value !== null ? 'Hisoblangan qiymat '+format(value,unit)+'.'
          : !count ? 'Variantda bino yo‘q.'
          : key === 'gap' && count < 2 ? 'Masofani o‘lchash uchun kamida ikki bino kerak.'
          : 'Hisob uchun geometriya va o‘lchamlarni tekshiring.';
        issues.push({level:'warn',title:label + (pass === false ? ' • chegaradan tashqari' : ' • aniqlanmadi'),
          detail:[names && names+'.',detail,requirement,source && 'Kiritilgan manba — '+source].filter(Boolean).join(' ')});
      }
      return {key,value,limit,pass,ids,unit,label,source};
    });
    return {metrics,checks,issues};
  }
  const formatter = new Intl.NumberFormat('uz-UZ',{maximumFractionDigits:6});
  function format(n,unit) { return formatter.format(n) + (unit === 'm' ? ' m' : unit); }
  globalThis.JeyaRules = Object.freeze({validate,check});
})();
