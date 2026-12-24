import {PARTY_CARDS,PARTY_MODES,PARTY_RULES,DEFAULT_CARDS,CARD_ACTIONS,actionCard,partyLevel,PARTY_MILESTONES} from '../../../shared/games/party.js';
import {CHAOS_MODES,CHAOS_CONFIG,isChaosMode,isCoopChaos,arcadeWon,isArcadeMode,ROOM_DURATIONS,type ChaosDifficulty} from '../../../shared/games/chaos.js';
import { bindTypingInput, validTypingKey, validTypingChar } from '../services/typingInput.js';
import { setTypingSpans } from '../services/typingHud.js';
import { RomajiTypingFSM } from '../../../shared/typing/romajiEngine.js';
import type {
  OnlineRoomInfo,
  ArcadeAction,
  RankingScope,
  RankingSortBy,
  RoomPlayMode,
  TypingQuestion,
} from '../../../shared/types/index.js';
import { escapeHtml } from '../../../shared/utils/security.js';
import { soundManager } from '../audio/soundManager.js';
import type { WorldCanvasRenderer } from '../canvas/worldCanvas.js';
import { apiClient } from '../services/apiClient.js';

export type OnlineTab = 'rooms' | 'friends' | 'ranking';

export interface OnlineModeCallbacks {
  onExitToLobby: () => void;
  onProfileUpdated: () => Promise<void>;
}

const ROOM_MODE_LABEL = {
  VERSUS_RACE: '🏁 オンライン対戦レース（最大8人）',
  COOP_BOSS: '🐉 CPU協力ボス練習',
  PARTY_BOMB: '💣 TYPING BOMB（最大8人）',
  CHAOS_RACE: '⚡ CHAOS RACE（最大8人）',
  PARTY_CUP:'🏆 PARTY CUP（3〜10試合）',
  ...Object.fromEntries(CHAOS_MODES.map(mode=>[mode,CHAOS_CONFIG[mode].icon+' '+CHAOS_CONFIG[mode].name])),
} as Record<RoomPlayMode,string>;

export class OnlineModeController {
  private overlay: HTMLElement;
  private canvas: WorldCanvasRenderer;
  private cb: OnlineModeCallbacks;

  private preferredRoomMode:RoomPlayMode='VERSUS_RACE';
  private activeTab: OnlineTab = 'rooms';
  private activeRoom: OnlineRoomInfo | null = null;
  private statusMsg = '';
  private errorMsg = '';

  // Ranking filters
  private rankingScope: RankingScope = 'GLOBAL';
  private rankingSort: RankingSortBy = 'CPM';

  // Live online match state
  private matchRunning = false;
  private matchFinished = false;
  private matchResultSummary: {
    won: boolean;
    rank: number;
    score: number;
    cpm: number;
    accuracy: number;
    coins: number;
    exp: number;
    specialReward?:string;
  } | null = null;
  private matchQuestions: TypingQuestion[] = [];
  private matchQIdx = 0;
  private matchTargetWords = 8;
  private fsm: RomajiTypingFSM | null = null;
  private correctKeys = 0;
  private missKeys = 0;
  private combo = 0;
  private startMs = 0;
  private bossHp = 400;
  private bossMaxHp = 400;
  private timeLeftSec = 45;
  private tickTimer: number | null = null;
  private pollTimer:number|null=null;
  private polling=false;
  private boardSignature='';
  private boardElement:Element|null=null;
  private active=false;
  private lastMatchStart=0;
  private arcadeKeys='';
  private arcadePending:{index:number;typed:string}|null=null;
  private arcadeReceivedAt=0;
  private arcadeFinishing=false;
  private isArcade(){return isArcadeMode(this.activeRoom?.playMode);}
  private arcadePlayer(){return this.activeRoom?.arcade?.players[this.myId()??''];}
  private async syncArcade(action?:ArcadeAction){
    const old=this.activeRoom;if(!old?.arcade||this.polling||!this.active)return;
    this.polling=true;const id=old.id,matchId=old.arcade.matchId;
    try{
      let next:OnlineRoomInfo;
      if(this.arcadePending){const pending=this.arcadePending;next=await apiClient.submitArcadeWord(id,matchId,pending.index,pending.typed);}
      else if(action)next=await apiClient.useArcadeSkill(id,matchId,action);
      else next=await apiClient.roomInfo(id);
      if(!this.active||this.activeRoom?.id!==id||this.activeRoom?.arcade?.matchId!==matchId)return;
      this.activeRoom=next;this.arcadeReceivedAt=Date.now();this.errorMsg='';
      const player=this.arcadePlayer();
      if(player&&player.wordIndex!==this.matchQIdx){this.matchQIdx=player.wordIndex;this.arcadeKeys='';this.arcadePending=null;this.fsm=new RomajiTypingFSM(this.matchQuestions[this.matchQIdx%this.matchQuestions.length].reading);}
      if(player?.eliminated){this.arcadePending=null;this.arcadeKeys='';}
      if(next.status==='FINISHED')void this.finishArcade();
      else this.updateLiveMatchDom();
    }catch(err){
      if(this.active&&this.activeRoom?.id===id){this.errorMsg=err instanceof Error?err.message:'通信エラー';if(this.arcadePending&&!(err instanceof TypeError)){this.arcadePending=null;this.arcadeKeys='';this.fsm=new RomajiTypingFSM(this.matchQuestions[this.matchQIdx%this.matchQuestions.length].reading);}this.updateLiveMatchDom();}
    }finally{this.polling=false;}
  }
  private async finishArcade(){
    if(this.arcadeFinishing||!this.matchRunning||!this.activeRoom?.arcade)return;
    this.arcadeFinishing=true;this.stopTick();this.matchRunning=false;this.matchFinished=true;
    const room=this.activeRoom,matchId=room.arcade!.matchId,me=room.participants.find(p=>p.id===this.myId())!;
    const ranked=[...room.participants].sort((a,b)=>Number(b.id===room.winnerId)-Number(a.id===room.winnerId)||Number(room.arcade!.players[a.id].eliminated)-Number(room.arcade!.players[b.id].eliminated)||b.progress-a.progress||b.score-a.score);
    try{
      const reward=await apiClient.claimArcadeResult(room.id,matchId);
      if(!this.active||this.activeRoom?.id!==room.id)return;
      this.matchResultSummary={won:arcadeWon(room,this.myId()??''),rank:ranked.findIndex(p=>p.id===this.myId())+1,score:me.score,cpm:me.cpm,accuracy:Math.round(100*this.correctKeys/Math.max(1,this.correctKeys+this.missKeys)*10)/10,coins:reward.coins,exp:reward.exp,specialReward:reward.specialReward};
      await this.cb.onProfileUpdated();
    }catch(err){this.errorMsg=err instanceof Error?err.message:'報酬取得に失敗しました。';}
    finally{this.arcadeFinishing=false;if(this.active)this.render();}
  }
  private myId(){return apiClient.getActiveUser()?.userId;}
  private multiplayer(){return (this.activeRoom?.participants.filter(p=>!p.isBot).length??0)>1;}

  constructor(
    overlay: HTMLElement,
    canvas: WorldCanvasRenderer,
    callbacks: OnlineModeCallbacks,
  ) {
    this.overlay = overlay;
    this.canvas = canvas;
    this.cb = callbacks;
  }

