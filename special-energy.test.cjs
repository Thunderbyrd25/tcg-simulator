'use strict'
const assert=require('node:assert/strict')
const {unit,action,inventory,validate,agent,hp,need,mons,duel,build,setSeed,resolve}=require('./arena.cjs')
const se=require('./special-energy.cjs')
const side=(k='ASC/160',en='',bench=[])=>({b:[{...unit(k,0),en},...bench.map(x=>unit(x,0))],discard:[],prizes:Array(6).fill('MEE/2'),deck:Array(14).fill('MEG/130'),hand:[],ai:Array(10).fill(.5)})
function play(p,q=side(),can=true){
 const before=[inventory(p),inventory(q)]
 action(p,q,2,can)
 assert.deepEqual([inventory(p),inventory(q)],before)
 return q
}
function pay(k,en,cost){return need({...unit(k,0),en},{cost})}
assert.equal(pay('PRE/12','x','GG'),'G')
assert.equal(pay('ASC/160','x','RP'),'RP')
assert.equal(pay('ASC/160','n','RP'),'')
assert.equal(pay('PBL/65','n','MM'),'MM')
assert.equal(pay('PBL/65','MMj','MMMCC'),'M')
assert.equal(pay('PBL/65','MMMj','MMMCC'),'')
assert.equal(pay('TWM/17','j','CC'),'C')
assert.equal(pay('DRI/37','t','DP'),'')
assert.equal(pay('DRI/37','t','RR'),'RR')
assert.equal(pay('ASC/160','y','RP').length,1)
assert.equal(pay('ASC/160','yR','RP'),'')
assert.equal(hp({...unit('TWM/17',0),en:'gg'}),80)
assert.equal(hp({...unit('ASC/160',0),en:'gg'}),320)
{
 const p=side('SSP/78')
 p.hand.push('POR/88');p.deck.unshift('SSP/79','TWM/17','SSP/80')
 play(p)
 assert.equal(p.b[0].en,'p');assert.deepEqual(p.b.slice(1).map(b=>b.m.id),['SSP/79','SSP/80'])
}
{
 const p=side('PRE/27')
 Object.assign(p.b[0],{poison:true,status:'Asleep',burn:true})
 p.hand.push('DLR/132');play(p)
 assert.equal(p.b[0].status,'');assert(!p.b[0].burn&&!p.b[0].poison)
}
{
 const p=side('ASC/158');p.hand.push('SSP/191')
 play(p);assert.equal(p.hand.length,5)
}
{
 const p=side('ASC/34','r')
 play(p);assert(p.hand.includes('DLR/134'));assert.equal(p.b[0].en,'')
}
{
 const p=side('ASC/34','bR')
 play(p);assert.equal(p.b[0].en,'Rb');assert(!p.discard.includes('TWM/166'))
}
{
 const p=side('ASC/73','l')
 assert.equal(play(p).b[0].dmg,60)
}
{
 const p=side('ASC/160','RP'),q=side('PBL/65','s',['ASC/158'])
 q.b[1].en='i'
 play(p,q)
 assert.equal(p.b[0].dmg,20);assert.equal(q.b[0].dmg,200);assert.equal(q.b[1].dmg,0)
}
{
 const p=side('MEG/88','D')
 for(const c of ['i','f']){
  const q=side('ASC/121',c)
  play(p,q);assert(!q.b[0].trap);assert(q.b[0].dmg>0)
 }
}
{
 const p=side('PRE/27','WPP'),q=side('ASC/160','',['MEG/88'])
 q.b[1].en='d';play(p,q)
 assert.equal(q.b[1].dmg,0);assert.equal(p.b[0].en,'WPP')
}
{
 const p=side('PBL/65','m',['ASC/160'])
 p.b[1].en='RP';p.deck=Array(10).fill('POR/83')
 play(p);assert.equal(p.b[1].en,'m')
}
{
 const p=side('PBL/65','MMMj')
 assert.equal(play(p,side('PBL/65')).b[0].dmg,330)
 assert.equal(p.b[0].en,'MMM');assert(p.discard.includes('PFL/124'))
}
{
 const p=side('ASC/160','RP'),q=side('ASC/76','y')
 play(p,q);assert.equal(p.prizes.length,5);assert(q.legacyUsed)
 const second=side('ASC/76','y');second.legacyUsed=true
 play(p,second);assert.equal(p.prizes.length,3)
}
{
 const p=side('PRE/166','LF',['ASC/158'])
 p.b[1].en='i'
 assert.equal(play(p).b[0].dmg,140)
 assert.equal(p.b[1].en,'i')
}
{
 const p=side('TWM/17')
 p.hand.push('ASC/217');play(p)
 assert(p.hand.includes('ASC/217'))
 const q=side('DRI/37');q.hand.push('ASC/217');play(q)
 assert.equal(q.b[0].en,'t')
}
{
 const p=side('ASC/160','n')
 assert.equal(play(p).b[0].dmg,200)
}
const template=['TWM/17',...Array(57).fill('MEE/1')]
assert.throws(()=>validate({deck:[...template,'TEF/162','SSP/191']}))
assert.throws(()=>validate({deck:[...template,'TWM/167','SSP/185']}))
assert.throws(()=>validate({deck:['TWM/17',...Array(54).fill('MEE/1'),...Array(5).fill('TEF/161')]}))
setSeed(451777)
const found=new Map()
for(let i=0;i<10000&&found.size<17;i++){
 const a=agent()
 const k=a.deck.find(x=>se.tokens[x])
 if(k&&!found.has(k)){validate(a);found.set(k,a)}
}
assert.deepEqual([...found.keys()].sort(),se.ids.slice().sort())
for(const a of found.values())for(const b of found.values())duel(a,b,true)
console.log('Passed all 17 Special Energy generation, cost and zone checks plus 289 audited games')
