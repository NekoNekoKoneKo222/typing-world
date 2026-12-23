import {ENEMY_KINDS,ENEMY_LABEL,ELEMENTS,type EnemyKind} from '../../../shared/loot/strategy.js';
import {randomInt,randomUUID} from 'node:crypto';
import {BATTLE_NORMAL_WORDS} from '../../../shared/constants/gameCenterData.js';
import {WORLD_AREAS} from '../../../shared/constants/worldData.js';
import {RomajiTypingFSM} from '../../../shared/typing/romajiEngine.js';
import {ADVENTURE_SKILLS,DIFFICULTIES,DIFFICULTY_HP,DIFFICULTY_ATTACK,DIFFICULTY_INTERVAL,DIFFICULTY_BURST,type AdventureEnemy,type AdventureDifficulty,type AdventureSkill,type AdventureState,type AdventureMode,type GearStats,type DungeonChoice} from '../../../shared/loot/gear.js';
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
// All difficulty ranks use the same skill-specific prompt pools.
function promptSet(s:GearStats):AdventureState['questions']{
 const normal=(s.weapon==='dual'||s.job==='assassin')&&dualWords.length?dualWords:normalWords;
 return {normal:pick(normal),heavy:pick(heavyWords),guard:pick(guardWords),heal:pick(healWords),ultimate:pick(ultimateWords),dodge:pick(words(['かわす','よけろ','すばやく'])),summon:pick(words(['せいれい','しょうかん','なかまをよべ'])),charge:pick(words(['まりょく','ちから','ためる']))};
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
 if(e.barrier){const absorbed=Math.min(e.barrier,damage);e.barrier-=absorbed;damage-=absorbed;}
 const before=e.hp;e.hp=Math.max(0,e.hp-damage);const dealt=before-e.hp;if(before>0&&e.hp===0){const kills=r.killCounts??={};kills[e.name]=(kills[e.name]??0)+1;
 if(e.kind==='split'&&!e.spawned){e.spawned=true;let n=0;for(const dead of r.enemies!.filter(x=>x.hp===0).slice(0,2)){const hp=Math.max(1,Math.round(e.maxHp*.2));Object.assign(dead,{name:'小スライム',kind:undefined,role:'normal',hp,maxHp:hp,barrier:0,burn:0,breakGauge:0,brokenUntil:0,nextAttackAt:r.serverNow+4000+n++*900,attackPower:Math.max(4,Math.round(e.attackPower*.45)),hitsPerBurst:1,hitsRemaining:1});}}
 if(e.kind==='mimic')r.treasures++;
 }return dealt;
}
const secretNames=['ERROR KING','CHRONOS DRAGON','ABYSS LORD','NEKO GOD'];
function startFight(r:AdventureRun,boss:boolean,elite:boolean,now:number){
 const area=WORLD_AREAS.find(a=>a.id===r.areaId)!;
 r.phase='fight';r.choices=[];r.isBoss=boss;r.isElite=elite;
 const mult=(elite?1.6:r.mode==='hard'?1.25:1)*(r.mode==='endless'||r.mode==='abyss'?1+Math.min(8,(r.room-1)*.12):r.mode==='bossrush'?1+(r.room-1)*.13:1);
 const p=rank(r),base=Math.round((boss?area.bossHp:area.monsterHp)*mult*DIFFICULTY_HP[p]);
 const count=r.mode==='secret'?3:p===0?1:Math.min(4,p>=5?4:p>=2||r.room>2?3:2);
 // Preserve the introductory encounter and legacy boss pacing; higher ranks add formations.
 const size=r.mode==='abyss'?4:(r.areaId==='START_TOWN'&&p<=1&&r.room===1&&r.mode!=='secret')||boss&&p<=1&&r.mode!=='secret'?1:count;
 const modifier=p>=3||r.mode==='abyss'?pick(['猛毒','吸血','鉄壁','黄金郷']):'';
 r.modifier=modifier;
 r.enemies=Array.from({length:size},(_,i)=>{
  const role=(i===0&&boss||r.mode==='abyss'&&r.room%5===0&&i===1)?'boss':i===1&&(p>=2||r.mode==='secret')?'healer':i===2?'tank':i===3?'striker':'normal';
  const hp=Math.max(1,Math.round(base*(i===0?(r.mode==='secret'?1.7:1):role==='tank'?.65:.35)));
  const hitsPerBurst=role==='healer'?1:DIFFICULTY_BURST[p];
  const kind=i>0&&p>=3||r.mode==='tamer'&&i===0?pick([...ENEMY_KINDS]):undefined;
  const weakness=kind?ELEMENTS[1+randomInt(ELEMENTS.length-1)]:undefined;
  const resistance=kind?ELEMENTS[1+(ELEMENTS.indexOf(weakness!)% (ELEMENTS.length-1))]:undefined;
  return {id:'enemy-'+r.room+'-'+i,name:kind?ENEMY_LABEL[kind]:r.mode==='bossrush'&&i===0?'ボス '+r.room+'：'+area.bossName:i===0?(r.secretName??(boss?area.bossName:area.monsterName)):role==='healer'?'回復術師':role==='tank'?'重装兵':role==='striker'?'奇襲兵':area.monsterName+' '+(i+1),role,kind,weakness,resistance,breakGauge:0,barrier:0,hp,maxHp:hp,nextAttackAt:now+enemyInterval(r,true)+i*Math.round(2800*DIFFICULTY_INTERVAL[p]),burn:0,hitsPerBurst,hitsRemaining:hitsPerBurst,attackIntervalMs:enemyInterval(r),attackPower:role==='healer'?0:enemyAttackPower(r,role)};
 });
 r.guard=false;r.dodging=false;r.summonTurns=0;r.burn=0;r.revengeReady=false;syncEnemies(r);
 r.questions=promptSet(r.stats);r.turn++;r.lastTurnAt=now;syncEnemies(r);
 r.message=(boss?'ボス':elite?'精鋭':'モンスター')+' '+size+'体出現！'+(modifier?' 変異：'+modifier:'');
}
export function createAdventure(areaId:string,mode:AdventureMode,stats:GearStats,now=Date.now(),difficulty:AdventureDifficulty='NORMAL'):AdventureRun{
 const area=WORLD_AREAS.find(a=>a.id===areaId);if(!area||!['hunt','boss','short','standard','hard','endless','roguelike','secret','bossrush','abyss','tamer'].includes(mode)||!DIFFICULTIES.includes(difficulty))throw Error('不明な冒険モード');
 const rooms=mode==='short'?3:mode==='standard'?5:mode==='hard'?8:mode==='endless'?9999:mode==='roguelike'?6:mode==='bossrush'?10:mode==='abyss'?9999:1;
 const duration=mode==='short'?180000:mode==='standard'?300000:mode==='hard'?600000:mode==='endless'?150000:mode==='roguelike'?480000:mode==='bossrush'?900000:150000;
 const r:AdventureRun={id:randomUUID(),areaId,mode,difficulty,secretName:mode==='secret'?pick(secretNames):undefined,killCounts:{},overdrive:0,overdriveTurns:0,chargeCount:0,phase:'fight',room:1,rooms,choices:[],enemyHp:0,enemyMaxHp:0,heroHp:stats.hp,maxHp:stats.hp,guard:false,energy:0,heals:mode==='hard'?3:2,turn:0,questions:promptSet(stats),startedAt:now,deadline:now+duration,serverNow:now,nextAttackAt:0,message:'',correct:0,miss:0,combo:0,maxCombo:0,stats,isBoss:false,isElite:false,treasures:0,fights:0,eliteWins:0,minHp:stats.hp,lastHit:0,lastTurnAt:now,burn:0,revengeReady:false};
 startFight(r,mode==='boss'||mode==='secret'||mode==='bossrush',false,now);return r;
}
function nextRoom(r:AdventureRun,now:number){
 if(r.room>=r.rooms){r.phase='won';r.message='攻略成功！ 戦利品を受け取ろう。';return;}
 r.room++;r.phase='choice';r.nextAttackAt=0;r.choices=r.room===r.rooms?['fight']:['elite',pick<DungeonChoice>(['rest','chest','trap','merchant','fight'])];
 if(r.mode==='roguelike')r.choices=['power','vitality','focus'];
 if(r.mode==='bossrush')r.choices=['fight'];
 if(r.mode==='abyss'||r.mode==='endless'){r.deadline=now+150000;if(r.room%5===0)r.choices=['fight','rest'];r.choices.push('exit');}
 r.message='次の部屋を選択';
}
function winFight(r:AdventureRun,now:number){r.fights++;if(r.isElite)r.eliteWins++;nextRoom(r,now);}
export function chooseDungeonRoom(r:AdventureRun,choice:DungeonChoice,now=Date.now()){
 advanceAdventure(r,now);if(r.phase!=='choice'||!r.choices.includes(choice))throw Error('部屋を選択できません。');
 if(choice==='exit'&&(r.mode==='endless'||r.mode==='abyss')){r.phase='won';r.message='戦利品を持って帰還！';return r;}
 if(r.mode==='roguelike'){
  if(choice==='power')r.stats.power+=14;
  if(choice==='vitality'){r.maxHp+=25;r.heroHp=Math.min(r.maxHp,r.heroHp+45);r.heals=Math.min(4,r.heals+1);}
  if(choice==='focus'){r.stats.heavyMult+=.2;r.stats.ultimateMult+=.15;}
  startFight(r,r.room===r.rooms,r.room%2===0&&r.room!==r.rooms,now);return r;
 }
 if(r.mode==='bossrush'||r.room===r.rooms||((r.mode==='endless'||r.mode==='abyss')&&r.room%5===0)){if(choice==='rest'){r.heroHp=Math.min(r.maxHp,r.heroHp+Math.round(r.maxHp*.3));r.heals=Math.min(4,r.heals+1);}startFight(r,true,false,now);return r;}
 if(choice==='fight'||choice==='elite'){startFight(r,false,choice==='elite',now);return r;}
 if(choice==='rest'){r.heroHp=Math.min(r.maxHp,r.heroHp+Math.round(r.maxHp*.35));r.heals=Math.min(3,r.heals+1);}
 if(choice==='chest')r.treasures++;
 if(choice==='trap'){r.heroHp=Math.max(1,r.heroHp-20);r.minHp=Math.min(r.minHp,r.heroHp);r.treasures+=2;}
 if(choice==='merchant'){r.heals=Math.min(3,r.heals+1);r.heroHp=Math.min(r.maxHp,r.heroHp+15);if(r.treasures>0)r.treasures--;}
 nextRoom(r,now);return r;
}
export function advanceAdventure(r:AdventureRun,now=Date.now()){
 if(r.phase==='won'||r.phase==='lost')return r;r.serverNow=now;
 if(now>=r.deadline){r.phase=(r.mode==='endless'||r.mode==='abyss')&&r.fights>0?'won':'lost';if(r.phase==='won'&&r.enemyHp>0)r.isBoss=false;r.message=r.phase==='won'?'探索終了！ 戦利品を持ち帰る。':'時間切れ！';return r;}
 if(r.phase!=='fight')return r;
 while(now>=r.nextAttackAt&&r.phase==='fight'){
  const enemy=r.enemies!.filter(e=>e.hp>0).sort((a,b)=>a.nextAttackAt-b.nextAttackAt)[0];if(!enemy)break;
  const aff=r.stats.affixes,p=rank(r);
  if((enemy.brokenUntil??0)>enemy.nextAttackAt){enemy.nextAttackAt=enemy.brokenUntil!;syncEnemies(r);continue;}
  if(enemy.kind==='barrier'){for(const ally of r.enemies!.filter(e=>e.hp>0))ally.barrier=Math.round(ally.maxHp*.08);}
  if(enemy.kind==='king'&&!enemy.spawned){const dead=r.enemies!.find(e=>e.hp===0);if(dead){enemy.spawned=true;const hp=Math.max(1,Math.round(enemy.maxHp*.15));Object.assign(dead,{name:'小スライム',role:'normal',kind:undefined,hp,maxHp:hp,barrier:0,nextAttackAt:now+4000});}}
  if(enemy.role==='healer'){
   const other=r.enemies!.filter(e=>e.hp>0&&e.hp<e.maxHp).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
   if(other){other.hp=Math.min(other.maxHp,other.hp+Math.ceil(other.maxHp*.08));r.message=enemy.name+' が仲間を回復！';}
  }else{
   const damage=r.guard||r.dodging?0:Math.max(4,Math.round(enemy.attackPower*(enemy.kind==='berserk'&&enemy.hp<enemy.maxHp*.5?1.5:enemy.kind==='glitch'?(randomInt(3)+1)*.5:1))-r.stats.defense)+(r.modifier==='猛毒'?3:0);
   if(r.dodging){r.dodging=false;r.message='回避成功！';}
   else if(r.guard){const reflect=(aff.guardian??0)+((enemy.nextAttackAt-(r.guardAt??0)<=1800)?12+(r.stats.counterBonus??0):0);hitEnemy(r,enemy,reflect);r.message='防御成功！'+(reflect?' 反撃 '+reflect:'');}
   else{r.heroHp=Math.max(0,r.heroHp-damage);r.minHp=Math.min(r.minHp,r.heroHp);r.revengeReady=true;r.message=enemy.name+' から '+damage+' ダメージ！';if(r.modifier==='吸血')enemy.hp=Math.min(enemy.maxHp,enemy.hp+damage);}
   r.guard=false;
  }
  enemy.hitsRemaining--;
  if(enemy.hitsRemaining>0){
   enemy.nextAttackAt+=Math.round(1800*DIFFICULTY_INTERVAL[p]);
   r.message+='（連撃 残り '+enemy.hitsRemaining+'回）';
  }else{
   enemy.hitsRemaining=enemy.hitsPerBurst;enemy.nextAttackAt+=Math.round(enemy.attackIntervalMs*(enemy.kind==='clock'&&r.turn%2===0?.65:1));
  }
  syncEnemies(r);
  if(r.heroHp<=0){r.phase=(r.mode==='endless'||r.mode==='abyss')&&r.fights>0?'won':'lost';if(r.phase==='won')r.isBoss=false;r.message=r.phase==='won'?'探索終了！ 戦利品を持ち帰る。':'敗北… 装備を見直して再挑戦！';}
  else if(r.enemyHp<=0)winFight(r,now);
 }return r;
}
export function performAdventureAction(r:AdventureRun,turn:number,skill:AdventureSkill,typed:string,now=Date.now(),targetId?:string){
 advanceAdventure(r,now);
 if(turn<r.turn)return r;
 if(r.phase!=='fight')return r;
 if(turn!==r.turn||!ADVENTURE_SKILLS.includes(skill)||typeof typed!=='string'||!/^[a-z-]{1,180}$/.test(typed))throw Error('入力データが不正です。');
 if(skill==='heal'&&r.heals<=0||skill==='ultimate'&&r.energy<4||skill==='guard'&&r.guard||skill==='dodge'&&(r.dodging||r.energy<1)||skill==='summon'&&((r.summonTurns??0)>0||r.energy<2)||skill==='charge'&&(r.chargeCount??0)>=3)throw Error('この技は今使えません。');
 const target=targetId?r.enemies!.find(e=>e.id===targetId&&e.hp>0):r.enemies!.find(e=>e.hp>0);
 if(!target)throw Error('敵を選択してください。');
 const fsm=new RomajiTypingFSM(r.questions[skill].reading);
 let correct=0,miss=0,combo=r.combo,maxCombo=r.maxCombo;
 for(const ch of typed){if(fsm.isComplete())throw Error('入力が長すぎます。');const hit=fsm.handleKey(ch).hit;if(hit){correct++;combo++;maxCombo=Math.max(maxCombo,combo);}else{miss++;combo=0;}}
 if(!fsm.isComplete())throw Error('単語が未完成です。');
 const elapsed=now-r.lastTurnAt;if(elapsed<correct*50||elapsed<typed.length*25)throw Error('入力速度が不正です。');
 r.correct+=correct;r.miss+=miss;r.combo=combo;r.maxCombo=maxCombo;r.lastTurnAt=now;r.lastHit=0;
 const s=r.stats,a=s.affixes;
 if(miss){r.overdrive=0;if(target.kind==='eater')target.hp=Math.min(target.maxHp,target.hp+miss*5);}else{r.overdrive=Math.min(100,(r.overdrive??0)+correct*2);if(r.overdrive===100&&!(r.overdriveTurns??0)){r.overdriveTurns=3;r.overdrive=0;}}
 if(skill==='guard'){r.guard=true;r.guardAt=now;r.message='次の攻撃を完全防御！';}
 else if(skill==='dodge'){r.dodging=true;r.energy--;r.message='次の攻撃を回避！';}
 else if(skill==='summon'){r.summonTurns=s.job==='summoner'?5:3;r.energy-=2;r.message='仲間召喚！';}
 else if(skill==='charge'){r.chargeCount=(r.chargeCount??0)+1;r.message='超必殺充填 '+r.chargeCount+'/3';if(r.chargeCount===3)r.energy=4;}
 else if(skill==='heal'){r.heroHp=Math.min(r.maxHp,r.heroHp+s.healing);r.heals--;r.message='回復魔法！';}
 else{
  const base=skill==='normal'?(36+s.power*.8)*s.normalMult:skill==='heavy'?(90+s.power*1.6)*s.heavyMult:(165+s.power*2)*s.ultimateMult;
  let mult=Math.min(1.5,1+r.combo/100);
  if((r.overdriveTurns??0)>0)mult+=.3;
  if(r.lastSkill&&r.lastSkill!==skill&&['normal','heavy','ultimate'].includes(r.lastSkill))mult+=.15;
  if(s.job==='berserker'&&r.heroHp<r.maxHp*.5)mult+=.3;
  if(skill==='ultimate'&&(r.chargeCount??0)>=3){mult+=.75;r.chargeCount=0;}
  if(s.element&&s.element===target.weakness)mult+=.35;if(s.element&&s.element===target.resistance)mult-=.2;
  if((target.brokenUntil??0)>now)mult+=.35;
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
  if(s.element==='fire')target.burn+=8;if(s.element==='ice'||s.element==='wind')target.nextAttackAt+=1500;
  if(s.element==='time'&&r.turn%3===0)target.nextAttackAt+=3000;
  if(s.element==='error')damage=Math.round(damage*(.85+randomInt(7)*.1));
  if(target.kind==='mirror'&&skill!=='normal'){const reflected=Math.min(12,Math.round(damage*.06));r.heroHp=Math.max(1,r.heroHp-reflected);r.minHp=Math.min(r.minHp,r.heroHp);damage=Math.round(damage*.75);}
  if(s.element==='light')r.heroHp=Math.min(r.maxHp,r.heroHp+8);
  if(s.element==='dark')r.heroHp=Math.min(r.maxHp,r.heroHp+Math.ceil(damage*.06));
  target.breakGauge=(target.breakGauge??0)+(skill==='normal'?1:2)+(s.element==='earth'?1:0);
  if(target.breakGauge>=5){target.breakGauge=0;target.brokenUntil=now+4500;target.nextAttackAt=Math.max(target.nextAttackAt,now+4500);}
  if(skill==='heavy'&&target.nextAttackAt-now<1200){target.nextAttackAt+=2500;}
  let total=hitEnemy(r,target,damage);
  if(skill!=='normal'||s.element==='thunder')for(const e of [...r.enemies!])if(e!==target&&e.hp>0)total+=hitEnemy(r,e,Math.round(damage*(skill==='ultimate'?.75:.45)));
  syncEnemies(r);r.lastHit=total;r.message=target.name+' への攻撃！ 合計 '+total+' ダメージ！';
  if(a.vampire)r.heroHp=Math.min(r.maxHp,r.heroHp+Math.ceil(total*a.vampire/100));
 }
 if((r.summonTurns??0)>0&&skill!=='summon'){const enemy=r.enemies!.find(e=>e.hp>0);if(enemy){const dealt=hitEnemy(r,enemy,s.petPower??12);r.message+='｜召喚 '+dealt+'ダメージ';}r.summonTurns!--;}
 if((r.overdriveTurns??0)>0)r.overdriveTurns!--;
 r.lastSkill=skill;syncEnemies(r);
 if(skill==='ultimate')r.energy=0;else if(skill!=='summon'&&skill!=='dodge')r.energy=Math.min(4,r.energy+1+(s.chargeBonus??0)+((a.overflow??0)>=20&&r.turn%2===0?1:0));
 r.turn++;r.questions=promptSet(s);
 if(r.enemyHp<=0)winFight(r,now);return r;
}
