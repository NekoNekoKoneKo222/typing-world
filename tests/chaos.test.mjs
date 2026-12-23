import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initArcade,arcadeWord,arcadeAction,advanceArcade,arcadeLeave} from '../server-build/server/src/games/arcade.js';
import {chaosQuestions} from '../server-build/server/src/games/chaos.js';
import {CHAOS_MODES,CHAOS_CONFIG} from '../server-build/shared/games/chaos.js';
import {RomajiTypingFSM} from '../server-build/shared/typing/romajiEngine.js';
function make(mode,opts={}){return {id:'room',playMode:mode,status:'WAITING',participants:['a','b'].map(id=>({id,displayName:id,isBot:false,progress:0,score:0,cpm:0})),...opts};}
function start(mode,opts={}){const r=make(mode,opts);initArcade(r,chaosQuestions(mode),1000);return r;}
function word(r,id,now,miss=false){const s=r.arcade.players[id],q=r.matchQuestions[s.wordIndex%r.matchQuestions.length],keys=new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji;arcadeWord(r,id,r.arcade.matchId,s.wordIndex,(miss?'z':'')+keys,now);}
test('seven new modes have complete Japanese prompts and valid timers',()=>{
 for(const mode of CHAOS_MODES){const r=start(mode);assert.equal(r.arcade.endsAt,1000+CHAOS_CONFIG[mode].duration*1000);
  for(const q of r.matchQuestions){const f=new RomajiTypingFSM(q.reading);for(const ch of f.getDisplayState().remainingRomaji)assert.ok(f.handleKey(ch).hit,q.reading);assert.ok(f.isComplete());}
 }
});
test('escape unlocks three stages, shares progress and cannot win by leaving',()=>{
 const r=start('TYPING_ESCAPE',{difficulty:'easy',durationSec:60});word(r,'a',2000,true);assert.equal(r.arcade.players.a.misses,1);assert.equal(r.arcade.team.progress,1);
 let now=3000;for(let i=0;i<20&&r.status==='PLAYING';i++){word(r,i%2?'a':'b',now);now+=1000;}
 assert.equal(r.status,'FINISHED');assert.equal(r.arcade.team.cleared,true);
 const other=start('TYPING_ESCAPE');arcadeLeave(other,'b',2000);assert.equal(other.status,'PLAYING');advanceArcade(other,other.arcade.endsAt);assert.equal(other.arcade.team.cleared,false);
});
test('duel attacks, shield, charge and knockouts',()=>{
 const r=start('SPELL_DUEL');const a=r.arcade;assert.equal(r.participants[0].progress,100);
 for(let i=0;i<3;i++)word(r,'b',2000+i*1000);
 arcadeAction(r,'b',a.matchId,'shield',4500);word(r,'a',5000);assert.equal(a.players.b.hp,100);assert.equal(a.players.b.shield,false);
 for(let i=0;i<2;i++)word(r,'a',6000+i*1000);assert.equal(a.players.a.charge,1);arcadeAction(r,'a',a.matchId,'boost',8000);assert.equal(a.players.b.hp,62);
 for(let i=0;i<10&&r.status==='PLAYING';i++)word(r,'a',9000+i*1000);assert.equal(r.winnerId,'a');
});
test('defense upgrades, repairs and rejects invalid actions',()=>{
 const r=start('TYPING_DEFENSE');for(let i=0;i<3;i++)word(r,'a',2000+i*1000);
 assert.throws(()=>arcadeAction(r,'a',r.arcade.matchId,'jam',4500));assert.equal(r.arcade.players.a.charge,1);
 arcadeAction(r,'a',r.arcade.matchId,'boost',4500);assert.equal(r.arcade.team.upgrades,1);word(r,'b',5000);assert.equal(r.arcade.team.progress,5);
 advanceArcade(r,11000);assert.ok(r.arcade.team.hp<100);
});
test('cooking counts a dish after all three recipe steps',()=>{
 const r=start('CHAOS_COOKING');word(r,'a',2000);word(r,'a',3000);assert.equal(r.arcade.team.progress,0);word(r,'a',4000);assert.equal(r.arcade.team.progress,1);
 arcadeAction(r,'a',r.arcade.matchId,'boost',4500);assert.equal(r.arcade.team.progress,2);
});
test('treasure scoring is server rolled; raid tracks damage; dungeon has three stages',()=>{
 const t=start('TREASURE_RACE');word(t,'a',2000);assert.ok([25,60,150,400].includes(t.participants[0].score));advanceArcade(t,t.arcade.endsAt);assert.equal(t.winnerId,'a');
 const r=start('WORLD_RAID');word(r,'a',2000);assert.equal(r.arcade.players.a.damage,12);assert.equal(r.arcade.team.progress,12);
 const d=start('COOP_DUNGEON',{durationSec:60,difficulty:'easy'});for(let i=0;i<30&&d.status==='PLAYING';i++)word(d,i%2?'a':'b',2000+i*1000);assert.equal(d.arcade.team.cleared,true);assert.equal(d.arcade.team.stage,3);
});
