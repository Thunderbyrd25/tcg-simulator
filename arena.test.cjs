const assert=require('node:assert/strict')
const {energies,agent,validate,duel,expected,unit,need,mons,action}=require('./arena.cjs')
const g=unit('DLR/11',1),k=unit('JTG/51',1)
assert.equal(need(g,g.m.moves[0]),'G')
g.en='GWW'
assert.equal(need(g,g.m.moves[1]),'')
assert.equal(expected(g.m.moves[0],k,{b:[g]}),60)
k.dmg=10
assert.equal(expected(g.m.moves[0],k,{b:[g]}),220)
assert.equal(expected(k.m.moves[0],g,{b:[k,g]}),80)
function side(u){return {b:[u],hand:[],prizes:Array(6).fill('MEE/1'),deck:['MEE/1'],ai:[0,0,0]}}
const p=side(g),q=side(k)
action(p,q,2,true)
assert.equal(q.b.length,0)
assert.equal(p.prizes.length,4)
const a=side(unit('CRI/25',1)),b=side(unit('JTG/51',1))
a.hand.push('DLR/11')
action(a,b,1,false)
assert.equal(a.b[0].m.id,'CRI/25')
action(a,b,2,true)
assert.equal(a.b[0].m.id,'DLR/11')
assert.equal(b.b[0].dmg,60)
for(let i=0;i<2000;i++){
 const x=agent(),y=agent(x.g)
 validate(x);validate(y)
 for(const a of [x,y])assert.equal(a.deck.filter(k=>energies.includes(k)||require('./special-energy.cjs').tokens[k]).length,a.g.energy)
 assert([-1,0,1].includes(duel(x,y)))
}
console.log('Passed conditional damage, energy, prizes, evolution, 4000 deck checks and 2000 games')
