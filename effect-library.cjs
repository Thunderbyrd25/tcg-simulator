'use strict'
// Individual source fields keep a non-damaging first attack separate from its partner.
const se=require('./special-energy.cjs')
const records=require('./card-effects.json')
const rules=[
 [/^If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does (\d+) more damage\.$/,'revenge'],
 [/^Discard the top (\d+) cards of your opponent's deck\.$/,'mill'],
 [/^If your Benched Pokémon have any damage counters on them, this attack does (\d+) more damage\.$/,'hurtBench'],
 [/^You may draw cards until you have (\d+) cards in your hand\.$/,'refill'],
 [/^This attack does (\d+) damage for each damage counter on this Pokémon\.$/,'selfCount'],
 [/^This attack does (\d+) damage for each Pokémon Tool attached to all of your Pokémon\.$/,'toolCount'],
 [/^Flip a coin\. If heads, during your opponent's next turn, prevent all damage done to this Pokémon by attacks\.$/,'damageGuard'],
 [/^Heal from this Pokémon the same amount of damage you did to your opponent's Active Pokémon\.$/,'lifesteal'],
 [/^During your opponent's next turn, the Defending Pokémon can't use attacks\.$/,'stun'],
 [/^Put this Pokémon and all attached cards into your hand\.$/,'bounce'],
 [/^Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon to evolve it\. Then, shuffle your deck\.$/,'ascend'],
 [/^Search your deck for up to (\d+) Basic Energy cards and attach them to your Pokémon in any way you like\. Then, shuffle your deck\.$/,'accelerate'],
 [/^Search your deck for a Supporter card, reveal it, and put it into your hand\. Then, shuffle your deck\.$/,'supportSearch'],
 [/^Your opponent's Active Pokémon is now Burned and Confused\.$/,'burnConfuse'],
 [/^Reveal the bottom 7 cards of your deck, and this attack does (50) damage for each Pokémon you find there that has the Bug Out attack\. Then, shuffle any revealed Pokémon back into your deck\. Discard the other cards\.$/,'bugOut'],
 [/^Your opponent's Active Pokémon is now Asleep and Poisoned\.$/,'sleepPoison'],
 [/^This attack does (\d+) more damage for each Energy attached to both Active Pokémon\.$/,'bothBonus'],
 [/^This attack does (\d+) more damage for each of your opponent's Benched Pokémon\.$/,'enemyBench'],
 [/^You may discard all Energy from this Pokémon\. If you do, this attack does (\d+) more damage\.$/,'dump'],
 [/^This attack does (\d+) damage for each card in your hand\.$/,'ownHand'],
 [/^If your opponent's Active Pokémon is Poisoned, this attack does (\d+) more damage\.$/,'poisonBonus'],
 [/^If this Pokémon is Poisoned, this attack does (\d+) more damage\.$/,'selfPoison'],
 [/^If you have no cards in your hand, this attack does (\d+) more damage\.$/,'emptyHand'],
 [/^Discard the top card of your deck\.$/,'selfMill'],
 [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\.$/,'flips'],
 [/^Flip a coin until you get tails\. This attack does (\d+) damage for each heads\.$/,'multiplyStreak'],
 [/^Flip a coin\. If heads, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon\.$/,'dig'],
 [/^Search your deck for (?:up to (\d+) Basic Pokémon and put them|a Basic Pokémon and put it) onto your Bench\. Then, shuffle your deck\.$/,'recruit'],
 [/^Search your deck for up to (\d+) Basic Energy cards, reveal them, and put them into your hand\. Then, shuffle your deck\.$/,'energySearch'],
 [/^Search your deck for a Pokémon, reveal it, and put it into your hand\. Then, shuffle your deck\.$/,'monSearch'],
 [/^Switch this Pokémon with 1 of your Benched Pokémon\.$/,'swapAfter'],
 [/^Switch out your opponent's Active Pokémon to the Bench\. \(Your opponent chooses the new Active Pokémon\.\)$/,'forceAfter'],
 [/^Discard a random card from your opponent's hand\.$/,'randomDiscard'],
 [/^Discard the top card of your opponent's deck\.$/,'mill'],
 [/^This attack does (\d+) damage for each of your Pokémon in play\.$/,'teamCount'],
 [/^This attack does (\d+) damage for each card in your opponent's hand\.$/,'handCount'],
 [/^This attack does (\d+) damage for each Energy attached to all of your opponent's Pokémon\.$/,'energyCount'],
 [/^This attack does (\d+) damage for each damage counter on (?:your opponent's Active|the Defending) Pokémon\.$/,'counterCount'],
 [/^This attack does (\d+) more damage for each damage counter on your opponent's Active Pokémon\.$/,'addedCounters'],
 [/^Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon\.$/,'breakTool'],
 [/^This attack also does (\d+) damage to each of your Benched Pokémon\. \(Don't apply Weakness and Resistance for Benched Pokémon\.\)$/,'friendlyFire'],
 [/^Your opponent reveals their hand, and you discard a card you find there\.$/,'chooseDiscard'],
 [/^If your opponent's Active Pokémon has exactly 6 damage counters on it, that Pokémon is Knocked Out\.$/,'terminal'],
 [/^Place 2 damage counters on your opponent's Active Pokémon for each card in your hand\.$/,'psychicHand'],
 [/^You may shuffle 3 Energy attached to this Pokémon into your deck\. If you do, this attack also does 120 damage to 1 of your opponent's Benched Pokémon\. \(Don't apply Weakness and Resistance for Benched Pokémon\.\)$/,'pump'],
 [/^If you have more Prize cards remaining than your opponent, this attack does (\d+) more damage\.$/,'behindBonus'],
 [/^During your opponent's next turn, attacks used by the Defending Pokémon do (\d+) less damage \(before applying Weakness and Resistance\) \.$/,'weaken'],
 [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Basic Pokémon\.$/,'basicGuard'],
 [/^This attack does (\d+) damage to 1 of your opponent's Pokémon\. \(Don't apply Weakness and Resistance for Benched Pokémon\.\)$/,'anyTarget']
]
function parse([header,text],legacy){
 const parts=header.match(/^([GRWLPFDMNC]{1,5}|0) (.+?)(?: (\d+)([+×]?))?$/)
 if(!parts)return null
 const [,energy,title,number,sign]=parts,cost=energy==='0'?'':energy,power=Number(number||0)
 const old=legacy(energy+' '+title+' '+(number||1)+(sign||'')+' '+text)
 if(old.length===1&&old[0].title===title&&old[0].cost===cost&&sign!=='×'&&(number||old[0].effect)){
  return {...old[0],power,noDamage:!number}
 }
 for(const [pattern,effect] of rules){
  const m=text.match(pattern)
  if(!m)continue
  const multiplier=['flips','multiplyStreak','teamCount','handCount','energyCount','counterCount','toolCount','selfCount','bugOut','ownHand'].includes(effect)
  if(multiplier!==(sign==='×')||multiplier&&+m.at(-1)!==power)continue
  return {cost,title,effect,power,extra:Number(m[1]||1),noDamage:!number}
 }
 return null
}
function compile(id,legacy){
 const r=records[id]
 if(!r||r.abilities.some(([name])=>name!=='Tera'&&!(name==='Ability: Psychic Draw'&&['MEG/55','MEG/56'].includes(id))))return []
 const moves=r.attacks.map(x=>parse(x,legacy))
 return moves.every(Boolean)?moves:[]
}
function value(p,q,u,v,a){
 switch(a.effect){
  case 'revenge':return a.power+(p.revenge?a.extra:0)
  case 'hurtBench':return a.power+(p.b.some(b=>b!==u&&b.dmg)?a.extra:0)
  case 'selfCount':return a.power*u.dmg/10
  case 'toolCount':return a.power*p.b.filter(x=>x.tool).length
  case 'bothBonus':return a.power+a.extra*(se.total(u)+se.total(v))
  case 'enemyBench':return a.power+a.extra*(q.b.length-1)
  case 'ownHand':return a.power*p.hand.length
  case 'poisonBonus':return a.power+(v.poison?a.extra:0)
  case 'selfPoison':return a.power+(u.poison?a.extra:0)
  case 'emptyHand':return a.power+(p.hand.length?0:a.extra)
  case 'flips':return a.power*a.extra/2
  case 'teamCount':return a.power*p.b.length
  case 'handCount':return a.power*q.hand.length
  case 'energyCount':return a.power*q.b.reduce((n,x)=>n+se.total(x),0)
  case 'counterCount':return a.power*v.dmg/10
  case 'addedCounters':return a.power+a.extra*v.dmg/10
  case 'behindBonus':return a.power+(p.prizes.length>q.prizes.length?a.extra:0)
  case 'terminal':return v.dmg===60?1000:0
  case 'psychicHand':return 20*p.hand.length
  case 'anyTarget':return a.extra
 }
}
module.exports={compile,parse,records,value}
