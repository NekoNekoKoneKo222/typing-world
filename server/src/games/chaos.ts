import {randomInt} from 'node:crypto';
import {PARTY_RULES,actionCard,DEFAULT_CARDS} from '../../../shared/games/party.js';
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
  TYPING_HEIST:['きんこ','かぎ','ほうせき','きんか','たから','ぬけみち','あんごう','かいじょ'],
  TYPING_DISASTER:['ひなん','ぼうさい','たいふう','じしん','ふぶき','みず','たいき','あんぜん'],
  TYPING_ALCHEMY:['くさ','みず','ほのお','いし','こおり','まぜる','くすり','きんぞく'],
  MONSTER_ARENA:['ひっかく','たいあたり','かみつく','まもる','ほのお','しっぽ','かいふく','とっしん'],
  TYPING_ERROR:['ねこ','くるま','あめ','ほし','あたま','つくえ','かばん','にじ','ゆき','はな'],
  TYPING_WAR:['へいし','きし','まほう','しろ','たて','ゆみ','とつげき','じょうさい'],
  WORD_CARD:['けん','たて','かいふく','ほのお','いし','ひかり','まほう','みず'],
  TYPING_TOWER:['いし','もくざい','てつ','はしら','ゆか','てんじょう','かいだん','れんが'],
  WORD_CONQUEST:['はた','じょうさい','しろ','かけはし','けいこく','へいげん','とりで','みなと'],
  TYPING_FACTORY:['てっこう','せいれん','はこ','もくざい','かこう','しゅっか','どう','みがく','ぶひん'],
  TYPING_SHOOTER:['スライム','コウモリ','ゴーレム','ドラゴン','まもの','きょじん','かげ','ひのたま'],
  TYPING_GHOST:['あさひ','おおぞら','りゅうせい','さくら','ひこうき','ゆうやけ','ねこ','とうもろこし','たからもの'],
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
 for(const s of Object.values(a.players)){s.hp=100;s.damage=0;s.bag=0;s.bank=0;s.materials=0;s.armor=0;s.energy=mode==='TYPING_SHOOTER'?6:0;s.element=0;}
 if(['TYPING_DISASTER','TYPING_ALCHEMY','MONSTER_ARENA','TYPING_WAR'].includes(mode))for(const p of r.participants)p.progress=100;
 if(mode==='MONSTER_ARENA')for(const p of r.participants){const x=a.players[p.id];x.hp=p.loadout==='golem'?125:p.loadout==='dragon'?90:100;p.progress=Math.min(100,x.hp);}
 if(r.enhanced&&mode==='WORD_CARD')for(const p of r.participants)p.advancedDeck??=[...DEFAULT_CARDS];

 if(mode==='SPELL_DUEL'||mode==='WORD_CARD')for(const p of r.participants){p.progress=100;if(mode==='WORD_CARD')a.players[p.id].cards=p.cardDeck??['boost','shield','jam'];}
 if(mode==='WORD_CONQUEST'){a.territories=[-1,-1,-1,-1,-1];a.teamScores=[0,0];a.conquestTick=now;r.participants.forEach((p,i)=>a.players[p.id].teamId=i%2);}

 if(!isCoopChaos(mode))return;
 const n=r.participants.length,d=difficulty(r),timeScale=(r.durationSec??CHAOS_CONFIG[mode].duration)/CHAOS_CONFIG[mode].duration;
 const stages=mode==='TYPING_ESCAPE'||mode==='TYPING_DEFENSE'||mode==='COOP_DUNGEON'||mode==='TYPING_TOWER'||mode==='TYPING_SHOOTER'?3:1;
 const base=mode==='TYPING_ESCAPE'?3*n:mode==='TYPING_DEFENSE'?4*n:mode==='CHAOS_COOKING'?3*n:mode==='COOP_DUNGEON'?5*n:mode==='TYPING_TOWER'?4*n:mode==='TYPING_SHOOTER'?5*n:mode==='TYPING_FACTORY'?3*n:175*n;
 a.team={progress:0,target:Math.max(1,Math.ceil(base*d*Math.max(.6,timeScale))),hp:100,maxHp:100,stage:1,stages,nextHazardAt:now+(mode==='TYPING_SHOOTER'?5000:10000),upgrades:0,cleared:false};
}
function winTeam(r:OnlineRoomInfo,cleared:boolean,msg:string){r.status='FINISHED';delete r.winnerId;r.arcade!.team!.cleared=cleared;r.arcade!.event=msg;}
function stageProgress(r:OnlineRoomInfo,value:number,now:number){
 const a=r.arcade!,t=a.team!;t.progress=Math.min(t.target,t.progress+value);
 if(t.progress<t.target)return;
 if(t.stage>=t.stages){winTeam(r,true,'🎉 全員でクリア！');return;}
 t.stage++;t.progress=0;t.target=Math.ceil(t.target*(r.playMode==='COOP_DUNGEON'?1.3:1.15));
 t.hp=Math.min(t.maxHp,t.hp+12);t.nextHazardAt=now+(r.playMode==='TYPING_SHOOTER'?5000:10000);
 a.event='次のステージ '+t.stage+'/'+t.stages+'！';
}
function duelHit(r:OnlineRoomInfo,p:RoomParticipant,damage:number,element?:number){
 const a=r.arcade!,targets=alive(r).filter(x=>x.id!==p.id).sort((x,y)=>y.score-x.score||x.id.localeCompare(y.id));const target=targets[0];if(!target)return;
 const s=a.players[target.id];if(r.enhanced&&element!==undefined){if((element+1)%9===s.element)damage=Math.round(damage*1.5);if((element+8)%9===s.element)damage=Math.round(damage*.65);a.players[p.id].element=element;}if(s.shield){s.shield=false;a.event=target.displayName+' がバリアで防御！';return;}
 if(s.armor){const blocked=Math.min(s.armor,damage);s.armor-=blocked;damage-=blocked;}
 const hp=s.hp??100;const dealt=Math.min(hp,damage);s.hp=hp-dealt;target.progress=Math.min(100,s.hp);p.score+=dealt*5;a.players[p.id].damage=(a.players[p.id].damage??0)+dealt;
 a.event=p.displayName+' → '+target.displayName+' に '+dealt+' ダメージ';
 if(s.hp<=0){s.eliminated=true;const left=alive(r);if(left.length<=1){r.status='FINISHED';r.winnerId=left[0]?.id;a.event=left[0]?left[0].displayName+' の勝利！':'試合終了';}}
}
function treasure(r:OnlineRoomInfo,p:RoomParticipant,large=false){const roll=randomInt(100);const value=large?150+randomInt(151):roll<65?25:roll<92?60:roll<99?150:400;p.score+=value;p.progress=Math.min(100,p.score/10);r.arcade!.event=p.displayName+' が '+value+' の宝物を発見！';}
export function chaosWord(r:OnlineRoomInfo,p:RoomParticipant,now:number){
 const a=r.arcade!,s=a.players[p.id];if(s.wordIndex%3===0)s.charge=Math.min(2,s.charge+1);
 if(r.playMode==='TYPING_HEIST'){const value=30+randomInt(91);s.bag=(s.bag??0)+value;if(s.bag>200&&randomInt(100)<Math.min(35,Math.floor(s.bag/25))){s.bag=0;a.event='罠！未確保の宝を失った';}else a.event='宝 '+value+' を入手！ 未確保 '+s.bag;p.progress=Math.min(100,(s.bag??0)/10);return;}
 if(r.playMode==='TYPING_DISASTER'){s.hp=Math.min(100,(s.hp??100)+7);p.progress=s.hp;p.score+=50;return;}
 if(r.playMode==='TYPING_ALCHEMY'){s.materials=(s.materials??0)+1;p.score+=50;return;}
 if(r.playMode==='MONSTER_ARENA'){duelHit(r,p,p.loadout==='dragon'?11:p.loadout==='golem'?6:8);return;}
 if(r.playMode==='TYPING_WAR'){duelHit(r,p,7);return;}
 if(r.playMode==='TYPING_ERROR'){p.score+=100;p.progress=Math.min(100,p.score/50);return;}
 if(r.playMode==='SPELL_DUEL'){duelHit(r,p,8,r.enhanced?s.wordIndex%9:undefined);return;}
 if(r.playMode==='TREASURE_RACE'){if(r.enhanced){const value=25+randomInt(140);s.bag=(s.bag??0)+value;if(s.bag>220&&randomInt(100)<12){s.bag=Math.floor(s.bag/2);a.event='宝箱の罠！未確保の宝が半減';}else a.event='宝箱 '+value+'！ 未確保 '+s.bag;if(s.wordIndex%4===0){p.score+=s.bag;s.bag=0;a.event='鍵で宝を確保！';}p.progress=Math.min(100,p.score/10);return;}treasure(r,p);return;}
 if(r.playMode==='WORD_CARD'){duelHit(r,p,5,r.enhanced?actionCard(p.advancedDeck,'boost')?.element:undefined);return;}
 if(r.playMode==='TYPING_GHOST'){p.score=s.keys;p.progress=Math.min(100,Math.round(s.keys/3));return;}
 if(r.playMode==='WORD_CONQUEST'){const areas=a.territories!;const id=areas.findIndex(x=>x!==s.teamId);if(id>=0){if(r.enhanced&&a.party?.fort?.[id]){a.party.fort[id]--;a.event='敵の防壁を破壊！';return;}areas[id]=s.teamId!;p.score+=100;a.event=p.displayName+' が拠点 '+(id+1)+' を制圧！';}else{a.teamScores![s.teamId!]+=2;p.score+=10;}p.progress=20*areas.filter(x=>x===s.teamId).length;return;}

 const t=a.team!;p.score+=100;
 if(r.enhanced&&a.party){const ex=a.party;
  if(r.playMode==='TYPING_ESCAPE'){if(s.wordIndex%5===0){t.hp=Math.min(t.maxHp,t.hp+10);a.event='仲間を救出！';}else if(s.wordIndex%7===0){t.hp=Math.max(1,t.hp-6);a.event='罠を踏んだ！';}}
  if(r.playMode==='TYPING_TOWER'){ex.resource=(ex.resource??0)+1;if(s.wordIndex%3===0){t.hp=Math.min(t.maxHp,t.hp+4);ex.resource=Math.max(0,ex.resource-2);} }
  if(r.playMode==='TYPING_SHOOTER'||r.playMode==='TYPING_DEFENSE'){if(r.playMode==='TYPING_SHOOTER'){const cost=p.loadout==='heavy'?2:1;if((s.energy??0)<cost){s.energy=6;a.event='リロード完了！';return;}s.energy!-=cost;}const enemies=ex.enemyHp!;const target=enemies.findIndex(x=>x>0);if(target>=0){enemies[target]=Math.max(0,enemies[target]-(r.playMode==='TYPING_SHOOTER'?(p.loadout==='heavy'?3:p.loadout==='rapid'&&s.wordIndex%2===0?2:1):1+t.upgrades));if(enemies[target]>0){a.event='敵に命中！ HP '+enemies[target];return;}stageProgress(r,r.playMode==='TYPING_DEFENSE'?1+t.upgrades:1,now);if(!enemies.some(x=>x>0))ex.enemyHp=[1,2,1,t.stage===3?5:2];return;}}
  if(r.playMode==='WORLD_RAID'){const parts=ex.bossParts!,idx=parts.findIndex(x=>x>0);if(idx>=0){parts[idx]=Math.max(0,parts[idx]-12);if(parts[idx]===0){t.hp=Math.min(t.maxHp,t.hp+8);a.event='ボスの部位破壊！';}}}
  if(r.playMode==='CHAOS_COOKING'&&s.wordIndex%3===0){ex.orders=(ex.orders??0)+1;if((s.combo??0)>=6)p.score+=150;}
  if(r.playMode==='TYPING_FACTORY'){ex.resource=(ex.resource??0)+1;if(s.wordIndex%3===0)ex.resource=Math.max(0,ex.resource-3);}
 }

 if(r.playMode==='TYPING_FACTORY'){if(s.wordIndex%3===0){a.event='製品を出荷！';stageProgress(r,1+t.upgrades,now);}else a.event='製造工程 '+(s.wordIndex%3)+'/3';return;}
 if(r.playMode==='CHAOS_COOKING'){
  if(s.wordIndex%3===0){a.event=p.displayName+' が料理を提供！';stageProgress(r,1,now);}else a.event=p.displayName+' が調理を進めた！';return;
 }
 const value=r.playMode==='WORLD_RAID'?12:r.playMode==='TYPING_DEFENSE'?1+t.upgrades:r.playMode==='TYPING_SHOOTER'&&s.wordIndex%5===0?3:1;
 if(r.playMode==='WORLD_RAID')s.damage=(s.damage??0)+Math.min(value,t.target-t.progress);
 p.progress=Math.min(100,p.progress+4);a.event=p.displayName+' がチームに貢献！';stageProgress(r,value,now);
}
export function chaosAction(r:OnlineRoomInfo,p:RoomParticipant,action:ArcadeAction,now:number){
 const mode=r.playMode;if(!isChaosMode(mode)||!CHAOS_CONFIG[mode].actions[action])throw Error('この技は使用できません。');
 const a=r.arcade!,s=a.players[p.id];if(!s||s.eliminated||s.charge<1)throw Error('スキルゲージが不足しています。');
 if(mode==='WORD_CARD'&&!r.enhanced&&!s.cards?.includes(action))throw Error('デッキにないカードです。');
 if((mode==='WORD_CARD'&&!r.enhanced||mode==='SPELL_DUEL')&&action==='shield'&&s.shield)throw Error('バリアは有効です。');
 if((mode==='TYPING_DEFENSE'||mode==='TYPING_FACTORY')&&action==='boost'&&a.team!.upgrades>=3)throw Error('砲台は最大レベルです。');
 if(mode==='TYPING_ALCHEMY'&&(s.materials??0)<3)throw Error('素材が3個必要です。');
 s.charge--;const mult=a.party?.rule==='DOUBLE'?2:1;
 if(mode==='TYPING_HEIST'){if(action==='shield'){p.score+=s.bag??0;s.bag=0;a.event='宝を確保！';}else{s.bag=(s.bag??0)+180*mult;a.event='大金庫を開けた！';}return;}
 if(mode==='TYPING_DISASTER'){if(action==='shield')s.shield=true;else{s.hp=Math.min(100,(s.hp??100)+25*mult);p.progress=s.hp;}return;}
 if(mode==='TYPING_ALCHEMY'||mode==='MONSTER_ARENA'||mode==='TYPING_WAR'){if(mode==='TYPING_ALCHEMY')s.materials!-=3;if(action==='shield'&&mode==='TYPING_WAR'){s.hp=Math.min(100,(s.hp??100)+22*mult);p.progress=s.hp;}else if(action==='shield')s.shield=true;else if(action==='jam'&&mode!=='TYPING_WAR'){s.hp=Math.min(p.loadout==='golem'?125:100,(s.hp??100)+22*mult);p.progress=Math.min(100,s.hp);}else duelHit(r,p,(mode==='TYPING_WAR'&&action==='jam'?18:24)*mult);return;}
 if(mode==='TYPING_ERROR'){if(action==='boost')p.score+=250*mult;else if(action==='shield')s.shield=true;else{const other=alive(r).filter(x=>x.id!==p.id).sort((x,y)=>y.score-x.score)[0];if(other)other.score=Math.max(0,other.score-150*mult);}return;}
 if(mode==='WORD_CARD'&&r.enhanced){const card=actionCard(p.advancedDeck,action)!;const power=card.power*mult;s.element=card.element;if(card.type<=1)duelHit(r,p,power,card.element);else if(card.type===2)s.armor=(s.armor??0)+power;else if(card.type===3){s.shield=true;duelHit(r,p,Math.round(power/2),card.element);}else if(card.type===4){s.hp=Math.min(100,(s.hp??100)+power);p.progress=s.hp;}else{duelHit(r,p,power,card.element);s.hp=Math.min(100,(s.hp??100)+Math.round(power/2));p.progress=s.hp;}a.event=p.displayName+'：'+card.name;return;}
 if(mode==='TREASURE_RACE'&&r.enhanced){if(action==='shield'){p.score+=s.bag??0;s.bag=0;}else s.bag=(s.bag??0)+180*mult;return;}
 if(mode==='SPELL_DUEL'){if(action==='jam'&&r.enhanced){const target=alive(r).filter(x=>x.id!==p.id).sort((x,y)=>y.score-x.score)[0];if(target){const t=a.players[target.id];t.charge=Math.max(0,t.charge-1);duelHit(r,p,10*mult);}return;}if(action==='shield'){s.shield=true;a.event=p.displayName+' がバリアを展開！';}else duelHit(r,p,22*mult,r.enhanced?s.wordIndex%9:undefined);return;}
 if(mode==='TREASURE_RACE'){treasure(r,p,true);return;}
 if(mode==='WORD_CARD'){if(action==='boost')duelHit(r,p,22+3*(s.cards!.filter(c=>c==='boost').length-1));if(action==='shield'){s.shield=true;a.event='防御カード発動！';}if(action==='jam'){s.hp=Math.min(100,(s.hp??100)+20+5*(s.cards!.filter(c=>c==='jam').length-1));p.progress=s.hp;a.event='治療カード発動！';}return;}
 if(mode==='WORD_CONQUEST'){const areas=a.territories!;if(action==='shield'&&!a.party?.fort)throw Error('通常モードでは使用できません');if(action==='shield'&&a.party?.fort){const i=areas.findIndex((v,i)=>v===s.teamId&&a.party!.fort![i]<2);if(i>=0)a.party.fort[i]++;return;}let n=0;for(let i=0;i<areas.length&&n<(action==='boost'?2:1);i++)if(areas[i]!==s.teamId&&(action==='boost'||areas[i]!==-1)){areas[i]=action==='boost'?s.teamId!:-1;n++;}a.event=p.displayName+' が拠点スキルを発動！';return;}

 const t=a.team!;
 if(action==='shield'){t.hp=Math.min(t.maxHp,t.hp+22*mult);a.event=p.displayName+' が安全度・HPを回復！';return;}
 if(mode==='TYPING_DEFENSE'||mode==='TYPING_FACTORY'){t.upgrades++;a.event='砲台 Lv.'+(t.upgrades+1)+'！';return;}
 const value=mode==='WORLD_RAID'?32:mode==='CHAOS_COOKING'?1:mode==='TYPING_SHOOTER'?4:2;
 if(mode==='WORLD_RAID')s.damage=(s.damage??0)+Math.min(value*mult,t.target-t.progress);
 a.event=p.displayName+' がスキル発動！';stageProgress(r,value*mult,now);
}
export function advanceChaos(r:OnlineRoomInfo,now:number){
 const a=r.arcade!,t=a.team;
 if(r.playMode==='TYPING_DISASTER'&&a.party){while(a.party.nextEventAt<=Math.min(now,a.endsAt)&&r.status==='PLAYING'){const hazards=['隕石','洪水','地震','吹雪'];a.party.eventIndex++;a.party.variant=hazards[a.party.eventIndex%4];a.event=a.party.variant+' が発生！';a.party.nextEventAt+=8000;for(const p of alive(r)){const s=a.players[p.id];if(s.shield){s.shield=false;continue;}s.hp=Math.max(0,(s.hp??100)-18);p.progress=s.hp;if(s.hp===0)s.eliminated=true;}if(alive(r).length<=1){r.status='FINISHED';r.winnerId=alive(r)[0]?.id;return;}}}
 if(r.enhanced&&t&&a.party&&r.playMode==='TYPING_FACTORY'&&t.upgrades>=2){const ticks=Math.floor((now-(a.party.lastTick??now))/8000);if(ticks>0){a.party.lastTick=now;stageProgress(r,Math.min(3,ticks),now);}}
 if(r.playMode==='WORD_CONQUEST'&&a.territories){const tick=Math.max(0,Math.floor((Math.min(now,a.endsAt)-(a.conquestTick??now))/1000));if(tick){for(const id of [0,1])a.teamScores![id]+=tick*a.territories.filter(t=>t===id).length;a.conquestTick=(a.conquestTick??now)+tick*1000;}if(now>=a.endsAt){r.status='FINISHED';if(a.teamScores![0]!==a.teamScores![1])a.winningTeam=a.teamScores![0]>a.teamScores![1]?0:1;r.winnerId=r.participants.find(p=>a.players[p.id].teamId===a.winningTeam)?.id;a.event=a.winningTeam===undefined?'引き分け！':(a.winningTeam===0?'赤':'青')+'チームの勝利！';return;}}
 if(t){while(r.status==='PLAYING'&&t.nextHazardAt<=Math.min(now,a.endsAt)){
  t.hp=Math.max(0,t.hp-Math.round((r.playMode==='CHAOS_COOKING'?6:r.playMode==='WORLD_RAID'?12:r.playMode==='TYPING_SHOOTER'?8:10)*difficulty(r)));
  if(r.enhanced&&r.playMode==='TYPING_TOWER'&&t.hp<35)t.progress=Math.max(0,t.progress-1);
  if(r.enhanced&&r.playMode==='WORLD_RAID'&&a.party?.bossParts?.every(n=>n===0)){t.hp=Math.max(0,t.hp-6);a.party.variant='最終形態';}
  t.nextHazardAt+=r.playMode==='TYPING_SHOOTER'?5000:10000;a.event=r.playMode==='TYPING_ESCAPE'?'怪物が迫ってきた！':r.playMode==='CHAOS_COOKING'?'厨房が混乱している！':'敵の反撃！';
  if(t.hp===0)winTeam(r,false,'チームのHPが尽きた…');
 }}
 if(r.status!=='PLAYING'||now<a.endsAt)return;
 if(t){winTeam(r,false,'時間切れ！');return;}
 const hpMode=['SPELL_DUEL','WORD_CARD','TYPING_DISASTER','TYPING_ALCHEMY','MONSTER_ARENA','TYPING_WAR'].includes(r.playMode);const candidates=hpMode?alive(r):r.participants;
 const winner=[...candidates].sort((x,y)=>hpMode?(a.players[y.id].hp??0)-(a.players[x.id].hp??0)||y.score-x.score:y.score-x.score)[0];
 r.status='FINISHED';r.winnerId=winner?.id;a.event=winner?winner.displayName+' の勝利！':'試合終了';
}
