import {PARTY_CARDS,PARTY_COSMETICS,CPU_LEVELS,PARTY_MODES,partySeason,partyLevel,seasonalPartyCosmetic} from '../../shared/games/party.js';
import {accountCup,nextCupMode,recordMastery} from './games/party.js';
import {JOBS,ELEMENTS,TALENTS,RUNES,GEMS,PET_MONSTERS,type Job,type Element,type Talent,type Rune,type Gem,type BattlePet} from '../../shared/loot/strategy.js';
import {createAdventure,advanceAdventure,performAdventureAction,chooseDungeonRoom,type AdventureRun} from './games/adventure.js';
import {rollGear,storeGear,secretGear,INVENTORY_LIMIT,rerollGearAffix} from './games/loot.js';
import {emptyLoot,statsForLoot,SLOTS,RARITIES,salvageValue,upgradeCost,rerollCost,awakenCost,DIFFICULTIES,DIFFICULTY_REWARD,type AdventureDifficulty,type GearSlot,type LootReceipt,type AdventureMode,type AdventureSkill,type DungeonChoice} from '../../shared/loot/gear.js';
import {RomajiTypingFSM} from '../../shared/typing/romajiEngine.js';
import {isArcade,initArcade,advanceArcade,arcadeWord,arcadeAction,arcadeLeave} from './games/arcade.js';
import {isChaosMode,isCoopChaos,arcadeWon,CHAOS_CONFIG,ROOM_DURATIONS,CHAOS_DIFFICULTIES,type ChaosDifficulty} from '../../shared/games/chaos.js';
import {chaosQuestions} from './games/chaos.js';
import type {ArcadeAction} from '../../shared/types/index.js';
import { unlockEvolution } from '../../shared/constants/evolution.js';
import { examRank, EXAM_SECONDS } from '../../shared/constants/academy.js';
import { LEARNING_QUESTIONS, selectLearningQuestions, isJapaneseQuestion } from '../../shared/constants/learningQuestions.js';
import {
  GAME_MODES,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_TYPING_QUESTIONS,
  expRequiredForLevel,
} from '../../shared/constants/gameModes.js';
import {
  COSMETIC_CATALOG,
  INITIAL_QUESTS,
  SEASONAL_EVENTS,
  TOWN_BUILDINGS,
  WORLD_AREAS,
} from '../../shared/constants/worldData.js';
import type {
  AnnouncementItem,
  AuthSession,
  ClassMemberSummary,
  ClassRoomInfo,
  CosmeticItem,
  EventBannerInfo,
  FriendEntry,
  GameCenterResult,
  GameCenterSubmission,
  GameModeMeta,
  LifeActivityId,
  MaintenanceState,
  MaterialId,
  OnlineRoomInfo,
  PlayerWorldProgress,
  QuestItem,
  RankingEntry,
  RankingScope,
  RankingSortBy,
  RegisterWithClassResponse,
  RoomParticipant,
  RoomPlayMode,
  SeasonalEventConfig,
  SeasonalEventId,
  TournamentClassStanding,
  TypingQuestion,
  TypingSessionSubmission,
  TypingStatsSummary,
  UserProfile,
  UserRole,
  VerifiedTypingResult,
  WorldAreaId,
} from '../../shared/types/index.js';
import {
  hasRolePermission,
  normalizeClassCode,
  validateDisplayName,
} from '../../shared/utils/security.js';
import { randomUUID } from 'node:crypto';
import { generateSecurePassword, generateAccountCode, generateClassCode, hashPassword, verifyPassword, signSessionToken } from './auth/cryptoAuth.js';

interface StoredUser {
  userId: string;
  accountCode: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  profile: UserProfile;
  stats: TypingStatsSummary;
  joinedAt: string;
}

interface LocalClassRecord extends ClassRoomInfo {
  memberIds: string[];
}

export interface LobbyBootstrapData {
  profile: UserProfile;
  stats: TypingStatsSummary;
  modes: GameModeMeta[];
  announcements: AnnouncementItem[];
  eventBanner: EventBannerInfo;
  activeEvent: SeasonalEventConfig;
  maintenance: MaintenanceState;
  rankings: RankingEntry[];
  onlineCount: number;
  connectionMode: 'online';
  worldProgress: PlayerWorldProgress;
}

function createDefaultWorldProgress(): PlayerWorldProgress {
  return {
    clearedAreas: [],
    defeatedBosses: [],
    ownedCosmetics: [
      'student_blue',
      'slime_mint',
      'title_beginner',
      'icon_wizard',
      'emote_cheer',
    ],
    equipped: {
      skin: 'student_blue',
      pet: 'slime_mint',
      title: 'title_beginner',
      icon: 'icon_wizard',
      emote: 'emote_cheer',
    },
    life: {
      materials: {
        wood: 4,
        herb: 2,
        iron_ore: 2,
        crystal: 1,
        wheat: 3,
        berry: 2,
        fish: 2,
        dragon_scale: 0,
      },
      dishesCooked: 0,
      cropsHarvested: 0,
      fishCaught: 0,
      oresMined: 0,
      townBuildings: {
        farm_plot: 1,
        forge_house: 0,
        harbor_pier: 0,
        guild_tavern: 0,
        star_tower: 0,
      },
      placedDecorations: [],
    },
    quests: INITIAL_QUESTS.map((q) => ({ ...q })),
    eventPoints: 0,
    eventBossClears: 0,
  };
}

const BOT_NAMES = ['そらまる', 'ことね', 'りく', 'みお', 'はるき', 'ゆい', 'れん', 'あおい'];

