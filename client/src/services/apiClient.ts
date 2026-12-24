import { lessonQuestions } from '../../../shared/constants/evolution.js';
import { selectLearningQuestions, isJapaneseQuestion } from '../../../shared/constants/learningQuestions.js';
import {
  GAME_MODES,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_TYPING_QUESTIONS,
  expRequiredForLevel,
} from '../../../shared/constants/gameModes.js';
import {
  COSMETIC_CATALOG,
  INITIAL_QUESTS,
  SEASONAL_EVENTS,
  TOWN_BUILDINGS,
  WORLD_AREAS,
} from '../../../shared/constants/worldData.js';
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
  ServerControlState,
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
} from '../../../shared/types/index.js';
import {
  hasRolePermission,
  normalizeClassCode,
  validateDisplayName,
} from '../../../shared/utils/security.js';
import type { GameService } from '../../../server/src/gameService.js';
export type { LobbyBootstrapData } from '../../../server/src/gameService.js';


class ApiClient {
  
  private data: any = null;
  private lastSnapshot=0;
  private refreshTask:Promise<void>|null=null;
  private async call(method:string,args:unknown[]=[]): Promise<any> {
    const response=await fetch('/api/game',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({method,args,compact:['roomInfo','updateRoomProgress','submitArcadeWord','useArcadeSkill','startAdventure','adventureInfo','adventureAction','adventureRoom','abandonAdventure','getActiveAdventure'].includes(method)})});
    let payload:any;try{payload=await response.json();}catch{throw new Error('サーバー起動中または通信エラーです。再試行してください。');} if(!response.ok) {if(payload.code==='MAINTENANCE')window.dispatchEvent(new Event('tw-maintenance'));const err=new Error(payload.error || 'サーバーとの通信に失敗しました。');Object.assign(err,{status:response.status});throw err;}
    if(payload.snapshot){this.data=payload.snapshot;this.lastSnapshot=Date.now();}
    
