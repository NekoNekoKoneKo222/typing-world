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