export class GameService {
  private adventureRuns=new Map<string,AdventureRun>();
  private users = new Map<string, StoredUser>();
  private classes = new Map<string, LocalClassRecord>();
  private announcements: AnnouncementItem[] = [...INITIAL_ANNOUNCEMENTS];
  private questions: TypingQuestion[] = [...INITIAL_TYPING_QUESTIONS];
  private learningCatalogVersion = 2;
  private customCosmetics:CosmeticItem[]=[];
  private giftHistory:{actor:string;recipient:string;itemId:string;at:string}[]=[];
  private schoolMode=false;
  private customEvent:{name:string;targetCpm:number;endsAt:string;results:Record<string,{name:string;cpm:number}>}|null=null;
  private catalog():CosmeticItem[]{const ids=new Set<string>(['party-season-'+partySeason()]);for(const p of this.worldProgressByUser.values())for(const id of p.ownedCosmetics)if(id.startsWith('party-season-'))ids.add(id);return [...COSMETIC_CATALOG,...PARTY_COSMETICS,...[...ids].map(seasonalPartyCosmetic).filter((x):x is CosmeticItem=>!!x),...this.customCosmetics];}
  public isSchoolMode():boolean{return this.schoolMode;}
  public setSchoolMode(enabled:boolean):boolean{this.requireRole('ADMIN');this.schoolMode=enabled===true;return this.schoolMode;}
  public createCosmetic(category:string,name:string,color:string,description:string):CosmeticItem{this.requireRole('ADMIN');if(!['SKIN','PET','TITLE'].includes(category)||!name.trim()||name.length>32||!/^#[0-9a-f]{6}$/i.test(color)||this.customCosmetics.length>=200)throw Error('登録内容が不正です');const item:CosmeticItem={id:'custom-'+randomUUID(),category:category as CosmeticItem['category'],nameJa:name.trim(),description:description.slice(0,100),accentColor:color,glyph:category==='PET'?'PET':category==='SKIN'?'SKIN':'TITLE',priceCoins:0,giftOnly:true};this.customCosmetics.push(item);return item;}
  public createTypingEvent(name:string,targetCpm:number,minutes:number):void{this.requireRole('ADMIN');if(!name.trim()||name.length>50||!Number.isInteger(targetCpm)||targetCpm<10||targetCpm>1200||!Number.isInteger(minutes)||minutes<1||minutes>10080)throw Error('イベント設定が不正です');this.customEvent={name:name.trim(),targetCpm,endsAt:new Date(Date.now()+minutes*60000).toISOString(),results:{}};}
  public markGiftsRead():void{const p=this.getWorldProgress();for(const g of p.gifts??[])g.read=true;}
  public bulkGift(scope:string,itemId:string):number{const actor=this.requireRole('ADMIN');const item=this.catalog().find(c=>c.id===itemId);if(!item)throw Error('アイテムが見つかりません');if(scope!=='ALL'&&!this.classes.has(scope))throw Error('クラスが見つかりません');let n=0;for(const u of this.users.values()){if(u.isActive&&(scope==='ALL'||u.profile.classId===scope)&&(u.userId===actor.userId||this.canManageUser(u))&&!this.giftCosmetic(u.accountCode,itemId).alreadyOwned)n++;}return n;}
  private growPet(user:StoredUser,correct:number,accuracy:number,durationMs:number):void {const prog=this.getWorldProgress();const pet=prog.equipped.pet;prog.petExp??={};prog.petExp[pet]=Math.min(250000,(prog.petExp[pet]??0)+correct);user.stats.totalCorrect=(user.stats.totalCorrect??0)+correct;if(accuracy===100&&correct>=20&&durationMs>=5000)user.stats.perfectRuns=(user.stats.perfectRuns??0)+1;for(const id of unlockEvolution(user.stats,prog))if(!prog.ownedCosmetics.includes(id))prog.ownedCosmetics.push(id);}
  public favoritePet(id:string):boolean{const p=this.getWorldProgress();if(!p.ownedCosmetics.includes(id)||!this.catalog().some(c=>c.id===id&&c.category==='PET'))throw Error('未所持のペットです');p.favoritePets??=[];if(p.favoritePets.includes(id)){p.favoritePets=p.favoritePets.filter(x=>x!==id);return false;}p.favoritePets.push(id);return true;}
  private recordLearning(user: StoredUser, mode: string, cpm: number, accuracy: number, durationMs: number, completedWords: number): void {
    const stats=user.stats;
    const prev=stats.measuredSessions ?? stats.totalSessions;
    stats.measuredSessions=prev+1;
    stats.avgCpm=Number(((stats.avgCpm*prev+cpm)/(prev+1)).toFixed(1));
    stats.avgAccuracy=Number(((stats.avgAccuracy*prev+accuracy)/(prev+1)).toFixed(1));
    stats.recentSessions=[{mode,cpm,accuracy,durationMs,completedWords,createdAt:new Date().toISOString()},...(stats.recentSessions??[])].slice(0,50);
  }
  private rooms = new Map<string, OnlineRoomInfo>();
  private friendsByUser = new Map<string, string[]>();
  private worldProgressByUser = new Map<string, PlayerWorldProgress>();
  private activeEventId: SeasonalEventId = 'WORLD_OPENING';
  private tournamentStandings: TournamentClassStanding[] = [];
  private reloadRevision = "initial";
  private maintenance: MaintenanceState = {
    enabled: false,
    message: '定期メンテナンスのお知らせ：現在正常に稼働中です。',
  };

  private activeUserId: string | null = null;
  private initialized = false;

  private seen = new Map<string, number>();
  public selectUser(id: string | null): void { this.activeUserId = id; }
  public touch(id: string): void { this.seen.set(id, Date.now()); }
  private isOnline(id: string): boolean { return Date.now() - (this.seen.get(id) || 0) < 45000; }
  private worldRaid={day:"",hp:12000,maxHp:12000};
  private currentWorldRaid(){const day=new Date(Date.now()+9*3600000).toISOString().slice(0,10);if(this.worldRaid.day!==day)this.worldRaid={day,hp:12000,maxHp:12000};return this.worldRaid;}
  public dump(): any {
    return { users: [...this.users], classes: [...this.classes], announcements: this.announcements,
      questions: this.questions, learningCatalogVersion: this.learningCatalogVersion, customCosmetics:this.customCosmetics,giftHistory:this.giftHistory,schoolMode:this.schoolMode,customEvent:this.customEvent, friends: [...this.friendsByUser], progress: [...this.worldProgressByUser],
      worldRaid:this.currentWorldRaid(), event: this.activeEventId, standings: this.tournamentStandings, maintenance: this.maintenance, reloadRevision:this.reloadRevision };
  }
  public restore(data: any): void {
    this.worldRaid=data.worldRaid??{day:"",hp:12000,maxHp:12000};
    this.customCosmetics=data.customCosmetics??[];this.giftHistory=data.giftHistory??[];this.schoolMode=data.schoolMode===true;this.customEvent=data.customEvent??null;
    this.users = new Map(data.users); this.classes = new Map(data.classes);
    this.announcements = data.announcements; this.questions = data.questions;
    this.learningCatalogVersion = data.learningCatalogVersion ?? 0;
    if (this.learningCatalogVersion < 2) {
      const ids = new Set(this.questions.map(q => q.id));
      const displays = new Set(this.questions.map(q => q.display));
      this.questions.push(...LEARNING_QUESTIONS.filter(q => !ids.has(q.id) && !displays.has(q.display)));
      this.learningCatalogVersion = 2;
    }
    this.friendsByUser = new Map(data.friends); this.worldProgressByUser = new Map(data.progress);
    this.activeEventId = data.event; this.tournamentStandings = data.standings; this.maintenance = data.maintenance;this.reloadRevision=typeof data.reloadRevision==="string"?data.reloadRevision:"initial";
  }
  public bootstrapOwner(password: string): void {
    if (this.users.size) return;
    if (password.length < 18 || password.length > 128) throw new Error('OWNER_PASSWORD must be 18–128 characters');
    const userId = randomUUID(); const accountCode = 'TW-OWNER-01';
    this.users.set(userId, { userId, accountCode, passwordHash: hashPassword(password), role: 'OWNER', isActive: true,
      profile: { userId, accountCode, displayName: 'ワールド管理者', role: 'OWNER', classId: null, className: null, level: 1, exp: 0, nextLevelExp: expRequiredForLevel(1), coins: 150, title: 'はじまりの旅人', avatarSkin: 'student_blue', petId: 'slime_mint', battleMastery: 0, adventureMastery: 0, lifeMastery: 0, partyMastery: 0 },
      stats: { bestCpm: 0, avgCpm: 0, avgAccuracy: 100, bestCombo: 0, totalSessions: 0, totalPracticeSec: 0, weakKeys: {}, weakWords: {}, bestModeScore: 0 }, joinedAt: new Date().toISOString().slice(0,10) });
  }
  public snapshot() {
    const u = this.getActiveUser(); if (!u || !u.isActive) throw new Error('ログインが必要です。');
    this.touch(u.userId);
    const classes = hasRolePermission(u.role, 'TEACHER') ? this.listClasses() : [];
    return { user: { userId: u.userId, profile: u.profile, stats: u.stats, role: u.role },
      worldRaid:this.currentWorldRaid(), progress: this.getWorldProgress(), cosmetics:this.catalog(), schoolMode:this.schoolMode,customEvent:this.customEvent?{name:this.customEvent.name,targetCpm:this.customEvent.targetCpm,endsAt:this.customEvent.endsAt,results:Object.values(this.customEvent.results).sort((a,b)=>b.cpm-a.cpm).slice(0,50)}:null,giftHistory:hasRolePermission(u.role,'ADMIN')?this.giftHistory:[], questions: this.questions.filter(isJapaneseQuestion), event: this.getActiveEvent(), banner: this.getEventBanner(), maintenance: this.maintenance, reloadRevision:this.reloadRevision,
      announcements: this.announcements, rankings: Object.fromEntries(['GLOBAL','CLASS'].flatMap(scope => ['CPM','ACCURACY','LEVEL','SCORE'].map(sort => [scope+':'+sort,this.getRankings(scope as RankingScope,sort as RankingSortBy)]))),
      rooms: this.listPublicRooms(), friends: this.getFriends(), standings: this.getTournamentStandings(), classes,
      members: Object.fromEntries(classes.map(c=>[c.id,this.getClassMembers(c.id)])),
      onlineCount: [...this.users.keys()].filter(id=>this.isOnline(id)).length };
  }

  public getWorldProgress(): PlayerWorldProgress {
    const uid = this.activeUserId; if (!uid) throw new Error('ログインが必要です。');
    let prog = this.worldProgressByUser.get(uid);
    if (!prog) {
      prog = createDefaultWorldProgress();
      this.worldProgressByUser.set(uid, prog);
    }
    prog.loot??=emptyLoot();
    return prog;
  }

  public getActiveEvent(): SeasonalEventConfig {
    return SEASONAL_EVENTS.find((e) => e.id === this.activeEventId) || SEASONAL_EVENTS[0];
  }

  public getEventBanner(): EventBannerInfo {
    const evt = this.getActiveEvent();
    return {
      id: `evt-${evt.id}`,
      code: evt.code,
      title: evt.title,
      subtitle: evt.subtitle,
      periodLabel: evt.periodLabel,
      badge: evt.badge,
    };
  }

  public getMaintenanceState(): MaintenanceState {
    return { ...this.maintenance };
  }

  public getServerControlState(): MaintenanceState & {reloadRevision:string} {
    return {...this.getMaintenanceState(),reloadRevision:this.reloadRevision};
  }

  public requestGlobalReload(): string {
    this.requireRole('ADMIN');
    this.reloadRevision=randomUUID();
    this.rooms.clear();this.adventureRuns.clear();
    return this.reloadRevision;
  }

  private uniqueName(name:string,except?:string):void {
    const key=(v:string)=>v.normalize('NFKC').trim().toLowerCase();
    if([...this.users.values()].some(u=>u.userId!==except&&key(u.profile.displayName)===key(name)))throw Error('この表示名は登録済みです。元のアカウントにログインするか、別の表示名を選んでください。');
  }
  public changeDisplayName(rawDisplayName:string): UserProfile {
    const u=this.requireRole('PLAYER');
    const check=validateDisplayName(rawDisplayName);
    if(!check.valid)throw new Error(check.error||'表示名が正しくありません。');
    if(check.sanitized!==u.profile.displayName)this.uniqueName(check.sanitized,u.userId);
    u.profile.displayName=check.sanitized;
    for(const room of this.rooms.values()){
      for(const participant of room.participants){
        if(participant.id===u.userId)participant.displayName=check.sanitized;
      }
    }
    if(this.customEvent?.results[u.userId])this.customEvent.results[u.userId].name=check.sanitized;
    return {...u.profile};
  }

  public async registerWithClass(
    rawClassCode: string,
    rawDisplayName: string,
  ): Promise<RegisterWithClassResponse> {
    const classCode = normalizeClassCode(rawClassCode);
    const nameCheck = validateDisplayName(rawDisplayName);

    if (!nameCheck.valid) {
      throw new Error(nameCheck.error || '表示名が正しくありません。');
    }

    const cls = Array.from(this.classes.values()).find(
      (c) => c.classCode.toUpperCase() === classCode,
    );
    if (classCode && !cls) {
      throw new Error('指定されたクラスIDが見つかりません。');
    }
    if (cls && !cls.isActive) {
      throw new Error('このクラスIDは現在無効化されています。');
    }

    this.uniqueName(nameCheck.sanitized);
    let accountCode = generateAccountCode();
    while ([...this.users.values()].some(u=>u.accountCode===accountCode)) accountCode=generateAccountCode();
    const userId = randomUUID();
    const generatedPassword = generateSecurePassword();

    const rec: StoredUser = {
      userId,
      accountCode,
      passwordHash: hashPassword(generatedPassword),
      role: 'PLAYER',
      isActive: true,
      profile: {
        userId,
        accountCode,
        displayName: nameCheck.sanitized,
        role: 'PLAYER',
        classId: cls?.id ?? null,
        className: cls?.name ?? null,
        level: 1,
        exp: 0,
        nextLevelExp: expRequiredForLevel(1),
        coins: 150,
        title: 'はじまりの旅人',
        avatarSkin: 'student_blue',
        petId: 'slime_mint',
        iconId: 'icon_wizard',
        emoteId: 'emote_cheer',
        battleMastery: 0,
        adventureMastery: 0,
        lifeMastery: 0,
        partyMastery: 0,
      },
      stats: {
        bestCpm: 0,
        avgCpm: 0,
        avgAccuracy: 100,
        bestCombo: 0,
        totalSessions: 0,
        totalPracticeSec: 0,
        weakKeys: {},
        weakWords: {},
        bestModeScore: 0,
      },
      joinedAt: new Date().toISOString().slice(0, 10),
    };

    this.users.set(userId, rec);
    if (cls) {
      cls.memberIds.push(userId);
      cls.memberCount = cls.memberIds.length;
    }
    this.friendsByUser.set(userId, []);
    this.activeUserId = userId;

    await this.persistActiveUser();

    return {
      accountCode,
      generatedPassword,
      token: signSessionToken(userId, rec.role),
      profile: { ...rec.profile },
      stats: { ...rec.stats },
    };
  }

  public async login(accountCode: string, password: string): Promise<AuthSession> {
    const norm = accountCode.trim().toUpperCase();
    const found = Array.from(this.users.values()).find(
      (u) => u.accountCode.toUpperCase() === norm,
    );
    if (!found || !found.isActive || !verifyPassword(password, found.passwordHash)) {
      throw new Error('アカウントIDまたはパスワードが正しくありません。');
    }
    this.activeUserId = found.userId;
    await this.persistActiveUser();
    return {
      token: signSessionToken(found.userId, found.role),
      profile: { ...found.profile },
      stats: { ...found.stats },
    };
  }

  public logout(): void {
    this.activeUserId = null;
  }

  public getActiveUser(): StoredUser | null {
    return this.activeUserId ? this.users.get(this.activeUserId) ?? null : null;
  }

  public async getLobbyBootstrap(): Promise<LobbyBootstrapData> {
    const user = this.getActiveUser();
    if (!user) {
      throw new Error('ログインが必要です。');
    }
    return {
      profile: { ...user.profile },
      stats: { ...user.stats, weakKeys: { ...user.stats.weakKeys } },
      modes: GAME_MODES,
      announcements: [...this.announcements],
      eventBanner: this.getEventBanner(),
      activeEvent: this.getActiveEvent(),
      maintenance: this.getMaintenanceState(),
      rankings: this.getRankings('GLOBAL', 'CPM'),
      onlineCount: [...this.users.keys()].filter(id=>this.isOnline(id)).length,
      connectionMode: 'online',
      worldProgress: this.getWorldProgress(),
    };
  }

  public getQuestions(mode: string, weakKeys: Record<string, number>): TypingQuestion[] {
    return selectLearningQuestions(this.questions, mode, weakKeys);
  }

  public listAllQuestions(): TypingQuestion[] {
    return this.questions.filter(isJapaneseQuestion);
  }

  public addQuestion(
    display: string,
    reading: string,
    category: TypingQuestion['category'],
    difficulty: 1 | 2 | 3,
  ): TypingQuestion {
    this.requireRole('TEACHER');
    if (!display.trim() || !reading.trim()) {
      throw new Error('表示テキストとよみがな（ひらがな）を入力してください。');
    }
    const q: TypingQuestion = {
      id: `q-${Date.now()}`,
      display: display.trim().slice(0, 48),
      reading: reading.trim().slice(0, 64),
      category,
      difficulty,
    };
    if(!isJapaneseQuestion(q))throw Error('英語・英字・数字・記号専用の問題は登録できません。日本語の表示とよみがなを使用してください。');
    this.questions.unshift(q);
    return q;
  }

  public updateQuestion(
    id: string,
    display: string,
    reading: string,
    category: TypingQuestion['category'],
    difficulty: 1 | 2 | 3,
  ): TypingQuestion {
    this.requireRole('TEACHER');
    const q = this.questions.find((item) => item.id === id);
    if (!q) throw new Error('問題が見つかりません。');
    if(!isJapaneseQuestion({display:display.trim(),reading:reading.trim(),category}))throw Error('英語・英字・数字・記号専用の問題は登録できません。日本語の表示とよみがなを使用してください。');
    q.display = display.trim().slice(0, 48);
    q.reading = reading.trim().slice(0, 64);
    q.category = category;
    q.difficulty = difficulty;
    return { ...q };
  }

  public deleteQuestion(id: string): void {
    this.requireRole('TEACHER');
    if (this.questions.length <= 5) {
      throw new Error('最低5問は残す必要があります。');
    }
    this.questions = this.questions.filter((q) => q.id !== id);
  }

  private applyRewards(
    user: StoredUser,
    expGained: number,
    coinsGained: number,
    mastery?: { type: 'battle' | 'adventure' | 'life' | 'party'; amount: number },
  ): boolean {
    let leveledUp = false;
    user.profile.exp += expGained;
    user.profile.coins += coinsGained;
    if (mastery) {
      if (mastery.type === 'battle') user.profile.battleMastery += mastery.amount;
      if (mastery.type === 'adventure') user.profile.adventureMastery += mastery.amount;
      if (mastery.type === 'life') user.profile.lifeMastery += mastery.amount;
      if (mastery.type === 'party') user.profile.partyMastery += mastery.amount;
    }
    while (user.profile.exp >= user.profile.nextLevelExp) {
      user.profile.exp -= user.profile.nextLevelExp;
      user.profile.level += 1;
      user.profile.nextLevelExp = expRequiredForLevel(user.profile.level);
      leveledUp = true;
    }
    return leveledUp;
  }

  public advanceQuest(questId: string, amount = 1): void {
    const prog = this.getWorldProgress();
    const q = prog.quests.find((item) => item.id === questId);
    if (q && !q.claimed) {
      q.currentCount = Math.min(q.targetCount, q.currentCount + amount);
    }
  }

  public async claimQuest(questId: string): Promise<{ coins: number; exp: number; leveledUp: boolean }> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const prog = this.getWorldProgress();
    const q = prog.quests.find((item) => item.id === questId);
    if (!q) throw new Error('クエストが見つかりません。');
    if (q.claimed) throw new Error('すでに報酬を受け取り済みです。');
    if (q.currentCount < q.targetCount) throw new Error('まだ条件を達成していません。');
    q.claimed = true;
    const leveledUp = this.applyRewards(user, q.rewardExp, q.rewardCoins);
    await this.persistActiveUser();
    return { coins: q.rewardCoins, exp: q.rewardExp, leveledUp };
  }

  public async submitTrainingSession(
    sub: TypingSessionSubmission,
  ): Promise<VerifiedTypingResult> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');

    if(sub.sessionId){if(!/^[a-z0-9-]{16,80}$/.test(sub.sessionId))throw Error('セッションIDが不正です');if(user.stats.submittedSessionIds?.includes(sub.sessionId))throw Error('SESSION_ALREADY_SAVED');}
    const durationMs = Math.max(1000, sub.durationMs);
    const correct = Math.max(0, sub.correctKeystrokes);
    const miss = Math.max(0, sub.missKeystrokes);
    const total = Math.max(1, correct + miss);

    const cpm = Math.round(correct / (durationMs / 60_000));
    if (cpm > 1200) {
      throw new Error('不正な入力速度が検出されたためスコアを無効化しました。');
    }

    const accuracy = Number(((correct / total) * 100).toFixed(1));
    if(sub.mode==='EXAM' && (durationMs<EXAM_SECONDS*1000 || durationMs>EXAM_SECONDS*1000+3000))throw Error('検定は60秒間の完走が必要です。');
    if(sub.keyStats){let hits=0,misses=0;for(const [key,entry] of Object.entries(sub.keyStats)){if(!/^[a-z0-9,!.? -]$/.test(key)||!entry||![entry.hits,entry.misses,entry.intervalSumMs,entry.intervalSamples].every(x=>Number.isInteger(x)&&x>=0)||entry.intervalSamples>entry.hits||entry.intervalSumMs>entry.intervalSamples*2000)throw Error('キー計測データが不正です。');hits+=entry.hits;misses+=entry.misses;}if(hits!==correct||misses!==miss)throw Error('キー計測数が一致しません。');}
    const missRate = Number(((miss / total) * 100).toFixed(1));
    const maxCombo = Math.min(correct, sub.maxCombo);

    let rank: 'S' | 'A' | 'B' | 'C' = 'C';
    if (cpm >= 220 && accuracy >= 95) rank = 'S';
    else if (cpm >= 150 && accuracy >= 90) rank = 'A';
    else if (cpm >= 90 && accuracy >= 80) rank = 'B';

    const evt = this.getActiveEvent();
    const expGained = Math.max(
      20,
      Math.round(sub.completedWords * 14 + (accuracy / 100) * 30 + maxCombo * 0.8),
    );
    const coinsGained = Math.round(
      Math.max(12, Math.round(sub.completedWords * 8 + (rank === 'S' ? 40 : 20))) *
        evt.coinMultiplier,
    );

    const leveledUp = this.applyRewards(user, expGained, coinsGained);

    if(sub.mode==='EXAM')user.stats.examRank=Math.max(user.stats.examRank??0,examRank(cpm,accuracy));
    if(this.customEvent&&sub.mode==='EXAM'&&Date.parse(this.customEvent.endsAt)>Date.now()){const old=this.customEvent.results[user.userId];if(accuracy>=90&&cpm>=(old?.cpm??0))this.customEvent.results[user.userId]={name:user.profile.displayName,cpm};}
    if(sub.mode==='GHOST')user.stats.ghostBest=Math.max(user.stats.ghostBest??0,correct);
    if(sub.sessionId)user.stats.submittedSessionIds=[sub.sessionId,...(user.stats.submittedSessionIds??[])].slice(0,512);
    if(sub.pairMisses){user.stats.pairMisses??={};for(const [pair,n] of Object.entries(sub.pairMisses)){if(/^[a-z]{2}$/.test(pair)&&Number.isInteger(n)&&n>0&&n<=miss)user.stats.pairMisses[pair]=(user.stats.pairMisses[pair]??0)+n;}}
    this.growPet(user,correct,accuracy,durationMs);
    if(sub.keyStats){user.stats.keyStats??={};for(const [key,entry] of Object.entries(sub.keyStats)){const t=user.stats.keyStats[key]??={hits:0,misses:0,intervalSumMs:0,intervalSamples:0};t.hits+=entry.hits;t.misses+=entry.misses;t.intervalSumMs+=entry.intervalSumMs;t.intervalSamples+=entry.intervalSamples;}}
    this.recordLearning(user, sub.mode, cpm, accuracy, durationMs, sub.completedWords);
    user.stats.totalSessions += 1;
    user.stats.totalPracticeSec += Math.round(durationMs / 1000);
    user.stats.bestCpm = Math.max(user.stats.bestCpm, cpm);
    user.stats.bestCombo = Math.max(user.stats.bestCombo, maxCombo);
    for (const [k, cnt] of Object.entries(sub.weakKeys)) {
      user.stats.weakKeys[k] = (user.stats.weakKeys[k] ?? 0) + cnt;
    }

    this.advanceQuest('qst-daily-1', 1);
    await this.persistActiveUser();

    return {
      id: `rec-${Date.now()}`,
      mode: sub.mode,
      cpm,
      accuracy,
      missRate,
      maxCombo,
      completedWords: sub.completedWords,
      durationMs,
      expGained,
      coinsGained,
      leveledUp,
      newLevel: user.profile.level,
      rank,
      verified: true,
      profile: { ...user.profile },
      stats: { ...user.stats, weakKeys: { ...user.stats.weakKeys } },
      createdAt: new Date().toISOString(),
    };
  }

