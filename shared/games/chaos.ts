import type {ArcadeAction, RoomPlayMode} from '../types/index.js';
export const CHAOS_MODES=['TYPING_ESCAPE','SPELL_DUEL','TYPING_DEFENSE','CHAOS_COOKING','TREASURE_RACE','WORLD_RAID','COOP_DUNGEON'] as const;
export type ChaosMode=typeof CHAOS_MODES[number];
type ModeConfig={name:string;icon:string;description:string;duration:number;coop:boolean;maxPlayers:number;actions:Partial<Record<ArcadeAction,string>>};
export const CHAOS_CONFIG:Record<ChaosMode,ModeConfig>={
 TYPING_ESCAPE:{name:'TYPING ESCAPE',icon:'🚪',description:'3つの扉を解錠！怪物に追いつかれる前に全員で脱出',duration:120,coop:true,maxPlayers:4,actions:{boost:'🔑 鍵を2個進める',shield:'🫥 隠れる・安全度回復'}},
 SPELL_DUEL:{name:'SPELL DUEL',icon:'🔮',description:'呪文を撃ち合い、必殺魔法とバリアで生き残る',duration:90,coop:false,maxPlayers:8,actions:{boost:'🔥 強魔法',shield:'🛡 バリア'}},
 TYPING_DEFENSE:{name:'TYPING DEFENSE',icon:'🏰',description:'3ウェーブの敵を撃退。砲台を強化して拠点を守る',duration:120,coop:true,maxPlayers:4,actions:{boost:'⚙ 砲台強化',shield:'🔧 拠点修理'}},
 CHAOS_COOKING:{name:'CHAOS COOKING',icon:'🍳',description:'食材・調理・盛り付けの3工程で注文を完成',duration:120,coop:true,maxPlayers:4,actions:{boost:'🍱 追加料理を提供',shield:'🧯 厨房を整える'}},
 TREASURE_RACE:{name:'TREASURE RACE',icon:'💎',description:'ランダムな宝箱を開け、制限時間内の合計価値を競う',duration:90,coop:false,maxPlayers:8,actions:{boost:'🎁 大きな宝箱'}},
 WORLD_RAID:{name:'WORLD RAID',icon:'🐉',description:'仲間とレイドボスを攻撃。終了時の貢献を全体討伐に加算',duration:120,coop:true,maxPlayers:8,actions:{boost:'⚡ 大ダメージ',shield:'💚 チーム回復'}},
 COOP_DUNGEON:{name:'CO-OP DUNGEON',icon:'⚔',description:'探索・精鋭・ボスの3階層を協力攻略',duration:180,coop:true,maxPlayers:4,actions:{boost:'⚔ 合体攻撃',shield:'💚 チーム回復'}},
};
export function isChaosMode(mode:RoomPlayMode|undefined):mode is ChaosMode{return !!mode&&CHAOS_MODES.includes(mode as ChaosMode);}
export function isArcadeMode(mode:RoomPlayMode|undefined){return mode==='PARTY_BOMB'||mode==='CHAOS_RACE'||isChaosMode(mode);}
export function isCoopChaos(mode:RoomPlayMode|undefined){return isChaosMode(mode)&&CHAOS_CONFIG[mode].coop;}
export const CHAOS_DIFFICULTIES=['easy','normal','hard'] as const;
export type ChaosDifficulty=typeof CHAOS_DIFFICULTIES[number];
export const ROOM_DURATIONS=[60,90,120,180] as const;
export const COOKING_WORDS=['たまご','やさい','にく','さかな','きる','やく','にる','まぜる','もりつけ','おさら','ソース','できあがり'] as const;
