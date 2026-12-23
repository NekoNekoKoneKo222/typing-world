import {randomInt} from 'node:crypto';
import {CHAOS_CONFIG,isChaosMode,isCoopChaos,type ChaosMode} from '../../../shared/games/chaos.js';
import type {ArcadeAction,OnlineRoomInfo,RoomParticipant,TypingQuestion} from '../../../shared/types/index.js';
const alive=(r:OnlineRoomInfo)=>r.participants.filter(p=>!r.arcade!.players[p.id]?.eliminated);
const difficulty=(r:OnlineRoomInfo)=>r.difficulty==='easy'?.8:r.difficulty==='hard'?1.25:1;
export function chaosQuestions(mode:ChaosMode):TypingQuestion[]|null{
 // Each consecutive group of three is a full recipe. All clients receive the same server-selected questions.
 const recipes=[
  ['たまご','やく','もりつけ'],['やさい','きる','おさら'],['さかな','にる','ソース'],
  ['とりにく','やく','できあがり'],['じゃがいも','まぜる','もりつけ'],['きのこ','いためる','おさら'],
  ['ごはん','まぜる','できあがり'],['たまねぎ','きる','ソース'],['こむぎこ','こねる','もりつけ']
 ];
 const pools:Partial<Record<ChaosMode,string[]>>={
  TYPING_ESCAPE:['かぎ','とびら','かいじょ','ろうそく','ひみつ','ぬけみち','だっしゅ','かくれる','わな','くらやみ'],
  SPELL_DUEL:['ほのお','こおり','いなずま','ひかり','かぜ','まほう','やみ','ほし','いし','みず'],
  TYPING_DEFENSE:['たいほう','とりで','いし','たて','ひのや','てき','しゅうり','まもれ','ほうだん','かべ'],
  TREASURE_RACE:['きんか','ぎんか','ほうせき','こはく','しんじゅ','たから','きせき','かぎ','こぶくろ','おうかん'],
  WORLD_RAID:['ほのお','りゅう','やいば','まほう','つるぎ','たて','ひかり','せいれい','こおり','いなずま'],
  COOP_DUNGEON:['かぎ','つるぎ','たて','まほう','てき','ほうせき','とびら','こおり','りゅう','かいふく'],
 };
 const words=mode==='CHAOS_COOKING'?recipes.flat():pools[mode];if(!words)return null;
 return words.map((word,i)=>({id:'chaos-'+mode+'-'+i,display:mode==='CHAOS_COOKING'?['食材：','調理：','提供：'][i%3]+word:word,reading:word.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60)),category:'RPG',difficulty:1}));
}
export function initChaos(r:OnlineRoomInfo,now:number){
 const mode=r.playMode;if(!isChaosMode(mode))return;const a=r.arcade!;
 a.event=CHAOS_CONFIG[mode].description;
 for(const s of Object.values(a.players)){s.hp=100;s.damage=0;}
 if(mode==='SPELL_DUEL')for(const p of r.participants)p.progress=100;
 if(!isCoopChaos(mode))return;
 const n=r.participants.length,d=difficulty(r),timeScale=(r.durationSec??CHAOS_CONFIG[mode].duration)/CHAOS_CONFIG[mode].duration;
 const stages=mode==='TYPING_ESCAPE'||mode==='TYPING_DEFENSE'||mode==='COOP_DUNGEON'?3:1;
 const base=mode==='TYPING_ESCAPE'?3*n:mode==='TYPING_DEFENSE'?4*n:mode==='CHAOS_COOKING'?3*n:mode==='COOP_DUNGEON'?5*n:175*n;
 a.team={progress:0,target:Math.max(1,Math.ceil(base*d*Math.max(.6,timeScale))),hp:100,maxHp:100,stage:1,stages,nextHazardAt:now+10000,upgrades:0,cleared:false};
}
function winTeam(r:OnlineRoomInfo,cleared:boolean,msg:string){r.status='FINISHED';delete r.winnerId;r.arcade!.team!.cleared=cleared;r.arcade!.event=msg;}
function stageProgress(r:OnlineRoomInfo,value:number,now:number){
 const a=r.arcade!,t=a.team!;t.progress=Math.min(t.target,t.progress+value);
 if(t.progress<t.target)return;
 if(t.stage>=t.stages){winTeam(r,true,'🎉 全員でクリア！');return;}
 t.stage++;t.progress=0;t.target=Math.ceil(t.target*(r.playMode==='COOP_DUNGEON'?1.3:1.15));
 t.hp=Math.min(t.maxHp,t.hp+12);t.nextHazardAt=now+10000;
 a.event='次のステージ '+t.stage+'/'+t.stages+'！';
}
function duelHit(r:OnlineRoomInfo,p:RoomParticipant,damage:number){
 const a=r.arcade!,targets=alive(r).filter(x=>x.id!==p.id).sort((x,y)=>y.score-x.score||x.id.localeCompare(y.id));const target=targets[0];if(!target)return;
 const s=a.players[target.id];if(s.shield){s.shield=false;a.event=target.displayName+' がバリアで防御！';return;}
 const hp=s.hp??100;const dealt=Math.min(hp,damage);s.hp=hp-dealt;target.progress=s.hp;p.score+=dealt*5;a.players[p.id].damage=(a.players[p.id].damage??0)+dealt;
 a.event=p.displayName+' → '+target.displayName+' に '+dealt+' ダメージ';
 if(s.hp<=0){s.eliminated=true;const left=alive(r);if(left.length<=1){r.status='FINISHED';r.winnerId=left[0]?.id;a.event=left[0]?left[0].displayName+' の勝利！':'試合終了';}}
}
function treasure(r:OnlineRoomInfo,p:RoomParticipant,large=false){const roll=randomInt(100);const value=large?150+randomInt(151):roll<65?25:roll<92?60:roll<99?150:400;p.score+=value;p.progress=Math.min(100,p.score/10);r.arcade!.event=p.displayName+' が '+value+' の宝物を発見！';}
export function chaosWord(r:OnlineRoomInfo,p:RoomParticipant,now:number){
 const a=r.arcade!,s=a.players[p.id];if(s.wordIndex%3===0)s.charge=Math.min(2,s.charge+1);
 if(r.playMode==='SPELL_DUEL'){duelHit(r,p,8);return;}
 if(r.playMode==='TREASURE_RACE'){treasure(r,p);return;}
 const t=a.team!;p.score+=100;
 if(r.playMode==='CHAOS_COOKING'){
  if(s.wordIndex%3===0){a.event=p.displayName+' が料理を提供！';stageProgress(r,1,now);}else a.event=p.displayName+' が調理を進めた！';return;
 }
 const value=r.playMode==='WORLD_RAID'?12:r.playMode==='TYPING_DEFENSE'?1+t.upgrades:1;
 if(r.playMode==='WORLD_RAID')s.damage=(s.damage??0)+Math.min(value,t.target-t.progress);
 p.progress=Math.min(100,p.progress+4);a.event=p.displayName+' がチームに貢献！';stageProgress(r,value,now);
}
export function chaosAction(r:OnlineRoomInfo,p:RoomParticipant,action:ArcadeAction,now:number){
 const mode=r.playMode;if(!isChaosMode(mode)||!CHAOS_CONFIG[mode].actions[action])throw Error('この技は使用できません。');
 const a=r.arcade!,s=a.players[p.id];if(!s||s.eliminated||s.charge<1||p.isBot)throw Error('スキルゲージが不足しています。');
 if(mode==='SPELL_DUEL'&&action==='shield'&&s.shield)throw Error('バリアは有効です。');
 if(mode==='TYPING_DEFENSE'&&action==='boost'&&a.team!.upgrades>=3)throw Error('砲台は最大レベルです。');
 s.charge--;
 if(mode==='SPELL_DUEL'){if(action==='shield'){s.shield=true;a.event=p.displayName+' がバリアを展開！';}else duelHit(r,p,22);return;}
 if(mode==='TREASURE_RACE'){treasure(r,p,true);return;}
 const t=a.team!;
 if(action==='shield'){t.hp=Math.min(t.maxHp,t.hp+22);a.event=p.displayName+' が安全度・HPを回復！';return;}
 if(mode==='TYPING_DEFENSE'){t.upgrades++;a.event='砲台 Lv.'+(t.upgrades+1)+'！';return;}
 const value=mode==='WORLD_RAID'?32:mode==='CHAOS_COOKING'?1:2;
 if(mode==='WORLD_RAID')s.damage=(s.damage??0)+Math.min(value,t.target-t.progress);
 a.event=p.displayName+' がスキル発動！';stageProgress(r,value,now);
}
export function advanceChaos(r:OnlineRoomInfo,now:number){
 const a=r.arcade!,t=a.team;
 if(t){while(r.status==='PLAYING'&&t.nextHazardAt<=Math.min(now,a.endsAt)){
  t.hp=Math.max(0,t.hp-Math.round((r.playMode==='CHAOS_COOKING'?6:r.playMode==='WORLD_RAID'?12:10)*difficulty(r)));
  t.nextHazardAt+=10000;a.event=r.playMode==='TYPING_ESCAPE'?'怪物が迫ってきた！':r.playMode==='CHAOS_COOKING'?'厨房が混乱している！':'敵の反撃！';
  if(t.hp===0)winTeam(r,false,'チームのHPが尽きた…');
 }}
 if(r.status!=='PLAYING'||now<a.endsAt)return;
 if(t){winTeam(r,false,'時間切れ！');return;}
 const candidates=r.playMode==='SPELL_DUEL'?alive(r):r.participants;
 const winner=[...candidates].sort((x,y)=>r.playMode==='SPELL_DUEL'?(a.players[y.id].hp??0)-(a.players[x.id].hp??0)||y.score-x.score:y.score-x.score)[0];
 r.status='FINISHED';r.winnerId=winner?.id;a.event=winner?winner.displayName+' の勝利！':'試合終了';
}
