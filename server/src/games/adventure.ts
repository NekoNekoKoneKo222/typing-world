import {randomInt,randomUUID} from 'node:crypto';
import {BATTLE_NORMAL_WORDS} from '../../../shared/constants/gameCenterData.js';
import {WORLD_AREAS} from '../../../shared/constants/worldData.js';
import {RomajiTypingFSM} from '../../../shared/typing/romajiEngine.js';
import {ADVENTURE_SKILLS,DIFFICULTIES,DIFFICULTY_HP,DIFFICULTY_ATTACK,DIFFICULTY_INTERVAL,DIFFICULTY_BURST,DIFFICULTY_PROMPT,type AdventureEnemy,type AdventureDifficulty,type AdventureSkill,type AdventureState,type AdventureMode,type GearStats,type DungeonChoice} from '../../../shared/loot/gear.js';
export interface AdventureRun extends AdventureState {lastTurnAt:number;burn:number;revengeReady:boolean;}
// Dedicated PvE prompts: long training sentences should not be used as combat spells.
const words=(readings:string[])=>readings.map(reading=>({display:reading,reading}));
const heavyWords=words(['ほのおのまほう','こおりのやいば','いなずまのや','ひかりのつるぎ','だいちのいかり','やみのまほう','ほしのかがやき','りゅうのほのお','しんくのほのお','てんくうのいかり','きせきのひかり','しんぴのまほう']);
const ultimateWords=words(['せいなるひかりのや','ほしぞらのまほうじん','だいちをゆらすいかり','ほのおをまとうつるぎ']);
const guardWords=words(['みをまもれ','たてをかまえ','てきをかわす','かべをつくれ','まほうをふせげ','ひかりのたて']);
const healWords=words(['かいふく','いやし','ひかり','ちゆ']);
const keyLength=(reading:string)=>new RomajiTypingFSM(reading).getDisplayState().remainingRomaji.length;
const normalWords=BATTLE_NORMAL_WORDS.filter(q=>{const len=keyLength(q.reading);return len>=5&&len<=10;});
const dualWords=normalWords.filter(q=>keyLength(q.reading)<=7);
const pick=<T>(pool:T[])=>pool[randomInt(pool.length)];
// Pick additional complete Japanese words to hit the requested displayed romaji length.
const suffixWords=words(['え','ひ','あお','いえ','うみ','かい','こえ','てき','そら','かぜ','ほし','ひかり','ほのお','みずのたて','まほうのや','こおりのかべ','ほしのまほう','てきのこうげき','ひかりのまほう','ほのおのつるぎ','まほうのちから','まもりのまほう','しんぴのかがやき','てんくうのいかり','せいなるひかりのや','ほしぞらのまほうじん']);
const suffixBank=[...suffixWords,...normalWords,...heavyWords,...guardWords,...healWords,...ultimateWords];
type SpellPrompt={display:string;reading:string};
const suffixByLength=new Map<number,SpellPrompt[]>();
const addSuffix=(w:SpellPrompt)=>{const len=keyLength(w.reading);const bucket=suffixByLength.get(len)??[];bucket.push(w);suffixByLength.set(len,bucket);};
for(const w of suffixBank)addSuffix(w);
// Precompute complete-word pairs, including different starting kana, for boundary cases.
for(const a of suffixWords)for(const b of suffixWords){
 const reading=a.reading+b.reading;
 addSuffix({display:a.display+'・'+b.display,reading});
}
export function extendPrompt(q:SpellPrompt,factor:number){
 const baseLen=keyLength(q.reading),target=Math.round(baseLen*factor);
 if(target===baseLen)return {display:q.display,reading:q.reading};
 // Keep the separator in display only. The FSM must see the actual next kana
 // to choose the correct ん spelling at the word boundary.
 const extra=target-baseLen;
 const candidates=[...(suffixByLength.get(extra)??[]),...(suffixByLength.get(extra+1)??[])];
 const start=candidates.length?randomInt(candidates.length):0;
 for(let i=0;i<candidates.length;i++){
  const w=candidates[(start+i)%candidates.length],reading=q.reading+w.reading;
  if(keyLength(reading)===target)return {display:q.display+'・'+w.display,reading};
 }
 throw Error('冒険問題の長さを調整できません。');
}
function promptSet(s:GearStats,difficulty:AdventureDifficulty='NORMAL'):AdventureState['questions']{
 const normal=s.weapon==='dual'&&dualWords.length?dualWords:normalWords;
 const factor=DIFFICULTY_PROMPT[DIFFICULTIES.indexOf(difficulty)];
 return {normal:extendPrompt(pick(normal),factor),heavy:extendPrompt(pick(heavyWords),factor),guard:extendPrompt(pick(guardWords),factor),heal:extendPrompt(pick(healWords),factor),ultimate:extendPrompt(pick(ultimateWords),factor)};
}
const rank=(r:AdventureRun)=>Math.max(0,DIFFICULTIES.indexOf(r.difficulty??'NORMAL'));
function enemyInterval(r:AdventureRun,first=false){
 const level=WORLD_AREAS.find(a=>a.id===r.areaId)!.recommendedLevel;
 const base=r.isBoss?17000:r.isElite?18000:19000;
 const difficulty=Math.min(4500,(level-1)*350)+(r.mode==='hard'?1000:0);
 return Math.round((base-difficulty+(first?3000:0))*DIFFICULTY_INTERVAL[rank(r)]*r.stats.attackInterval);
}
function enemyAttackPower(r:AdventureRun,role:AdventureEnemy['role']){
 const area=WORLD_AREAS.find(a=>a.id===r.areaId)!;
 const base=(role==='boss'?17:r.isElite?15:11)+Math.floor(area.recommendedLevel/4)+(r.mode==='hard'?3:0);
 return Math.round(base*1.16*DIFFICULTY_ATTACK[rank(r)]*(role==='striker'?1.3:1));
}
function syncEnemies(r:AdventureRun){
 const list=r.enemies!;r.enemyHp=list.reduce((sum,e)=>sum+e.hp,0);r.enemyMaxHp=list.reduce((sum,e)=>sum+e.maxHp,0);r.nextAttackAt=Math.min(...list.filter(e=>e.hp>0).map(e=>e.nextAttackAt),r.deadline);
}
function hitEnemy(r:AdventureRun,e:AdventureEnemy,damage:number){
 const before=e.hp;e.hp=Math.max(0,e.hp-damage);if(before>0&&e.hp===0){const kills=r.killCounts??={};kills[e.name]=(kills[e.name]??0)+1;}return before-e.hp;
}
const secretNames=['ERROR KING','CHRONOS DRAGON','ABYSS LORD','NEKO GOD'];
function startFight(r:AdventureRun,boss:boolean,elite:boolean,now:number){
 const area=WORLD_AREAS.find(a=>a.id===r.areaId)!;
 r.phase='fight';r.choices=[];r.isBoss=boss;r.isElite=elite;
 const mult=(elite?1.6:r.mode==='hard'?1.25:1)*(r.mode==='endless'?1+Math.min(8,(r.room-1)*.12):1);
 const p=rank(r),base=Math.round((boss?area.bossHp:area.monsterHp)*mult*DIFFICULTY_HP[p]);
 const count=r.mode==='secret'?3:p===0?1:Math.min(4,p>=5?4:p>=2||r.room>2?3:2);
 // Preserve the introductory encounter and legacy boss pacing; higher ranks add formations.
 const size=(r.areaId==='START_TOWN'&&p<=1&&r.room===1&&r.mode!=='secret')||boss&&p<=1&&r.mode!=='secret'?1:count;
 const modifier=p>=3?pick(['猛毒','吸血','鉄壁','黄金郷']):'';
 r.modifier=modifier;
 r.enemies=Array.from({length:size},(_,i)=>{
  const role=i===0&&boss?'boss':i===1&&(p>=2||r.mode==='secret')?'healer':i===2?'tank':i===3?'striker':'normal';
  const hp=Math.max(1,Math.round(base*(i===0?(r.mode==='secret'?1.7:1):role==='tank'?.65:.35)));
  const hitsPerBurst=role==='healer'?1:DIFFICULTY_BURST[p];
  return {id:'enemy-'+r.room+'-'+i,name:i===0?(r.secretName??(boss?area.bossName:area.monsterName)):role==='healer'?'回復術師':role==='tank'?'重装兵':role==='striker'?'奇襲兵':area.monsterName+' '+(i+1),role,hp,maxHp:hp,nextAttackAt:now+enemyInterval(r,true)+i*Math.round(2800*DIFFICULTY_INTERVAL[p]),burn:0,hitsPerBurst,hitsRemaining:hitsPerBurst,attackIntervalMs:enemyInterval(r),attackPower:role==='healer'?0:enemyAttackPower(r,role)};
 });
 r.guard=false;r.burn=0;r.revengeReady=false;syncEnemies(r);
 r.questions=promptSet(r.stats,r.difficulty);r.turn++;r.lastTurnAt=now;syncEnemies(r);
 r.message=(boss?'ボス':elite?'精鋭':'モンスター')+' '+size+'体出現！'+(modifier?' 変異：'+modifier:'');
}
export function createAdventure(areaId:string,mode:AdventureMode,stats:GearStats,now=Date.now(),difficulty:AdventureDifficulty='NORMAL'):AdventureRun{
 const area=WORLD_AREAS.find(a=>a.id===areaId);if(!area||!['hunt','boss','short','standard','hard','endless','roguelike','secret'].includes(mode)||!DIFFICULTIES.includes(difficulty))throw Error('不明な冒険モード');
 const rooms=mode==='short'?3:mode==='standard'?5:mode==='hard'?8:mode==='endless'?9999:mode==='roguelike'?6:1;
 const duration=mode==='short'?180000:mode==='standard'?300000:mode==='hard'?600000:mode==='endless'?150000:mode==='roguelike'?480000:150000;
 const r:AdventureRun={id:randomUUID(),areaId,mode,difficulty,secretName:mode==='secret'?pick(secretNames):undefined,killCounts:{},phase:'fight',room:1,rooms,choices:[],enemyHp:0,enemyMaxHp:0,heroHp:stats.hp,maxHp:stats.hp,guard:false,energy:0,heals:mode==='hard'?3:2,turn:0,questions:promptSet(stats),startedAt:now,deadline:now+duration,serverNow:now,nextAttackAt:0,message:'',correct:0,miss:0,combo:0,maxCombo:0,stats,isBoss:false,isElite:false,treasures:0,fights:0,eliteWins:0,minHp:stats.hp,lastHit:0,lastTurnAt:now,burn:0,revengeReady:false};
 startFight(r,mode==='boss'||mode==='secret',false,now);return r;
}
function nextRoom(r:AdventureRun,now:number){
 if(r.room>=r.rooms){r.phase='won';r.message='攻略成功！ 戦利品を受け取ろう。';return;}
 r.room++;r.phase='choice';r.nextAttackAt=0;r.choices=r.room===r.rooms?['fight']:['elite',pick<DungeonChoice>(['rest','chest','trap','merchant','fight'])];
 if(r.mode==='roguelike')r.choices=['power','vitality','focus'];
 if(r.mode==='endless'){r.deadline=now+150000;if(r.room%5===0)r.choices=['fight'];r.choices.push('exit');}
 r.message='次の部屋を選択';
}
function winFight(r:AdventureRun,now:number){r.fights++;if(r.isElite)r.eliteWins++;nextRoom(r,now);}
export function chooseDungeonRoom(r:AdventureRun,choice:DungeonChoice,now=Date.now()){
 advanceAdventure(r,now);if(r.phase!=='choice'||!r.choices.includes(choice))throw Error('部屋を選択できません。');
 if(choice==='exit'&&r.mode==='endless'){r.phase='won';r.message='戦利品を持って帰還！';return r;}
 if(r.mode==='roguelike'){
  if(choice==='power')r.stats.power+=14;
  if(choice==='vitality'){r.maxHp+=25;r.heroHp=Math.min(r.maxHp,r.heroHp+45);r.heals=Math.min(4,r.heals+1);}
  if(choice==='focus'){r.stats.heavyMult+=.2;r.stats.ultimateMult+=.15;}
  startFight(r,r.room===r.rooms,r.room%2===0&&r.room!==r.rooms,now);return r;
 }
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
 while(now>=r.nextAttackAt&&r.phase==='fight'){
  const enemy=r.enemies!.filter(e=>e.hp>0).sort((a,b)=>a.nextAttackAt-b.nextAttackAt)[0];if(!enemy)break;
  const aff=r.stats.affixes,p=rank(r);
  if(enemy.role==='healer'){
   const other=r.enemies!.filter(e=>e.hp>0&&e.hp<e.maxHp).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
   if(other){other.hp=Math.min(other.maxHp,other.hp+Math.ceil(other.maxHp*.08));r.message=enemy.name+' が仲間を回復！';}
  }else{
   const damage=r.guard?0:Math.max(4,enemy.attackPower-r.stats.defense)+(r.modifier==='猛毒'?3:0);
   if(r.guard){const reflect=aff.guardian??0;hitEnemy(r,enemy,reflect);r.message='防御成功！'+(reflect?' 反撃 '+reflect:'');}
   else{r.heroHp=Math.max(0,r.heroHp-damage);r.minHp=Math.min(r.minHp,r.heroHp);r.revengeReady=true;r.message=enemy.name+' から '+damage+' ダメージ！';if(r.modifier==='吸血')enemy.hp=Math.min(enemy.maxHp,enemy.hp+damage);}
   r.guard=false;
  }
  enemy.hitsRemaining--;
  if(enemy.hitsRemaining>0){
   enemy.nextAttackAt+=Math.round(1800*DIFFICULTY_INTERVAL[p]);
   r.message+='（連撃 残り '+enemy.hitsRemaining+'回）';
  }else{
   enemy.hitsRemaining=enemy.hitsPerBurst;enemy.nextAttackAt+=enemy.attackIntervalMs;
  }
  syncEnemies(r);
  if(r.heroHp<=0){r.phase=r.mode==='endless'&&r.fights>0?'won':'lost';if(r.phase==='won')r.isBoss=false;r.message=r.phase==='won'?'探索終了！ 戦利品を持ち帰る。':'敗北… 装備を見直して再挑戦！';}
  else if(r.enemyHp<=0)winFight(r,now);
 }return r;
}
export function performAdventureAction(r:AdventureRun,turn:number,skill:AdventureSkill,typed:string,now=Date.now(),targetId?:string){
 advanceAdventure(r,now);
 if(turn<r.turn)return r;
 if(r.phase!=='fight')return r;
 if(turn!==r.turn||!ADVENTURE_SKILLS.includes(skill)||typeof typed!=='string'||!/^[a-z-]{1,180}$/.test(typed))throw Error('入力データが不正です。');
 if(skill==='heal'&&r.heals<=0||skill==='ultimate'&&r.energy<4||skill==='guard'&&r.guard)throw Error('この技は今使えません。');
 const target=targetId?r.enemies!.find(e=>e.id===targetId&&e.hp>0):r.enemies!.find(e=>e.hp>0);
 if(!target)throw Error('敵を選択してください。');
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
  if(target.hp<target.maxHp*.25)mult+=(a.execution??0)/100;
  if(r.revengeReady){mult+=(a.revenge??0)/100;r.revengeReady=false;}
  if(r.secretName==='ERROR KING'&&miss)target.hp=Math.min(target.maxHp,target.hp+miss*5);
  if(r.secretName==='CHRONOS DRAGON'&&r.turn%3===0)target.nextAttackAt=Math.max(now+1000,target.nextAttackAt-3000);
  if(r.secretName==='ABYSS LORD'&&target.hp<target.maxHp/2)mult*=.8;
  if(r.secretName==='NEKO GOD'&&r.turn%3===0)mult*=1.25;
  let damage=Math.round(base*mult*(r.modifier==='鉄壁'&&r.combo<15?.8:1))+target.burn;target.burn=a.fire??0;
  if(r.turn%3===0)damage+=a.thunder??0;
  if(a.ice)target.nextAttackAt=Math.min(target.nextAttackAt+Math.round(a.ice*30),now+20000);
  let total=hitEnemy(r,target,damage);
  if(skill!=='normal')for(const e of r.enemies!)if(e!==target&&e.hp>0)total+=hitEnemy(r,e,Math.round(damage*(skill==='ultimate'?.75:.45)));
  syncEnemies(r);r.lastHit=total;r.message=target.name+' への攻撃！ 合計 '+total+' ダメージ！';
  if(a.vampire)r.heroHp=Math.min(r.maxHp,r.heroHp+Math.ceil(total*a.vampire/100));
 }
 if(skill==='ultimate')r.energy=0;else r.energy=Math.min(4,r.energy+1+((a.overflow??0)>=20&&r.turn%2===0?1:0));
 r.turn++;r.questions=promptSet(s,r.difficulty);
 if(r.enemyHp<=0)winFight(r,now);return r;
}
