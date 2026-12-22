import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initArcade,arcadeWord,arcadeAction,advanceArcade,arcadeLeave} from '../server-build/server/src/games/arcade.js';
const q={id:'q',display:'ねこ',reading:'ねこ',category:'DAILY',difficulty:1};
function make(mode){return {id:'room',playMode:mode,status:'WAITING',participants:['a','b','c'].map(id=>({id,displayName:id,isBot:false,progress:0,score:0,cpm:0}))};}
test('bomb pass, idempotency, explosion, elimination and survivor',()=>{
 const r=make('PARTY_BOMB');initArcade(r,[q],1000);r.arcade.holderId='a';
 const id=r.arcade.matchId;
 assert.throws(()=>arcadeWord(r,'a',id,0,'neko',1010));
 assert.throws(()=>arcadeWord(r,'a',id,0,'nexo',1500));
 arcadeWord(r,'a',id,0,'neko',1500);assert.equal(r.arcade.holderId,'b');assert.equal(r.participants[0].score,100);
 arcadeWord(r,'a',id,0,'neko',1550);assert.equal(r.arcade.holderId,'b');assert.equal(r.participants[0].score,100);
 advanceArcade(r,13000);assert.equal(r.arcade.players.b.eliminated,true);assert.equal(r.arcade.holderId,'c');
 advanceArcade(r,25000);assert.equal(r.status,'FINISHED');assert.equal(r.winnerId,'a');
});
test('race validates words, charges, boost, jam, shield, winner',()=>{
 const r=make('CHAOS_RACE');initArcade(r,[q],1000);const id=r.arcade.matchId;
 assert.throws(()=>arcadeWord(r,'a','wrong',0,'neko',1400));
 assert.throws(()=>arcadeWord(r,'a',id,2,'neko',1400));
 for(let i=0;i<3;i++){arcadeWord(r,'a',id,i,'neko',1400+i*400);arcadeWord(r,'b',id,i,'neko',1400+i*400);}
 assert.equal(r.arcade.players.a.charge,1);
 arcadeAction(r,'a',id,'shield',2500);arcadeAction(r,'b',id,'jam',2501);assert.equal(r.participants[0].progress,24);assert.equal(r.arcade.players.a.shield,false);
 assert.throws(()=>arcadeAction(r,'a',id,'boost',2502));
 for(let i=3;i<6;i++)arcadeWord(r,'a',id,i,'neko',2600+(i-3)*400);
 arcadeAction(r,'a',id,'boost',3500);assert.equal(r.participants[0].progress,60);
 for(let i=6;i<11;i++)arcadeWord(r,'a',id,i,'neko',3800+(i-6)*400);
 assert.equal(r.status,'FINISHED');assert.equal(r.winnerId,'a');
});
test('leaving a two player game yields the remaining survivor',()=>{const r=make('PARTY_BOMB');r.participants.pop();initArcade(r,[q],1000);arcadeLeave(r,'a',2000);assert.equal(r.status,'FINISHED');assert.equal(r.winnerId,'b');});
test('CPU typing and timeout are server driven',()=>{const r=make('CHAOS_RACE');r.participants[1].isBot=true;r.participants[1].cpm=180;initArcade(r,[q],1000);advanceArcade(r,3000);assert.equal(r.participants[1].progress,8);advanceArcade(r,91000);assert.equal(r.winnerId,'b');});

test('server accepts long vowel hyphen in flexible romaji',()=>{const r=make('CHAOS_RACE');initArcade(r,[{...q,reading:'とんこつらーめん'}],1000);arcadeWord(r,'a',r.arcade.matchId,0,'tonnkotura-menn',3000);assert.equal(r.participants[0].progress,8);});
