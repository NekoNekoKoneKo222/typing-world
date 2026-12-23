import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdventure,performAdventureAction,advanceAdventure,chooseDungeonRoom} from '../server-build/server/src/games/adventure.js';
import {rollRarity,rollGear,storeGear,secretGear} from '../server-build/server/src/games/loot.js';
import {emptyLoot,statsForLoot,GEAR_TEMPLATES} from '../server-build/shared/loot/gear.js';
import {RomajiTypingFSM} from '../server-build/shared/typing/romajiEngine.js';
const type=(r,skill)=>new RomajiTypingFSM(r.questions[skill].reading).getDisplayState().remainingRomaji;
test('loot rarity boundaries, unique affixes, capacity and equipped bonuses',()=>{
 assert.equal(rollRarity(false,()=>4499),'COMMON');assert.equal(rollRarity(false,()=>4500),'UNCOMMON');assert.equal(rollRarity(true,()=>9999),'SECRET');
 const l=emptyLoot(),x=rollGear(0,false,'test',n=>n-1,GEAR_TEMPLATES[1],'SECRET');assert.equal(new Set(x.affixes.map(a=>a.id)).size,4);storeGear(l,[x]);l.equipped.weapon=x.id;
 assert.ok(statsForLoot(l).power>0);assert.ok(statsForLoot(l).heavyMult>1);
 const result=storeGear(l,Array.from({length:125},()=>rollGear(0,false,'test')));assert.equal(l.items.length,120);assert.equal(result.kept.length,119);assert.ok(result.overflowShards>0);
});
test('server adventure validates time, spelling, stale turn, guard and victory',()=>{
 const r=createAdventure('START_TOWN','hunt',statsForLoot(emptyLoot()),1000),t=type(r,'normal'),turn=r.turn;
 assert.throws(()=>performAdventureAction(r,turn,'normal',t,1001));
 assert.throws(()=>performAdventureAction(r,turn,'normal','z',2000));
 performAdventureAction(r,turn,'normal',t,3000);const hp=r.enemyHp;assert.ok(hp<r.enemyMaxHp);
 performAdventureAction(r,turn,'normal',t,4000);assert.equal(r.enemyHp,hp);
 performAdventureAction(r,r.turn,'guard',type(r,'guard'),5000);assert.equal(r.guard,true);advanceAdventure(r,r.nextAttackAt);assert.equal(r.heroHp,r.maxHp);assert.equal(r.guard,false);
 performAdventureAction(r,r.turn,'heavy',type(r,'heavy'),r.serverNow+5000);assert.equal(r.phase,'won');
});
test('dungeon rooms, final boss, time limit, unique secrets',()=>{
 const r=createAdventure('START_TOWN','short',statsForLoot(emptyLoot()),1000);
 performAdventureAction(r,r.turn,'heavy',type(r,'heavy'),5000);assert.equal(r.phase,'choice');assert.equal(r.room,2);
 chooseDungeonRoom(r,'elite',6000);assert.equal(r.isElite,true);
 for(let i=0;r.phase==='fight'&&i<6;i++)performAdventureAction(r,r.turn,'heavy',type(r,'heavy'),10000+i*4000);
 assert.equal(r.phase,'choice');assert.equal(r.room,3);chooseDungeonRoom(r,'fight',40000);assert.equal(r.isBoss,true);
 advanceAdventure(r,r.deadline);assert.equal(r.phase,'lost');
 const l=emptyLoot();assert.equal(secretGear(l,r,0,true).filter(x=>x.template==='secret-world').length,1);assert.equal(secretGear(l,r,0,true).filter(x=>x.template==='secret-world').length,0);
});

