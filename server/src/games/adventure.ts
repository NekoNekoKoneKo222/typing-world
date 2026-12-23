import {randomInt,randomUUID} from 'node:crypto';
import {BATTLE_NORMAL_WORDS} from '../../../shared/constants/gameCenterData.js';
import {WORLD_AREAS} from '../../../shared/constants/worldData.js';
import {RomajiTypingFSM} from '../../../shared/typing/romajiEngine.js';
import {ADVENTURE_SKILLS,type AdventureSkill,type AdventureState,type AdventureMode,type GearStats,type DungeonChoice} from '../../../shared/loot/gear.js';
export interface AdventureRun extends AdventureState {lastTurnAt:number;burn:number;revengeReady:boolean;}
// Dedicated PvE prompts: long training sentences should not be used as combat spells.
const words=(readings:string[])=>readings.map(reading=>({display:reading,reading}));
const heavyWords=words(['ほのおのまほう','こおりのやいば','いなずまのや','ひかりのつるぎ','だいちのいかり','やみのまほう','ほしのかがやき','りゅうのほのお','しんくのほのお','てんくうのいかり','きせきのひかり','しんぴのまほう']);
const ultimateWords=words(['せいなるひかりのや','ほしぞらのまほうじん','だいちをゆらすいかり','ほのおをまとうつるぎ']);
const guardWords=words(['たて','まもれ','ふせげ','がーど','ばりあ']);
const healWords=words(['かいふく','いやし','ひかり','ちゆ']);
const keyLength=(reading:string)=>new RomajiTypingFSM(reading).getDisplayState().remainingRomaji.length;
const normalWords=BATTLE_NORMAL_WORDS.filter(q=>{const len=keyLength(q.reading);return len>=5&&len<=10;});
const dualWords=normalWords.filter(q=>keyLength(q.reading)<=7);
const pick=<T>(pool:T[])=>pool[randomInt(pool.length)];
function promptSet(s:GearStats):AdventureState['questions']{
 const normal=s.weapon==='dual'&&dualWords.length?dualWords:normalWords;
 return {normal:pick(normal),heavy:pick(heavyWords),guard:pick(guardWords),heal:pick(healWords),ultimate:pick(ultimateWords)};
}
function enemyInterval(r:AdventureRun,first=false){
 const level=WORLD_AREAS.find(a=>a.id===r.areaId)!.recommendedLevel;
 const base=r.isBoss?17000:r.isElite?18000:19000;
 const difficulty=Math.min(4500,(level-1)*350)+(r.mode==='hard'?1000:0);
 return Math.round((base-difficulty+(first?3000:0))*r.stats.attackInterval);
}
function startFight(r:AdventureRun,boss:boolean,elite:boolean,now:number){
 const area=WORLD_AREAS.find(a=>a.id===r.areaId)!;
 r.phase='fight';r.choices=[];r.isBoss=boss;r.isElite=elite;
 const mult=(elite?1.6:r.mode==='hard'?1.25:1)*(r.mode==='endless'?1+Math.min(8,(r.room-1)*.12):1);
 r.enemyMaxHp=Math.round((boss?area.bossHp:area.monsterHp)*mult);r.enemyHp=r.enemyMaxHp;r.guard=false;r.burn=0;r.revengeReady=false;
 r.questions=promptSet(r.stats);r.turn++;r.lastTurnAt=now;r.nextAttackAt=now+enemyInterval(r,true);
 r.message=boss?'ボスが出現！':elite?'精鋭モンスター！':'モンスターが出現！';
}
export function createAdventure(areaId:string,mode:AdventureMode,stats:GearStats,now=Date.now()):AdventureRun{
 const area=WORLD_AREAS.find(a=>a.id===areaId);if(!area||!['hunt','boss','short','standard','hard','endless'].includes(mode))throw Error('不明な冒険モード');
 const rooms=mode==='short'?3:mode==='standard'?5:mode==='hard'?8:mode==='endless'?9999:1;
 const duration=mode==='short'?180000:mode==='standard'?300000:mode==='hard'?600000:mode==='endless'?150000:150000;
 const r:AdventureRun={id:randomUUID(),areaId,mode,phase:'fight',room:1,rooms,choices:[],enemyHp:0,enemyMaxHp:0,heroHp:stats.hp,maxHp:stats.hp,guard:false,energy:0,heals:mode==='hard'?3:2,turn:0,questions:promptSet(stats),startedAt:now,deadline:now+duration,serverNow:now,nextAttackAt:0,message:'',correct:0,miss:0,combo:0,maxCombo:0,stats,isBoss:false,isElite:false,treasures:0,fights:0,eliteWins:0,minHp:stats.hp,lastHit:0,lastTurnAt:now,burn:0,revengeReady:false};
 startFight(r,mode==='boss',false,now);return r;
}
function nextRoom(r:AdventureRun,now:number){
 if(r.room>=r.rooms){r.phase='won';r.message='攻略成功！ 戦利品を受け取ろう。';return;}
 r.room++;r.phase='choice';r.nextAttackAt=0;r.choices=r.room===r.rooms?['fight']:['elite',pick<DungeonChoice>(['rest','chest','trap','merchant','fight'])];
 if(r.mode==='endless'){r.deadline=now+150000;if(r.room%5===0)r.choices=['fight'];r.choices.push('exit');}
 r.message='次の部屋を選択';
}
function winFight(r:AdventureRun,now:number){r.fights++;if(r.isElite)r.eliteWins++;nextRoom(r,now);}
export function chooseDungeonRoom(r:AdventureRun,choice:DungeonChoice,now=Date.now()){
 advanceAdventure(r,now);if(r.phase!=='choice'||!r.choices.includes(choice))throw Error('部屋を選択できません。');
 if(choice==='exit'&&r.mode==='endless'){r.phase='won';r.message='戦利品を持って帰還！';return r;}
 if(r.room===r.rooms||r.mode==='endless'&&r.room%5===0){startFight(r,true,false,now);return r;}
 if(choice==='fight'||choice==='elite'){startFight(r,false,choice==='elite',now);return r;}
 if(choice==='rest'){r.heroHp=Math.min(r.maxHp,r.heroHp+Math.round(r.maxHp*.35));r.heals=Math.min(3,r.heals+1);}
 if(choice==='chest')r.treasures++;
 if(choice==='trap'){r.heroHp=Math.max(1,r.heroHp-20);r.minHp=Math.min(r.minHp,r.heroHp);r.treasures+=2;}
 if(choice==='merchant'){r.heals=Math.min(3,r.heals+1);r.heroHp=Math.min(r.maxHp,r.heroHp+15);if(r.treasures>0)r.treasures--;}
 nextRoom(r,now);return r;
}
export function advanceAdventure(r:AdventureRun,now=Date.now()){
 if(r.phase==='won'||r.phase==='lost')return r;r.serverNow=now;
 if(now>=r.deadline){r.phase=r.mode==='endless'&&r.fights>0?'won':'lost';if(r.phase==='won'&&r.enemyHp>0)r.isBoss=false;r.message=r.phase==='won'?'探索終了！ 戦利品を持ち帰る。':'時間切れ！';return r;}
 if(r.phase!=='fight')return r;
 const area=WORLD_AREAS.find(a=>a.id===r.areaId)!;
 while(now>=r.nextAttackAt&&r.phase==='fight'){
  const aff=r.stats.affixes;const base=(r.isBoss?17:r.isElite?15:11)+Math.floor(area.recommendedLevel/4)+(r.mode==='hard'?3:0);
  const damage=r.guard?0:Math.max(4,base-r.stats.defense);
  if(r.guard){const reflect=aff.guardian??0;r.enemyHp=Math.max(0,r.enemyHp-reflect);r.message='防御成功！'+(reflect?' 反撃 '+reflect:'');}
  else{r.heroHp=Math.max(0,r.heroHp-damage);r.minHp=Math.min(r.minHp,r.heroHp);r.revengeReady=true;r.message='敵から '+damage+' ダメージ！';}
  r.guard=false;r.nextAttackAt+=enemyInterval(r);
  if(r.heroHp<=0){r.phase=r.mode==='endless'&&r.fights>0?'won':'lost';if(r.phase==='won')r.isBoss=false;r.message=r.phase==='won'?'探索終了！ 戦利品を持ち帰る。':'敗北… 装備を見直して再挑戦！';}
  else if(r.enemyHp<=0)winFight(r,now);
 }return r;
}
export function performAdventureAction(r:AdventureRun,turn:number,skill:AdventureSkill,typed:string,now=Date.now()){
 advanceAdventure(r,now);
 if(turn<r.turn)return r;
 if(r.phase!=='fight')return r;
 if(turn!==r.turn||!ADVENTURE_SKILLS.includes(skill)||typeof typed!=='string'||!/^[a-z-]{1,180}$/.test(typed))throw Error('入力データが不正です。');
 if(skill==='heal'&&r.heals<=0||skill==='ultimate'&&r.energy<4||skill==='guard'&&r.guard)throw Error('この技は今使えません。');
 const fsm=new RomajiTypingFSM(r.questions[skill].reading);
 let correct=0,miss=0,combo=r.combo,maxCombo=r.maxCombo;
 for(const ch of typed){if(fsm.isComplete())throw Error('入力が長すぎます。');const hit=fsm.handleKey(ch).hit;if(hit){correct++;combo++;maxCombo=Math.max(maxCombo,combo);}else{miss++;combo=0;}}
 if(!fsm.isComplete())throw Error('単語が未完成です。');
 const elapsed=now-r.lastTurnAt;if(elapsed<correct*50||elapsed<typed.length*25)throw Error('入力速度が不正です。');
 r.correct+=correct;r.miss+=miss;r.combo=combo;r.maxCombo=maxCombo;r.lastTurnAt=now;r.lastHit=0;
 const s=r.stats,a=s.affixes;
 if(skill==='guard'){r.guard=true;r.message='次の攻撃を完全防御！';}
 else if(skill==='heal'){r.heroHp=Math.min(r.maxHp,r.heroHp+s.healing);r.heals--;r.message='回復魔法！';}
 else{
  const base=skill==='normal'?(36+s.power*.8)*s.normalMult:skill==='heavy'?(90+s.power*1.6)*s.heavyMult:(165+s.power*2)*s.ultimateMult;
  let mult=Math.min(1.5,1+r.combo/100);
  if(!miss)mult+= (a.perfect??0)/100;
  mult+= (a.combo??0)/100*Math.min(1,r.combo/30);
  if(r.heroHp<r.maxHp*.35)mult+=(a.berserker??0)/100;
  if(r.enemyHp<r.enemyMaxHp*.25)mult+=(a.execution??0)/100;
  if(r.revengeReady){mult+=(a.revenge??0)/100;r.revengeReady=false;}
  let damage=Math.round(base*mult)+r.burn;r.burn=a.fire??0;
  if(r.turn%3===0)damage+=a.thunder??0;
  if(a.ice)r.nextAttackAt=Math.min(r.nextAttackAt+Math.round(a.ice*30),now+20000);
  r.enemyHp=Math.max(0,r.enemyHp-damage);r.lastHit=damage;r.message='敵に '+damage+' ダメージ！';
  if(a.vampire)r.heroHp=Math.min(r.maxHp,r.heroHp+Math.ceil(damage*a.vampire/100));
 }
 if(skill==='ultimate')r.energy=0;else r.energy=Math.min(4,r.energy+1+((a.overflow??0)>=20&&r.turn%2===0?1:0));
 r.turn++;r.questions=promptSet(s);
 if(r.enemyHp<=0)winFight(r,now);return r;
}