  public open(tab: OnlineTab = 'rooms',mode:RoomPlayMode='VERSUS_RACE'): void {
    this.preferredRoomMode=mode;
    this.stopTick();
    this.activeTab = tab;
    this.matchRunning = false;
    this.matchFinished = false;
    this.matchResultSummary = null;
    this.statusMsg = '';
    this.errorMsg = '';
    this.canvas.setMode('town');
    this.render();
    this.active=true;
    void apiClient.refresh().then(()=>{if(this.active)this.render();}).catch(()=>{});
    if(this.pollTimer!==null)window.clearInterval(this.pollTimer);
    this.pollTimer=window.setInterval(()=>void this.pollRoom(),450);
  }

  public dispose(): void {
    this.active=false;if(this.pollTimer!==null){window.clearInterval(this.pollTimer);this.pollTimer=null;}
    this.stopTick();
    this.matchRunning = false;
    const room=this.activeRoom;this.activeRoom=null;if(room)void apiClient.leaveRoom(room.id).catch(()=>{});
  }

  private async pollRoom(){
    if(!this.active||this.polling||!this.activeRoom||this.arcadeFinishing)return;
    if(this.matchRunning&&this.isArcade()){await this.syncArcade();return;}
    this.polling=true;const id=this.activeRoom.id;
    try{
      if(this.matchRunning && this.multiplayer()){
        const me=this.activeRoom.participants.find(p=>p.id===this.myId());
        if(!me)return;
        const r=await apiClient.updateRoomProgress(id,me.progress,me.score,Math.min(1200,me.cpm));
        if(!this.active||this.activeRoom?.id!==id||!this.matchRunning)return;
        const current=this.activeRoom.participants.find(p=>p.id===this.myId());
        if(current&&r.status==='PLAYING')r.participants=r.participants.map(p=>p.id===current.id?{...p,progress:Math.max(p.progress,current.progress),score:Math.max(p.score,current.score)}:p);
        this.activeRoom=r;if(r.status==='FINISHED')void this.finishOnlineMatch(r.winnerId===this.myId());else this.updateLiveMatchDom();
      }else if(!this.matchRunning){
        const before=JSON.stringify(this.activeRoom);const r=await apiClient.roomInfo(id);
        if(!this.active||this.activeRoom?.id!==id)return;
        this.activeRoom=r;if(r.status==='PLAYING'&&r.matchStartedAt!==this.lastMatchStart)this.beginRoomMatch();else if(before!==JSON.stringify(r))this.render();
      }
    }catch(err){if(this.active){this.errorMsg=err instanceof Error?err.message:'通信エラー';}}finally{this.polling=false;}
  }

