'use strict'
// At promotion the first surviving Benched card is arbitrary. Compare the
// incoming attackers using visible targets, attached Energy and our own hand.
module.exports=({hp,protect,need,weakness,energies,colors,powered})=>function promote(p,q){
 if(p.promote===false||p.b.length<2||!q.b.length)return
 const v=q.b[0],left=hp(v)-v.dmg
 const freeBasics=p.b.some(b=>b.m.ability==='Skyliner')
 const rate=u=>{
  const free=!u.m.retreat||!u.m.stage&&freeBasics||
   p.field==='JTG/152'&&u.m.name.startsWith("N's ")||
   u.tool==='ASC/181'&&p.field!=='ASC/261'&&u.m.retreat<=2
  const risk=(u.m.prize-1)*10+u.m.retreat*3
  let best=free?60:0
  for(const move of u.m.moves){
   const missing=need(u,move,p.field)
   if(missing.length>1||missing.length&&!p.hand.some(k=>energies.includes(k)&&(missing==='C'||colors[energies.indexOf(k)]===missing)))continue
   const attacks=move.effect==='copy'?p.b.filter(b=>b!==u&&b.m.name.startsWith("N's ")).flatMap(b=>b.m.moves.filter(m=>m.effect!=='copy')):[move]
   for(const a of attacks){
    if(protect(v,u,a)&&!['psychicHand','memories'].includes(a.effect))continue
    let hit=a.power+(powered(u)?100:0)
    if(a.effect==='wounded'&&v.dmg)hit+=a.extra
    if(a.effect==='guardian'&&!['SSP/78','SSP/80'].every(k=>p.b.some(b=>b.m.id===k)))continue
    if(a.effect==='rondo')hit=20*(p.b.length+q.b.length-1)
    if(a.effect==='bothEnergy')hit=30*(1+u.en.length+missing.length+v.en.length)
    if(a.effect==='bolt')hit=70*(missing.length+p.b.reduce((s,b)=>s+b.en.length,0))
    if(weakness(p,v)===u.m.type&&a.effect!=='beam')hit*=2
    if(v.m.resist===u.m.type&&a.effect!=='pierce')hit-=30
    if(a.effect==='psychicHand')hit=20*Math.max(0,p.hand.length-missing.length)
    if(a.effect==='memories')hit=20*q.b.length
    if(a.effect==='lock'&&q.prizes.length>=5)hit+=70
    best=Math.max(best,Math.min(left,hit)+(hit>=left?220:0)-(missing?20:0))
   }
  }
  return best-risk+(free?18:0)
 }
 let i=0,score=rate(p.b[0])
 for(let j=1;j<p.b.length;j++){
  const n=rate(p.b[j])
  if(n>score){score=n;i=j}
 }
 if(i)[p.b[0],p.b[i]]=[p.b[i],p.b[0]]
}