  public async submitGameCenterSession(
    sub: GameCenterSubmission,
  ): Promise<GameCenterResult> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');

    const durationMs = Math.max(1000, sub.durationMs);
    const correct = Math.max(0, sub.correctKeystrokes);
    const miss = Math.max(0, sub.missKeystrokes);
    const total = Math.max(1, correct + miss);

    const cpm = Math.min(1200, Math.round(correct / (durationMs / 60_000)));
    const accuracy = Number(((correct / total) * 100).toFixed(1));
    const maxCombo = Math.min(correct, sub.maxCombo);
    const mult = sub.rewardMultiplier ?? 1.0;

    let rank: 'S' | 'A' | 'B' | 'C' = 'C';
    if (sub.won && cpm >= 200 && accuracy >= 94) rank = 'S';
    else if (sub.won && cpm >= 130 && accuracy >= 88) rank = 'A';
    else if (sub.won || (cpm >= 90 && accuracy >= 80)) rank = 'B';

    const winBonus = sub.won ? 45 : 15;
    const expGained = Math.max(
      25,
      Math.round((sub.completedWords * 16 + winBonus + (accuracy / 100) * 25 + maxCombo * 0.8) * mult),
    );
    const coinsGained = Math.max(
      20,
      Math.round((sub.completedWords * 10 + (sub.won ? 40 : 12) + (rank === 'S' ? 40 : 15)) * mult),
    );
    const masteryType: 'battle' | 'party' =
      sub.mode === 'BATTLE' || sub.mode === 'SURVIVAL' ? 'battle' : 'party';
    const masteryGained = sub.won ? (rank === 'S' ? 3 : 2) : 1;

