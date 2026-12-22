'use strict'
const roles=['spread','toolbox','control','draw','puzzle','aggro','wall','comeback','single-prize','combo']
module.exports=({lines,mons,trainers,pick,rand})=>{
 const ids=lines.map((_,i)=>i),end=i=>mons[lines[i].at(-1)]
 const pool=f=>ids.filter(i=>f(end(i)))
 const effect=(...names)=>m=>m.moves.some(a=>names.includes(a.effect))
 const basic=pool(m=>!m.stage&&m.type!=='C'&&m.moves.some(a=>a.power>=60||a.effect==='rondo'))
 const anchors=[
  pool(effect('snipe','counters','memories')),
  basic,
  pool(effect('lock','trap','drain','coinDrain')),
  ids.filter(i=>lines[i].some(k=>['Recon Directive','Flip the Script','Run Away Draw','Run Errand'].includes(mons[k].ability)||effect('draw')(mons[k]))),
  pool(m=>m.id==='SSP/79'),
  pool(m=>!m.stage&&m.moves.some(a=>a.cost.length<=2&&a.power>=80)),
  pool(m=>m.ability==='Mysterious Rock Inn'||effect('shield')(m)),
  pool(effect('prizeCount')),
  pool(m=>m.prize===1&&m.moves.some(a=>a.power>=90)),
  pool(effect('wounded','neuro'))
 ]
 const pairs=['SSP/78','SSP/80','ASC/99'].map(k=>ids.find(i=>end(i).id===k))
 if(anchors.some(a=>!a.length)||pairs.includes(undefined))throw Error('Incomplete strategy pools')
 function shape(g,r,donors){
  const put=(i,l)=>{g.l[i]=l;g.c[i]??=3;g.e[i]??=0}
  if(donors?.length&&rand()<.15)put(g.l.length-1,pick(pick(donors).l))
  if(!anchors[r].includes(g.l[0])||rand()<.12)put(0,pick(anchors[r]))
  if(r===1){
   const types=new Set([end(g.l[0]).type])
   for(let i=1;i<3;i++){
    if(!basic.includes(g.l[i])||types.has(end(g.l[i]).type))put(i,pick(basic.filter(j=>!types.has(end(j).type))))
    types.add(end(g.l[i]).type)
   }
   g.weights[trainers.indexOf('SCR/133')]=4
  }
  if(r===4){
   put(1,pairs[0]);put(2,pairs[1])
   g.weights[trainers.indexOf('SSP/185')]=1
   g.weights[trainers.indexOf('TEF/154')]=0
   g.order=[trainers.indexOf('SSP/185'),...g.order.filter(i=>trainers[i]!=='SSP/185')]
  }
  if(r===8)for(let i=1;i<g.l.length;i++)if(lines[g.l[i]].some(k=>mons[k].prize>1))put(i,pick(anchors[8]))
  if(r===9)put(1,end(g.l[0]).id==='SSP/80'?pairs[0]:pairs[2])
 }
 // One bounded bonus per duel, awarded for executing the strategy.
 function achieved(r,p,q,u,a,v,damage,behind,maxHP){
  switch(r){
   case 0:return q.b.slice(1).some(x=>x.dmg>0)&&['memories','snipe','counters'].includes(a.effect)
   case 1:return damage>0&&u.m.type===weakness(p,v)
   case 2:return p.disrupted
   case 3:return p.extraDraw>=3
   case 4:return a.effect==='guardian'&&damage>0
   case 5:return p.localTurn<=2&&damage>=100
   case 6:return false // Recorded on the opponent?s turn.
   case 7:return behind&&a.effect==='prizeCount'&&damage>0
   case 8:return u.m.prize===1&&v.dmg>=maxHP
   case 9:return damage>0&&(a.effect==='wounded'&&v.dmg>damage||a.effect==='neuro'&&damage>=100)
  }
 }
 return {roles,shape,achieved}
}
function weakness(p,v){return v.m.type==='N'&&p.b.some(b=>b.m.id==='ASC/76')?'P':v.m.weak}
module.exports.weakness=weakness
