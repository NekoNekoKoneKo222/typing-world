import type {LootProgress} from '../loot/gear.js';
export type UserRole = 'OWNER' | 'ADMIN' | 'MODERATOR' | 'TEACHER' | 'PLAYER';

export type GameModeId =
  | 'BATTLE'
  | 'ADVENTURE'
  | 'LIFE'
  | 'PARTY'
  | 'TRAINING'
  | 'RANKING'
  | 'COLLECTION'
  | 'QUESTS'
  | 'FRIENDS'
  | 'WORLD';

export type TrainingSubMode =
  | 'WORD'
  | 'SENTENCE'
  | 'SPEED'
  | 'ACCURACY'
  | 'WEAK_POINT'
  | 'DAILY_TEST'
  | 'EXAM'
  | 'FOCUS' | 'HOME' | 'GHOST' | 'PAIR' | 'ENDLESS' | 'PERFECT' | 'PRACTICAL';

export type GameCenterMode = 'RACE' | 'BATTLE' | 'SURVIVAL' | 'QUIZ';

export type PartyMiniGameId =
  | 'TYPING_BOMB'
  | 'COOP_DEFENSE'
  | 'TYPING_COOKING'
  | 'WORD_COLLECTOR'
  | 'BOSS_RUSH'
  | 'CHAOS_MODE';

export interface QuizQuestion {
  id: string;
  category: string;
  question: string;
  answerDisplay: string;
  reading: string;
  hint: string;
}

export interface BattleMonsterConfig {
  id: 'goblin' | 'golem' | 'dragon';
  name: string;
  title: string;
  level: number;
  maxHp: number;
  attackPower: number;
  attackIntervalSec: number;
  defenseWindowSec: number;
  difficultyLabel: string;
  rewardMultiplier: number;
}

export interface GameCenterSubmission {
  mode: GameCenterMode;
  won: boolean;
  score: number;
  durationMs: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  missKeystrokes: number;
  completedWords: number;
  maxCombo: number;
  weakKeys: Record<string, number>;
  detailLabel: string;
  rewardMultiplier?: number;
}

export interface GameCenterResult {
  id: string;
  mode: GameCenterMode;
  won: boolean;
  score: number;
  cpm: number;
  accuracy: number;
  maxCombo: number;
  completedWords: number;
  durationMs: number;
  expGained: number;
  coinsGained: number;
  masteryType: 'battle' | 'party';
  masteryGained: number;
  leveledUp: boolean;
  newLevel: number;
  rank: 'S' | 'A' | 'B' | 'C';
  detailLabel: string;
  profile: UserProfile;
  stats: TypingStatsSummary;
}

export interface UserProfile {
  userId: string;
  accountCode: string;
  displayName: string;
  role: UserRole;
  classId: string | null;
  className: string | null;
  level: number;
  exp: number;
  nextLevelExp: number;
  coins: number;
  title: string;
  avatarSkin: string;
  petId: string;
  iconId?: string;
  emoteId?: string;
  battleMastery: number;
  adventureMastery: number;
  lifeMastery: number;
  partyMastery: number;
}

export interface LearningSessionRecord {
  mode: string;
  cpm: number;
  accuracy: number;
  durationMs: number;
  completedWords: number;
  createdAt: string;
}

export interface KeyLearningStat { hits:number; misses:number; intervalSumMs:number; intervalSamples:number; }
export interface TypingStatsSummary {
  totalCorrect?:number;
  perfectRuns?:number;
  submittedSessionIds?:string[];
  pairMisses?:Record<string,number>;
  ghostBest?:number;
  keyStats?: Record<string,KeyLearningStat>;
  examRank?: number;
  measuredSessions?: number;
  recentSessions?: LearningSessionRecord[];
  bestCpm: number;
  avgCpm: number;
  avgAccuracy: number;
  bestCombo: number;
  totalSessions: number;
  totalPracticeSec: number;
  weakKeys: Record<string, number>;
  weakWords: Record<string, number>;
  bestModeScore?: number;
}

export interface ClassRoomInfo {
  id: string;
  classCode: string;
  name: string;
  schoolName: string;
  teacherId: string;
  teacherName: string;
  isActive: boolean;
  memberCount: number;
  createdAt: string;
}

export interface ClassMemberSummary {
  examRank?: number;
  keyStats?: Record<string,KeyLearningStat>;
  measuredSessions?: number;
  recentSessions?: LearningSessionRecord[];
  userId: string;
  accountCode: string;
  displayName: string;
  role: UserRole;
  isActive?: boolean;
  level: number;
  bestCpm: number;
  avgCpm?: number;
  avgAccuracy: number;
  totalSessions: number;
  totalPracticeSec?: number;
  weakKeys?: Record<string, number>;
  joinedAt: string;
}

export interface TypingQuestion {
  id: string;
  display: string;
  reading: string; // Hiragana (or ASCII for key training)
  category: 'BASIC' | 'RPG' | 'SCHOOL' | 'PROVERB' | 'SEASON' | 'GEOGRAPHY' | 'FOOD' | 'DAILY' | 'SCIENCE' | 'SOCIAL' | 'ENGLISH' | 'TECH' | 'KEYS';
  difficulty: 1 | 2 | 3;
}

