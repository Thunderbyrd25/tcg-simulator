'use strict'
const bird='MEG/88',apple='PRE/11',grass='MEE/1'
function plan(p,q){
 if(!p.clutchPilot)return
 const lead=q.b[0]
 // Only infer the matchup from the visible board. A Clutch KO is also valuable.
 const helper=b=>b.m.name==='Celebi'
 const orchard=q.b.some(b=>['Applin','Dipplin','Hydrapple ex','Teal Mask Ogerpon ex'].includes(b.m.name))
 const stall=q.b.find(helper)
 const finishing=p.b.some(b=>b.m.id==='ASC/137'&&b.en.includes('DD')&&!b.blocked)&&p.b.some(b=>b.m.id==='ASC/155')
 const developing=p.b.some(b=>b.m.id==='ASC/136'||b.m.id==='ASC/137')
 const threat=q.b.some(b=>b.m.id===apple||b.m.id==='PRE/12'&&b.en.length>=2)
 const pivot=p.b[0].m.id===bird||p.b.some(b=>b.m.id==='SFA/39')||p.field==='JTG/152'&&p.b[0].m.name.startsWith("N's ")
 const resource=p.hand.includes('MEE/7')&&!p.b.some(b=>b.m.id==='ASC/137'&&b.en==='D'&&p.b.some(x=>x.m.id==='ASC/155'))
 const ready=p.b.some(b=>b.m.id==='MEG/88'&&b.en.includes('D'))
 p.clutchTarget=orchard&&stall&&(ready||threat&&pivot&&resource&&developing)&&!finishing&&!stall.dig&&!stall.basicGuard&&
  (stall===lead||p.hand.includes('MEG/114'))?stall:null
}
function pull(p,q,clear,spend){
 const i=q.b.indexOf(p.clutchTarget)
 if(i<1||!p.hand.includes('MEG/114'))return false
 const start=p.b[0],y=p.b.find(b=>b.m.id===bird&&b.en.includes('D')&&!b.blocked)
 if(!y||y.status||start!==y&&!(p.b.some(b=>b.m.id==='SFA/39')||
   (!start.trap&&!start.status&&(start.en.length>=start.m.retreat||p.field==='JTG/152'&&start.m.name.startsWith("N's ")))||
   (!p.lock&&p.hand.includes('MEG/130'))))return false
 spend(p,'MEG/114');clear(q.b[0]);[q.b[0],q.b[i]]=[q.b[i],q.b[0]]
 return true
}
function pivot(p,t,clear){
 if(!p.clutchTarget)return false
 const i=p.b.findIndex(b=>b.m.id===bird&&b.en.includes('D'))
 if(i===0)return true
 if(i<0||p.chains===t||!p.b.some(b=>b.m.id==='SFA/39'))return false
 const u=p.b[0]
 // Prefer a free retreat over poisoning Yveltal.
 if(!u.trap&&!u.status&&(!u.m.retreat||p.field==='JTG/152'&&u.m.name.startsWith("N's ")))return true
 clear(u);[p.b[0],p.b[i]]=[p.b[i],u];p.b[0].poison=true;p.chains=t
 return true
}
function ripen(p,u,t,remove){
 if(u.used===t||!p.hand.includes(grass))return
 // Don't prolong a trap by healing Celebi. Charge the replacement instead.
 const rate=b=>{
  const missing=b.en.length<2
  if(b.trap&&b.m.name==='Celebi')return -1
  if(b.m.id===apple&&missing)return 200+b.en.length*10
  if(b.m.id==='PRE/12'&&b.en.length<3)return 120
  return (b===p.b[0]?20:0)+Math.min(30,b.dmg)+(b.m.id===apple?15:0)
 }
 const target=p.b.reduce((a,b)=>rate(b)>rate(a)?b:a)
 if(rate(target)<0)return
 remove(p.hand,grass);target.en+='G';target.dmg=Math.max(0,target.dmg-30);u.used=t
}
function traverse(p,mons,raw,remove,shuffle){
 for(let i=0;i<3;i++){
  const board=p.b.map(b=>b.m.name),have=[...board,...p.hand.map(k=>raw[k][0])]
  let best,score=-1
  for(const k of p.deck){
   const m=mons[k]
   if(m?.type!=='G'&&raw[k][1]!=='Trainer - Stadium')continue
   const name=raw[k][0]
   const value=(name==='Applin'?110:name==='Dipplin'?100:name==='Hydrapple ex'?95:
    m?.parent&&board.includes(m.parent)?90:name==='Teal Mask Ogerpon ex'?80:m?30:40)
    -have.filter(x=>x===name).length*60
   if(value>score){best=k;score=value}
  }
  if(!best)break
  remove(p.deck,best);p.hand.push(best)
 }
 shuffle(p.deck)
}
module.exports={plan,pull,pivot,ripen,traverse}

