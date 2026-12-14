/* SHNQ 2.02.01-24 §150, table 12, notes 1–2.
   https://lex.uz/uz/docs/-7480344
   https://ai.shaffofqurilish.uz/data/2024/Uzbek/CYRILLIC/ШНҚ%202.02.01-24%20Бино%20ва%20иншоотларнинг%20заминлари.pdf
   Each row is φI in degrees. Columns are at δ = 0°, 5°, ... and contain
   [Nγ, Nq, Nc]. Braced entries refer to irregular limit angles δ′ and are
   excluded from this grid. Restrict interpolation to complete intervals
   at φI = 5°–35°. The 40° row has an ambiguous Nc at δ = 0°. */
(() => {
  'use strict';
  const rows = {
     5: [[0.20,1.57,6.49]],
    10: [[0.60,2.47,8.34], [0.42,2.16,6.57]],
    15: [[1.35,3.94,10.98], [1.02,3.45,9.13], [0.61,2.84,6.88]],
    20: [[2.88,6.40,14.84], [2.18,5.56,12.53], [1.47,4.64,10.02], [0.82,3.64,7.26]],
    25: [[5.87,10.66,20.72], [4.50,9.17,17.53], [3.18,7.65,14.26],
         [2.00,6.13,10.99], [1.05,4.58,7.68]],
    30: [[12.39,18.40,30.14], [9.43,15.63,25.34], [6.72,12.94,20.68],
         [4.44,10.37,16.23], [2.63,7.96,12.05], [1.29,5.67,8.09]],
    35: [[27.50,33.30,46.12], [20.58,27.86,38.36], [14.63,22.77,31.09],
         [9.79,18.12,24.45], [6.08,13.94,18.48], [3.38,10.24,13.19]]
  };

  function at(phiDegrees,deltaDegrees){
    if(!Number.isFinite(phiDegrees)||phiDegrees<5||phiDegrees>35||
       !Number.isFinite(deltaDegrees)||deltaDegrees<0||deltaDegrees>25)return null;

    // At a grid node or on an edge only the coincident row/column is needed.
    const p0=5*Math.floor(phiDegrees/5), p1=5*Math.ceil(phiDegrees/5);
    const d0=Math.floor(deltaDegrees/5), d1=Math.ceil(deltaDegrees/5);
    const a=rows[p0][d0], b=rows[p0][d1], c=rows[p1][d0], d=rows[p1][d1];
    if(!a||!b||!c||!d)return null;

    const u=(phiDegrees-p0)/5, v=(deltaDegrees-5*d0)/5;
    const blend=i=>(1-u)*((1-v)*a[i]+v*b[i])+u*((1-v)*c[i]+v*d[i]);
    return {ng:blend(0),nq:blend(1),nc:blend(2)};
  }

  globalThis.JeyaBearing=Object.freeze({at});
})();
