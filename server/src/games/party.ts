import {randomInt} from 'node:crypto';
import {PARTY_RULES,PARTY_MODES,partyLevel,partyRewardId,PARTY_MILESTONES,partySeason,type PartyRule} from '../../../shared/games/party.js';
import {isCoopChaos,arcadeWon} from '../../../shared/games/chaos.js';
import type {OnlineRoomInfo,RoomPlayMode,RoomParticipant,PlayerWorldProgress,ArcadePlayer} from '../../../shared/types/index.js';
export const NEW_MODES=['TYPING_HEIST','TYPING_DISASTER','TYPING_ALCHEMY','MONSTER_ARENA','TYPING_ERROR','TYPING_WAR'];
const pick=<T>(list:readonly T[])=>list[randomInt(list.length)];
export function initParty(r:OnlineRoomInfo,now:number){
 if(!r.enhanced&&!NEW_MODES.includes(r.playMode))return;
 const variant=r.playMode==='PARTY_BOMB'?pick(['巨大爆弾','偽爆弾','分裂爆弾']):r.playMode==='CHAOS_RACE'?pick(['高速道路','障害物コース','分岐コース']):r.playMode==='TYPING_ESCAPE'?pick(['地下迷宮','氷の城','古代遺跡']):r.playMode==='TYPING_DISASTER'?'隕石':'通常';
 const rule=r.randomRules||r.playMode==='TYPING_ERROR'?pick(PARTY_RULES):undefined;
 r.arcade!.party={rule,rotate:rule==='CHAOS'||r.playMode==='TYPING_ERROR',nextRuleAt:now+15000,variant,nextEventAt:now+8000,eventIndex:0,enemyHp:[1,2,1,2],fort:[0,0,0,0,0],bossParts:[48,60,72],resource:0,orders:0,lastTick:now};
}
export function partyTick(r:OnlineRoomInfo,now:number){
 const x=r.arcade?.party;if(!x)return;
 if(x.rotate&&now>=x.nextRuleAt){x.rule=pick(PARTY_RULES);x.nextRuleAt=now+15000;r.arcade!.event='ルール変更：'+x.rule;} 
 if(x.rule==='REVENGE'&&now>=x.nextRuleAt){const low=r.participants.filter(p=>!r.arcade!.players[p.id].eliminated).sort((a,b)=>a.score-b.score)[0];if(low){const s=r.arcade!.players[low.id];s.charge=Math.min(2,s.charge+1);}x.nextRuleAt=now+15000;}
}
export function partyWord(r:OnlineRoomInfo,p:RoomParticipant,keys:number,misses:number,now:number,scoreBefore:number){
 const a=r.arcade!,s=a.players[p.id],x=a.party;if(!x)return;
 s.combo=misses?0:(s.combo??0)+1;s.bestCombo=Math.max(s.bestCombo??0,s.combo); 
 const gain=Math.max(0,p.score-scoreBefore);
 if(x.rule==='PERFECT'&&!misses)p.score+=gain;
 if(x.rule==='FINAL_RUSH'&&a.endsAt-now<=15000)p.score+=gain;
 if(x.rule==='ONE_MISS'&&misses){if(s.shield)s.shield=false;else p.score=Math.max(0,p.score-100);}
 if(x.rule==='SHORT_WORD'&&keys<=5)p.score+=50;
 if(x.rule==='OVERHEAT'&&s.combo>0&&s.combo%3===0)s.charge=Math.min(2,s.charge+1);
 if(x.rule==='RANDOM_SKILL'&&s.wordIndex%4===0){if(randomInt(2)===0)s.shield=true;else s.charge=Math.min(2,s.charge+1);}
}
export const CUP_POOL:RoomPlayMode[]=['PARTY_BOMB','CHAOS_RACE','SPELL_DUEL','TREASURE_RACE','WORD_CARD','TYPING_HEIST','TYPING_DISASTER','TYPING_ERROR','TYPING_WAR'];
export function nextCupMode(r:OnlineRoomInfo){const last=r.cup?.history.at(-1)?.mode;return pick(CUP_POOL.filter(x=>x!==last));}
export function accountCup(r:OnlineRoomInfo){
 const cup=r.cup,a=r.arcade;if(!cup||!a||r.status!=='FINISHED'||cup.accountedMatch===a.matchId)return;
 const ranked=[...r.participants].sort((x,y)=>Number(y.id===r.winnerId)-Number(x.id===r.winnerId)||Number(a.players[x.id]?.eliminated)-Number(a.players[y.id]?.eliminated)||y.score-x.score||y.progress-x.progress);
 const points:Record<string,number>={};for(const [i,p] of ranked.entries()){const value=(ranked.length-i)*(cup.round===cup.total?2:1);points[p.id]=value;cup.scores[p.id]=(cup.scores[p.id]??0)+value;}
 cup.history.push({mode:r.playMode,winnerId:r.winnerId,points});cup.accountedMatch=a.matchId;cup.finished=cup.round===cup.total;
}
export function recordMastery(prog:PlayerWorldProgress,mode:RoomPlayMode,player:RoomParticipant,s:ArcadePlayer,won:boolean,now=Date.now()){
 if(s.keys===0)return [];
 const all=prog.partyMastery??={};const season=partySeason(now);const m=all[mode]??={xp:0,matches:0,wins:0,streak:0,bestStreak:0,bestScore:0,perfect:0,season,seasonWins:0};
 if(m.season!==season){m.season=season;m.seasonWins=0;}
 m.matches++;m.wins+=Number(won);m.seasonWins+=Number(won);m.streak=won?m.streak+1:0;m.bestStreak=Math.max(m.bestStreak,m.streak);m.bestScore=Math.max(m.bestScore,player.score);
 const perfect=(s.misses??0)===0&&s.keys>=20;if(perfect)m.perfect++;
 m.xp=Math.min(180000,m.xp+15+Math.min(100,Math.floor(s.keys/3))+Number(won)*20+Number(perfect)*15);
 if(mode==='TYPING_GHOST'&&s.intervals?.length&&(!m.ghost||player.cpm>=m.ghost.cpm))m.ghost={intervals:s.intervals.slice(0,300),cpm:player.cpm};
 const rewards=PARTY_MILESTONES.filter(l=>partyLevel(m.xp)>=l).map(l=>partyRewardId(mode,l));const achievements=prog.partyAchievements??=[];for(const [flag,ok] of [['無傷の達人',perfect&&won],['勝利の連鎖',m.bestStreak>=5],['百戦錬磨',m.matches>=100],['月間チャレンジャー',m.seasonWins>=10]] as const){if(ok&&!achievements.includes(flag))achievements.push(flag);}
 if(m.seasonWins>=10)rewards.push('party-season-'+season);
 const added=rewards.filter(id=>!prog.ownedCosmetics.includes(id));prog.ownedCosmetics.push(...added);return added;
}
