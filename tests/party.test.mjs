import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initArcade,arcadeWord,arcadeAction,advanceArcade} from '../server-build/server/src/games/arcade.js';
import {chaosQuestions} from '../server-build/server/src/games/chaos.js';
import {accountCup,recordMastery} from '../server-build/server/src/games/party.js';
import {PARTY_CARDS,partyLevel} from '../server-build/shared/games/party.js';
import {RomajiTypingFSM} from '../server-build/shared/typing/romajiEngine.js';
import {GameService} from '../server-build/server/src/gameService.js';
function room(mode){let r={id:'room',playMode:mode,enhanced:true,status:'WAITING',participants:['a','b'].map(id=>({id,displayName:id,isBot:false,progress:0,score:0,cpm:0}))};initArcade(r,chaosQuestions(mode)??[{id:'q',display:'ねこ',reading:'ねこ',category:'DAILY',difficulty:1}],1000);return r;}
function word(r,id,now){const s=r.arcade.players[id],q=r.matchQuestions[s.wordIndex%r.matchQuestions.length],keys=new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji;arcadeWord(r,id,r.arcade.matchId,s.wordIndex,keys,now);}
test('54 distinct cards, skill slots, damage, healing and resource collection',()=>{
 assert.equal(new Set(PARTY_CARDS.map(x=>x.id)).size,54);const r=room('WORD_CARD');r.participants[0].advancedDeck=['card-0-0','card-2-2','card-5-4'];r.arcade.players.a.charge=2;
 arcadeAction(r,'a',r.arcade.matchId,'boost',2000);assert.ok(r.arcade.players.b.hp<100);
 arcadeAction(r,'a',r.arcade.matchId,'shield',2100);assert.ok(r.arcade.players.a.armor>0);
 const a=room('TYPING_ALCHEMY');for(let i=0;i<3;i++)word(a,'a',2000+i*1000);assert.equal(a.arcade.players.a.materials,3);arcadeAction(a,'a',a.arcade.matchId,'boost',4500);assert.equal(a.arcade.players.a.materials,0);assert.ok(a.arcade.players.b.hp<100);
});
test('new games: heist banking, disaster, tamer, war, error, shooter ammo',()=>{
 const h=room('TYPING_HEIST');word(h,'a',2000);assert.ok(h.arcade.players.a.bag>0);h.arcade.players.a.charge=1;arcadeAction(h,'a',h.arcade.matchId,'shield',2500);assert.ok(h.participants[0].score>0);assert.equal(h.arcade.players.a.bag,0);
 const d=room('TYPING_DISASTER');advanceArcade(d,10000);assert.ok(d.arcade.players.a.hp<100);word(d,'a',11000);assert.ok(d.arcade.players.a.hp>82);
 for(const mode of ['MONSTER_ARENA','TYPING_WAR']){const a=room(mode);word(a,'a',2000);assert.ok(a.arcade.players.b.hp<100);}
 const e=room('TYPING_ERROR');word(e,'a',2000);assert.ok(e.participants[0].score>0);
 const s=room('TYPING_SHOOTER');word(s,'a',2000);assert.equal(s.arcade.players.a.energy,5);assert.ok(s.arcade.party.enemyHp.some(x=>x===0));
});
test('cup ranks once with final double points; mastery stores reward and ghost',()=>{
 const r=room('CHAOS_RACE');r.cup={total:3,round:3,scores:{a:4,b:3},history:[]};r.status='FINISHED';r.winnerId='a';accountCup(r);accountCup(r);assert.equal(r.cup.scores.a,8);assert.equal(r.cup.history.length,1);assert.equal(r.cup.finished,true);
 const p={ownedCosmetics:[]},s={keys:100,misses:0,intervals:[1000,1250]},player={score:500,cpm:200};for(let i=0;i<10;i++)recordMastery(p,'TYPING_GHOST',player,s,true);
 assert.ok(p.partyMastery.TYPING_GHOST.wins===10);assert.ok(p.ownedCosmetics.length);assert.deepEqual(p.partyMastery.TYPING_GHOST.ghost.intervals,[1000,1250]);assert.ok(partyLevel(p.partyMastery.TYPING_GHOST.xp)>1);
});
test('service cup flow, round lock, no midway join, ranking authorization',async()=>{
 const g=new GameService();g.bootstrapOwner('test-party-password-123456789');const a=await g.registerWithClass('','カップ甲'),b=await g.registerWithClass('','カップ乙'),c=await g.registerWithClass('','カップ丙');
 g.selectUser(a.profile.userId);const r=g.createOnlineRoom('カップ','PARTY_CUP',false,8,60,'normal',true,false,10,3);g.selectUser(b.profile.userId);g.joinOnlineRoomByCode(r.roomCode);g.selectUser(a.profile.userId);g.startRoom(r.id);assert.equal(r.cup.round,1);
 g.selectUser(c.profile.userId);assert.throws(()=>g.joinOnlineRoomByCode(r.roomCode));g.selectUser(a.profile.userId);r.status='FINISHED';r.winnerId=a.profile.userId;g.roomInfo(r.id);assert.throws(()=>g.startRoom(r.id));
 r.arcade.players[a.profile.userId].claimed=true;r.arcade.players[b.profile.userId].claimed=true;g.startRoom(r.id);assert.equal(r.cup.round,2);assert.equal(r.cup.history.length,1);assert.throws(()=>g.getPartyRanking('BAD','GLOBAL','score'));
});
