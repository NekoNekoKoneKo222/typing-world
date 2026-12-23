import {JOBS,JOB_LABEL,JOB_DESC,ELEMENTS,ELEMENT_LABEL,TALENTS,TALENT_LABEL,RUNES,RUNE_LABEL,GEMS,GEM_LABEL,PET_MONSTERS,PET_LABEL} from '../../../shared/loot/strategy.js';
import { SLOTS,SLOT_LABEL,RARITY_COLOR,AFFIX_LABEL,SET_LABEL,SET_EFFECT,WEAPON_LABEL,emptyLoot,statsForLoot,gearRating,upgradeCost,salvageValue,rerollCost,awakenCost,ADVENTURE_SKILLS,DIFFICULTIES,DIFFICULTY_HP,DIFFICULTY_REWARD,DIFFICULTY_ATTACK,DIFFICULTY_INTERVAL,DIFFICULTY_BURST,type AdventureDifficulty,type AdventureState,type AdventureSkill,type AdventureMode,type DungeonChoice,type LootReceipt,type GearItem } from '../../../shared/loot/gear.js';
import { bindTypingInput, validTypingKey, validTypingChar } from '../services/typingInput.js';
import { petLevel, petAffinity } from '../../../shared/constants/evolution.js';
import { setTypingSpans } from '../services/typingHud.js';
import {
  COSMETIC_CATALOG,
  LIFE_TYPING_PROMPTS,
  MATERIAL_META,
  TOWN_BUILDINGS,
  WORLD_AREAS,
} from '../../../shared/constants/worldData.js';
import { RomajiTypingFSM } from '../../../shared/typing/romajiEngine.js';
import type {
  CosmeticCategory,
  LifeActivityId,
  MaterialId,
  WorldAreaConfig,
} from '../../../shared/types/index.js';
import { escapeHtml } from '../../../shared/utils/security.js';
import { soundManager } from '../audio/soundManager.js';
import type { WorldCanvasRenderer } from '../canvas/worldCanvas.js';
import { apiClient } from '../services/apiClient.js';

export type WorldSubView = 'adventure' | 'life' | 'collection' | 'quests' | 'gear';

export interface WorldModesCallbacks {
  onExitToLobby: () => void;
  onProfileUpdated: () => Promise<void>;
}

export class WorldModesController {
  private overlay: HTMLElement;
  private canvas: WorldCanvasRenderer;
  private cb: WorldModesCallbacks;

  private subView: WorldSubView = 'adventure';
  private selectedArea: WorldAreaConfig = WORLD_AREAS[0];
  private shopCategory: CosmeticCategory = 'SKIN';
  private statusMsg = '';
  private errorMsg = '';

