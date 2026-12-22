'use strict'
// One token per physical card. Uppercase tokens are reserved for basic Energy.
// Only expand an attachment to its provided type when checking a cost.
const cards={x:'ASC/216',n:'TEF/162',y:'TWM/167',t:'ASC/217',j:'PFL/124',g:'DLR/133',r:'DLR/134',w:'DLR/132',l:'PBL/84',p:'POR/88',f:'POR/87',d:'PBL/83',m:'CRI/85',b:'TWM/166',i:'TEF/161',s:'JTG/159',e:'SSP/191'}
const tokens=Object.fromEntries(Object.entries(cards).map(([c,k])=>[k,c]))
const ids=Object.values(cards)
const type=c=>'bisexnytj'.includes(c)?'C':c.toUpperCase()
function count(u,c){return u.en.split(c).length-1}
function proof(u){return u.dig||u.en.includes('i')||u.m.type==='F'&&u.en.includes('f')}
function water(u){return u.m.type==='W'&&u.en.includes('w')}
function refresh(u){if(water(u)){u.status='';u.burn=false;u.poison=false}}
function shadow(u){return u.m.type==='D'&&u.en.includes('d')}
function magnetic(u){return u.m.type==='M'&&u.en.includes('m')}
function substitute(g,counts,energies,colors,ace){
 const k=g.special
 if(!tokens[k]||ace.includes(k)&&ace.some(x=>counts[x]))return
 const color=type(tokens[k])
 const n=ace.includes(k)?1:Math.min(4,g.specialN||1)
 for(let j=0;j<n;j++){
  const src=color==='C'?energies.reduce((a,b)=>(counts[a]||0)>(counts[b]||0)?a:b):energies[colors.indexOf(color)]
  if(!counts[src]||counts[src]<2)break
  counts[src]--;counts[k]=(counts[k]||0)+1
 }
}
function manual(p,t,{need,remove,draw,shuffle,mons,unit,meta}){
 let best=0,goal
 for(const k of p.hand){
  const c=tokens[k]
  if(!c)continue
  for(const u of p.b){
   if(c==='t'&&!rocket(u))continue
   const color=type(c)
   const missing=u.m.moves.map(a=>need(u,a,p.field))
   const pays=u.m.moves.some((a,i)=>cost({en:u.en+c,m:u.m},a,p.field).length<missing[i].length)
   const matched=u.m.type===color||c==='n'&&u.m.stage===2||c==='x'&&!u.m.stage||c==='j'&&u.m.stage
   const value=(pays?40:0)+(matched?20:0)+(u===p.b[0]?9:0)+
    (c==='p'&&matched&&p.b.length<6?60:0)+(c==='e'&&p.deck.length>5?45:0)
   if(value>best){best=value;goal={k,c,u}}
  }
 }
 if(!goal)return
 const {k,c,u}=goal
 remove(p.hand,k);u.en+=c;refresh(u)
 if(c==='e')draw(p,4)
 if(c==='p'&&u.m.type==='P'){
  for(let i=0;i<2&&p.b.length<6;i++){
   const choices=p.deck.filter(x=>mons[x]?.type==='P'&&!mons[x].stage)
   const x=choices.find(x=>!p.b.some(b=>b.m.name===mons[x].name))||choices[0]
   if(!x)break
   remove(p.deck,x);const b=unit(x,t);p.b.push(b)
   if(meta)meta.enter(p,b,t,false)
  }
  shuffle(p.deck)
 }
 return k
}
function discardAttack(p,u,n,detach){
 const spent=u.en.slice(0,n)
 detach(p,u,n)
 // Only the attacker's discard effect triggers these returns. Retreat,
 // opposing removal, shuffling and KO discards all use other zone paths.
 for(const c of spent){
  if(c!=='b'&&!(c==='r'&&u.m.type==='R'))continue
  const k=cards[c]
  p.discard.splice(p.discard.lastIndexOf(k),1)
  if(c==='b')u.en+=c
  else p.hand.push(k)
 }
}
module.exports={cards,tokens,ids,count,type,proof,water,refresh,shadow,magnetic,substitute,manual,discardAttack}
function rocket(u){return u.m.name.startsWith("Team Rocket's ")}
function size(u,c){
 if(c==='n'&&u.m?.stage===2||c==='t')return 2
 if(c==='j'&&u.m?.stage)return 3
 return 1
}
function total(u){
 if(!/[ntj]/.test(u.en))return u.en.length
 let n=0
 for(const c of u.en)n+=size(u,c)
 return n
}
function rainbow(u,c){return c==='y'||c==='x'&&u.m?.stage===0||c==='n'&&u.m?.stage===2}
function provides(u,color){
 let n=0
 for(const c of u.en){
  if(c.toUpperCase()===color||rainbow(u,c)||c==='t'&&'DP'.includes(color))n+=size(u,c)
 }
 return n
}
function cost(u,a,field){
 let fixed=u.en.toUpperCase(),missing='',wild=0,limited=0
 if(/[xynt]/.test(u.en)){
  for(const c of u.en){
   if(rainbow(u,c))wild+=size(u,c)
   if(c==='t')limited+=2
  }
 }
 for(const c of a.cost)if(c!=='C'){
  const i=fixed.indexOf(c)
  if(i>=0)fixed=fixed.slice(0,i)+fixed.slice(i+1)
  else if(limited&&'PD'.includes(c))limited--
  else if(wild)wild--
  else missing+=c
 }
 return missing+'C'.repeat(Math.max(0,a.cost.length+Number(field==='ASC/197'&&!!u.m?.tera)-total(u)-missing.length))
}
function payRetreat(p,u,amount,detach){
 let n=0
 while(amount>0&&n<u.en.length)amount-=size(u,u.en[n++])
 detach(p,u,n)
}
function expire(p){
 for(const u of p.b)if(u.en.includes('j')){
  for(const c of u.en)if(c==='j')p.discard.push(cards.j)
  u.en=u.en.replaceAll('j','')
 }
}
function check(u,p){
 refresh(u)
 if(u.en.includes('t')&&!rocket(u)){
  for(const c of u.en)if(c==='t')p.discard.push(cards.t)
  u.en=u.en.replaceAll('t','')
 }
}
function payMetal(p,u){
 let left=3
 for(const c of [...u.en].sort((a,b)=>size(u,a)-size(u,b))){
  if(!left)break
  if(c.toUpperCase()!=='M'&&!rainbow(u,c))continue
  p.discard.push(cards[c]||'MEE/8')
  left=Math.max(0,left-size(u,c))
  u.en=u.en.replace(c,'')
 }
}
module.exports={...module.exports,rocket,total,provides,cost,payRetreat,expire,check,payMetal}
