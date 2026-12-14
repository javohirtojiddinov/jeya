/* Centred, rectangular, monolithic pads with constant depth, no shear steel.
   Signed frame combinations only. Geometry in m, detailing in mm, stresses
   in MPa. Methods and exclusions, including the §261/115 issue, in TAGLIK.md. */
(()=>{
  'use strict';
  const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
  const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  const diameters=Object.freeze([10,12,14,16,18,20,22,25,28,32]);
  const defaults=()=>({blinding:true,cover:50,dia:14,pitch:200,minRatio:.001,rbt:1,xiLimit:.45,shearLimit:.5});
  function validate(c){
    const fields=Object.keys(defaults());
    check(c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===fields.length&&
      fields.every(k=>Object.hasOwn(c,k)),'Taglik armaturasi sozlamalarini tekshiring.');
    check(typeof c.blinding==='boolean'&&diameters.includes(c.dia),'Beton tayyorlov va sterjen diametrini tanlang.');
    const min=Math.max(c.blinding?35:70,c.dia);
    check(range(c.cover,min,200),'Himoya qatlamini '+min+'–200 mm oralig‘ida kiriting.');
    check(range(c.pitch,50,400),'Sterjen qadamini 50–400 mm oralig‘ida kiriting.');
    check(range(c.minRatio,.0005,.03),'Armatura ulushi 0,05–3% oralig‘ida bo‘lishi kerak.');
    check(range(c.rbt,.05,5)&&range(c.shearLimit,.05,5),'Rbt va kesilish mezonini 0,05–5 MPa oralig‘ida kiriting.');
    check(range(c.xiLimit,.05,.65),'Siqilgan zona nisbati chegarasini 0,05–0,65 oralig‘ida kiriting.');
  }
  // For q(s) = a + b*s on a unit-width cantilever at distance s from
  // the pier face, Q(c) is the integral beyond section c. The middle
  // branch of the inclined-section ratio is proportional to c*Q(c).
  function strip(a,b,L,depth,rbt,fcd){
    const h=depth/1000;
    const moment=L*L*(a/2+b*L/3);
    // If the factored distributed weight exceeds gross pressure locally,
    // a strip can reverse bending before it reaches the face. Include Q=0.
    const station=b===0?-1:-2*a/b-L;
    const internal=station>0&&station<L?b*(L-station)**3/12:0;
    const Q=c=>(L-c)*(a+b*(L+c)/2);
    const v=Math.abs(Q(Math.min(h,L)));
    const points=[0,L,.6*h,2.5*h];
    if(b!==0){
      points.push(-a/b);
      const disc=4*a*a+6*b*Q(0);
      if(disc>=0){
        // Avoid cancellation for the finite root as the slope tends to 0.
        const num=-2*a-(a<0?-1:1)*Math.sqrt(disc);
        points.push(num/(3*b));
        if(num!==0)points.push(-2*Q(0)/num);
      }
    }else points.push(L/2);
    let inclined=0,critical=0;
    for(const c of points){
      if(c<0||c>L)continue;
      const capacity=rbt*depth*(c===0?2.5:Math.min(2.5,Math.max(.6,1.5*h/c)));
      const ratio=Math.abs(Q(c))/capacity;
      if(ratio>inclined){inclined=ratio;critical=c}
    }
    const strut=Math.abs(Q(0))/(.3*(1-.01*fcd)*fcd*depth);
    return {moment,internal,v,inclined,critical,strut};
  }

  // A positive soil pressure on the +x edge gives negative moment about y.
  // Deduct distributed soil/concrete weight from the factored gross plane
  // on the overhang. Uplift cancels here, not in the contact check.
  function response(combo,pad,k){
    const {B,L,D,cw,cd,ux,uy,dx,dy,d,weight,distributed,fcd,c}=k;
    const reaction=combo.reactions[pad.id];
    check(Array.isArray(reaction)&&reaction.length===6&&Array.from(reaction).every(Number.isFinite),
      'Tayanch reaksiyasi to‘liq emas.');
    const [x,y,z,rx,ry]=reaction,N=z+combo.G*weight,area=B*L;
    const gx=-12*(ry+D*x)/(area*B*B),gy=12*(rx-D*y)/(area*L*L);
    const gross=N/area,amp=(Math.abs(gx)*B+Math.abs(gy)*L)/2;
    const qmin=gross-amp,qmax=gross+amp;
    check([qmin,qmax].every(Number.isFinite),'Taglik bosimlarini tekshiring.');
    const contact=N>0&&z>0&&qmin>Math.max(1e-10,gross*1e-12);
    const entry={id:combo.id,qmin,qmax,contact};
    if(!contact)return {...entry,force:null,mx:null,my:null,tau:null,punch:null,shear:null,v:null,
      xb:null,xt:null,yb:null,yt:null,inclined:null,strut:null};
    const q=gross-combo.G*distributed;
    const force=q*(area-ux*uy);
    const mx=gy*(B*L**3-ux*uy**3)/12,my=-gx*(L*B**3-uy*ux**3)/12;
    const u=2*(ux+uy),wx=ux*uy+uy**2/3,wy=ux*uy+ux**2/3;
    // Use the full uncapped biaxial moment contribution. No favourable
    // moment redistribution, no automatic conclusion of code compliance.
    const tau=(Math.abs(force)/u+Math.abs(mx)/wx+Math.abs(my)/wy)/d;
    const out={...entry,force,mx,my,tau,punch:tau/c.rbt,xb:0,xt:0,yb:0,yt:0,
      shear:0,v:0,inclined:0,strut:0,critical:0,axis:'X',inclinedAxis:'X'};
    // For each face the moment and V are affine in the transverse
    // coordinate. The two endpoints bound every intermediate strip.
    for(const [axis,span,stem,width,dir,cross,h] of [['x',B,cw,L,gx,gy,dx],['y',L,cd,B,gy,gx,dy]]){
      for(const side of [-1,1])for(const edge of [-1,1]){
        const s=strip(q+side*dir*stem/2+edge*cross*width/2,side*dir,(span-stem)/2,h,c.rbt,fcd);
        out[axis+'b']=Math.max(out[axis+'b'],s.moment,s.internal);
        out[axis+'t']=Math.max(out[axis+'t'],-s.moment,-s.internal);
        const shear=s.v/(h*c.shearLimit);
        if(shear>out.shear){out.shear=shear;out.v=s.v;out.axis=axis.toUpperCase()}
        out.strut=Math.max(out.strut,s.strut);
        if(s.inclined>out.inclined){
          out.inclined=s.inclined;out.critical=s.critical;out.inclinedAxis=axis.toUpperCase();
        }
      }
    }
    check(Object.values(out).every(n=>typeof n!=='number'||Number.isFinite(n)),'Hisobda cheksiz qiymat chiqdi.');
    return out;
  }

  function line(key,action,k){
    const {c,B,L,cw,cd,dx,dy,t,D,fcd,fyd}=k;
    const {cover,dia,minRatio,xiLimit,pitch}=c,x=key[0]==='x',lower=key[1]==='b';
    const depth=x?dx:dy,span=x?B:L,transverse=x?L:B;
    const moment=action[key],alpha=moment*1e6/(1000*fcd*depth**2);
    if(alpha>xiLimit*(1-xiLimit/2))return null;
    const xi=2*alpha/(1+Math.sqrt(1-2*alpha));
    const required=1000*depth*Math.max(minRatio,xi*fcd/fyd);
    const edge=transverse*1000-2*cover-dia,area=Math.PI*dia*dia/4;
    const limit=Math.min(pitch,t<=.15?200:1.5*t*1000,1000*area/required);
    const count=Math.max(2,1+Math.ceil(edge/limit-1e-12),Math.ceil(required*transverse/area-1e-12));
    const spacing=edge/(count-1);
    if(spacing-dia<Math.max(dia,lower?25:30)-1e-8)return null;
    const provided=area*1000/spacing,compression=provided*fyd/(1000*fcd);
    if(compression>xiLimit*depth||provided+1e-8<required)return null;
    const capacity=provided*fyd*(depth-compression/2)/1e6;
    if(capacity+1e-8<moment)return null;
    const length=span-2*cover/1000;
    const mass=area*1e-6*length*count*7850;
    const anchor=Math.max((.7*fyd/fcd+11)*dia,20*dia,250);
    const available=(span-(x?cw:cd))*500-cover;
    return {key,axis:x?'X':'Y',face:lower?'bottom':'top',count,dia,spacing,length,mass,depth,
      required,provided,moment,combo:action.id,capacity,anchor,available,
      z:-D+(lower?t-depth/1000:depth/1000)};
  }
  const peak=(arr,key)=>arr.reduce((a,b)=>a[key]>=b[key]?a:b);
  function run(report,ground,config=defaults(),stability=null){
    validate(config);
    const c=structuredClone(config),{width:B,length:L,thickness:t,depth:D}=ground.config;
    const {cw,cd}=report.frame,{fcd,fyd,density}=report.params;
    const {cover,dia}=c,dx=t*1000-cover-dia/2,dy=dx-dia,d=(dx+dy)/2;
    const ux=cw+d/1000,uy=cd+d/1000;
    check(t<.7,'700 mm va undan qalin taglik uchun qo‘shimcha armatura va alohida hisob zarur.');
    check(t*1000-2*cover-4*dia>=Math.max(30,dia),'Ikki to‘r orasidagi sof masofa yetmaydi. Taglik qalinligini oshiring.');
    check(B>ux&&L>uy,'Bosib ezish konturi yopiq bo‘lishi kerak. Taglik o‘lchamlarini oshiring.');
    check(c.rbt<fcd,'Betonning Rbt qiymati fcd dan kichik bo‘lishi kerak.');
    const combos=report.combos;
    check(Array.isArray(combos)&&combos.length>0&&combos.length<=24,'Karkas kombinatsiyalari kerak.');
    const gravity=combos.some(m=>m.G>0&&(report.params.live===0||m.Q>0)&&!m.X&&!m.Y);
    const lateral=['X','Y'].every(key=>report.params['c'+key.toLowerCase()]>0&&
      [-1,1].every(sign=>combos.some(m=>m.G>0&&m[key]*sign>0)));
    const warnings=['Bosib ezishda ikkala moment to‘liq olindi. ShNQ 2.03.01-24, 261-band va 115-formula talqinini muhandis tekshirishi kerak.',
      'To‘g‘ri sterjenlar uchun ankerlash uzunligi taxminiy. Tugunlar, sirpanish, Mz burilishi va seysmik detallar alohida tekshiriladi.'];
    if(!gravity||!lateral)warnings.push('G va Q hamda ±X, ±Y yukli kombinatsiyalarni to‘ldiring. Armatura chiqarilmadi.');
    const distributed=density*t+ground.backfill/(B*L-cw*cd)-ground.pore;
    const k={c,B,L,D,t,cw,cd,dx,dy,d,ux,uy,fcd,fyd,distributed,weight:ground.addWeight};
    let drawn=0,mass=0,bars=0;
    const pads=ground.pads.map((p,index)=>{
      const serviceOK=p.status==='within',issues=[],cases=[];
      const a={id:p.id,label:p.label,x:p.x,y:p.y,serviceOK,issues,cases,lines:[],mass:0,draw:false,
        punch:null,shear:null,controlP:null,controlV:null,inclined:null,strut:null};
      if(stability?.invalid)issues.push('Elastik modelning barcha tayanchlarida to‘liq tutashuv talab qilinadi.');
      else if(stability&&stability.pads[index].status!=='within')issues.push('ZT bo‘yicha ochiq masalalar bor.');
      if(!serviceOK)issues.push('Xizmat yukidagi tekshiruv ochiq.');
      if(p.overlap){issues.push('Qo‘shni taglik bilan kesishuv.');return a}
      for(const combo of combos)cases.push(response(combo,p,k));
      const failed=cases.filter(e=>!e.contact);
      if(failed.length){
        issues.push('To‘liq tutashuv yoki siqilish yo‘q · '+failed.map(e=>e.id).join(', '));
        return a;
      }
      if(!gravity||!lateral)issues.push('Yuk kombinatsiyalari yetarli emas.');
      const pp=peak(cases,'punch'),ss=peak(cases,'shear'),ii=peak(cases,'inclined'),tt=peak(cases,'strut');
      Object.assign(a,{punch:pp.punch,shear:ss.shear,controlP:pp.id,controlV:ss.id,
        inclined:ii.inclined,controlI:ii.id,strut:tt.strut,controlS:tt.id});
      if(a.punch>1)issues.push('Bosib ezish mezoni oshdi · '+pp.id);
      if(a.shear>1)issues.push('Kesilish mezoni oshdi · '+ss.id);
      if(a.inclined>1)issues.push('Qiya kesim mezoni oshdi · '+ii.id);
      if(a.strut>1)issues.push('Siqilgan tasma mezoni oshdi · '+tt.id);
      const lines=['xb','yb','xt','yt'].map(key=>line(key,peak(cases,key),k));
      if(lines.some(l=>!l))issues.push('Kesim yoki sterjenlar oralig‘i yetarli emas.');
      else if(lines.some(l=>l.available<l.anchor))issues.push('To‘g‘ri ankerlash uchun joy yetmaydi.');
      if(!issues.length){
        a.lines=lines;a.draw=true;drawn++;
        for(const l of lines){bars+=l.count;a.mass+=l.mass}
        mass+=a.mass;
      }
      return a;
    });
    if(drawn<pads.length)warnings.unshift((pads.length-drawn)+' ta taglik uchun armatura chiqarilmadi. «Taglik armaturasi» jadvalini tekshiring.');
    return {config:c,pads,bars,mass,drawn,warnings,combinations:combos.length,dx,dy,d,ux,uy};
  }
  // Trial designs are never applied by the solver. Keep depth, loads, soil
  // and materials unchanged. First feasible size, then minimum bar mass.
  function compare(report,ground,config,recompute=null){
    validate(config);
    const g=ground.config;
    for(let step=0;step<=12;step++){
      const width=+(g.width+step*.05).toFixed(9),length=+(g.length+step*.05).toFixed(9);
      if(width>30||length>30)break;
      const geometry={...g,width,length};
      const current=recompute?recompute(geometry):report;
      if(!current)continue;
      const trial=JeyaGround.run(current,geometry);
      if(trial.overlaps.length)break;
      if(trial.pads.some(p=>p.status!=='within'))continue;
      const rows=[];
      for(const dia of diameters){
        const c={...config,dia};
        if(g.thickness*1000-2*c.cover-4*dia<Math.max(30,dia))continue;
        const d=g.thickness-(c.cover+dia)/1000;
        if(width<=report.frame.cw+d||length<=report.frame.cd+d)continue;
        const r=run(current,trial,c);
        if(r.drawn===trial.pads.length)rows.push({width,length,dia,bars:r.bars,mass:r.mass,
          punch:Math.max(...r.pads.map(p=>p.punch)),pressure:trial.maxPressure,settlement:trial.maxSettlement});
      }
      if(rows.length)return rows.sort((a,b)=>a.mass-b.mass||a.dia-b.dia);
    }
    return [];
  }
  globalThis.JeyaPadRC=Object.freeze({defaults,validate,run,compare,diameters,strip});
})();
