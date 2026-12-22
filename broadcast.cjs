'use strict'
// Decisions derived from broadcast commentary, not a reconstruction of the hidden hands.
const fs=require('node:fs'),path=require('node:path')
const cues=JSON.parse(fs.readFileSync(path.join(__dirname,'worlds-cues.json'))).timestamps
const plans=[
 {time:'02:15:47',tag:'phantom_dive',goal:'Put a 210 HP target in range for the next Active hit.',limit:200},
 {time:'07:38:47',tag:'phantom_dive',goal:'Complete a knockout on the Bench alongside the Active knockout.'},
 {time:'04:00:10',tag:'damage_counters',goal:'Account for chip damage and the next counter placement.'}
]
// First finish KOs, then prepare future ones. Do not spread away a guaranteed KO.
function allocate(bench,count,hp){
 const left=v=>hp(v)-v.dmg
 const eligible=bench.filter(v=>left(v)>0)
 let remaining=count
 function place(v,n){
  const used=Math.min(remaining,n,left(v)/10)
  v.dmg+=10*used
  remaining-=used
 }
 const byCost=(a,b)=>left(a)/a.m.prize-left(b)/b.m.prize
 while(remaining){
  const lethal=eligible.filter(v=>left(v)>0&&left(v)<=10*remaining).sort(byCost)
  if(!lethal.length)break
  place(lethal[0],remaining)
 }
 const threshold=plans[0].limit
 for(const v of eligible.filter(x=>left(x)>threshold).sort(byCost)){
  const needed=(left(v)-threshold)/10
  if(remaining>=needed)place(v,needed)
 }
 for(const v of eligible.filter(v=>left(v)>0).sort(byCost)){
  if(!remaining)break
  place(v,remaining)
 }
}
module.exports={plans,allocate,cues}

