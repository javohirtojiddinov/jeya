'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','site','working',
  'padrc','bearing','stability','joint'])require('../src/'+key+'.js');
const project=JeyaSite.stabilityDemo(),b=project.cad[1][0],v=JeyaSite.run(b);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
const alter=edit=>{
  const copy=structuredClone(v);
  edit(copy);
  copy.joint=JeyaJoint.run(copy);
  return copy;
};

test('TU continuous extensions meet every existing KR bar and tie with no overlap in quantities',()=>{
  const cages=JeyaFrame.build(b).bars;
  assert.equal(v.joint.drawn,v.ground.pads.length);
  let mass=0;
  for(const p of v.joint.pads){
    const [main,tie]=JeyaJoint.bars(v,p);
    near(p.anchor,560);
    near(p.available,572);
    near(p.clear,43+1/6);
    assert.equal(main.count,4);
    assert.equal(tie.count,11);
    assert.ok(p.control&&p.ratio>0&&p.ratio<1);
    for(const l of [main,tie]){
      const existing=cages.find(r=>r.memberId===p.columnId&&r.role===l.role);
      assert.equal(l.dia,existing.dia);
      assert.equal(l.count,l.paths.length);
      for(const path of l.paths){
        let length=0;
        path.slice(1).forEach((pt,i)=>length+=Math.hypot(...pt.map((a,j)=>a-path[i][j])));
        near(length,l.length);
        mass+=length*7850*Math.PI*(l.dia/2000)**2;
        if(l===main){
          near(path[0][2],-1.492);
          assert.ok(existing.paths.some(([start])=>start.every((n,i)=>Math.abs(n-path[1][i])<1e-8)));
        }else assert.deepEqual(path.at(-1),path[0]);
      }
      if(l===tie)near(existing.paths[0][0][2]-l.paths.at(-1)[0][2],l.spacing/1000);
    }
  }
  near(mass,v.joint.mass);
});

test('TU drawings and grouped schedules are separate, escaped A3 output',()=>{
  const pages=JeyaJoint.sheets(v,'<script> & qisqa');
  assert.deepEqual(pages.map(p=>p.code),['TU-01','TU-02']);
  for(const {svg} of pages){
    assert.match(svg,/width="420mm" height="297mm"/);
    assert.match(svg,/Qurilish uchun yaroqsiz/);
    assert.match(svg,/&lt;script&gt; &amp; qisqa/);
    assert.doesNotMatch(svg,/<script|undefined|NaN|Infinity|…/);
  }
  assert.equal(pages[1].svg.match(/data-role="joint-row"/g).length,11);
  assert.match(JeyaJoint.detail(v,v.joint.pads[0]),/joint-main/);
  assert.deepEqual(JeyaJoint.sheets({}),[]);
});

test('TU distinguishes local refusal from loss of global spring-model contact',()=>{
  const local=alter(q=>{
    q.report.members.find(m=>m.a===q.ground.pads[0].id).design.currentOK=false;
    q.stability.pads[1].status='review';
    q.rc.pads[2].draw=false;
    q.ground.pads[3].status='review';
    for(const c of q.report.combos)c.reactions[q.ground.pads[4].id][3]=10000;
  });
  assert.equal(local.joint.drawn,v.joint.drawn-5);
  assert.match(local.joint.pads[4].issues.join(),/Ustun osti kesimi/);
  const invalid=alter(q=>q.stability.invalid=true);
  assert.equal(invalid.joint.drawn,0);
  assert.equal(invalid.joint.mass,0);
  assert.equal(JeyaJoint.sheets(invalid,'Test').length,1);
  for(const p of invalid.joint.pads){
    assert.deepEqual(JeyaJoint.bars(invalid,p),[]);
    assert.doesNotMatch(JeyaJoint.detail(invalid,p),/joint-main/);
  }
  assert.throws(()=>JeyaJoint.detail(invalid,v.joint.pads[0]),/mos emas/);
});

test('TU stops for short embedment, thin cover, insufficient mat clearance and undersized ties',()=>{
  for(const [edit,re] of [
    [q=>q.ground.config.thickness=.55,/ankerlash/],
    [q=>q.report.frame.cover=20,/himoya/],
    [q=>q.report.frame.tieDia=5,/xomut/],
    [q=>q.report.params.gap=45,/yuqori to‘r/]
  ]){
    const changed=alter(edit);
    assert.equal(changed.joint.drawn,0);
    assert.match(changed.joint.pads[0].issues.join(),re);
  }
});