  // Active typing encounter (used by both Adventure battle & Life activity)
  private activeTypingKind: 'adventure' | 'life' | null = null;
  private advRun:AdventureState|null=null;
  private advReceipt:LootReceipt|null=null;
  private advBusy=false;
  private advPending:{turn:number;skill:AdventureSkill;typed:string;target?:string}|null=null;
  private advRaw='';
  private advReceivedAt=0;
  private advStyle:AdventureSkill='normal';
  private advTarget='';
  private advDifficulty:AdventureDifficulty='NORMAL';
  private advTimer:number|undefined;
  private activePrompt:{display:string;reading:string}|null=null;
  private generation=0;
  private get advEnemyHp(){return this.advRun?.enemyHp??0;}
  private get advEnemyMaxHp(){return this.advRun?.enemyMaxHp??1;}
  private get advIsBoss(){return this.advRun?.isBoss??false;}
  private stopAdventureTimer(){if(this.advTimer!==undefined){window.clearInterval(this.advTimer);this.advTimer=undefined;}}
  private pickAdventurePrompt(){this.activePrompt=this.advRun!.questions[this.advStyle];this.fsm=new RomajiTypingFSM(this.activePrompt.reading);this.advRaw='';}
  private canSkill(style:AdventureSkill){const r=this.advRun;return !!r&&!(style==='heal'&&r.heals<=0||style==='ultimate'&&r.energy<4||style==='guard'&&r.guard||style==='dodge'&&(r.dodging||r.energy<1)||style==='summon'&&((r.summonTurns??0)>0||r.energy<2)||style==='charge'&&(r.chargeCount??0)>=3);}
  private chooseAdventureStyle(style:AdventureSkill){
    if(this.advRun?.phase!=='fight'||this.advPending||style===this.advStyle||!this.canSkill(style)||this.advRaw.length)return;
    this.advStyle=style;this.pickAdventurePrompt();this.updateTypingDom();this.updateAdventureHud();this.overlay.querySelector<HTMLInputElement>('#world-mobile-input')?.focus();
  }
  private updateAdventureHud(){
    const r=this.advRun;if(!r||r.phase!=='fight')return;
    const now=r.serverNow+Date.now()-this.advReceivedAt,remaining=Math.max(0,r.nextAttackAt-now),warn=remaining<5000;
    const top=this.overlay.querySelector('#w-status');if(top)top.textContent='残敵 '+(r.enemies?.filter(e=>e.hp>0).length??1)+'体・OD '+(r.overdrive??0)+'%'+((r.overdriveTurns??0)>0?' 発動中':'');
    const hp=this.overlay.querySelector('#adv-hero-hp');if(hp)hp.textContent='HP '+r.heroHp+'/'+r.maxHp;
    if(!r.enemies?.some(e=>e.id===this.advTarget&&e.hp>0))this.advTarget=r.enemies?.find(e=>e.hp>0)?.id??'';
    const list=this.overlay.querySelector('#adv-enemy-list');
    if(list){list.innerHTML=(r.enemies??[]).map((e,i)=>`<button class="enemy-target ${this.advTarget===e.id?'selected':''}" data-target="${e.id}" ${e.hp<=0||this.advPending||this.advRaw?'disabled':''}><strong>${i+1}. ${escapeHtml(e.name)}</strong><small>${e.role==='healer'?'回復役':e.role==='tank'?'重装':e.role==='striker'?'強襲':e.role==='boss'?'BOSS':'敵'} · HP ${e.hp}/${e.maxHp}</small><div class="arcade-progress"><i style="width:${100*e.hp/e.maxHp}%"></i></div><small>${e.weakness?'弱点 '+ELEMENT_LABEL[e.weakness]+'｜耐性 '+ELEMENT_LABEL[e.resistance??'none']+'｜':''}BREAK ${e.breakGauge??0}/5</small><small>${e.role==='healer'?'回復役':'攻撃力 '+e.attackPower+'・'+e.hitsPerBurst+'連撃（残り '+e.hitsRemaining+'）'}</small><small>${e.hp>0?'行動まで '+(Math.max(0,e.nextAttackAt-now)/1000).toFixed(1)+'秒':'撃破済み'}</small></button>`).join('');list.querySelectorAll<HTMLButtonElement>('[data-target]').forEach(b=>b.onclick=()=>{if(!this.advRaw&&!this.advPending){this.advTarget=b.dataset.target!;this.updateAdventureHud();this.overlay.querySelector<HTMLInputElement>('#world-mobile-input')?.focus();}});}
    const enemy=this.overlay.querySelector('#adv-enemy-hp');if(enemy)enemy.textContent='敵HP '+r.enemyHp+'/'+r.enemyMaxHp;
    const heroBar=this.overlay.querySelector<HTMLElement>('#adv-hero-bar');if(heroBar)heroBar.style.width=100*r.heroHp/r.maxHp+'%';
    const enemyBar=this.overlay.querySelector<HTMLElement>('#adv-enemy-bar');if(enemyBar)enemyBar.style.width=100*r.enemyHp/r.enemyMaxHp+'%';
    const txt=this.overlay.querySelector('#adv-warning');if(txt)txt.textContent=(warn?'⚠ ':'')+'攻撃まで '+(remaining/1000).toFixed(1)+'秒・残り '+Math.ceil(Math.max(0,r.deadline-now)/1000)+'秒・部屋 '+r.room+'/'+(r.mode==='endless'||r.mode==='abyss'?'∞':r.rooms)+(r.modifier?'・変異 '+r.modifier:'')+'｜'+(this.advPending?'入力確認中…':this.errorMsg||r.message);
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adv-style]').forEach(b=>{const style=b.dataset.advStyle as AdventureSkill;b.classList.toggle('selected',style===this.advStyle);b.disabled=!!this.advPending||!!this.advRaw||!this.canSkill(style);if(style==='heal')b.textContent='🌿 回復 ('+r.heals+')';if(style==='ultimate')b.textContent='✨ 必殺 '+r.energy+'/4';if(style==='charge')b.textContent='⚡ 充填 '+(r.chargeCount??0)+'/3';if(style==='summon')b.textContent='🐾 召喚 '+(r.summonTurns??0);const prompt=b.querySelector('small');if(prompt)prompt.remove();const hint=document.createElement('small');hint.className='word-build-hint';hint.textContent=r.questions[style].display;b.append(hint);});
    this.canvas.setBattleState({monsterId:this.selectedArea.bossSpriteId,monsterHpPct:r.enemyHp/r.enemyMaxHp,enemies:r.enemies?.map(e=>({role:e.role,hpPct:e.hp/e.maxHp,targeted:e.id===this.advTarget})),heroHpPct:r.heroHp/r.maxHp,phase:warn?'defense':'normal',guarding:r.guard,monsterWindupPct:warn?1-remaining/5000:0});
  }
  private applyAdventure(r:AdventureState){
    const old=this.advRun;this.advRun=r;this.advReceivedAt=Date.now();this.selectedArea=WORLD_AREAS.find(a=>a.id===r.areaId)??this.selectedArea;this.combo=r.combo;
    if(old&&r.heroHp<old.heroHp)this.canvas.triggerHeroHit('-'+(old.heroHp-r.heroHp));
    if(old&&r.turn!==old.turn&&r.lastHit)this.canvas.triggerBattleDamage(r.lastHit);
    if(r.phase==='fight'){
      const changed=!old||old.phase!=='fight'||old.id!==r.id;
      if(changed)this.advTarget='';
      if(changed||old.turn!==r.turn){this.advPending=null;this.advStyle='normal';this.pickAdventurePrompt();}
      this.activeTypingKind='adventure';this.canvas.setMode('battle');
      if(changed){this.render();this.overlay.querySelector<HTMLInputElement>('#world-mobile-input')?.focus();}
      else{this.updateTypingDom();this.updateAdventureHud();}
    }else if(r.phase==='choice'){
      this.activeTypingKind='adventure';this.fsm=null;this.advPending=null;
      if(!old||old.phase!==r.phase||old.room!==r.room)this.render();
    }else{
      this.stopAdventureTimer();this.activeTypingKind=null;this.fsm=null;this.advPending=null;this.canvas.setMode('town');
      if(r.phase==='lost'){this.advRun=null;this.errorMsg=r.message;this.render();}
      else{this.render();void this.claimVictory();}
    }
  }
  private async syncAdventure(){
    if(this.advBusy||!this.advRun)return;const r=this.advRun,g=this.generation,p=this.advPending;this.advBusy=true;
    try{const result=p?await apiClient.adventureAction(r.id,p.turn,p.skill,p.typed,p.target):await apiClient.adventureInfo(r.id);if(g!==this.generation)return;this.errorMsg='';this.applyAdventure(result);}
    catch(e){if(g!==this.generation)return;this.errorMsg=e instanceof Error?e.message:'通信エラー';if(p){this.advPending=null;this.pickAdventurePrompt();this.updateTypingDom();}this.updateAdventureHud();}
    finally{this.advBusy=false;}
    if(this.advRun?.phase==='won'&&!this.advReceipt)void this.claimVictory();
  }
  private async claimVictory(){
    if(this.advBusy||this.advRun?.phase!=='won'||this.advReceipt)return;const id=this.advRun.id,g=this.generation;this.advBusy=true;
    try{const receipt=await apiClient.claimAdventureLoot(id);if(g!==this.generation)return;this.advReceipt=receipt;this.statusMsg='討伐成功！ +'+receipt.exp+' EXP / +'+receipt.coins+' コイン';this.errorMsg='';this.advRun=null;await this.cb.onProfileUpdated();}
    catch(e){if(g===this.generation)this.errorMsg=e instanceof Error?e.message:'受取失敗';}
    finally{this.advBusy=false;if(g===this.generation)this.render();}
  }
  private async chooseRoom(choice:DungeonChoice){
    if(this.advBusy||this.advRun?.phase!=='choice')return;const r=this.advRun,g=this.generation;this.advBusy=true;
    try{const next=await apiClient.adventureRoom(r.id,r.room,choice);if(g===this.generation)this.applyAdventure(next);}
    catch(e){if(g===this.generation){this.errorMsg=e instanceof Error?e.message:'通信エラー';this.render();}}
    finally{this.advBusy=false;}void this.claimVictory();
  }
  private startTimer(){this.stopAdventureTimer();this.advTimer=window.setInterval(()=>{this.updateAdventureHud();void this.syncAdventure();},650);}
  private lifeActivity: Exclude<LifeActivityId, 'BUILDING'> = 'FARMING';
  private prompts: { display: string; reading: string }[] = [];
  private promptIdx = 0;
  private targetWords = 4;
  private fsm: RomajiTypingFSM | null = null;
  private correctKeys = 0;
  private missKeys = 0;
  private combo = 0;
  private startMs = 0;

  constructor(
    overlay: HTMLElement,
    canvas: WorldCanvasRenderer,
    callbacks: WorldModesCallbacks,
  ) {
    this.overlay = overlay;
    this.canvas = canvas;
    this.cb = callbacks;
  }

  public open(subView: WorldSubView): void {
    this.generation++;this.stopAdventureTimer();this.subView = subView;this.advRun=null;this.advReceipt=null;this.advPending=null;
    this.activeTypingKind = null;
    this.statusMsg = '';
    this.errorMsg = '';
    this.canvas.setMode('town');
    this.render();
    if(subView==='adventure'){const g=this.generation;void apiClient.getActiveAdventure().then(r=>{if(g!==this.generation||!r||r.phase==='lost'||apiClient.getWorldProgress().loot?.lastReceipt?.runId===r.id)return;this.applyAdventure(r);if(r.phase==='fight'||r.phase==='choice')this.startTimer();}).catch(()=>{});}
  }

  public dispose(): void {
    this.generation++;this.stopAdventureTimer();if(this.advRun&&this.advRun.phase!=='won')void apiClient.abandonAdventure(this.advRun.id).catch(()=>{});this.advRun=null;this.advPending=null;this.activeTypingKind = null;
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if(!validTypingKey(e))return;
    if (!this.activeTypingKind || !this.fsm) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      this.dispose();
      this.canvas.setMode('town');
      this.render();
      return;
    }
    if(e.key==='Tab'&&this.activeTypingKind==='adventure'){
      e.preventDefault();const styles=ADVENTURE_SKILLS;for(let i=1;i<=styles.length;i++){const candidate=styles[(styles.indexOf(this.advStyle)+i)%styles.length];if(!this.canSkill(candidate))continue;this.chooseAdventureStyle(candidate);break;}return;
    }
    if(this.activeTypingKind==='adventure'&&/^[1-4]$/.test(e.key)&&!this.advRaw&&!this.advPending){const enemy=this.advRun?.enemies?.[Number(e.key)-1];if(enemy&&enemy.hp>0){e.preventDefault();this.advTarget=enemy.id;this.updateAdventureHud();}return;}
    if (e.key.length !== 1 || !/^[a-zA-Z-]$/.test(e.key)) return;
    e.preventDefault();
    this.processChar(e.key.toLowerCase());
  }

  private processChar(ch: string): void {
    if(!validTypingChar(ch))return;
    if (!this.fsm || !this.activeTypingKind) return;
    if(this.activeTypingKind==='adventure'){if(this.advPending||this.advRun?.phase!=='fight'||this.advRaw.length>=180)return;this.advRaw+=ch;}
    const outcome = this.fsm.handleKey(ch);
    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      this.canvas.triggerTypingHit(this.combo);
      soundManager.playSfx(this.combo % 10 === 0 ? 'combo_up' : 'key_ok');

      if(outcome.wordCompleted){
        this.promptIdx++;
        if(this.activeTypingKind==='adventure'){
          this.advPending={turn:this.advRun!.turn,skill:this.advStyle,typed:this.advRaw,target:this.advTarget||undefined};this.updateTypingDom();this.updateAdventureHud();void this.syncAdventure();return;
        } else {
          this.canvas.triggerWordClear('GET!');
          if (this.promptIdx >= this.targetWords) {
            void this.finishTypingEncounter();
            return;
          }
        }
        const nextP = this.prompts[this.promptIdx % this.prompts.length];
        this.fsm = new RomajiTypingFSM(nextP.reading);
      }
    } else {
      this.missKeys += 1;
      this.combo = 0;
      this.canvas.triggerTypingMiss();
      soundManager.playSfx('key_miss');
    }

    this.updateTypingDom();
  }

  private async startAdventureBattle(area:WorldAreaConfig,mode:AdventureMode){
    if(this.advBusy)return;this.advBusy=true;const g=++this.generation;this.advReceipt=null;this.advPending=null;this.errorMsg='';this.statusMsg='';
    try{const r=await apiClient.startAdventure(area.id,mode,this.advDifficulty);if(g!==this.generation)return;this.advRun=null;this.applyAdventure(r);this.startTimer();}
    catch(e){if(g===this.generation){this.errorMsg=e instanceof Error?e.message:'開始失敗';this.render();}}
    finally{this.advBusy=false;}
  }

  private startLifeActivity(activity: Exclude<LifeActivityId, 'BUILDING'>): void {
    this.stopAdventureTimer();this.generation++;this.activePrompt=null;this.activeTypingKind = 'life';
    this.lifeActivity = activity;
    this.prompts = [...LIFE_TYPING_PROMPTS[activity]].sort(() => Math.random() - 0.5);
    this.promptIdx = 0;
    this.targetWords = 4;
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.startMs = Date.now();
    this.fsm = new RomajiTypingFSM(this.prompts[0].reading);

    this.canvas.setMode('dojo');
    soundManager.playBgm('training');
    this.render();
    this.overlay.querySelector<HTMLInputElement>('#world-mobile-input')?.focus();
  }

  private async finishTypingEncounter(): Promise<void> {
    const kind = this.activeTypingKind;const generation=this.generation;this.stopAdventureTimer();
    this.activeTypingKind = null;
    const mins = Math.max(1 / 60, (Date.now() - this.startMs) / 60_000);
    const cpm = Math.round(this.correctKeys / mins);
    const total = Math.max(1, this.correctKeys + this.missKeys);


    const cinematic=kind?this.canvas.playClearCinematic(kind==='adventure'?'VICTORY!':'CLEAR!'):Promise.resolve();
    try{if(kind==='life'){
      const res = await apiClient.completeLifeActivity(this.lifeActivity, this.promptIdx, cpm);
      if(this.generation!==generation)return;
      const mat = MATERIAL_META[res.gainedMaterial];
      this.statusMsg = `✨ 作業完了！ +${res.exp}EXP / +${res.coins}🪙 / ${mat.icon}${mat.nameJa}×${res.gainedQty} を獲得！`;
      if (res.leveledUp) soundManager.playSfx('level_up');
    }

    }catch(err){if(this.generation!==generation)return;this.errorMsg=err instanceof Error?err.message:'保存に失敗しました。';}
    await cinematic;if(this.generation!==generation)return;
    this.canvas.setMode('town');
    soundManager.playBgm('town');
    await this.cb.onProfileUpdated();
    this.render();
  }

  private updateTypingDom(): void {
    if (!this.fsm) return;
    const d = this.fsm.getDisplayState();
    const p = this.activeTypingKind==='adventure'&&this.activePrompt?this.activePrompt:this.prompts[this.promptIdx % this.prompts.length];
    const elJp = this.overlay.querySelector('#w-prompt');
    const elK = this.overlay.querySelector('#w-kana');
    const elR = this.overlay.querySelector('#w-romaji');
    const elS = this.overlay.querySelector('#w-status');

    if (elJp && p) elJp.textContent = p.display;
    if (elK) {
      setTypingSpans(elK, [['kana-done',d.typedKana],['kana-todo',d.remainingKana]]);
    }
    if (elR) {
      const next = d.remainingRomaji.slice(0, 1);
      const rest = d.remainingRomaji.slice(1);
      setTypingSpans(elR, [['romaji-done',d.typedRomaji],['romaji-next',next],['romaji-todo',rest]]);
    }
    if (elS) {
      elS.textContent =
        this.activeTypingKind === 'adventure'
          ? `敵HP: ${this.advEnemyHp}/${this.advEnemyMaxHp} ／ コンボ: ${this.combo}`
          : `進捗: ${this.promptIdx + 1}/${this.targetWords} ／ コンボ: ${this.combo}`;
    }
  }

  public render(): void {
    if(this.advRun?.phase==='choice'&&this.activeTypingKind==='adventure'){this.renderDungeonChoice();return;}
    if (this.activeTypingKind && this.fsm) {
      this.renderActiveTypingStage();
      return;
    }

    const user = apiClient.getActiveUser();
    const coins = user?.profile.coins ?? 0;

    this.overlay.innerHTML = `
      <div class="lobby-shell" style="max-width:1060px;">
        <header class="rpg-panel top-hud interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-secondary" id="btn-w-back" style="min-height:34px; padding:5px 12px; font-size:12px;">◀ ロビーへ戻る</button>
            <span class="pixel-title" style="font-size:17px; color:#fde047;">⚔ TREASURE HUNTERS</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="hud-stat-pill" style="color:#fde047;">🪙 ${coins}</span>
            <button class="rpg-btn ${this.subView === 'adventure' ? '' : 'rpg-btn-secondary'}" data-w-tab="adventure" style="min-height:34px; font-size:12px;">🗺 冒険マップ</button>
            <button class="rpg-btn ${this.subView==='gear'?'':'rpg-btn-secondary'}" data-w-tab="gear" style="min-height:34px;font-size:12px">⚒ 装備・鍛冶屋</button>
            <button class="rpg-btn ${this.subView === 'life' ? '' : 'rpg-btn-secondary'}" data-w-tab="life" style="min-height:34px; font-size:12px;">🌾 生活・農園</button>
            <button class="rpg-btn ${this.subView === 'collection' ? '' : 'rpg-btn-secondary'}" data-w-tab="collection" style="min-height:34px; font-size:12px;">✨ ショップ＆着替</button>
            <button class="rpg-btn ${this.subView === 'quests' ? '' : 'rpg-btn-secondary'}" data-w-tab="quests" style="min-height:34px; font-size:12px;">📜 クエスト</button>
          </div>
        </header>

        ${this.statusMsg ? `<div class="rpg-panel interactive" style="padding:9px 14px; border-color:#34d399; color:#a7f3d0; font-size:13px;">${escapeHtml(this.statusMsg)}</div>` : ''}
        ${this.errorMsg ? `<div class="error-banner interactive">${escapeHtml(this.errorMsg)}</div>` : ''}

        ${
          this.subView === 'adventure'
            ? this.renderAdventureView()
            : this.subView === 'life'
              ? this.renderLifeView()
              : this.subView === 'collection'
                ? this.renderCollectionView()
                : this.subView==='gear'?this.renderGearView():this.renderQuestsView()
        }
      </div>
    `;

    this.bindEvents();
  }

  private renderActiveTypingStage(): void {
    const d = this.fsm!.getDisplayState();
    const p = this.activeTypingKind==='adventure'&&this.activePrompt?this.activePrompt:this.prompts[this.promptIdx % this.prompts.length];
    const next = d.remainingRomaji.slice(0, 1);
    const rest = d.remainingRomaji.slice(1);
    const title =
      this.activeTypingKind === 'adventure'
        ? `${this.selectedArea.icon} ${this.selectedArea.nameJa}：${this.advIsBoss ? `BOSS ${this.advRun?.secretName??this.selectedArea.bossName}` : this.selectedArea.monsterName}`
        : `🌾 生活アクション：${this.lifeActivity}`;

    this.overlay.innerHTML = `
      <div class="dojo-shell">
        <header class="rpg-panel dojo-topbar interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-danger" id="btn-w-abort" style="min-height:34px; font-size:12px;">中断</button>
            <span style="font-weight:700; color:#fde047;">${escapeHtml(title)}</span>
          </div>
          <div id="w-status" style="font-size:13px; color:#7dd3fc; font-weight:700;">
            ${this.activeTypingKind === 'adventure' ? `敵HP: ${this.advEnemyHp}/${this.advEnemyMaxHp}` : `進捗: ${this.promptIdx + 1}/${this.targetWords}`}
          </div>
        </header>

        <div class="rpg-panel typing-stage-card interactive" style="margin-top:10px;">
          ${this.activeTypingKind==='adventure'?`<div class="adventure-hud"><div><strong id="adv-hero-hp">HP 100/100</strong><div class="arcade-progress"><i id="adv-hero-bar"></i></div></div><div><strong id="adv-enemy-hp"></strong><div class="arcade-progress"><i id="adv-enemy-bar"></i></div></div></div><div id="adv-enemy-list" class="enemy-list"></div><p id="adv-warning" class="arcade-event"></p><div class="word-build-title">WORD BUILD · 技の単語を選んで入力</div><div class="arcade-skills word-build"><button class="rpg-btn" data-adv-style="normal">⚔ 通常</button><button class="rpg-btn" data-adv-style="heavy">🔥 強魔法</button><button class="rpg-btn" data-adv-style="guard">🛡 防御（1撃）</button><button class="rpg-btn" data-adv-style="heal">🌿 回復</button><button class="rpg-btn" data-adv-style="ultimate">✨ 必殺</button><button class="rpg-btn" data-adv-style="dodge">💨 回避</button><button class="rpg-btn" data-adv-style="summon">🐾 召喚</button><button class="rpg-btn" data-adv-style="charge">⚡ 充填</button></div><div class="romaji-hint">Tabで技切替｜敵をクリックまたは1〜4で選択（入力前）｜強魔法・必殺は範囲攻撃</div>`:''}
          <div class="prompt-display-jp" id="w-prompt">${escapeHtml(p.display)}</div>
          <div class="prompt-kana" id="w-kana">
            <span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(d.remainingKana)}</span>
          </div>
          <div class="romaji-box" id="w-romaji">
            <span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${next ? `<span class="romaji-next">${escapeHtml(next)}</span>` : ''}<span class="romaji-todo">${escapeHtml(rest)}</span>
          </div>
          <div class="romaji-hint">英数モード（半角英字・-）で入力してクリアしよう！（ESCで中断）</div>
          <input id="world-mobile-input" class="sr-only-input" type="text" autocomplete="off" />
        </div>
      </div>
    `;

    this.overlay.querySelector('#btn-w-abort')?.addEventListener('click', () => {
      this.dispose();
      this.canvas.setMode('town');
      this.render();
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adv-style]').forEach(b=>b.addEventListener('click',()=>this.chooseAdventureStyle(b.dataset.advStyle as typeof this.advStyle)));
    this.updateAdventureHud();
    const inp = this.overlay.querySelector<HTMLInputElement>('#world-mobile-input');
    bindTypingInput(inp,ch=>this.processChar(ch));
  }

  private renderAdventureView(): string {
    const prog = apiClient.getWorldProgress();
    const sel = this.selectedArea;
    const mat = MATERIAL_META[sel.dropMaterial];

    return `
      ${this.renderReceipt()}
      <div class="hunt-layout" style="display:grid; grid-template-columns:1.35fr 1fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🗺 8つのファンタジーワールド（エリアを選択）</h3>
          <div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8px;">
            ${WORLD_AREAS.map((a) => {
              const cleared = prog.defeatedBosses.includes(a.id);
              const selected = a.id === sel.id;
              return `
                <button class="mode-card" data-select-area="${a.id}" style="border-color:${selected ? '#fde047' : a.themeColor};">
                  <div class="mode-card-head">
                    <span class="mode-en" style="color:${a.themeColor};">${a.icon} ${a.nameEn}</span>
                    ${cleared ? '<span class="mode-badge-play">CLEAR</span>' : `<span class="mode-badge-soon">Lv.${a.recommendedLevel}</span>`}
                  </div>
                  <div class="mode-ja">${escapeHtml(a.nameJa)}</div>
                  <div class="mode-desc">ボス: ${escapeHtml(a.bossName)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="rpg-panel interactive" style="padding:14px; display:flex; flex-direction:column; gap:10px;">
          <div style="font-size:20px; font-weight:700; color:${sel.themeColor};">${sel.icon} ${escapeHtml(sel.nameJa)}</div>
          <div style="font-size:13px; color:#cbd5e1; line-height:1.5;">${escapeHtml(sel.description)}</div>
          <div style="background:rgba(15,23,42,0.85); border:1px solid #475569; border-radius:6px; padding:10px; font-size:12px;">
            <div>推奨レベル: <strong>Lv.${sel.recommendedLevel}</strong></div>
            <div>獲得素材: <strong>${mat.icon} ${mat.nameJa}</strong></div>
            <div>報酬目安: <strong style="color:#fde047;">+${sel.rewardCoins}🪙 / +${sel.rewardExp}EXP</strong></div>
          </div>
          <label>難易度<select id="adv-difficulty" class="rpg-input">${DIFFICULTIES.map((d,i)=>`<option value="${d}" ${d===this.advDifficulty?'selected':''} ${i>Math.max(1,((prog.loot?.difficultyClears??{})[sel.id]??0)+1)?'disabled':''}>${d} · HP×${DIFFICULTY_HP[i]} 攻撃×${DIFFICULTY_ATTACK[i]}</option>`).join('')}</select><small id="difficulty-info"></small></label>
          <button class="rpg-btn rpg-btn-sky" id="btn-adv-mob">⚔ モンスター討伐（${escapeHtml(sel.monsterName)}）</button>
          <button class="rpg-btn rpg-btn-danger" id="btn-adv-boss">🐉 ボス討伐（${escapeHtml(sel.bossName)}）</button>
          <h3>ダンジョン攻略</h3>
          <button class="rpg-btn" data-dungeon="short">3部屋・3分</button><button class="rpg-btn" data-dungeon="standard">5部屋・5分</button><button class="rpg-btn" data-dungeon="hard">8部屋・10分（上級）</button><button class="rpg-btn rpg-btn-danger" data-dungeon="endless">∞ 無限ダンジョン（最高 ${prog.loot?.bestEndlessFloor??0}階）</button>
          <button class="rpg-btn" data-dungeon="bossrush">👑 BOSS RUSH 10連戦</button><button class="rpg-btn" data-dungeon="tamer">🐾 MONSTER TAMER 捕獲戦</button><button class="rpg-btn rpg-btn-danger" data-dungeon="abyss" ${(prog.loot?.difficultyClears?.[sel.id]??0)<9?'disabled':''}>🌑 THE ABYSS（最高 ${prog.loot?.bestAbyss??0}階）</button>
          <button class="rpg-btn" data-dungeon="roguelike">🎲 ローグライク（6階・能力選択）</button>
          <button class="rpg-btn rpg-btn-danger" data-dungeon="secret" ${(prog.loot?.secretTickets??0)<1?'disabled':''}>👑 裏ボス挑戦権 ${prog.loot?.secretTickets??0}｜アーケード連勝 ${prog.loot?.arcadeStreak??0}/3</button>
          <button class="rpg-btn rpg-btn-secondary" data-w-tab="gear">⚒ 装備確認・強化</button><small>勝利で装備を獲得。ボスは高レア＆限定装備のチャンス！</small>
        </div>
      </div>
    `;
  }

  private renderDungeonChoice(){
    const r=this.advRun!;const labels:Record<DungeonChoice,string>={fight:r.room===r.rooms||r.mode==='endless'&&r.room%5===0?'🐉 最終ボス':'⚔ 戦闘',elite:'💀 精鋭・追加報酬',rest:'🌿 休憩・体力回復',chest:'🎁 宝箱・装備追加',trap:'⚠ 罠・HP20と引き換えに宝箱2個',merchant:'🧪 商人・回復と引き換えに宝箱1個',exit:'🏆 帰還して戦利品を受け取る',power:'⚔ 攻撃 +14',vitality:'💚 最大HP +25・回復',focus:'✨ 強魔法・必殺強化'};
    this.overlay.innerHTML=`<div class="lobby-shell"><div class="rpg-panel interactive" style="padding:22px"><h2>部屋 ${r.room}/${r.mode==='endless'||r.mode==='abyss'?'∞':r.rooms}</h2><p>HP ${r.heroHp}/${r.maxHp}　宝箱 ${r.treasures}　精鋭撃破 ${r.eliteWins}</p>${r.choices.map(c=>`<button class="rpg-btn" data-room-choice="${c}">${labels[c]}</button>`).join('')}<button class="rpg-btn rpg-btn-danger" id="abort-room">中断</button>${escapeHtml(this.errorMsg)}</div></div>`;
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-room-choice]').forEach(b=>b.onclick=()=>void this.chooseRoom(b.dataset.roomChoice as DungeonChoice));
    this.overlay.querySelector<HTMLButtonElement>('#abort-room')!.onclick=()=>{this.dispose();this.canvas.setMode('town');this.render();};
  }
  private gearCard(item:GearItem,actions=false):string{
    const loot=apiClient.getWorldProgress().loot??emptyLoot(),eq=loot.equipped[item.slot]===item.id;
    return `<article class="gear-card" style="border-color:${RARITY_COLOR[item.rarity]}"><strong style="color:${RARITY_COLOR[item.rarity]}">${escapeHtml(item.name)} ${item.upgrade?'+'+item.upgrade:''} ${item.awakened?'✦覚醒':''} ${item.evolved?'進化':''} ${item.cursed?'☠呪い':''}</strong><small>${item.rarity} · ${SLOT_LABEL[item.slot]} · Lv.${item.level} · 評価 ${gearRating(item)}</small><div>攻撃 ${item.power} / HP ${item.hp} / 防御 ${item.defense}</div>${item.weapon?`<div>${WEAPON_LABEL[item.weapon]}</div>`:''}${item.set?`<small>${SET_LABEL[item.set]}セット</small>`:''}${item.affixes.map((a,i)=>`<small style="color:#a7f3d0">${AFFIX_LABEL[a.id]} +${a.value} ${actions?`<button class="chip-btn" data-gear-action="reroll" data-gear-id="${item.id}" data-affix-index="${i}" ${item.locked||loot.shards<rerollCost(item)?'disabled':''}>再抽選 (${rerollCost(item)})</button>`:''}</small>`).join('')}<small>${escapeHtml(item.source)} ${item.gem?GEM_LABEL[item.gem]:''}</small>${actions?`<div class="gear-actions">${GEMS.map(g=>`<button class="chip-btn" data-build="gem" data-val="${item.id}" data-extra="${g}" ${item.locked||loot.shards<12?'disabled':''}>${GEM_LABEL[g]} (12)</button>`).join('')}<button class="chip-btn" data-build="evolve" data-val="${item.id}" ${item.locked||!item.awakened||item.evolved||(loot.bossTokens??0)<10?'disabled':''}>進化(10)</button>${(!eq&&!item.locked&&loot.items.some(x=>x.id!==item.id&&x.slot===item.slot&&x.rarity===item.rarity&&!x.locked&&!Object.values(loot.equipped).includes(x.id)))?`<button class="chip-btn" data-build="fusion" data-val="${item.id}" data-extra="${loot.items.find(x=>x.id!==item.id&&x.slot===item.slot&&x.rarity===item.rarity&&!x.locked&&!Object.values(loot.equipped).includes(x.id))!.id}">同種装備と合成(10)</button>`:''}<button class="chip-btn" data-gear-action="${eq?'unequip':'equip'}" data-gear-id="${item.id}">${eq?'装備解除':'装備'}</button><button class="chip-btn" data-gear-action="lock" data-gear-id="${item.id}">${item.locked?'🔒解除':'🔓保護'}</button><button class="chip-btn" data-gear-action="upgrade" data-gear-id="${item.id}" ${item.upgrade>=10||loot.shards<upgradeCost(item)?'disabled':''}>強化 (${upgradeCost(item)})</button><button class="chip-btn" data-gear-action="awaken" data-gear-id="${item.id}" ${item.locked||item.awakened||item.upgrade<10||loot.shards<awakenCost(item)?'disabled':''}>覚醒 (${awakenCost(item)})</button><button class="chip-btn" data-gear-action="salvage" data-gear-id="${item.id}" ${eq||item.locked?'disabled':''}>分解 +${salvageValue(item)}</button></div>`:''}</article>`;
  }
  private renderReceipt(){
    if(this.advRun?.phase==='won')return '<div class="rpg-panel interactive" style="padding:12px">勝利！<button class="rpg-btn" id="claim-loot">戦利品を受け取る</button></div>';
    const r=this.advReceipt;if(!r)return '';
    return `<section class="rpg-panel interactive loot-drop"><h2>🎁 戦利品</h2><p>+${r.exp} EXP　+${r.coins} コイン　+${r.shards} 強化素材${r.overflowShards?'（容量超過分は素材 +'+r.overflowShards+' に変換）':''}</p><div class="loot-grid">${r.items.map(x=>this.gearCard(x)).join('')}</div><button class="rpg-btn" data-w-tab="gear">装備する</button></section>`;
  }
  private renderBuildPanel(loot:ReturnType<typeof emptyLoot>){
    const select=(action:string,values:readonly string[],labels:Record<string,string>,current:string)=>`<select class="rpg-input" data-build-select="${action}">${values.map(v=>`<option value="${v}" ${v===current?'selected':''}>${escapeHtml(labels[v])}</option>`).join('')}</select>`;
    const points=Math.max(0,Math.floor(loot.victories/3)+(loot.prestige??0)*2-Object.values(loot.talents??{}).reduce((a,b)=>a+b,0));
    return `<div class="build-panel"><h3>戦闘ビルド</h3><label>職業 ${select('job',JOBS,JOB_LABEL,loot.job??'adventurer')}</label><small>${JOB_DESC[loot.job??'adventurer']}</small><label>属性 ${select('element',ELEMENTS,ELEMENT_LABEL,loot.element??'none')}</label><label>ルーン ${select('rune',RUNES,RUNE_LABEL,loot.rune??'none')}</label><label>召喚仲間 ${select('pet',PET_MONSTERS.filter(p=>p==='slime'||loot.battlePets?.[p]),PET_LABEL,loot.battlePet??'slime')}</label><h4>スキルツリー　残り ${points}pt</h4><div class="gear-actions">${TALENTS.map(t=>`<button class="chip-btn" data-build="talent" data-val="${t}" ${points<=0||(loot.talents?.[t]??0)>=5?'disabled':''}>${TALENT_LABEL[t]} ${loot.talents?.[t]??0}/5 ＋</button>`).join('')}<button class="chip-btn" data-build="resetTalent" data-val="">リセット</button></div><p>武器熟練度：${Object.entries(loot.mastery??{}).map(([w,n])=>WEAPON_LABEL[w as keyof typeof WEAPON_LABEL]+': '+n).join(' / ')||'未獲得'}</p><p>ボス素材 ${loot.bossTokens??0}　転生 ${loot.prestige??0}/5</p><button class="rpg-btn" data-build="exchange" data-val="" ${(loot.bossTokens??0)<15?'disabled':''}>ボス素材15個で伝説装備交換</button><button class="rpg-btn" data-build="prestige" data-val="" ${loot.victories<100*((loot.prestige??0)+1)||(loot.prestige??0)>=5?'disabled':''}>転生（100勝ごと）</button><div class="gear-actions">${['1','2','3'].map(n=>`<button class="chip-btn" data-build="savePreset" data-val="${n}">保存${n}</button><button class="chip-btn" data-build="loadPreset" data-val="${n}" ${!loot.presets?.[n]?'disabled':''}>読込${n}</button>`).join('')}</div></div>`;
  }
  private renderGearView(){
    const loot=apiClient.getWorldProgress().loot??emptyLoot(),stats=statsForLoot(loot);
    return `<section class="rpg-panel interactive loot-drop"><h2>⚒ 装備・鍛冶屋</h2>${this.renderBuildPanel(loot)}<p>装備は冒険戦闘専用。タイピング練習・対戦には影響しません。</p><div class="gear-slots">${SLOTS.map(slot=>{const it=loot.items.find(x=>x.id===loot.equipped[slot]);return `<div><small>${SLOT_LABEL[slot]}</small><strong style="color:${it?RARITY_COLOR[it.rarity]:'#94a3b8'}">${it?escapeHtml(it.name):'未装備'}</strong></div>`;}).join('')}</div><p>攻撃 +${stats.power}　最大HP ${stats.hp}　防御 ${stats.defense}　💎 強化素材 ${loot.shards}</p>${Object.entries(stats.sets).map(([k,v])=>`<p>${SET_LABEL[k as keyof typeof SET_LABEL]} ${v}/3　${v>=3?'発動中：'+SET_EFFECT[k as keyof typeof SET_EFFECT]:'未発動'}</p>`).join('')}<details><summary>モンスター図鑑・討伐数</summary>${Object.entries(loot.enemyKills??{}).map(([name,kills])=>`<p>${escapeHtml(name)} × ${kills}</p>`).join('')||'<p>討伐で登録されます</p>'}</details><h3>所持装備 ${loot.items.length}/120</h3><div class="loot-grid">${[...loot.items].sort((a,b)=>gearRating(b)-gearRating(a)).map(x=>this.gearCard(x,true)).join('')||'<p>モンスターを倒して最初の装備を手に入れよう！</p>'}</div></section>`;
  }

  private renderLifeView(): string {
    const prog = apiClient.getWorldProgress();
    const mats = prog.life.materials;
    const matKeys = Object.keys(MATERIAL_META) as MaterialId[];

    return `
      <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🌾 タイピング生活アクション</h3>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px;">
            <button class="rpg-btn rpg-btn-emerald" data-life-act="FARMING">🌱 農業（収穫）</button>
            <button class="rpg-btn rpg-btn-sky" data-life-act="MINING">⛏ 採掘（鉱石）</button>
            <button class="rpg-btn rpg-btn-sky" data-life-act="FISHING">🎣 釣り（魚）</button>
            <button class="rpg-btn" data-life-act="COOKING">🍳 料理（販売）</button>
          </div>
          <h4 style="font-size:13px; color:#7dd3fc; margin-bottom:6px;">🎒 所持素材・収穫物</h4>
          <div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:6px; font-size:12px;">
            ${matKeys
              .map(
                (k) => `
              <div style="background:rgba(15,23,42,0.85); border:1px solid #475569; border-radius:5px; padding:6px 8px; display:flex; justify-content:space-between;">
                <span>${MATERIAL_META[k].icon} ${MATERIAL_META[k].nameJa}</span>
                <strong style="color:#fde047;">${mats[k] ?? 0}</strong>
              </div>
            `,
              )
              .join('')}
          </div>
        </div>

        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🏡 自分の街づくり・施設アップグレード</h3>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${TOWN_BUILDINGS.map((b) => {
              const lv = prog.life.townBuildings[b.id] ?? 0;
              const matNeed = b.costQty + lv * 2;
              const coinNeed = b.costCoins + lv * 50;
              const mInfo = MATERIAL_META[b.costMaterial];
              return `
                <div style="background:rgba(15,23,42,0.85); border:2px solid #475569; border-radius:6px; padding:9px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <div>
                    <div style="font-weight:700; font-size:13px;">${b.icon} ${escapeHtml(b.nameJa)} <span style="color:#4ade80;">Lv.${lv}/5</span></div>
                    <div style="font-size:11px; color:#94a3b8;">${escapeHtml(b.description)}</div>
                    <div style="font-size:11px; color:#fde047;">必要: ${mInfo.icon}${mInfo.nameJa}×${matNeed} ＋ ${coinNeed}🪙</div>
                  </div>
                  <button class="rpg-btn rpg-btn-emerald" data-upgrade-bld="${b.id}" style="min-height:34px; font-size:12px;" ${lv >= 5 ? 'disabled' : ''}>
                    ${lv >= 5 ? 'MAX' : '建設/強化'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  private renderCollectionView(): string {
    const prog = apiClient.getWorldProgress();
    const cats: { id: CosmeticCategory; label: string }[] = [
      { id: 'SKIN', label: '🧥 スキン' },
      { id: 'PET', label: '🐾 ペット' },
      { id: 'TITLE', label: '🏷 称号' },
      { id: 'ICON', label: '🌟 アイコン' },
      { id: 'DECOR', label: '🏮 街の装飾' },
      { id: 'EMOTE', label: '💬 エモート' },
    ];
    const items = apiClient.getCosmetics().filter((c) => c.category === this.shopCategory);

    return `
      <div class="rpg-panel interactive" style="padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${cats
              .map(
                (c) => `<button class="chip-btn" data-shop-cat="${c.id}" style="${this.shopCategory === c.id ? 'border-color:#fde047; color:#fde047;' : ''}">${c.label}</button>`,
              )
              .join('')}
          </div>
          <span style="font-size:11px;color:#4ade80;">ボス ${prog.defeatedBosses.length}/8 · 爆弾 ${prog.bombWins??0}勝 · カオス ${prog.chaosWins??0}勝 · 参加 ${prog.arcadeMatches??0}回</span>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(210px, 1fr)); gap:10px;">
          ${items
            .map((it) => {
              const owned = prog.ownedCosmetics.includes(it.id);
              const equipped =
                prog.equipped.skin === it.id ||
                prog.equipped.pet === it.id ||
                prog.equipped.title === it.id ||
                prog.equipped.icon === it.id ||
                prog.equipped.emote === it.id ||
                prog.life.placedDecorations.includes(it.id);
              return `
                <div style="background:rgba(15,23,42,0.88); border:2px solid ${equipped ? '#fde047' : it.accentColor}; border-radius:7px; padding:10px; display:flex; flex-direction:column; gap:6px;">
                  <div style="font-size:20px;">${it.id==='pet_nuko'?'<img src="/assets/pets/nuko.png" alt="ぬこ" width="56" height="56" loading="lazy" style="vertical-align:middle;object-fit:contain;image-rendering:pixelated">':it.glyph} <strong style="font-size:14px;">${escapeHtml(it.nameJa)}</strong></div>
                  <div style="font-size:12px; color:#cbd5e1; flex:1;">${escapeHtml(it.description)}</div>
                  ${it.category==='PET'&&owned?`<div>Lv.${petLevel(prog.petExp?.[it.id])} / 親密度 ${petAffinity(prog.petExp?.[it.id])}<button class="chip-btn" data-favorite-pet="${it.id}">${prog.favoritePets?.includes(it.id)?'お気に入り解除':'お気に入り'}</button></div>`:''}
                  <button class="rpg-btn ${equipped ? 'rpg-btn-secondary' : owned ? 'rpg-btn-sky' : ''}" data-buy-cosmetic="${it.id}" ${it.giftOnly&&!owned?'disabled':''} style="min-height:34px; font-size:12px;">
                    ${equipped ? '✔ 装備中' : owned ? '装備する' : it.giftOnly?'解放条件・プレゼント専用':`🪙 ${it.priceCoins} で解放`}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  private renderQuestsView(): string {
    const prog = apiClient.getWorldProgress();
    return `
      <div class="rpg-panel interactive" style="padding:14px;">
        <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">📜 クエスト掲示板（デイリー・週間・ストーリー）</h3>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${prog.quests
            .map((q) => {
              const ready = q.currentCount >= q.targetCount && !q.claimed;
              const pct = Math.min(100, Math.round((q.currentCount / Math.max(1, q.targetCount)) * 100));
              return `
                <div style="background:rgba(15,23,42,0.88); border:2px solid ${ready ? '#34d399' : '#475569'}; border-radius:6px; padding:10px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                  <div style="flex:1;">
                    <div style="font-weight:700; font-size:14px;">
                      <span class="event-badge" style="margin-right:6px;">${q.category}</span>
                      ${escapeHtml(q.title)}
                    </div>
                    <div style="font-size:12px; color:#cbd5e1; margin:3px 0;">${escapeHtml(q.description)}</div>
                    <div style="display:flex; align-items:center; gap:8px; font-size:11px; color:#fde047;">
                      <div style="width:140px; height:8px; background:#0f172a; border:1px solid #475569; border-radius:4px; overflow:hidden;">
                        <div style="height:100%; width:${pct}%; background:#34d399;"></div>
                      </div>
                      <span>${q.currentCount}/${q.targetCount}</span>
                      <span>報酬: +${q.rewardCoins}🪙 / +${q.rewardExp}EXP</span>
                    </div>
                  </div>
                  <button class="rpg-btn ${q.claimed ? 'rpg-btn-secondary' : ready ? 'rpg-btn-emerald' : 'rpg-btn-secondary'}" data-claim-quest="${q.id}" ${!ready ? 'disabled' : ''} style="min-height:36px; font-size:12px;">
                    ${q.claimed ? '受取済' : ready ? '🎁 報酬受取' : '進行中'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    this.overlay.querySelector('#btn-w-back')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.dispose();
      this.cb.onExitToLobby();
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-w-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.subView = btn.dataset.wTab as WorldSubView;
        this.errorMsg = '';
        this.statusMsg = '';
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-select-area]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        const found = WORLD_AREAS.find((a) => a.id === btn.dataset.selectArea);
        if (found) {this.selectedArea = found;this.advDifficulty='NORMAL';}
        this.render();
      });
    });

    const difficultySelect=this.overlay.querySelector<HTMLSelectElement>('#adv-difficulty');
    const updateDifficulty=()=>{const i=DIFFICULTIES.indexOf(this.advDifficulty),info=this.overlay.querySelector('#difficulty-info');if(info)info.textContent='攻撃間隔 '+Math.round(DIFFICULTY_INTERVAL[i]*100)+'%・最大 '+DIFFICULTY_BURST[i]+'連撃・素材 ×'+DIFFICULTY_REWARD[i];};
    difficultySelect?.addEventListener('change',e=>{this.advDifficulty=(e.target as HTMLSelectElement).value as AdventureDifficulty;updateDifficulty();});updateDifficulty();
    this.overlay.querySelector('#btn-adv-mob')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      void this.startAdventureBattle(this.selectedArea, 'hunt');
    });
    this.overlay.querySelector('#btn-adv-boss')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      void this.startAdventureBattle(this.selectedArea, 'boss');
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-dungeon]').forEach(b=>b.onclick=()=>{if(b.dataset.dungeon==='abyss')this.advDifficulty='IMPOSSIBLE';void this.startAdventureBattle(this.selectedArea,b.dataset.dungeon as AdventureMode);});
    this.overlay.querySelector<HTMLButtonElement>('#claim-loot')?.addEventListener('click',()=>void this.claimVictory());
    const build=async(action:string,value:string,extra='')=>{if(this.advBusy)return;if(['fusion','evolve','prestige','savePreset','gem'].includes(action)&&!confirm('この操作を実行しますか？'))return;this.advBusy=true;try{await apiClient.buildAction(action,value,extra);this.errorMsg='';await this.cb.onProfileUpdated();}catch(e){this.errorMsg=e instanceof Error?e.message:'操作失敗';}finally{this.advBusy=false;this.render();}};
    this.overlay.querySelectorAll<HTMLSelectElement>('[data-build-select]').forEach(b=>b.onchange=()=>void build(b.dataset.buildSelect!,b.value));
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-build]').forEach(b=>b.onclick=()=>void build(b.dataset.build!,b.dataset.val??'',b.dataset.extra??''));
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-gear-action]').forEach(b=>b.onclick=async()=>{
      if(this.advBusy)return;const action=b.dataset.gearAction as 'equip'|'unequip'|'lock'|'upgrade'|'salvage'|'reroll'|'awaken';if(action==='salvage'&&!confirm('この装備を分解しますか？'))return;if(action==='reroll'&&!confirm('素材を消費してこの特殊効果を変更しますか？'))return;this.advBusy=true;
      try{await apiClient.gearAction(action,b.dataset.gearId!,Number(b.dataset.affixIndex??0));this.errorMsg='';await this.cb.onProfileUpdated();}catch(e){this.errorMsg=e instanceof Error?e.message:'操作失敗';}finally{this.advBusy=false;this.render();}
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-life-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.startLifeActivity(btn.dataset.lifeAct as Exclude<LifeActivityId, 'BUILDING'>);
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-upgrade-bld]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        const id = btn.dataset.upgradeBld;
        if (!id) return;
        try {
          const res = await apiClient.upgradeTownBuilding(id);
          this.statusMsg = `🏡 施設を Lv.${res.newLevel} にアップグレードしました！`;
          this.errorMsg = '';
          await this.cb.onProfileUpdated();
          this.render();
        } catch (err) {
          this.errorMsg = err instanceof Error ? err.message : '強化に失敗しました。';
          this.render();
        }
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-shop-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.shopCategory = btn.dataset.shopCat as CosmeticCategory;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-favorite-pet]').forEach(btn=>btn.addEventListener('click',async()=>{try{await apiClient.favoritePet(btn.dataset.favoritePet!);this.render();}catch(e){this.errorMsg=e instanceof Error?e.message:'設定できません';this.render();}}));
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-buy-cosmetic]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        const id = btn.dataset.buyCosmetic;
        if (!id) return;
        try {
          const res = await apiClient.buyOrEquipCosmetic(id);
          this.statusMsg =
            res.action === 'bought'
              ? `✨ 「${res.item.nameJa}」を購入して装備しました！`
              : `✨ 「${res.item.nameJa}」を装備しました！`;
          this.errorMsg = '';
          await this.cb.onProfileUpdated();
          this.render();
        } catch (err) {
          this.errorMsg = err instanceof Error ? err.message : '操作に失敗しました。';
          this.render();
        }
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-claim-quest]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('word_clear');
        const id = btn.dataset.claimQuest;
        if (!id) return;
        try {
          const res = await apiClient.claimQuest(id);
          this.statusMsg = `🎁 クエスト報酬を受け取りました！ +${res.coins}🪙 / +${res.exp}EXP`;
          this.errorMsg = '';
          if (res.leveledUp) soundManager.playSfx('level_up');
          await this.cb.onProfileUpdated();
          this.render();
        } catch (err) {
          this.errorMsg = err instanceof Error ? err.message : '受取に失敗しました。';
          this.render();
        }
      });
    });
  }
}