export interface TypingSessionSubmission {
  sessionId?:string;
  pairMisses?:Record<string,number>;
  keyStats?: Record<string,KeyLearningStat>;
  mode: TrainingSubMode;
  durationMs: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  missKeystrokes: number;
  completedWords: number;
  maxCombo: number;
  weakKeys: Record<string, number>;
  weakWords: Record<string, number>;
  questionIds: string[];
}

export interface VerifiedTypingResult {
  id: string;
  mode: TrainingSubMode;
  cpm: number;
  accuracy: number;
  missRate: number;
  maxCombo: number;
  completedWords: number;
  durationMs: number;
  expGained: number;
  coinsGained: number;
  leveledUp: boolean;
  newLevel: number;
  rank: 'S' | 'A' | 'B' | 'C';
  verified: boolean;
  profile: UserProfile;
  stats: TypingStatsSummary;
  createdAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category: 'INFO' | 'EVENT' | 'UPDATE' | 'MAINTENANCE';
  createdAt: string;
}

export interface EventBannerInfo {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  periodLabel: string;
  badge: string;
}

export interface AuthSession {
  token: string;
  profile: UserProfile;
  stats: TypingStatsSummary;
}

export interface RegisterWithClassRequest {
  classCode: string;
  displayName: string;
}

export interface RegisterWithClassResponse {
  accountCode: string;
  generatedPassword: string; // Shown ONCE to the student
  token: string;
  profile: UserProfile;
  stats: TypingStatsSummary;
}

export interface LoginRequest {
  accountCode: string;
  password: string;
}

export type RankingScope = 'GLOBAL' | 'CLASS';
export type RankingSortBy = 'CPM' | 'ACCURACY' | 'LEVEL' | 'SCORE';

export interface RankingEntry {
  rank: number;
  userId?: string;
  displayName: string;
  classId?: string | null;
  className: string;
  level: number;
  bestCpm: number;
  avgAccuracy: number;
  bestModeScore?: number;
  title: string;
}

export interface GameModeMeta {
  id: GameModeId;
  labelEn: string;
  labelJa: string;
  shortDesc: string;
  phase: number;
  playable: boolean;
  accentColor: string;
  iconGlyph: string;
  buildingPos: { rx: number; ry: number };
}

// ==================== PHASE 3: ONLINE ROOMS & FRIENDS ====================
export type RoomPlayMode = 'VERSUS_RACE' | 'COOP_BOSS' | 'PARTY_BOMB' | 'CHAOS_RACE' | 'TYPING_ESCAPE' | 'SPELL_DUEL' | 'TYPING_DEFENSE' | 'CHAOS_COOKING' | 'TREASURE_RACE' | 'WORLD_RAID' | 'COOP_DUNGEON' | 'WORD_CARD' | 'TYPING_TOWER' | 'WORD_CONQUEST' | 'TYPING_FACTORY' | 'TYPING_SHOOTER' | 'TYPING_GHOST' | 'TYPING_HEIST' | 'TYPING_DISASTER' | 'TYPING_ALCHEMY' | 'MONSTER_ARENA' | 'TYPING_ERROR' | 'TYPING_WAR' | 'PARTY_CUP';

export interface RoomParticipant {
  id: string;
  displayName: string;
  level: number;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  progress: number; // 0..100
  score: number;
  cpm: number;
  avatarSkin: string;
  cardDeck?: ArcadeAction[]; advancedDeck?:string[]; loadout?:string; ghostIntervals?:number[];
}

export type ArcadeAction = 'boost' | 'jam' | 'shield';
export interface ArcadePlayer {
  wordIndex: number; keys: number; misses?:number; charge: number; shield: boolean; eliminated: boolean;
  lastWordAt: number; claimed: boolean; hp?:number; damage?:number; teamId?:number; cards?:ArcadeAction[]; combo?:number; bestCombo?:number; intervals?:number[]; bag?:number; bank?:number; materials?:number; armor?:number; energy?:number; element?:number; ghostIndex?:number; lastScore?:number;
}
export interface ArcadeState {
  matchId: string; endsAt: number; serverNow: number;
  holderId?: string; fuseEndsAt?: number; event: string;
  players: Record<string, ArcadePlayer>;
  party?:{rule?:import('../games/party.js').PartyRule;nextRuleAt:number;rotate?:boolean;variant:string;nextEventAt:number;eventIndex:number;enemyHp?:number[];fort?:number[];orders?:number;resource?:number;bossParts?:number[];bombIds?:string[];bombType?:string;lastTick?:number};
  conquestTick?:number; territories?:number[]; teamScores?:number[]; winningTeam?:number;
  team?: {progress:number;target:number;hp:number;maxHp:number;stage:number;stages:number;nextHazardAt:number;upgrades:number;cleared:boolean};
}
export interface OnlineRoomInfo {
  id: string;
  roomCode: string;
  name: string;
  isPublic: boolean;
  playMode: RoomPlayMode;
  maxPlayers: number; // up to 8
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  hostId: string;
  participants: RoomParticipant[];
  botFill?: boolean;
  enhanced?:boolean; randomRules?:boolean; cpuLevel?:number; ghostFriend?:string;
  cup?:{total:number;round:number;scores:Record<string,number>;history:{mode:RoomPlayMode;winnerId?:string;points:Record<string,number>}[];accountedMatch?:string;finished?:boolean};

