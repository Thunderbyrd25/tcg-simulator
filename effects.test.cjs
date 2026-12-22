const assert=require('node:assert/strict')
const {action,unit,checkup,clear,abilities,mons,hp,attacks,validate}=require('./arena.cjs')
function player(id,en='',hand=[]){
 const u=unit(id,0)
 u.en=en
 return {b:[u],hand,deck:Array(12).fill('MEE/1'),prizes:Array(6).fill('MEE/1'),ai:Array(10).fill(.5)}
}
const active=p=>p.b[0]
{
 const p=player('ASC/16'),q=player('CRI/25','',['POR/72','MEG/130','MEG/119'])
 action(p,q,1,true)
 assert(q.lock)
 action(q,p,2,true)
 assert(!q.lock)
 assert.equal(q.hand.length+active(q).en.length,8)
}
{
 const p=player('ASC/16'),q=player('CRI/25','',['POR/72','MEG/130'])
 action(p,q,1,true)
 action(q,p,2,true)
 assert(q.hand.includes('POR/72'))
 action(q,p,3,true)
 assert(!q.hand.includes('POR/72'))
}
{
 const p=player('ASC/160','RP'),q=player('DLR/11')
 q.b.push(unit('ASC/16',1),unit('ASC/160',1))
 action(p,q,2,true)
 assert.equal(q.b.length,2)
 assert.equal(active(q).dmg,200)
 assert.equal(q.b[1].dmg,30)
 assert.equal(p.prizes.length,5)
}
{
 const p=player('DLR/11'),q=player('JTG/51')
 Object.assign(active(p),{poison:true,burn:true,status:'Paralyzed'})
 active(q).status='Paralyzed'
 checkup(p,q,()=>0)
 assert.equal(active(p).dmg,30)
 assert.equal(active(p).status,'')
 assert.equal(active(q).status,'Paralyzed')
 assert(!active(p).burn)
 clear(active(p));assert(!active(p).poison)
}
{
 const p=player('PRE/57','FFD'),q=player('DLR/11')
 assert.equal(hp(active(p)),230)
 action(p,q,2,true)
 assert.equal(active(q).dmg,170)
}
{
 const p=player('MEG/104')
 abilities(p,1);abilities(p,1)
 assert.equal(p.hand.length,2)
 const q=player('ASC/159')
 q.deck.push('ASC/160')
 abilities(q,2);abilities(q,2)
 assert.deepEqual(q.hand,['ASC/160'])
}
{
 const p=player('JTG/51','LC',['TEF/154']),q=player('DLR/11')
 action(p,q,2,true)
 assert.equal(active(q).dmg,110)
 assert.equal(active(p).tool,'TEF/154')
}
assert.deepEqual(attacks('C Hit 20 CC Strike 80 Completely unknown effect.'),[])
assert.throws(()=>validate({deck:['JTG/51','TEF/154','TEF/154',...Array(57).fill('MEE/1')]}))
console.log('Passed status, ability, item lock, bench, tool and parser checks')

{
 const p=player('ASC/16','',['ASC/196','CRI/108']),q=player('DLR/11')
 p.discard=['MEE/1','MEE/2','JTG/51']
 const {inventory}=require('./arena.cjs')
 const before=inventory(p)
 action(p,q,1,false)
 assert.deepEqual(inventory(p),before)
 assert.equal(p.discard.length,2)
 assert(p.b.some(u=>u.m.id==='JTG/51'))
}
{
 const p=player('PRE/80','LL')
 active(p).stack.unshift('JTG/120')
 active(p).tool='ASC/181'
 p.b.push(unit('ASC/16',0))
 const {inventory}=require('./arena.cjs')
 const before=inventory(p)
 abilities(p,2)
 assert.deepEqual(inventory(p),before)
 assert.equal(p.hand.length,3)
 assert.equal(p.b.length,1)
}
const arena=require('./arena.cjs')
for(let i=0;i<500;i++)arena.duel(arena.agent(),arena.agent(),true)
console.log('Recovery, Run Away Draw and every card zone audited across 500 games')
{
 const p=player('JTG/120'),q=player('JTG/51')
 p.b.push(unit('CRI/25',1))
 action(p,q,1,true)
 assert.equal(active(p).m.id,'CRI/25')
 assert.equal(active(q).dmg,0)
}
for(const phrase of ['attack','use attacks']){
 assert.equal(attacks("C Hit 30 During your next turn, this Pokémon can't "+phrase+".")[0].effect,'skip')
}


{
 const p=player('ASC/137','DD'),q=player('DLR/11')
 p.b.push(unit('ASC/155',1))
 assert.deepEqual(arena.options(p,active(p)).map(x=>x.title),['Shred','Rampaging Thunder'])
 action(p,q,2,true)
 assert.equal(active(q).dmg,250)
 assert.equal(active(p).blocked,'*')
 assert.equal(active(p).en,'DD')
}
{
 const p=player('DRI/11'),q=player('ASC/160','RP')
 p.deck.unshift('DRI/12')
 action(p,q,1,true)
 assert.equal(active(p).m.id,'DRI/12')
 p.b.push(unit('JTG/51',1))
 action(q,p,2,true)
 assert.equal(active(p).dmg,0)
 assert.equal(p.b[1].dmg,60)
}
{
 const p=player('ASC/99','D'),q=player('JTG/51')
 active(p).dmg=50
 q.b.push(unit('ASC/16',1))
 arena.transfer(p,q,1);arena.transfer(p,q,1)
 assert.equal(active(p).dmg,20)
 assert.equal(q.b.length,1)
 assert.equal(p.prizes.length,5)
 assert(q.lostLast)
 q.b.push(unit('ASC/142',1),unit('ASC/142',1))
 abilities(q,1)
 assert.equal(q.hand.length,3)
}
{
 const p=player('ASC/142','GGG'),q=player('DLR/11')
 q.b.push(unit('ASC/160',1),unit('CRI/25',1))
 action(p,q,2,true)
 assert.equal(q.b.length,2)
 assert.equal(active(q).dmg,0)
 assert.equal(q.b[1].dmg,0)
 assert.equal(p.prizes.length,5)
}
{
 const q=player('ASC/16')
 q.b.push(unit('DLR/11',1))
 assert(!arena.gust(q));assert(arena.gust(q,true))
 assert.equal(active(q).m.id,'DLR/11')
}
console.log('Passed Night Joker, Ascension, ex protection, Adrena-Brain, Flip the Script, Cruel Arrow and mandatory switching')

