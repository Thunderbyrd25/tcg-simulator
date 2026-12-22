'use strict'
const {allocate}=require('./broadcast.cjs')
const fs=require('node:fs'), path=require('node:path')
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads')
const out=path.join(__dirname,'training-v2')
fs.mkdirSync(out,{recursive:true})
const file=n=>path.join(n==='cards.json'?__dirname:out,n)
const metal=require('./metal.cjs')
const library=require("./effect-library.cjs")
const raw=JSON.parse(fs.readFileSync(file('cards.json'),'utf8'))
const types={Grass:'G',Fire:'R',Water:'W',Lightning:'L',Psychic:'P',Fighting:'F',Darkness:'D',Metal:'M',Dragon:'N',Colorless:'C'}
const se=require('./special-energy.cjs')
const energies=['MEE/1','MEE/2','MEE/3','MEE/4','MEE/5','MEE/6','MEE/7','MEE/8']
const colors='GRWLPFDM'
const fieldEffects=require('./field-effects.cjs')
const extraTrainers=require('./trainer-effects.cjs')
const trainers=['POR/81','POR/80','SCR/133','MEG/119','MEG/130','POR/72','PFL/87','WHT/84','MEG/125','TEF/144','PRE/113','MEG/124','MEG/114','POR/82','MEG/131','ASC/181','ASC/187','TEF/154','POR/76','ASC/196','CRI/108','SSP/185',...extraTrainers.items,...extraTrainers.supporters,...fieldEffects.stadiums,...fieldEffects.tools]
const mons={},byName={},lines=[],seen=new Set()
function attacks(s){
 s=s.trim().replace(/^Tera As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks .*? \. /,'')
 const pivot='C Trading Places Switch this Pokémon with 1 of your Benched Pokémon. '
 if(s.startsWith(pivot)){
  const rest=attacks(s.slice(pivot.length))
  return rest.length?[{cost:'C',power:0,extra:0,title:'Trading Places',effect:'pivot'},...rest]:[]
 }
 const found=[...s.matchAll(/(?:^| )([GRWLPFDMNC]{1,5}|0) ([^0-9.]{2,46}?) (\d+)([+×]?)(?= |$)/g)]
 if(!found.length||found[0].index!==0)return []
 const moves=[]
 for(let i=0;i<found.length;i++){
  const m=found[i],text=s.slice(m.index+m[0].length,found[i+1]?.index).trim()
  let power=+m[3],effect='',extra=0
  if(!power || m[4]==='×')return []
  if(text || m[4]){
   const rules=[
    [/^Flip a coin until you get tails\. This attack does (\d+) more damage for each heads\.$/,'streak'],
    [/^During your next turn, this Pokémon can't (?:attack|use attacks)\.$/,'skip'],
    [/^During your opponent's next turn, they can't play any Item cards from their hand\.$/,'lock'],
    [/^Your opponent's Active Pokémon is now (?:Confused|Poisoned|Burned|Asleep|Paralyzed)\.$/,'status'],
    [/^Flip a coin\. If heads, your opponent's Active Pokémon is now (?:Confused|Poisoned|Burned|Asleep|Paralyzed)\.$/,'chanceStatus'],
    [/^Discard (?:an|(\d+)|all) Energy from this Pokémon\.$/,'discard'],
    [/^Discard an Energy from your opponent's Active Pokémon\.$/,'drain'],
    [/^Flip a coin\. If heads, discard an Energy from your opponent's Active Pokémon\.$/,'coinDrain'],
    [/^Flip a coin\. If tails, this attack does nothing\.$/,'fail'],
    [/^Draw a card\.$/,'one'],
    [/^During your opponent's next turn, this Pokémon takes (\d+) less damage from attacks \(after applying Weakness and Resistance\) \.$/,'shield'],
    [/^This attack does (\d+) more damage for each damage counter on this Pokémon\.$/,'rage'],
    [/^This attack does (\d+) more damage for each Energy attached to your opponent's Active Pokémon\.$/,'energy'],
    [/^This attack's damage isn't affected by Resistance\.$/,'pierce'],
    [/^This attack's damage isn't affected by any effects on your opponent's Active Pokémon\.$/,'shred'],
    [/^Put (\d+) damage counters on your opponent's Benched Pokémon in any way you like\.$/,'counters'],
    [/^This attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\. \(Don't apply Weakness and Resistance for Benched Pokémon\.\)$/,'snipe'],
    [/^Draw (\d+) cards?\.$/,'draw'],
    [/^This Pokémon also does (\d+) damage to itself\.$/,'recoil'],
    [/^Flip a coin\. If heads, this attack does (\d+) more damage\.$/,'coin'],
    [/^If your opponent's Active Pokémon is a Pokémon ex, this attack does (\d+) more damage\.$/,'ex'],
    [/^If your opponent's Active Pokémon is an Evolution Pokémon, this attack does (\d+) more damage\.$/,'evolved'],
    [/^If your opponent's Active Pokémon already has any damage counters on it, this attack does (\d+) more damage\.$/,'wounded'],
    [/^This attack does (\d+) more damage for each of your Benched Pokémon\.$/,'bench'],
    [/^During your next turn, this Pokémon can't use .+\.$/,'cooldown'],
    [/^During your opponent's next turn, the Defending Pokémon can't retreat\.$/,'trap'],
    [/^Heal (\d+) damage from this Pokémon\.$/,'heal']
   ]
   const rule=rules.find(([re])=>re.test(text))
   if(!rule)return []
   if(rule[1]==='cooldown'&&!text.endsWith('use '+m[2]+'.'))return []
   effect=rule[1];extra=Number(text.match(rule[0])[1]||0)
  }
  if(effect==='discard')extra=text.startsWith('Discard all')?99:extra||1
  if(effect==='one'){effect='draw';extra=1}
  const status=text.match(/now (Confused|Poisoned|Burned|Asleep|Paralyzed)/)?.[1]
  moves.push({status,cost:m[1]==='0'?'':m[1],power,effect,extra,title:m[2]})
 }
 return moves
}
for(const [id,[name,kind,text]] of Object.entries(raw)){
 const head=text.match(/ - (\w+) - (\d+) HP /),tail=text.match(/ Weakness: (\w+) Resistance: (\w+) Retreat: (\d+)/)
 if(!head||!tail||!kind.startsWith('Pok')||seen.has(text)||name.startsWith('Mega ')&&!name.endsWith(' ex'))continue
 seen.add(text)
 const stage=kind.includes('Stage 2')?2:kind.includes('Stage 1')?1:0
 const parent=kind.split('Evolves from ')[1]
 let body=text.slice(text.indexOf(kind)+kind.length,tail.index).trim()
 let ability=body.match(/^Ability: (Psychic Draw|Run Away Draw|Recon Directive|Run Errand|Adrena-Power|Trade|Adrena-Brain|Mysterious Rock Inn|Flip the Script) /)?.[1]
 if(ability)body=body.replace(/^Ability: .*? (?=[GRWLPFDMNC]{1,5} [A-Z])/,'')
 const exact={
  'ASC/137':['DD','Night Joker','copy',0],
  'ASC/142':['CCC','Cruel Arrow','arrow',100],
  'DRI/11':['C','Ascension','ascend',0]
 }[id]
 ability=({'BLK/67':'Metallic Signal','PRE/11':'Ripening Charge','PRE/12':'Teal Dance','TEF/114':'Metal Maker','SSP/76':'Skyliner','PRE/36':'Cursed Blast','PRE/37':'Cursed Blast','SFA/47':'Plasma Bane'})[id]||ability
 const special={
  'PBL/65':[['MM','Undermine','mill',90,2],['MMM','Maximum Drilling','drilling',200]],
  'CRI/61':[['M','Bounce Back','forceAfter',60],['MMMC','Metallic Hammer','hammer',150]],
  'BLK/67':[['MMC','Protect Charge','shield',150,30]],
  'POR/55':[['MMC','Sonic Ripper','ripper',220,220]],
  'PRE/11':[['CC','Syrup Storm','syrup',30]],
  'MEG/12':[['G','Traverse Time','traverse',0],['G','Solar Cutter','',30]],
  'DRI/17':[['G','Energy Loop','loop',50]],
  'ASC/33':[['CC','Back Draft','backDraft',0],['RRC','Flamebody Cannon','flamebody',90]],
  'TWM/39':[['C','Allure','draw',0],['RC','Ground Melter','melter',60]],
  'PRE/12':[['GGG','Myriad Leaf Shower','bothEnergy',30]],
  'PRE/166':[['C','Burst Roar','roar',0],['LF','Bellowing Thunder','bolt',0]],
  'PRE/35':[['P','Come and Get You','recoverDusk',0],['PP','Mumble','',30]],
  'PRE/36':[['PP','Will-O-Wisp','',50]],
  'PRE/37':[['PPC','Shadow Bind','trap',150]],
  'SSP/76':[['PPC','Eon Blade','skip',200]],
  'TEF/114':[['MCC','Beam','',60]],
  'JTG/63':[['P','Wrack Down','',60],['PP','Conjoined Beams','conjoined',130]],
  'SFA/47':[['WWMMC','Trifrost','trifrost',110]],
  'PBL/29':[['P','All-You-Can-Yeet','discardHand',0],['CC','Headbutt','',20]],
  'SSP/78':[['P','Painful Memories','memories',0]],
  'SSP/79':[['C','Full Heart','heart',0],['PP','Guardian Burst','guardian',160]],
  'SSP/80':[['PC','Neurokinesis','neuro',10]],
  'ASC/76':[['PC','Full Moon Rondo','rondo',20]],
  'TWM/107':[['FF','Prize Count','prizeCount',50]]
 }[id]
 let moves=special?special.map(([cost,title,effect,power,extra=effect==='draw'?2:0])=>({cost,title,effect,power,extra})):exact?[{cost:exact[0],title:exact[1],effect:exact[2],power:exact[3],extra:0}]:attacks(body)
 if(!moves.length)moves=library.compile(id,attacks)
 if(!moves.length)continue
 mons[id]={ability,tera:body.startsWith('Tera '),id,name,stage,parent,moves,hp:+head[2],type:types[head[1]],weak:types[tail[1]],resist:types[tail[2]],retreat:+tail[3],prize:name.startsWith('Mega ')?3:name.endsWith(' ex')?2:1}
 ;(byName[name]??=[]).push(id)
}
function lineage(id){
 const m=mons[id]
 if(!m.stage)return [[id]]
 return (byName[m.parent]||[]).filter(p=>mons[p].stage===m.stage-1).flatMap(p=>lineage(p).map(l=>[...l,id]))
}
for(const m of Object.values(mons))if(m.moves.length)lines.push(...lineage(m.id))
const pool=[...new Set(lines.flat())]
let state=1
function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
const int=n=>Math.floor(rand()*n), pick=a=>a[int(a.length)]
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=int(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const {weakness}=require('./strategies.cjs')
const need=se.cost
const extended=extraTrainers.register({mons,raw,remove,shuffle,spend,fetch,gust,clear,need})
const strategies=require('./strategies.cjs')({lines,mons,trainers,pick,rand})
function build(g){
 const counts={},need=[],names=new Set()
 for(let i=0;i<g.l.length;i++){
  const line=lines[g.l[i]]
  for(let j=0;j<line.length;j++){
   const k=line[j],m=mons[k]
   if(names.has(m.name))return null
   names.add(m.name)
   counts[k]=Math.max(1,g.c[i]-j+g.e[i]*(j>0))
   if(['Adrena-Power','Adrena-Brain'].includes(m.ability))need.push('D')
   for(const a of m.moves)for(const c of a.cost)if(colors.includes(c))need.push(c)
  }
 }
 if(!need.length)need.push(colors[g.color])
 const relevant=Object.keys(counts).map(k=>mons[k])
 const useful=t=>{
  if(t==='ASC/209')return g.weights[trainers.indexOf('ASC/207')]>0
  if(t==='JTG/151')return relevant.some(m=>m.name.startsWith("Lillie's "))
  if(t==='ASC/197')return !relevant.some(m=>m.tera)
  if(t==='PFL/85')return !relevant.some(m=>m.moves.some(a=>a.effect==='counters'))
  if(t==='PRE/112')return need.includes('D')&&relevant.some(m=>m.type==='D')
  if(t==='POR/117')return need.includes('P')&&relevant.some(m=>m.type==='P')
  if(t==='ASC/193')return relevant.some(m=>m.prize===3)
  if(t==='PRE/102')return need.includes('G')||relevant.some(m=>m.type==='G')
  if(t==='CRI/83')return g.weights[trainers.indexOf(t)]>=2
  return true
 }
 const eligible=trainers.filter((t,i)=>i===0?relevant.some(m=>m.prize===1):i===2?new Set(need).size>1:i===6||i===7?relevant.some(m=>m.stage):i===8?relevant.some(m=>m.stage===2):i===9?relevant.some(m=>!m.stage&&m.hp<=70):i===11||i===16?relevant.some(m=>m.type==='F'):useful(t))
 let slots=60-Object.values(counts).reduce((x,y)=>x+y,0)-g.energy
 if(slots<0)return null
 for(let a=0;a<4&&slots;a++)for(const i of g.order){
  const k=trainers[i]
  if(extraTrainers.ace.includes(k)&&(extraTrainers.ace.includes(g.special)||extraTrainers.ace.some(x=>counts[x])))continue
  if(slots&&eligible.includes(k)&&a<g.weights[i]){counts[k]=(counts[k]||0)+1;slots--}
 }
 if(slots>9||Object.keys(counts).some(k=>mons[k]?.ability==='Trade')&&!Object.keys(counts).some(k=>mons[k]?.name.startsWith("N's ")&&mons[k].ability!=='Trade'))return null
 // Preserve the evolved Energy budget. Fill gaps with legal utility cards.
 const fallback=['MEG/119','POR/81','MEG/114','MEG/131','TEF/144','ASC/196','MEG/130']
 for(let copies=1;slots&&copies<=4;copies++)for(const k of fallback){
  if(slots&&eligible.includes(k)&&(counts[k]||0)<copies){
   counts[k]=(counts[k]||0)+1
   slots--
  }
 }
 if(slots)return null
 for(let i=0;i<g.energy;i++){
  const k=energies[colors.indexOf(need[(i+g.color)%need.length])]
  counts[k]=(counts[k]||0)+1
 }
 if(g.special!==se.cards.t||relevant.some(m=>m.name.startsWith("Team Rocket's ")))se.substitute(g,counts,energies,colors,extraTrainers.ace)
 return Object.entries(counts).flatMap(([id,n])=>Array(n).fill(id))
}
function agent(parent,role,donors){
 for(let tries=0;;tries++){
  const n=2+int(3),seq=f=>Array.from({length:n},f)
  let g
  if(!parent||tries>7)g={l:seq(()=>int(lines.length)),c:seq(()=>2+int(3)),e:seq(()=>int(2)),energy:10+int(12),color:int(8),order:shuffle(trainers.map((_,i)=>i)),weights:trainers.map(()=>int(5)),p:Array.from({length:10},rand)}
  else{
   g={...parent,l:parent.l.slice(),c:parent.c.slice(),e:parent.e.slice(),order:parent.order.slice(),weights:parent.weights.slice(),p:parent.p.slice()}
   // Let descendants add a backup line or trim one instead of fixing the parent's line count.
   const resize=rand()
   if(resize<.08&&g.l.length<4){g.l.push(int(lines.length));g.c.push(2+int(3));g.e.push(int(2))}
   else if(resize>.94&&g.l.length>2){
    const slot=int(g.l.length)
    for(const block of [g.l,g.c,g.e])block.splice(slot,1)
   }
   const i=int(g.l.length)
   if(rand()<.49)g.l[i]=int(lines.length)
   g.c[i]=2+int(3);g.e[i]=int(2)
   g.energy=Math.min(23,Math.max(9,g.energy+int(5)-2))
   g.weights[int(trainers.length)]=int(5)
   if(rand()<.22)shuffle(g.order)
   g.p[int(g.p.length)]=rand()
  }
  if(rand()<.22){
   g.special=rand()<.2?null:pick(se.ids)
   g.specialN=1+int(4)
  }
  if(role!==undefined)strategies.shape(g,role,donors)
  if(role===4&&extraTrainers.ace.includes(g.special))g.special=null
  const deck=build(g)
  if(deck)return {g,deck,score:0}
 }
}
function draw(p,n){while(n--&&p.deck.length)p.hand.push(p.deck.pop())}
function remove(a,x){const i=a.indexOf(x);if(i<0)return false;a.splice(i,1);return true}
function unit(k,t){return {m:mons[k],stack:[k],turn:t,dmg:0,en:'',blocked:''}}
const counter=require('./counterplan.cjs')({hp,protect,options})
let meta
function enableMeta(){
 if(!meta)meta=require('./meta-effects.cjs')({mons,raw,unit,remove,spend,draw,shuffle,fetch,clear,resolve,rand,hp,detach,redraw,gust,energyCards,attached,energies,counter})
 return meta
}
const joker=require('./joker.cjs')
const orchard=require('./orchard.cjs')
function place(p,t){
 const basics=p.hand.filter(k=>mons[k]?.stage===0)
 basics.sort((a,b)=>rank(p,mons[b])-rank(p,mons[a]))
 for(const k of basics)if(p.b.length<6&&(!p.joker||joker.bench(p,k,t))){remove(p.hand,k);const u=unit(k,t);p.b.push(u);if(meta)meta.enter(p,u,t,true)}
}
function rank(p,m){return (p.metalPlan&&m.id==='PBL/46'?400:0)+(meta?meta.starter(p,m):0)+m.hp*p.ai[0]+Math.max(0,...m.moves.map(x=>x.power/(1+x.cost.length*p.ai[1])))-p.ai[2]*40*(m.prize-1)}
function setup(a,prizeCount=6){
 const p={promote:a.promote,owner:a.role===undefined?null:a,extraDraw:0,observeHand:a.observeHand,trace:a.trace,oldWall:a.oldWall,prizeCount,legacyCounters:a.legacyCounters,discard:[],deck:a.deck.slice(),b:[],hand:[],ai:a.g.p,miss:0}
 p.metalPlan=a.deck.includes('PBL/65')&&a.deck.includes('BLK/67')
 p.clutchPilot=a.clutchPilot===true&&a.deck.includes('MEG/88')
 if(meta)meta.plan(p,a)
 do{shuffle(p.deck);p.miss++}while(!p.deck.slice(-7).some(k=>mons[k]?.stage===0))
 draw(p,7);place(p,0);p.prizes=p.deck.splice(-prizeCount)
 return p
}
function fetch(p,fn){
 const k=p.deck.find(fn)
 if(!k)return false
 remove(p.deck,k);p.hand.push(k);return true
}
function spend(p,k){
 if(!remove(p.hand,k))return false
 ;(p.discard??=[]).push(k)
 return true
}
function energyCards(str){return Array.from(str,c=>se.cards[c]||energies[colors.indexOf(c)])}
function detach(p,u,n){
 ;(p.discard??=[]).push(...energyCards(u.en.slice(0,n)))
 u.en=u.en.slice(n)
}
function attached(u){
 return [...u.stack,...energyCards(u.en),...(u.tool?[u.tool]:[])]
}
function inventory(p){
 return [...p.deck,...p.hand,...p.prizes,...(p.stadium?[p.stadium]:[]),...(p.discard||[]),...p.b.flatMap(attached)].sort()
}
function evolve(p,t,q){
 if(t===1)return
 for(const u of p.b)if(u.turn<t){
  let k=p.hand.find(x=>mons[x]?.parent===u.m.name)
  if(meta&&p.wall&&u.m.name==='Drakloak'&&p.b.some(b=>b.m.name==='Dragapult ex'))k=undefined
  if(!p.lock&&!u.m.stage&&p.hand.includes('MEG/125')){
   const skip=p.hand.find(x=>mons[x]?.stage===2&&byName[mons[x].parent]?.some(y=>mons[y].parent===u.m.name))
   if(skip){spend(p,'MEG/125');k=skip}
  }
  if(k){remove(p.hand,k);u.stack.push(k);u.m=mons[k];u.turn=t;clear(u)
   if(u.m.ability==='Psychic Draw'){
    const n=1+u.m.stage
    if(p.owner)p.extraDraw+=Math.min(p.deck.length,n)
    draw(p,n)
   }
   if(meta){u.mountain=p.field==='SSP/177';if(k==='MEG/73')gust(q,true,p)}}
 }
}
// In open self-play judge accessible paths by their damage after prevention and time to attack.
function answerValue(m,v,en=''){
 let best=0
 for(const a of m.moves){
  if(protect(v,{m},a))continue
  const hits=Math.ceil((hp(v)-v.dmg)/Math.max(1,a.power*(m.type===v.m.weak?2:1)))
  const turns=need({en},a).length+hits
  if(a.power>0)best=Math.max(best,1/turns)
 }
 return best
}
function findAnswer(p,legal){
 if(!p.breaker)return false
 let best=0,key
 for(const k of p.deck){
  const m=mons[k]
  if(!m||!legal(k))continue
  const pre=p.b.find(u=>u.m.name===m.parent)
  if(m.stage&&!pre||!m.stage&&p.b.length>=6)continue
  const v=answerValue(m,p.breaker,pre?.en)*(p.b.some(x=>x.m.name===m.name) ? 0.5 : 1)
  if(v>best){key=k;best=v}
 }
 return key&&fetch(p,k=>k===key)
}
function attach(p,src,t){
 if(src===p.hand&&p.hand.some(k=>se.tokens[k])){
  const k=se.manual(p,t,{need,remove,draw,shuffle,mons,unit,meta})
  if(k)return k
 }
 if(src.includes('MEE/8')&&p.b.some(b=>b.m.id==='PBL/65')){
  const u=metal.recipient(p)
  if(u.m.id==='PBL/65'&&(u.en.length<5||u.en.toUpperCase().split('M').length<4)){remove(src,'MEE/8');u.en+='M';return 'MEE/8'}
 }
 if(meta){const k=meta.charge(p,src);if(k)return k}
 if(p.b.some(x=>x.dmg)){
  const support=p.b.find(x=>x.m.ability==='Adrena-Brain'&&!x.en.toUpperCase().includes('D'))
  if(support&&remove(src,'MEE/7')){support.en+='D';return 'MEE/7'}
 }
 const priority=p.answerType&&!p.breaker?p.b.slice().sort((a,b)=>Number(b.m.type===p.answerType)-Number(a.m.type===p.answerType)):p.breaker?p.b.slice().sort((a,b)=>answerValue(b.m,p.breaker,b.en)-answerValue(a.m,p.breaker,a.en)):p.b
 for(const u of priority){
  if(u.m.ability==='Adrena-Power'&&!powered(u)&&u.en.toUpperCase().includes('FF')&&remove(src,'MEE/7')){u.en+='D';return 'MEE/7'}
  const costs=u.m.moves.map(a=>need(u,a,p.field)).filter(Boolean).sort((a,b)=>a.length-b.length)
  if(!u.m.moves.length&&!u.en)costs.push('C')
  for(const missing of costs){
   const k=src.find(x=>energies.includes(x)&&missing.includes(colors[energies.indexOf(x)]))||(missing.includes('C')&&src.find(x=>energies.includes(x)))
   if(k){remove(src,k);u.en+=colors[energies.indexOf(k)];return k}
  }
 }
}
function powered(u){return u.m.ability==='Adrena-Power'&&se.provides(u,'D')>0}
function hp(u){return u.m.hp+(u.m.type==='G'?20*se.count(u,'g'):0)+(powered(u)?100:0)-(u.mountain&&u.m.stage===2?30:0)}
function clear(u){u.damageGuard=false;u.weaken=0;u.basicGuard=false;u.status='';u.burn=false;u.poison=false;u.blocked='';u.shield=0;u.trap=false;u.dig=false}
const promote=require('./promote.cjs')({hp,protect,need,weakness,energies,colors,powered})
function resolve(p,q,inTurn=true){
 const oldP=p.b[0],oldQ=q.b[0]
 for(const [owner,other] of [[q,p],[p,q]]){
  for(let i=owner.b.length-1;i>=0;i--){
   const u=owner.b[i]
   se.check(u,owner)
   if(u.dmg<hp(u))continue
   if(inTurn&&owner===q)owner.lostLast=true
   owner.b.splice(i,1)
   ;(owner.discard??=[]).push(...attached(u))
   other.hand.push(...other.prizes.splice(0,Math.max(0,u.m.prize-(u.prizeDiscount||0))))
  }
 }
 if(q.b[0]!==oldQ)promote(q,p)
 if(p.b[0]!==oldP)promote(p,q)
}
function checkup(p,q,coin=rand){
 for(const side of [p,q]){
  const u=side.b[0]
  if(!u)continue
  se.refresh(u)
  if(u.poison)u.dmg+=10
  if(u.burn){u.dmg+=20;if(coin()<.5)u.burn=false}
  if(u.status==='Asleep'&&coin()<.5)u.status=''
  if(side===p&&u.status==='Paralyzed')u.status=''
 }
 resolve(p,q,false)
}
function abilities(p,t){
 const draw=(p,n)=>{
  const count=Math.min(p.deck.length,n)
  if(p.owner)p.extraDraw+=count
  for(let i=0;i<count;i++)p.hand.push(p.deck.pop())
 }
 for(const u of p.b.slice()){
  if(u.m.ability==='Metallic Signal'&&p.deck.length&&u.used!==t){
   u.used=t;metal.signal(p,mons,remove,shuffle);continue
  }
  if(u.m.ability==='Ripening Charge'){orchard.ripen(p,u,t,remove);continue}
  if((p.field==='DRI/180'&&u.m.type==='C')||u.used===t||!u.m.ability||p.deck.length<4)continue
  u.used=t
  if(u.m.ability==='Teal Dance'&&remove(p.hand,'MEE/1')){u.en+='G';draw(p,1)}
  if(u.m.ability==='Metal Maker'){
   const rest=[]
   for(const k of p.deck.splice(-4)){
    if(k==='MEE/8')metal.recipient(p).en+='M'
    else rest.push(k)
   }
   p.deck.unshift(...shuffle(rest))
  }
  if(u.m.ability==='Flip the Script'&&p.lostLast&&p.flip!==t){p.flip=t;draw(p,3)}
  if(u.m.ability==='Run Errand'&&p.b[0]===u&&p.errand!==t){p.errand=t;draw(p,2)}
  if(u.m.ability==='Run Away Draw'&&p.b.length>1){
   draw(p,3);remove(p.b,u);p.deck.push(...attached(u));shuffle(p.deck)
  }
  if(u.m.ability==='Trade'&&p.hand.length>1&&(!meta||p.deck.length>7+p.ai[3]*6)){
   const k=meta?meta.discardChoice(p):p.hand.find(x=>p.hand.indexOf(x)!==p.hand.lastIndexOf(x))
   if(k){spend(p,k);draw(p,2)}
  }
  if(u.m.ability==='Recon Directive'&&(!meta||p.deck.length>6)){
   if(p.owner)p.extraDraw++
   const a=p.deck.pop(),b=p.deck.pop()
   const value=k=>{
    if(!p.pipeline)return mons[k]?.parent===u.m.name?3:energies.includes(k)?2:1
    if(p.hand.includes(k))return 1
    if(mons[k]?.parent===u.m.name&&!p.b.some(v=>v.m.name==='Dragapult ex'))return 10
    if(mons[k]?.name==='Drakloak'&&p.b.some(v=>v.m.name==='Dreepy'))return 9
    if(k==='SCR/133'&&!p.hand.some(x=>energies.includes(x)))return 8
    if(k==='MEG/119'&&p.hand.length<4)return 7
    if(energies.includes(k)&&!u.en.includes(colors[energies.indexOf(k)]))return 6
    return ['POR/81','MEG/131','TEF/144'].includes(k)?4:2
   }
   if(value(a)>=value(b)){p.hand.push(a);p.deck.unshift(b)}
   else{p.hand.push(b);p.deck.unshift(a)}
  }
 }
}
function expected(a,target,p){
 const factors={rage:(p.b[0].dmg||0)/10,energy:se.total(target),bench:p.b.length-1,wounded:Number(target.dmg>0),ex:Number(target.m.prize>1),evolved:Number(target.m.stage>0),coin:.5}
 return a.power+a.extra*(factors[a.effect]||0)
}
function protect(target,source,a){
 return (target.dig||target.damageGuard||target.basicGuard&&!source.m.stage||target.m.ability==='Mysterious Rock Inn'&&source.m.prize>1)&&a.effect!=='shred'
}
function transfer(p,q,t){
 for(const u of p.b){
  if(u.m.ability!=='Adrena-Brain'||!se.provides(u,'D')||u.moved===t)continue
  const source=p.b.reduce((a,b)=>b.dmg>a.dmg?b:a)
  if(!source.dmg||!q.b.length)continue
  const value=v=>hp(v)-v.dmg<=Math.min(30,source.dmg)?100+v.m.prize:v===q.b[0]?1:0
  const target=p.field==='PFL/85'?q.b[0]:q.b.reduce((a,b)=>value(b)>value(a)?b:a)
  const moved=Math.min(30,source.dmg,hp(target)-target.dmg)
  u.moved=t;source.dmg-=moved;target.dmg+=moved
  resolve(p,q)
  if(!q.b.length||!p.prizes.length)return
 }
}
function options(p,u){
 if(['Asleep','Paralyzed'].includes(u.status)||u.blocked==='*')return []
 if(u.m.ability==='Plasma Bane'&&p.plasma&&u.en&&!u.blocked)return u.m.moves
 if(u.m.ability!=='Trade')return u.m.moves.filter(a=>a.title!==u.blocked&&!need(u,a,p.field))
 const joker=u.m.moves[0]
 if(need(u,joker))return []
 // The copying attacker keeps its own type and uses only Night Joker's cost.
 return p.b.slice(1).filter(b=>b!==u&&b.m.name.startsWith("N's ")).flatMap(b=>
  b.m.moves.filter(a=>a.effect!=='copy'&&a.title!==u.blocked))
}
function gust(q,force=false,p){
 if(p?.counter){
  const i=counter.gustIndex(p,q)
  if(!i)return false
  clear(q.b[0]);[q.b[0],q.b[i]]=[q.b[i],q.b[0]]
  return true
 }
 const cost=x=>(hp(x)-x.dmg)/x.m.prize
 let best=force&&q.b.length>1?1:0
 for(let i=1;i<q.b.length;i++)if(cost(q.b[i])<cost(q.b[best]))best=i
 if(!best)return false
 clear(q.b[0]);[q.b[0],q.b[best]]=[q.b[best],q.b[0]]
 return true
}
function redraw(p,n){
 p.deck.push(...p.hand);p.hand=[];shuffle(p.deck);draw(p,n)
}
function action(p,q,t,can){
 playTurn(p,q,t,can)
 se.expire(p)
}
function playTurn(p,q,t,can){
 p.revenge=!!p.lostToDamage;p.lostToDamage=false
 draw(p,1)
 if(p.owner){p.localTurn=t;p.extraDraw=0}
 p.plasma=q.discard?.some(x=>raw[x][0].includes('Colress'))
 orchard.plan(p,q)
 if(p.observeHand)p.observeHand(t,p.hand.slice())
 if(!meta)fieldEffects.playStadium(p,q,remove)
 if(!meta&&p.b.some(u=>u.m.prize>1)&&q.b.some(v=>v.m.ability==='Mysterious Rock Inn')){
  p.breaker=q.b.find(v=>v.m.ability==='Mysterious Rock Inn')
 }else p.breaker=null
 if(meta){
  p.wall=q.b.some(u=>u.m.ability==='Mysterious Rock Inn'||u.m.name==='Dwebble')
  p.counter=!p.oldWall&&p.wall&&p.plan==='F'
  meta.stadium(p,q);if(!q.b.length||!p.b.length||!q.prizes.length||!p.prizes.length)return}
 place(p,t)
 fieldEffects.academy(p,t,remove)
 if(meta)meta.lunar(p,t)
 if(p.metalPlan||p.joker||p.pipeline||p.ai[3]>.5)abilities(p,t)
 evolve(p,t,q)
 const evo=k=>mons[k]?.stage>0&&p.b.some(u=>u.m.name===mons[k].parent)
 const basic=k=>mons[k]?.stage===0
 let searched=false
 function items(){
 if(!p.lock)for(const k of p.hand.slice()){
  if(k==='SSP/185'&&p.b.length<6&&p.hand.includes(k)){
   spend(p,k)
   const choices=[...new Set(p.deck.filter(basic))]
   const score=x=>Number(!p.b.some(b=>b.m.name===mons[x].name))*500+rank(p,mons[x])
   choices.sort((a,b)=>score(b)-score(a))
   for(const x of choices)if(p.b.length<6&&remove(p.deck,x)){
    const u=unit(x,t);p.b.push(u);if(meta)meta.enter(p,u,t,false)
   }
   shuffle(p.deck);continue
  }
  if(k==='TEF/144'&&p.b.length===6)continue
  if(meta&&p.deck.length<=6&&['POR/81','POR/80','POR/72','TEF/144','MEG/131','ASC/187','TWM/163'].includes(k))continue
  if(!p.hand.includes(k))continue
  if(extended.item(p,q,k)){
   if(k==='CRI/83')resolve(p,q,false)
   if(!p.b.length||!q.prizes.length)return
   continue
  }
  if(meta&&meta.item(p,q,k))continue
  if(k==='ASC/196'||k==='CRI/108'){
   const targets=(p.discard||[]).filter(x=>energies.includes(x)||(k==='ASC/196'&&mons[x]))
   if(p.joker){const ns=joker.scores(p);targets.sort((a,b)=>(ns[b]??75)-(ns[a]??75))}
   else targets.sort((a,b)=>Number(evo(b))-Number(evo(a))||Number(!!mons[b])-Number(!!mons[a]))
   if(targets.length){
    spend(p,k)
    for(const x of targets.slice(0,k==='ASC/196'?1:2)){remove(p.discard,x);p.hand.push(x)}
   }
   continue
  }
  if(k==='POR/82'&&q.b.length>1){
   spend(p,k);if(rand()<.5)gust(q,true);continue
  }
  if(k==='ASC/187'){
   if(meta){
    spend(p,k);searched=true
    const hasEnergy=p.hand.includes('MEE/6')
    if(!hasEnergy&&(!p.counter||p.b.some(b=>['MEG/72','MEG/73'].includes(b.m.id)))&&p.b.some(u=>u.m.type==='F'&&!u.en)&&fetch(p,x=>x==='MEE/6'))continue
    meta.findMon(p,x=>basic(x)&&mons[x].type==='F')||fetch(p,x=>x==='MEE/6')
    continue
   }
   spend(p,k);searched=true
   fetch(p,x=>basic(x)&&mons[x].type==='F')||fetch(p,x=>x==='MEE/6')
   continue
  }
  if(k==='MEG/131'&&p.hand.length>=3&&p.deck.length){
   if(meta&&p.b.length===6&&!p.b.some(u=>!u.m.stage||u.m.name==='Drakloak'))continue
   spend(p,k)
   for(let i=0;i<2;i++){
    const duplicate=meta?meta.discardChoice(p):p.hand.find(x=>p.hand.indexOf(x)!==p.hand.lastIndexOf(x))
    spend(p,duplicate||p.hand.at(-1))
   }
   if(!(meta?meta.findMon(p,()=>true):findAnswer(p,()=>true)))fetch(p,evo)||fetch(p,basic)
   searched=true;continue
  }
  if(!['POR/81','POR/80','POR/72','TEF/144'].includes(k))continue
  spend(p,k);searched=true
  if(k==='POR/72')fetch(p,x=>energies.includes(x))
  else if(k==='TEF/144'){
   for(let j=0;j<2&&p.b.length<6;j++){
    const x=meta?meta.best(p,x=>basic(x)&&mons[x].hp<=70):p.deck.find(x=>basic(x)&&mons[x].hp<=70)
    if(!x)break
    remove(p.deck,x);const u=unit(x,t);p.b.push(u);if(meta)meta.enter(p,u,t,false)
   }
  }else if(k!=='POR/80'||rand()<.5){
   const ok=x=>mons[x]&&(k==='POR/80'||mons[x].prize===1)
   if(!(meta?meta.findMon(p,ok):findAnswer(p,ok)))fetch(p,x=>ok(x)&&evo(x))||fetch(p,x=>ok(x)&&basic(x))
  }
 }
 if(meta&&searched){shuffle(p.deck);searched=false}
 }
 items()
 if(!p.b.length||!q.prizes.length)return
 if(meta){place(p,t);evolve(p,t,q);abilities(p,t);place(p,t);meta.lunar(p,t)}
 orchard.plan(p,q)
 // Commit a useful attachment before a possible hand refresh.
 if(q.b.length)p.answerType=weakness(p,q.b[0])
 const committed=(p.pipeline||p.joker)&&(se.manual(p,t,{need,remove,draw,shuffle,mons,unit,meta})||meta.charge(p,p.hand))
 const diveReady=p.pipeline&&p.b.some(u=>u.m.name==='Dragapult ex'&&u.en.toUpperCase().includes('R')&&u.en.toUpperCase().includes('P'))
 let bonus=0,kieran=false
 if(can){
  if(meta&&p.deck.length<=7&&p.hand.length>=5&&spend(p,'MEG/119'))redraw(p,p.prizes.length===6?8:6)
  else if(p.clutchTarget&&orchard.pull(p,q,clear,spend)){}
  else if(p.joker&&joker.gust(p,q,options,hp,protect,clear))spend(p,'MEG/114')
  else if(meta&&meta.support(p,q)){searched=false}
  else if(meta&&q.b[0].m.prize>1&&p.b[0].en.length>=1&&spend(p,'JTG/143'))bonus=40
  else if(!p.joker&&(!p.pipeline||diveReady)&&p.hand.includes('MEG/114')&&(p.counter||p.ai[7]>.3)&&gust(q,false,p)){
   spend(p,'MEG/114')
  }else if(p.hand.includes('POR/76')&&(q.hand.length>4+p.ai[8]*4||p.hand.length<3)){
   spend(p,'POR/76');redraw(p,4);redraw(q,4)
  }else if(p.hand.includes('MEG/119')&&(p.hand.length<=1+5*p.ai[4]||p.pipeline&&!diveReady&&p.hand.length<=6&&!p.hand.includes('SCR/133'))&&p.deck.length>8){
   spend(p,'MEG/119');p.deck.push(...p.hand);p.hand=[];shuffle(p.deck);draw(p,p.prizes.length===6?8:6)
  }else if(p.hand.includes('SCR/133')&&new Set(p.deck.filter(x=>energies.includes(x))).size>1){
   spend(p,'SCR/133')
   const e=attach(p,p.deck)
   fetch(p,k=>energies.includes(k)&&k!==e);searched=true
  }else if(spend(p,'PFL/87')){
   for(let i=0;i<3;i++)fetch(p,k=>mons[k]?.stage===i&&evo(k))||fetch(p,k=>mons[k]?.stage===i)
   searched=true
  }else if(spend(p,'WHT/84')){
   fetch(p,evo)||fetch(p,k=>mons[k]?.stage>0);fetch(p,k=>energies.includes(k)||se.tokens[k]);searched=true
  }else if(extended.supporter(p,evo,basic)){searched=false}
  else if((!meta||p.hand.length<=6||p.deck.length<10)&&spend(p,'MEG/119')){
   p.deck.push(...p.hand);p.hand=[];shuffle(p.deck);draw(p,p.prizes.length===6?8:6)
  }else if(p.hand.includes('PRE/113'))kieran=true
 }
 if(searched)shuffle(p.deck)
 if(meta){place(p,t);items()}
 if(!p.b.length||!q.prizes.length)return
 place(p,t);evolve(p,t,q);abilities(p,t);place(p,t);evolve(p,t,q)
 if(meta)meta.lunar(p,t)
 if(!committed)attach(p,p.hand,t)
 if(p.clutchTarget!==q.b[0])p.clutchTarget=null
 if(meta&&!(p.clutchTarget&&orchard.pivot(p,t,clear)))meta.chains(p,t)
 p.lostLast=false
 transfer(p,q,t)
 if(!q.b.length||!p.prizes.length)return
 for(const b of p.b.slice()){
  if(b.m.ability!=='Cursed Blast'||p.b.length===1||q.prizes.length<=1)continue
  const amount=b.m.stage===2?130:50
  const target=q.b.filter((x,i)=>(!i||p.field!=='PFL/85')&&hp(x)-x.dmg<=amount).sort((a,c)=>c.m.prize-a.m.prize)[0]
  if(!target)continue
  target.dmg+=amount;b.dmg=hp(b)
  resolve(p,q,false)
  if(!q.b.length||!p.prizes.length||!q.prizes.length)return
 }
 const ready=u=>options(p,u)
 let u=p.b[0]
 const power=a=>a.effect==='exCount'?60*q.b.filter(v=>v.m.prize>1).length:a.effect==='outburst'?60*((q.prizeCount||6)-q.prizes.length):expected(a,q.b[0],p)
 const behind=p.prizes.length>q.prizes.length
 const special=(a,attacker=p.b[0])=>{
  const dynamic=library.value(p,q,attacker,q.b[0],a)
  if(dynamic!==undefined)return dynamic
  switch(a.effect){
   case 'drilling':return se.total(attacker)>=5?330:200
   case 'hammer':return se.provides(attacker,'M')>=3?300:150
   case 'syrup':return 30+30*p.b.reduce((n,b)=>n+se.provides(b,'G'),0)
   case 'backDraft':return 30*q.discard.filter(x=>energies.includes(x)).length
   case 'melter':return p.field?120:60
   case 'bothEnergy':return 30*(1+se.total(attacker)+se.total(q.b[0]))
   case 'bolt':return 70*p.b.reduce((n,b)=>n+b.en.replace(/[a-z]/g,'').length,0)
   case 'conjoined':return ['Beldum','Metang'].every(n=>p.b.some(b=>b!==attacker&&b.m.name===n))?280:130
   case 'rondo':return 20*(p.b.length+q.b.length-1)
   case 'guardian':return ['SSP/78','SSP/80'].every(k=>p.b.some(x=>x!==attacker&&x.m.id===k))?160:0
   case 'neuro':return 10+q.b.reduce((s,x)=>s+x.dmg,0)
   case 'prizeCount':return behind?140:50
  }
 }
 const score=x=>Math.max(0,...ready(x).map(a=>{
  if(p.clutchTarget===q.b[0]&&x.m.id==='MEG/88'&&a.title==='Clutch'&&!protect(q.b[0],x,a))return 500
  if(p.counter)return counter.utility(p,x,a,q.b[0])
  if(a.effect==='beam'&&!p.b.some(b=>b!==x&&b.m.id==='MEG/74'))return 0
  if(protect(q.b[0],x,a))return a.effect==='counters'&&q.b.length>1?a.extra*10:0
  const estimate=a.effect==='memories'?20*q.b.length:(special(a,x)??power(a))+(powered(x)?100:0)
  return estimate*(a.effect!=='memories'&&weakness(p,q.b[0])===x.m.type?2:1)
 }))
 if(!u.tool&&u.m.retreat>0&&p.b.length>1&&(!score(u)||p.ai[9]<.25)&&remove(p.hand,'ASC/181'))u.tool='ASC/181'
 let best=score(u),i=0
 for(let j=1;j<p.b.length;j++){
  const n=score(p.b[j])
  if(n>best+(i===0&&best?(p.ai[5]??1)*(meta?35:90):0)){best=n;i=j}
 }
 if(i>0){
  const cost=se.magnetic(u)||(!u.m.stage&&p.b.some(x=>x.m.ability==='Skyliner'))||p.field==='JTG/152'&&meta.isN(u)?0:Math.max(0,u.m.retreat-(u.tool==='ASC/181'&&p.field!=='ASC/261'?2:0))
  const retreat=p.retreated!==t&&!u.trap&&!['Asleep','Paralyzed'].includes(u.status)&&se.total(u)>=cost
  let switched=(!retreat||cost>0)&&!p.lock&&spend(p,'MEG/130')
  if(!switched&&!retreat&&kieran){switched=spend(p,'PRE/113');kieran=false}
  if(switched||retreat){
   if(!switched)se.payRetreat(p,u,cost,detach)
   clear(u);[p.b[0],p.b[i]]=[p.b[i],u];u=p.b[0]
  }
 }
 fieldEffects.equip(p,remove)
 const wasTrapped=u.trap
 const reduction=u.weaken||0
 for(const v of p.b){v.weaken=0;v.basicGuard=false;v.damageGuard=false;v.trap=false;v.shield=0;v.dig=false}
 const locked=p.lock;p.lock=false
 const target=q.b[0]
 const worth=a=>p.counter?counter.utility(p,u,a,target):(protect(target,u,a)?0:special(a)??power(a))+(a.effect==='counters'&&q.b.length>1?a.extra*10:0)
 const moves=ready(u)
 const pin=p.clutchTarget===target&&u.m.id==='MEG/88'&&moves.find(m=>m.title==='Clutch')
 const setupMove=u.m.id==='MEG/12'&&t<=2&&!wasTrapped&&hp(target)-target.dmg>30&&!p.b.some(b=>b.m.id==='PRE/11')&&moves.find(m=>m.effect==='traverse')
 const finish=p.joker&&u.m.id==='ASC/137'&&moves.find(m=>m.effect==='shred'&&joker.prizes(p,u,target,m,bonus,hp,protect))
 const a=pin||setupMove||finish||moves.sort((x,y)=>worth(y)-worth(x))[0]
 u.blocked=''
 if(!can||!a||p.counter&&!worth(a))return
 const v=q.b[0]

 if(kieran&&v.m.prize>1&&spend(p,'PRE/113'))bonus=30
 if(meta&&!pin&&!u.tool&&u.m.type==='D'&&remove(p.hand,'PRE/95'))u.tool='PRE/95'
 if(p.field!=='ASC/261'&&u.tool==='PRE/95'&&u.poison)bonus+=40
 if(!u.tool&&v.m.prize>1&&remove(p.hand,'TEF/154'))u.tool='TEF/154'
 if(p.field!=='ASC/261'&&u.tool==='TEF/154'&&v.m.prize>1)bonus+=50
 if(u.m.type==='L')bonus+=20*se.count(u,'l')
 let damage=(a.effect==='exCount'||a.effect==='outburst'?power(a):special(a)??a.power)+bonus+(powered(u)?100:0)
 if(p.counter&&!locked&&u.m.type==='F'){
  const base=counter.hit(p,u,a,v)
  const left=hp(v)-v.dmg
  const mult=a.effect!=='beam'&&v.m.weak==='F'?2:1
  let required=Math.ceil((left-base)/(30*mult))
  if(base&&required>0&&required<=p.hand.filter(k=>k==='MEG/124').length)
   while(required-->0&&spend(p,'MEG/124'))damage+=30
 }else if(!locked&&u.m.type==='F'&&(!p.breaker||!protect(v,u,a)))while((damage*(v.m.weak==='F'?2:1)<hp(v)-v.dmg||p.ai[6]<.2)&&spend(p,'MEG/124'))damage+=30
 if(u.status==='Confused'&&rand()>=.5){u.dmg+=30;resolve(p,q);return}
 if(meta)meta.record(p,u,a)
 const immune=se.proof(v)
 const before=v.dmg,bank=p.trace&&p.discard.filter(x=>x==='MEE/6').length
 const x=a.extra
 let benchHit=false
 const hitBench=(b,n)=>fieldEffects.damage(p,q,u,b,Math.max(0,n-reduction),hp,false)
 const benchTarget=()=>q.b.slice(1).filter(b=>!(meta?meta.blocked(q,b):b.m.tera)&&!se.shadow(b)&&!protect(b,u,a)).sort((b,c)=>(hp(b)-b.dmg)/b.m.prize-(hp(c)-c.dmg)/c.m.prize)[0]
 switch(a.effect){
 case 'traverse':orchard.traverse(p,mons,raw,remove,shuffle);damage=0;break
 case 'loop':if(u.en){p.hand.push(...energyCards(u.en.slice(-1)));u.en=u.en.slice(0,-1)}break
 case 'flamebody':{
  se.discardAttack(p,u,u.en.length,detach)
  const b=benchTarget()
  if(b)hitBench(b,90)
  break
 }
 case 'melter':
  if(p.field){
   const owner=p.stadium?p:q
   owner.discard.push(owner.stadium);owner.stadium=null;p.field=q.field=null
   for(const b of [...p.b,...q.b])b.mountain=false
  }
  break
 case 'bolt':{
  const total=special(a)
  const mult=weakness(p,v)===u.m.type?2:1
  const required=Math.max(0,Math.ceil(((hp(v)-v.dmg+(v.shield||0)+(v.m.resist===u.m.type?30:0))/mult+reduction-(damage-total))/70))
  let left=protect(v,u,a)?0:required
  damage-=total
  for(const b of [...p.b.slice(1),u]){
   for(const c of b.en)if(left&&colors.includes(c)){
    b.en=b.en.replace(c,'');p.discard.push(...energyCards(c));damage+=70;left--
   }
  }
  break
 }
 case 'roar':p.discard.push(...p.hand);p.hand=[];draw(p,6);damage=0;break
 case 'discardHand':for(const k of p.hand.slice())if(energies.includes(k))spend(p,k);damage=0;break
 case 'recoverDusk':
  for(let j=0;j<3&&p.b.length<6;j++){
   const k=p.discard.find(x=>mons[x]?.name==='Duskull')
   if(!k)break
   remove(p.discard,k);const b=unit(k,t);p.b.push(b);if(meta)meta.enter(p,b,t,false)
  }
  damage=0;break
 case 'trifrost':
  se.discardAttack(p,u,u.en.length,detach)
  for(const b of q.b.slice(1).sort((a,b)=>hp(a)-a.dmg-hp(b)+b.dmg).slice(0,2))
   if(!(meta?meta.blocked(q,b):b.m.tera)&&!se.shadow(b)&&!protect(b,u,a))hitBench(b,110)
  break
 case 'flips':
  damage-=special(a)
  for(let j=0;j<x;j++)if(rand()<.5)damage+=a.power
  break
 case 'multiplyStreak':damage-=a.power;while(rand()<.5)damage+=a.power;break
 case 'recruit':
  for(let j=0;j<x&&p.b.length<6;j++){
   const k=(p.metalPlan&&metal.recruit(p,mons))||p.deck.find(k=>mons[k]?.stage===0)
   if(!k)break
   remove(p.deck,k)
   const b=unit(k,t);p.b.push(b)
   if(meta)meta.enter(p,b,t,false)
  }
  shuffle(p.deck);break
 case 'energySearch':case 'monSearch':
  for(let j=0;j<x;j++)fetch(p,k=>a.effect==='monSearch'?!!mons[k]:energies.includes(k))
  shuffle(p.deck);break
 case 'randomDiscard':case 'chooseDiscard':
  if(q.hand.length){
   const rank=k=>raw[k][1]==='Trainer - Supporter'?4:mons[k]?.stage?3:energies.includes(k)?2:1
   spend(q,a.effect==='randomDiscard'?pick(q.hand):q.hand.reduce((a,b)=>rank(a)>=rank(b)?a:b))
   p.disrupted=true
  }
  break
 case 'mill':for(let i=0;i<x&&q.deck.length;i++)q.discard.push(q.deck.pop());break
 case 'selfMill':if(p.deck.length)p.discard.push(p.deck.pop());break
 case 'refill':draw(p,Math.max(0,x-p.hand.length));break
 case 'damageGuard':u.damageGuard=rand()<.5;break
 case 'stun':if(!immune)v.blocked='*';break
 case 'burnConfuse':if(!immune&&!se.water(v)){v.burn=true;v.status='Confused'}break
 case 'sleepPoison':if(!immune&&!se.water(v)){v.poison=true;v.status='Asleep'}break
 case 'supportSearch':fetch(p,k=>raw[k][1]==='Trainer - Supporter');shuffle(p.deck);break
 case 'accelerate':
  for(let j=0;j<x;j++){
   const k=p.deck.find(x=>energies.includes(x))
   if(!k)break
   const c=colors[energies.indexOf(k)]
   const dst=p.b.find(b=>b.m.moves.some(m=>need(b,m,p.field).includes(c)))||u
   remove(p.deck,k);dst.en+=c
  }
  shuffle(p.deck);break
 case 'dump':if(u.en.length&&damage<hp(v)-v.dmg){se.discardAttack(p,u,u.en.length,detach);damage+=x}break
 case 'bugOut':{
  const cards=p.deck.splice(0,7)
  damage-=a.power
  for(const k of cards){
   if(mons[k]){
    if(mons[k].moves.some(m=>m.title==='Bug Out'))damage+=50
    p.deck.push(k)
   }else p.discard.push(k)
  }
  shuffle(p.deck);break
 }
 case 'breakTool':if(v.tool&&!immune){q.discard.push(v.tool);v.tool=null};break
 case 'friendlyFire':for(const b of p.b.slice(1))if(!b.m.tera&&!protect(b,u,a))b.dmg+=x;break
 case 'weaken':if(!immune)v.weaken=x;break
 case 'basicGuard':u.basicGuard=true;break
 case 'terminal':if(!immune&&v.dmg===60)v.dmg=hp(v);break
 case 'psychicHand':if(!immune)v.dmg+=20*p.hand.length;break
 case 'pump':{
  const b=benchTarget()
  if(b&&u.en.length>=3){
   p.deck.push(...energyCards(u.en.slice(0,3)));u.en=u.en.slice(3);shuffle(p.deck)
   hitBench(b,120)
  }
  break
 }
 case 'hammer':
  if(special(a)===300){
   const reduced=Math.max(0,damage-150-reduction)*(weakness(p,v)==='M'?2:1)-(v.m.resist==='M'?30:0)-(v.shield||0)
   if(protect(v,u,a)||reduced>=hp(v)-v.dmg)damage-=150
   else se.payMetal(p,u)
  }
  break
 case 'ripper':
  p.deck.push(...energyCards(u.en));u.en='';shuffle(p.deck)
  // Same targeting rule as other attacks that can hit one opposing Pokemon.
 case 'anyTarget':{
  const b=benchTarget()
  if(b&&(protect(v,u,a)||hp(v)-v.dmg>damage&&hp(b)-b.dmg<=x)){
   hitBench(b,x);benchHit=true
  }
  break
 }
 case 'guardian':if(!special(a))damage=0;break
 case 'memories':
  damage=0
  for(const x of q.b)if(!se.proof(x)&&(x===v||p.field!=='PFL/85'))x.dmg+=20
  break
 case 'heart':
  damage=0
  for(let i=0;i<2;i++){
   const target=p.b.find(x=>x.m.id==='SSP/79'&&x.en.toUpperCase().split('P').length<3)||p.b.find(x=>!x.en)
   if(!target||!remove(p.hand,'MEE/5'))break
   target.en+='P'
  }
  break
 case 'beam':if(!p.b.slice(1).some(x=>x.m.id==='MEG/74'))return;break
 case 'jab':meta.jab(p);break
 case 'dig':u.dig=rand()<.5;break
 case 'return':case 'bounce':p.hand.push(...attached(u));p.b.shift();break
 case 'ascend':{
  const k=p.deck.find(k=>mons[k]?.parent===u.m.name)
  if(k){remove(p.deck,k);u.stack.push(k);u.m=mons[k];u.turn=t;clear(u)
   if(u.m.ability==='Psychic Draw'){
    const n=1+u.m.stage
    if(p.owner)p.extraDraw+=Math.min(p.deck.length,n)
    draw(p,n)
   }
   if(meta){u.mountain=p.field==='SSP/177';if(k==='MEG/73')gust(q,true,p)}}
  shuffle(p.deck);return
 }
 case 'arrow':{
  const bench=q.b.slice(1).filter(b=>!(meta?meta.blocked(q,b):b.m.tera)&&!se.shadow(b)&&!protect(b,u,a)&&hp(b)-b.dmg<=100)
  bench.sort((b,c)=>c.m.prize-b.m.prize)
  if(bench.length&&(hp(v)-v.dmg>damage||bench[0].m.prize>v.m.prize||protect(v,u,a))){
   hitBench(bench[0],100);resolve(p,q);return
  }
  break
 }
 case 'pivot':
  if(p.b.length>1){clear(u);[p.b[0],p.b[1]]=[p.b[1],u]}
  return
 case 'streak':while(rand()<.5)damage+=x;break
 case 'skip':u.blocked='*';break
 case 'lock':p.disrupted=true;q.lock=true;break
 case 'status':case 'chanceStatus':
  if(a.effect==='status'||rand()<.5){
   if(immune||se.water(v))break
   if(a.status==='Poisoned')v.poison=true
   else if(a.status==='Burned')v.burn=true
   else v.status=a.status
  }
  break
 case 'shield':u.shield=x;break
 case 'discard':se.discardAttack(p,u,x,detach);break
 case 'drain':case 'coinDrain':if(!immune&&(a.effect==='drain'||rand()<.5)&&v.en){p.disrupted=true;detach(q,v,1)};break
 case 'fail':if(rand()>=.5)return;break
 case 'rage':damage+=x*u.dmg/10;break
 case 'energy':damage+=x*se.total(v);break
 case 'snipe':case 'counters':
  if(a.effect==='counters'&&p.field==='PFL/85')break
  if(a.effect==='counters'&&!p.legacyCounters){
   allocate(q.b.slice(1).filter(b=>!se.proof(b)),x,hp)
   break
  }
  for(let i=0;i<(a.effect==='snipe'?1:x);i++){
   const targets=q.b.slice(1).filter(b=>b.dmg<hp(b)&&(a.effect==='counters'?!se.proof(b):(!(meta?meta.blocked(q,b):b.m.tera)&&!se.shadow(b)&&!protect(b,u,a))))
   targets.sort((b,c)=>(hp(b)-b.dmg)/b.m.prize-(hp(c)-c.dmg)/c.m.prize)
   if(targets.length){if(a.effect==='snipe')hitBench(targets[0],x);else targets[0].dmg+=10}
  }
  break
 case 'trap':if(!immune){v.trap=true;p.disrupted=true};break
 case 'coin':if(rand()<.5)damage+=x;break
 case 'draw':if(p.owner)p.extraDraw+=Math.min(p.deck.length,x);draw(p,x);break
 case 'recoil':u.dmg+=x;break
 case 'heal':u.dmg=Math.max(0,u.dmg-x);break
 case 'cooldown':u.blocked=a.title;break
 case 'bench':damage+=x*(p.b.length-1);break
 case 'ex':if(v.m.prize>1)damage+=x;break
 case 'evolved':if(v.m.stage)damage+=x;break
 case 'wounded':if(v.dmg)damage+=x;break
 }
 if(benchHit||a.title==='Allure'||a.noDamage&&a.effect!=='anyTarget')damage=0
 damage=Math.max(0,damage-reduction)
 const resistance=a.effect!=='beam'&&v.m.resist===u.m.type&&a.effect!=='pierce'?30:0
 if(!protect(v,u,a))fieldEffects.damage(p,q,u,v,Math.max(0,damage*(a.effect!=='beam'&&weakness(p,v)===u.m.type?2:1)-resistance-(a.effect==='shred'?0:v.shield||0)),hp)
 if(a.effect==='lifesteal')u.dmg=Math.max(0,u.dmg-(v.dmg-before))

 if(a.effect==='swapAfter'&&p.b.length>1){clear(u);[p.b[0],p.b[1]]=[p.b[1],u]}
 if(a.effect==='forceAfter'&&!immune&&q.b.length>1){clear(v);[q.b[0],q.b[1]]=[q.b[1],v]}
 if(q.owner?.role===6&&damage>0&&(v.m.ability==='Mysterious Rock Inn'&&protect(v,u,a)||v.shield&&a.effect!=='shred'))q.owner.hit=true
 if(p.owner&&strategies.achieved(p.owner.role,p,q,u,a,v,v.dmg-before,behind,hp(v)))p.owner.hit=true
 if(p.trace)p.trace({turn:t,move:a.title,attacker:u.m.name,target:v.m.name,blocked:!!protect(v,u,a),damage:v.dmg-before,ko:v.dmg>=hp(v),accelerated:a.effect==='jab'?bank-p.discard.filter(x=>x==='MEE/6').length:0})
 resolve(p,q)
}
function duel(a,b,audit=false,depth=0){
 function outcome(n,reason){
  const lost=n>0?b:a
  if(lost.stats){const k='loss: '+reason;lost.stats[k]=(lost.stats[k]||0)+1}
  return n
 }
 const ps=[setup(a,depth?1:6),setup(b,depth?1:6)]
 for(let i=0;i<2;i++)draw(ps[i],Math.max(0,ps[1-i].miss-ps[i].miss))
 for(let i=0;i<100;i++){
  const p=ps[i%2],q=ps[1-i%2]
  if(!p.deck.length)return outcome(i%2?1:-1,'deck-out')
  action(p,q,1+(i>>1),i>0)
  if(p.owner?.role===3&&p.extraDraw>=3)p.owner.hit=true
  if(p.stats&&!depth&&i<2&&p.b.length===1)p.stats.alone=(p.stats.alone||0)+1
  if(q.stats&&!depth&&!q.b.length&&i<6)q.stats.early=(q.stats.early||0)+1
  if(p.b.length&&q.b.length&&p.prizes.length&&q.prizes.length)checkup(p,q)
  if(audit){assert.deepEqual(inventory(ps[0]),a.deck.slice().sort());assert.deepEqual(inventory(ps[1]),b.deck.slice().sort())}
  const win=Number(!p.prizes.length)+Number(!q.b.length),loss=Number(!q.prizes.length)+Number(!p.b.length)
  if(win&&win===loss&&depth<5)return rand()<.5?duel(a,b,audit,depth+1):-duel(b,a,audit,depth+1)
  if(win||loss)return outcome((i%2?-1:1)*Math.sign(win-loss),(!q.prizes.length||!p.prizes.length)?'prizes':'no Pokemon')
 }
 return 0
}
const assert=require('node:assert/strict')
function validate(a){
 assert.equal(a.deck.length,60)
 assert(a.deck.some(k=>mons[k]?.stage===0))
 assert(a.deck.filter(k=>extraTrainers.ace.includes(k)).length<=1)
 const counts={}
 for(const k of a.deck){
  assert(mons[k]||se.tokens[k]||energies.includes(k)||trainers.includes(k)||meta?.trainers.includes(k),k)
  const n=raw[k][0]
  counts[n]=(counts[n]||0)+1
  assert(energies.includes(k)||counts[n]<=4,n)
 }
}
function play(a,b){const result=duel(a,b);a.score+=result;b.score-=result;return result}
function island(id,size,gens,parents=[],donors=[]){
 const role=id%10
 let hits=0
 function match(a,b){
  a.hit=b.hit=false
  const result=play(a,b)
  for(const x of [a,b])if(x.hit){x.score+=.35;hits++}
  return result
 }
 state=71363+id*2789
 let played=0,draws=0
 for(let gen=0;gen<gens;gen++){
  const pop=Array.from({length:size},()=>({...agent(parents.length&&rand()<.85?pick(parents):null,role,donors),role}))
  for(let j=0;j<2;j++){
   shuffle(pop)
   for(let i=0;i+1<size;i+=2){if(!match(pop[i],pop[i+1]))draws++;played++}
  }
  const top=pop.sort((a,b)=>b.score-a.score).slice(0,size/10)
  for(let j=0;j<6;j++){
   shuffle(top)
   for(let i=0;i+1<top.length;i+=2){match(top[i],top[i+1]);played++}
  }
  parents=top.sort((a,b)=>b.score-a.score).slice(0,size/50).map(a=>a.g)
 }
 return {parents,played,draws,strategy:strategies.roles[role],hits}
}
if(!isMainThread)parentPort.postMessage(island(...workerData))
else if(require.main===module){
 console.log({scanned:Object.keys(raw).length,lines:lines.length,pokemon:pool.length,attacks:pool.flatMap(k=>mons[k].moves).length})
 fs.writeFileSync(file('moves.json'),JSON.stringify(pool.map(k=>mons[k]),null,1))
 for(let i=0;i<500;i++){const a=agent();validate(a);duel(a,agent())}
 if(process.argv.includes('--run')){
 const start=Date.now()
 const priority=require('node:os')
 if(process.env.TCG_ROLLING==='1')priority.setPriority(0,priority.constants.priority.PRIORITY_BELOW_NORMAL)
 const schema=JSON.stringify({lines,trainers,energies})
 const manifest=file('schema.json')
 const resume=process.argv.includes('--resume')
 if(resume){
  assert.equal(fs.readFileSync(manifest,'utf8'),schema,'Card indices changed. Start a fresh pool.')
 }else fs.writeFileSync(manifest,schema)
 const previous=resume?Array.from({length:10},(_,i)=>JSON.parse(fs.readFileSync(file('island'+i+'.json')))):[]
 if(resume){
  assert.equal(new Set(previous.map(r=>r.round)).size,1,'Incomplete saved generation')
  const policyFile=file('policy.json')
  if(fs.existsSync(policyFile)){
   const result=JSON.parse(fs.readFileSync(policyFile))
   if(result.promote===true)for(const saved of previous){
    saved.parents.forEach((g,i)=>{if(i%5===0)g.p=result.policy.slice()})
   }
  }
 }
 Promise.all(Array.from({length:10},(_,id)=>new Promise((resolve,reject)=>{
  new Worker(__filename,{workerData:[id+10*(previous[id]?.round??(resume?1:0)),2000,50,previous[id]?.parents,previous.flatMap(r=>r.parents.slice(0,3))]}).once('error',reject).once('message',r=>{
   r.round=1+(previous[id]?.round??(resume?1:0))
   console.log(id,r.played);resolve(r)
  })
 }))).then(rs=>{
  rs.forEach((r,i)=>{
   const dest=file('island'+i+'.json')
   fs.writeFileSync(dest+'.tmp',JSON.stringify(r))
   fs.renameSync(dest+'.tmp',dest)
  })
  console.log('training games',rs.reduce((x,r)=>x+r.played,0),'seconds',(Date.now()-start)/1000)
 })
 }
}
module.exports={setSeed:s=>{state=s>>>0},enableMeta,options,transfer,protect,inventory,out,trainers,energies,specialEnergies:se.ids,gust,checkup,resolve,abilities,clear,hp,expected,duel,play,agent,build,validate,raw,lines,mons,need,unit,attacks,action,island}


