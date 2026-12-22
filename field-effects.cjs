'use strict'
const tools=['TWM/164','TWM/150','JTG/151']
const stadiums=['ASC/261','PFL/85','ASC/197','SFA/54']
function playStadium(p,q,remove){
 const k=p.hand.find(x=>stadiums.includes(x)&&p.field!==x&&
  !(x==='PFL/85'&&p.b.some(b=>b.m.id==='ASC/160'))&&
  !(x==='ASC/197'&&p.b.some(b=>b.m.tera)&&!q.b.some(b=>b.m.tera)))
 if(!k)return
 const owner=p.stadium?p:q
 if(owner.stadium){owner.discard.push(owner.stadium);owner.stadium=null}
 remove(p.hand,k);p.stadium=p.field=q.field=k
}
function academy(p,t,remove){
 if(p.field!=='SFA/54'||p.academy===t)return
 const metal=p.b.some(u=>u.m.ability==='Metal Maker'&&u.used!==t)
 const k=metal&&p.hand.includes('MEE/8')?'MEE/8':
  p.deck.length<=2&&p.hand.find(k=>p.hand.indexOf(k)!==p.hand.lastIndexOf(k))
 if(k&&remove(p.hand,k)){p.deck.push(k);p.academy=t}
}
function equip(p,remove){
 if(p.field==='ASC/261')return
 const u=p.b[0]
 if(!u.tool){
  if(u.m.name.startsWith("Lillie's ")&&remove(p.hand,'JTG/151'))u.tool='JTG/151'
  else if(!u.dmg&&remove(p.hand,'TWM/164'))u.tool='TWM/164'
  else if(remove(p.hand,'TWM/150'))u.tool='TWM/150'
 }
}
// Called for attack damage only, before KOs and independently of counter placement.
function damage(p,q,u,v,n,hp,active=true){
 if(n<=0)return
 if(active&&p.b.includes(u)&&v.en.includes('s'))u.dmg+=20*(v.en.split('s').length-1)
 const wasFull=v.dmg===0
 v.dmg+=n
 if(q.field==='ASC/261'||!v.tool){knockout(q,v,hp);return}
 if(v.tool==='TWM/164'&&wasFull&&v.dmg>=hp(v)){
  v.dmg=hp(v)-10;q.discard.push(v.tool);v.tool=null
 }else if(v.tool==='TWM/150'&&active&&u.en&&p.b.includes(u)&&p.b.length>1){
  const dst=p.b.slice(1).find(b=>b!==u&&b.en.length>1)||p.b.slice(1).find(b=>b!==u)
  if(dst){dst.en+=u.en[0];u.en=u.en.slice(1)}
 }else if(v.tool==='JTG/151'&&v.m.name.startsWith("Lillie's ")&&v.dmg>=hp(v)){
  v.prizeDiscount=1
 }
 knockout(q,v,hp)
}
function knockout(q,v,hp){
 if(v.dmg<hp(v))return
 q.lostToDamage=true
 if(v.en.includes('y')&&!q.legacyUsed){q.legacyUsed=true;v.prizeDiscount=(v.prizeDiscount||0)+1}
}
module.exports={tools,stadiums,playStadium,academy,equip,damage}