  private stopTick(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if(!validTypingKey(e))return;
    if (!this.matchRunning || !this.fsm) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      void this.abortOnline();return;
    }
    if (e.key.length !== 1 || !/^[a-zA-Z-]$/.test(e.key)) return;
    e.preventDefault();
    this.processChar(e.key.toLowerCase());
  }

  private processChar(ch: string): void {
    if(!validTypingChar(ch))return;
    if (!this.fsm || !this.matchRunning || !this.activeRoom) return;
    if(this.isArcade()){this.processArcadeChar(ch);return;}
    const outcome = this.fsm.handleKey(ch);
    const me = this.activeRoom.participants.find((p) => p.id===this.myId());

    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      this.canvas.triggerTypingHit(this.combo);
      soundManager.playSfx(this.combo % 10 === 0 ? 'combo_up' : 'key_ok');

      if (this.activeRoom.playMode === 'COOP_BOSS') {
        this.bossHp = Math.max(0, this.bossHp - 4);
      }

      if (outcome.wordCompleted) {
        this.matchQIdx += 1;
        this.canvas.triggerWordClear('CLEAR!');
        soundManager.playSfx('word_clear');
        if (me) {
          me.score += 120 + this.combo * 4;
          me.progress = Math.min(100, Math.round((this.matchQIdx / this.matchTargetWords) * 100));
        }
        if (this.activeRoom.playMode === 'COOP_BOSS') {
          this.bossHp = Math.max(0, this.bossHp - 28);
          if (this.bossHp <= 0) {
            void this.finishOnlineMatch(true);
            return;
          }
        } else if (this.matchQIdx >= this.matchTargetWords) {
          void this.finishOnlineMatch(true);
          return;
        }
        const nextQ = this.matchQuestions[this.matchQIdx % this.matchQuestions.length];
        this.fsm = new RomajiTypingFSM(nextQ.reading);
      }
    } else {
      this.missKeys += 1;
      this.combo = 0;
      this.canvas.triggerTypingMiss();
      soundManager.playSfx('key_miss');
    }

    this.updateLiveMatchDom();
  }

  private processArcadeChar(ch:string){
    if(!this.fsm||this.arcadePending||this.arcadePlayer()?.eliminated||this.activeRoom?.status!=='PLAYING')return;
    if(this.arcadeKeys.length>=180){this.arcadeKeys='';this.fsm=new RomajiTypingFSM(this.matchQuestions[this.matchQIdx%this.matchQuestions.length].reading);}
    this.arcadeKeys+=ch;const outcome=this.fsm.handleKey(ch);
    if(outcome.hit){this.correctKeys++;this.combo++;this.canvas.triggerTypingHit(this.combo);
      if(outcome.wordCompleted){this.arcadePending={index:this.matchQIdx,typed:this.arcadeKeys};this.canvas.triggerWordClear('CLEAR!');void this.syncArcade();}
    }else{this.missKeys++;this.combo=0;this.canvas.triggerTypingMiss();}
    this.updateLiveMatchDom();
  }
  private async abortOnline(){
    this.stopTick();this.matchRunning=false;this.matchFinished=false;this.arcadePending=null;const room=this.activeRoom;this.activeRoom=null;
    if(room)try{await apiClient.leaveRoom(room.id);}catch{}if(this.active)this.render();
  }
  private async startRoomMatch(): Promise<void> {
    if (!this.activeRoom) return;
    try { this.activeRoom = await apiClient.startRoom(this.activeRoom.id); } catch(err) {this.errorMsg=err instanceof Error?err.message:'開始できません。';this.render();return;}
    this.beginRoomMatch();
  }

  private beginRoomMatch():void {
    if(!this.active||!this.activeRoom)return;
    this.lastMatchStart=this.activeRoom.matchStartedAt??Date.now();
    this.matchQuestions = this.activeRoom.matchQuestions??apiClient.getQuestions('WORD', {});
    this.matchQIdx = this.arcadePlayer()?.wordIndex??0;
    this.arcadeKeys='';this.arcadePending=null;this.arcadeFinishing=false;this.arcadeReceivedAt=Date.now();
    this.matchTargetWords = this.activeRoom.playMode === 'VERSUS_RACE' ? 7 : 12;
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.startMs = this.lastMatchStart;
    this.bossMaxHp = 280 + this.activeRoom.participants.length * 45;
    this.bossHp = this.bossMaxHp;
    this.timeLeftSec = this.activeRoom.arcade?Math.max(0,(this.activeRoom.arcade.endsAt-this.activeRoom.arcade.serverNow)/1000):45;
    this.matchRunning = true;
    this.matchFinished = false;
    this.matchResultSummary = null;
    this.fsm = new RomajiTypingFSM(this.matchQuestions[this.matchQIdx%this.matchQuestions.length].reading);

    this.canvas.setMode(this.activeRoom.playMode === 'COOP_BOSS'||['SPELL_DUEL','WORLD_RAID','COOP_DUNGEON','TYPING_DEFENSE'].includes(this.activeRoom.playMode) ? 'battle' : 'race');
    soundManager.playBgm('training');
    soundManager.playSfx('btn_click');

    this.stopTick();
    this.tickTimer = window.setInterval(() => this.onMatchTick(), 250);
    this.render();
    this.overlay.querySelector<HTMLInputElement>('#online-mobile-input')?.focus();
  }

  private onMatchTick(): void {
    if (!this.matchRunning || !this.activeRoom) return;
    if(this.isArcade()&&this.activeRoom.arcade){
      const a=this.activeRoom.arcade;
      this.timeLeftSec=Math.max(0,(a.endsAt-a.serverNow-(Date.now()-this.arcadeReceivedAt))/1000);
      if(this.activeRoom.playMode==='CHAOS_RACE')this.canvas.setRaceState(this.activeRoom.participants.slice(0,4).map((p,idx)=>({name:p.displayName,progress:p.progress/100,colorIdx:idx,isPlayer:p.id===this.myId()})));
      if(isChaosMode(this.activeRoom.playMode)&&a.team&&['WORLD_RAID','COOP_DUNGEON','TYPING_DEFENSE'].includes(this.activeRoom.playMode))this.canvas.setBattleState({monsterId:'dragon',monsterHpPct:1-a.team.progress/a.team.target,heroHpPct:a.team.hp/a.team.maxHp,phase:'normal',guarding:false,monsterWindupPct:0});
      this.updateLiveMatchDom();return;
    }
    this.timeLeftSec = Math.max(0,45-(Date.now()-this.startMs)/1000);

    const mins = Math.max(1 / 60, (Date.now() - this.startMs) / 60_000);
    const liveCpm = Math.round(this.correctKeys / mins);

    for (const p of this.activeRoom.participants) {
      if (p.id===this.myId()) {
        p.cpm = liveCpm;
      } else if (p.isBot) {
        const step = (p.cpm / 240) * (1.2 + Math.random() * 1.4);
        p.progress = Math.min(100, p.progress + step);
        p.score += Math.round(step * 14);
        if (this.activeRoom.playMode === 'COOP_BOSS') {
          this.bossHp = Math.max(0, this.bossHp - Math.round(step * 2.2));
        }
      }
    }

    if (this.activeRoom.playMode === 'COOP_BOSS') {
      this.canvas.setBattleState({
        monsterId: 'dragon',
        monsterHpPct: this.bossHp / Math.max(1, this.bossMaxHp),
        heroHpPct: 1,
        phase: 'normal',
        guarding: false,
        monsterWindupPct: 0,
      });
      if (this.bossHp <= 0) {
        void this.finishOnlineMatch(true);
        return;
      }
    } else {
      this.canvas.setRaceState(
        this.activeRoom.participants.slice(0, 4).map((p, idx) => ({
          name: p.displayName,
          progress: p.progress / 100,
          colorIdx: idx,
          isPlayer: p.id===this.myId(),
        })),
      );
    }

    if (this.timeLeftSec <= 0) {
      void this.finishOnlineMatch(false);
      return;
    }
    this.updateLiveMatchDom();
  }

  private async finishOnlineMatch(cleared: boolean): Promise<void> {
    this.stopTick();
    this.matchRunning = false;
    this.matchFinished = true;
    if (!this.activeRoom) return;
    const endMs=Date.now();
    if(this.multiplayer()){
      const me=this.activeRoom.participants.find(p=>p.id===this.myId());
      if(me)try{this.activeRoom=await apiClient.updateRoomProgress(this.activeRoom.id,me.progress,me.score,Math.min(1200,me.cpm));}catch(err){this.errorMsg=err instanceof Error?err.message:'通信エラー';this.render();return;}
    }else{this.activeRoom.status='FINISHED';await apiClient.finishRoom(this.activeRoom.id);}

    const mins = Math.max(1 / 60, (endMs - this.startMs) / 60_000);
    const cpm = Math.round(this.correctKeys / mins);
    const total = Math.max(1, this.correctKeys + this.missKeys);
    const accuracy = Number(((this.correctKeys / total) * 100).toFixed(1));

    const sorted = [...this.activeRoom.participants].sort(
      (a, b) => b.progress - a.progress || b.score - a.score,
    );
    const myIdx = sorted.findIndex((p) => p.id===this.myId());
    const myRank = myIdx >= 0 ? myIdx + 1 : 1;
    const me = sorted[myIdx >= 0 ? myIdx : 0];
    const won =
      this.multiplayer()?this.activeRoom.winnerId===this.myId():this.activeRoom.playMode === 'COOP_BOSS' ? this.bossHp <= 0 : cleared && myRank <= 2;

    const cinematic=won?this.canvas.playClearCinematic('VICTORY!'):Promise.resolve();
    const reward = await apiClient.submitPartyOrEventSession({
      label: ROOM_MODE_LABEL[this.activeRoom.playMode],
      score: Math.max(200, me?.score ?? this.correctKeys * 15),
      cpm,
      accuracy,
      won,
      isOnlineRoom: true,
    });

    this.matchResultSummary = {
      won,
      rank: myRank,
      score: me?.score ?? 0,
      cpm,
      accuracy,
      coins: reward.coins,
      exp: reward.exp,
    };

    if (reward.leveledUp) soundManager.playSfx('level_up');
    await cinematic;
    await this.cb.onProfileUpdated();
    this.render();
  }

  private updateLiveMatchDom(): void {
    if (!this.fsm || !this.activeRoom) return;
    const d = this.fsm.getDisplayState();
    const q = this.matchQuestions[this.matchQIdx % this.matchQuestions.length];
    const elP = this.overlay.querySelector('#onl-prompt');
    const elK = this.overlay.querySelector('#onl-kana');
    const elR = this.overlay.querySelector('#onl-romaji');
    const elT = this.overlay.querySelector('#onl-time');
    const elB = this.overlay.querySelector('#onl-board');

    if (elP && q) elP.textContent = q.display;
    if (elK) {
      setTypingSpans(elK, [['kana-done',d.typedKana],['kana-todo',d.remainingKana]]);
    }
    if (elR) {
      const next = d.remainingRomaji.slice(0, 1);
      const rest = d.remainingRomaji.slice(1);
      setTypingSpans(elR, [['romaji-done',d.typedRomaji],['romaji-next',next],['romaji-todo',rest]]);
    }
    if(this.isArcade()&&this.activeRoom.arcade){
      const a=this.activeRoom.arcade,me=this.arcadePlayer(),mode=this.activeRoom.playMode,bomb=mode==='PARTY_BOMB',duel=['SPELL_DUEL','WORD_CARD','TYPING_DISASTER','TYPING_ALCHEMY','MONSTER_ARENA','TYPING_WAR'].includes(mode),treasure=mode==='TREASURE_RACE',t=a.team;
      const fuse=Math.max(0,Math.ceil(((a.fuseEndsAt??0)-a.serverNow-(Date.now()-this.arcadeReceivedAt))/1000));
      const holder=this.activeRoom.participants.find(p=>p.id===a.holderId);
      if(elT)elT.textContent=bomb?`爆発まで ${fuse}秒 • ${holder?.displayName??''} • 残り ${Math.ceil(this.timeLeftSec)}秒`:`残り ${Math.ceil(this.timeLeftSec)}秒 • スキル ${me?.charge??0}/2`;
      const extra=this.overlay.querySelector<HTMLElement>('#party-live-details');if(extra&&a.party){const x=a.party;extra.textContent=[x.variant,x.rule?'ルール '+x.rule:'',this.activeRoom.cup?'カップ '+this.activeRoom.cup.round+'/'+this.activeRoom.cup.total:'',me?.bag?'未確保 '+me.bag:'',me?.materials?'素材 '+me.materials:'',me?.armor?'防御 '+me.armor:'',mode==='TYPING_SHOOTER'?'弾薬 '+(me?.energy??0)+'/6':'',mode==='CHAOS_RACE'&&x.variant==='分岐コース'?'速攻ルート：加速 / 安全ルート：防御':'',x.enemyHp&&['TYPING_SHOOTER','TYPING_DEFENSE'].includes(mode)?'敵HP '+x.enemyHp.join(' / '):'',x.bossParts&&mode==='WORLD_RAID'?'部位HP '+x.bossParts.join(' / '):'',x.fort&&mode==='WORD_CONQUEST'?'防壁 '+x.fort.join(' / '):'',x.resource&&['TYPING_TOWER','TYPING_FACTORY'].includes(mode)?'資材 '+x.resource:'',x.orders&&mode==='CHAOS_COOKING'?'注文 '+x.orders:'',me?.combo?'連続 '+me.combo:''].filter(Boolean).join(' ｜ ');}
      const msg=this.overlay.querySelector('#arcade-event');if(msg)msg.textContent=me?.eliminated?'脱落！ 試合を観戦中':this.errorMsg||(this.arcadePending?'送信中…':a.event);
      const team=this.overlay.querySelector<HTMLElement>('#arcade-team');
      if(team&&mode==='WORD_CONQUEST'){team.hidden=false;team.textContent='🔴 赤 '+(a.teamScores?.[0]??0)+' vs 🔵 青 '+(a.teamScores?.[1]??0)+' ｜ '+a.territories?.map(x=>x===0?'🔴':x===1?'🔵':'⚪').join(' ');}
      if(team&&t){
        const goal=mode==='CHAOS_COOKING'?'料理':mode==='TYPING_ESCAPE'?'解錠':mode==='WORLD_RAID'?'ボス討伐':mode==='TYPING_TOWER'?'建築':mode==='TYPING_FACTORY'?'出荷':'討伐';
        const hpLabel=mode==='TYPING_ESCAPE'?'安全度':mode==='CHAOS_COOKING'?'厨房状態':'チームHP';
        const hazard=Math.max(0,Math.ceil((t.nextHazardAt-a.serverNow-(Date.now()-this.arcadeReceivedAt))/1000));
        team.innerHTML=`<div class="chaos-team-line"><strong>${goal} ${t.progress}/${t.target}${t.stages>1?'　ステージ '+t.stage+'/'+t.stages:''}</strong><span>${(mode==='TYPING_DEFENSE'||mode==='TYPING_FACTORY')?'設備 Lv.'+(t.upgrades+1):''}</span></div><div class="arcade-progress"><i style="width:${Math.round(t.progress/t.target*100)}%"></i></div><div class="chaos-team-line"><span>${hpLabel} ${t.hp}/${t.maxHp}</span><span>次の危険まで ${hazard}秒</span></div><div class="arcade-progress chaos-danger"><i style="width:${Math.round(t.hp/t.maxHp*100)}%"></i></div>`;
      }
      this.overlay.querySelectorAll<HTMLButtonElement>('[data-arcade-action]').forEach(b=>b.disabled=!me?.charge||!!this.arcadePending||!!me?.eliminated||(b.dataset.arcadeAction==='shield'&&me.shield&&mode!=='WORD_CARD')||mode==='WORD_CARD'&&!this.activeRoom?.enhanced&&!me?.cards?.includes(b.dataset.arcadeAction as ArcadeAction)||mode==='PARTY_BOMB'&&!a.party?.bombIds?.includes(this.myId()??'')||b.dataset.arcadeAction==='boost'&&(mode==='TYPING_DEFENSE'||mode==='TYPING_FACTORY')&&(t?.upgrades??0)>=3);
      const sig=this.activeRoom.participants.map(p=>p.id+':'+p.progress+':'+p.score+':'+a.players[p.id]?.eliminated+':'+a.players[p.id]?.shield+':'+a.players[p.id]?.hp).join('|')+a.holderId+JSON.stringify(a.party?.bombIds??[]);
      if(elB&&(elB!==this.boardElement||sig!==this.boardSignature)){this.boardElement=elB;this.boardSignature=sig;
        elB.innerHTML=this.activeRoom.participants.map(p=>`<div class="arcade-player ${(p.id===a.holderId||a.party?.bombIds?.includes(p.id))?'has-bomb':''} ${a.players[p.id]?.eliminated?'eliminated':''}"><strong>${(p.id===a.holderId||a.party?.bombIds?.includes(p.id))?'💣 ':''}${a.players[p.id]?.shield?'🛡 ':''}${escapeHtml(p.displayName)}${p.id===this.myId()?' (自分)':''}</strong><span>${bomb?(a.players[p.id]?.eliminated?'脱落':'生存'):duel?'HP '+(a.players[p.id]?.hp??0):treasure||mode==='TYPING_HEIST'?'💎 '+p.score:mode==='TYPING_ERROR'?p.score+'点':mode==='WORD_CONQUEST'?((a.players[p.id]?.teamId===0?'🔴 赤':'🔵 青')+' 貢献 '+p.score):mode==='TYPING_GHOST'?p.score+'文字':t?'入力 '+(a.players[p.id]?.wordIndex??0):Math.round(p.progress)+'%'}</span>${bomb||treasure||t?'':`<div class="arcade-progress"><i style="width:${Math.round(p.progress)}%"></i></div>`}</div>`).join('');
      }
      return;
    }
    if (elT) {
      elT.textContent =
        this.activeRoom.playMode === 'COOP_BOSS'
          ? `ボスHP ${this.bossHp}/${this.bossMaxHp} ／ 残り ${Math.ceil(this.timeLeftSec)}秒`
          : `残り ${Math.ceil(this.timeLeftSec)}秒 ／ 進捗 ${this.matchQIdx}/${this.matchTargetWords}`;
    }
    const signature=this.activeRoom.participants.map(p=>p.id+':'+Math.round(p.progress)).join('|');
    if (elB && (elB!==this.boardElement||signature!==this.boardSignature)) {
      this.boardElement=elB;this.boardSignature=signature;
      elB.innerHTML = this.activeRoom.participants
        .map(
          (p) => `
          <div style="display:flex; align-items:center; gap:8px; font-size:12px;">
            <span style="min-width:96px; color:${p.isBot ? '#cbd5e1' : '#fde047'}; font-weight:700;">${escapeHtml(p.displayName)}</span>
            <div style="flex:1; height:10px; background:#0f172a; border:1px solid #475569; border-radius:4px; overflow:hidden;">
              <div style="height:100%; width:${Math.round(p.progress)}%; background:${p.isBot ? '#38bdf8' : '#34d399'};"></div>
            </div>
            <span style="min-width:44px; text-align:right;">${Math.round(p.progress)}%</span>
          </div>
        `,
        )
        .join('');
    }
  }

  public render(): void {
    if (this.matchRunning && this.activeRoom && this.fsm) {
      this.renderLiveMatch();
      return;
    }

    this.overlay.innerHTML = `
      <div class="lobby-shell" style="max-width:1040px;">
        <header class="rpg-panel top-hud interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-secondary" id="btn-onl-back" style="min-height:34px; padding:5px 12px; font-size:12px;">◀ 街へ戻る</button>
            <span class="pixel-title" style="font-size:17px; color:#fde047;">🌐 ONLINE & FRIENDS</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="rpg-btn ${this.activeTab === 'rooms' ? '' : 'rpg-btn-secondary'}" data-onl-tab="rooms" style="min-height:34px; font-size:12px;">🏠 ルーム対戦・協力</button>
            <button class="rpg-btn ${this.activeTab === 'friends' ? '' : 'rpg-btn-secondary'}" data-onl-tab="friends" style="min-height:34px; font-size:12px;">🤝 フレンド</button>
            <button class="rpg-btn ${this.activeTab === 'ranking' ? '' : 'rpg-btn-secondary'}" data-onl-tab="ranking" style="min-height:34px; font-size:12px;">🏆 ランキング</button>
          </div>
        </header>

        ${this.statusMsg ? `<div class="rpg-panel interactive" style="padding:9px 14px; border-color:#34d399; color:#a7f3d0; font-size:13px;">${escapeHtml(this.statusMsg)}</div>` : ''}
        ${this.errorMsg ? `<div class="error-banner interactive">${escapeHtml(this.errorMsg)}</div>` : ''}

        ${
          this.activeTab === 'rooms'
            ? this.renderRoomsTab()
            : this.activeTab === 'friends'
              ? this.renderFriendsTab()
              : this.renderRankingTab()
        }
      </div>
    `;

    this.bindEvents();
  }

  private renderLiveMatch(): void {
    const room = this.activeRoom!;
    const d = this.fsm!.getDisplayState();
    const q = this.matchQuestions[this.matchQIdx % this.matchQuestions.length];
    const next = d.remainingRomaji.slice(0, 1);
    const rest = d.remainingRomaji.slice(1);

    this.overlay.innerHTML = `
      <div class="dojo-shell">
        <header class="rpg-panel dojo-topbar interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-danger" id="btn-abort-onl" style="min-height:34px; font-size:12px;">中断</button>
            <span style="font-weight:700; color:#fde047;">${escapeHtml(room.name)} (${room.roomCode})</span>
          </div>
          <div id="onl-time" style="font-weight:700; color:#7dd3fc; font-size:13px;">
            ${room.playMode === 'COOP_BOSS' ? `ボスHP ${this.bossHp}/${this.bossMaxHp}` : `残り ${Math.ceil(this.timeLeftSec)}秒`}
          </div>
        </header>

        <div class="rpg-panel typing-stage-card interactive" style="margin-top:8px;">
          <div class="prompt-display-jp" id="onl-prompt">${escapeHtml(q.display)}</div>
          <div class="prompt-kana" id="onl-kana">
            <span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(d.remainingKana)}</span>
          </div>
          <div class="romaji-box" id="onl-romaji">
            <span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${next ? `<span class="romaji-next">${escapeHtml(next)}</span>` : ''}<span class="romaji-todo">${escapeHtml(rest)}</span>
          </div>
          <div class="romaji-hint">英数モード（半角英字・-）のみ</div><input id="online-mobile-input" class="sr-only-input" type="text" autocomplete="off" />
          ${this.isArcade()?`<div id="arcade-team" class="chaos-team" ${room.arcade?.team?'':'hidden'}></div><div id="party-live-details" class="chaos-team" aria-live="off"></div><div id="arcade-event" class="arcade-event" aria-live="polite"></div><div class="arcade-skills">${Object.entries(room.playMode==='WORD_CARD'&&room.enhanced?Object.fromEntries(CARD_ACTIONS.map(action=>[action,actionCard(room.participants.find(p=>p.id===this.myId())?.advancedDeck,action)?.name??action])):room.playMode==='PARTY_BOMB'&&room.enhanced?{boost:'💣 緊急パス'}:isChaosMode(room.playMode)?CHAOS_CONFIG[room.playMode].actions:room.playMode==='CHAOS_RACE'?{boost:'⚡ 加速 +12%',jam:'💥 首位妨害 -10%',shield:'🛡 防御'}:{}).map(([action,label])=>`<button class="rpg-btn" data-arcade-action="${action}">${label}</button>`).join('')}</div>`:''}
          <div id="onl-board" style="margin-top:12px; display:flex; flex-direction:column; gap:6px; text-align:left;">
            ${room.participants
              .map(
                (p) => `
              <div style="display:flex; align-items:center; gap:8px; font-size:12px;">
                <span style="min-width:96px; color:${p.isBot ? '#cbd5e1' : '#fde047'}; font-weight:700;">${escapeHtml(p.displayName)}</span>
                <div style="flex:1; height:10px; background:#0f172a; border:1px solid #475569; border-radius:4px; overflow:hidden;">
                  <div style="height:100%; width:${Math.round(p.progress)}%; background:${p.isBot ? '#38bdf8' : '#34d399'};"></div>
                </div>
                <span style="min-width:44px; text-align:right;">${Math.round(p.progress)}%</span>
              </div>
            `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    this.overlay.querySelector('#btn-abort-onl')?.addEventListener('click', async () => {
      await this.abortOnline();
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-arcade-action]').forEach(b=>b.addEventListener('click',()=>{void this.syncArcade(b.dataset.arcadeAction as ArcadeAction);this.overlay.querySelector<HTMLInputElement>('#online-mobile-input')?.focus({preventScroll:true});}));
    if(this.isArcade())this.updateLiveMatchDom();
    const inp = this.overlay.querySelector<HTMLInputElement>('#online-mobile-input');
    bindTypingInput(inp,ch=>this.processChar(ch));
  }

  private renderRoomsTab(): string {
    if (this.activeRoom) {
      const r = this.activeRoom;
      return `
        <div class="rpg-panel interactive" style="padding:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <div>
              <h2 style="font-size:18px; color:#fde047;">🏠 ${escapeHtml(r.name)}</h2>
              <div style="font-size:12px; color:#7dd3fc;">
                ルームコード: <strong style="font-family:monospace; font-size:15px; color:#ffffff;">${r.roomCode}</strong> ／
                ${r.isPublic ? '公開ルーム' : 'プライベートルーム'} ／ ${ROOM_MODE_LABEL[r.playMode]}
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              ${r.hostId===this.myId()&&r.status!=='PLAYING'?`<button class="rpg-btn rpg-btn-secondary" id="btn-bot-fill">BOT自動補充 ${r.botFill===false?'OFF':'ON'}</button>`:''}
              <button class="rpg-btn rpg-btn-sky" id="btn-add-bot" style="min-height:36px; font-size:12px;">🤖 BOT追加 (${r.participants.length}/${r.maxPlayers})</button>
              <button class="rpg-btn rpg-btn-secondary" id="btn-leave-room" style="min-height:36px; font-size:12px;">退室する</button>
            </div>
          </div>

          ${r.cup?`<div class="chaos-team"><b>🏆 PARTY CUP ${r.cup.round}/${r.cup.total} ${r.cup.finished?'終了':''}</b><div>${[...r.participants].sort((a,b)=>(r.cup!.scores[b.id]??0)-(r.cup!.scores[a.id]??0)).map(p=>`<p>${escapeHtml(p.displayName)}：${r.cup!.scores[p.id]??0} pt</p>`).join('')}</div><small>${r.cup.history.map(h=>ROOM_MODE_LABEL[h.mode]).join(' → ')}</small></div>`:''}
          ${r.enhanced&&r.status!=='PLAYING'&&(r.cup||['WORD_CARD','MONSTER_ARENA','TYPING_SHOOTER'].includes(r.playMode))?`<form id="party-loadout" class="tw-settings"><strong>デッキ・装備構築</strong><label>カード3枚（54種類）</label>${(r.participants.find(p=>p.id===this.myId())?.advancedDeck??DEFAULT_CARDS).map((id,i)=>`<select class="form-input" data-party-card="${i}">${PARTY_CARDS.map(c=>`<option value="${c.id}" ${id===c.id?'selected':''}>${c.name} / 威力${c.power}</option>`).join('')}</select>`).join('')}<label>戦闘タイプ<select id="party-loadout-type" class="form-input">${[['slime','スライム／標準'],['golem','ゴーレム／防御'],['dragon','ドラゴン／火力'],['heavy','重火砲'],['rapid','速射砲']].map(([id,label])=>`<option value="${id}" ${r.participants.find(p=>p.id===this.myId())?.loadout===id?'selected':''}>${label}</option>`).join('')}</select></label><button type="submit" class="rpg-btn">構築を保存</button></form>`:''}
          ${r.playMode==='WORD_CARD'&&!r.enhanced&&r.status!=='PLAYING'?`<form id="card-deck" class="tw-settings"><strong>デッキ編集（3枚）</strong>${(r.participants.find(p=>p.id===this.myId())?.cardDeck??['boost','shield','jam']).map((card,i)=>`<select class="form-input" data-deck-slot="${i}">${[['boost','攻撃'],['shield','防御'],['jam','治療']].map(([v,label])=>`<option value="${v}" ${card===v?'selected':''}>${label}</option>`).join('')}</select>`).join('')}<button class="rpg-btn" type="submit">デッキ保存</button></form>`:''}
          ${
            this.matchFinished && this.matchResultSummary
              ? `
            <div style="background:rgba(16,185,129,0.16); border:2px solid #34d399; border-radius:8px; padding:12px; margin-bottom:12px;">
              <div style="font-size:16px; font-weight:700; color:#fde047;">
                ${this.matchResultSummary.won ? '🎉 勝利＆クリア！' : '⚔ マッチ終了！'} （順位 #${this.matchResultSummary.rank}）
              </div>
              <div style="font-size:13px; color:#e2e8f0; margin-top:4px;">
                速度 ${this.matchResultSummary.cpm}文字/分 ／ 正確率 ${this.matchResultSummary.accuracy}% ／ 報酬 +${this.matchResultSummary.exp}EXP / +${this.matchResultSummary.coins}🪙
                ${this.matchResultSummary.specialReward?`<p style="color:#fde047">${escapeHtml(this.matchResultSummary.specialReward)}</p>`:''}
              </div>
            </div>
          `
              : ''
          }

          <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); gap:8px; margin-bottom:14px;">
            ${r.participants
              .map(
                (p) => `
              <div style="background:rgba(15,23,42,0.85); border:2px solid ${p.isBot ? '#475569' : '#fde047'}; border-radius:6px; padding:9px;">
                <div style="font-weight:700; font-size:13px;">${p.isHost ? '👑 ' : ''}${escapeHtml(p.displayName)}</div>
                <div style="font-size:11px; color:#94a3b8;">Lv.${p.level} ／ ${p.isBot ? 'AIボット' : 'プレイヤー'} ／ READY</div>
                ${p.isBot&&r.hostId===this.myId()&&r.status!=='PLAYING'?`<button class="chip-btn" data-remove-bot="${p.id}">削除</button>`:''}
              </div>
            `,
              )
              .join('')}
          </div>

          <button class="rpg-btn rpg-btn-emerald" id="btn-start-room-match" ${r.hostId!==this.myId()||r.cup?.finished?'disabled':''} style="width:100%; font-size:16px;">
            ▶ ${r.cup?.finished?'カップ終了':r.cup&&r.cup.round>0?'次の試合':r.status==='FINISHED'?'もう一度遊ぶ':'マッチ開始'}
          </button>
        </div>
      `;
    }

    const publicRooms = apiClient.listPublicRooms();const raid=apiClient.getWorldRaid();
    return `
      <div style="display:grid; grid-template-columns:1fr 1.15fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">➕ ルームを作成（最大8人）</h3>
          <form id="form-create-room" style="display:flex; flex-direction:column; gap:8px;">
            <input class="form-input" id="room-name-inp" placeholder="ルーム名（例: 放課後タイピング大会）" />
            <select class="form-input" id="room-mode-sel">
              <option value="VERSUS_RACE" ${this.preferredRoomMode==='VERSUS_RACE'?'selected':''}>🏁 オンライン対戦レース</option>
              <option value="COOP_BOSS" ${this.preferredRoomMode==='COOP_BOSS'?'selected':''}>🐉 CPU協力ボス練習</option>
              <option value="PARTY_BOMB" ${this.preferredRoomMode==='PARTY_BOMB'?'selected':''}>💣 TYPING BOMB</option><option value="CHAOS_RACE" ${this.preferredRoomMode==='CHAOS_RACE'?'selected':''}>⚡ CHAOS RACE</option>
              <option value="PARTY_CUP" ${this.preferredRoomMode==='PARTY_CUP'?'selected':''}>🏆 PARTY CUP</option>
              ${CHAOS_MODES.map(mode=>`<option value="${mode}" ${this.preferredRoomMode===mode?'selected':''}>${ROOM_MODE_LABEL[mode]}</option>`).join('')}
            </select>
            <div id="chaos-mode-description" class="mode-desc">${isChaosMode(this.preferredRoomMode)?CHAOS_CONFIG[this.preferredRoomMode].description:''}</div>
            <label>人数上限<select class="form-input" id="room-max-sel"><option value="8">8人（モード上限まで）</option><option value="4">4人</option><option value="2">2人</option></select></label>
            <label>試合時間（新・アーケードモード）<select class="form-input" id="room-duration-sel"><option value="0">標準</option>${ROOM_DURATIONS.map(x=>`<option value="${x}">${x}秒</option>`).join('')}</select></label>
            <label>特殊ルール<select id="party-rules" class="form-input"><option value="off">OFF（通常）</option><option value="on">ON（ランダム）</option></select></label>
            <label>CPU難易度<select id="party-cpu" class="form-input">${Array.from({length:10},(_,i)=>`<option value="${i+1}" ${i===3?'selected':''}>Lv.${i+1}</option>`).join('')}</select></label>
            <label>カップ試合数<select id="party-rounds" class="form-input"><option>3</option><option>5</option><option>10</option></select></label>
            <label>ゴースト相手<select id="party-ghost" class="form-input"><option value="">自己ベスト</option>${apiClient.getFriends().map(f=>`<option value="${escapeHtml(f.userId)}">${escapeHtml(f.displayName)}</option>`).join('')}</select></label>
            <label>協力モード難易度<select class="form-input" id="room-difficulty-sel"><option value="easy">やさしい</option><option value="normal" selected>ふつう</option><option value="hard">むずかしい</option></select></label>
            <select class="form-input" id="room-vis-sel">
              <option value="public">🌐 公開ルーム（ロビーに表示）</option>
              <option value="private">🔒 プライベート（コード参加のみ）</option>
            </select>
            <button type="submit" class="rpg-btn rpg-btn-emerald">ルームを作成する</button>
          </form>

          <details class="chaos-team"><summary>🏅 ミニゲーム・マスタリー</summary><p>実績：${(apiClient.getWorldProgress()?.partyAchievements??[]).map(escapeHtml).join(' ／ ')||'未解除'}</p>${PARTY_MODES.map(mode=>{const m=apiClient.getWorldProgress()?.partyMastery?.[mode],lv=partyLevel(m?.xp??0);return `<div class="tw-settings"><b>${ROOM_MODE_LABEL[mode]}</b><small>Lv.${lv} / 100 ｜ ${m?.xp??0} XP ｜ ${m?.wins??0}勝 ｜ 最高連勝 ${m?.bestStreak??0} ｜ ノーミス ${m?.perfect??0}</small><div class="arcade-progress"><i style="width:${lv}%"></i></div></div>`;}).join('')}</details>
          <details class="chaos-team"><summary>🏆 モード別ランキング</summary><form id="party-ranking-form" class="tw-settings"><select id="party-rank-mode" class="form-input">${PARTY_MODES.map(mode=>`<option value="${mode}">${ROOM_MODE_LABEL[mode]}</option>`).join('')}</select><select id="party-rank-scope" class="form-input"><option value="GLOBAL">全体</option><option value="FRIENDS">フレンド</option></select><select id="party-rank-sort" class="form-input"><option value="score">ハイスコア</option><option value="wins">勝利数</option><option value="streak">連勝記録</option><option value="season">今月勝利</option></select><button class="rpg-btn">表示</button></form><div id="party-ranking-output"></div></details>
          <h3 style="font-size:15px; color:#fde047; margin:16px 0 8px;">🔑 ルームコードで参加</h3>
          <form id="form-join-code" style="display:flex; gap:8px;">
            <input class="form-input" id="room-code-inp" placeholder="発行されたルームコード" style="flex:1;" />
            <button type="submit" class="rpg-btn rpg-btn-sky">参加</button>
          </form>
        </div>

        <div class="rpg-panel interactive" style="padding:14px;">
          ${raid?`<div class="chaos-team"><strong>🐉 WORLD RAID（日替わり・全体）</strong><p>残りHP ${raid.hp.toLocaleString()} / ${raid.maxHp.toLocaleString()}</p><div class="arcade-progress"><i style="width:${100*(1-raid.hp/raid.maxHp)}%"></i></div><small>レイド試合終了後に貢献を全体に加算</small></div>` :''}<h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🌐 公開ルーム一覧 <button class="chip-btn" id="btn-room-refresh">更新</button></h3><p style="font-size:12px;margin:8px 0">${publicRooms.length===0?'公開ルームがありません。ルームを作って友達を招待しよう！':''}</p>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${publicRooms
              .map(
                (r) => `
              <div style="background:rgba(15,23,42,0.85); border:2px solid #475569; border-radius:6px; padding:10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <div style="font-weight:700; font-size:14px;">${escapeHtml(r.name)} <span style="color:#fde047; font-family:monospace;">[${r.roomCode}]</span></div>
                  <div style="font-size:12px; color:#94a3b8;">${ROOM_MODE_LABEL[r.playMode]} ／ ${r.participants.length}/${r.maxPlayers}人</div>
                </div>
                <button class="rpg-btn rpg-btn-sky" data-join-code="${r.roomCode}" style="min-height:36px; font-size:12px;">入室 ▶</button>
              </div>
            `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  private renderFriendsTab(): string {
    const friends = apiClient.getFriends();
    return `
      <div style="display:grid; grid-template-columns:1fr 1.4fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">➕ フレンド追加</h3>
          <p style="font-size:12px; color:#94a3b8; margin-bottom:8px;">
            友達のアカウントID（例: <code>TW-200001</code> や <code>TW-200002</code>）を入力して追加しよう！
          </p>
          <form id="form-add-friend" style="display:flex; flex-direction:column; gap:8px;">
            <input class="form-input" id="friend-code-inp" placeholder="例: TW-200001" />
            <button type="submit" class="rpg-btn rpg-btn-emerald">フレンドに追加</button>
          </form>
        </div>

        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🤝 フレンド一覧（${friends.length}人）</h3>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${friends
              .map(
                (f) => `
              <div style="background:rgba(15,23,42,0.85); border:2px solid #475569; border-radius:6px; padding:10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <div style="font-weight:700; font-size:14px;">
                    <span style="color:${f.status === 'ONLINE' ? '#4ade80' : f.status === 'IN_GAME' ? '#fde047' : '#64748b'};">●</span>
                    ${escapeHtml(f.displayName)} <span style="font-size:11px; color:#94a3b8;">Lv.${f.level} (${escapeHtml(f.accountCode)})</span>
                  </div>
                  <div style="font-size:12px; color:#cbd5e1;">${escapeHtml(f.title)} ／ 最高 ${f.bestCpm}文字/分</div>
                </div>
                ${
                  f.roomCode
                    ? `<button class="rpg-btn rpg-btn-sky" data-join-code="${f.roomCode}" style="min-height:34px; font-size:12px;">合流 (${f.roomCode})</button>`
                    : `<span style="font-size:11px; color:#64748b;">ロビー待機中</span>`
                }
              </div>
            `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  private renderRankingTab(): string {
    const rows = apiClient.getRankings(this.rankingScope, this.rankingSort);
    return `
      <div class="rpg-panel interactive" style="padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <div style="display:flex; gap:6px;">
            <button class="chip-btn" data-rk-scope="GLOBAL" style="${this.rankingScope === 'GLOBAL' ? 'border-color:#fde047; color:#fde047;' : ''}">🌏 全国ランキング</button>
            <button class="chip-btn" data-rk-scope="CLASS" style="${this.rankingScope === 'CLASS' ? 'border-color:#fde047; color:#fde047;' : ''}">🏫 クラス内ランキング</button>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="chip-btn" data-rk-sort="CPM" style="${this.rankingSort === 'CPM' ? 'border-color:#38bdf8; color:#fff;' : ''}">⚡ 速度(CPM)</button>
            <button class="chip-btn" data-rk-sort="ACCURACY" style="${this.rankingSort === 'ACCURACY' ? 'border-color:#38bdf8; color:#fff;' : ''}">🎯 正確率</button>
            <button class="chip-btn" data-rk-sort="LEVEL" style="${this.rankingSort === 'LEVEL' ? 'border-color:#38bdf8; color:#fff;' : ''}">⭐ レベル</button>
            <button class="chip-btn" data-rk-sort="SCORE" style="${this.rankingSort === 'SCORE' ? 'border-color:#38bdf8; color:#fff;' : ''}">🎮 モードスコア</button>
          </div>
        </div>

        <table class="rpg-table">
          <thead>
            <tr>
              <th>順位</th>
              <th>プレイヤー</th>
              <th>クラス</th>
              <th>Lv</th>
              <th>最高速度</th>
              <th>正確率</th>
              <th>最高スコア</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td style="font-weight:700; color:${r.rank <= 3 ? '#fde047' : '#e2e8f0'};">#${r.rank}</td>
                <td><strong>${escapeHtml(r.displayName)}</strong> <span style="font-size:11px; color:#94a3b8;">${escapeHtml(r.title)}</span></td>
                <td>${escapeHtml(r.className)}</td>
                <td>Lv.${r.level}</td>
                <td style="color:#38bdf8; font-weight:700;">${r.bestCpm} 文字/分</td>
                <td style="color:#4ade80;">${r.avgAccuracy}%</td>
                <td style="color:#fde047;">${r.bestModeScore ?? 0} pt</td>
              </tr>
            `,
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private bindEvents(): void {
    this.overlay.querySelector('#btn-onl-back')?.addEventListener('click', async () => {
      soundManager.playSfx('btn_click');
      this.dispose();
      this.cb.onExitToLobby();
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-onl-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        this.activeTab = btn.dataset.onlTab as OnlineTab;
        try{await apiClient.refresh();}catch{}
        this.errorMsg = '';
        this.statusMsg = '';
        this.render();
      });
    });

    this.overlay.querySelector('#btn-room-refresh')?.addEventListener('click',async()=>{try{await apiClient.refresh();if(this.active)this.render();}catch(err){this.errorMsg=String(err);this.render();}});
    this.overlay.querySelector('#room-mode-sel')?.addEventListener('change',e=>{const mode=(e.target as HTMLSelectElement).value as RoomPlayMode;this.preferredRoomMode=mode;const el=this.overlay.querySelector('#chaos-mode-description');if(el)el.textContent=isChaosMode(mode)?CHAOS_CONFIG[mode].description:'';});
    this.overlay.querySelector('#form-create-room')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const name = this.overlay.querySelector<HTMLInputElement>('#room-name-inp')?.value || '';
      const mode = (this.overlay.querySelector<HTMLSelectElement>('#room-mode-sel')?.value || 'VERSUS_RACE') as RoomPlayMode;
      const isPublic = (this.overlay.querySelector<HTMLSelectElement>('#room-vis-sel')?.value || 'public') === 'public';
      try {
        this.activeRoom = await apiClient.createOnlineRoom(name,mode,isPublic,Number(this.overlay.querySelector<HTMLSelectElement>('#room-max-sel')?.value??8),Number(this.overlay.querySelector<HTMLSelectElement>('#room-duration-sel')?.value??0),(this.overlay.querySelector<HTMLSelectElement>('#room-difficulty-sel')?.value??'normal') as ChaosDifficulty,true,this.overlay.querySelector<HTMLSelectElement>('#party-rules')?.value==='on',Number(this.overlay.querySelector<HTMLSelectElement>('#party-cpu')?.value??4),Number(this.overlay.querySelector<HTMLSelectElement>('#party-rounds')?.value??3),mode==='TYPING_GHOST'?this.overlay.querySelector<HTMLSelectElement>('#party-ghost')?.value??'':'');
        this.statusMsg = `ルームを作成しました！コード: ${this.activeRoom.roomCode}`;
        this.errorMsg = '';
        this.render();
      } catch (err) {
        this.errorMsg = err instanceof Error ? err.message : '作成に失敗しました。';
        this.render();
      }
    });

    this.overlay.querySelector('#form-join-code')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const code = this.overlay.querySelector<HTMLInputElement>('#room-code-inp')?.value || '';
      try {
        this.activeRoom = await apiClient.joinOnlineRoomByCode(code);
        this.activeTab = 'rooms';
        this.statusMsg = `ルーム「${this.activeRoom.name}」に参加しました！`;
        this.errorMsg = '';
        this.render();
      } catch (err) {
        this.errorMsg = err instanceof Error ? err.message : '参加に失敗しました。';
        this.render();
      }
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-join-code]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        const code = btn.dataset.joinCode || '';
        try {
          this.activeRoom = await apiClient.joinOnlineRoomByCode(code);
          this.activeTab = 'rooms';
          this.statusMsg = `ルーム「${this.activeRoom.name}」に合流しました！`;
          this.errorMsg = '';
          this.render();
        } catch (err) {
          this.errorMsg = err instanceof Error ? err.message : '合流に失敗しました。';
          this.render();
        }
      });
    });

    this.overlay.querySelector('#party-loadout')?.addEventListener('submit',async e=>{e.preventDefault();if(!this.activeRoom)return;try{const deck=Array.from(this.overlay.querySelectorAll<HTMLSelectElement>('[data-party-card]')).map(x=>x.value);this.activeRoom=await apiClient.setPartyLoadout(this.activeRoom.id,deck,this.overlay.querySelector<HTMLSelectElement>('#party-loadout-type')!.value);this.errorMsg='';}catch(err){this.errorMsg=String(err);}this.render();});
    this.overlay.querySelector('#party-ranking-form')?.addEventListener('submit',async e=>{e.preventDefault();const out=this.overlay.querySelector<HTMLElement>('#party-ranking-output')!;try{const rows=await apiClient.getPartyRanking(this.overlay.querySelector<HTMLSelectElement>('#party-rank-mode')!.value as RoomPlayMode,this.overlay.querySelector<HTMLSelectElement>('#party-rank-scope')!.value,this.overlay.querySelector<HTMLSelectElement>('#party-rank-sort')!.value);out.innerHTML=rows.map((x,i)=>`<p>#${i+1} ${escapeHtml(x.name)} Lv.${x.level} ｜ ${x.score}点 ｜ ${x.wins}勝 ｜ 今月${x.season}勝</p>`).join('')||'記録なし';}catch(err){out.textContent=String(err);}});
    this.overlay.querySelector('#card-deck')?.addEventListener('submit',async e=>{e.preventDefault();if(!this.activeRoom)return;const deck=Array.from(this.overlay.querySelectorAll<HTMLSelectElement>('[data-deck-slot]')).map(x=>x.value as ArcadeAction);try{this.activeRoom=await apiClient.setCardDeck(this.activeRoom.id,deck);this.errorMsg='';}catch(err){this.errorMsg=String(err);}this.render();});
    this.overlay.querySelector('#btn-bot-fill')?.addEventListener('click',async()=>{const r=this.activeRoom;if(!r)return;try{this.activeRoom=await apiClient.setRoomBotFill(r.id,r.botFill===false);this.render();}catch(err){this.errorMsg=String(err);this.render();}});
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-remove-bot]').forEach(b=>b.addEventListener('click',async()=>{const r=this.activeRoom;if(!r)return;try{this.activeRoom=await apiClient.removeBotFromRoom(r.id,b.dataset.removeBot!);this.render();}catch(err){this.errorMsg=String(err);this.render();}}));
    this.overlay.querySelector('#btn-add-bot')?.addEventListener('click', async () => {
      if (!this.activeRoom) return;
      soundManager.playSfx('btn_click');
      try {
        this.activeRoom = await apiClient.addBotToRoom(this.activeRoom.id);
        this.errorMsg = '';
        this.render();
      } catch (err) {
        this.errorMsg = err instanceof Error ? err.message : '追加できません。';
        this.render();
      }
    });

    this.overlay.querySelector('#btn-leave-room')?.addEventListener('click', async () => {
      soundManager.playSfx('btn_click');
      if(this.activeRoom) await apiClient.leaveRoom(this.activeRoom.id);
      this.activeRoom = null;
      this.matchFinished = false;
      this.render();
    });

    this.overlay.querySelector('#btn-start-room-match')?.addEventListener('click', async () => {
      await this.startRoomMatch();
    });

    this.overlay.querySelector('#form-add-friend')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const code = this.overlay.querySelector<HTMLInputElement>('#friend-code-inp')?.value || '';
      try {
        const added = await apiClient.addFriendByCode(code);
        this.statusMsg = `${added.displayName} さんをフレンドに追加しました！`;
        this.errorMsg = '';
        this.render();
      } catch (err) {
        this.errorMsg = err instanceof Error ? err.message : '追加に失敗しました。';
        this.render();
      }
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-rk-scope]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        this.rankingScope = btn.dataset.rkScope as RankingScope;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-rk-sort]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        this.rankingSort = btn.dataset.rkSort as RankingSortBy;
        this.render();
      });
    });
  }
}