test('PvE spells use short, bounded romaji prompts, even for beginners',()=>{
 const basic=statsForLoot(emptyLoot());
 for(let i=0;i<100;i++){
  const r=createAdventure('START_TOWN','hunt',basic,1000);
  for(const [skill,min,max] of [['normal',5,10],['heavy',11,14],['guard',9,14],['heal',4,7],['ultimate',17,19]]){
    const keys=type(r,skill);assert.ok(keys.length>=min&&keys.length<=max,skill+': '+keys);
    const fsm=new RomajiTypingFSM(r.questions[skill].reading);for(const key of keys)fsm.handleKey(key);assert.equal(fsm.isComplete(),true);
  }
 }
});
test('slow beginner can defeat the first boss, while higher areas remain faster and stronger',()=>{
 const stats=statsForLoot(emptyLoot());
 const boss=createAdventure('START_TOWN','boss',stats,1000);
 assert.equal(boss.nextAttackAt-1000,20000);
 let now=1000;
 // A 30 CPM typer can finish two spells even when the boss hits during typing.
 for(let i=0;i<3&&boss.phase==='fight';i++){
  const keys=type(boss,'heavy');now+=keys.length*2000;performAdventureAction(boss,boss.turn,'heavy',keys,now);
 }
 assert.equal(boss.phase,'won');assert.ok(boss.heroHp>0);
 const high=createAdventure('SKY_ISLAND','boss',stats,1000);
 assert.ok(high.nextAttackAt<21000);advanceAdventure(high,high.nextAttackAt);
 assert.ok(high.heroHp<83);
});
test('short recovery spell restores 45 HP without requiring a long sentence',()=>{
 const r=createAdventure('START_TOWN','hunt',statsForLoot(emptyLoot()),1000);r.heroHp=25;
 performAdventureAction(r,r.turn,'heal',type(r,'heal'),9000);
 assert.equal(r.heroHp,70);assert.equal(r.heals,1);
});

test('endless dungeon cashout and escalating floors',()=>{
 const r=createAdventure('START_TOWN','endless',statsForLoot(emptyLoot()),1000);
 performAdventureAction(r,r.turn,'heavy',type(r,'heavy'),5000);assert.equal(r.phase,'choice');assert.equal(r.room,2);assert.ok(r.choices.includes('exit'));
 chooseDungeonRoom(r,'exit',6000);assert.equal(r.phase,'won');
 const x=createAdventure('START_TOWN','endless',statsForLoot(emptyLoot()),1000);
 performAdventureAction(x,x.turn,'heavy',type(x,'heavy'),5000);chooseDungeonRoom(x,'elite',6000);assert.ok(x.enemyMaxHp>90);advanceAdventure(x,x.deadline);assert.equal(x.phase,'won');
});
test('affix reroll changes only the chosen slot',async()=>{
 const {rerollGearAffix}=await import('../server-build/server/src/games/loot.js');
 const item=rollGear(0,false,'test',n=>0,GEAR_TEMPLATES[0],'SECRET');
 const before=structuredClone(item);rerollGearAffix(item,1,n=>0);
 assert.notEqual(item.affixes[1].id,before.affixes[1].id);assert.deepEqual(item.affixes[0],before.affixes[0]);assert.equal(item.id,before.id);assert.equal(item.power,before.power);assert.equal(item.rarity,before.rarity);
 assert.throws(()=>rerollGearAffix(item,99));
});
test('multi-enemy targets, individual HP and area damage',()=>{
 const r=createAdventure('START_TOWN','hunt',statsForLoot(emptyLoot()),1000,'HARD');
 assert.equal(r.enemies.length,3);const [a,b,c]=r.enemies;const aHp=a.hp,cHp=c.hp;
 performAdventureAction(r,r.turn,'normal',type(r,'normal'),3000,b.id);
 assert.ok(b.hp<b.maxHp);assert.equal(a.hp,aHp);assert.equal(c.hp,cHp);
 performAdventureAction(r,r.turn,'heavy',type(r,'heavy'),5000,c.id);
 assert.ok(a.hp<aHp);assert.ok(c.hp<cHp);assert.equal(r.enemyHp,r.enemies.reduce((s,e)=>s+e.hp,0));
 assert.ok(r.killCounts[b.name]>=1||b.hp>0);
});
test('roguelike upgrades are run local and secret boss has its own formation',()=>{
 const stats=statsForLoot(emptyLoot());const r=createAdventure('START_TOWN','roguelike',stats,1000,'EASY');
 performAdventureAction(r,r.turn,'heavy',type(r,'heavy'),5000);assert.equal(r.phase,'choice');
 assert.ok(r.choices.includes('power'));chooseDungeonRoom(r,'power',6000);assert.equal(r.stats.power,14);
 const secret=createAdventure('START_TOWN','secret',statsForLoot(emptyLoot()),1000,'NORMAL');assert.equal(secret.enemies.length,3);assert.ok(secret.secretName);assert.equal(secret.enemies[1].role,'healer');
});
test('all ten difficulty ranks and high tier drops',async()=>{
 const {DIFFICULTIES}=await import('../server-build/shared/loot/gear.js');
 assert.equal(DIFFICULTIES.length,10);
 const s=statsForLoot(emptyLoot());
 const easy=createAdventure('START_TOWN','hunt',s,1000,'EASY'),hard=createAdventure('START_TOWN','hunt',s,1000,'IMPOSSIBLE');
 assert.ok(hard.enemyMaxHp>easy.enemyMaxHp*20);
 assert.equal(rollGear(4,true,'test',()=>0,undefined,undefined,9).rarity,'EXISTENCE');
});

