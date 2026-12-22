'use strict'
// Additional effects used by the frozen Limitless opponents. These lists never seed the gene pool.
module.exports=function register({mons,raw,unit,remove,spend,draw,shuffle,fetch,clear,resolve,rand,hp,detach,redraw,gust,energyCards,attached,energies,counter}){
 const joker=require('./joker.cjs')
 const trainers='POR/71 TWM/165 MEG/127 POR/84 SSP/170 JTG/143 JTG/153 TWM/163 CRI/82 PRE/95 DRI/180 SSP/177 JTG/152 TEF/145 MEG/132'.split(' ')
 const move=(cost,power,effect='',extra=0)=>({cost,power,effect,extra,title:effect||'hit'})
 function add(id,ability,...moves){
  const [name,t,s]=raw[id],type={Colorless:'C',Grass:'G',Fire:'R',Darkness:'D',Fighting:'F',Psychic:'P',Lightning:'L',Water:'W',Metal:'M'}
  const [,kind,h]=s.match(/ - (\w+) - (\d+) HP /),[,w,r,c]=s.match(/Weakness: (\w+) Resistance: (\w+) Retreat: (\d+)/)
  mons[id]={id,name,ability,hp:+h,type:type[kind],weak:type[w],resist:type[r],retreat:+c,stage:t.includes('Stage 1')?1:0,parent:t.split('Evolves from ')[1],prize:name.startsWith('Mega ')?3:name.endsWith(' ex')?2:1,moves}
 }
 add('TEF/128',null,move('C',10),move('CC',30,'dig'))
 add('POR/62','Last-Ditch Catch',move('CCC',60,'return'))
 add('JTG/121',null,move('C',0,'exCount'),move('CCC',150,'shred'))
 add('SFA/39','Subjugating Chains',move('DD',0,'outburst'))
 add('MEG/77',null,move('F',130,'jab'),{...move('FF',270,'cooldown'),title:'Mega Brave'})
 add('MEG/75',null,move('F',70,'beam'))
 add('MEG/73','Heave-Ho Catcher',move('FFF',210,'recoil',70))
 add('MEG/74','Lunar Cycle',move('FF',50))
 add('DRI/10','Flower Curtain',move('CC',30))
 const kind=k=>raw[k][1]
 const isN=u=>u.m.name.startsWith("N's ")
 function stadium(p,q){
  if(p.joker&&p.field==='JTG/152')return
  const k=p.joker&&p.hand.includes('JTG/152')?'JTG/152':p.hand.find(k=>kind(k)==='Trainer - Stadium'&&p.field!==k)
  if(!k)return
  if(p.field){const owner=p.stadium?p:q;owner.discard.push(owner.stadium);owner.stadium=null}
  remove(p.hand,k);p.stadium=k;p.field=q.field=k
  for(const u of [...p.b,...q.b])u.mountain=k==='SSP/177'
  resolve(p,q)
 }
 function enter(p,u,t,hand){
  if(t===0)return
  if(p.field==='MEG/127'&&u.m.type!=='D')u.dmg+=20
  if(hand&&u.m.id==='POR/62'&&p.field!=='DRI/180'&&p.catch!==t){
   p.catch=t
   fetch(p,k=>kind(k)==='Trainer - Supporter'&&k==='MEG/119')||fetch(p,k=>kind(k)==='Trainer - Supporter')
   shuffle(p.deck)
  }
 }
 function recover(p,u,k){
  if(!u||!k||!remove(p.discard,k))return
  u.en+='GRWLPFDM'[energies.indexOf(k)]
 }
 function item(p,q,k){
  if(k==='POR/71'){
   const v=q.b.find(u=>u.en)
   if(v){spend(p,k);if(rand()<.5)detach(q,v,1)}
  }else if(k==='TWM/165'&&p.lostLast){
   spend(p,k);redraw(p,5);redraw(q,2)
  }else if(k==='CRI/82'&&q.prizes.length<=3&&q.hand.length){
   spend(p,k);q.deck.unshift(...shuffle(q.hand));q.hand=[];draw(q,3)
  }else if(k==='JTG/153'){
   const u=p.b.slice(1).filter(v=>isN(v)&&v.m.id!=='ASC/155'&&v.en.length<2).sort((a,b)=>b.en.length-a.en.length)[0],e=p.discard.find(x=>energies.includes(x))
   if(u&&e){spend(p,k);recover(p,u,e)}
  }else if(k==='TWM/163'&&p.hand.length>=4&&p.deck.length){
   spend(p,k)
   for(let i=0;i<3;i++)spend(p,p.joker?discardChoice(p):p.hand.find(x=>p.hand.lastIndexOf(x)!==p.hand.indexOf(x))||p.hand.at(-1))
   for(const type of ['Item','Tool','Supporter','Stadium'])fetch(p,x=>kind(x)==='Trainer - '+type)
   shuffle(p.deck)
  }else return false
  return true
 }
 function support(p,q){
  if(p.hand.includes('POR/84')&&p.prizes.length>q.prizes.length){
   const u=p.b.find(u=>u.m.stage===2&&u.en.length<2)
   const list=p.discard.filter(k=>energies.includes(k)).slice(0,2)
   if(u&&list.length){spend(p,'POR/84');for(const k of list)recover(p,u,k);return true}
  }
  const hurt=p.b.find(u=>u.m.prize===3&&u.dmg>=130)
  if(hurt&&spend(p,'MEG/132')){
   hurt.dmg=0;p.hand.push(...energyCards(hurt.en));hurt.en='';return true
  }
  if(p.hand.includes('SSP/170')&&p.deck.length&&(!p.joker||!p.hand.includes('MEG/119')||!p.b.some(b=>b.m.id==='ASC/137')&&p.b.some(b=>b.m.id==='ASC/136'))){
   spend(p,'SSP/170')
   for(let i=0;i<3;i++)findMon(p,k=>mons[k]?.prize>1)
   shuffle(p.deck);return true
  }
  if(p.hand.includes('TEF/145')&&p.deck.length>=2){
   spend(p,'TEF/145')
   const picked=[]
   for(let i=0;i<2;i++){
    const k=p.deck.find(x=>mons[x]?.parent&&p.b.some(u=>u.m.name===mons[x].parent))||p.deck.find(x=>energies.includes(x))||p.deck[0]
    remove(p.deck,k);picked.push(k)
   }
   shuffle(p.deck);p.deck.push(...picked.reverse());return true
  }
  return false
 }
 function lunar(p,t){
  if(p.counter&&p.hand.filter(k=>k==='MEE/6').length===1&&p.hand.length>3&&p.b.some(u=>counter.charge(p,u)>200))return
  if(p.lunar!==t&&p.b.some(u=>u.m.id==='MEG/75')&&p.b.some(u=>u.m.id==='MEG/74')&&p.deck.length>9&&spend(p,'MEE/6')){
   p.lunar=t;draw(p,3)
  }
 }
 function chains(p,t){
  if(p.joker&&joker.reset(p,t,clear))return
  if(p.chains===t||!p.b.some(u=>u.m.id==='SFA/39'))return
  const i=p.b.findIndex((u,i)=>i&&u.m.type==='D'&&u.m.id!=='SFA/39'&&u.en.length>=2)
  if(i<1||p.b[0].en.length>=2&&!p.b[0].blocked&&!p.b[0].status)return
  clear(p.b[0]);[p.b[0],p.b[i]]=[p.b[i],p.b[0]];p.chains=t;p.b[0].poison=true
 }
 function jab(p){
  for(let j=0;j<3&&p.b.length>1&&p.discard.includes('MEE/6');j++){
   const u=p.b.slice(1).sort((a,b)=>p.counter?counter.charge(p,b,true)-counter.charge(p,a,true):a.en.length-b.en.length)[0]
   if(p.counter&&!counter.charge(p,u,true))break
   recover(p,u,'MEE/6')
  }
 }
 function blocked(q,b){return b.m.tera||b.m.prize===1&&q.b.some(x=>x.m.id==='DRI/10')}
 function plan(p,a){
  const has=k=>a.deck.includes(k)
  p.plan=has('ASC/137')?'N':has('MEG/77')?'F':has('ASC/160')?'P':''
  p.pipeline=p.plan==='P'&&a.pipeline!==false
  p.joker=p.plan==='N'&&has('ASC/155')&&a.joker!==false
  p.stats=a.stats
 }
 function starter(p,m){
  if(p.joker)return m.id==='ASC/136'?500:m.id==='ASC/16'?250:m.id==='ASC/155'?-300:0
  if(m.id==='ASC/16')return 500
  if(m.id==='POR/62'||m.id==='ASC/142')return -180
  if(p.plan==='N')return m.name==="N's Zorua"?180:m.name==="N's Zekrom"?-120:0
  if(p.plan==='P')return m.name==='Dreepy'?75:m.name==='Dunsparce'?95:0
  if(p.plan==='F')return ['Riolu','Solrock'].includes(m.name)?120:0
  return 0
 }
 // Count evolution slots and cards already secured, including pending searches.
 function lineScores(p){
  const count=(xs,name)=>xs.filter(n=>n===name).length
  const board=p.b.map(u=>u.m.name),hand=p.hand.map(k=>mons[k]?.name)
  const roots=count(board,'Dreepy')+count(hand,'Dreepy')
  const middle=count(board,'Drakloak'),top=count(board,'Dragapult ex')
  const lines=roots+middle+top
  return {
   Dreepy:p.b.length===6?0:lines===0?160:lines===1?112:lines===2?84:10,
   Drakloak:roots>count(hand,'Drakloak')?125:8,
   'Dragapult ex':middle>count(hand,'Dragapult ex')&&!count(hand,'Dragapult ex')?(top?55:145):6
  }
 }
 function best(p,ok){
  const have=new Set([...p.b.map(u=>u.m.name),...p.hand.map(k=>raw[k][0])])
  const present=n=>have.has(n)
  const priority=p.pipeline?lineScores(p):null
  const ns=p.joker?joker.scores(p):null
  let choice,score=-1
  for(const k of p.deck){
   const m=mons[k]
   if(!m||!ok(k))continue
   const ready=p.b.some(u=>u.m.name===m.parent)
   let v=ready?50:!m.stage?30:5
   if(m.name==="N's Zekrom"&&p.plan==='N'&&!present(m.name))v=95
   if(m.name==="N's Zorua"&&!present(m.name))v=105
   if(m.name==='Dreepy'&&!present(m.name))v=100
   if(m.name==='Riolu'&&!present(m.name))v=95
   if(ready&&['Drakloak','Dragapult ex',"N's Zoroark ex",'Mega Lucario ex','Crustle','Umbreon ex'].includes(m.name))v=100
   if(m.name==='Lunatone'&&present('Solrock')||m.name==='Solrock'&&present('Lunatone'))v=85
   if(m.name==='Meowth ex'&&!p.hand.some(x=>kind(x)==='Trainer - Supporter'))v=75
   if(m.name==='Fezandipiti ex'&&p.lostLast)v=80
   if(p.wall&&p.plan==='F'&&['Solrock','Lunatone'].includes(m.name))v=135
   if(p.wall&&p.plan==='P'&&m.name==='Munkidori')v=88
   if(p.counter)v=Math.max(v,counter.search(p,k))
   if(present(m.name))v-=25
   if(p.hand.includes(k))v-=40
   if(priority&&Object.hasOwn(priority,m.name))v=priority[m.name]
   if(ns&&Object.hasOwn(ns,k))v=ns[k]
   if(p.clutchTarget&&k==='MEG/88'&&!present(m.name))v=200
   if(v>score){score=v;choice=k}
  }
  return choice
 }
 function findMon(p,ok){
  const k=best(p,ok)
  return k&&fetch(p,x=>x===k)
 }
 function discardChoice(p){
  const value=k=>{
   if(p.joker)return joker.discard(p,k)
   if(p.counter){const v=counter.discard(p,k);if(v!==null)return v}
   if(p.hand.indexOf(k)!==p.hand.lastIndexOf(k))return 0
   if(energies.includes(k))return p.plan==='N'&&p.hand.includes('JTG/153')?1:10
   if(mons[k])return p.b.some(u=>u.m.name===mons[k].parent)||k==='ASC/155'?12:6
   if(kind(k)==='Trainer - Supporter')return 7
   return 3
  }
  return p.hand.reduce((a,b)=>value(a)<=value(b)?a:b)
 }
 function charge(p,src){
  if(p.counter&&src.includes('MEE/6')){
   const u=p.b.slice().sort((a,b)=>counter.charge(p,b)-counter.charge(p,a))[0]
   if(counter.charge(p,u)>0){remove(src,'MEE/6');u.en+='F';return 'MEE/6'}
  }
  const goals=[]
  for(const u of p.b){
   let need='',v=0
   if(p.clutchTarget&&u.m.id==='MEG/88'){need='D';v=220}
   if(p.plan==='N'&&["N's Zorua","N's Zoroark ex"].includes(u.m.name)){need='DD';v=110}
   if(p.plan==='P'&&['Dreepy','Drakloak','Dragapult ex'].includes(u.m.name)){need='RP';v=85}
   if(p.plan==='F'&&['Mega Lucario ex','Riolu'].includes(u.m.name)){need='FF';v=85}
   if(p.plan==='F'&&u.m.id==='MEG/75'&&p.b.some(b=>b.m.id==='MEG/74')){need='F';v=70}
   if(u.m.name==='Crustle'){need='GCC';v=80}
   if(u.m.name==='Umbreon ex'){need='DC';v=80}
   if(u.m.name==='Munkidori'&&p.b.some(b=>b.dmg>=30)&&!u.en.includes('D')){need='D';v=92}
   if(p.wall&&u.m.id==='MEG/75'&&p.b.some(b=>b.m.id==='MEG/74')){need='F';v=140}
   if(p.wall&&u.m.id==='MEG/73'){need='FFF';v=125}
   if(p.wall&&u.m.id==='JTG/121'){need='CCC';v=115}
   if(!need)continue
   if(u.m.tera&&p.field==='ASC/197')need+='C'
   let held=u.en.toUpperCase()
   for(const e of u.en.toUpperCase())if(need.includes(e)){need=need.replace(e,'');held=held.replace(e,'')}
   for(const e of held)need=need.replace('C','')
   if(!need)continue
   const k=src.find(k=>energies.includes(k)&&need.includes('GRWLPFDM'[energies.indexOf(k)]))||(need.includes('C')&&src.find(k=>energies.includes(k)))
   if(k)goals.push({u,k,v:v+(p.b[0]===u?10:0)+u.en.length*4+u.m.stage*5})
  }
  if(!goals.length)return
  const {u,k}=goals.sort((a,b)=>b.v-a.v)[0]
  remove(src,k);u.en+='GRWLPFDM'[energies.indexOf(k)]
  return k
 }
 function record(p,u,a){
  if(!p.stats)return
  const key=u.m.name+' / '+a.title
  p.stats[key]=(p.stats[key]||0)+1
 }
 return {plan,charge,starter,record,best,findMon,discardChoice,trainers,enter,stadium,item,support,lunar,chains,jab,blocked,isN}
}