    return payload.result;
  }
  async init() { try { await this.call('snapshot'); } catch { this.data=null; } }
  async login(...args:Parameters<GameService['login']>):Promise<Awaited<ReturnType<GameService['login']>>> {return this.call('login',args);}
  async registerWithClass(...args:Parameters<GameService['registerWithClass']>):Promise<Awaited<ReturnType<GameService['registerWithClass']>>> {return this.call('registerWithClass',args);}
  async logout(){ await this.call('logout'); this.data=null; }
  async refresh(){if(!this.refreshTask)this.refreshTask=this.call('snapshot').then(()=>{}).finally(()=>{this.refreshTask=null;});await this.refreshTask;}
  async getLobbyBootstrap():Promise<import('../../../server/src/gameService.js').LobbyBootstrapData>{if(!this.data||Date.now()-this.lastSnapshot>5000)await this.refresh();const d=this.data;return {profile:d.user.profile,stats:d.user.stats,modes:GAME_MODES,announcements:d.announcements,eventBanner:d.banner,activeEvent:d.event,maintenance:d.maintenance,rankings:this.getRankings(),onlineCount:d.onlineCount,connectionMode:'online',worldProgress:d.progress};}
  getActiveUser(): {userId:string;profile:UserProfile;stats:TypingStatsSummary;role:UserRole}|null {return this.data?.user??null;}
  getCosmetics():CosmeticItem[]{return this.data?.cosmetics??COSMETIC_CATALOG;}
  isSchoolMode():boolean{return this.data?.schoolMode===true&&this.data?.user?.role==='PLAYER';}
  getSchoolSetting():boolean{return this.data?.schoolMode===true;}
  getGiftHistory():{actor:string;recipient:string;itemId:string;at:string}[]{return this.data?.giftHistory??[];}
  getCustomEvent():{name:string;targetCpm:number;endsAt:string;results:{name:string;cpm:number}[]}|null{return this.data?.customEvent??null;}
  async bulkGift(scope:string,id:string):Promise<number>{return this.call('bulkGift',[scope,id]);}
  async createCosmetic(category:string,name:string,color:string,description:string){return this.call('createCosmetic',[category,name,color,description]);}
  async markGiftsRead(){return this.call('markGiftsRead');}
  async setSchoolMode(enabled:boolean){return this.call('setSchoolMode',[enabled]);}
  async createTypingEvent(name:string,target:number,minutes:number){return this.call('createTypingEvent',[name,target,minutes]);}
  getWorldRaid():{day:string;hp:number;maxHp:number}|null{return this.data?.worldRaid??null;}
  getWorldProgress():PlayerWorldProgress{return this.data.progress;}
  getActiveEvent():SeasonalEventConfig{return this.data.event;}
  getEventBanner():EventBannerInfo{return this.data.banner;}
  getMaintenanceState():MaintenanceState{return this.data?.maintenance??{enabled:false,message:''};}
  async fetchMaintenance():Promise<ServerControlState>{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),4000);try{const r=await fetch('/api/maintenance',{cache:'no-store',credentials:'same-origin',signal:controller.signal});if(!r.ok)throw Error('状態確認に失敗しました');const value=await r.json();if(typeof value.enabled!=='boolean'||typeof value.message!=='string'||typeof value.reloadRevision!=='string')throw Error('状態確認に失敗しました');if(this.data){this.data.maintenance={enabled:value.enabled,message:value.message};this.data.reloadRevision=value.reloadRevision;}return value;}finally{clearTimeout(timeout);}}
  getReloadRevision():string {return this.data?.reloadRevision??'initial';}
  async requestGlobalReload():Promise<string>{return this.call('requestGlobalReload');}
  async changeDisplayName(name:string):Promise<UserProfile>{return this.call('changeDisplayName',[name]);}
  getQuestions(mode:string,weakKeys:Record<string,number>,category?:TypingQuestion['category']):TypingQuestion[]{if(mode==='HOME'||mode==='PRACTICAL')return lessonQuestions(mode);const all:TypingQuestion[]=this.data?.questions??INITIAL_TYPING_QUESTIONS;const pool=category?all.filter(q=>q.category===category):all;return pool.length?selectLearningQuestions(pool,mode,weakKeys):[];}
  listAllQuestions():TypingQuestion[]{return (this.data?.questions??INITIAL_TYPING_QUESTIONS).filter(isJapaneseQuestion);}
  getRankings(scope:RankingScope='GLOBAL',sort:RankingSortBy='CPM'):RankingEntry[]{return this.data?.rankings[scope+':'+sort]??[];}
  listPublicRooms():OnlineRoomInfo[]{return this.data?.rooms??[];}
  getFriends():FriendEntry[]{return this.data?.friends??[];}
  getTournamentStandings():TournamentClassStanding[]{return this.data?.standings??[];}
  listClasses():ClassRoomInfo[]{return this.data?.classes??[];}
  getClassMembers(id:string):ClassMemberSummary[]{return this.data?.members[id]??[];}
  listAnnouncements():AnnouncementItem[]{return this.data?.announcements??[];}
  async submitTrainingSession(...args:Parameters<GameService['submitTrainingSession']>):Promise<Awaited<ReturnType<GameService['submitTrainingSession']>>> {return this.call('submitTrainingSession',args);}
  async submitGameCenterSession(...args:Parameters<GameService['submitGameCenterSession']>):Promise<Awaited<ReturnType<GameService['submitGameCenterSession']>>> {return this.call('submitGameCenterSession',args);}
  async claimQuest(...args:Parameters<GameService['claimQuest']>):Promise<Awaited<ReturnType<GameService['claimQuest']>>> {return this.call('claimQuest',args);}
  async startAdventure(...args:Parameters<GameService['startAdventure']>):Promise<Awaited<ReturnType<GameService['startAdventure']>>>{return this.call('startAdventure',args);}
  async adventureInfo(...args:Parameters<GameService['adventureInfo']>):Promise<Awaited<ReturnType<GameService['adventureInfo']>>>{return this.call('adventureInfo',args);}
  async adventureAction(...args:Parameters<GameService['adventureAction']>):Promise<Awaited<ReturnType<GameService['adventureAction']>>>{return this.call('adventureAction',args);}
  async adventureRoom(...args:Parameters<GameService['adventureRoom']>):Promise<Awaited<ReturnType<GameService['adventureRoom']>>>{return this.call('adventureRoom',args);}
  async abandonAdventure(...args:Parameters<GameService['abandonAdventure']>):Promise<Awaited<ReturnType<GameService['abandonAdventure']>>>{return this.call('abandonAdventure',args);}
  async getActiveAdventure(...args:Parameters<GameService['getActiveAdventure']>):Promise<Awaited<ReturnType<GameService['getActiveAdventure']>>>{return this.call('getActiveAdventure',args);}
  async claimAdventureLoot(...args:Parameters<GameService['claimAdventureLoot']>):Promise<Awaited<ReturnType<GameService['claimAdventureLoot']>>>{return this.call('claimAdventureLoot',args);}
  async buildAction(...args:Parameters<GameService['buildAction']>):Promise<Awaited<ReturnType<GameService['buildAction']>>>{return this.call('buildAction',args);}
  async gearAction(...args:Parameters<GameService['gearAction']>):Promise<Awaited<ReturnType<GameService['gearAction']>>>{return this.call('gearAction',args);}
  async completeLifeActivity(...args:Parameters<GameService['completeLifeActivity']>):Promise<Awaited<ReturnType<GameService['completeLifeActivity']>>> {return this.call('completeLifeActivity',args);}
  async upgradeTownBuilding(...args:Parameters<GameService['upgradeTownBuilding']>):Promise<Awaited<ReturnType<GameService['upgradeTownBuilding']>>> {return this.call('upgradeTownBuilding',args);}
  async favoritePet(id:string):Promise<boolean>{return this.call('favoritePet',[id]);}
  async giftCosmetic(...args:Parameters<GameService['giftCosmetic']>):Promise<ReturnType<GameService['giftCosmetic']>> {return this.call('giftCosmetic',args);}
  async buyOrEquipCosmetic(...args:Parameters<GameService['buyOrEquipCosmetic']>):Promise<Awaited<ReturnType<GameService['buyOrEquipCosmetic']>>> {return this.call('buyOrEquipCosmetic',args);}
  async submitPartyOrEventSession(...args:Parameters<GameService['submitPartyOrEventSession']>):Promise<Awaited<ReturnType<GameService['submitPartyOrEventSession']>>> {return this.call('submitPartyOrEventSession',args);}
  async setPartyLoadout(...args:Parameters<GameService['setPartyLoadout']>):Promise<OnlineRoomInfo>{return this.call('setPartyLoadout',args);}
  async getPartyRanking(...args:Parameters<GameService['getPartyRanking']>):Promise<Awaited<ReturnType<GameService['getPartyRanking']>>>{return this.call('getPartyRanking',args);}
  async setCardDeck(id:string,deck:import('../../../shared/types/index.js').ArcadeAction[]):Promise<OnlineRoomInfo>{return this.call('setCardDeck',[id,deck]);}
  async findAccounts(query:string):Promise<{userId:string;accountCode:string;displayName:string;level:number;gear:number;className:string|null}[]>{return this.call('findAccounts',[query]);}
  async assignStudent(accountCode:string,classId:string):Promise<string>{return this.call('assignStudent',[accountCode,classId]);}
  async listPlayerBackups(accountCode:string):Promise<{id:string;createdAt:string;level:number;gear:number;name:string}[]>{return this.call('listPlayerBackups',[accountCode]);}
  async restorePlayerBackup(accountCode:string,id:string):Promise<void>{return this.call('restorePlayerBackup',[accountCode,id]);}
  async createClass(...args:Parameters<GameService['createClass']>):Promise<Awaited<ReturnType<GameService['createClass']>>> {return this.call('createClass',args);}
  async toggleClassActive(...args:Parameters<GameService['toggleClassActive']>):Promise<Awaited<ReturnType<GameService['toggleClassActive']>>> {return this.call('toggleClassActive',args);}
  async reissueStudentPassword(...args:Parameters<GameService['reissueStudentPassword']>):Promise<Awaited<ReturnType<GameService['reissueStudentPassword']>>> {return this.call('reissueStudentPassword',args);}
  async toggleUserActive(...args:Parameters<GameService['toggleUserActive']>):Promise<Awaited<ReturnType<GameService['toggleUserActive']>>> {return this.call('toggleUserActive',args);}
  async updateUserRole(...args:Parameters<GameService['updateUserRole']>):Promise<Awaited<ReturnType<GameService['updateUserRole']>>> {return this.call('updateUserRole',args);}
  async updateQuestion(...args:Parameters<GameService['updateQuestion']>):Promise<Awaited<ReturnType<GameService['updateQuestion']>>> {return this.call('updateQuestion',args);}
  async addQuestion(...args:Parameters<GameService['addQuestion']>):Promise<Awaited<ReturnType<GameService['addQuestion']>>> {return this.call('addQuestion',args);}
  async deleteQuestion(...args:Parameters<GameService['deleteQuestion']>):Promise<Awaited<ReturnType<GameService['deleteQuestion']>>> {return this.call('deleteQuestion',args);}
  async postAnnouncement(...args:Parameters<GameService['postAnnouncement']>):Promise<Awaited<ReturnType<GameService['postAnnouncement']>>> {return this.call('postAnnouncement',args);}
  async deleteAnnouncement(...args:Parameters<GameService['deleteAnnouncement']>):Promise<Awaited<ReturnType<GameService['deleteAnnouncement']>>> {return this.call('deleteAnnouncement',args);}
  async setMaintenance(...args:Parameters<GameService['setMaintenance']>):Promise<Awaited<ReturnType<GameService['setMaintenance']>>> {return this.call('setMaintenance',args);}
  async setActiveSeasonalEvent(...args:Parameters<GameService['setActiveSeasonalEvent']>):Promise<Awaited<ReturnType<GameService['setActiveSeasonalEvent']>>> {return this.call('setActiveSeasonalEvent',args);}
  async createOnlineRoom(...args:Parameters<GameService['createOnlineRoom']>):Promise<Awaited<ReturnType<GameService['createOnlineRoom']>>> {return this.call('createOnlineRoom',args);}
  async joinOnlineRoomByCode(...args:Parameters<GameService['joinOnlineRoomByCode']>):Promise<Awaited<ReturnType<GameService['joinOnlineRoomByCode']>>> {return this.call('joinOnlineRoomByCode',args);}
  async addBotToRoom(...args:Parameters<GameService['addBotToRoom']>):Promise<Awaited<ReturnType<GameService['addBotToRoom']>>> {return this.call('addBotToRoom',args);}
  async addFriendByCode(...args:Parameters<GameService['addFriendByCode']>):Promise<Awaited<ReturnType<GameService['addFriendByCode']>>> {return this.call('addFriendByCode',args);}
  async roomInfo(...args:Parameters<GameService['roomInfo']>):Promise<Awaited<ReturnType<GameService['roomInfo']>>> {return this.call('roomInfo',args);}
  async leaveRoom(...args:Parameters<GameService['leaveRoom']>):Promise<Awaited<ReturnType<GameService['leaveRoom']>>> {return this.call('leaveRoom',args);}
  async removeBotFromRoom(...args:Parameters<GameService['removeBotFromRoom']>):Promise<Awaited<ReturnType<GameService['removeBotFromRoom']>>>{return this.call('removeBotFromRoom',args);}
  async setRoomBotFill(...args:Parameters<GameService['setRoomBotFill']>):Promise<Awaited<ReturnType<GameService['setRoomBotFill']>>>{return this.call('setRoomBotFill',args);}
  async submitArcadeWord(...args:Parameters<GameService['submitArcadeWord']>):Promise<Awaited<ReturnType<GameService['submitArcadeWord']>>>{return this.call('submitArcadeWord',args);}
  async useArcadeSkill(...args:Parameters<GameService['useArcadeSkill']>):Promise<Awaited<ReturnType<GameService['useArcadeSkill']>>>{return this.call('useArcadeSkill',args);}
  async claimArcadeResult(...args:Parameters<GameService['claimArcadeResult']>):Promise<Awaited<ReturnType<GameService['claimArcadeResult']>>>{return this.call('claimArcadeResult',args);}
  async startRoom(...args:Parameters<GameService['startRoom']>):Promise<Awaited<ReturnType<GameService['startRoom']>>> {return this.call('startRoom',args);}
  async updateRoomProgress(...args:Parameters<GameService['updateRoomProgress']>):Promise<Awaited<ReturnType<GameService['updateRoomProgress']>>> {return this.call('updateRoomProgress',args);}
  async finishRoom(...args:Parameters<GameService['finishRoom']>):Promise<Awaited<ReturnType<GameService['finishRoom']>>> {return this.call('finishRoom',args);}
}
export const apiClient = new ApiClient();
