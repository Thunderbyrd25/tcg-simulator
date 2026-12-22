'use strict'
// No access to the order of either deck or the opposing hand.
const fox='ASC/136',joker='ASC/137',dragon='ASC/155',chain='SFA/39',dark='MEE/7'
function scores(p){
 const cards=p.b.map(b=>b.m.id).concat(p.hand)
 const n=k=>cards.filter(c=>c===k).length
 const base=n(fox),evolved=n(joker),built=p.b.some(b=>b.m.id===joker)
 return {
  [fox]:!base&&!built?180:base+p.b.filter(b=>b.m.id===joker).length<2?110:15,
  [joker]:base>p.hand.filter(k=>k===joker).length?(built?108:165):5,
  [dragon]:n(dragon)?0:built?175:138,
  [chain]:n(chain)?0:115,
  'ASC/99':1,'ASC/16':n('ASC/16')?0:20,
  'ASC/142':p.lostLast&&!n('ASC/142')?125:3,
  'POR/62':!n('POR/62')&&!p.hand.includes('MEG/119')?95:2
 }
}
function bench(p,k,t){
 if(!p.b.length)return true
 if(k==='MEG/88'&&p.clutchTarget)return true
 if(k===fox)return true
 if(p.b.some(x=>x.m.id===k))return false
 if(k===dragon||k===chain)return true
 if(k==='POR/62')return !!t&&!p.hand.includes('MEG/119')&&p.b.length<5
 if(k==='ASC/142')return p.lostLast&&p.b.length<5
 return p.b.length===1&&!p.hand.includes(fox)&&!p.hand.includes(dragon)
}
function discard(p,k){
 if(p.clutchTarget&&['MEG/88','MEG/114','MEE/7'].includes(k))return 25
 const duplicate=p.hand.indexOf(k)!==p.hand.lastIndexOf(k)
 if(k===dark&&p.hand.includes('JTG/153')&&!p.discard.includes(dark)&&p.b.slice(1).some(b=>[fox,joker].includes(b.m.id)&&b.en.length<2))return 0
 if(k==='MEG/114'&&p.b.some(b=>b.m.id===joker&&b.en.includes('DD')))return 19
 if(k===dark)return duplicate?6:18
 if(duplicate)return 1
 if(k===joker||k===dragon||k===fox||k==='MEG/119'||k==='MEG/131')return 16
 if(k==='JTG/153'||k==='JTG/152'||k===chain||k==='ASC/196')return 12
 if(k==='ASC/99'||k==='ASC/16')return 1
 return 4
}
function reset(p,t,clear){
 const a=p.b[0]
 if(p.retreated===t||a.m.id!==joker||!a.en.includes('DD')||p.field!=='JTG/152'||a.trap||
    ['Paralyzed','Asleep'].includes(a.status)||p.chains===t||
    !p.b.some(b=>b.m.id===dragon))return false
 const i=p.b.findIndex(b=>b.m.id===chain)
 if(i<1||(!a.blocked&&!a.status&&(a.poison||a.tool!=='PRE/95'&&!p.hand.includes('PRE/95'))))return false
 // Free manual retreat to Pecharunt followed by Subjugating Chains.
 clear(a);[p.b[0],p.b[i]]=[p.b[i],a]
 clear(p.b[0]);[p.b[0],p.b[i]]=[a,p.b[0]]
 a.poison=true;p.chains=t;p.retreated=t
 return true
}
module.exports={scores,bench,discard,reset}
// Compare guaranteed prize outcomes using the current board. Avoid choosing a
// cooldown attack if Shred can already finish the target.
function prizes(p,u,v,move,bonus,hp,protect){
 if(protect(v,u,move))return 0
 const tools=p.field!=='ASC/261'
 if(tools&&!v.dmg&&v.tool==='TWM/164')return 0
 const mochi=tools&&u.poison&&(u.tool==='PRE/95'||!u.tool&&p.hand.includes('PRE/95'))
 const amount=Math.max(0,move.power+bonus+(mochi?40:0)-(u.weaken||0))
 const dealt=amount*(v.m.weak==='D'?2:1)-(v.m.resist==='D'?30:0)-(move.effect==='shred'?0:v.shield||0)
 if(dealt+v.dmg<hp(v))return 0
 return v.m.prize-Number(tools&&v.tool==='JTG/151'&&v.m.name.startsWith("Lillie's "))
}
function gust(p,q,options,hp,protect,clear){
 const u=p.b[0]
 if(u.m.id!==joker||!p.hand.includes('MEG/114')||q.b.length<2)return false
 const moves=options(p,u).filter(m=>m.effect==='shred'||m.effect==='skip')
 if(!moves.length)return false
 const take=v=>Math.min(p.prizes.length,Math.max(...moves.map(m=>prizes(p,u,v,m,0,hp,protect))))
 const current=take(q.b[0])
 let best=current,idx=0
 for(let i=1;i<q.b.length;i++){
  const n=take(q.b[i])
  if(n>best){best=n;idx=i}
 }
 if(!idx)return false
 clear(q.b[0]);[q.b[0],q.b[idx]]=[q.b[idx],q.b[0]]
 return true
}
module.exports.gust=gust
module.exports.prizes=prizes

