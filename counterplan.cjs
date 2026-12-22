'use strict'
// Evaluate the candidate attacker after a switch, using public cards, own hand and discard.
// The search callback only receives legal options while a deck search is in progress.
module.exports=function create({hp,protect,options}){
 const rock='MEG/75',moon='MEG/74',base='MEG/72',heavy='MEG/73',mega='MEG/77',riolu='ASC/112',energy='MEE/6'
 const count=(cards,k)=>cards.filter(x=>x===k).length
 const on=(p,k)=>p.b.some(u=>u.m.id===k)
 const have=(p,k)=>on(p,k)||p.hand.includes(k)
 function search(p,k){
  const fighter=have(p,base),answer=have(p,heavy),two=have(p,rock)&&have(p,moon)
  if(k===heavy&&fighter&&!p.hand.includes(k))return 385
  if(k===base&&!fighter)return 375
  if(k===moon&&have(p,rock)&&!have(p,moon))return 355
  if(k===rock&&have(p,moon)&&!have(p,rock))return 350
  if(k===mega&&have(p,riolu)&&!have(p,mega)&&fighter)return 345
  if(k===rock&&!have(p,rock))return 330
  if(k===moon&&!have(p,moon))return 310
  if(k===base&&answer&&p.b.length<6)return 275
  if(k===riolu&&!have(p,mega)&&!have(p,riolu))return 230
  if(k===rock&&two&&p.b.length<6)return 140
  return 0
 }
 function discard(p,k){
  if(k===base||k===heavy)return 60
  if(k===rock||k===moon)return on(p,k)?4:40
  if(k===energy)return count(p.hand,k)>1?0:15
  if(k==='MEG/124')return 18
  if(k==='MEG/130'||k==='ASC/181')return 20
  if(k==='SSP/177')return -2
  return null
 }
 function charge(p,u,fromJab=false){
  const id=u.m.id,n=count([...u.en],'F'),bank=count(p.discard,energy)
  const acceleration=p.b[0].m.id===mega&&p.b[0].en.includes('F')&&bank
  if(id===heavy||id===base){
   if(n>=3)return 0
   if(fromJab)return 400+n
   if(acceleration&&u!==p.b[0]&&bank>=3-n)return 60
   return (id===heavy?280:205)+n*40
  }
  if(id===rock&&!n&&on(p,moon))return fromJab?240:250
  if((id===riolu||id===mega)&&!n&&p.b[0]===u&&p.b.some(b=>[base,heavy].includes(b.m.id))&&bank)return 420
  if(id===moon&&n<2&&!on(p,rock))return 90
  if(id===riolu&&!n)return 75
  return 0
 }
 function hit(p,u,a,v){
  if(a.effect==='beam'&&!p.b.some(b=>b!==u&&b.m.id===moon))return 0
  if(protect(v,u,a))return 0
  const beam=a.effect==='beam'
  const mult=!beam&&u.m.type===v.m.weak?2:1
  const resist=!beam&&u.m.type===v.m.resist?30:0
  return Math.max(0,a.power*mult-resist-(v.shield||0))
 }
 function utility(p,u,a,v){
  const dmg=hit(p,u,a,v),left=hp(v)-v.dmg
  if(!dmg&&a.effect!=='jab')return 0
  const boosters=p.lock?0:count(p.hand,'MEG/124')
  const damage=dmg?dmg+boosters*30:0
  const payoff=damage>=left?500+v.m.prize*80:Math.min(left,dmg)
  const bank=count(p.discard,energy)
  const jab=a.effect==='jab'&&bank&&p.b.some(b=>b!==u&&charge(p,b,true)>0)
  // Prefer a one-turn acceleration line to a hit which cannot survive the return attack.
  const setup=jab?110+Math.min(3,bank)*22:0
  return payoff+setup-(a.effect==='recoil'&&u.dmg+70>=hp(u)?90:0)
 }
 function gustIndex(p,q){
  const active=q.b[0]
  const lead=p.b[0]
  const canRetreat=!lead.trap&&!['Asleep','Paralyzed'].includes(lead.status)&&
   lead.en.length>=lead.m.retreat-(lead.tool==='ASC/181'||!lead.tool&&p.hand.includes('ASC/181')?2:0)
  const canSwitch=canRetreat||(!p.lock&&p.hand.includes('MEG/130'))
  const canKO=v=>p.b.some(u=>(u===lead||canSwitch)&&options(p,u).some(a=>utility(p,u,a,v)>=500))
  if(canKO(active))return 0
  let best=0,value=0
  for(let i=1;i<q.b.length;i++){
   const v=q.b[i]
   if(!canKO(v))continue
   const s=v.m.prize*100+(v.m.name==='Dwebble'?40:0)+v.en.length*5
   if(s>value){value=s;best=i}
  }
  return best
 }
 return {search,charge,discard,utility,gustIndex,hit}
}