    const leveledUp = this.applyRewards(user, expGained, coinsGained, {
      type: masteryType,
      amount: masteryGained,
    });

    this.recordLearning(user, sub.mode, cpm, accuracy, durationMs, sub.completedWords);
    user.stats.totalSessions += 1;
    user.stats.totalPracticeSec += Math.round(durationMs / 1000);
    user.stats.bestCpm = Math.max(user.stats.bestCpm, cpm);
    user.stats.bestCombo = Math.max(user.stats.bestCombo, maxCombo);
    user.stats.bestModeScore = Math.max(user.stats.bestModeScore ?? 0, sub.score);
    this.growPet(user,correct,accuracy,durationMs);
    for (const [k, cnt] of Object.entries(sub.weakKeys)) {
      user.stats.weakKeys[k] = (user.stats.weakKeys[k] ?? 0) + cnt;
    }

    this.advanceQuest('qst-daily-1', 1);
    await this.persistActiveUser();

    return {
      id: `gc-${Date.now()}`,
      mode: sub.mode,
      won: sub.won,
      score: sub.score,
      cpm,
      accuracy,
      maxCombo,
      completedWords: sub.completedWords,
      durationMs,
      expGained,
      coinsGained,
      masteryType,
      masteryGained,
      leveledUp,
      newLevel: user.profile.level,
      rank,
      detailLabel: sub.detailLabel,
      profile: { ...user.profile },
      stats: { ...user.stats, weakKeys: { ...user.stats.weakKeys } },
    };
  }

  // ==================== PHASE 3: RANKINGS, ROOMS & FRIENDS ====================
  public getRankings(
    scope: RankingScope = 'GLOBAL',
    sortBy: RankingSortBy = 'CPM',
  ): RankingEntry[] {
    const active = this.getActiveUser();
    let list = Array.from(this.users.values()).filter((u) => u.isActive && u.stats.bestCpm > 0);
    if (scope === 'CLASS' && active?.profile.classId) {
      list = list.filter((u) => u.profile.classId === active.profile.classId);
    }

    list.sort((a, b) => {
      if (sortBy === 'ACCURACY') return b.stats.avgAccuracy - a.stats.avgAccuracy;
      if (sortBy === 'LEVEL') return b.profile.level - a.profile.level || b.stats.bestCpm - a.stats.bestCpm;
      if (sortBy === 'SCORE') return (b.stats.bestModeScore ?? 0) - (a.stats.bestModeScore ?? 0);
      return b.stats.bestCpm - a.stats.bestCpm;
    });

    return list.slice(0, 20).map((u, idx) => ({
      rank: idx + 1,
      userId: u.userId,
      displayName: u.profile.displayName,
      classId: u.profile.classId,
      className: u.profile.className ?? 'フリー',
      level: u.profile.level,
      bestCpm: u.stats.bestCpm,
      avgAccuracy: u.stats.avgAccuracy,
      bestModeScore: u.stats.bestModeScore ?? u.stats.bestCpm * 10,
      title: u.profile.title,
    }));
  }

  public listPublicRooms(): OnlineRoomInfo[] {
    return Array.from(this.rooms.values()).filter((r) => r.isPublic && !r.cup?.round && r.status!=='PLAYING' && this.isOnline(r.hostId));
  }

  public createOnlineRoom(
    name: string,
    playMode: RoomPlayMode,
    isPublic: boolean,
    maxPlayers = 8,
    durationSec=0,
    difficulty:ChaosDifficulty='normal', enhanced=false,randomRules=false,cpuLevel=4,cupRounds=3,ghostFriend='',
  ): OnlineRoomInfo {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    if(!isChaosMode(playMode)&&!['VERSUS_RACE','COOP_BOSS','PARTY_BOMB','CHAOS_RACE','PARTY_CUP'].includes(playMode))throw Error('不明な対戦モード');
    let code=randomUUID().replace(/-/g,'').slice(0,8).toUpperCase();
    while([...this.rooms.values()].some(r=>r.roomCode===code))code=randomUUID().replace(/-/g,'').slice(0,8).toUpperCase();
    if(!Number.isInteger(maxPlayers)||maxPlayers<2||maxPlayers>8||durationSec!==0&&!ROOM_DURATIONS.includes(durationSec as typeof ROOM_DURATIONS[number])||!CHAOS_DIFFICULTIES.includes(difficulty))throw Error('ルーム設定が不正です。');
    if(typeof enhanced!=='boolean'||typeof randomRules!=='boolean'||!Number.isInteger(cpuLevel)||cpuLevel<1||cpuLevel>10||![3,5,10].includes(cupRounds))throw Error('パーティー設定が不正です。');
    if(ghostFriend&&(playMode!=='TYPING_GHOST'||!(this.friendsByUser.get(user.userId)??[]).includes(ghostFriend)))throw Error('登録済みのフレンドを指定してください。');
    const clampedMax = Math.min(isChaosMode(playMode)?CHAOS_CONFIG[playMode].maxPlayers:8,maxPlayers);
    const room: OnlineRoomInfo = {
      id: `room-${randomUUID()}`,
      roomCode: code,
      name: name.trim().slice(0, 24) || `${user.profile.displayName}のルーム`,
      isPublic:playMode==='TYPING_GHOST'?false:isPublic,
      playMode,
      maxPlayers: clampedMax,
      durationSec: durationSec||undefined, difficulty, enhanced:enhanced||playMode==='PARTY_CUP'||['TYPING_HEIST','TYPING_DISASTER','TYPING_ALCHEMY','MONSTER_ARENA','TYPING_ERROR','TYPING_WAR'].includes(playMode),randomRules,cpuLevel,ghostFriend:ghostFriend||undefined,
      cup:playMode==='PARTY_CUP'?{total:cupRounds,round:0,scores:{},history:[]}:undefined,

      status: 'WAITING',
      hostId: user.userId,
      participants: [
        {
          id: user.userId,
          displayName: user.profile.displayName,
          level: user.profile.level,
          isBot: false,
          isHost: true,
          ready: true,
          progress: 0,
          score: 0,
          cpm: 0,
          avatarSkin: user.profile.avatarSkin,
        },
      ],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    this.rooms.set(room.id, room);
    return room;
  }

  public joinOnlineRoomByCode(code: string): OnlineRoomInfo {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const norm = code.trim().toUpperCase();
    const room = Array.from(this.rooms.values()).find((r) => r.roomCode === norm);
    if (!room) {
      throw new Error(`ルームコード「${norm}」が見つかりません。`);
    }
    if(room.playMode==='TYPING_GHOST'&&room.hostId!==user.userId)throw Error('ゴーストはソロ専用です。');
    if(room.cup?.round&&!room.participants.some(p=>p.id===user.userId))throw Error('カップ進行中は途中参加できません。');
    if (room.status === 'PLAYING') throw new Error('試合中です。');
    if (!room.participants.some((p) => p.id === user.userId)) {
      if (room.participants.length >= room.maxPlayers) {
        throw new Error('このルームは満員です（最大8名）。');
      }
      room.participants.push({
        id: user.userId,
        displayName: user.profile.displayName,
        level: user.profile.level,
        isBot: false,
        isHost: false,
        ready: true,
        progress: 0,
        score: 0,
        cpm: 0,
        avatarSkin: user.profile.avatarSkin,
      });
    }
    return room;
  }

  public addBotToRoom(roomId: string): OnlineRoomInfo {
    const room = this.roomInfo(roomId);
    if (room.hostId !== this.activeUserId || room.status==='PLAYING') throw new Error('ホストのみ待機中に追加できます。');
    if (!room) throw new Error('ルームが見つかりません。');
    if (room.participants.length >= room.maxPlayers) {
      throw new Error(`最大人数（${room.maxPlayers}名）に達しています。`);
    }
    const existingNames = new Set(room.participants.map((p) => p.displayName.replace('(BOT)','')));
    const botName =
      BOT_NAMES.find((n) => !existingNames.has(n)) || `ボット${room.participants.length + 1}`;
    const bot: RoomParticipant = {
      id: `bot-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      displayName: `${botName}(BOT)`,
      level: 3 + Math.floor(Math.random() * 9),
      isBot: true,
      isHost: false,
      ready: true,
      progress: 0,
      score: 0,
      cpm:room.enhanced?CPU_LEVELS[(room.cpuLevel??4)-1]:145 + Math.floor(Math.random() * 120),
      avatarSkin: 'student_blue',
    };
    room.participants.push(bot);
    return room;
  }

  public setCardDeck(id:string,deck:ArcadeAction[]):OnlineRoomInfo {
    const r=this.roomInfo(id);if(r.playMode!=='WORD_CARD'||r.status==='PLAYING'||!Array.isArray(deck)||deck.length!==3||!deck.every(c=>['boost','shield','jam'].includes(c)))throw Error('デッキは3枚のカードを選んでください。');
    r.participants.find(p=>p.id===this.activeUserId)!.cardDeck=[...deck];return r;
  }
  public setPartyLoadout(id:string,deck:string[],loadout:string):OnlineRoomInfo{
    const r=this.roomInfo(id);if(r.status==='PLAYING'||!Array.isArray(deck)||deck.length!==3||!deck.every(c=>PARTY_CARDS.some(x=>x.id===c))||!['slime','golem','dragon','heavy','rapid'].includes(loadout))throw Error('構築設定が不正です。');
    if(r.playMode==='MONSTER_ARENA'&&['golem','dragon'].includes(loadout)&&!this.getWorldProgress().loot?.battlePets?.[loadout as BattlePet])throw Error('MONSTER TAMERで捕獲すると使用できます。');
    const p=r.participants.find(p=>p.id===this.activeUserId)!;p.advancedDeck=[...deck];p.loadout=loadout;return r;
  }
  public getPartyRanking(mode:RoomPlayMode,scope:string,sort:string='score'){
    const actor=this.requireRole('PLAYER');if(!PARTY_MODES.includes(mode as any)||!['GLOBAL','FRIENDS'].includes(scope)||!['score','wins','season','streak'].includes(sort))throw Error('ランキング設定が不正です。');
    const friends=this.friendsByUser.get(actor.userId)??[];return [...this.users.values()].filter(u=>u.isActive&&(scope==='GLOBAL'||u.userId===actor.userId||friends.includes(u.userId))).map(u=>({id:u.userId,name:u.profile.displayName,mastery:this.worldProgressByUser.get(u.userId)?.partyMastery?.[mode]})).filter(x=>x.mastery).map(x=>({id:x.id,name:x.name,level:partyLevel(x.mastery!.xp),score:x.mastery!.bestScore,wins:x.mastery!.wins,season:x.mastery!.season===partySeason()?x.mastery!.seasonWins:0,streak:x.mastery!.bestStreak})).sort((a,b)=>b[sort as 'score'|'wins'|'season'|'streak']-a[sort as 'score'|'wins'|'season'|'streak']).slice(0,50);
  }
  public removeBotFromRoom(id:string,botId:string):OnlineRoomInfo{
    const r=this.roomInfo(id);if(r.hostId!==this.activeUserId||r.status==='PLAYING')throw Error('ホストのみ待機中に変更できます。');
    r.participants=r.participants.filter(p=>!p.isBot||p.id!==botId);return r;
  }
  public setRoomBotFill(id:string,enabled:boolean):OnlineRoomInfo{
    const r=this.roomInfo(id);if(r.hostId!==this.activeUserId||r.status==='PLAYING'||typeof enabled!=='boolean')throw Error('ホストのみ待機中に変更できます。');
    r.botFill=enabled;return r;
  }
  public getFriends(): FriendEntry[] {
    const user = this.getActiveUser();
    if (!user) return [];
    const ids = this.friendsByUser.get(user.userId) ?? [];
    const result: FriendEntry[] = [];
    for (let idx = 0; idx < ids.length; idx++) {
      const u = this.users.get(ids[idx]);
      if (!u) continue;
      result.push({
        userId: u.userId,
        accountCode: u.accountCode,
        displayName: u.profile.displayName,
        level: u.profile.level,
        title: u.profile.title,
        status: this.isOnline(u.userId) ? 'ONLINE' : 'OFFLINE',
        bestCpm: u.stats.bestCpm,
        roomCode: null,
      });
    }
    return result;
  }

  public addFriendByCode(accountCode: string): FriendEntry {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const norm = accountCode.trim().toUpperCase();
    const target = Array.from(this.users.values()).find(
      (u) => u.accountCode.toUpperCase() === norm && u.userId !== user.userId,
    );
    if (!target) {
      throw new Error('指定されたアカウントIDのプレイヤーが見つかりません。（例: TW-200001）');
    }
    const list = this.friendsByUser.get(user.userId) ?? [];
    if (!list.includes(target.userId)) {
      list.push(target.userId);
      this.friendsByUser.set(user.userId, list);
    }
    return {
      userId: target.userId,
      accountCode: target.accountCode,
      displayName: target.profile.displayName,
      level: target.profile.level,
      title: target.profile.title,
      status: this.isOnline(target.userId) ? 'ONLINE' : 'OFFLINE',
      bestCpm: target.stats.bestCpm,
      roomCode: null,
    };
  }

  // ==================== PHASE 4: ADVENTURE, LIFE, COLLECTION ====================
  public startAdventure(areaId:WorldAreaId,mode:AdventureMode,difficulty:AdventureDifficulty='NORMAL'){
    const user=this.requireRole('PLAYER');const prog=this.getWorldProgress();
    const now=Date.now();for(const [id,r] of this.adventureRuns)if(now-r.deadline>600000)this.adventureRuns.delete(id);
    const previous=this.adventureRuns.get(user.userId);
    if(previous?.phase==='won'&&prog.loot!.lastReceipt?.runId!==previous.id)throw Error('先に前の戦利品を受け取ってください。');
    if(previous?.phase==='fight'&&now-previous.startedAt<750)throw Error('少し待って再試行してください。');
    const rank=DIFFICULTIES.indexOf(difficulty),loot=prog.loot!;
    if(rank<0||rank>Math.max(1,((loot.difficultyClears??{})[areaId]??0)+1))throw Error('前の難易度のボスを討伐してください。');
    if(mode==='abyss'&&((loot.difficultyClears??{})[areaId]??0)<9)throw Error('このエリアのIMPOSSIBLEボスを討伐してください。');
    if(mode==='abyss'&&difficulty!=='IMPOSSIBLE')throw Error('THE ABYSSはIMPOSSIBLE専用です。');
    if(mode==='secret'&&(loot.secretTickets??0)<1)throw Error('アーケード3連勝の挑戦権が必要です。');
    const r=createAdventure(areaId,mode,statsForLoot(loot),now,difficulty);
    if(mode==='secret')loot.secretTickets=(loot.secretTickets??0)-1;this.adventureRuns.set(user.userId,r);return r;
  }
  public adventureInfo(id:string){
    const r=this.adventureRuns.get(this.requireRole('PLAYER').userId);if(!r||r.id!==id)throw Error('冒険セッションがありません。再挑戦してください。');return advanceAdventure(r);
  }
  public adventureAction(id:string,turn:number,skill:AdventureSkill,typed:string,targetId?:string){return performAdventureAction(this.adventureInfo(id),turn,skill,typed,Date.now(),targetId);}
  public adventureRoom(id:string,room:number,choice:DungeonChoice){const r=this.adventureInfo(id);if(room<r.room)return r;if(room!==r.room)throw Error('部屋が同期されていません。');return chooseDungeonRoom(r,choice);}
  public abandonAdventure(id:string){const uid=this.requireRole('PLAYER').userId;const run=this.adventureRuns.get(uid);if(run?.id===id&&run.phase!=='won')this.adventureRuns.delete(uid);}
  public getActiveAdventure(){const r=this.adventureRuns.get(this.requireRole('PLAYER').userId);return r?advanceAdventure(r):null;}
  public async claimAdventureLoot(id:string):Promise<LootReceipt>{
    const user=this.requireRole('PLAYER'),progress=this.getWorldProgress(),loot=progress.loot!;
    if(loot.lastReceipt?.runId===id)return loot.lastReceipt;
    const run=this.adventureInfo(id);if(run.phase!=='won')throw Error('冒険をクリアしてから受け取れます。');
    const tier=WORLD_AREAS.findIndex(a=>a.id===run.areaId),boss=run.isBoss;
    const rank=DIFFICULTIES.indexOf(run.difficulty??'NORMAL'),factor=DIFFICULTY_REWARD[rank];
    if(run.mode==='boss'){const clears=loot.difficultyClears??={};clears[run.areaId]=Math.max(clears[run.areaId]??0,rank);}
    const mastery=loot.mastery??={};mastery[run.stats.weapon]=(mastery[run.stats.weapon]??0)+run.fights;
    if(run.mode==='bossrush'&&run.fights===10)loot.bossRushClears=(loot.bossRushClears??0)+1;
    if(run.mode==='abyss')loot.bestAbyss=Math.max(loot.bestAbyss??0,run.fights);
    if(run.mode==='tamer'){const pet=PET_MONSTERS[Math.min(3,Math.floor(rank/3))];const pets=loot.battlePets??={slime:1};pets[pet]=Math.min(10,(pets[pet]??0)+1);}
    if(boss)loot.bossTokens=(loot.bossTokens??0)+Math.max(1,rank+1);
    if(run.mode==='secret')loot.secretBossWins=(loot.secretBossWins??0)+1;
    for(const [name,count] of Object.entries(run.killCounts??{})){const kills=loot.enemyKills??={};kills[name]=(kills[name]??0)+count;}
    const duration=Math.max(1000,run.serverNow-run.startedAt);
    const accuracy=100*run.correct/Math.max(1,run.correct+run.miss);
    const reward=await this.completeAdventureEncounter(run.areaId as WorldAreaId,boss,Math.min(1200,Math.round(run.correct*60000/duration)),accuracy);
    const dungeon=run.rooms>1;
    const count=Math.min(24,Math.ceil(((boss?2:1)+run.treasures+run.eliteWins+(run.mode==='endless'?Math.floor((run.room-1)/2):dungeon?Math.floor(run.rooms/2):0))*Math.sqrt(factor)));
    if(run.mode==='abyss')loot.bestAbyss=Math.max(loot.bestAbyss??0,run.room-1);
    if(run.mode==='endless')loot.bestEndlessFloor=Math.max(loot.bestEndlessFloor??0,run.room-1);
    const generated=Array.from({length:count},()=>rollGear(tier+Math.floor(rank/2),boss,run.secretName??run.areaId,undefined,undefined,undefined,rank));
    if(run.mode==='secret')generated.unshift(rollGear(tier+rank,true,run.secretName??'裏ボス',undefined,{id:'secret-'+run.secretName,name:(run.secretName??'裏ボス')+'の遺産',slot:'weapon',weapon:run.secretName==='CHRONOS DRAGON'?'book':run.secretName==='NEKO GOD'?'dual':'greatsword'},'SECRET',rank));
    generated.unshift(...secretGear(loot,run,tier,progress.defeatedBosses.length>=8));
    if(rank>=4)for(const item of generated){if(item.rarity!=='COMMON'&&Math.random()<.08)item.cursed=true;}
    const stored=storeGear(loot,generated);const shards=Math.ceil((1+(boss?2:0)+run.eliteWins)*factor*(run.modifier==='黄金郷'?1.5:1));loot.shards+=shards;loot.victories++;if(boss)loot.bossVictories++;if(dungeon)loot.dungeonClears++;loot.highestTier=Math.max(loot.highestTier,tier+1);
    const extra=Math.max(0,Math.floor(reward.materialQty*(run.stats.materialMult+(run.stats.affixes.fortune??0)/100))-reward.materialQty);
    progress.life.materials[reward.materialId]+=extra;
    this.growPet(user,run.correct,accuracy,duration);
    this.recordLearning(user,'ADVENTURE',Math.min(1200,Math.round(run.correct*60000/duration)),Number(accuracy.toFixed(1)),duration,run.fights);
    return loot.lastReceipt={runId:id,coins:reward.coins,exp:reward.exp,materialId:reward.materialId,materialQty:reward.materialQty+extra,items:stored.kept,overflowShards:stored.overflowShards,shards,message:'冒険クリア！'};
  }
  public buildAction(action:string,value:string,extra=''){
    this.requireRole('PLAYER');const loot=this.getWorldProgress().loot!;
    const active=this.adventureRuns.get(this.activeUserId!);if(active?.phase==='fight'||active?.phase==='choice')throw Error('戦闘中はビルドを変更できません。');
    if(action==='job'&&JOBS.includes(value as Job))loot.job=value as Job;
    else if(action==='element'&&ELEMENTS.includes(value as Element))loot.element=value as Element;
    else if(action==='rune'&&RUNES.includes(value as Rune)){if(value!=='none'&&loot.victories<3)throw Error('3勝でルーンを解放');loot.rune=value as Rune;}
    else if(action==='talent'&&TALENTS.includes(value as Talent)){const t=loot.talents??={};const n=t[value as Talent]??0;const total=Object.values(t).reduce((a,b)=>a+b,0);if(n>=5||total>=Math.floor(loot.victories/3)+(loot.prestige??0)*2)throw Error('スキルポイント不足');t[value as Talent]=n+1;}
    else if(action==='pet'&&PET_MONSTERS.includes(value as BattlePet)){if(value!=='slime'&&!(loot.battlePets?.[value as BattlePet]))throw Error('未捕獲');loot.battlePet=value as BattlePet;}
    else if(action==='resetTalent')loot.talents={};
    else if(action==='prestige'){if(loot.victories<100*((loot.prestige??0)+1)||(loot.prestige??0)>=5)throw Error('転生条件：100勝ごと');loot.prestige=(loot.prestige??0)+1;loot.talents={};}
    else if((action==='savePreset'||action==='loadPreset')&&['1','2','3'].includes(value)){const presets=loot.presets??={};if(action==='savePreset')presets[value]={job:loot.job??'adventurer',element:loot.element??'none',rune:loot.rune??'none',equipped:{...loot.equipped}};else{const p=presets[value];if(!p)throw Error('未保存');loot.job=p.job;loot.element=p.element;loot.rune=p.rune;loot.equipped={};for(const slot of SLOTS){const id=p.equipped[slot];if(loot.items.some(x=>x.id===id&&x.slot===slot))loot.equipped[slot]=id;}}}
    else if(action==='exchange'){if((loot.bossTokens??0)<15)throw Error('ボス素材15個が必要です');if(loot.items.length>=INVENTORY_LIMIT)throw Error('装備枠がいっぱい');loot.bossTokens!-=15;storeGear(loot,[rollGear(Math.max(1,loot.highestTier-1),true,'ボス素材交換',undefined,undefined,'LEGENDARY')]);}
    else if(action==='fusion'){const a=loot.items.find(x=>x.id===value),b=loot.items.find(x=>x.id===extra);if(!a||!b||a===b||a.slot!==b.slot||a.rarity!==b.rarity||[a,b].some(x=>x.locked||Object.values(loot.equipped).includes(x.id)))throw Error('同スロット・同レアの未装備2個が必要');const i=RARITIES.indexOf(a.rarity);if(i>=RARITIES.length-1||loot.shards<10)throw Error('合成不可または素材不足');loot.shards-=10;loot.items=loot.items.filter(x=>x!==a&&x!==b);storeGear(loot,[rollGear(Math.max(0,Math.floor((Math.max(a.level,b.level)-1-i)/3)),false,'装備合成',undefined,{id:a.template,name:a.name,slot:a.slot,weapon:a.weapon,set:a.set},RARITIES[i+1])]);}
    else if(action==='gem'&&GEMS.includes(extra as Gem)){const item=loot.items.find(x=>x.id===value);if(!item||item.locked||loot.shards<12)throw Error('素材12個が必要');loot.shards-=12;item.gem=extra as Gem;}
    else if(action==='evolve'){const item=loot.items.find(x=>x.id===value);if(!item||item.locked||!item.awakened||item.evolved||(loot.bossTokens??0)<10)throw Error('覚醒済み装備とボス素材10個が必要');loot.bossTokens!-=10;item.evolved=true;}
    else throw Error('不正なビルド操作');
    return loot;
  }
  public gearAction(action:'equip'|'unequip'|'lock'|'salvage'|'upgrade'|'reroll'|'awaken',id:string,affixIndex=0){
    this.requireRole('PLAYER');const loot=this.getWorldProgress().loot!;
    const item=loot.items.find(x=>x.id===id);if(!item)throw Error('装備が見つかりません。');
    const equipped=loot.equipped[item.slot]===id;
    if(action==='equip')loot.equipped[item.slot]=id;
    else if(action==='unequip'){if(equipped)delete loot.equipped[item.slot];}
    else if(action==='lock')item.locked=!item.locked;
    else if(action==='salvage'){if(item.locked||equipped)throw Error('装備中・ロック中は分解できません。');loot.shards+=salvageValue(item);loot.items=loot.items.filter(x=>x.id!==id);}
    else if(action==='reroll'){const cost=rerollCost(item);if(item.locked||loot.shards<cost)throw Error('保護中または素材不足です。');rerollGearAffix(item,affixIndex);loot.shards-=cost;}
    else if(action==='awaken'){const cost=awakenCost(item);if(item.locked||item.awakened||item.upgrade<10||loot.shards<cost)throw Error('覚醒には+10装備と素材が必要です。');loot.shards-=cost;item.awakened=true;}
    else if(action==='upgrade'){const cost=upgradeCost(item);if(item.upgrade>=10||loot.shards<cost)throw Error('強化上限または素材不足です。');loot.shards-=cost;item.upgrade++;}
    else throw Error('無効な操作です。');
    return loot;
  }
  private async completeAdventureEncounter(
    areaId: WorldAreaId,
    isBoss: boolean,
    cpm: number,
    accuracy: number,
  ): Promise<{
    coins: number;
    exp: number;
    materialId: MaterialId;
    materialQty: number;
    leveledUp: boolean;
  }> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const area = WORLD_AREAS.find((a) => a.id === areaId); if(!area) throw new Error('不明なエリア');
    const prog = this.getWorldProgress();

    const firstBoss=isBoss&&!prog.defeatedBosses.includes(areaId);
    const mult = isBoss ? 1.6 : 1.0;
    const coins = Math.round(area.rewardCoins * mult)+(firstBoss?75:0);
    const exp = Math.round(area.rewardExp * mult)+(firstBoss?100:0);
    const materialQty = isBoss ? 3 : 2;

    if (!prog.clearedAreas.includes(areaId)) {
      prog.clearedAreas.push(areaId);
    }
    if (isBoss && !prog.defeatedBosses.includes(areaId)) {
      prog.defeatedBosses.push(areaId);
    }
    const achievements:string[]=[];
    if(prog.defeatedBosses.length>=1)achievements.push('title_first_boss');
    if(prog.defeatedBosses.length>=4)achievements.push('pet_ember');
    if(prog.defeatedBosses.length>=8)achievements.push('title_world_champion');
    for(const item of achievements)if(!prog.ownedCosmetics.includes(item))prog.ownedCosmetics.push(item);
    prog.life.materials[area.dropMaterial] =
      (prog.life.materials[area.dropMaterial] ?? 0) + materialQty;

    const leveledUp = this.applyRewards(user, exp, coins, {
      type: 'adventure',
      amount: isBoss ? 3 : 1,
    });
    user.stats.bestCpm = Math.max(user.stats.bestCpm, cpm);
    user.stats.totalSessions += 1;
    void accuracy;

    this.advanceQuest('qst-weekly-1', 1);
    if (areaId === 'START_TOWN' && isBoss) {
      this.advanceQuest('qst-story-1', 1);
    }
    await this.persistActiveUser();
    return { coins, exp, materialId: area.dropMaterial, materialQty, leveledUp };
  }

  public async completeLifeActivity(
    activity: Exclude<LifeActivityId, 'BUILDING'>,
    completedWords: number,
    cpm: number,
  ): Promise<{
    coins: number;
    exp: number;
    gainedMaterial: MaterialId;
    gainedQty: number;
    leveledUp: boolean;
  }> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const prog = this.getWorldProgress();
    const starBonus = 1 + (prog.life.townBuildings.star_tower ?? 0) * 0.15;

    let gainedMaterial: MaterialId = 'wheat';
    let gainedQty = Math.max(2, completedWords);
    let coins = Math.round(35 + completedWords * 12);
    let exp = Math.round((30 + completedWords * 10) * starBonus);

    if (activity === 'FARMING') {
      gainedMaterial = Math.random() > 0.4 ? 'wheat' : 'berry';
      gainedQty += prog.life.townBuildings.farm_plot ?? 0;
      prog.life.cropsHarvested += gainedQty;
    } else if (activity === 'MINING') {
      gainedMaterial = Math.random() > 0.35 ? 'iron_ore' : 'crystal';
      prog.life.oresMined += gainedQty;
    } else if (activity === 'FISHING') {
      gainedMaterial = 'fish';
      prog.life.fishCaught += gainedQty;
    } else if (activity === 'COOKING') {
      gainedMaterial = 'berry';
      gainedQty = 1;
      const tavernBonus = 1 + (prog.life.townBuildings.guild_tavern ?? 0) * 0.2;
      coins = Math.round((65 + completedWords * 18) * tavernBonus);
      prog.life.dishesCooked += 1;
    }

    prog.life.materials[gainedMaterial] = (prog.life.materials[gainedMaterial] ?? 0) + gainedQty;
    const leveledUp = this.applyRewards(user, exp, coins, { type: 'life', amount: 2 });
    user.stats.bestCpm = Math.max(user.stats.bestCpm, cpm);
    this.advanceQuest('qst-daily-2', 1);
    await this.persistActiveUser();
    return { coins, exp, gainedMaterial, gainedQty, leveledUp };
  }

  public async upgradeTownBuilding(buildingId: string): Promise<{ newLevel: number }> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const b = TOWN_BUILDINGS.find((item) => item.id === buildingId);
    if (!b) throw new Error('施設が見つかりません。');
    const prog = this.getWorldProgress();
    const curLv = prog.life.townBuildings[buildingId] ?? 0;
    if (curLv >= 5) throw new Error('すでに最大レベル（Lv.5）です！');

    const matNeed = b.costQty + curLv * 2;
    const coinNeed = b.costCoins + curLv * 50;
    const haveMat = prog.life.materials[b.costMaterial] ?? 0;
    if (haveMat < matNeed) {
      throw new Error(`素材が不足しています（必要: ${matNeed}個 / 所持: ${haveMat}個）。`);
    }
    if (user.profile.coins < coinNeed) {
      throw new Error(`コインが不足しています（必要: ${coinNeed}🪙）。`);
    }

    prog.life.materials[b.costMaterial] = haveMat - matNeed;
    user.profile.coins -= coinNeed;
    prog.life.townBuildings[buildingId] = curLv + 1;
    this.applyRewards(user, 60, 0, { type: 'life', amount: 3 });
    await this.persistActiveUser();
    return { newLevel: curLv + 1 };
  }

  public giftCosmetic(accountCode:string,itemId:string):{name:string;recipient:string;alreadyOwned:boolean} {
    const actor=this.requireRole('ADMIN');
    const target=[...this.users.values()].find(u=>u.accountCode===accountCode.trim().toUpperCase()&&u.isActive);
    if(!target)throw Error('対象アカウントが見つかりません。');
    if(target.userId!==actor.userId&&!this.canManageUser(target))throw Error('対象アカウントの管理権限がありません。');
    const item=this.catalog().find(c=>c.id===itemId);if(!item)throw Error('アイテムが見つかりません。');
    const prog=this.worldProgressByUser.get(target.userId)??createDefaultWorldProgress();
    const alreadyOwned=prog.ownedCosmetics.includes(item.id);if(!alreadyOwned){prog.ownedCosmetics.push(item.id);prog.gifts??=[];prog.gifts.unshift({id:randomUUID(),itemId,from:actor.profile.displayName,at:new Date().toISOString(),read:false});prog.gifts=prog.gifts.slice(0,100);this.giftHistory.unshift({actor:actor.profile.displayName,recipient:target.profile.displayName,itemId,at:new Date().toISOString()});this.giftHistory=this.giftHistory.slice(0,500);}this.worldProgressByUser.set(target.userId,prog);
    return {name:item.nameJa,recipient:target.profile.displayName,alreadyOwned};
  }

  public async buyOrEquipCosmetic(itemId: string): Promise<{ action: 'bought' | 'equipped'; item: CosmeticItem }> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const item = this.catalog().find((c) => c.id === itemId);
    if (!item) throw new Error('アイテムが見つかりません。');
    const prog = this.getWorldProgress();

    let action: 'bought' | 'equipped' = 'equipped';
    if (!prog.ownedCosmetics.includes(item.id)) {
      if(item.giftOnly)throw Error('管理者からのプレゼント専用アイテムです。');
      if (user.profile.coins < item.priceCoins) {
        throw new Error(`コインが足りません（必要: ${item.priceCoins}🪙）。`);
      }
      user.profile.coins -= item.priceCoins;
      prog.ownedCosmetics.push(item.id);
      action = 'bought';
    }

    if (item.category === 'SKIN') {
      prog.equipped.skin = item.id;
      user.profile.avatarSkin = item.id;
    } else if (item.category === 'PET') {
      prog.equipped.pet = item.id;
      user.profile.petId = item.id;
    } else if (item.category === 'TITLE') {
      prog.equipped.title = item.id;
      user.profile.title = item.nameJa;
    } else if (item.category === 'ICON') {
      prog.equipped.icon = item.id;
      user.profile.iconId = item.id;
    } else if (item.category === 'EMOTE') {
      prog.equipped.emote = item.id;
      user.profile.emoteId = item.id;
    } else if (item.category === 'DECOR') {
      if (!prog.life.placedDecorations.includes(item.id)) {
        prog.life.placedDecorations.push(item.id);
      }
    }

    await this.persistActiveUser();
    return { action, item };
  }

  // ==================== PHASE 6: PARTY & LIVE EVENTS ====================
  public getTournamentStandings(): TournamentClassStanding[] {
    return [...this.tournamentStandings]
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .map((t, idx) => ({ ...t, rank: idx + 1 }));
  }

  public async submitPartyOrEventSession(params: {
    label: string;
    score: number;
    cpm: number;
    accuracy: number;
    won: boolean;
    isEvent?: boolean;
    isOnlineRoom?: boolean;
  }): Promise<{ coins: number; exp: number; eventPoints: number; leveledUp: boolean }> {
    const user = this.getActiveUser();
    if (!user) throw new Error('ログインが必要です。');
    const evt = this.getActiveEvent();
    const prog = this.getWorldProgress();

    const baseCoins = params.won ? 90 : 35;
    const coins = Math.round((baseCoins + Math.floor(params.score / 40)) * evt.coinMultiplier);
    const exp = Math.round((params.won ? 85 : 40) + Math.floor(params.score / 30));
    const eventPoints = params.isEvent ? Math.max(50, Math.round(params.score / 5)) : 0;

    if (params.isEvent) {
      prog.eventPoints += eventPoints;
      if (params.won) prog.eventBossClears += 1;
      const myClass = this.tournamentStandings.find((t) => t.classId === user.profile.classId);
      if (myClass) {
        myClass.totalPoints += eventPoints;
      }
    }

    const leveledUp = this.applyRewards(user, exp, coins, {
      type: 'party',
      amount: params.won ? 3 : 1,
    });
    user.stats.bestCpm = Math.max(user.stats.bestCpm, params.cpm);
    user.stats.bestModeScore = Math.max(user.stats.bestModeScore ?? 0, params.score);
    user.stats.totalSessions += 1;

    this.advanceQuest('qst-weekly-2', 1);
    await this.persistActiveUser();
    return { coins, exp, eventPoints, leveledUp };
  }

  // ==================== PHASE 5: ADMIN / SCHOOL SYSTEM ====================
  public listClasses(): ClassRoomInfo[] {
    this.requireRole('TEACHER');
    return Array.from(this.classes.values()).filter(c=>this.canManageClass(c)).map(({ memberIds: _m, ...rest }) => rest);
  }

  public createClass(name: string, schoolName: string): ClassRoomInfo {
    const actor = this.requireRole('TEACHER');
    const check = validateDisplayName(name);
    if (!check.valid) {
      throw new Error('クラス名は2〜16文字（HTMLタグ禁止）で入力してください。');
    }
    let code = generateClassCode();
    while ([...this.classes.values()].some(c=>c.classCode===code)) code=generateClassCode();

    const cls: LocalClassRecord = {
      id: `cls-${randomUUID()}`,
      classCode: code,
      name: check.sanitized,
      schoolName: schoolName.trim().slice(0, 32) || 'タイピング学園',
      teacherId: actor.userId,
      teacherName: actor.profile.displayName,
      isActive: true,
      memberCount: 0,
      createdAt: new Date().toISOString().slice(0, 10),
      memberIds: [],
    };
    this.classes.set(cls.id, cls);
    this.tournamentStandings.push({rank:0,classId:cls.id,className:cls.name,schoolName:cls.schoolName,totalPoints:0,avgCpm:0,participants:0});
    const { memberIds: _m, ...info } = cls;
    return info;
  }

  public assignStudent(accountCode:string,classId:string):string {
    const actor=this.requireRole('TEACHER');
    const target=[...this.users.values()].find(u=>u.accountCode.toUpperCase()===accountCode.trim().toUpperCase());
    const cls=this.classes.get(classId);
    if(!target||target.role!=='PLAYER'||!target.isActive||!cls||!cls.isActive||!this.canManageClass(cls))throw Error('有効な生徒ID・管理可能なクラスを指定してください。');
    if(!hasRolePermission(actor.role,'ADMIN')&&target.profile.classId&&target.profile.classId!==cls.id&&!this.canManageUser(target))throw Error('他の先生のクラスからは移動できません。');
    for(const c of this.classes.values()){c.memberIds=c.memberIds.filter(id=>id!==target.userId);c.memberCount=c.memberIds.length;}
    cls.memberIds.push(target.userId);cls.memberCount=cls.memberIds.length;
    target.profile.classId=cls.id;target.profile.className=cls.name;
    return target.profile.displayName;
  }
  public findAccounts(query:string){
    this.requireRole('ADMIN');
    const key=query.trim().normalize('NFKC').toLowerCase();if(key.length<2||key.length>64)throw Error('表示名またはアカウントIDを入力してください。');
    return [...this.users.values()].filter(u=>this.canManageUser(u)&&(u.profile.displayName.normalize('NFKC').toLowerCase().includes(key)||u.accountCode.toLowerCase().includes(key))).sort((a,b)=>b.profile.level-a.profile.level).slice(0,50).map(u=>({userId:u.userId,accountCode:u.accountCode,displayName:u.profile.displayName,level:u.profile.level,gear:this.worldProgressByUser.get(u.userId)?.loot?.items.length??0,className:u.profile.className}));
  }
  public backupTarget(accountCode:string):string {
    this.requireRole('ADMIN');
    const target=[...this.users.values()].find(u=>u.accountCode.toUpperCase()===accountCode.trim().toUpperCase());
    if(!target||!this.canManageUser(target))throw Error('対象アカウントの管理権限がありません。');
    return target.userId;
  }
  public restorePlayerProgress(uid:string,backup:{profile:UserProfile;stats:TypingStatsSummary;progress:PlayerWorldProgress|null}):void {
    this.requireRole('ADMIN');
    const target=this.users.get(uid);
    if(!target||!this.canManageUser(target)||backup.profile.userId!==uid)throw Error('対象アカウントの管理権限がありません。');
    if(this.adventureRuns.get(uid)?.phase==='fight'||[...this.rooms.values()].some(r=>r.status==='PLAYING'&&r.participants.some(p=>p.id===uid)))throw Error('対象プレイヤーがプレイ中です。終了後に復元してください。');
    const {userId,accountCode,displayName,role,classId,className}=target.profile;
    target.profile={...structuredClone(backup.profile),userId,accountCode,displayName,role,classId,className};
    target.stats=structuredClone(backup.stats);
    if(backup.progress)this.worldProgressByUser.set(uid,structuredClone(backup.progress));else this.worldProgressByUser.set(uid,createDefaultWorldProgress());
    this.adventureRuns.delete(uid);
  }
  public toggleClassActive(classId: string): ClassRoomInfo {
    this.requireRole('TEACHER');
    const cls = this.classes.get(classId);
    if (!cls || !this.canManageClass(cls)) throw new Error('クラスが見つからないか権限がありません。');
    cls.isActive = !cls.isActive;
    const { memberIds: _m, ...info } = cls;
    return info;
  }

  public getClassMembers(classId: string): ClassMemberSummary[] {
    this.requireRole('TEACHER');
    const cls = this.classes.get(classId);
    if (!cls || !this.canManageClass(cls)) return [];
    return cls.memberIds
      .map((id) => this.users.get(id))
      .filter((u): u is StoredUser => Boolean(u))
      .map((u) => ({
        userId: u.userId,
        accountCode: u.accountCode,
        displayName: u.profile.displayName,
        role: u.role,
        isActive: u.isActive,
        level: u.profile.level,
        bestCpm: u.stats.bestCpm,
        avgCpm: u.stats.avgCpm,
        avgAccuracy: u.stats.avgAccuracy,
        totalSessions: u.stats.totalSessions,
        totalPracticeSec: u.stats.totalPracticeSec,
        measuredSessions: u.stats.measuredSessions ?? u.stats.totalSessions,
        recentSessions: u.stats.recentSessions ?? [],
        examRank: u.stats.examRank??0,
        keyStats: u.stats.keyStats??{},
        weakKeys: { ...u.stats.weakKeys },
        joinedAt: u.joinedAt,
      }));
  }

  public toggleUserActive(targetUserId: string): boolean {
    this.requireRole('TEACHER');
    const u = this.users.get(targetUserId);
    if (!u || !this.canManageUser(u)) throw new Error('対象ユーザーの管理権限がありません。');
    u.isActive = !u.isActive;
    return u.isActive;
  }

  public updateUserRole(targetUserId: string, newRole: UserRole): UserRole {
    const actor = this.requireRole('ADMIN');
    if (!['PLAYER','TEACHER','MODERATOR','ADMIN'].includes(newRole) || !hasRolePermission(actor.role, newRole) || actor.role === newRole) throw new Error('権限を付与できません。');
    const u = this.users.get(targetUserId);
    if (!u || !this.canManageUser(u)) throw new Error('対象ユーザーの管理権限がありません。');
    u.role = newRole;
    u.profile.role = newRole;
    return newRole;
  }

  public reissueStudentPassword(targetUserId: string): {
    accountCode: string;
    newPassword: string;
  } {
    this.requireRole('TEACHER');
    const u = this.users.get(targetUserId);
    if (!u || !this.canManageUser(u)) throw new Error('対象生徒の管理権限がありません。');
    const newPassword = generateSecurePassword();
    u.passwordHash = hashPassword(newPassword);
    return { accountCode: u.accountCode, newPassword };
  }

  public listAnnouncements(): AnnouncementItem[] {
    return [...this.announcements];
  }

  public postAnnouncement(
    title: string,
    body: string,
    category: AnnouncementItem['category'],
  ): AnnouncementItem {
    this.requireRole('MODERATOR');
    const item: AnnouncementItem = {
      id: `ann-${Date.now()}`,
      title: title.trim().slice(0, 50),
      body: body.trim().slice(0, 200),
      category,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    this.announcements.unshift(item);
    return item;
  }

  public deleteAnnouncement(id: string): void {
    this.requireRole('MODERATOR');
    this.announcements = this.announcements.filter((a) => a.id !== id);
  }

  public setMaintenance(enabled: boolean, message: string): MaintenanceState {
    this.requireRole('ADMIN');
    if(typeof enabled!=='boolean'||typeof message!=='string') throw new Error('設定が不正です。');
    if(enabled){this.rooms.clear();this.adventureRuns.clear();}
    this.maintenance = {
      enabled,
      message: message.trim().slice(0, 160) || '現在メンテナンスモードです。',
    };
    return { ...this.maintenance };
  }

  public setActiveSeasonalEvent(eventId: SeasonalEventId): SeasonalEventConfig {
    this.requireRole('ADMIN');
    if(!SEASONAL_EVENTS.some(e=>e.id===eventId)) throw new Error('不明なイベント');
    this.activeEventId = eventId;
    return this.getActiveEvent();
  }

  private requireRole(minRole: UserRole): StoredUser {
    const user = this.getActiveUser();
    if (!user || !user.isActive || !hasRolePermission(user.role, minRole)) {
      throw new Error('この操作には先生または管理者権限が必要です。');
    }
    return user;
  }

  private canManageClass(c: LocalClassRecord): boolean {
    const u=this.getActiveUser(); return !!u && (hasRolePermission(u.role,'ADMIN') || c.teacherId===u.userId);
  }
  private canManageUser(target: StoredUser): boolean {
    const u=this.getActiveUser(); if(!u || u.userId===target.userId || hasRolePermission(target.role,u.role)) return false;
    return hasRolePermission(u.role,'ADMIN') || (target.role==='PLAYER' && [...this.classes.values()].some(c=>c.teacherId===u.userId && c.memberIds.includes(target.userId)));
  }
  private async persistActiveUser(): Promise<void> { /* persisted atomically by server after RPC */ }
  public roomInfo(id:string): OnlineRoomInfo {
    const room=this.rooms.get(id); if(!room || !room.participants.some(p=>p.id===this.activeUserId)) throw new Error('ルームに参加していません。');
    if(isArcade(room)&&room.arcade){advanceArcade(room);accountCup(room);return room;}
    if(room.status==='PLAYING' && room.matchStartedAt && Date.now()-room.matchStartedAt>=45000){room.status='FINISHED';room.winnerId=[...room.participants].sort((a,b)=>b.progress-a.progress||b.score-a.score)[0]?.id;}
    return room;
  }
  public leaveRoom(id:string): void { const r=this.roomInfo(id); if(isArcade(r)&&!isCoopChaos(r.playMode)&&(r.status==='PLAYING'||r.status==='FINISHED'&&!r.arcade?.players[this.activeUserId!]?.claimed)){const loot=this.getWorldProgress().loot!;loot.arcadeStreak=0;} if(isArcade(r))arcadeLeave(r,this.activeUserId!); r.participants=r.participants.filter(p=>p.id!==this.activeUserId); const host=r.participants.find(p=>!p.isBot); if(!host){this.rooms.delete(id);return;} if(r.hostId===this.activeUserId){r.hostId=host.id;host.isHost=true;} }
  public startRoom(id:string): OnlineRoomInfo {
    const r=this.roomInfo(id); if(r.hostId!==this.activeUserId) throw new Error('ホストのみ開始できます。'); if(r.status==='PLAYING') return r;
    if(isArcade(r)){
      if(r.cup){if(r.cup.finished)throw Error('カップは終了しました。新規ルームを作成してください。');if(r.arcade&&r.participants.some(p=>!p.isBot&&!r.arcade!.players[p.id]?.claimed))throw Error('全員の結果受取を待ってください。');}
      if(r.arcade&&r.status==='FINISHED'&&!isCoopChaos(r.playMode))for(const p of r.participants){if(!p.isBot&&!r.arcade.players[p.id]?.claimed){const loot=this.worldProgressByUser.get(p.id)?.loot;if(loot)loot.arcadeStreak=0;}}
      if(r.playMode==='TYPING_GHOST'){r.participants=r.participants.filter(p=>!p.isBot);if(r.participants.length===1){this.addBotToRoom(id);const bot=r.participants.find(p=>p.isBot)!;const candidate=r.ghostFriend?this.users.get(r.ghostFriend):this.getActiveUser();const ghostUser=candidate?.isActive?candidate:undefined;const trace=ghostUser&&this.worldProgressByUser.get(ghostUser.userId)?.partyMastery?.TYPING_GHOST?.ghost;bot.displayName=r.ghostFriend?'フレンド・ゴースト':'自己ベスト・ゴースト';bot.cpm=Math.max(20,Math.min(1200,trace?.cpm||ghostUser?.stats.bestCpm||150));bot.ghostIntervals=trace?.intervals;}}
      if(r.participants.length<2){if(r.botFill===false)throw Error('2人以上必要です。BOT補充を有効にするか友達を招待してください。');this.addBotToRoom(id);}
      if(r.playMode==='WORD_CONQUEST'&&r.participants.length%2!==0){if(r.botFill===false||r.participants.length>=r.maxPlayers)throw Error('陣取りは同人数の2チームで遊べるよう偶数人必要です。');this.addBotToRoom(id);}
      if(r.cup){r.playMode=nextCupMode(r);r.cup.round++;r.durationSec=r.durationSec||90;}
      const custom=isChaosMode(r.playMode)?chaosQuestions(r.playMode):null;
      const pool=this.getQuestions('WORD',{}).filter(q=>{const len=new RomajiTypingFSM(q.reading).getDisplayState().remainingRomaji.length;return len>=3&&len<=(r.playMode==='PARTY_BOMB'?9:16);});
      initArcade(r,custom??(pool.length?pool:this.getQuestions('WORD',{})).slice(0,28));return r;
    }
    const humans=r.participants.filter(p=>!p.isBot);
    if(humans.length>1 && r.playMode!=='VERSUS_RACE') throw new Error('複数人での同時対戦はレースのみ対応しています。');
    if(humans.length>1)r.participants=humans;else if(r.participants.length<2){if(r.botFill===false)throw Error('2人以上必要です。');this.addBotToRoom(id);}
    r.participants.forEach(p=>{p.progress=0;p.score=0;if(!p.isBot)p.cpm=0;});
    r.matchStartedAt=Date.now();r.matchQuestions=this.getQuestions('WORD',{});delete r.winnerId;r.status='PLAYING';return r;
  }
  public updateRoomProgress(id:string,progress:number,score:number,cpm:number): OnlineRoomInfo {
    const r=this.roomInfo(id);if(isArcade(r))throw Error('専用の入力判定が必要です。');if(r.status!=='PLAYING')return r;
    if(![progress,score,cpm].every(Number.isFinite)||progress<0||progress>100||score<0||score>50000||cpm<0||cpm>1200)throw Error('不正な進行データ');
    const p=r.participants.find(p=>p.id===this.activeUserId)!;const elapsed=Math.max(0,Date.now()-(r.matchStartedAt??Date.now()));
    if(r.playMode==='VERSUS_RACE'&&r.participants.filter(x=>!x.isBot).length>1&&progress===100&&elapsed<3000)throw Error('対戦の進行速度が不正です');
    p.progress=Math.max(p.progress,progress);p.score=Math.max(p.score,score);p.cpm=cpm;
    if(progress===100 && r.participants.filter(p=>!p.isBot).length>1){r.status='FINISHED';r.winnerId=p.id;}return r;
  }
  public submitArcadeWord(id:string,matchId:string,index:number,typed:string):OnlineRoomInfo {
    return arcadeWord(this.roomInfo(id),this.activeUserId!,matchId,index,typed);
  }
  public useArcadeSkill(id:string,matchId:string,action:ArcadeAction):OnlineRoomInfo {
    return arcadeAction(this.roomInfo(id),this.activeUserId!,matchId,action);
  }
  public async claimArcadeResult(id:string,matchId:string){
    const r=this.roomInfo(id),p=r.participants.find(p=>p.id===this.activeUserId),a=r.arcade;
    if(!a||a.matchId!==matchId||!p||r.status!=='FINISHED')throw Error('試合が完了していません。');
    const s=a.players[p.id];if(!s||s.claimed)throw Error('受取済みです。');let specialReward='';
    const won=arcadeWon(r,p.id);const played=s.keys>0;
    const result=played?await this.submitPartyOrEventSession({label:r.playMode,score:Math.min(50000,p.score),cpm:p.cpm,accuracy:100*s.keys/Math.max(1,s.keys+(s.misses??0)),won,isOnlineRoom:true}):{coins:0,exp:0,eventPoints:0,leveledUp:false};
    if(played){
      const prog=this.getWorldProgress();
      if(!isCoopChaos(r.playMode)){
        const loot=prog.loot??=emptyLoot();loot.arcadeStreak=won?(loot.arcadeStreak??0)+1:0;
        if(loot.arcadeStreak>=3){loot.arcadeStreak=0;loot.secretTickets=(loot.secretTickets??0)+1;specialReward='3連勝！ 裏ボス挑戦権 +1';}
      }
      const unlocked=recordMastery(prog,r.playMode,p,s,won);if(r.cup?.finished){const winCup=(r.cup.scores[p.id]??0)===Math.max(...r.participants.map(x=>r.cup!.scores[x.id]??0));unlocked.push(...recordMastery(prog,'PARTY_CUP',{...p,score:r.cup.scores[p.id]??0},s,winCup));}
      if(unlocked.length)specialReward+=(specialReward?' ／ ':'')+'マスタリー報酬 '+unlocked.length+'個';
      prog.arcadeMatches=(prog.arcadeMatches??0)+1;
      if(won){prog.arcadeWins=(prog.arcadeWins??0)+1;if(r.playMode==='PARTY_BOMB')prog.bombWins=(prog.bombWins??0)+1;if(r.playMode==='CHAOS_RACE')prog.chaosWins=(prog.chaosWins??0)+1;}
      if(r.playMode==='WORLD_RAID'){const raid=this.currentWorldRaid();const contribution=Math.min(raid.hp,s.damage??0);raid.hp-=contribution;specialReward='全体レイドに '+contribution+' ダメージ貢献！';}
      if(r.playMode==='COOP_DUNGEON'&&won){const loot=prog.loot??=emptyLoot();const drop=rollGear(1,true,'協力ダンジョン');const stored=storeGear(loot,[drop]);loot.shards+=2;specialReward=stored.kept.length?'装備報酬：'+drop.name+'（'+drop.rarity+'）・強化素材 +2':'所持上限：強化素材に変換 +'+(stored.overflowShards+2);}
      const unlocks:string[]=[];
      if((prog.bombWins??0)>=3)unlocks.push('title_bomb_master');
      if((prog.chaosWins??0)>=3)unlocks.push('title_chaos_master');
      if((prog.arcadeMatches??0)>=10)unlocks.push('pet_arcade');
      for(const item of unlocks)if(!prog.ownedCosmetics.includes(item))prog.ownedCosmetics.push(item);
      this.growPet(this.getActiveUser()!,s.keys,0,Math.max(1000,Date.now()-r.matchStartedAt!));
    }
    s.claimed=true;return {...result,specialReward};
  }
  public finishRoom(id:string): void {const r=this.roomInfo(id);if(isArcade(r))throw Error('サーバーが試合を終了します。'); if(r.hostId===this.activeUserId && r.participants.filter(p=>!p.isBot).length===1)r.status='FINISHED';}
}
