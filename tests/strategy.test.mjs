import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameService} from '../server-build/server/src/gameService.js';
import {SaveHistory} from '../server-build/server/src/saveHistory.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {statsForLoot,emptyLoot} from '../server-build/shared/loot/gear.js';
import {createAdventure,performAdventureAction} from '../server-build/server/src/games/adventure.js';
import {RomajiTypingFSM} from '../server-build/shared/typing/romajiEngine.js';
import {initArcade,arcadeWord,arcadeAction,advanceArcade} from '../server-build/server/src/games/arcade.js';
import {chaosQuestions} from '../server-build/server/src/games/chaos.js';
import {arcadeWon} from '../server-build/shared/games/chaos.js';

test('duplicate names, account IDs, teacher class permissions and per-player recovery',async()=>{
 const g=new GameService();g.bootstrapOwner('test-only-password-123456789');
 const owner=await g.login('TW-OWNER-01','test-only-password-123456789');
 const own=await g.registerWithClass('','ねこ先生');await assert.rejects(()=>g.registerWithClass('','ねこ先生'));
 const student=await g.registerWithClass('','生徒Ａ');await assert.rejects(()=>g.registerWithClass('','生徒A'));
 const other=await g.registerWithClass('','別生徒');
 g.selectUser(owner.profile.userId);g.updateUserRole(own.profile.userId,'TEACHER');const cls=g.createClass('管理組','学校');g.assignStudent(other.accountCode,cls.id);
 g.selectUser(own.profile.userId);const teacher=g.createClass('先生組','学校');
 assert.throws(()=>g.assignStudent(other.accountCode,teacher.id));
 g.assignStudent(student.accountCode,teacher.id);assert.equal(g.getClassMembers(teacher.id)[0].userId,student.profile.userId);
 g.selectUser(student.profile.userId);assert.throws(()=>g.changeDisplayName('別生徒'));assert.throws(()=>g.assignStudent(other.accountCode,teacher.id));
 assert.throws(()=>g.backupTarget(other.accountCode));
 const directory=await mkdtemp(path.join(tmpdir(),'tw-history-'));
 try{
 const h=new SaveHistory(null,path.join(directory,'history.json'));await h.init();
 const old=structuredClone(g.dump());await h.archive(old,null);
 g.getActiveUser().profile.level=10;g.getActiveUser().profile.coins=700;g.getWorldProgress().loot.shards=72;
 await h.archive(structuredClone(g.dump()),old);
 g.selectUser(owner.profile.userId);const id=g.backupTarget(student.accountCode);const rows=await h.list(id);assert.equal(rows.length,2);
 const best=rows.find(r=>r.level===10);const payload=await h.get(id,best.id);
 await assert.rejects(()=>h.get(other.profile.userId,best.id));
 g.selectUser(student.profile.userId);g.getWorldProgress().loot.shards=0;g.getActiveUser().profile.level=3;g.changeDisplayName('生徒改名');
 g.selectUser(owner.profile.userId);g.restorePlayerProgress(id,payload);
 g.selectUser(student.profile.userId);assert.equal(g.getActiveUser().profile.level,10);assert.equal(g.getActiveUser().profile.displayName,'生徒改名');assert.equal(g.getActiveUser().profile.classId,teacher.id);assert.equal(g.getWorldProgress().loot.shards,72);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('jobs, charge and new adventure modes',()=>{
 const base=emptyLoot();base.job='knight';base.element='earth';const s=statsForLoot(base);assert.ok(s.defense>=6);
 const r=createAdventure('START_TOWN','bossrush',s,1000,'NORMAL');assert.equal(r.rooms,10);assert.equal(r.isBoss,true);
 const t=createAdventure('START_TOWN','tamer',s,1000,'EASY');assert.ok(t.enemies[0].kind);
 const a=createAdventure('START_TOWN','abyss',s,1000,'IMPOSSIBLE');assert.equal(a.enemies.length,4);
 const n=createAdventure('START_TOWN','hunt',s,1000,'NORMAL');
 const keys=new RomajiTypingFSM(n.questions.charge.reading).getDisplayState().remainingRomaji;performAdventureAction(n,n.turn,'charge',keys,2500);assert.equal(n.chargeCount,1);
});
function room(mode,deck){const r={playMode:mode,status:'WAITING',participants:['a','b'].map(id=>({id,displayName:id,isBot:false,progress:0,score:0,cpm:0,cardDeck:deck}))};initArcade(r,chaosQuestions(mode),1000);return r;}
function word(r,id,now){const a=r.arcade,s=a.players[id];const keys=new RomajiTypingFSM(r.matchQuestions[s.wordIndex%r.matchQuestions.length].reading).getDisplayState().remainingRomaji;arcadeWord(r,id,a.matchId,s.wordIndex,keys,now);}
test('card deck, tower, production, shooter, ghost and conquest',()=>{
 const card=room('WORD_CARD',['boost','boost','jam']);for(let i=0;i<3;i++)word(card,'a',2000+i*1000);assert.throws(()=>arcadeAction(card,'a',card.arcade.matchId,'shield',4500));arcadeAction(card,'a',card.arcade.matchId,'boost',4500);assert.ok(card.arcade.players.b.hp<80);
 const tower=room('TYPING_TOWER');assert.equal(tower.arcade.team.stages,3);word(tower,'a',2000);assert.equal(tower.arcade.team.progress,1);
 const factory=room('TYPING_FACTORY');word(factory,'a',2000);word(factory,'a',3000);assert.equal(factory.arcade.team.progress,0);word(factory,'a',4000);assert.equal(factory.arcade.team.progress,1);
 const shooter=room('TYPING_SHOOTER');advanceArcade(shooter,6000);assert.ok(shooter.arcade.team.hp<100);
 const ghost=room('TYPING_GHOST');word(ghost,'a',2000);advanceArcade(ghost,ghost.arcade.endsAt);assert.equal(ghost.winnerId,'a');
 const c=room('WORD_CONQUEST');word(c,'a',2000);word(c,'a',3000);advanceArcade(c,c.arcade.endsAt);assert.equal(c.arcade.winningTeam,0);assert.ok(arcadeWon(c,'a'));assert.ok(!arcadeWon(c,'b'));
});
