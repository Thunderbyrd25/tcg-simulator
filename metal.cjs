'use strict'
function signal(p,mons,remove,shuffle){
 for(let i=0;i<2;i++){
  const needs=m=>p.b.filter(b=>b.m.name===m.parent).length-p.hand.filter(k=>mons[k]?.parent===m.parent).length
  const score=m=>100*Number(needs(m)>0)+40*Number(p.hand.some(k=>mons[k]?.name===m.parent))+
    (m.id==='TEF/114'?25:m.id==='PBL/65'?20:0)-30*Number(p.hand.includes(m.id))
  const k=p.deck.filter(k=>mons[k]?.stage&&mons[k].type==='M').sort((a,b)=>score(mons[b])-score(mons[a]))[0]
  if(!k)break
  remove(p.deck,k);p.hand.push(k)
 }
 shuffle(p.deck)
}
function recipient(p){
 // Reach three Metal for an attack, then five total Energy for Maximum Drilling.
 const score=u=>{
  const n=u.en.length,m=u.en.toUpperCase().split('M').length-1
  if(u.m.id==='PBL/65')return m<3?200+m:n<5?150+n:-10
  if(u.m.name==='Drilbur'&&p.hand.includes('PBL/65')&&m<3)return 130+m
  if(u.m.id==='CRI/61'&&(m<3||n<4))return 110+n
  if(u.m.id==='POR/55'&&(m<2||n<3))return 95+n
  return u===p.b[0]?70:0
 }
 return p.b.reduce((a,b)=>score(b)>score(a)?b:a)
}
module.exports={signal,recipient}
function recruit(p,mons){
 const names=p.b.map(b=>b.m.name)
 const order=['Genesect ex','Beldum','Drilbur']
 for(const name of order)if(!names.includes(name)){
  const id=p.deck.find(k=>mons[k]?.name===name)
  if(id)return id
 }
 return p.deck.find(k=>mons[k]?.name==='Beldum')
}
module.exports.recruit=recruit
