/* Project-specific checks, not a statement of regulatory conformity.
   Only editable inputs belong in JSON. Rebuild every derived result. */
(() => {
  'use strict';
  const requireValue=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
  const text=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f\x7f]/.test(s);
  const descriptions={site:'Maydon',geologySource:'Geologiya hisoboti',spectrumSource:'Spektr manbasi',
    region:'Mintaqa indeksi',soil:'Seysmik grunt toifasi',checks:'O‘qilgan hujjatlar',ground:'Zamin va poydevor',spectrum:'Javob spektri',rc:'Taglik armaturasi',stability:'Zamin turg‘unligi'};
  function defaults(){
    return {site:'',geologySource:'',spectrumSource:'',region:0,soil:0,checks:[],
      ground:JeyaGround.defaults(),spectrum:JeyaSpectrum.defaults()};
  }
  function validate(s){
    requireValue(s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).every(k=>Object.hasOwn(descriptions,k))&&
      Object.keys(descriptions).every(k=>k==='rc'||k==='stability'||Object.hasOwn(s,k)),'Zamin va spektr sozlamalari to‘liq emas yoki ortiqcha maydon bor.');
    if(Object.hasOwn(s,'rc'))JeyaPadRC.validate(s.rc);
    if(Object.hasOwn(s,'stability')){
      requireValue(!!s.rc,'Elastik tayanchlar uchun taglik armaturasi hisobini yoqing.');
      JeyaStability.validate(s.stability);
    }
    requireValue([s.site,s.geologySource,s.spectrumSource].every(v=>text(v,160)),
      'Maydon nomi va manbalarni bir qatorda 160 belgigacha kiriting.');
    requireValue([0,1,2,3,4].includes(s.region)&&[0,1,2,3].includes(s.soil),'Mintaqa va grunt toifasini tekshiring.');
    requireValue(Array.isArray(s.checks)&&s.checks.length<=JeyaStandards.entries.length&&new Set(s.checks).size===s.checks.length&&
      s.checks.every(id=>JeyaStandards.entries.some(e=>e.id===id)),'Hujjat belgisi takrorlangan yoki ro‘yxatda yo‘q.');
    JeyaGround.validate(s.ground);
    JeyaSpectrum.validate(s.spectrum);
  }
  // JSON object property order carries no engineering meaning. Array order
  // matters for strata and spectrum samples, including on JSON round trips.
  function equal(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  }
  function changes(a,b){
    if(!a||!b)return !a&&!b?[]:[b?'Zamin va spektr parametrlari qo‘shildi':'Zamin va spektr parametrlari olib tashlandi'];
    return Object.keys(descriptions).filter(k=>!equal(a[k],b[k])).map(k=>descriptions[k]+' o‘zgardi');
  }

  // ShNQ 2.01.03-26 §38 table 9. Dimensionless Wi as integer hundredths.
  // 0..2 s by .05 s. For regions I..IV each pair is soils I/II then III.
  // https://lex.uz/uz/docs/-8540314 . NOT the acceleration input to CQC.
  const wi=[
    [40,40,40,40,40,40,40,40],
    [87,58,61,48,52,45,92,58],
    [111,73,83,55,79,50,113,73],
    [121,81,100,63,97,56,121,83],
    [124,87,109,70,109,65,124,88],
    [122,91,114,75,115,73,122,91],
    [117,92,116,80,116,79,118,92],
    [111,93,116,83,115,83,113,93],
    [104,92,115,86,111,85,107,92],
    [97,89,110,87,106,87,101,91],
    [89,88,103,88,100,87,94,89],
    [82,85,97,88,94,87,88,86],
    [76,82,91,87,88,86,82,84],
    [69,79,85,86,81,84,76,81],
    [63,76,79,85,75,82,71,78],
    [58,73,73,83,69,80,66,76],
    [53,69,67,79,64,77,61,73],
    [49,66,62,76,59,74,57,70],
    [45,63,58,74,54,72,53,67],
    [42,60,54,71,50,69,50,64],
    [38,57,52,68,47,66,47,62],
    [36,54,49,65,43,63,44,59],
    [33,51,48,63,40,60,41,57],
    [31,49,47,60,38,57,39,54],
    [29,46,46,57,35,55,36,52],
    [27,44,45,55,33,52,35,50],
    [26,41,44,52,32,50,33,47],
    [25,39,43,50,30,47,31,45],
    [24,37,42,47,29,45,30,44],
    [23,36,41,45,27,43,29,42],
    [22,34,40,44,26,41,28,40],
    [21,32,39,42,26,39,27,38],
    [20,31,38,40,25,37,26,37],
    [20,29,37,39,24,35,25,35],
    [19,28,37,38,24,34,24,34],
    [19,27,36,37,23,32,24,33],
    [18,26,35,36,23,31,23,32],
    [18,25,35,36,22,30,23,30],
    [18,24,34,35,22,29,22,29],
    [18,23,33,35,22,28,22,28],
    [17,22,32,34,22,27,22,27]
  ];
  function coefficient(period,region,soil){
    requireValue(Number.isFinite(period)&&period>=0&&[1,2,3,4].includes(region)&&[1,2,3].includes(soil),
      'Wi uchun tebranish davri, mintaqa indeksi va grunt toifasi kerak.');
    const col=2*(region-1)+(soil===3?1:0),t=Math.min(period,2)*20,lo=Math.floor(t),hi=Math.ceil(t);
    const raw=(wi[lo][col]+(wi[hi][col]-wi[lo][col])*(t-lo))/100;
    const minimum=soil===3?.4:.32;
    return {raw,minimum,value:Math.max(minimum,raw),interpolated:hi!==lo};
  }

  function run(b,settings=b.arch?.engineering?.siteStudy||defaults()){
    validate(settings);
    const s=structuredClone(settings);
    const fixed={...JeyaAnalysis.run(b),building:structuredClone(b)};
    const fixedGround=JeyaGround.run(fixed,s.ground),spectrum=JeyaSpectrum.run(fixed,s.spectrum);
    let report=fixed,ground=fixedGround,stability=null;
    if(s.stability){
      const springs=JeyaStability.foundation(fixedGround,s.stability);
      report={...JeyaAnalysis.run(b,fixed.params,springs.supports),building:fixed.building};
      ground=JeyaGround.run(report,s.ground);
      stability=JeyaStability.run(springs,fixed,fixedGround,report,ground);
    }
    const review={site:s.site||'Maydon kiritilmagan',geologySource:s.geologySource||'Manba kiritilmagan',
      spectrumSource:s.spectrumSource||'Manba kiritilmagan',region:s.region,soil:s.soil,
      items:JeyaStandards.entries.map(e=>({...e,checked:s.checks.includes(e.id)}))};
    const notes=JeyaStandards.guidance(fixed,spectrum);
    if(!s.geologySource.trim()||equal(s.ground.layers,JeyaGround.defaults().layers))
      notes.unshift('Grunt profili namunaviy yoki izlanish manbasi kiritilmagan.');
    if(!s.spectrumSource.trim()||equal(s.spectrum.points,JeyaSpectrum.defaults().points))
      notes.unshift('Sa jadvali namunaviy yoki spektr manbasi kiritilmagan.');
    if(!b.arch.engineering.analysis)notes.unshift('Karkas hisobi uchun namunaviy yuklar ishlatildi. «Hisob» bo‘limida aniqlashtiring.');
    if(!s.region||!s.soil)notes.push('Wi uchun mintaqa va grunt toifasi tanlanmagan.');
    const factors=s.region&&s.soil?spectrum.modes.map(m=>({index:m.index,period:m.period,...coefficient(m.period,s.region,s.soil)})):[];
    review.notes=notes;review.factors=factors;
    const rc=s.rc?JeyaPadRC.run(report,ground,s.rc,stability):null;
    const v={report,ground,spectrum,review,settings:s,rc};
    if(stability){
      rc.elastic=true;
      v.stability=stability;
      v.joint=JeyaJoint.run(v);
    }
    v.warnings=[...new Set([...(stability?.warnings||[]),...(v.joint?.warnings||[]),...(rc?.warnings||[]),
      ...notes,...ground.warnings,...spectrum.warnings,...report.warnings])];
    return v;
  }
  // Re-solve the frame at each candidate geometry. Bar diameter does not
  // change the gross-section rigidities used by this model.
  function compare(v){
    const {report,ground,settings,stability:z}=v;
    if(!z)return JeyaPadRC.compare(report,ground,settings.rc);
    return JeyaPadRC.compare(report,ground,settings.rc,geometry=>{
      const initial=JeyaGround.run(z.fixed,geometry);
      if(initial.overlaps.length||z.config.mode==='auto'&&initial.tail>.1+1e-12)return null;
      const springs=JeyaStability.foundation(initial,z.config);
      if(springs.limits.length)return null;
      const current=JeyaAnalysis.run(report.building,report.params,springs.supports);
      const trial=JeyaGround.run(current,geometry);
      const next=JeyaStability.run(springs,z.fixed,initial,current,trial);
      return next.pads.every(p=>p.status==='within')?current:null;
    });
  }
  function demo(){
    const project=JeyaEngineering.demo(),e=project.cad[1][0].arch.engineering;
    project.name='Chinor · Zamin va spektr';
    e.analysis=JeyaAnalysis.defaults();
    e.siteStudy={...defaults(),site:'Chinor · shartli maydon',region:2,soil:2,
      geologySource:'O‘quv profili · dala izlanishlari o‘tkazilmagan',spectrumSource:'Sun’iy elastik spektr · o‘quv namunasi'};
    JeyaArchCheck.validate(project.cad[1][0]);
    return project;
  }
  function padDemo(){
    const p=demo(),b=p.cad[1][0],s=b.arch.engineering.siteStudy;
    p.name='Chinor · Taglik armaturasi';
    s.ground.width=s.ground.length=2.3;
    s.rc=JeyaPadRC.defaults();
    JeyaArchCheck.validate(b);
    return p;
  }
  function stabilityDemo(){
    const p=padDemo(),b=p.cad[1][0],e=b.arch.engineering,s=e.siteStudy;
    p.name='Chinor · Zamin turg‘unligi';
    Object.assign(e.frame,{columnDia:28,beamDia:25,spacing:100});
    e.analysis.fcd=28;
    s.rc.pitch=190;s.ground.thickness=.68;
    s.ground.layers[1].name='Mayda qum';
    s.stability={...JeyaStability.defaults(),confirmed:true,source:'O‘quv misoli · shartli grunt parametrlari'};
    JeyaArchCheck.validate(b);
    return p;
  }
  globalThis.JeyaSite=Object.freeze({defaults,validate,changes,coefficient,run,compare,demo,padDemo,stabilityDemo});
})();
