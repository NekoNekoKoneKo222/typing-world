import { bindTypingInput, validTypingKey, validTypingChar, setTypingBlocked } from './services/typingInput.js';
import { petLevel, petAffinity } from '../../shared/constants/evolution.js';
import type { TypingSessionSubmission } from '../../shared/types/index.js';
import { CATEGORY_LABELS, EXAM_LEVELS, EXAM_SECONDS, examLabel, examRank } from '../../shared/constants/academy.js';
import type { KeyLearningStat } from '../../shared/types/index.js';
import { setTypingSpans } from './services/typingHud.js';
import {
  GAME_MODES,
} from '../../shared/constants/gameModes.js';
import { COSMETIC_CATALOG } from '../../shared/constants/worldData.js';
import { RomajiTypingFSM } from '../../shared/typing/romajiEngine.js';
import type {
  GameCenterMode,
  RoomPlayMode,
  MaintenanceState,
  RegisterWithClassResponse,
  TrainingSubMode,
  TypingQuestion,
  TypingStatsSummary,
  UserProfile,
  VerifiedTypingResult,
} from '../../shared/types/index.js';
import { escapeHtml, hasRolePermission } from '../../shared/utils/security.js';
import { soundManager } from './audio/soundManager.js';
import { WorldCanvasRenderer } from './canvas/worldCanvas.js';
import { AdminDashboardController } from './modes/adminDashboard.js';
import { GameCenterController } from './modes/gameCenter.js';
import { OnlineModeController, type OnlineTab } from './modes/onlineMode.js';
import { PartyEventsController, type PartyHubTab } from './modes/partyGames.js';
import { WorldModesController, type WorldSubView } from './modes/worldModes.js';
import { apiClient, type LobbyBootstrapData } from './services/apiClient.js';

type AppView =
  | 'auth'
  | 'lobby'
  | 'training'
  | 'gamecenter'
  | 'online'
  | 'world'
  | 'party'
  | 'admin'
  | 'settings'
  | 'maintenance';

export class TypingWorldApp {
  private overlay: HTMLElement;
  private canvasRenderer: WorldCanvasRenderer;
  private gameCenter: GameCenterController;
  private onlineMode: OnlineModeController;
  private worldModes: WorldModesController;
  private partyEvents: PartyEventsController;
  private adminDash: AdminDashboardController;

  private view: AppView = 'auth';
  private authTab: 'register' | 'login' = 'register';
  private authError = '';
  private newlyRegistered: RegisterWithClassResponse | null = null;

  private maintenance: MaintenanceState = {enabled:false,message:''};
  private reloadRevision:string|null=null;
  private maintenanceVerified=false;
  private maintenanceChecking=false;
  private maintenanceGate: HTMLDivElement|null=null;

  private maintenanceBlocked():boolean {return !this.maintenanceVerified||this.maintenance.enabled;}
  private mayManageMaintenance():boolean {
    const u=apiClient.getActiveUser();
    return !!u&&hasRolePermission(u.role,'ADMIN');
  }
  private removeMaintenanceGate():void {
    this.maintenanceGate?.remove();this.maintenanceGate=null;this.overlay.inert=false;
  }
  private showMaintenanceGate():void {
    if(this.view==='auth'||!apiClient.getActiveUser())return;
    setTypingBlocked(true);
    if(this.view==='admin'&&this.mayManageMaintenance()){this.removeMaintenanceGate();return;}
    if(this.view!=='maintenance'){
      this.disposeSubControllers();
      this.view='maintenance';
      this.syncWindowGameState();
    }
    this.overlay.inert=true;
    if(!this.maintenanceGate){
      const gate=document.createElement('div');
      gate.className='tw-maintenance-gate';gate.setAttribute('role','dialog');gate.setAttribute('aria-modal','true');
      gate.innerHTML=`<section class="rpg-panel interactive tw-maintenance-panel"><h1>メンテナンス中</h1><p id="tw-maintenance-message" aria-live="polite"></p><button class="rpg-btn" id="tw-maintenance-retry">状態を再確認</button><button class="rpg-btn rpg-btn-secondary" id="tw-maintenance-admin">管理画面</button><button class="rpg-btn rpg-btn-secondary" id="tw-maintenance-logout">ログアウト</button></section>`;
      document.body.append(gate);this.maintenanceGate=gate;
      gate.querySelector('#tw-maintenance-retry')?.addEventListener('click',()=>void this.pollMaintenance());
      gate.querySelector('#tw-maintenance-admin')?.addEventListener('click',()=>this.openAdminDashboard());
      gate.querySelector('#tw-maintenance-logout')?.addEventListener('click',async()=>{
        try{await apiClient.logout();}catch{alert('ログアウトできませんでした。通信を確認してください。');return;}
        this.removeMaintenanceGate();this.maintenanceVerified=false;this.reloadRevision=null;setTypingBlocked(false);this.lobbyData=null;this.view='auth';this.render();
      });
    }
    const gate=this.maintenanceGate;
    gate.querySelector('h1')!.textContent=this.maintenanceVerified?'メンテナンス中':'サーバー状態を確認中';
    gate.querySelector('#tw-maintenance-message')!.textContent=this.maintenanceVerified?(this.maintenance.message||'現在プレイできません。解除までお待ちください。'):'接続状態を確認できるまでプレイを停止しています。自動的に再確認します。';
    gate.querySelector<HTMLButtonElement>('#tw-maintenance-admin')!.hidden=!this.mayManageMaintenance();
  }
  private async pollMaintenance():Promise<void>{
    if(this.maintenanceChecking||!apiClient.getActiveUser()||this.view==='auth')return;
    this.maintenanceChecking=true;
    try{
      const state=await apiClient.fetchMaintenance();
      if(this.reloadRevision!==null&&state.reloadRevision!==this.reloadRevision&&apiClient.getActiveUser()&&(this.view as AppView)!=='auth'){
        this.reloadRevision=state.reloadRevision;
        this.maintenanceVerified=false;setTypingBlocked(true);this.disposeSubControllers();
        window.location.reload();return;
      }
      this.reloadRevision=state.reloadRevision;
      this.maintenance=state;this.maintenanceVerified=true;
    }
    catch{this.maintenanceVerified=false;}
    finally{this.maintenanceChecking=false;}
    if(!apiClient.getActiveUser()||(this.view as AppView)==='auth')return;
    setTypingBlocked(this.maintenanceBlocked());
    if(this.maintenanceBlocked())this.showMaintenanceGate();
    else {
      this.removeMaintenanceGate();
      if(this.view==='maintenance')void this.enterLobby().catch(()=>{this.maintenanceVerified=false;this.showMaintenanceGate();});
    }
  }

  private lobbyData: LobbyBootstrapData | null = null;

