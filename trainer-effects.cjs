'use strict'
const items=['ASC/209','POR/108','CRI/109','CRI/83','PBL/107','POR/115','POR/117','SSP/175','POR/83','ASC/193','BLK/84','PRE/102','TEF/157']
const supporters=['PRE/112','JTG/146','ASC/207']
const ace=['TEF/162','TWM/167','SSP/191','TWM/164','TEF/154','SSP/185','TEF/157','TWM/165','TWM/163']
function register({mons,raw,remove,shuffle,spend,fetch,gust,clear,need}){
 function item(p,q,k){
  const b=p.b.slice(1)
  switch(k){
   case 'ASC/209':
    if(p.deck.length&&spend(p,k)){
     fetch(p,x=>raw[x][1]==='Trainer - Supporter'&&raw[x][0].includes('Team Rocket'));shuffle(p.deck)
    }
    break
   case 'CRI/83':{
    if(p.hand.filter(x=>x===k).length<2)break
    const target=p.discard.find(x=>mons[x]?.stage===0)
    const u=p.b.find(x=>!x.m.stage&&x.m.id!==target)
    if(u&&target){
     spend(p,k);spend(p,k);remove(p.discard,target)
     p.discard.push(u.stack[0]);u.stack[0]=target;u.m=mons[target]
    }
    break
   }
   case 'CRI/109':
    if(require('./special-energy.cjs').total(p.b[0])>=3&&p.b[0].dmg&&spend(p,k))p.b[0].dmg=Math.max(0,p.b[0].dmg-80)
    break
   case 'POR/108':{
    const available=p.discard.filter(x=>raw[x][1]==='Energy - Basic Energy').slice(0,5)
    if(available.length&&spend(p,k)){
     for(const x of available){remove(p.discard,x);p.deck.push(x)}
     shuffle(p.deck)
    }
    break
   }
   case 'POR/83':{
    const u=p.b.reduce((a,x)=>a.dmg>x.dmg?a:x)
    if(u.dmg&&spend(p,k))u.dmg=Math.max(0,u.dmg-30)
    break
   }
   case 'POR/117':{
    const u=b.find(x=>x.m.type==='P')
    if(u&&p.discard.includes('MEE/5')&&spend(p,k)){remove(p.discard,'MEE/5');u.en+='P'}
    break
   }
   case 'PBL/107':{
    const u=p.b[0]
    for(const a of u.m.moves){
     const miss=need(u,a)
     if(!miss)continue
     const donor=b.find(x=>[...x.en].some(c=>'GRWLPFDM'.includes(c)&&(miss.includes(c)||miss.includes('C'))))
     if(!donor)continue
     const c=[...donor.en].find(c=>'GRWLPFDM'.includes(c)&&(miss.includes(c)||miss.includes('C')))
     if(spend(p,k)){donor.en=donor.en.replace(c,'');u.en+=c}
     break
    }
    break
   }
   case 'POR/115':{
    const pool=p.discard.filter(x=>mons[x]).slice(0,5)
    if(pool.length&&spend(p,k)){
     for(const x of pool){remove(p.discard,x);p.deck.push(x)}
     shuffle(p.deck)
    }
    break
   }
   case 'TEF/157':
    if(q.b.length>1&&p.hand.includes(k)&&gust(q,true)){
     spend(p,k)
     if(b.length){clear(p.b[0]);[p.b[0],p.b[1]]=[p.b[1],p.b[0]]}
    }
    break
   case 'ASC/193':
    if(p.deck.length&&spend(p,k)){fetch(p,x=>mons[x]?.prize===3);shuffle(p.deck)}
    break
   case 'BLK/84':case 'PRE/102':case 'SSP/175':{
    if(!p.deck.length||!spend(p,k))break
    const zone=k==='SSP/175'?p.deck.splice(0,7):p.deck.splice(-7)
    const choices=zone.filter(x=>k==='SSP/175'?mons[x]:k==='BLK/84'?raw[x][1]==='Trainer - Supporter':x==='MEE/1'||mons[x]?.type==='G')
    for(const x of choices.slice(0,k==='PRE/102'?2:1)){remove(zone,x);p.hand.push(x)}
    p.deck.push(...zone);shuffle(p.deck);break
   }
   default:return false
  }
  return true
 }
 function supporter(p,evo,basic){
  if(!p.deck.length)return false
  if(p.b.some(u=>u.m.type==='D')&&spend(p,'PRE/112')){
   for(const u of p.b.filter(x=>x.m.type==='D').slice(0,2)){
    if(!remove(p.deck,'MEE/7'))break
    u.en+='D'
    if(u===p.b[0])u.poison=true
   }
  }else if(spend(p,'JTG/146')){
   if(!fetch(p,evo)){fetch(p,basic);fetch(p,basic)}
  }else if(spend(p,'ASC/207')){
   fetch(p,x=>['TEF/144','SSP/185','MEG/131'].includes(x))||fetch(p,x=>raw[x][1].startsWith('Trainer'))
  }else return false
  shuffle(p.deck);return true
 }
 return {item,supporter}
}
module.exports={items,supporters,ace,register}
