import type {ArcadeAction,RoomPlayMode} from '../types/index.js';
import type {CosmeticItem} from '../types/index.js';
export const PARTY_RULES=['OVERHEAT','PERFECT','DOUBLE','REVENGE','RANDOM_SKILL','ONE_MISS','FINAL_RUSH','SHORT_WORD','CHAOS'] as const;
export type PartyRule=typeof PARTY_RULES[number];
export const PARTY_ELEMENTS=['炎','氷','雷','風','地','光','闇','時空','ERROR'] as const;
export const CARD_TYPES=['斬撃','爆発','防御','反撃','治療','吸収'] as const;
export const PARTY_CARDS=PARTY_ELEMENTS.flatMap((element,e)=>CARD_TYPES.map((type,t)=>({id:'card-'+e+'-'+t,name:element+'の'+type,element:e,type:t,power:[18,25,15,19,22,15][t]+e%3*2})));
export const DEFAULT_CARDS=['card-0-0','card-1-2','card-5-4'];
export const CARD_ACTIONS=['boost','shield','jam'] as const;
export const CPU_LEVELS=[70,100,130,160,200,240,290,350,420,520];
export const PARTY_MODES=['PARTY_BOMB','CHAOS_RACE','TYPING_ESCAPE','SPELL_DUEL','TYPING_DEFENSE','CHAOS_COOKING','TREASURE_RACE','WORLD_RAID','COOP_DUNGEON','WORD_CARD','TYPING_TOWER','WORD_CONQUEST','TYPING_FACTORY','TYPING_SHOOTER','TYPING_GHOST','TYPING_HEIST','TYPING_DISASTER','TYPING_ALCHEMY','MONSTER_ARENA','TYPING_ERROR','TYPING_WAR','PARTY_CUP'] as const;
export type PartyMastery={xp:number;matches:number;wins:number;streak:number;bestStreak:number;bestScore:number;perfect:number;season:string;seasonWins:number;ghost?:{intervals:number[];cpm:number}};
export function partyLevel(xp:number){return Math.min(100,Math.floor(Math.sqrt(xp/18))+1);}
export function partySeason(now=Date.now()){return new Date(now).toISOString().slice(0,7);}
export function partyRewardId(mode:string,level:number){return 'party-'+mode.toLowerCase()+'-'+level;}
export const PARTY_MILESTONES=[5,10,25,50,100] as const;
export const PARTY_COSMETICS:CosmeticItem[]=PARTY_MODES.flatMap(mode=>PARTY_MILESTONES.map(level=>({id:partyRewardId(mode,level),category:level===5?'ICON':level===10?'SKIN':level===25?'EMOTE':level===50?'PET':'TITLE',nameJa:mode.replaceAll('_',' ')+' '+({5:'アイコン',10:'スキン',25:'エモート',50:'相棒',100:'GOD'}[level]),description:'モード熟練度 Lv.'+level+' の達成報酬',accentColor:'#'+['4ade80','60a5fa','e879f9','fbbf24','f87171'][PARTY_MILESTONES.indexOf(level)],glyph:level===50?'★':level===100?'♛':'◆',priceCoins:0,giftOnly:true}))) as CosmeticItem[];
export function actionCard(deck:string[]|undefined,action:ArcadeAction){return PARTY_CARDS.find(c=>c.id===(deck??DEFAULT_CARDS)[CARD_ACTIONS.indexOf(action)]);}

export function seasonalPartyCosmetic(id:string):CosmeticItem|undefined{
 const m=/^party-season-(\d{4}-\d{2})$/.exec(id);if(!m)return undefined;return {id,category:'TITLE',nameJa:m[1]+' PARTY CHAMPION',description:'対象月のミニゲーム10勝達成報酬',priceCoins:0,accentColor:'#fbbf24',glyph:'♛',giftOnly:true};
}
