'use strict'
const assert=require('node:assert/strict')
const {unit,action,inventory,abilities,lines,mons,raw,validate,setSeed}=require('./arena.cjs')
const {records}=require('./effect-library.cjs')
const side=(k='ASC/160',en='',bench=[])=>({b:[{...unit(k,0),en},...bench.map(x=>unit(x,0))],hand:[],deck:Array(18).fill('MEG/130'),prizes:Array(6).fill('MEE/2'),discard:[],ai:Array(10).fill(.5)})
function play(p,q=side(),t=2){
 const before=[inventory(p),inventory(q)]
 action(p,q,t,true)
 assert.deepEqual([inventory(p),inventory(q)],before)
 return q
}
setSeed(17)
let tested=0
for(const id of new Set(lines.flat())){
 const m=mons[id],data=records[id]
 assert.equal(m.moves.length,data.attacks.length,id)
 for(const [i,a] of m.moves.entries()){
  const head=data.attacks[i][0]
  assert(head.startsWith((a.cost||'0')+' '+a.title),id+' '+head)
  const p=side(id,a.cost.replaceAll('C','G'),['ASC/158'])
  p.b[0].m={...m,moves:[a]}
  p.hand=['MEG/130','MEG/130']
  const q=side('ASC/160','PP',['ASC/158','ASC/159'])
  q.hand=['MEG/119','MEG/130']
  play(p,q)
  tested++
 }
}
{
 const p=side('PRE/27','WPP'),q=side('ASC/160','',['PRE/12','ASC/158'])
 play(p,q)
 assert.equal(q.b[0].dmg,100);assert.equal(q.b.length,2);assert.equal(q.b[1].dmg,0)
 assert.equal(p.b[0].en,'');assert.equal(p.deck.length,20)
}
{
 const p=side('MEG/86','DDG'),q=side()
 q.hand.push('MEG/119','MEG/130')
 play(p,q);assert.deepEqual(q.discard,['MEG/119']);assert.equal(q.b[0].dmg,200)
 const v=side();v.b[0].dmg=60
 play(side('MEG/86','DD'),v);assert.equal(v.b.length,0)
 const w=side();w.b[0].dmg=50
 play(side('MEG/86','DD'),w);assert.equal(w.b[0].dmg,50)
}
{
 const p=side('MEG/54','P')
 p.hand.push('MEG/55')
 play(p);assert.equal(p.hand.length,3)
 p.hand.push('MEG/56')
 const q=play(p,side(),3)
 assert.equal(p.hand.length,7);assert.equal(q.b[0].dmg,140)
}
{
 const p=side('PRE/166','LF',['PRE/12'])
 p.hand.push('MEE/1')
 const q=play(p)
 assert.equal(q.b[0].dmg,210);assert.equal(p.discard.length,3)
 assert.equal(p.b[1].en,'')
}
{
 const p=side('PRE/12','GG'),q=side('ASC/160','P')
 p.hand.push('MEE/1');play(p,q)
 assert.equal(q.b[0].dmg,150);assert.equal(p.hand.length,2)
}
{
 const p=side('ASC/16','',['PRE/37']),q=side('ASC/160','',['ASC/158'])
 play(p,q)
 assert.equal(q.b.length,1);assert.equal(p.b.length,1)
 assert.equal(q.prizes.length,5);assert.equal(p.prizes.length,5)
 assert(!q.lostLast)
}
{
 const p=side('ASC/158','',['SSP/79'])
 p.discard.push('MEE/5');p.hand.push('POR/117','PBL/107')
 play(p);assert.equal(p.b[0].en,'P');assert.equal(p.b[1].en,'')
}
{
 const p=side('TEF/114')
 p.deck.push('MEE/8','MEE/8','MEG/119','MEG/119')
 const before=inventory(p)
 abilities(p,2);abilities(p,2)
 assert.equal(p.b[0].en,'MM');assert.deepEqual(before,inventory(p))
}

{
 const p=side('TWM/39','RC'),q=side()
 q.stadium=q.field=p.field='ASC/261'
 p.b[0].tool='TEF/154'
 play(p,q)
 assert.equal(q.b[0].dmg,120);assert.equal(q.field,null);assert(q.discard.includes('ASC/261'))
}
{
 const p=side('ASC/158','P')
 p.hand.push('CRI/83','CRI/83');p.discard.push('SSP/79');p.b[0].dmg=20
 play(p)
 assert.equal(p.b[0].m.id,'SSP/79');assert.equal(p.b[0].dmg,20);assert.equal(p.b[0].en,'P')
 assert.deepEqual(p.discard.sort(),['ASC/158','CRI/83','CRI/83'])
}
{
 const p=side('MEG/86','',['ASC/137'])
 p.deck.unshift('MEE/7','MEE/7')
 p.hand.push('PRE/112')
 play(p)
 assert.equal(p.b[0].en,'D');assert.equal(p.b[1].en,'D');assert(p.b[0].poison)
}
{
 const p=side('ASC/33','RRC'),q=side('ASC/160','',['ASC/158'])
 play(p,q)
 assert.equal(q.b.length,1);assert.equal(q.b[0].dmg,90);assert.equal(p.b[0].en,'')
}
{
 const p=side('ASC/158','',['SSP/76','ASC/160'])
 p.b[2].en='RP';p.deck=Array(12).fill('MEG/119')
 play(p);assert.equal(p.b[0].m.id,'ASC/160')
}

console.log('Passed',tested,'isolated attack inventory checks and targeted card interactions')
