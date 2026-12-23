import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import net from 'node:net';
const dir=await mkdtemp(path.join(tmpdir(),'tw-test-'));
const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const base=`http://127.0.0.1:${port}`;
const password='TestOnly-Owner-Password!';
const env={...process.env,NODE_ENV:'development',DATABASE_URL:'',AUTH_SECRET:'local-test-secret-0000000000000000000',OWNER_PASSWORD:password,LOCAL_DATA_FILE:path.join(dir,'world.json'),PORT:String(port)};
let child;
async function start(){child=spawn(process.execPath,['server-build/server/src/index.js'],{env,stdio:'inherit'});for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok)return;}catch{}await new Promise(r=>setTimeout(r,50));}throw Error('server startup failed');}
async function stop(){if(!child||child.exitCode!==null)return;await new Promise(r=>{child.once('exit',r);child.kill();});}
async function rpc(method,args=[],token=''){const r=await fetch(base+'/api/game',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({method,args})});return {status:r.status,cookie:r.headers.get('set-cookie'),...await r.json()};}
test('auth, registration, roles, race, saving and restart',async()=>{try{
 await start();
 assert.equal((await fetch(base+'/')).status,200);const js=await fetch(base+'/dist/src/main.js');assert.equal(js.status,200);assert.ok(js.headers.get('etag'));assert.equal((await fetch(base+'/dist/src/main.js',{headers:{'If-None-Match':js.headers.get('etag')}})).status,304);const range=await fetch(base+'/assets/audio/key_ok.wav',{headers:{Range:'bytes=0-31'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,32);assert.equal((await fetch(base+'/assets/audio/key_ok.wav')).status,200);
 assert.equal((await fetch(base+'/assets/%2e%2e%2fserver-build/server/src/index.js')).status,404);
 assert.equal((await rpc('snapshot')).status,401);assert.equal((await rpc('login',['TW-OWNER-01','wrong'])).status,400);
 const owner=await rpc('login',['TW-OWNER-01',password]);assert.equal(owner.status,200);assert.equal(owner.snapshot.classes.length,0);assert.equal(owner.snapshot.rankings['GLOBAL:CPM'].length,0);assert.equal(owner.snapshot.rooms.length,0);assert.ok(owner.snapshot.questions.length>=160);assert.ok(owner.snapshot.questions.some(q=>q.category==='GEOGRAPHY'));assert.match(owner.cookie,/HttpOnly/);assert.match(owner.cookie,/Max-Age=604800/);
 const cookie=owner.cookie.split(';')[0];const cookieRpc=async(method)=>fetch(base+'/api/game',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({method,args:[]})});assert.equal((await cookieRpc('snapshot')).status,200);assert.match((await cookieRpc('logout')).headers.get('set-cookie'),/Max-Age=0/);
 const token=owner.result.token;const cls=await rpc('createClass',['テスト組','学校'],token);assert.equal(cls.status,200);
 const a=await rpc('registerWithClass',[cls.result.classCode,'プレイヤー甲']);const b=await rpc('registerWithClass',[cls.result.classCode,'プレイヤー乙']);assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(a.result.generatedPassword.length,18);assert.equal(a.snapshot.user.role,'PLAYER');assert.equal(a.snapshot.classes.length,0);assert.equal((await rpc('createClass',['不正クラス',''],a.result.token)).status,400);assert.equal((await rpc('updateUserRole',[a.result.profile.userId,'OWNER'],a.result.token)).status,400);
 assert.equal((await rpc('buyOrEquipCosmetic',['pet_nuko'],a.result.token)).status,400);assert.equal((await rpc('giftCosmetic',[a.result.accountCode,'pet_nuko'],b.result.token)).status,400);assert.equal((await rpc('giftCosmetic',[a.result.accountCode,'pet_nuko'],token)).status,200);assert.equal((await rpc('giftCosmetic',[a.result.accountCode,'title_developer_auth'],token)).status,200);const eq=await rpc('buyOrEquipCosmetic',['pet_nuko'],a.result.token);assert.equal(eq.status,200);assert.equal(eq.snapshot.user.profile.petId,'pet_nuko');const title=await rpc('buyOrEquipCosmetic',['title_developer_auth'],a.result.token);assert.equal(title.snapshot.user.profile.title,'権限あり開発者');assert.equal(title.snapshot.user.role,'PLAYER');
 const room=await rpc('createOnlineRoom',['テスト対戦','VERSUS_RACE',true,8],a.result.token);assert.equal(room.status,200);const joined=await rpc('joinOnlineRoomByCode',[room.result.roomCode],b.result.token);assert.equal(joined.result.participants.length,2);const match=await rpc('startRoom',[room.result.id],a.result.token);assert.equal(match.result.status,'PLAYING');const guest=await rpc('roomInfo',[room.result.id],b.result.token);assert.deepEqual(guest.result.matchQuestions,match.result.matchQuestions);const slim=await fetch(base+'/api/game',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+b.result.token},body:JSON.stringify({method:'roomInfo',args:[room.result.id],compact:true})}).then(r=>r.json());assert.equal(slim.snapshot,undefined);assert.equal(slim.result.id,room.result.id);assert.equal((await rpc('updateRoomProgress',[room.result.id,100,500,200],a.result.token)).status,400);await new Promise(r=>setTimeout(r,3100));const win=await rpc('updateRoomProgress',[room.result.id,100,500,200],a.result.token);assert.equal(win.result.winnerId,a.result.profile.userId);assert.equal((await rpc('roomInfo',[room.result.id],b.result.token)).result.status,'FINISHED');
 assert.equal((await rpc('submitTrainingSession',[{mode:'WORD',durationMs:30000,totalKeystrokes:1,correctKeystrokes:40,missKeystrokes:2,completedWords:3,maxCombo:20,weakKeys:{},weakWords:{},questionIds:[]}],a.result.token)).status,400);
 const score=await rpc('submitTrainingSession',[{mode:'WORD',durationMs:30000,totalKeystrokes:42,correctKeystrokes:40,missKeystrokes:2,completedWords:3,maxCombo:20,weakKeys:{a:2},weakWords:{},questionIds:['q-01','q-02','q-03']}],a.result.token);assert.equal(score.status,200);assert.equal(score.snapshot.user.stats.bestCpm,80);assert.equal(score.snapshot.user.stats.recentSessions[0].accuracy,95.2);const grades=await rpc('snapshot',[],token);const student=grades.snapshot.members[cls.result.id].find(m=>m.userId===a.result.profile.userId);assert.equal(student.recentSessions[0].cpm,80);assert.equal(student.totalPracticeSec,30);assert.equal((await rpc('snapshot',[],a.result.token)).snapshot.classes.length,0);

 const independent=await rpc('registerWithClass',['','個人プレイヤー']);assert.equal(independent.status,200);assert.equal(independent.result.generatedPassword.length,18);assert.equal((await rpc('login',[independent.result.accountCode,independent.result.generatedPassword])).status,200);
 assert.equal((await rpc('changeDisplayName',['<script>'],independent.result.token)).status,400);
 const renamed=await rpc('changeDisplayName',['改名プレイヤー'],independent.result.token);assert.equal(renamed.status,200);assert.equal(renamed.result.displayName,'改名プレイヤー');assert.equal(renamed.result.userId,independent.result.profile.userId);assert.equal(renamed.result.accountCode,independent.result.accountCode);
 assert.equal((await rpc('requestGlobalReload',[],independent.result.token)).status,400);
 const playing=await rpc('createOnlineRoom',['メンテ前ルーム','VERSUS_RACE',true,8],a.result.token);assert.equal(playing.status,200);
 assert.equal((await rpc('setMaintenance',[true,'テストメンテ'],a.result.token)).status,400);
 assert.equal((await rpc('setMaintenance',[true,'テストメンテ'],token)).status,200);
 const state=await fetch(base+'/api/maintenance');assert.equal(state.headers.get('cache-control'),'no-store');assert.deepEqual(await state.json(),{enabled:true,message:'テストメンテ',reloadRevision:'initial'});
 for(const method of ['submitTrainingSession','submitGameCenterSession','submitPartyOrEventSession','completeAdventureEncounter','completeLifeActivity','createOnlineRoom','joinOnlineRoomByCode','startRoom','finishRoom','updateRoomProgress','roomInfo','claimQuest','buyOrEquipCosmetic','upgradeTownBuilding','favoritePet','submitArcadeWord','useArcadeSkill','claimArcadeResult','removeBotFromRoom','setRoomBotFill','startAdventure','adventureInfo','adventureAction','adventureRoom','claimAdventureLoot','gearAction']){
   const blocked=await rpc(method,[],a.result.token);assert.equal(blocked.status,503,method);assert.equal(blocked.code,'MAINTENANCE');
 }
 assert.equal((await rpc('createOnlineRoom',[],token)).status,503);
 assert.equal((await rpc('snapshot',[],a.result.token)).snapshot.rooms.length,0);
 assert.equal((await rpc('login',[a.result.accountCode,a.result.generatedPassword])).status,200);
 assert.equal((await rpc('setMaintenance',[false,''],a.result.token)).status,400);
 const reload=await rpc('requestGlobalReload',[],token);assert.equal(reload.status,200);assert.notEqual(reload.result,'initial');assert.equal((await fetch(base+'/api/maintenance').then(r=>r.json())).reloadRevision,reload.result);
 await stop();await start();const restarted=await fetch(base+'/api/maintenance').then(r=>r.json());assert.equal(restarted.enabled,true);assert.equal(restarted.reloadRevision,reload.result);
 const renamedLogin=await rpc('login',[independent.result.accountCode,independent.result.generatedPassword]);assert.equal(renamedLogin.result.profile.displayName,'改名プレイヤー');
 assert.equal((await rpc('setMaintenance',[false,''],token)).status,200);
 assert.equal((await fetch(base+'/api/maintenance').then(r=>r.json())).enabled,false);
 assert.equal((await rpc('createOnlineRoom',['解除後ルーム','VERSUS_RACE',true,8],a.result.token)).status,200);
 const raw=await readFile(env.LOCAL_DATA_FILE,'utf8');assert.ok(!raw.includes(a.result.generatedPassword));assert.ok(!raw.includes(password));assert.ok(raw.includes('scrypt:'));
 await stop();await start();assert.equal((await cookieRpc('snapshot')).status,200);const back=await rpc('login',[a.result.accountCode,a.result.generatedPassword]);assert.equal(back.status,200);assert.equal(back.snapshot.user.stats.bestCpm,80);assert.equal(back.snapshot.user.stats.recentSessions[0].accuracy,95.2);assert.equal(back.snapshot.rankings['GLOBAL:CPM'][0].displayName,'プレイヤー甲');
 const bomb=await rpc('createOnlineRoom',['爆弾テスト','PARTY_BOMB',true,8],a.result.token);assert.equal(bomb.status,200);
 assert.equal((await rpc('setRoomBotFill',[bomb.result.id,false],a.result.token)).result.botFill,false);
 assert.equal((await rpc('startRoom',[bomb.result.id],a.result.token)).status,400);
 assert.equal((await rpc('joinOnlineRoomByCode',[bomb.result.roomCode],b.result.token)).status,200);
 const game=await rpc('startRoom',[bomb.result.id],a.result.token);assert.equal(game.status,200);assert.ok(game.result.arcade.matchId);
 const mid=game.result.arcade.matchId;assert.equal((await rpc('updateRoomProgress',[bomb.result.id,100,500,200],a.result.token)).status,400);
 assert.equal((await rpc('claimArcadeResult',[bomb.result.id,mid],a.result.token)).status,400);
 const {RomajiTypingFSM}=await import('../server-build/shared/typing/romajiEngine.js');
 const typed=new RomajiTypingFSM(game.result.matchQuestions[0].reading).getDisplayState().remainingRomaji;
 await new Promise(r=>setTimeout(r,typed.length*50+120));
 const word=await rpc('submitArcadeWord',[bomb.result.id,mid,0,typed],a.result.token);assert.equal(word.status,200);assert.equal(word.result.arcade.players[a.result.profile.userId].wordIndex,1);
 assert.equal((await rpc('leaveRoom',[bomb.result.id],b.result.token)).status,200);
 const claim=await rpc('claimArcadeResult',[bomb.result.id,mid],a.result.token);assert.equal(claim.status,200);assert.ok(claim.result.coins>0);
 assert.equal((await rpc('claimArcadeResult',[bomb.result.id,mid],a.result.token)).status,400);
 const chaos=await rpc('createOnlineRoom',['カオス','CHAOS_RACE',false,8],b.result.token);assert.equal(chaos.status,200);
 const bot=await rpc('addBotToRoom',[chaos.result.id],b.result.token);assert.equal(bot.status,200);
 const botId=bot.result.participants.find(p=>p.isBot).id;
 assert.equal((await rpc('removeBotFromRoom',[chaos.result.id,botId],b.result.token)).result.participants.length,1);
 assert.equal((await rpc('startRoom',[chaos.result.id],b.result.token)).result.participants.length,2);

 const uid=a.result.token,other=b.result.token;
 assert.equal((await rpc('completeAdventureEncounter',['START_TOWN',true,100,100],uid)).status,400);
 let adv=await rpc('startAdventure',['START_TOWN','hunt'],uid);assert.equal(adv.status,200);
 assert.equal((await rpc('claimAdventureLoot',[adv.result.id],uid)).status,400);
 assert.equal((await rpc('adventureInfo',[adv.result.id],other)).status,400);
 for(let i=0;adv.result.phase==='fight'&&i<5;i++){
   const state=adv.result;const keys=new RomajiTypingFSM(state.questions.heavy.reading).getDisplayState().remainingRomaji;
   await new Promise(r=>setTimeout(r,keys.length*50+100));
   adv=await rpc('adventureAction',[state.id,state.turn,'heavy',keys],uid);assert.equal(adv.status,200,adv.error);
 }
 assert.equal(adv.result.phase,'won');
 const receipt=await rpc('claimAdventureLoot',[adv.result.id],uid);assert.equal(receipt.status,200,receipt.error);assert.ok(receipt.result.items.length);
 const duplicate=await rpc('claimAdventureLoot',[adv.result.id],uid);assert.deepEqual(duplicate.result,receipt.result);assert.equal(duplicate.snapshot.user.profile.coins,receipt.snapshot.user.profile.coins);
 const item=receipt.result.items[0];assert.equal((await rpc('gearAction',['equip',item.id],uid)).status,200);assert.equal((await rpc('gearAction',['salvage',item.id],uid)).status,400);
 assert.equal((await rpc('gearAction',['lock',item.id],uid)).status,200);
 await stop();await start();const gear=await rpc('snapshot',[],uid);assert.equal(gear.snapshot.progress.loot.equipped[item.slot],item.id);assert.equal(gear.snapshot.progress.loot.items.find(x=>x.id===item.id).locked,true);
 assert.equal((await rpc('setSchoolMode',[true],token)).status,200);assert.equal((await rpc('startAdventure',['START_TOWN','hunt'],uid)).status,400);
 assert.equal((await rpc('setSchoolMode',[false],token)).status,200);


 // Custom multiplayer settings and authoritative shared team state through the actual HTTP API.
 const escape=await rpc('createOnlineRoom',['脱出テスト','TYPING_ESCAPE',false,2,60,'easy'],uid);
 assert.equal(escape.status,200);assert.equal(escape.result.durationSec,60);assert.equal(escape.result.difficulty,'easy');
 assert.equal((await rpc('joinOnlineRoomByCode',[escape.result.roomCode],other)).status,200);
 const esc=await rpc('startRoom',[escape.result.id],uid);assert.equal(esc.status,200);
 const em=esc.result.arcade.matchId;
 const ew=new RomajiTypingFSM(esc.result.matchQuestions[0].reading).getDisplayState().remainingRomaji;
 await new Promise(r=>setTimeout(r,ew.length*50+150));
 const hit=await rpc('submitArcadeWord',[escape.result.id,em,0,ew],uid);assert.equal(hit.status,200);assert.equal(hit.result.arcade.team.progress,1);
 const peer=await rpc('roomInfo',[escape.result.id],other);assert.equal(peer.result.arcade.team.progress,1);
 const repeated=await rpc('submitArcadeWord',[escape.result.id,em,0,ew],uid);assert.equal(repeated.status,200);assert.equal(repeated.result.arcade.team.progress,1);
 assert.equal((await rpc('claimArcadeResult',[escape.result.id,em],other)).status,400);

 assert.equal((await rpc('startAdventure',['START_TOWN','hunt','IMPOSSIBLE'],uid)).status,400);
 assert.equal((await rpc('startAdventure',['START_TOWN','secret'],uid)).status,400);
 for(let i=0;i<2;i++){
  const room=await rpc('createOnlineRoom',['連勝テスト','PARTY_BOMB',false,2],uid);
  assert.equal((await rpc('joinOnlineRoomByCode',[room.result.roomCode],other)).status,200);
  const m=await rpc('startRoom',[room.result.id],uid);assert.equal(m.status,200);
  const keys=new RomajiTypingFSM(m.result.matchQuestions[0].reading).getDisplayState().remainingRomaji;
  await new Promise(r=>setTimeout(r,keys.length*50+120));
  const w=await rpc('submitArcadeWord',[room.result.id,m.result.arcade.matchId,0,keys],uid);assert.equal(w.status,200);
  assert.equal((await rpc('leaveRoom',[room.result.id],other)).status,200);
  const claim=await rpc('claimArcadeResult',[room.result.id,m.result.arcade.matchId],uid);assert.equal(claim.status,200);
 }
 await stop();await start();
 const tickets=await rpc('snapshot',[],uid);assert.equal(tickets.snapshot.progress.loot.secretTickets,1);
 const hidden=await rpc('startAdventure',['START_TOWN','secret','NORMAL'],uid);assert.equal(hidden.status,200);assert.equal(hidden.result.enemies.length,3);
 await stop();await start();const spent=await rpc('snapshot',[],uid);assert.equal(spent.snapshot.progress.loot.secretTickets,0);

 }finally{await stop();await rm(dir,{recursive:true,force:true});}});