  durationSec?:number; difficulty?:'easy'|'normal'|'hard';
  arcade?: ArcadeState;
  matchStartedAt?: number;
  matchQuestions?: TypingQuestion[];
  winnerId?: string;
  createdAt: string;
}

export interface FriendEntry {
  userId: string;
  accountCode: string;
  displayName: string;
  level: number;
  title: string;
  status: 'ONLINE' | 'IN_GAME' | 'OFFLINE';
  bestCpm: number;
  roomCode?: string | null;
}

// ==================== PHASE 4: WORLD, ADVENTURE, LIFE, COLLECTION ====================
export type WorldAreaId =
  | 'START_TOWN'
  | 'GREEN_FOREST'
  | 'MINING_CAVE'
  | 'DESERT_KINGDOM'
  | 'FROZEN_LAND'
  | 'OCEAN_WORLD'
  | 'VOLCANO'
  | 'SKY_ISLAND';

export type MaterialId =
  | 'wood'
  | 'herb'
  | 'iron_ore'
  | 'crystal'
  | 'wheat'
  | 'berry'
  | 'fish'
  | 'dragon_scale';

export interface WorldAreaConfig {
  id: WorldAreaId;
  nameEn: string;
  nameJa: string;
  description: string;
  recommendedLevel: number;
  themeColor: string;
  icon: string;
  monsterName: string;
  monsterHp: number;
  bossName: string;
  bossHp: number;
  bossSpriteId: 'goblin' | 'golem' | 'dragon';
  dropMaterial: MaterialId;
  rewardCoins: number;
  rewardExp: number;
  prompts: { display: string; reading: string }[];
}

export interface QuestItem {
  id: string;
  category: 'DAILY' | 'WEEKLY' | 'STORY';
  title: string;
  description: string;
  targetCount: number;
  currentCount: number;
  rewardCoins: number;
  rewardExp: number;
  rewardItemId?: string;
  claimed: boolean;
}

export type LifeActivityId = 'FARMING' | 'MINING' | 'FISHING' | 'COOKING' | 'BUILDING';

export interface LifeState {
  materials: Record<MaterialId, number>;
  dishesCooked: number;
  cropsHarvested: number;
  fishCaught: number;
  oresMined: number;
  townBuildings: Record<string, number>; // buildingId -> level (0..5)
  placedDecorations: string[];
}

export type CosmeticCategory = 'SKIN' | 'PET' | 'TITLE' | 'ICON' | 'DECOR' | 'EMOTE';

export interface CosmeticItem {
  giftOnly?: boolean;
  id: string;
  category: CosmeticCategory;
  nameJa: string;
  description: string;
  priceCoins: number;
  glyph: string;
  accentColor: string;
  unlockHint?: string;
}

export interface GiftNotice {id:string;itemId:string;from:string;at:string;read:boolean}
export interface PlayerWorldProgress {
  loot?:LootProgress;
  partyAchievements?:string[];partyMastery?:Partial<Record<RoomPlayMode,import('../games/party.js').PartyMastery>>;
  arcadeMatches?:number;arcadeWins?:number;bombWins?:number;chaosWins?:number;
  gifts?:GiftNotice[];
  petExp?:Record<string,number>;
  favoritePets?:string[];
  clearedAreas: WorldAreaId[];
  defeatedBosses: WorldAreaId[];
  ownedCosmetics: string[];
  equipped: {
    skin: string;
    pet: string;
    title: string;
    icon: string;
    emote: string;
  };
  life: LifeState;
  quests: QuestItem[];
  eventPoints: number;
  eventBossClears: number;
}

// ==================== PHASE 5 & 6: ADMIN & LIVE SERVICE ====================
export type SeasonalEventId =
  | 'WORLD_OPENING'
  | 'FOREST_FESTIVAL'
  | 'SUMMER_CHAOS'
  | 'HALLOWEEN_NIGHT'
  | 'WINTER_PARTY';

export interface SeasonalEventConfig {
  id: SeasonalEventId;
  code: string;
  title: string;
  subtitle: string;
  periodLabel: string;
  badge: string;
  themeColor: string;
  coinMultiplier: number;
  bossName: string;
  bossHp: number;
  bossSpriteId: 'goblin' | 'golem' | 'dragon';
  prompts: { display: string; reading: string }[];
}

export interface TournamentClassStanding {
  rank: number;
  classId: string;
  className: string;
  schoolName: string;
  totalPoints: number;
  avgCpm: number;
  participants: number;
}

export interface MaintenanceState {
  enabled: boolean;
  message: string;
}

export interface ServerControlState extends MaintenanceState {
  reloadRevision: string;
}