test('difficulty increases each attacker power, frequency and burst count',async()=>{
 const {DIFFICULTIES,DIFFICULTY_ATTACK,DIFFICULTY_INTERVAL,DIFFICULTY_BURST}=await import('../server-build/shared/loot/gear.js');
 const runs=DIFFICULTIES.map(d=>createAdventure('START_TOWN','boss',statsForLoot(emptyLoot()),1000,d));
 for(let i=1;i<runs.length;i++){
  const a=runs[i-1].enemies[0],b=runs[i].enemies[0];
  assert.ok(b.attackPower>a.attackPower);
  assert.ok(b.attackIntervalMs<a.attackIntervalMs);
  assert.ok(b.hitsPerBurst>=a.hitsPerBurst);
 }
 assert.equal(DIFFICULTY_ATTACK.at(-1),3);assert.equal(DIFFICULTY_INTERVAL.at(-1),.4);assert.equal(DIFFICULTY_BURST.at(-1),4);
 const r=runs.at(-1),e=r.enemies[0];r.heroHp=r.maxHp=10000;r.modifier='';
 // Keep only the first enemy to test its own attack cycle.
 for(const other of r.enemies.slice(1))other.hp=0;
 const first=e.nextAttackAt;
 advanceAdventure(r,first);
 assert.equal(r.heroHp,10000-e.attackPower);assert.equal(e.hitsRemaining,3);
 assert.ok(e.nextAttackAt-first<1000);
 for(let i=0;i<3;i++)advanceAdventure(r,e.nextAttackAt);
 assert.equal(r.heroHp,10000-4*e.attackPower);assert.equal(e.hitsRemaining,4);
 assert.equal(e.nextAttackAt,first+3*720+e.attackIntervalMs);
});
test('all difficulty prompts are typeable and IMPOSSIBLE doubles base romaji length',async()=>{
 const {DIFFICULTIES,DIFFICULTY_PROMPT}=await import('../server-build/shared/loot/gear.js');
 const {extendPrompt}=await import('../server-build/server/src/games/adventure.js');
 const measure=q=>new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji.length;
 for(let i=0;i<100;i++){
  const base=createAdventure('START_TOWN','hunt',statsForLoot(emptyLoot()),1000,'NORMAL');
  for(const q of Object.values(base.questions))for(const factor of DIFFICULTY_PROMPT){
   const extended=extendPrompt(q,factor),fsm=new RomajiTypingFSM(extended.reading);
   const keys=fsm.getDisplayState().remainingRomaji;
   assert.equal(keys.length,Math.round(measure(q)*factor));
   for(const k of keys)assert.equal(fsm.handleKey(k).hit,true);
   assert.equal(fsm.isComplete(),true);
  }
 }
 for(const difficulty of DIFFICULTIES){
  const r=createAdventure('START_TOWN','hunt',statsForLoot(emptyLoot()),1000,difficulty);
  const fsm=new RomajiTypingFSM(r.questions.guard.reading);const keys=fsm.getDisplayState().remainingRomaji;
  assert.ok(keys.length>=Math.round(9*DIFFICULTY_PROMPT[DIFFICULTIES.indexOf(difficulty)]));
 }
});
