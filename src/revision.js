/* Staged, undoable operations. The editor never mutates the active snapshot.
   Only overrides, limits and selection are copied for a local undo step. */
(() => {
  'use strict';
  const buildings=q=>q.items.filter(o=>o.kind==='building');
  const params=item=>JeyaEngine.parameters(item);
  function equal(a,b){
    if(a===b)return true;
    if(typeof a==='number'&&typeof b==='number')return Math.abs(a-b)<=1e-8;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  }
  function compare(a,b){
    const left=new Map(buildings(a).map(x=>[x.id,params(x)]));
    const right=new Map(buildings(b).map(x=>[x.id,params(x)]));
    const ids=new Set([...left.keys(),...right.keys()]);
    return [...ids].flatMap(id=>{
      const before=left.get(id),after=right.get(id);
      const fields=before&&after?[...new Set([...Object.keys(before),...Object.keys(after)])]
        .filter(k=>!equal(before[k],after[k])):[];
      if(before&&after&&!fields.length)return [];
      return [{id,before,after,fields}];
    });
  }
  function create(project,index,preferredId){
    const initial=JeyaEngine.preview(project,index);
    const history=[],redo=[];
    const initialState={list:project.cad?.[index]||[],rules:JeyaRules.validate(project.rules),id:preferredId};
    let state=initialState,q=initial;
    function ensureSelection(){
      if(!buildings(q).some(o=>o.id===state.id))state={...state,id:buildings(q)[0]?.id};
    }
    ensureSelection();
    const dirty=()=>JSON.stringify([initialState.list,initialState.rules])!==JSON.stringify([state.list,state.rules]);
    function proposal(s){
      const cad={...project.cad,[index]:s.list};
      if(!s.list.length)delete cad[index];
      return {...project,cad,rules:s.rules,approved:false,approvedAt:undefined};
    }
    function replace(next,op='edit'){
      const nextPlan=next.list===state.list?q:JeyaEngine.preview(proposal(next),index);
      if(op==='edit'){
        if(JSON.stringify(next)===JSON.stringify(state))return;
        history.push(state);if(history.length>60)history.shift();redo.length=0;
      }else if(op==='undo'){redo.push(state);history.pop()}
      else{history.push(state);redo.pop()}
      state=next;q=nextPlan;ensureSelection();
    }
    function update(spec){
      const list=state.list.filter(x=>x.id!==spec.id);
      if(!(spec.deleted&&spec.id.startsWith('custom-')))list.push(structuredClone(spec));
      replace({...state,id:spec.id,list});
    }
    return {
      get plan(){return q}, get project(){return proposal(state)}, get original(){return initial},
      get selection(){return buildings(q).find(x=>x.id===state.id)},
      get rules(){return state.rules},get count(){return state.list.length},
      get dirty(){return dirty()},get canUndo(){return !!history.length},get canRedo(){return !!redo.length},
      get differences(){return compare(initial,q)},
      select(id){if(buildings(q).some(o=>o.id===id))state={...state,id}},
      update,remove(id){update({id,deleted:true})},
      reset(){replace({...state,list:[]})},
      limits(rules){replace({...state,rules:JeyaRules.validate(rules)})},
      undo(){if(history.length)replace(history.at(-1),'undo')},
      redo(){if(redo.length)replace(redo.at(-1),'redo')}
    };
  }
  globalThis.JeyaRevision={buildings,create,compare};
})();
