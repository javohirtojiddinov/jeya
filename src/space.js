/* Linear 3D Euler–Bernoulli frame, rigid joints, small displacements.
   Static cases can use fixed bases or six linear springs per support.
   Coordinates in m, E in kN/m². Global loads per actual member metre.
   The six components at each node are ordered x,y,z,rx,ry,rz (radians).
   Returned local actions are the loads applied *to* the member at i, then j.
   No releases, self-weight generation, shear deformation or geometric stiffness. */
(() => {
  'use strict';
  const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
  const finite=Number.isFinite;
  const positive=n=>finite(n)&&n>0;
  const array=n=>new Float64Array(n);
  const six=()=>[0,0,0,0,0,0];
  const unstable='Karkas bikrlik matritsasi barqaror emas. Tayanchlar, kesimlar va o‘qlarni tekshiring.';
  function index(items,max,kind){
    check(Array.isArray(items)&&items.length&&items.length<=max,kind+' soni 1–'+max+' oralig‘ida bo‘lishi kerak.');
    const map=new Map();
    for(const item of items){
      check(typeof item?.id==='string'&&item.id.trim()&&!map.has(item.id),kind+' identifikatori bo‘sh yoki takrorlangan.');
      map.set(item.id,item);
    }
    return map;
  }
  // Saint-Venant solution for a solid rectangle, first 100 odd Fourier terms.
  // https://repository.gatech.edu/server/api/core/bitstreams/19769046-6810-4b19-9d5d-88269f1f1bd4/content#page=168
  function torsion(w,d){
    const b=Math.max(w,d),t=Math.min(w,d);
    let sum=0;
    for(let n=1;n<200;n+=2)sum+=Math.tanh(n*Math.PI*b/(2*t))/n**5;
    return b*t**3/3*(1-192*t/(Math.PI**5*b)*sum);
  }
  // Gavin, Duke University, 3D elastic frame matrix at zero shear flexibility.
  // https://people.duke.edu/~hpgavin/cee421/frame-finite-def.pdf#page=12
  function stiffness(L,w,d,E,nu){
    const K=Array.from({length:12},()=>array(12));
    function pair(i,k){
      K[i][i]=K[i+6][i+6]=k;
      K[i][i+6]=K[i+6][i]=-k;
    }
    function bending(v,r,I,sign){
      const a=12*E*I/L**3,b=sign*6*E*I/L**2,c=4*E*I/L;
      const block=[[a,b,-a,b],[b,c,-b,c/2],[-a,-b,a,-b],[b,c/2,-b,c]];
      const indices=[v,r,v+6,r+6];
      for(let i=0;i<4;i++)for(let j=0;j<4;j++)K[indices[i]][indices[j]]=block[i][j];
    }
    pair(0,E*w*d/L);
    pair(3,E/(2*(1+nu))*torsion(w,d)/L);
    bending(1,5,d*w**3/12,1);  // lateral displacement, rotation about local z
    bending(2,4,w*d**3/12,-1); // vertical displacement, negative rotation about y
    check(K.every((row,i)=>positive(row[i])&&row.every(finite)),unstable);
    return K;
  }
  function member(e,nodes,E,nu){
    const a=nodes.get(e.a),b=nodes.get(e.b),{width,depth}=e;
    check(a&&b&&a!==b,'Element tugunlari topilmadi yoki bir xil.');
    check(positive(width)&&positive(depth),'Kesim eni va balandligi musbat bo‘lishi kerak.');
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=Math.hypot(dx,dy,dz),h=Math.hypot(dx,dy);
    check(finite(L)&&L>1e-7,'Element uzunligini tekshiring.');
    // Rows of R map global to local coordinates. Width is along y, depth along z.
    const x=[dx/L,dy/L,dz/L],y=h?[-dy/h,dx/h,0]:[1,0,0];
    const z=[-x[2]*y[1],x[2]*y[0],x[0]*y[1]-x[1]*y[0]];
    return {id:e.id,a:e.a,b:e.b,L,R:[x,y,z],K:stiffness(L,width,depth,E,nu)};
  }
  // Apply R or Rᵀ independently to every translation or rotation triplet.
  function rotate(R,v,toGlobal=false){
    const out=array(v.length);
    for(let k=0;k<v.length;k+=3)for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      out[k+i]+=(toGlobal?R[j][i]:R[i][j])*v[k+j];
    return out;
  }
  // Consistent end loads integrated with linear axial and cubic bending shapes.
  function equivalent(m,q){
    if(!q)return array(12);
    const [x,y,z]=rotate(m.R,q),s=m.L/2,t=m.L**2/12;
    return [x*s,y*s,z*s,0,-z*t,y*t, x*s,y*s,z*s,0,z*t,-y*t];
  }
  function factor(members,offset,n,springs){
    // Store the lower triangle and restrict elimination to its nonzero profile.
    const A=Array.from({length:n},(_,i)=>array(i+1)),first=A.map((_,i)=>i);
    for(const {a,b,K,R} of members){
      const starts=[offset.get(a),offset.get(b)];
      for(let i=0;i<12;i++)for(let j=0;j<12;j++){
        const p=starts[i<6?0:1],q=starts[j<6?0:1];
        if(p===undefined||q===undefined)continue;
        const row=p+i%6,col=q+j%6;
        if(row<col)continue;
        // Block rotation K_global = Tᵀ K_local T.
        let val=0;
        for(let l=0;l<3;l++)for(let r=0;r<3;r++)
          val+=R[l][i%3]*K[i-i%3+l][j-j%3+r]*R[r][j%3];
        A[row][col]+=val;
        first[row]=Math.min(first[row],col);
      }
    }
    // Rigid link from the frame node to the pad at Δz = −D:
    // T u = [ux−D ry, uy+D rx, uz, rx, ry, rz]. Add Tᵀ diag(k) T.
    // https://opensees.github.io/OpenSeesDocumentation/user/manual/model/mp_constraint/rigidLink.html
    for(const [id,{depth:D,k}] of springs){
      const p=offset.get(id);
      for(let i=0;i<6;i++)A[p+i][p+i]+=k[i];
      A[p+3][p+3]+=D*k[1]*D;
      A[p+4][p+4]+=D*k[0]*D;
      A[p+3][p+1]+=D*k[1];
      A[p+4][p]-=D*k[0];
      first[p+3]=Math.min(first[p+3],p+1);
      first[p+4]=Math.min(first[p+4],p);
    }
    // D K D = L Lᵀ, reducing the difference in rotational/translation scales.
    const scale=A.map((row,i)=>{
      check(positive(row[i]),unstable);
      return 1/Math.sqrt(row[i]);
    });
    for(let i=0;i<n;i++){
      const row=A[i];
      for(let j=first[i];j<=i;j++){
        let v=row[j]*scale[i]*scale[j];
        const other=A[j];
        for(let k=Math.max(first[i],first[j]);k<j;k++)v-=row[k]*other[k];
        if(i===j){
          check(finite(v)&&v>1e-12,unstable);
          row[i]=Math.sqrt(v);
        }else row[j]=v/other[j];
      }
    }
    // Back-substitute for each right hand side without refactoring.
    return rhs=>{
      const u=array(n);
      for(let i=0;i<n;i++){
        let v=rhs[i]*scale[i];
        for(let k=first[i];k<i;k++)v-=A[i][k]*u[k];
        u[i]=v/A[i][i];
      }
      for(let i=n-1;i>=0;i--){
        u[i]/=A[i][i];
        for(let k=first[i];k<i;k++)u[k]-=A[i][k]*u[i];
        u[i]*=scale[i];
      }
      check(u.every(finite),unstable);
      return u;
    };
  }
  function loads(obj,keys,length){
    const result=new Map();
    if(obj===undefined)return result;
    check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&
      [Object.prototype,null].includes(Object.getPrototypeOf(obj)),'Yuklar ro‘yxatini tekshiring.');
    for(const [id,v] of Object.entries(obj)){
      check(keys.has(id)&&Array.isArray(v)&&v.length===length&&Array.from(v).every(finite),
        'Yuk koordinatalari yoki yuklangan element identifikatorini tekshiring.');
      result.set(id,v);
    }
    return result;
  }
  const vibrationError='Tebranish shakllari yetarli aniqlikda topilmadi. Massalar va karkas bikrligini tekshiring.';
  const dot=(x,y,start=0)=>{
    let sum=0;
    for(let i=start;i<x.length;i++)sum+=x[i]*y[i];
    return sum;
  };
  // Symmetric reduction and shifted implicit QR. Recover only requested
  // mode vectors, replaying the orthogonal transformations in reverse order.
  // https://www.netlib.org/lapack/explore-html/d3/d16/group__steqr_ga889db27ed60b61d3855c5bf5a0853a68.html
  function principalModes(A,count){
    const n=A.length,d=array(n),e=array(n),reflectors=[],sweeps=[];
    for(let k=0;k<n;k++){
      d[k]=A[k][k];
      if(k===n-1)break;
      e[k]=A[k][k+1];
      if(k===n-2)continue;
      const start=k+1,u=A[k];
      const norm=Math.sqrt(dot(u,u,start));
      if(norm<=Number.EPSILON)continue;
      e[k]=u[start]>=0?-norm:norm;
      u[start]-=e[k];
      const length=Math.sqrt(dot(u,u,start));
      for(let i=start;i<n;i++)u[i]/=length;
      reflectors.push({start,u});
      // H = I - 2 u uᵀ. Apply H A H by a symmetric rank-two update.
      const v=array(n);
      for(let i=start;i<n;i++)v[i]=2*dot(A[i],u,start);
      const c=dot(v,u,start);
      for(let i=start;i<n;i++)v[i]-=c*u[i];
      for(let i=start;i<n;i++)for(let j=start;j<=i;j++)
        A[i][j]=A[j][i]=A[i][j]-v[i]*u[j]-u[i]*v[j];
    }
    for(let end=n-1;end>0;end--){
      let attempts=0;
      while(true){
        let first=end;
        while(first>0&&Math.abs(e[first-1])>8*Number.EPSILON*(Math.abs(d[first])+Math.abs(d[first-1])))first--;
        if(first===end)break;
        check(++attempts<=60,vibrationError);
        // Wilkinson shift from trailing 2×2 block, then chase the bulge.
        const delta=(d[end-1]-d[end])/2,b=e[end-1];
        const shift=d[end]-(delta<0?-1:1)*b*b/(Math.abs(delta)+Math.hypot(delta,b));
        let x=d[first]-shift,y=e[first];
        const turns=array(2*(end-first));
        for(let i=first;i<end;i++){
          const h=Math.hypot(x,y),c=h?x/h:1,s=h?y/h:0;
          turns[2*(i-first)]=c;
          turns[2*(i-first)+1]=s;
          if(i>first)e[i-1]=h;
          const a=d[i],b=e[i],f=d[i+1];
          d[i]=a*c*c+2*c*s*b+f*s*s;
          d[i+1]=a*s*s-2*c*s*b+f*c*c;
          e[i]=(c*c-s*s)*b+c*s*(f-a);
          x=e[i];
          y=s*e[i+1];
          e[i+1]*=c;
        }
        sweeps.push({first,turns});
      }
    }
    check(d.every(positive),vibrationError);
    const order=Array.from(d.keys()).sort((i,j)=>d[j]-d[i]);
    const largest=order.slice(0,count);
    sweeps.reverse();
    reflectors.reverse();
    return largest.map(idx=>{
      const vec=array(n);
      vec[idx]=1;
      for(const {first,turns} of sweeps)for(let k=turns.length-2;k>=0;k-=2){
        const i=first+k/2,c=turns[k],s=turns[k+1],x=vec[i],y=vec[i+1];
        vec[i]=c*x-s*y;
        vec[i+1]=s*x+c*y;
      }
      for(const {start,u} of reflectors){
        const proj=2*dot(vec,u,start);
        for(let i=start;i<n;i++)vec[i]-=proj*u[i];
      }
      const split=order.length>count&&idx===largest.at(-1)&&Math.abs(d[idx]-d[order[count]])<=1e-8*d[idx];
      return {value:d[idx],vec,split};
    });
  }
  // Lumped kN·s²/m masses act in the two horizontal translations only.
  // B embeds their square roots. Bᵀ K⁻¹ B exactly condenses all massless DOFs
  // and has eigenvalues 1/ω². Its orthonormal eigenvectors are mass weighted.
  // https://opensees.github.io/OpenSeesDocumentation/user/manual/analysis/modalProperties.html
  function vibration(masses,offset,backsolve,count=6,recover){
    const badMass='Har bir erkin tugun uchun musbat massa kiriting. Mahkamlangan tayanchlarga massa berilmaydi.';
    check(masses&&typeof masses==='object'&&!Array.isArray(masses)&&offset.size>0&&
      Object.keys(masses).length===offset.size,badMass);
    const size=offset.size*2,weight=array(size),indices=[];
    let total=0;
    for(const [id,p] of offset){
      check(Object.hasOwn(masses,id)&&positive(masses[id]),badMass);
      total+=masses[id];
      weight[indices.length]=weight[indices.length+1]=Math.sqrt(masses[id]);
      indices.push(p,p+1);
    }
    check(positive(total),badMass);
    function apply(v){
      const rhs=array(size*3);
      for(let i=0;i<size;i++)rhs[indices[i]]=v[i]*weight[i];
      const u=backsolve(rhs);
      return weight.map((w,i)=>u[indices[i]]*w);
    }
    const A=indices.map((_,i)=>{
      const unit=array(size);
      unit[i]=1;
      return apply(unit);
    });
    const scale=Math.max(...A.map((row,i)=>row[i]));
    check(positive(scale),vibrationError);
    for(let i=0;i<size;i++)for(let j=0;j<=i;j++){
      const left=A[i][j]/scale,right=A[j][i]/scale;
      check(Math.abs(left-right)<1e-8,vibrationError);
      A[i][j]=A[j][i]=(left+right)/2;
    }
    const spectrum=principalModes(A,count);
    return spectrum.map(({value,vec,split},idx)=>{
      const lambda=value*scale;
      const residual=apply(vec).map((v,i)=>v/lambda-vec[i]);
      check(positive(lambda)&&dot(residual,residual)<1e-14&&Math.abs(dot(vec,vec)-1)<1e-8,vibrationError);
      for(let k=0;k<idx;k++)check(Math.abs(dot(vec,spectrum[k].vec))<1e-8,vibrationError);
      const participation=[0,0];
      for(let i=0;i<size;i++)participation[i%2]+=vec[i]*weight[i];
      const fraction=s=>Math.min(1,(s/Math.sqrt(total))**2);
      const mode={period:2*Math.PI*Math.sqrt(lambda),massX:fraction(participation[0]),massY:fraction(participation[1])};
      if(recover){
        // B vec = M φ for the unit-generalized-mass mode. Solve once using
        // the existing factorization; both excitation directions just scale
        // these signed responses by the corresponding participation × Sa.
        const nodal=Object.create(null);
        let k=0;
        for(const id of offset.keys()){
          nodal[id]=[vec[k]*weight[k],vec[k+1]*weight[k+1],0,0,0,0];
          k+=2;
        }
        const {displacements,reactions}=recover({nodal});
        Object.assign(mode,{participation,nodal,displacements,reactions,split});
      }
      return mode;
    });
  }
  function compute({nodes,elements,E,nu,cases,masses},count,springs=new Map()){
    check(positive(E)&&finite(nu)&&nu>-1&&nu<.5,'Elastiklik moduli yoki Puasson koeffitsiyentini tekshiring.');
    const points=index(nodes,360,'Tugun'),bars=index(elements,1800,'Element');
    index(cases,32,'Yuk holati');
    const offset=new Map();
    for(const p of nodes){
      check([p.x,p.y,p.z].every(finite)&&[true,false,undefined].includes(p.fixed),'Tugun koordinatalari va tayanchni tekshiring.');
      if(!p.fixed||springs.has(p.id))offset.set(p.id,offset.size*6);
    }
    const bases=nodes.filter(p=>p.fixed);
    check(nodes.length-bases.length<=180,'Hisob uchun eng ko‘pi bilan 180 ta erkin tugun tanlang.');
    if(springs.size)check(bases.length===springs.size&&bases.every(p=>springs.has(p.id)),
      'Prujinalarni barcha tayanchlarga va faqat tayanchlarga biriktiring.');
    const members=elements.map(e=>member(e,points,E,nu));
    const adjacency=new Map(nodes.map(n=>[n.id,[]]));
    for(const {a,b} of members){
      adjacency.get(a).push(b);
      adjacency.get(b).push(a);
    }
    const reached=new Set(bases.map(p=>p.id));
    for(const id of reached)for(const next of adjacency.get(id))reached.add(next);
    check(reached.size===nodes.length,'Har bir erkin tugun mahkamlangan tayanchga bog‘lanishi kerak.');
    const n=offset.size*6,backsolve=factor(members,offset,n,springs);
    function run(load){
      const applied=loads(load.nodal,points,6),distributed=loads(load.distributed,bars,3);
      const rhs=array(n),reference=[1,1];
      function add(id,F,start){
        const p=offset.get(id);
        if(p===undefined)return;
        for(let i=0;i<6;i++){
          rhs[p+i]+=F[start+i];
          const k=i<3?0:1;
          reference[k]=Math.max(reference[k],Math.abs(F[start+i]),Math.abs(rhs[p+i]));
        }
      }
      for(const [id,F] of applied)add(id,F,0);
      // Net weight acts at the pad centre only in the permanent load case.
      // Keep it separate from frame loads when recovering member actions.
      if(load.id==='G')for(const [id,{preload}] of springs)add(id,[0,0,-preload,0,0,0],0);
      const local=members.map(m=>{
        const f=equivalent(m,distributed.get(m.id));
        const g=rotate(m.R,f,true);
        add(m.a,g,0);
        add(m.b,g,6);
        return f;
      });
      const u=backsolve(rhs);
      const displacements=Object.create(null),reactions=Object.create(null),forces=Object.create(null);
      const balance=new Map();
      for(const {id} of nodes){
        const p=offset.get(id);
        displacements[id]=p===undefined?six():Array.from(u.subarray(p,p+6));
        balance.set(id,(applied.get(id)||six()).map(x=>-x));
      }
      members.forEach(({id,a,b,K,R},idx)=>{
        const v=rotate(R,[...displacements[a],...displacements[b]]);
        const f=K.map((row,i)=>{
          let value=-local[idx][i];
          for(let j=0;j<12;j++)value+=row[j]*v[j];
          return value;
        });
        forces[id]=f;
        const g=rotate(R,f,true),left=balance.get(a),right=balance.get(b);
        for(let i=0;i<6;i++){
          left[i]+=g[i];
          right[i]+=g[i+6];
        }
      });
      // Rebuild all nodal balances from recovered member actions. Measure free
      // force and moment residuals separately with floors of 1 kN and 1 kN·m.
      let residual=0;
      for(const {id,fixed} of nodes){
        const r=balance.get(id);
        check(r.every(finite),unstable);
        let expected=six();
        if(fixed){
          reactions[id]=r;
          if(!springs.size)continue;
          // Independent spring check at the pad. Transport its reaction back
          // to grade and remove pad weight to obtain the action on the frame.
          const {depth:D,k,preload}=springs.get(id);
          const [x,y,z,rx,ry,rz]=displacements[id];
          const Fx=-k[0]*(x-D*ry),Fy=-k[1]*(y+D*rx);
          expected=[Fx,Fy,-k[2]*z-(load.id==='G'?preload:0),
            -k[3]*rx+D*Fy,-k[4]*ry-D*Fx,-k[5]*rz];
        }
        for(let j=0;j<6;j++)residual=Math.max(residual,Math.abs(r[j]-expected[j])/reference[j<3?0:1]);
      }
      check(residual<=1e-7,'Tugunlarda kuch va momentlar muvozanati bajarilmadi. Modelni tekshiring.');
      return {displacements,reactions,forces,residual};
    }
    if(count!==undefined)return vibration(masses,offset,backsolve,count,run);
    const result={cases:Object.fromEntries(cases.map(c=>[c.id,run(c)])),freeDofs:n,modes:[]};
    if(!springs.size&&masses!==undefined){
      try{result.modes=vibration(masses,offset,backsolve)}
      catch(error){
        if(!(error instanceof RangeError))throw error;
        result.modalWarning=error.message;
      }
    }
    return result;
  }
  const solve=input=>compute(input);
  // Global k in kN/m and kN·m/rad, depth in m, signed downward preload in kN.
  // The static support model supplies no foundation mass or dynamic stiffness.
  function elastic(input,supports){
    const plain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&[null,Object.prototype].includes(Object.getPrototypeOf(o));
    check(plain(supports)&&Object.keys(supports).length,'Elastik tayanchlar ro‘yxatini tekshiring.');
    const springs=new Map(Object.entries(supports));
    for(const [id,s] of springs){
      check(plain(s)&&finite(s.depth)&&s.depth>=0&&finite(s.preload)&&
        Array.isArray(s.k)&&s.k.length===6&&Array.from(s.k).every(positive),
        id+' tayanchining chuqurligi, og‘irligi va oltita musbat bikrligini tekshiring.');
    }
    return compute(input,undefined,springs);
  }
  function modalResponses(input,count){
    check(Number.isInteger(count)&&count>=1&&count<=48,'1–48 ta tebranish shaklini tanlang.');
    return compute({...input,cases:[{id:'modal'}]},count);
  }
  globalThis.JeyaSpace=Object.freeze({solve,modalResponses,elastic});
})();
