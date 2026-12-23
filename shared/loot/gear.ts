/** PvE-only gear rules shared by client and server. */
export const SLOTS=['weapon','head','body','legs','accessory','relic'] as const;
export type GearSlot=typeof SLOTS[number];
export const SLOT_LABEL:Record<GearSlot,string>={weapon:'武器',head:'頭',body:'胴体',legs:'脚',accessory:'アクセサリー',relic:'魔導具'};
export const RARITIES=['COMMON','UNCOMMON','RARE','EPIC','LEGENDARY','MYTHIC','SECRET','DIVINE','ABYSSAL','EXISTENCE'] as const;
export type Rarity=typeof RARITIES[number];
export const RARITY_COLOR:Record<Rarity,string>={COMMON:'#cbd5e1',UNCOMMON:'#4ade80',RARE:'#60a5fa',EPIC:'#c084fc',LEGENDARY:'#fbbf24',MYTHIC:'#fb7185',SECRET:'#f0abfc',DIVINE:'#22d3ee',ABYSSAL:'#a78bfa',EXISTENCE:'#ff77bd'};
export type WeaponType='sword'|'greatsword'|'staff'|'bow'|'dual'|'book';
export const WEAPON_LABEL:Record<WeaponType,string>={sword:'ソード',greatsword:'大剣',staff:'魔法の杖',bow:'弓',dual:'双剣',book:'魔導書'};
export const AFFIXES=['combo','perfect','vampire','fire','ice','thunder','guardian','berserker','execution','fortune','overflow','revenge'] as const;
export type AffixId=typeof AFFIXES[number];
export const AFFIX_LABEL:Record<AffixId,string>={combo:'COMBO・連撃',perfect:'PERFECT・正確',vampire:'VAMPIRE・吸収',fire:'FIRE・炎上',ice:'ICE・凍結',thunder:'THUNDER・雷撃',guardian:'GUARDIAN・反撃',berserker:'BERSERKER・背水',execution:'EXECUTION・処刑',fortune:'FORTUNE・幸運',overflow:'OVERFLOW・充填',revenge:'REVENGE・報復'};
export type GearSet='flame'|'frost'|'rogue'|'holy'|'mage'|'travel';
export const SET_LABEL:Record<GearSet,string>={flame:'炎竜',frost:'氷結',rogue:'盗賊',holy:'聖騎士',mage:'魔導士',travel:'旅人'};
export const SET_EFFECT:Record<GearSet,string>={flame:'強魔法威力 +20%',frost:'敵攻撃間隔 +15%',rogue:'通常攻撃 +15%',holy:'最大HP +20・回復 +10',mage:'必殺技威力 +25%',travel:'素材 +20%'};
export interface GearItem {id:string;template:string;name:string;slot:GearSlot;rarity:Rarity;level:number;upgrade:number;power:number;hp:number;defense:number;weapon?:WeaponType;set?:GearSet;affixes:{id:AffixId;value:number}[];locked:boolean;source:string;awakened?:boolean;}
export interface LootProgress {items:GearItem[];equipped:Partial<Record<GearSlot,string>>;shards:number;victories:number;bossVictories:number;dungeonClears:number;highestTier:number;bestEndlessFloor?:number;difficultyClears?:Record<string,number>;enemyKills?:Record<string,number>;secretTickets?:number;secretBossWins?:number;arcadeStreak?:number;secretUnlocked:string[];lastReceipt?:LootReceipt;}
export interface LootReceipt {runId:string;coins:number;exp:number;materialId:string;materialQty:number;items:GearItem[];overflowShards:number;shards:number;message:string;}
export interface GearStats {power:number;hp:number;defense:number;weapon:WeaponType;affixes:Partial<Record<AffixId,number>>;sets:Partial<Record<GearSet,number>>;normalMult:number;heavyMult:number;ultimateMult:number;healing:number;attackInterval:number;materialMult:number;}
export interface GearTemplate {id:string;name:string;slot:GearSlot;weapon?:WeaponType;set?:GearSet}
const WEAPONS:GearTemplate[]=[{id:'blade',name:'旅人の剣',slot:'weapon',weapon:'sword'},{id:'great',name:'岩砕きの大剣',slot:'weapon',weapon:'greatsword'},{id:'staff',name:'星光の杖',slot:'weapon',weapon:'staff'},{id:'bow',name:'疾風の弓',slot:'weapon',weapon:'bow'},{id:'dual',name:'影の双剣',slot:'weapon',weapon:'dual'},{id:'book',name:'古代の魔導書',slot:'weapon',weapon:'book'}];
export const GEAR_TEMPLATES:GearTemplate[]=[...WEAPONS,...(Object.keys(SET_LABEL) as GearSet[]).flatMap(set=>SLOTS.filter(slot=>slot!=='weapon').map(slot=>({id:set+'-'+slot,name:SET_LABEL[set]+'の'+({head:'兜',body:'鎧',legs:'靴',accessory:'指輪',relic:'魔導具'} as Record<string,string>)[slot],slot,set})))];
export function emptyLoot():LootProgress{return {items:[],equipped:{},shards:0,victories:0,bossVictories:0,dungeonClears:0,highestTier:0,secretUnlocked:[]};}
export function upgradeCost(item:GearItem){return (item.upgrade+1)*3+RARITIES.indexOf(item.rarity)*2;}
export function rerollCost(item:GearItem){return 5+RARITIES.indexOf(item.rarity)*2;}
export function awakenCost(item:GearItem){return 30+RARITIES.indexOf(item.rarity)*10;}
export function salvageValue(item:GearItem){return 1+RARITIES.indexOf(item.rarity)*2+item.upgrade*2;}
export function gearRating(item:GearItem){return Math.round((item.power*3+item.hp+item.defense*4+item.affixes.reduce((sum,a)=>sum+a.value,0))*(1+item.upgrade*.1+(item.awakened?.35:0)));}
export function statsForLoot(loot:LootProgress):GearStats {
 const s:GearStats={power:0,hp:100,defense:0,weapon:'sword',affixes:{},sets:{},normalMult:1,heavyMult:1,ultimateMult:1,healing:45,attackInterval:1,materialMult:1};
 for(const slot of SLOTS){const item=loot.items.find(x=>x.id===loot.equipped[slot]&&x.slot===slot);if(!item)continue;const m=1+item.upgrade*.1+(item.awakened?.35:0);s.power+=Math.round(item.power*m);s.hp+=Math.round(item.hp*m);s.defense+=Math.round(item.defense*m);if(item.weapon)s.weapon=item.weapon;if(item.set)s.sets[item.set]=(s.sets[item.set]??0)+1;for(const a of item.affixes)s.affixes[a.id]=Math.min(50,(s.affixes[a.id]??0)+Math.round(a.value*m));}
 if((s.sets.flame??0)>=3)s.heavyMult+=.2;if((s.sets.frost??0)>=3)s.attackInterval+=.15;if((s.sets.rogue??0)>=3)s.normalMult+=.15;if((s.sets.holy??0)>=3){s.hp+=20;s.healing+=10;}if((s.sets.mage??0)>=3)s.ultimateMult+=.25;if((s.sets.travel??0)>=3)s.materialMult+=.2;
 if(s.weapon==='sword')s.normalMult+=.1;if(s.weapon==='greatsword'){s.heavyMult+=.35;s.normalMult-=.15;}if(s.weapon==='staff'){s.heavyMult+=.25;s.ultimateMult+=.1;}if(s.weapon==='bow')s.affixes.perfect=Math.min(50,(s.affixes.perfect??0)+15);if(s.weapon==='dual')s.normalMult+=.3;if(s.weapon==='book'){s.healing+=10;s.ultimateMult+=.2;}
 s.power=Math.min(420,s.power);s.hp=Math.min(550,s.hp);s.defense=Math.min(65,s.defense);return s;
}
export type AdventureSkill='normal'|'heavy'|'guard'|'heal'|'ultimate';
export const ADVENTURE_SKILLS:AdventureSkill[]=['normal','heavy','guard','heal','ultimate'];
export const DIFFICULTIES=['EASY','NORMAL','HARD','EXPERT','MASTER','NIGHTMARE','HELL','ABYSS','INFERNO','IMPOSSIBLE'] as const;
export type AdventureDifficulty=typeof DIFFICULTIES[number];
export const DIFFICULTY_HP=[.7,1,1.5,2,3,5,8,12,18,25];
// Relative to NORMAL. All gameplay values are applied by the authoritative server.
export const DIFFICULTY_ATTACK=[.85,1,1.2,1.4,1.65,1.9,2.15,2.4,2.7,3];
export const DIFFICULTY_INTERVAL=[1.12,1,.92,.84,.76,.68,.6,.53,.46,.4];
export const DIFFICULTY_BURST=[1,1,1,1,2,2,2,3,3,4];
export const DIFFICULTY_PROMPT=[1,1,1.125,1.25,1.375,1.5,1.625,1.75,1.875,2];
export const DIFFICULTY_REWARD=[.8,1,1.5,2,3,4,5,7,10,15];
export type EnemyRole='normal'|'tank'|'healer'|'striker'|'boss';
export interface AdventureEnemy {id:string;name:string;role:EnemyRole;hp:number;maxHp:number;nextAttackAt:number;burn:number;hitsPerBurst:number;hitsRemaining:number;attackIntervalMs:number;attackPower:number;}
export type AdventureMode='hunt'|'boss'|'short'|'standard'|'hard'|'endless'|'roguelike'|'secret';
export type AdventurePhase='fight'|'choice'|'won'|'lost';
export type DungeonChoice='fight'|'elite'|'rest'|'chest'|'trap'|'merchant'|'exit'|'power'|'vitality'|'focus';
export interface AdventureState {
 id:string;areaId:string;mode:AdventureMode;difficulty?:AdventureDifficulty;enemies?:AdventureEnemy[];modifier?:string;killCounts?:Record<string,number>;secretName?:string;phase:AdventurePhase;room:number;rooms:number;choices:DungeonChoice[];enemyHp:number;enemyMaxHp:number;heroHp:number;maxHp:number;guard:boolean;energy:number;heals:number;turn:number;questions:Record<AdventureSkill,{display:string;reading:string}>;startedAt:number;deadline:number;serverNow:number;nextAttackAt:number;message:string;correct:number;miss:number;combo:number;maxCombo:number;stats:GearStats;isBoss:boolean;isElite:boolean;treasures:number;fights:number;eliteWins:number;minHp:number;lastHit:number;
}
