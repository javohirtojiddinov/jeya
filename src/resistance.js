/* Preliminary N–My–Mz screening of a rectangle with four identical corner
   bars. Inputs are design stresses in MPa, geometry in mm, compression N in
   kN and moments in kN·m. Local My bends depth. No code compliance, shear,
   confinement, buckling, anchorage, fatigue or ductility verification.
   Model references: The Concrete Centre, Concise Eurocode 2 §§5.6.3, 6.1,
   figs 6.1–6.3. Assumes normal concrete (fck <= 50 MPa), perfect bond and
   elastic/perfectly plastic steel. The compression chord and a = 1 for all
   demands are screening approximations, not a national design procedure. */
(() => {
  'use strict';
  const diameters=Object.freeze([12,14,16,18,20,22,25,28,32]);
  const Es=200000,ultimate=.0035,uniform=.00175;
  const inRange=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;

  function validate(p){
    const {width,depth,cover,tieDia,fcd,fyd,minRatio,gap,currentDia,demands}=p;
    if(![width,depth].every(v=>inRange(v,100,5000))||!inRange(cover,1,500)||
       ![tieDia,currentDia].every(v=>inRange(v,1,100))||!inRange(gap,0,5000))
      throw new RangeError('Kesim, himoya qatlami, diametr va sof oraliqni mm da tekshiring.');
    if(!inRange(fcd,1,35)||!inRange(fyd,100,600)||!inRange(minRatio,0,.1))
      throw new RangeError('fcd 1–35 MPa, fyd 100–600 MPa va eng kam armatura ulushi 0–0,1 oralig‘ida bo‘lsin.');
    if(!Array.isArray(demands)||!demands.length)throw new RangeError('Kesim uchun hisobiy kuchlar berilmagan.');
    for(const d of demands){
      if(!d||typeof d.caseId!=='string'||!d.caseId.trim()||!Number.isFinite(d.x)||d.x<0||
          ![d.N,d.My,d.Mz].every(Number.isFinite))
        throw new RangeError('Kombinatsiya, kesim joyi yoki N, My, Mz qiymatlarini tekshiring.');
      if((d.span!==undefined||d.q!==undefined)&&(d.x!==0||!Number.isFinite(d.span)||d.span<=0||
          ![d.q,d.Vy,d.Vz].every(Number.isFinite)||d.q<0))
        throw new RangeError('Rigel boshida oraliq, tekis yuk va ko‘ndalang kuchlarni tekshiring.');
    }
  }

  // A single uniaxial interaction curve. Subtract the actual part of each
  // bar pair inside the stress block, including the circular segment's first
  // moment. This avoids a jump in N when the block crosses a bar centre.
  function axis(b,h,r,inset,fcd,fyd,area,compression){
    const lever=h/2-inset,layer=area/2;
    function point(c){
      const block=.8*c;
      let N=fcd*b*block,M=N*(h-block)/2;
      for(let i=0;i<2;i++){
        const y=i?h-inset:inset,z=i?-lever:lever;
        const stress=Math.max(-fyd,Math.min(fyd,Es*ultimate*(1-y/c)));
        const t=(block-y)/r;
        let occupied=0,extra=0;
        if(t>=1)occupied=layer;
        else if(t> -1){
          const s=Math.sqrt(1-t*t);
          occupied=2*r*r*(Math.acos(-t)+t*s);
          extra=4/3*r*r*r*s*s*s;
        }
        const force=layer*stress-occupied*fcd;
        N+=force;
        M+=force*z-fcd*extra;
      }
      return {N:N/1000,M:M/1e6};
    }
    // Split at each steel yield point and at contact with each bar row.
    // Between contacts the exact axial force has form A*c + B - D/c.
    const strain=fyd/(Es*ultimate);
    const cuts=[0,h];
    for(const y of [inset,h-inset]){
      for(const c of [y/(1+strain),y/(1-strain),(y-r)/.8,(y+r)/.8]){
        if(c>0&&c<h)cuts.push(c);
      }
    }
    const coords=[...new Set(cuts)].sort((a,b)=>a-b);
    const points=coords.map(c=>c?point(c):{N:-area*fyd/1000,M:0});
    const edge=points.at(-1);
    return N=>{
      // For the fully compressed region use a straight chord from c=h to
      // the concentric compression point. Do not extend the 0.8c block.
      if(N>=edge.N)return edge.M*(compression-N)/(compression-edge.N);
      let j=1;
      while(points[j].N<N)j++;
      let lo=coords[j-1],hi=coords[j],left=points[j-1],right=points[j];
      if(right.N===N)return right.M;
      const mid=(lo+hi)/2;
      if(Math.abs(.8*mid-inset)>=r&&Math.abs(.8*mid-(h-inset))>=r){
        let D=0;
        for(const y of [inset,h-inset]){
          if(Math.abs(1-y/mid)<strain)D+=layer*Es*ultimate*y/1000;
        }
        const A=.8*b*fcd/1000,F=N-right.N+A*hi-D/hi;
        const root=Math.sqrt(F*F+4*A*D);
        const c=F>=0?(root+F)/(2*A):2*D/(root-F);
        if(c>0&&c>=lo&&c<=hi)return point(c).M;
      }
      // If the block cuts a circular bar, bracket the demanded N and
      // interpolate the adjacent N–M points instead of solving a quadratic.
      for(let i=0;i<24;i++){
        const c=(lo+hi)/2,p=point(c);
        if(p.N<N){lo=c;left=p}
        else {hi=c;right=p}
      }
      return left.M+(N-left.N)/(right.N-left.N)*(right.M-left.M);
    };
  }

  // At constant N the biaxial sum is the maximum of four signed quadratics.
  // Convex terms peak at an end. The two concave terms have different
  // stationary points in each trial, because the MyRd/MzRd ratio changes.
  function beamPeak(d,MyRd,MzRd){
    const {Vy,Vz,span,q}=d;
    const stations=[span];
    if(q>0&&MzRd){
      const offset=Vy*MyRd/MzRd;
      stations.push((Vz-offset)/q,(Vz+offset)/q);
    }else if(q>0)stations.push(span/2); // No flexural reserve at the axial limit.
    const score=(My,Mz)=>MyRd?Math.abs(My)/MyRd+Math.abs(Mz)/MzRd:Math.abs(My)+Math.abs(Mz);
    let peak=d,max=score(d.My,d.Mz);
    for(const x of stations){
      if(x<=0||x>span)continue;
      const My=d.My+Vz*x-q*x*x/2,Mz=d.Mz-Vy*x,value=score(My,Mz);
      if(!Number.isFinite(value))throw new RangeError('Rigel momentlarini tekshiring.');
      if(value>max){max=value;peak={x,My,Mz}}
    }
    return peak;
  }

  function evaluate(p,dia){
    const {width,depth,cover,tieDia,fcd,fyd,minRatio,gap,demands}=p;
    const gross=width*depth,area=Math.PI*dia*dia,inset=cover+tieDia+dia/2;
    const clear=Math.min(width,depth)-2*inset-dia;
    const ineligible=reason=>({dia,area,ok:false,ratio:null,critical:null,reason});
    if(clear<=0||clear<gap)return ineligible('Sterjenlar orasidagi sof masofa yetarli emas.');
    if(area<minRatio*gross)return ineligible('Armatura yuzasi berilgan eng kam ulushga yetmaydi.');
    const compression=((gross-area)*fcd+area*Math.min(Es*uniform,fyd))/1000;
    const tension=area*fyd/1000;
    const y=axis(width,depth,dia/2,inset,fcd,fyd,area,compression);
    const z=width===depth?y:axis(depth,width,dia/2,inset,fcd,fyd,area,compression);
    // Beam stations often share N. Keep the cache local to one trial only.
    const cache=new Map();
    let critical=null,ratio=-1,reason='';
    for(const d of demands){
      const {caseId,N}=d;
      const axial=N>=0?N/compression:-N/tension;
      let MyRd=0,MzRd=0,bending=0;
      if(axial<1){
        if(!cache.has(N)){
          const cy=y(N);
          cache.set(N,[cy,y===z?cy:z(N)]);
        }
        [MyRd,MzRd]=cache.get(N);
        if(!(MyRd>0&&MzRd>0))throw new RangeError('Kesimning moment chegarasi aniqlanmadi.');
      }
      const {x,My,Mz}=d.span!==undefined&&axial<=1?beamPeak(d,MyRd,MzRd):d;
      if(axial<1){
        // Both moments belong to this same station and combination.
        bending=Math.abs(My)/MyRd+Math.abs(Mz)/MzRd;
      }else if(axial===1&&(My!==0||Mz!==0)){
        return {...ineligible('Bo‘ylama kuch chegarasida moment uchun zaxira qolmadi.'),
          critical:{caseId,x,N,My,Mz,MyRd,MzRd,axial,bending:null}};
      }else if(axial>1)bending=null; // Outside the axial domain, no moment capacity is claimed.
      const used=Math.max(axial,bending??0);
      if(!Number.isFinite(used))throw new RangeError('Hisobiy kuchlar diapazondan tashqarida.');
      if(used>ratio){
        ratio=used;
        critical={caseId,x,N,My,Mz,MyRd,MzRd,axial,bending};
        reason=used<=1?'':axial>1?'Kesimning bo‘ylama kuch chegarasi oshgan.':
          'Kesimning N, My va Mz bo‘yicha chegarasi oshgan.';
      }
    }
    return {dia,area,ok:ratio<=1,ratio,critical,reason};
  }

  function select(p){
    validate(p);
    const trials=diameters.map(dia=>evaluate(p,dia));
    const current=trials.find(t=>t.dia===p.currentDia)??evaluate(p,p.currentDia);
    const passing=trials.filter(t=>t.ok),first=passing[0];
    let reason='';
    if(!first){
      const limit=trials.findLast(t=>t.critical);
      reason=limit?'Ø12–32 mm oralig‘ida mos variant yo‘q. '+limit.reason:
        'To‘rtta sterjen uchun eng kam ulush va sof masofaga mos diametr yo‘q.';
    }
    return {
      dia:first?.dia??null,area:first?.area??null,ratio:first?.ratio??null,
      critical:first?.critical??null,passing:passing.map(t=>t.dia),reason,
      currentRatio:current.ratio,currentOK:current.ok,currentReason:current.reason,
      currentCritical:current.critical
    };
  }
  globalThis.JeyaResistance=Object.freeze({select,diameters});
})();
