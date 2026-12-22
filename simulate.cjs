'use strict'
const fs = require('node:fs')
const engine = require('./arena.cjs')
engine.enableMeta()
function readDeck(file) {
  const deck = []
  for (const line of fs.readFileSync(file,'utf8').split(/\r?\n/)) {
    const row = line.trim()
    if (!row || row.startsWith('#') || /^(Pok.mon|Trainer|Energy|Total Cards):\s*\d+$/i.test(row)) continue
    const parts = row.split(/\s+/)
    const count = Number(parts.shift())
    const id = parts.slice(-2).join('/')
    if (parts.length < 3 || !Number.isInteger(count) || count < 1 || count > 60 || !engine.raw[id])
      throw Error(file+' invalid entry '+row)
    deck.push(...Array(count).fill(id))
  }
  if (deck.length !== 60) throw Error(file+' has '+deck.length+' cards, expected 60')
  const player = {deck,g:{p:Array(10).fill(0.5)}}
  try { engine.validate(player) }
  catch (err) { throw Error(file+' unsupported card or invalid deck. '+err.message) }
  return player
}
function main() {
  const [first='decks/crustle.txt',second='decks/dragapult.txt',pairs='50',seed='42'] = process.argv.slice(2)
  if (!Number.isSafeInteger(+pairs) || +pairs<1 || +pairs>50000 || !Number.isInteger(+seed) || +seed<1 || +seed>4294967295)
    throw Error('Use 1-50000 pairs and a positive 32-bit seed')
  const a = readDeck(first), b = readDeck(second)
  engine.setSeed(+seed)
  let wins=0, losses=0, draws=0
  for(let i=0;i<+pairs;i++){
    for(const result of [engine.duel(a,b,true),-engine.duel(b,a,true)]){
      if(result>0) wins++
      else if(result<0) losses++
      else draws++
    }
  }
  console.log(2*pairs+' games, seed '+seed)
  console.log(first,wins,'wins')
  console.log(second,losses,'wins')
  console.log(draws,'draws')
}
try { main() } catch(err) { console.error(err.message); process.exitCode=1 }