  // Training Dojo state
  private trainingSubMode: TrainingSubMode = 'WORD';
  private trainingRunning = false;
  private category: TypingQuestion['category']|undefined;
  private keyStats:Record<string,KeyLearningStat>={};
  private lastInputMs=0;
  private examTimer:number|undefined;
  private savingTraining=false;
  private trainingError='';
  private focusMode=false;
  private ghostTarget=0;
  private pairMisses:Record<string,number>={};
  private previousHit='';
  private practiceStart=Date.now();
  private nextRestReminder=20*60*1000;
  private sessionId='';
  private offlineSyncing=false;
  private offlineQueue():{userId:string;submission:TypingSessionSubmission}[]{try{return JSON.parse(localStorage.getItem('tw-pending-training')||'[]');}catch{return [];}}
  private async flushOffline():Promise<void>{const user=apiClient.getActiveUser();if(!user||!navigator.onLine||this.offlineSyncing)return;this.offlineSyncing=true;try{let queue=this.offlineQueue();for(const entry of [...queue]){if(entry.userId!==user.userId)continue;try{await apiClient.submitTrainingSession(entry.submission);}catch(e){if(!(e instanceof Error&&e.message==='SESSION_ALREADY_SAVED'))break;}queue=queue.filter(x=>x.submission.sessionId!==entry.submission.sessionId);localStorage.setItem('tw-pending-training',JSON.stringify(queue));}if(this.view==='lobby'){this.lobbyData=await apiClient.getLobbyBootstrap();this.render();}}catch{}finally{this.offlineSyncing=false;}}
  private researchHtml(stats:TypingStatsSummary|undefined):string{const hist=stats?.recentSessions??[];const chart=(days:number)=>{const since=Date.now()-days*86400000;const rows=hist.filter(r=>Date.parse(r.createdAt)>=since).reverse();const max=Math.max(100,...rows.map(r=>r.cpm));return rows.length?`<div class="evo-chart">${rows.map(r=>`<div title="${escapeHtml(new Date(r.createdAt).toLocaleString('ja-JP'))} / ${r.cpm} CPM" style="height:${Math.max(3,100*r.cpm/max)}%"></div>`).join('')}</div><p>${rows.length}回 / 平均 ${Math.round(rows.reduce((s,r)=>s+r.cpm,0)/rows.length)} CPM</p>`:'記録なし';};const avg=stats?.avgCpm??0,acc=stats?.avgAccuracy??0;const long=hist.filter(r=>r.durationMs>=60000);const consistency=hist.length>=2?Math.max(0,100-Math.round(Math.sqrt(hist.reduce((s,r)=>s+(r.cpm-avg)**2,0)/hist.length)/Math.max(1,avg)*100)):0;return `<details class="academy-details"><summary>タイピング研究所 / 成長グラフ</summary><p>速度 ${avg} CPM・正確性 ${acc}%・60秒以上の練習 ${long.length}回・速度安定度 ${hist.length>=2?consistency+'%':'未計測'}・計測キー ${Object.keys(stats?.keyStats??{}).length}種類</p><p>累計正打 ${stats?.totalCorrect??0} / 完璧な練習 ${stats?.perfectRuns??0}回</p>${[1,7,30].map(d=>`<h4>直近${d}日</h4>${chart(d)}`).join('')}<p>直近50回の記録を表示。おすすめ：${acc<95?'苦手キー克服':long.length<3?'エンドレス・長文':'ゴースト対戦'}</p></details>`;}
  private lobbyTab='play';
  private townX=2;
  private townY=2;
  private townPlaces=[{x:0,y:0,id:'ADVENTURE',label:'冒険ギルド',icon:'🏰'},{x:2,y:0,id:'FRIENDS',label:'闘技場',icon:'⚔️'},{x:4,y:0,id:'PARTY',label:'ゲームセンター',icon:'🎮'},{x:0,y:2,id:'TRAINING',label:'道場',icon:'📚'},{x:4,y:2,id:'LIFE',label:'農園',icon:'🌾'},{x:0,y:4,id:'COLLECTION',label:'商店',icon:'🛍️'},{x:2,y:4,id:'QUESTS',label:'掲示板',icon:'📜'},{x:4,y:4,id:'WORLD',label:'イベント広場',icon:'🎪'}];
  private moveTown(dx:number,dy:number){
    if(this.view!=='lobby'||this.lobbyTab!=='town')return;
    this.townX=Math.max(0,Math.min(4,this.townX+dx));this.townY=Math.max(0,Math.min(4,this.townY+dy));
    this.updateTown();
  }
  private updateTown(){
    this.overlay.querySelectorAll<HTMLElement>('[data-town-cell]').forEach(el=>{el.classList.toggle('town-current',el.dataset.townCell===this.townX+','+this.townY);const marker=el.querySelector<HTMLElement>('.town-marker');if(marker)marker.hidden=el.dataset.townCell!==this.townX+','+this.townY;});
    const place=this.townPlaces.find(p=>p.x===this.townX&&p.y===this.townY);const btn=this.overlay.querySelector<HTMLButtonElement>('#town-enter');if(btn){btn.disabled=!place;btn.textContent=place?place.label+' に入る':'施設へ移動しよう';}
  }
  private enterTownPlace(){const place=this.townPlaces.find(p=>p.x===this.townX&&p.y===this.townY);if(place)this.openLobbyMode(place.id);}
  private renderTownMap(){
    return `<div class="town-hub"><div class="town-map" style="--town-skin:${escapeHtml(apiClient.getCosmetics().find(c=>c.id===this.lobbyData?.profile.avatarSkin)?.accentColor??'#38bdf8')}">${Array.from({length:25},(_,i)=>{const x=i%5,y=Math.floor(i/5),p=this.townPlaces.find(p=>p.x===x&&p.y===y);return `<button class="town-cell ${p?'town-building':''}" data-town-cell="${x},${y}" aria-label="${p?.label??'道'}">${p?`<span>${p.icon}</span><small>${p.label}</small>`:'<span class="town-grass"></span>'}<span class="town-marker" hidden>●</span></button>`;}).join('')}</div><div class="town-controls"><button class="rpg-btn" data-town-move="0,-1">↑</button><div><button class="rpg-btn" data-town-move="-1,0">←</button><button class="rpg-btn" data-town-move="0,1">↓</button><button class="rpg-btn" data-town-move="1,0">→</button></div><button class="rpg-btn rpg-btn-emerald" id="town-enter">施設に入る</button><small>WASD・方向キーで移動、Enterで入る。タップ操作にも対応。</small></div></div>`;
  }
  private openLobbyMode(id:string|undefined){
    if(id==='QUICK_BOMB')this.openOnlineMode('rooms','PARTY_BOMB');
    else if(id==='QUICK_CHAOS')this.openOnlineMode('rooms','CHAOS_RACE');
    else if(id==='QUICK_FOCUS'||id==='QUICK_EXAM'){this.openTrainingDojo();this.startTrainingRun(id==='QUICK_FOCUS'?'FOCUS':'EXAM');}
    else if(id==='QUICK_PARTY')this.openPartyEvents('party');
    else if(id==='TRAINING')this.openTrainingDojo();
    else if(id==='PARTY')this.openGameCenter(null);
    else if(id==='BATTLE')this.openGameCenter('BATTLE');
    else if(id==='RANKING')this.openOnlineMode('ranking');
    else if(id==='FRIENDS')this.openOnlineMode('rooms');
    else if(id==='ADVENTURE')this.openWorldMode('adventure');
    else if(id==='LIFE')this.openWorldMode('life');
    else if(id==='COLLECTION')this.openWorldMode('collection');
    else if(id==='QUESTS')this.openWorldMode('quests');
    else if(id==='WORLD')this.openPartyEvents('events');
  }
  private trainingTab='basic';
  private lobbyExtrasOpen=false;
  private giftOpen=false;
  private preferences={effects:'normal',textSize:'normal',muted:true,bgm:0,sfx:0,theme:'dark',font:'mono',romaji:'flex'};
  private applyPreferences():void {document.body.classList.toggle('large-typing-text',this.preferences.textSize==='large');this.canvasRenderer.setEffects(this.preferences.effects==='normal');soundManager.setMuted(this.preferences.muted);soundManager.setVolumes(this.preferences.bgm/100,this.preferences.sfx/100);document.body.classList.toggle('tw-light',this.preferences.theme==='light');document.body.classList.toggle('tw-font-sans',this.preferences.font==='sans');}
  private loadPreferences():void {try{const raw=JSON.parse(localStorage.getItem('tw-preferences')||'{}');this.preferences={effects:raw.effects==='low'?'low':'normal',textSize:raw.textSize==='large'?'large':'normal',muted:true,bgm:0,sfx:0,theme:raw.theme==='light'?'light':'dark',font:raw.font==='sans'?'sans':'mono',romaji:raw.romaji==='canonical'?'canonical':'flex'};}catch{}this.applyPreferences();}
  private storePreferences():void {try{localStorage.setItem('tw-preferences',JSON.stringify(this.preferences));}catch{}this.applyPreferences();}
  private syncCosmetics():void {const p=this.lobbyData?.profile;const equipped=this.lobbyData?.worldProgress.equipped;if(!p||!equipped){this.canvasRenderer.setCosmetics('#38bdf8','slime_mint','');return;}const skin=apiClient.getCosmetics().find(c=>c.id===equipped.skin);this.canvasRenderer.setCosmetics(skin?.accentColor??'#38bdf8',equipped.pet,equipped.title);}
  private renderSettings():void {this.overlay.innerHTML=`<div class="lobby-shell"><section class="rpg-panel interactive" style="padding:20px;max-width:600px;width:100%;margin:auto"><h2>設定</h2><form id="pref-name-form" class="tw-settings" style="margin:12px 0"><label>表示名（2〜16文字）<input class="form-input" id="pref-name" required minlength="2" maxlength="16" value="${escapeHtml(apiClient.getActiveUser()?.profile.displayName??'')}"></label><button class="rpg-btn" type="submit">表示名を変更</button><p id="pref-name-status" role="status"></p></form><div class="tw-settings"><label>演出 <select id="pref-effects" class="form-input"><option value="normal" ${this.preferences.effects==='normal'?'selected':''}>通常（強い点滅なし）</option><option value="low" ${this.preferences.effects==='low'?'selected':''}>軽量・動き控えめ</option></select></label><label>文字サイズ <select id="pref-text" class="form-input"><option value="normal" ${this.preferences.textSize==='normal'?'selected':''}>標準</option><option value="large" ${this.preferences.textSize==='large'?'selected':''}>大きめ</option></select></label><label>配色 <select id="pref-theme" class="form-input"><option value="dark" ${this.preferences.theme==='dark'?'selected':''}>ダーク</option><option value="light" ${this.preferences.theme==='light'?'selected':''}>ライト</option></select></label><label>文字フォント <select id="pref-font" class="form-input"><option value="mono" ${this.preferences.font==='mono'?'selected':''}>等幅</option><option value="sans" ${this.preferences.font==='sans'?'selected':''}>ゴシック</option></select></label><label>ローマ字 <select id="pref-romaji" class="form-input"><option value="flex" ${this.preferences.romaji==='flex'?'selected':''}>柔軟入力</option><option value="canonical" ${this.preferences.romaji==='canonical'?'selected':''}>表示どおり（道場のみ）</option></select></label></div><p style="font-size:12px;color:#aebed0;margin:12px 0">設定はこの端末に保存します。長時間の練習では適度に休憩しましょう。</p><button class="rpg-btn" id="pref-back">ロビーに戻る</button></section></div>`;const update=()=>{this.preferences.effects=this.overlay.querySelector<HTMLSelectElement>('#pref-effects')!.value;this.preferences.textSize=this.overlay.querySelector<HTMLSelectElement>('#pref-text')!.value;this.preferences.theme=this.overlay.querySelector<HTMLSelectElement>('#pref-theme')!.value;this.preferences.font=this.overlay.querySelector<HTMLSelectElement>('#pref-font')!.value;this.preferences.romaji=this.overlay.querySelector<HTMLSelectElement>('#pref-romaji')!.value;this.storePreferences();};this.overlay.querySelectorAll('#pref-effects,#pref-text,#pref-theme,#pref-font,#pref-romaji').forEach(el=>el.addEventListener('change',update));this.overlay.querySelector('#pref-back')?.addEventListener('click',()=>void this.enterLobby());
    const form=this.overlay.querySelector<HTMLFormElement>('#pref-name-form');
    form?.addEventListener('submit',async e=>{
      e.preventDefault();if(this.maintenanceBlocked())return;
      const field=form.querySelector<HTMLInputElement>('#pref-name')!;
      const status=form.querySelector<HTMLElement>('#pref-name-status')!;
      const button=form.querySelector<HTMLButtonElement>('button')!;
      button.disabled=true;
      try{
        const profile=await apiClient.changeDisplayName(field.value);
        if(this.lobbyData)this.lobbyData.profile=profile;
        field.value=profile.displayName;status.textContent='表示名を変更しました。';this.syncWindowGameState();
      }catch(err){status.textContent=err instanceof Error?err.message:'変更できませんでした。';}
      finally{button.disabled=false;}
    });
  }
  private trainingResult: VerifiedTypingResult | null = null;
  private questions: TypingQuestion[] = [];
  private qIndex = 0;
  private fsm: RomajiTypingFSM | null = null;
  private sessionStartMs = 0;
  private correctKeys = 0;
  private missKeys = 0;
  private combo = 0;
  private maxCombo = 0;
  private weakKeys: Record<string, number> = {};
  private weakWords: Record<string, number> = {};
  private targetWordCount = 6;
  private keyListener: (e: KeyboardEvent) => void;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement) {
    this.overlay = overlay;
    this.canvasRenderer = new WorldCanvasRenderer(canvas);
    this.canvasRenderer.start();
    this.loadPreferences();

    const refreshProfile = async () => {
      this.lobbyData = await apiClient.getLobbyBootstrap();
      this.syncCosmetics();this.syncWindowGameState();
    };

    this.gameCenter = new GameCenterController(overlay, this.canvasRenderer, {
      onExitToLobby: () => {
        void this.enterLobby();
      },
      onProfileUpdated: refreshProfile,
      onStateSync: ({ score, combo, cpm }) => {
        if (!window.game) return;
        window.game.state.score = score;
        const p = window.game.state.player as Record<string, unknown> | undefined;
        if (p) {
          p.combo = combo;
          p.cpm = cpm;
        }
      },
    });

    this.onlineMode = new OnlineModeController(overlay, this.canvasRenderer, {
      onExitToLobby: () => {
        void this.enterLobby();
      },
      onProfileUpdated: refreshProfile,
    });

    this.worldModes = new WorldModesController(overlay, this.canvasRenderer, {
      onExitToLobby: () => {
        void this.enterLobby();
      },
      onProfileUpdated: refreshProfile,
    });

    this.partyEvents = new PartyEventsController(overlay, this.canvasRenderer, {
      onExitToLobby: () => {
        void this.enterLobby();
      },
      onProfileUpdated: refreshProfile,
    });

    this.adminDash = new AdminDashboardController(overlay, {
      onExitToLobby: () => {
        void this.enterLobby();
      },
    });

    this.keyListener = (e: KeyboardEvent) => this.handleGlobalKeyDown(e);
    window.addEventListener('keydown', this.keyListener);

    const unlockOnce = () => {
      soundManager.unlock();
      if (this.view === 'training' || this.view === 'gamecenter') {
        soundManager.playBgm('training');
      } else {
        soundManager.playBgm('town');
      }
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce);
    window.addEventListener('keydown', unlockOnce);

    this.registerWindowGameHandle();
  }

  public async mount(): Promise<void> {
    this.render();
    await apiClient.init();
    window.addEventListener('online',()=>void this.flushOffline());void this.flushOffline();
    if (apiClient.getActiveUser()) {
      try { await this.enterLobby(); } catch { this.view='auth'; }
    }
    this.render();
    window.setInterval(()=>void this.pollMaintenance(),2000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void this.pollMaintenance();});
    window.addEventListener('focus',()=>void this.pollMaintenance());
    window.addEventListener('tw-maintenance',()=>{this.maintenanceVerified=false;this.showMaintenanceGate();void this.pollMaintenance();});
    window.setInterval(()=>{if(this.view==='lobby' && !document.hidden)void apiClient.getLobbyBootstrap().then(data=>{if(this.view==='lobby'){this.lobbyData=data;this.render();}}).catch(()=>{});},20000);
  }

  private stopExamTimer():void {if(this.examTimer!==undefined){window.clearInterval(this.examTimer);this.examTimer=undefined;}}
  private setFocusMode(value:boolean):void {this.focusMode=value;document.body.classList.toggle('focus-typing',value);if(value){this.canvasRenderer.pause();soundManager.playBgm('none');}else this.canvasRenderer.resume();}
  private disposeSubControllers(): void {
    this.canvasRenderer.cancelClearCinematic();    this.trainingRunning = false;this.stopExamTimer();this.setFocusMode(false);
    this.gameCenter.dispose();
    this.onlineMode.dispose();
    this.worldModes.dispose();
    this.partyEvents.dispose();
  }

  private registerWindowGameHandle(): void {
    window.game = {
      state: {
        screen: 'title',
        view: 'auth',
        score: 0,
        lives: 3,
        player: {
          displayName: '',
          level: 1,
          coins: 0,
          cpm: 0,
          combo: 0,
        },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.canvasRenderer.step(dt);
        }
        this.canvasRenderer.render();
      },
      pause: () => this.canvasRenderer.pause(),
      resume: () => this.canvasRenderer.resume(),
    };
  }

  private syncWindowGameState(): void {
    if (!window.game) return;
    const prof = this.lobbyData?.profile;
    window.game.state.screen = this.view === 'auth' || this.view === 'maintenance' ? 'title' : 'playing';
    window.game.state.view = this.view;
    window.game.state.score = this.trainingResult?.cpm ?? this.correctKeys * 10;
    window.game.state.player = {
      displayName: prof?.displayName ?? '',
      level: prof?.level ?? 1,
      coins: prof?.coins ?? 0,
      cpm: this.computeLiveCpm(),
      combo: this.combo,
    };
  }

  private computeLiveCpm(): number {
    if (!this.trainingRunning || !this.sessionStartMs) return 0;
    const elapsedMin = Math.max(1 / 60, (Date.now() - this.sessionStartMs) / 60_000);
    return Math.round(this.correctKeys / elapsedMin);
  }

  private async enterLobby(): Promise<void> {
    this.disposeSubControllers();
    this.lobbyData = await apiClient.getLobbyBootstrap();
    this.reloadRevision??=apiClient.getReloadRevision();
    this.view = 'lobby';
    if(!this.maintenanceVerified&&this.lobbyData.maintenance.enabled){this.maintenance=this.lobbyData.maintenance;this.maintenanceVerified=true;}
    if(this.maintenanceBlocked())this.showMaintenanceGate();
    void this.pollMaintenance();
    this.canvasRenderer.setMode('town');
    this.canvasRenderer.setTownHeroY(0.65);
    soundManager.playBgm('town');
    this.syncWindowGameState();
    this.render();
  }

  private openTrainingDojo(): void {
    if(this.maintenanceBlocked()){this.showMaintenanceGate();return;}
    this.disposeSubControllers();
    this.view = 'training';
    this.trainingResult = null;
    this.canvasRenderer.setMode('dojo');
    soundManager.playBgm('training');
    this.syncWindowGameState();
    this.render();
  }

  private openGameCenter(initialMode: GameCenterMode | null = null): void {
    if(this.maintenanceBlocked()){this.showMaintenanceGate();return;}
    if(apiClient.isSchoolMode()){this.openTrainingDojo();return;}
    this.disposeSubControllers();
    this.view = 'gamecenter';
    this.syncWindowGameState();
    this.gameCenter.open(initialMode);
  }

  private openOnlineMode(tab: OnlineTab,mode:RoomPlayMode='VERSUS_RACE'): void {
    if(this.maintenanceBlocked()){this.showMaintenanceGate();return;}
    this.disposeSubControllers();
    this.view = 'online';
    this.syncWindowGameState();
    this.onlineMode.open(tab,mode);
  }

  private openWorldMode(subView: WorldSubView): void {
    if(this.maintenanceBlocked()){this.showMaintenanceGate();return;}
    if(apiClient.isSchoolMode()&&subView!=='collection'){this.openTrainingDojo();return;}
    this.disposeSubControllers();
    this.view = 'world';
    this.syncWindowGameState();
    this.worldModes.open(subView);
  }

  private openPartyEvents(tab: PartyHubTab): void {
    if(this.maintenanceBlocked()){this.showMaintenanceGate();return;}
    if(apiClient.isSchoolMode()){this.openTrainingDojo();return;}
    this.disposeSubControllers();
    this.view = 'party';
    this.syncWindowGameState();
    this.partyEvents.open(tab);
  }

  private openAdminDashboard(): void {
    if(this.maintenanceBlocked()&&!this.mayManageMaintenance()){this.showMaintenanceGate();return;}
    this.removeMaintenanceGate();
    this.disposeSubControllers();
    this.view = 'admin';
    this.syncWindowGameState();
    this.adminDash.open();
  }

  private startTrainingRun(subMode: TrainingSubMode): void {
    if(this.maintenanceBlocked()){this.showMaintenanceGate();return;}
    if(this.savingTraining)return;
    this.stopExamTimer();this.trainingError='';
    this.setFocusMode(['FOCUS','EXAM','HOME','PRACTICAL','GHOST','ENDLESS'].includes(subMode));
    if(!this.focusMode)soundManager.playBgm('training');
    this.trainingSubMode = subMode;
    this.trainingResult = null;
    this.trainingRunning = true;
    const weak={...(this.lobbyData?.stats.weakKeys??{})};
    for(const [k,v] of Object.entries(this.lobbyData?.stats.keyStats??{})){if(v.hits+v.misses>=3)weak[k]=Math.round(100*v.misses/(v.hits+v.misses));}
    this.questions = apiClient.getQuestions(subMode, weak,['EXAM','GHOST','HOME','PAIR','PRACTICAL'].includes(subMode)?undefined:this.category);
    if(subMode==='PAIR'){const pairs=Object.entries(this.lobbyData?.stats.pairMisses??{}).sort((a,b)=>b[1]-a[1]).slice(0,6);if(pairs.length){this.questions=[...this.questions].sort((a,b)=>pairs.reduce((s,[k,n])=>s+Math.min(100,n)*(b.reading.includes(k)?1:0),0)-pairs.reduce((s,[k,n])=>s+Math.min(100,n)*(a.reading.includes(k)?1:0),0));const practice=pairs.map(([pair],i)=>({id:'pair-'+i,display:pair+' '+pair+' '+pair,reading:pair+' '+pair+' '+pair,category:'KEYS' as const,difficulty:1 as const}));this.questions=[...practice,...this.questions];}}
    this.ghostTarget=this.lobbyData?.stats.ghostBest??0;this.sessionId=crypto.randomUUID();this.pairMisses={};this.previousHit='';
    if(!this.questions.length){this.trainingRunning=false;this.trainingError='このジャンルに問題がありません。';this.render();return;}
    this.targetWordCount = ['EXAM','GHOST','ENDLESS','PERFECT'].includes(subMode)?Number.MAX_SAFE_INTEGER:subMode==='HOME'||subMode==='PRACTICAL'?this.questions.length:subMode==='FOCUS'?20:subMode === 'DAILY_TEST' ? 8 : subMode === 'SENTENCE' ? 5 : 6;
    this.qIndex = 0;
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.weakKeys = {};
    this.weakWords = {};this.keyStats={};this.lastInputMs=0;
    this.sessionStartMs = Date.now();
    this.fsm = new RomajiTypingFSM(this.questions[0].reading,this.preferences.romaji==='canonical'&&subMode!=='EXAM');
    if(['EXAM','GHOST'].includes(subMode))this.examTimer=window.setInterval(()=>{if(!this.trainingRunning)return;const elapsed=Date.now()-this.sessionStartMs;if(elapsed>=EXAM_SECONDS*1000){void this.finishTrainingRun();return;}this.scheduleTypingHud();},100);
    soundManager.playSfx('btn_click');
    this.syncWindowGameState();
    this.render();

    const hidden = this.overlay.querySelector<HTMLInputElement>('#mobile-typing-input');
    hidden?.focus();
  }

  private handleGlobalKeyDown(e: KeyboardEvent): void {
    if(!validTypingKey(e))return;
    if(this.view==='lobby'&&this.lobbyTab==='town'){
      if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
      const dirs:Record<string,[number,number]>={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
      const d=dirs[e.key]??dirs[e.key.toLowerCase()];if(d){e.preventDefault();this.moveTown(...d);}else if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();this.enterTownPlace();}return;
    }
    if (this.view === 'gamecenter') {
      this.gameCenter.handleKeyDown(e);
      return;
    }
    if (this.view === 'online') {
      this.onlineMode.handleKeyDown(e);
      return;
    }
    if (this.view === 'world') {
      this.worldModes.handleKeyDown(e);
      return;
    }
    if (this.view === 'party') {
      this.partyEvents.handleKeyDown(e);
      return;
    }
    if (this.view !== 'training' || !this.trainingRunning || !this.fsm) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      this.trainingRunning = false;this.stopExamTimer();this.setFocusMode(false);
      this.render();
      return;
    }
    if (e.key.length !== 1) return;
    if (!/^[a-zA-Z-]$/.test(e.key)) return;

    e.preventDefault();
    this.processTypingChar(e.key.toLowerCase());
  }

  private processTypingChar(char: string): void {
    if(!validTypingChar(char))return;
    if (!this.fsm || !this.trainingRunning) return;
    if(['EXAM','GHOST'].includes(this.trainingSubMode)&&Date.now()-this.sessionStartMs>=EXAM_SECONDS*1000){void this.finishTrainingRun();return;}
    const outcome = this.fsm.handleKey(char);
    const now=performance.now(),key=outcome.hit?char:(outcome.expectedKey||char);
    const stat=this.keyStats[key]??={hits:0,misses:0,intervalSumMs:0,intervalSamples:0};
    if(outcome.hit){stat.hits++;const delta=Math.round(now-this.lastInputMs);if(this.lastInputMs&&delta>=0&&delta<=2000){stat.intervalSumMs+=delta;stat.intervalSamples++;}}else stat.misses++;
    this.lastInputMs=now;
    if(outcome.hit)this.previousHit=char;else if(/^[a-z]{2}$/.test(this.previousHit+key))this.pairMisses[this.previousHit+key]=(this.pairMisses[this.previousHit+key]??0)+1;

    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if(!this.focusMode)this.canvasRenderer.triggerTypingHit(this.combo);

      if (this.combo > 0 && this.combo % 10 === 0) {
        soundManager.playSfx('combo_up');
      } else {
        soundManager.playSfx('key_ok');
      }

      if (outcome.wordCompleted) {
        if(!this.focusMode)this.canvasRenderer.triggerWordClear();
        soundManager.playSfx('word_clear');
        this.qIndex += 1;
        if (!['EXAM','GHOST','ENDLESS','PERFECT'].includes(this.trainingSubMode) && (this.qIndex >= this.targetWordCount || this.qIndex >= this.questions.length)) {
          void this.finishTrainingRun();
          return;
        }
        this.fsm = new RomajiTypingFSM(this.questions[this.qIndex%this.questions.length].reading,this.preferences.romaji==='canonical'&&this.trainingSubMode!=='EXAM');
      }
    } else {
      this.missKeys += 1;
      this.combo = 0;
      const expected = outcome.expectedKey || char;
      if (expected) {
        this.weakKeys[expected] = (this.weakKeys[expected] ?? 0) + 1;
      }
      const curQ = this.questions[this.qIndex];
      if (curQ) {
        this.weakWords[curQ.display] = (this.weakWords[curQ.display] ?? 0) + 1;
      }
      if(!this.focusMode)this.canvasRenderer.triggerTypingMiss();
      soundManager.playSfx('key_miss');
      if(this.trainingSubMode==='PERFECT'){void this.finishTrainingRun();return;}
    }

    this.syncWindowGameState();
    this.scheduleTypingHud();
  }

  private async finishTrainingRun(): Promise<void> {
    if(!this.trainingRunning||this.savingTraining)return;
    this.trainingRunning = false;this.stopExamTimer();this.savingTraining=true;
    const durationMs = ['EXAM','GHOST'].includes(this.trainingSubMode)?EXAM_SECONDS*1000:Math.max(1000, Date.now() - this.sessionStartMs);
    const cinematic=(!this.focusMode&&this.trainingSubMode!=='PERFECT'&&this.qIndex>=Math.min(this.targetWordCount,this.questions.length))?this.canvasRenderer.playClearCinematic():Promise.resolve();
    this.render();

    const submission:TypingSessionSubmission={
        sessionId:this.sessionId,pairMisses:this.pairMisses,
        mode: this.trainingSubMode,
        durationMs,
        totalKeystrokes: this.correctKeys + this.missKeys,
        correctKeystrokes: this.correctKeys,
        missKeystrokes: this.missKeys,
        completedWords: this.qIndex,
        maxCombo: this.maxCombo,
        weakKeys: this.weakKeys,
        keyStats: this.keyStats,
        weakWords: this.weakWords,
        questionIds: this.questions.slice(0, this.qIndex).map((q) => q.id),
      };
    try {
      const result = await apiClient.submitTrainingSession(submission);
      this.trainingResult = result;
      this.lobbyData = await apiClient.getLobbyBootstrap();
      if (result.leveledUp) {
        soundManager.playSfx('level_up');
      }
    } catch (err) {
      const u=apiClient.getActiveUser();if(u&&(!navigator.onLine||err instanceof TypeError||(err instanceof Error&&err.message.includes('通信エラー')))){try{const q=this.offlineQueue();if(q.length>=100)throw Error('保存上限');q.push({userId:u.userId,submission});localStorage.setItem('tw-pending-training',JSON.stringify(q));this.trainingError='端末に成績を保存しました。再接続時に同期します。';}catch{this.trainingError='端末に保存できませんでした。';}}else this.trainingError=err instanceof Error ? err.message : 'スコア送信に失敗しました。';
    }

    await cinematic;
    this.savingTraining=false;
    if(this.view==='training'){this.syncWindowGameState();this.render();}
  }

  private hudFrame=0;
  private scheduleTypingHud():void { if(this.hudFrame)return;this.hudFrame=requestAnimationFrame(()=>{this.hudFrame=0;if(this.trainingRunning&&this.view==='training')this.updateLiveTypingDom();}); }
  private updateLiveTypingDom(): void {
    if (!this.fsm) return;
    const state = this.fsm.getDisplayState();
    const q = this.questions[this.qIndex%this.questions.length];
    const total = this.correctKeys + this.missKeys;
    const acc = total > 0 ? ((this.correctKeys / total) * 100).toFixed(1) : '100.0';

    const elPrompt = this.overlay.querySelector('#live-prompt-jp');
    const elKana = this.overlay.querySelector('#live-kana');
    const elRomaji = this.overlay.querySelector('#live-romaji');
    const elCpm = this.overlay.querySelector('#live-cpm');
    const elAcc = this.overlay.querySelector('#live-acc');
    const elCombo = this.overlay.querySelector('#live-combo');
    const elProg = this.overlay.querySelector('#live-prog');

    if (elPrompt && q) elPrompt.textContent = q.display;
    if (elKana) {
      setTypingSpans(elKana, [['kana-done',state.typedKana],['kana-todo',state.remainingKana]]);
    }
    if (elRomaji) {
      const nextChar = state.remainingRomaji.slice(0, 1);
      const rest = state.remainingRomaji.slice(1);
      setTypingSpans(elRomaji, [['romaji-done',state.typedRomaji],['romaji-next',nextChar],['romaji-todo',rest]]);
    }
    if (elCpm) elCpm.textContent = String(this.computeLiveCpm());
    if (elAcc) elAcc.textContent = `${acc}%`;
    if (elCombo) elCombo.textContent = String(this.combo);
    const ghost=this.overlay.querySelector('#ghost-progress');if(ghost)ghost.textContent=`自分 ${this.correctKeys} / ゴースト ${Math.min(this.ghostTarget,Math.floor(this.ghostTarget*(Date.now()-this.sessionStartMs)/60000))} 正打`;
    if (elProg) elProg.textContent = ['ENDLESS','PERFECT'].includes(this.trainingSubMode)?`${this.qIndex}問クリア`:['EXAM','GHOST'].includes(this.trainingSubMode)?`${Math.max(0,Math.ceil((EXAM_SECONDS*1000-(Date.now()-this.sessionStartMs))/1000))}秒 / ${this.qIndex}問`:`${this.qIndex + 1} / ${Math.min(this.targetWordCount,this.questions.length)}`;
  }

  // ==================== RENDERING ====================
  private render(): void {
    if(this.view!=='auth'&&this.maintenanceBlocked()&&!(this.view==='admin'&&this.mayManageMaintenance())){this.showMaintenanceGate();return;}
    if(this.view==='maintenance')return;
    if (this.view === 'settings') {this.renderSettings();}
    else if (this.view === 'auth') {
      this.renderAuthScreen();
    } else if (this.view === 'lobby') {
      this.renderLobbyScreen();
    } else if (this.view === 'training') {
      this.renderTrainingScreen();
    } else if (this.view === 'gamecenter') {
      this.gameCenter.render();
    } else if (this.view === 'online') {
      this.onlineMode.render();
    } else if (this.view === 'world') {
      this.worldModes.render();
    } else if (this.view === 'party') {
      this.partyEvents.render();
    } else if (this.view === 'admin') {
      this.adminDash.render();
    }
  }

  private renderAuthScreen(): void {
    const reg = this.newlyRegistered;

    if (reg) {
      this.overlay.innerHTML = `
        <div class="auth-shell">
          <div class="rpg-panel title-banner interactive">
            <h1 class="pixel-title">TYPING WORLD</h1>
            <div class="subtitle-jp">アカウント作成が完了しました！</div>
          </div>
          <div class="rpg-panel auth-card interactive">
            <p style="font-size:14px; line-height:1.5; color:#fde047; font-weight:700; margin-bottom:8px;">
              ⚠ パスワードはこの画面で一度だけ表示されます！必ずメモまたはコピーしてください。
            </p>
            <div class="password-reveal-box">
              <div style="font-size:12px; color:#94a3b8;">アカウントID</div>
              <div class="password-mono" style="color:#7dd3fc;">${escapeHtml(reg.accountCode)}</div>
              <div style="font-size:12px; color:#94a3b8; margin-top:8px;">自動生成パスワード（18文字）</div>
              <div class="password-mono" id="gen-pass-text">${escapeHtml(reg.generatedPassword)}</div>
              <button class="rpg-btn rpg-btn-sky" id="btn-copy-pass" style="margin-top:8px;">📋 パスワードをコピー</button>
              <div id="copy-feedback" style="font-size:12px; color:#4ade80; margin-top:6px; min-height:16px;"></div>
            </div>
            <div style="font-size:13px; color:#cbd5e1; margin-bottom:12px;">
              表示名：<strong>${escapeHtml(reg.profile.displayName)}</strong> ／ クラス：<strong>${escapeHtml(reg.profile.className || '')}</strong>
            </div>
            <button class="rpg-btn rpg-btn-emerald" id="btn-enter-town" style="width:100%; font-size:16px;">
              ⚔ はじまりの街へ出発する！
            </button>
          </div>
        </div>
      `;

      this.overlay.querySelector('#btn-copy-pass')?.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        const text = `ID: ${reg.accountCode} / PASS: ${reg.generatedPassword}`;
        navigator.clipboard?.writeText(text).catch(() => {});
        const fb = this.overlay.querySelector('#copy-feedback');
        if (fb) fb.textContent = 'コピーしました！忘れない場所に保存してね。';
      });

      this.overlay.querySelector('#btn-enter-town')?.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.newlyRegistered = null;
        void this.enterLobby();
      });
      return;
    }

    this.overlay.innerHTML = `
      <div class="auth-shell">
        <div class="rpg-panel title-banner interactive">
          <h1 class="pixel-title">TYPING WORLD</h1>
          <div class="subtitle-jp">タイピングで世界を遊び、遊びながらタイピングが上達する</div>
        </div>

        <div class="rpg-panel auth-card interactive">
          <div class="auth-tabs">
            <button class="auth-tab ${this.authTab === 'register' ? 'active' : ''}" id="tab-register">
              新規登録
            </button>
            <button class="auth-tab ${this.authTab === 'login' ? 'active' : ''}" id="tab-login">
              アカウントでログイン
            </button>
          </div>

          ${this.authError ? `<div class="error-banner">${escapeHtml(this.authError)}</div>` : ''}

          ${
            this.authTab === 'register'
              ? `
            <form id="form-register">
              <div class="form-group">
                <label>
                  <span>ゲーム内表示名（2〜16文字・HTMLタグ不可）</span>
                </label>
                <input class="form-input" id="input-display-name" type="text" maxlength="20" placeholder="例: ゆうしゃタロウ" autocomplete="off" />
              </div>
              <button type="submit" class="rpg-btn" style="width:100%; font-size:15px;">
                ✨ 18文字パスワードを発行して登録
              </button>
            </form>
          `
              : `
            <form id="form-login">
              <div class="form-group">
                <label><span>アカウントID</span></label>
                <input class="form-input" id="input-account-id" type="text" placeholder="例: TW-123456" autocomplete="off" />
              </div>
              <div class="form-group">
                <label><span>18文字パスワード</span></label>
                <input class="form-input" id="input-account-pass" type="password" placeholder="登録時に発行されたパスワード" autocomplete="off" />
              </div>
              <button type="submit" class="rpg-btn rpg-btn-sky" style="width:100%; font-size:15px;">
                🔑 はじまりの街へログイン
              </button>
            </form>
          `
          }
        </div>
      </div>
    `;

    this.overlay.querySelector('#tab-register')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.authTab = 'register';
      this.authError = '';
      this.render();
    });
    this.overlay.querySelector('#tab-login')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.authTab = 'login';
      this.authError = '';
      this.render();
    });

    this.overlay.querySelector('#form-register')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const code = ''; // クラスIDなしで登録
      const name = this.overlay.querySelector<HTMLInputElement>('#input-display-name')?.value || '';
      try {
        this.authError = '';
        this.newlyRegistered = await apiClient.registerWithClass(code, name);
        this.render();
      } catch (err) {
        this.authError = err instanceof Error ? err.message : '登録に失敗しました。';
        this.render();
      }
    });

    this.overlay.querySelector('#form-login')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const id = this.overlay.querySelector<HTMLInputElement>('#input-account-id')?.value || '';
      const pass = this.overlay.querySelector<HTMLInputElement>('#input-account-pass')?.value || '';
      try {
        this.authError = '';
        await apiClient.login(id, pass);
        await this.enterLobby();
      } catch (err) {
        this.authError = err instanceof Error ? err.message : 'ログインに失敗しました。';
        this.render();
      }
    });


  }

  private renderLobbyScreen(): void {
    const data = this.lobbyData;
    if (!data) return;
    const p: UserProfile = data.profile;
    const petExp=data.worldProgress.petExp?.[p.petId]??0;
    const expPct = Math.min(100, Math.round((p.exp / Math.max(1, p.nextLevelExp)) * 100));
    const groups=[{id:'town',name:'街を探索',modes:[]},{id:'learn',name:'学習',modes:['TRAINING','RANKING']},{id:'play',name:'対戦・ゲーム',modes:['PARTY','BATTLE','FRIENDS']},{id:'world',name:'冒険・生活',modes:['ADVENTURE','LIFE','QUESTS']},{id:'items',name:'コレクション',modes:['COLLECTION']},{id:'events',name:'イベント',modes:['WORLD']},{id:'news',name:'お知らせ',modes:[]},{id:'gifts',name:'プレゼント',modes:[]}].filter(g=>!apiClient.isSchoolMode()||['learn','items','news','gifts'].includes(g.id));if(!groups.some(g=>g.id===this.lobbyTab))this.lobbyTab='learn';const group=groups.find(g=>g.id===this.lobbyTab)!;
    const canAdmin = hasRolePermission(p.role, 'TEACHER');
    const iconItem = apiClient.getCosmetics().find((c) => c.id === p.iconId);
    const petItem = apiClient.getCosmetics().find((c) => c.id === p.petId);
    const skinItem=apiClient.getCosmetics().find(c=>c.id===p.avatarSkin);this.syncCosmetics();

    this.overlay.innerHTML = `
      <div class="lobby-shell clean-lobby">
        <header class="rpg-panel top-hud interactive">
          <div class="hud-brand">
            <span class="hud-logo">TYPING WORLD</span>
            <span style="font-size:11px; color:#7dd3fc; background:rgba(14,165,233,0.2); border:1px solid #38bdf8; padding:2px 6px; border-radius:4px;">
              ● オンライン ${data.onlineCount}人
            </span>
          </div>

          <div class="hud-player-strip">
            <div class="hud-stat-pill clean-player-name">
              <span>${iconItem?.glyph ?? '🧙'} ${escapeHtml(p.displayName)}</span>
              <span style="font-size:11px; color:#fde047;">[${escapeHtml(p.title)}]</span>
              <span class="clean-pet" style="font-size:11px; color:#94a3b8;">${p.petId==='pet_nuko'?'<img src="/assets/pets/nuko.png" alt="ぬこ" width="30" height="30" style="vertical-align:middle;object-fit:contain;image-rendering:pixelated">':petItem?.glyph??'🟢'} ${escapeHtml(petItem?.nameJa??'')} Lv.${petLevel(petExp)} / 親密度 ${petAffinity(petExp)}</span><span class="clean-skin" style="font-size:11px;color:${skinItem?.accentColor??'#38bdf8'}">${escapeHtml(skinItem?.nameJa??'')}</span>
            </div>
            <div class="hud-stat-pill">
              <span style="color:#fde047;">Lv.${p.level}</span>
              <div class="exp-bar-wrap" title="EXP ${p.exp}/${p.nextLevelExp}">
                <div class="exp-bar-fill" style="width:${expPct}%"></div>
              </div>
            </div>
            <div class="hud-stat-pill" style="color:#fde047;">
              🪙 ${p.coins}
            </div>
          </div>

          <div class="hud-actions">
            ${
              canAdmin
                ? `<button class="rpg-btn rpg-btn-sky" id="btn-open-admin" style="padding:6px 10px; min-height:34px; font-size:12px;">🏫 /admin</button>`
                : ''
            }
            <button class="rpg-btn rpg-btn-secondary" id="btn-settings" style="min-height:34px;font-size:12px">設定</button>
            
            <button class="rpg-btn rpg-btn-secondary" id="btn-logout" style="padding:6px 10px; min-height:34px; font-size:12px;">
              ログアウト
            </button>
          </div>
        </header>

        ${
          data.maintenance.enabled
            ? `<div class="error-banner interactive" style="margin:0;">🛠 メンテナンス告知: ${escapeHtml(data.maintenance.message)}</div>`
            : ''
        }

        <div class="sidebar-layout"><nav class="clean-nav side-nav interactive" aria-label="メインメニュー"><span class="side-nav-heading">メニュー</span>${groups.map(g=>`<button class="clean-tab ${g.id===this.lobbyTab?'selected':''}" aria-pressed="${g.id===this.lobbyTab}" data-lobby-tab="${g.id}"><span class="side-tab-symbol" aria-hidden="true">${({town:"街",learn:"学",play:"戦",world:"旅",items:"装",events:"祭",news:"報",gifts:"贈"} as Record<string,string>)[g.id]}</span><span>${g.name}</span>${g.id==='gifts'&&(data.worldProgress.gifts??[]).some(x=>!x.read)?'<span class="side-unread" aria-label="新着あり"></span>':''}</button>`).join('')}</nav><div class="sidebar-content">
        <section class="clean-main rpg-panel interactive" ${['news','gifts'].includes(this.lobbyTab)?'hidden':''}><h2>${group.name}</h2>
        ${this.lobbyTab==='town'?this.renderTownMap():''}<div class="clean-mode-grid">${GAME_MODES.filter(m=>group.modes.includes(m.id)).map(m=>`<button class="mode-card clean-mode-card" data-mode-id="${m.id}"><span class="mode-en" style="color:${m.accentColor}">${m.iconGlyph} ${m.labelEn}</span><strong class="mode-ja">${escapeHtml(m.labelJa)}</strong><span class="mode-desc">${escapeHtml(m.shortDesc)}</span></button>`).join('')}${this.lobbyTab==='learn'?'<button class="mode-card clean-mode-card" data-mode-id="QUICK_FOCUS"><span class="mode-en">FOCUS</span><strong class="mode-ja">集中タイピング</strong><span class="mode-desc">演出なしで練習</span></button><button class="mode-card clean-mode-card" data-mode-id="QUICK_EXAM"><span class="mode-en">EXAM</span><strong class="mode-ja">タイピング検定</strong><span class="mode-desc">60秒で級・段に挑戦</span></button>':''}${this.lobbyTab==='play'?'<button class="mode-card clean-mode-card arcade-feature bomb-feature" data-mode-id="QUICK_BOMB"><span class="mode-en">💣 TYPING BOMB</span><strong class="mode-ja">爆弾パス対戦</strong><span class="mode-desc">最後まで生き残れ！ 2〜8人</span></button><button class="mode-card clean-mode-card arcade-feature chaos-feature" data-mode-id="QUICK_CHAOS"><span class="mode-en">⚡ CHAOS RACE</span><strong class="mode-ja">スキル対戦レース</strong><span class="mode-desc">加速・妨害・防御で勝利！ 2〜8人</span></button><button class="mode-card clean-mode-card" data-mode-id="QUICK_PARTY"><span class="mode-en">PARTY</span><strong class="mode-ja">パーティーゲーム</strong><span class="mode-desc">6種類のミニゲーム</span></button>':''}</div></section>
        <details id="lobby-extras" class="rpg-panel clean-extra interactive" ${this.lobbyTab==='news'||this.lobbyTab==='events'?'open':'hidden'}><summary>お知らせ・開催中のイベント</summary><section class="banner-row">
          <div class="rpg-panel event-banner interactive" style="border-color:${data.activeEvent.themeColor};">
            <div>
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:3px;">
                <span class="event-badge">${escapeHtml(data.eventBanner.badge)}</span>
                <strong style="font-size:14px; color:#fef08a;">${escapeHtml(data.eventBanner.title)}</strong>
              </div>
              <div style="font-size:12px; color:#ffedd5;">${escapeHtml(data.eventBanner.subtitle)}</div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button class="rpg-btn" id="btn-banner-events" style="font-size:12px; padding:6px 12px; min-height:34px;">
                🎪 イベント＆大会へ
              </button>
              <button class="rpg-btn rpg-btn-emerald" id="btn-banner-party" style="font-size:12px; padding:6px 12px; min-height:34px;">
                🎉 パーティ6種
              </button>
            </div>
          </div>

          <div class="rpg-panel notice-box interactive">
            <div style="font-size:11px; font-weight:700; color:#fde047;">📢 お知らせ</div>
            ${data.announcements
              .slice(0, 2)
              .map(
                (a) =>
                  `<div class="notice-item"><strong>[${escapeHtml(a.title)}]</strong> ${escapeHtml(a.body)}</div>`,
              )
              .join('')}
          </div>
        </section></details>

        ${apiClient.isSchoolMode()&&this.lobbyTab==='learn'?'<div class="rpg-panel interactive" style="padding:12px">授業モード：学習を中心に利用できます。</div>':''}
        ${(()=>{const e=apiClient.getCustomEvent();return e&&['events','news'].includes(this.lobbyTab)?`<section class="rpg-panel interactive" style="padding:12px"><h3>${escapeHtml(e.name)}</h3><p>検定60秒大会 / 目標 ${e.targetCpm} CPM / 正答率90%以上 / ${escapeHtml(new Date(e.endsAt).toLocaleString('ja-JP'))}まで</p>${e.results.slice(0,10).map((r,i)=>`<div>${i+1}. ${escapeHtml(r.name)} ${r.cpm} CPM</div>`).join('')}</section>`:'';})()}
        <details id="lobby-gifts" class="rpg-panel clean-extra interactive" ${this.lobbyTab==='gifts'?'open':'hidden'}><summary>プレゼントボックス (${(data.worldProgress.gifts??[]).filter(g=>!g.read).length}件の新着)</summary>${(data.worldProgress.gifts??[]).map(g=>`<div>${escapeHtml(apiClient.getCosmetics().find(c=>c.id===g.itemId)?.nameJa??g.itemId)} / ${escapeHtml(g.from)} / ${escapeHtml(new Date(g.at).toLocaleDateString('ja-JP'))}</div>`).join('')||'プレゼントはありません'}<button id="gift-read" class="rpg-btn">確認済みにする</button></details>
        </div></div>
      </div>
    `;

    if(Date.now()-this.practiceStart>=this.nextRestReminder){this.nextRestReminder+=20*60*1000;const el=document.createElement('p');el.className='rpg-panel interactive';el.textContent='20分ごとに目を休めましょう。遠くを見て、姿勢を整えてから続けてください。';this.overlay.prepend(el);}
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-town-cell]').forEach(b=>b.addEventListener('click',()=>{const [x,y]=b.dataset.townCell!.split(',').map(Number);this.townX=x;this.townY=y;this.updateTown();}));
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-town-move]').forEach(b=>b.addEventListener('click',()=>{const [x,y]=b.dataset.townMove!.split(',').map(Number);this.moveTown(x,y);}));
    this.overlay.querySelector('#town-enter')?.addEventListener('click',()=>this.enterTownPlace());
    if(this.lobbyTab==='town')this.updateTown();
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-lobby-tab]').forEach(b=>b.addEventListener('click',()=>{this.lobbyTab=b.dataset.lobbyTab!;this.render();}));
    this.overlay.querySelector<HTMLDetailsElement>('#lobby-extras')?.addEventListener('toggle',e=>{this.lobbyExtrasOpen=(e.currentTarget as HTMLDetailsElement).open;});
    this.overlay.querySelector<HTMLDetailsElement>('#lobby-gifts')?.addEventListener('toggle',e=>{this.giftOpen=(e.currentTarget as HTMLDetailsElement).open;});
    this.overlay.querySelector('#gift-read')?.addEventListener('click',async()=>{try{await apiClient.markGiftsRead();this.lobbyData=await apiClient.getLobbyBootstrap();this.render();}catch{}});
    this.overlay.querySelector('#btn-settings')?.addEventListener('click',()=>{this.disposeSubControllers();this.view='settings';this.render();});
    this.overlay.querySelector('#btn-logout')?.addEventListener('click', async () => {
      soundManager.playSfx('btn_click');
      try { await apiClient.logout(); } catch { window.alert('ログアウトできませんでした。通信を確認して再試行してください。'); return; }
      this.disposeSubControllers();
      this.lobbyData = null;this.syncCosmetics();
      this.view = 'auth';
      this.maintenanceVerified=false;this.reloadRevision=null;this.removeMaintenanceGate();setTypingBlocked(false);
      this.canvasRenderer.setTownHeroY(0.90);
      this.syncWindowGameState();
      this.render();
    });
    this.overlay.querySelector('#btn-open-admin')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.openAdminDashboard();
    });
    this.overlay.querySelector('#btn-banner-events')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.openPartyEvents('events');
    });
    this.overlay.querySelector('#btn-banner-party')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.openPartyEvents('party');
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('.mode-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.openLobbyMode(btn.dataset.modeId);
      });
    });
  }

  private renderTrainingScreen(): void {
    const stats: TypingStatsSummary | undefined = this.lobbyData?.stats;
    const topWeak = stats
      ? Object.entries(stats.weakKeys)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
      : [];

    let centerHtml = '';

    if(this.savingTraining){centerHtml='<div class="rpg-panel typing-stage-card interactive">成績を保存しています...</div>';}
    else if (this.trainingRunning && this.fsm) {
      const q = this.questions[this.qIndex%this.questions.length];
      const d = this.fsm.getDisplayState();
      const nextChar = d.remainingRomaji.slice(0, 1);
      const restRomaji = d.remainingRomaji.slice(1);

      centerHtml = `
        <div class="rpg-panel typing-stage-card interactive">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:12px; color:#94a3b8;">
            <span>問題 <strong id="live-prog" style="color:#fde047;">${this.trainingSubMode==='EXAM'?`${Math.max(0,Math.ceil((EXAM_SECONDS*1000-(Date.now()-this.sessionStartMs))/1000))}秒 / ${this.qIndex}問`:`${this.qIndex+1} / ${Math.min(this.targetWordCount,this.questions.length)}`}</strong></span>
            <span>柔軟ローマ字対応（し=si/shi・小文字=l/x両対応・ん=n/nn）</span>
          </div>
          <div class="prompt-display-jp" id="live-prompt-jp">${escapeHtml(q.display)}</div>
          <div class="prompt-kana" id="live-kana">
            <span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(d.remainingKana)}</span>
          </div>
          <div class="romaji-box" id="live-romaji">
            <span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${
              nextChar ? `<span class="romaji-next">${escapeHtml(nextChar)}</span>` : ''
            }<span class="romaji-todo">${escapeHtml(restRomaji)}</span>
          </div>
          <div class="romaji-hint">
            英数モード（半角英字・-）で入力してください！（ESCで中断 ／ タブレットは下をタップ）
          </div>
          <input id="mobile-typing-input" class="sr-only-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
          <div style="margin-top:10px; display:flex; justify-content:center; gap:8px;">
            <button class="rpg-btn rpg-btn-secondary" id="btn-focus-kbd" style="min-height:34px; font-size:12px;">⌨ 入力フォーカス</button>
            ${this.trainingSubMode==='ENDLESS'?'<button class="rpg-btn rpg-btn-emerald" id="btn-finish-endless">終了して成績保存</button>':''}
            ${this.trainingSubMode==='GHOST'?`<span id="ghost-progress">自己ベスト ${this.ghostTarget}正打 / 60秒</span>`:''}
            <button class="rpg-btn rpg-btn-danger" id="btn-abort-run" style="min-height:34px; font-size:12px;">中断する</button>
          </div>
        </div>
      `;
    } else if (this.trainingResult) {
      const r = this.trainingResult;
      const weakEntries = Object.entries(this.weakKeys)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);

      centerHtml = `
        <div class="rpg-panel typing-stage-card interactive">
          <div style="font-size:13px; color:#4ade80; font-weight:700; margin-bottom:4px;">✔ サーバー検証済みリザルト</div>
          <h2 class="pixel-title" style="font-size:32px; color:#fde047; margin-bottom:10px;">RANK ${r.rank}</h2>
          ${r.mode==='GHOST'?`<div class="academy-result">${r.cpm>this.ghostTarget?'自己ベスト更新':r.cpm===this.ghostTarget?'自己ベストと同点':'ゴースト勝利'} (${r.cpm} / ${this.ghostTarget}正打)</div>`:''}
          ${r.mode==='EXAM'?`<div class="academy-result">今回の検定: ${examLabel(examRank(r.cpm,r.accuracy))} ／ 最高取得: ${examLabel(r.stats.examRank)}</div>`:''}
          ${
            r.leveledUp
              ? `<div style="background:rgba(250,204,21,0.2); border:2px solid #fde047; border-radius:6px; padding:6px; margin-bottom:10px; font-weight:700; color:#fef08a;">🎉 LEVEL UP! Lv.${r.newLevel} になりました！</div>`
              : ''
          }
          <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; margin-bottom:14px;">
            <div class="metric-chip">速度<br/><strong>${r.cpm}</strong> <span style="font-size:11px;">文字/分</span></div>
            <div class="metric-chip">正確率<br/><strong style="color:#4ade80;">${r.accuracy}%</strong></div>
            <div class="metric-chip">最大コンボ<br/><strong style="color:#38bdf8;">${r.maxCombo}</strong></div>
            <div class="metric-chip">報酬<br/><strong style="color:#fde047;">+${r.expGained}EXP / +${r.coinsGained}🪙</strong></div>
          </div>
          <div style="font-size:13px; color:#cbd5e1; margin-bottom:14px;">
            今回の苦手キー：
            ${
              weakEntries.length > 0
                ? weakEntries.map(([k, n]) => `<strong style="color:#fb7185; margin:0 4px;">${escapeHtml(k.toUpperCase())}(${n}回)</strong>`).join('')
                : '<strong style="color:#4ade80;">ミスなし！パーフェクト！</strong>'
            }
          </div>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button class="rpg-btn rpg-btn-emerald" id="btn-retry-run">⚔ もう一回挑戦する</button>
            <button class="rpg-btn rpg-btn-secondary" id="btn-back-lobby-res">🏘 はじまりの街へ戻る</button>
          </div>
        </div>
      `;
    } else {
      centerHtml = `
        <div class="rpg-panel typing-stage-card interactive">
          <h2 class="pixel-title" style="font-size:22px; color:#fde047; margin-bottom:6px;">⚔ タイピング道場</h2>
          <p style="font-size:13px; color:#cbd5e1; margin-bottom:14px;">
            国名・食べ物・学校・日常会話・ことわざなど、多彩な問題でタイピングを学ぼう！
          </p>
          ${this.trainingError?`<p role="alert" style="color:#fca5a5">${escapeHtml(this.trainingError)}</p>`:''}
          <div class="sidebar-layout dojo-sidebar"><nav class="clean-nav side-nav training-nav" aria-label="練習の種類"><span class="side-nav-heading">練習メニュー</span>${[['basic','基礎練習'],['advanced','チャレンジ'],['analysis','成績・分析']].map(([id,label])=>`<button class="clean-tab ${this.trainingTab===id?'selected':''}" aria-pressed="${this.trainingTab===id}" data-training-tab="${id}"><span>${label}</span></button>`).join('')}</nav><div class="sidebar-content"><label class="academy-category" ${this.trainingTab==='analysis'?'hidden':''}>問題ジャンル <select id="academy-category" class="form-input"><option value="">すべて</option>${Object.entries(CATEGORY_LABELS).filter(([k])=>k!=='ENGLISH'&&k!=='KEYS').map(([k,v])=>`<option value="${k}" ${this.category===k?'selected':''}>${v}</option>`).join('')}</select></label>
          ${this.trainingTab==='analysis'?'':`<div class="clean-training-grid">${(this.trainingTab==='basic'?[['WORD','単語練習','6問'],['SENTENCE','長文練習','5問'],['HOME','ホームポジション','基礎キー'],['WEAK_POINT','苦手キー克服','個別練習'],['PAIR','苦手な組み合わせ','個別練習'],['FOCUS','集中タイピング','最大20問']]:[['EXAM','タイピング検定','60秒'],['GHOST','ゴースト対戦','60秒'],['DAILY_TEST','デイリーテスト','8問'],['ENDLESS','エンドレス','時間無制限'],['PERFECT','パーフェクト','ミスなし挑戦'],['PRACTICAL','実践タイピング','日常文章']]).map(([id,label,desc])=>`<button class="clean-training-card" data-start-mode="${id}"><strong>${label}</strong><small>${desc}</small></button>`).join('')}</div>`}
          
          <div style="font-size:12px; color:#94a3b8;">
            取得級・段：<strong style="color:#fde047">${examLabel(stats?.examRank)}</strong> ／ 累計最高速度：<strong style="color:#38bdf8;">${stats?.bestCpm ?? 0} 文字/分</strong> ／
            平均正確率：<strong style="color:#4ade80;">${stats?.avgAccuracy ?? 100}%</strong> ／
            苦手キー：${
              topWeak.length > 0
                ? topWeak.map(([k]) => `<strong style="color:#fb7185;">${escapeHtml(k.toUpperCase())}</strong>`).join(', ')
                : 'まだ記録がありません'
            }
          </div>
          <div ${this.trainingTab==='analysis'?'':'hidden'}>
          ${this.researchHtml(stats)}
          <details class="academy-details"><summary>検定の合格基準（日本語中心）</summary><div class="academy-ranks">${EXAM_LEVELS.map(l=>`<div>${l.label}<br>${l.cpm} CPM / ${l.accuracy}%</div>`).join('')}</div></details>
          <details class="academy-details"><summary>キーボード弱点分析</summary><p>緑:95%以上 / 黄:85%以上 / 赤:85%未満 / 灰:未計測。入力間隔は前の入力からの時間です。</p><div class="academy-keyboard">${['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].map(row=>`<div class="academy-keyrow">${[...row].map(k=>{const v=stats?.keyStats?.[k.toLowerCase()];const n=(v?.hits??0)+(v?.misses??0);const a=n?Math.round(100*v!.hits/n):null;const cls=a===null?'unknown':a>=95?'good':a>=85?'medium':'weak';return `<div class="academy-key ${cls}" title="${n}回 / 平均入力間隔 ${v?.intervalSamples?Math.round(v.intervalSumMs/v.intervalSamples)+'ms':'未計測'}"><b>${k}</b><small>${a===null?'—':a+'%'}</small></div>`;}).join('')}</div>`).join('')}</div></details></div>
          </div></div>
        </div>
      `;
    }

    const total = this.correctKeys + this.missKeys;
    const accStr = total > 0 ? `${((this.correctKeys / total) * 100).toFixed(1)}%` : '100.0%';

    this.overlay.innerHTML = `
      <div class="dojo-shell">
        <header class="rpg-panel dojo-topbar interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-secondary" id="btn-back-lobby" style="min-height:34px; padding:5px 12px; font-size:12px;">
              ◀ 街へ戻る
            </button>
            <span class="pixel-title" style="font-size:16px; color:#fde047;">${this.focusMode?'FOCUS / EXAM':'TRAINING DOJO'}</span>
          </div>
          <div class="dojo-metrics">
            <div class="metric-chip">速度 <strong id="live-cpm">${this.computeLiveCpm()}</strong></div>
            <div class="metric-chip">正確率 <strong id="live-acc" style="color:#4ade80;">${accStr}</strong></div>
            <div class="metric-chip">コンボ <strong id="live-combo" style="color:#38bdf8;">${this.combo}</strong></div>
            
          </div>
        </header>
        ${centerHtml}
      </div>
    `;

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-training-tab]').forEach(btn=>btn.addEventListener('click',()=>{this.trainingTab=btn.dataset.trainingTab!;this.render();}));
    this.overlay.querySelector('#btn-back-lobby')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.trainingRunning = false;
      void this.enterLobby();
    });
    this.overlay.querySelector('#btn-back-lobby-res')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      void this.enterLobby();
    });
    this.overlay.querySelector('#btn-retry-run')?.addEventListener('click', () => {
      this.startTrainingRun(this.trainingSubMode);
    });
    this.overlay.querySelector('#btn-finish-endless')?.addEventListener('click',()=>void this.finishTrainingRun());
    this.overlay.querySelector('#btn-abort-run')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.trainingRunning = false;this.stopExamTimer();this.setFocusMode(false);
      this.render();
    });

    this.overlay.querySelector<HTMLSelectElement>('#academy-category')?.addEventListener('change',e=>{this.category=((e.target as HTMLSelectElement).value||undefined) as TypingQuestion['category']|undefined;});
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-start-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.startMode as TrainingSubMode;
        this.startTrainingRun(m);
      });
    });

    const hiddenInput = this.overlay.querySelector<HTMLInputElement>('#mobile-typing-input');
    this.overlay.querySelector('#btn-focus-kbd')?.addEventListener('click', () => {
      hiddenInput?.focus();
    });
    bindTypingInput(hiddenInput,ch=>this.processTypingChar(ch));
  }
}
