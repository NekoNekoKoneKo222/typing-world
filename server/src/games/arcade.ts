// Authoritative short multiplayer games; room lifetime is intentionally in memory.
import {initParty,partyTick,partyWord,accountCup} from './party.js';
import {randomInt,randomUUID} from 'node:crypto';
import {isArcadeMode,isChaosMode,isCoopChaos,CHAOS_CONFIG} from '../../../shared/games/chaos.js';
import {initChaos,chaosWord,chaosAction,advanceChaos} from './chaos.js';
import type {ArcadeAction,OnlineRoomInfo,RoomParticipant,TypingQuestion} from '../../../shared/types/index.js';
import {RomajiTypingFSM} from '../../../shared/typing/romajiEngine.js';
export function isArcade(room:OnlineRoomInfo){return isArcadeMode(room.playMode);}
function alive(room:OnlineRoomInfo){return room.participants.filter(p=>!room.arcade!.players[p.id]?.eliminated);}
function finish(room:OnlineRoomInfo,winner?:RoomParticipant){room.status='FINISHED';room.winnerId=winner?.id;room.arcade!.event=winner?winner.displayName+' の勝利！':'試合終了';}
function nextHolder(room:OnlineRoomInfo,previous:string){const all=room.participants;const i=all.findIndex(p=>p.id===previous);return Array.from({length:all.length},(_,n)=>all[(i+1+n)%all.length]).find(p=>p.id!==previous&&!room.arcade!.players[p.id]?.eliminated);}
export function initArcade(room:OnlineRoomInfo,questions:TypingQuestion[],now=Date.now()){
 if(questions.length===0)throw Error('問題がありません。');
 room.matchStartedAt=now;room.matchQuestions=questions;room.status='PLAYING';delete room.winnerId;
 room.arcade={matchId:randomUUID(),endsAt:now+1000*(room.durationSec??(isChaosMode(room.playMode)?CHAOS_CONFIG[room.playMode].duration:room.playMode==='PARTY_BOMB'?120:90)),serverNow:now,event:room.playMode==='PARTY_BOMB'?'爆弾を持ったら単語を完成させよう！':'正確に入力してスキルを貯めよう！',players:{}};
 for(const p of room.participants){p.progress=0;p.score=0;if(!p.isBot)p.cpm=0;room.arcade.players[p.id]={wordIndex:0,keys:0,misses:0,charge:0,shield:false,eliminated:false,lastWordAt:now,claimed:false};}
 initParty(room,now);
 if(isChaosMode(room.playMode))initChaos(room,now);
 if(room.playMode==='PARTY_BOMB'){room.arcade.holderId=room.participants[Math.floor(Math.random()*room.participants.length)].id;room.arcade.fuseEndsAt=now+(room.arcade.party?.variant==='巨大爆弾'?18000:12000);if(room.arcade.party){room.arcade.party.bombType=room.arcade.party.variant;room.arcade.party.bombIds=[room.arcade.holderId!];if(room.arcade.party.variant==='分裂爆弾'&&room.participants.length>=4)room.arcade.party.bombIds.push(nextHolder(room,room.arcade.holderId!)!.id);}}
}
function completeWord(room:OnlineRoomInfo,p:RoomParticipant,keys:number,now:number,misses=0){
 const a=room.arcade!,s=a.players[p.id],before=p.score;if(!p.isBot&&room.playMode==='TYPING_GHOST'){s.intervals??=[];if(s.intervals.length<300)s.intervals.push(Math.max(50,now-s.lastWordAt));}s.wordIndex++;s.keys+=keys;s.lastWordAt=now;p.cpm=p.isBot?p.cpm:Math.min(1200,Math.round(s.keys*60000/Math.max(1000,now-room.matchStartedAt!)));
 if(isChaosMode(room.playMode)){chaosWord(room,p,now);partyWord(room,p,keys,misses,now,before);if(p.isBot&&a.party&&s.charge&&room.status==='PLAYING'){const available=Object.keys(CHAOS_CONFIG[room.playMode].actions) as ArcadeAction[];const preferred=['TYPING_HEIST','TREASURE_RACE'].includes(room.playMode)?'shield':(s.hp??100)<50&&available.includes('shield')?'shield':available[randomInt(Math.max(1,available.length))];if(preferred)try{chaosAction(room,p,preferred,now);}catch{/* skill may not meet resource requirement */}}accountCup(room);return;}
 p.score+=100;
 if(room.playMode==='CHAOS_RACE'){p.progress=Math.min(100,p.progress+(a.party?.variant==='高速道路'&&s.wordIndex%4===0?14:a.party?.variant==='障害物コース'&&s.wordIndex%4===0?4:a.party?.variant==='分岐コース'&&s.element===1?(s.wordIndex%3===0?18:5):8));if(s.wordIndex%3===0)s.charge=Math.min(2,s.charge+1);if(p.progress>=100)finish(room,p);}
 else if(a.holderId===p.id||a.party?.bombIds?.includes(p.id)){const next=nextHolder(room,p.id);if(next){if(a.party?.bombIds){let dest=next;for(let i=0;i<room.participants.length&&a.party.bombIds.includes(dest.id);i++)dest=nextHolder(room,dest.id)??dest;if(!a.party.bombIds.includes(dest.id))a.party.bombIds=a.party.bombIds.map(id=>id===p.id?dest.id:id);a.holderId=a.party.bombIds[0];}else a.holderId=next.id;a.event=p.displayName+' → '+next.displayName+' に爆弾をパス！';}}
 if(a.party&&room.playMode==='PARTY_BOMB'&&s.wordIndex%3===0)s.charge=Math.min(2,s.charge+1);partyWord(room,p,keys,misses,now,before);accountCup(room);
}
function explode(room:OnlineRoomInfo,now:number){
 const a=room.arcade!,holder=room.participants.find(p=>p.id===a.holderId);
 if(a.party?.bombType==='偽爆弾'){a.event='偽爆弾だった！ 次は本物';a.party.bombType='通常爆弾';a.fuseEndsAt=now+10000;return;}
 if(a.party?.bombIds?.length){for(const id of a.party.bombIds){const p=room.participants.find(p=>p.id===id);if(p){a.players[id].eliminated=true;p.progress=0;}}}
 if(holder){a.players[holder.id].eliminated=true;holder.progress=0;a.event=holder.displayName+' が脱落！';}
 const remaining=alive(room);if(remaining.length<=1){finish(room,remaining[0]);return;}
 a.holderId=nextHolder(room,holder?.id??'')?.id??remaining[0].id;a.fuseEndsAt=now+12000;if(a.party)a.party.bombIds=[a.holderId];
}
export function advanceArcade(room:OnlineRoomInfo,now=Date.now()){
 const a=room.arcade;if(!a||room.status!=='PLAYING'){accountCup(room);return;}a.serverNow=now;partyTick(room,now);
 if(room.playMode==='TYPING_GHOST'&&now>=a.endsAt){for(const p of room.participants.filter(p=>p.isBot&&p.ghostIntervals?.length)){const s=a.players[p.id];while(s.wordIndex<p.ghostIntervals!.length){const when=s.lastWordAt+p.ghostIntervals![s.wordIndex];if(when>a.endsAt)break;const q=room.matchQuestions![s.wordIndex%room.matchQuestions!.length];completeWord(room,p,new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji.length,when);}}}
 if(isChaosMode(room.playMode)){advanceChaos(room,now);if(room.status!=='PLAYING'){accountCup(room);return;}}
 if(room.playMode==='PARTY_BOMB'&&a.fuseEndsAt!==undefined&&now>=a.fuseEndsAt)explode(room,now);
 if(room.status!=='PLAYING'){accountCup(room);return;}
 if(now>=a.endsAt){const competitors=room.playMode==='PARTY_BOMB'?alive(room):room.participants;finish(room,[...competitors].sort((x,y)=>y.progress-x.progress||y.score-x.score||x.id.localeCompare(y.id))[0]);accountCup(room);return;}
 for(const p of room.participants.filter(p=>p.isBot)){
  const s=a.players[p.id];if(!s||s.eliminated)continue;
  if(room.playMode==='TYPING_GHOST'&&p.ghostIntervals?.length){let n=0;while(s.wordIndex<p.ghostIntervals.length&&n++<300){const when=s.lastWordAt+p.ghostIntervals[s.wordIndex];if(when>now)break;const q=room.matchQuestions![s.wordIndex%room.matchQuestions!.length];const len=new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji.length;completeWord(room,p,len,when);}continue;}
  const q=room.matchQuestions![s.wordIndex%room.matchQuestions!.length];
  const length=new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji.length;
  const wait=room.playMode==='TYPING_GHOST'?(p.ghostIntervals?.[s.wordIndex%p.ghostIntervals.length]??length*60000/Math.max(20,p.cpm)):Math.max(900,length*60000/Math.max(80,p.cpm)+300);
  if(now-s.lastWordAt>=wait){completeWord(room,p,length,now);if(room.status!=='PLAYING')break;}
 }
}
export function arcadeWord(room:OnlineRoomInfo,playerId:string,matchId:string,index:number,typed:string,now=Date.now()){
 advanceArcade(room,now);const a=room.arcade;if(!a||a.matchId!==matchId)throw Error('試合が更新されました。');
 if(room.status!=='PLAYING')return room;
 const p=room.participants.find(p=>p.id===playerId),s=a.players[playerId];if(!p||p.isBot||!s||s.eliminated)throw Error('入力できません。');
 // Retries are idempotent. Never accept a skipped question.
 if(index<s.wordIndex)return room;if(index!==s.wordIndex)throw Error('問題が同期されていません。');
 if(typeof typed!=='string'||! /^[a-z-]{1,180}$/.test(typed)||now-s.lastWordAt<typed.length*50)throw Error('入力速度または文字が不正です。');
 const q=room.matchQuestions![index%room.matchQuestions!.length];const fsm=new RomajiTypingFSM(q.reading);
 let hits=0,misses=0;
 for(const ch of typed){if(fsm.isComplete())throw Error('入力が長すぎます。');if(fsm.handleKey(ch).hit)hits++;else misses++;}
 if(!fsm.isComplete())throw Error('単語が未完成です。');
 s.misses=(s.misses??0)+misses;completeWord(room,p,hits,now,misses);return room;
}
export function arcadeAction(room:OnlineRoomInfo,playerId:string,matchId:string,action:ArcadeAction,now=Date.now()){
 advanceArcade(room,now);const a=room.arcade;
 if(!a||a.matchId!==matchId||room.status!=='PLAYING'||(!isChaosMode(room.playMode)&&room.playMode!=='CHAOS_RACE'&&!(room.enhanced&&room.playMode==='PARTY_BOMB')))throw Error('スキルを使用できません。');
 const p=room.participants.find(p=>p.id===playerId),s=a.players[playerId];
 if(!p||p.isBot||!s||s.eliminated||s.charge<1||!['boost','jam','shield'].includes(action))throw Error('スキルゲージが不足しています。');
 if(room.playMode==='PARTY_BOMB'&&room.enhanced){if(action!=='boost'||!a.party?.bombIds?.includes(p.id))throw Error('爆弾を持っている時だけ緊急パスできます。');const q=nextHolder(room,p.id);if(!q||a.party.bombIds.includes(q.id))throw Error('パスできる相手がいません。');s.charge--;a.party.bombIds=a.party.bombIds.map(id=>id===p.id?q.id:id);a.holderId=a.party.bombIds[0];a.event='緊急パス！';return room;}
 if(isChaosMode(room.playMode)){chaosAction(room,p,action,now);accountCup(room);return room;}
 if(action==='shield'&&s.shield)throw Error('シールドは既に有効です。');
 const target=room.participants.filter(x=>x.id!==p.id).sort((x,y)=>y.progress-x.progress)[0];if(action==='jam'&&!target)throw Error('対象がいません。');
 s.charge--;
 if(action==='boost'){if(a.party?.variant==='分岐コース')s.element=1;p.progress=Math.min(100,p.progress+(a.party?.rule==='DOUBLE'?24:12));a.event=p.displayName+' がブースト！';if(p.progress===100)finish(room,p);}
 if(action==='shield'){if(a.party?.variant==='分岐コース')s.element=0;s.shield=true;a.event=p.displayName+' がシールド展開！';}
 if(action==='jam'&&target){const t=a.players[target.id];if(t.shield){t.shield=false;a.event=target.displayName+' が妨害を防いだ！';}else{target.progress=Math.max(0,target.progress-(a.party?.rule==='DOUBLE'?20:10));a.event=p.displayName+' が '+target.displayName+' を妨害！';}}
 return room;
}
export function arcadeLeave(room:OnlineRoomInfo,id:string,now=Date.now()){
 const a=room.arcade;if(!a||room.status!=='PLAYING')return;
 if(a.players[id])a.players[id].eliminated=true;
 if(a.party?.bombIds?.includes(id))a.party.bombIds=a.party.bombIds.filter(x=>x!==id);
 if(a.holderId===id){a.holderId=a.party?.bombIds?.[0]??nextHolder(room,id)?.id;a.fuseEndsAt=now+12000;if(a.party&&a.holderId&&!a.party.bombIds?.length)a.party.bombIds=[a.holderId];}
 const remaining=alive(room);if(room.playMode==='WORD_CONQUEST'){const teams=new Set(remaining.map(p=>a.players[p.id].teamId));if(teams.size===1){a.winningTeam=remaining.length?a.players[remaining[0].id].teamId:undefined;finish(room,remaining[0]);}return;}
 if(!isCoopChaos(room.playMode)&&remaining.length<=1)finish(room,remaining[0]);
}
