import { BATTLE_NORMAL_WORDS, BATTLE_HEAVY_SENTENCES, BATTLE_DEFENSE_WORDS } from '../../../shared/constants/gameCenterData.js';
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

export type WorldSubView = 'adventure' | 'life' | 'collection' | 'quests';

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
  private advIsBoss = false;
  private advHeroHp=100;
  private advNextAttack=0;
  private advGuard=false;
  private advEnergy=0;
  private advHeals=2;
  private advStyle:'normal'|'heavy'|'guard'|'heal'|'ultimate'='normal';
  private advTimer:number|undefined;
  private advFeedback='';
  private activePrompt:{display:string;reading:string}|null=null;
  private generation=0;
  private stopAdventureTimer(){if(this.advTimer!==undefined){window.clearInterval(this.advTimer);this.advTimer=undefined;}}
  private pickAdventurePrompt(){
    const pool=this.advStyle==='heavy'||this.advStyle==='ultimate'?BATTLE_HEAVY_SENTENCES:this.advStyle==='guard'?BATTLE_DEFENSE_WORDS:this.advStyle==='heal'?[{display:'かいふくまほう',reading:'かいふくまほう'},{display:'いのちのひかり',reading:'いのちのひかり'}]:BATTLE_NORMAL_WORDS;
    this.activePrompt=pool[Math.floor(Math.random()*pool.length)];
    this.fsm=new RomajiTypingFSM(this.activePrompt.reading);
  }
  private chooseAdventureStyle(style:typeof this.advStyle){
    if(this.activeTypingKind!=='adventure'||style===this.advStyle)return;
    if(style==='heal'&&this.advHeals<=0||style==='ultimate'&&this.advEnergy<4||style==='guard'&&this.advGuard)return;
    this.advStyle=style;this.pickAdventurePrompt();this.advFeedback='技を選択しました';this.updateTypingDom();this.updateAdventureHud();
    this.overlay.querySelector<HTMLInputElement>('#world-mobile-input')?.focus();
  }
  private updateAdventureHud(){
    if(this.activeTypingKind!=='adventure')return;
    const remaining=Math.max(0,this.advNextAttack-Date.now());
    const warn=remaining<3500;
    const hp=this.overlay.querySelector('#adv-hero-hp');if(hp)hp.textContent='HP '+this.advHeroHp+'/100';
    const enemy=this.overlay.querySelector('#adv-enemy-hp');if(enemy)enemy.textContent='敵HP '+this.advEnemyHp+'/'+this.advEnemyMaxHp;
    const heroBar=this.overlay.querySelector<HTMLElement>('#adv-hero-bar');if(heroBar)heroBar.style.width=this.advHeroHp+'%';
    const enemyBar=this.overlay.querySelector<HTMLElement>('#adv-enemy-bar');if(enemyBar)enemyBar.style.width=100*this.advEnemyHp/this.advEnemyMaxHp+'%';
    const txt=this.overlay.querySelector('#adv-warning');if(txt){txt.textContent=(warn?'⚠ 敵の攻撃が迫る！ ':'次の攻撃まで ')+(remaining/1000).toFixed(1)+'秒 • '+(this.advGuard?'防御準備完了':this.advFeedback);}
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adv-style]').forEach(b=>{const style=b.dataset.advStyle;b.classList.toggle('selected',style===this.advStyle);b.disabled=style==='heal'&&this.advHeals===0||style==='ultimate'&&this.advEnergy<4||style==='guard'&&this.advGuard;if(style==='heal')b.textContent='🌿 回復 ('+this.advHeals+')';if(style==='ultimate')b.textContent='✨ 必殺 '+this.advEnergy+'/4';});
    this.canvas.setBattleState({monsterId:this.selectedArea.bossSpriteId,monsterHpPct:this.advEnemyHp/this.advEnemyMaxHp,heroHpPct:this.advHeroHp/100,phase:warn?'defense':'normal',guarding:this.advGuard,monsterWindupPct:warn?1-remaining/3500:0});
  }
  private tickAdventure(){
    if(this.activeTypingKind!=='adventure'){this.stopAdventureTimer();return;}
    const now=Date.now();if(now-this.startMs>=150000){this.failAdventure('時間切れ！');return;}
    if(now>=this.advNextAttack){
      const damage=this.advGuard?0:(this.advIsBoss?22:15)+Math.floor(this.selectedArea.recommendedLevel/4);
      this.advHeroHp=Math.max(0,this.advHeroHp-damage);
      this.advFeedback=this.advGuard?'防御成功！':'敵から '+damage+' ダメージ';
      this.advGuard=false;this.advNextAttack=now+(this.advIsBoss?11000:14000);
      if(damage)this.canvas.triggerHeroHit('-'+damage);
      if(this.advHeroHp<=0){this.failAdventure('敗北… 技と防御を使い分けて再挑戦！');return;}
    }
    this.updateAdventureHud();
  }
  private failAdventure(message:string){this.stopAdventureTimer();this.activeTypingKind=null;this.activePrompt=null;this.errorMsg=message;this.canvas.setMode('town');this.render();}

  private advEnemyHp = 100;
  private advEnemyMaxHp = 100;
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
    this.generation++;this.stopAdventureTimer();this.subView = subView;
    this.activeTypingKind = null;
    this.statusMsg = '';
    this.errorMsg = '';
    this.canvas.setMode('town');
    this.render();
  }

  public dispose(): void {
    this.generation++;this.stopAdventureTimer();this.activeTypingKind = null;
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
      e.preventDefault();const styles=['normal','heavy','guard','heal','ultimate'] as const;for(let i=1;i<=styles.length;i++){const candidate=styles[(styles.indexOf(this.advStyle)+i)%styles.length];if(candidate==='heal'&&this.advHeals===0||candidate==='ultimate'&&this.advEnergy<4||candidate==='guard'&&this.advGuard)continue;this.chooseAdventureStyle(candidate);break;}return;
    }
    if (e.key.length !== 1 || !/^[a-zA-Z-]$/.test(e.key)) return;
    e.preventDefault();
    this.processChar(e.key.toLowerCase());
  }

  private processChar(ch: string): void {
    if(!validTypingChar(ch))return;
    if (!this.fsm || !this.activeTypingKind) return;
    const outcome = this.fsm.handleKey(ch);
    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      this.canvas.triggerTypingHit(this.combo);
      soundManager.playSfx(this.combo % 10 === 0 ? 'combo_up' : 'key_ok');

      if(outcome.wordCompleted){
        this.promptIdx++;
        if(this.activeTypingKind==='adventure'){
          const style=this.advStyle;let dmg=0;
          if(style==='normal')dmg=32;else if(style==='heavy')dmg=105;
          else if(style==='guard'){this.advGuard=true;this.advFeedback='次の攻撃を完全防御！';}
          else if(style==='heal'){this.advHeroHp=Math.min(100,this.advHeroHp+35);this.advHeals--;this.advFeedback='HP回復！';}
          else if(style==='ultimate'){dmg=180;this.advEnergy=0;}
          if(style!=='ultimate')this.advEnergy=Math.min(4,this.advEnergy+1);
          if(dmg){dmg=Math.round(dmg*Math.min(1.5,1+this.combo/100));this.advEnemyHp=Math.max(0,this.advEnemyHp-dmg);this.advFeedback=dmg+' ダメージ！';this.canvas.triggerBattleDamage(dmg);if(this.advEnemyHp===0){void this.finishTypingEncounter();return;}}
          this.advStyle='normal';this.pickAdventurePrompt();this.updateAdventureHud();this.updateTypingDom();return;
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

  private startAdventureBattle(area: WorldAreaConfig, isBoss: boolean): void {
    this.selectedArea = area;
    this.activeTypingKind = 'adventure';
    this.stopAdventureTimer();this.generation++;this.advIsBoss = isBoss;this.advHeroHp=100;this.advGuard=false;this.advEnergy=0;this.advHeals=2;this.advStyle='normal';this.advFeedback='敵の攻撃に注意！';this.errorMsg='';
    this.advEnemyMaxHp = isBoss ? area.bossHp : area.monsterHp;
    this.advEnemyHp = this.advEnemyMaxHp;
    this.prompts = [...area.prompts, ...apiClient.getQuestions(isBoss?'SENTENCE':'WORD', {}).slice(0, 12)].sort(() => Math.random() - 0.5);
    this.promptIdx = 0;
    this.targetWords = isBoss ? 5 : 3;
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.startMs = Date.now();
    this.pickAdventurePrompt();this.advNextAttack=Date.now()+14000;this.advTimer=window.setInterval(()=>this.tickAdventure(),150);

    this.canvas.setMode('battle');
    this.canvas.setBattleState({
      monsterId: area.bossSpriteId,
      monsterHpPct: 1,
      heroHpPct: 1,
      phase: 'normal',
      guarding: false,
      monsterWindupPct: 0,
    });
    soundManager.playBgm('training');
    this.render();
    this.overlay.querySelector<HTMLInputElement>('#world-mobile-input')?.focus();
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
    const acc = Number(((this.correctKeys / total) * 100).toFixed(1));

    const cinematic=kind?this.canvas.playClearCinematic(kind==='adventure'?'VICTORY!':'CLEAR!'):Promise.resolve();
    try{if (kind === 'adventure') {
      const res = await apiClient.completeAdventureEncounter(
        this.selectedArea.id,
        this.advIsBoss,
        cpm,
        acc,
      );
      if(this.generation!==generation)return;
      const mat = MATERIAL_META[res.materialId];
      this.statusMsg = `🎉 ${this.advIsBoss ? this.selectedArea.bossName : this.selectedArea.monsterName}を討伐！ +${res.exp}EXP / +${res.coins}🪙 / ${mat.icon}${mat.nameJa}×${res.materialQty}`;
      if (res.leveledUp) soundManager.playSfx('level_up');
    } else if (kind === 'life') {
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
            <button class="rpg-btn rpg-btn-secondary" id="btn-w-back" style="min-height:34px; padding:5px 12px; font-size:12px;">◀ 街へ戻る</button>
            <span class="pixel-title" style="font-size:17px; color:#fde047;">🗺 TYPING WORLD - PHASE 4</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="hud-stat-pill" style="color:#fde047;">🪙 ${coins}</span>
            <button class="rpg-btn ${this.subView === 'adventure' ? '' : 'rpg-btn-secondary'}" data-w-tab="adventure" style="min-height:34px; font-size:12px;">🗺 冒険マップ</button>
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
                : this.renderQuestsView()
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
        ? `${this.selectedArea.icon} ${this.selectedArea.nameJa}：${this.advIsBoss ? `BOSS ${this.selectedArea.bossName}` : this.selectedArea.monsterName}`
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
          ${this.activeTypingKind==='adventure'?`<div class="adventure-hud"><div><strong id="adv-hero-hp">HP 100/100</strong><div class="arcade-progress"><i id="adv-hero-bar"></i></div></div><div><strong id="adv-enemy-hp"></strong><div class="arcade-progress"><i id="adv-enemy-bar"></i></div></div></div><p id="adv-warning" class="arcade-event"></p><div class="arcade-skills"><button class="rpg-btn" data-adv-style="normal">⚔ 通常</button><button class="rpg-btn" data-adv-style="heavy">🔥 強魔法</button><button class="rpg-btn" data-adv-style="guard">🛡 防御</button><button class="rpg-btn" data-adv-style="heal">🌿 回復</button><button class="rpg-btn" data-adv-style="ultimate">✨ 必殺</button></div><div class="romaji-hint">Tabで技切替（入力中の単語はリセット）</div>`:''}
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
      <div style="display:grid; grid-template-columns:1.35fr 1fr; gap:12px;">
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
          <button class="rpg-btn rpg-btn-sky" id="btn-adv-mob">⚔ 探索＆モンスター戦（${escapeHtml(sel.monsterName)}）</button>
          <button class="rpg-btn rpg-btn-danger" id="btn-adv-boss">🐉 ダンジョンボス挑戦（${escapeHtml(sel.bossName)}）</button>
        </div>
      </div>
    `;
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
        if (found) this.selectedArea = found;
        this.render();
      });
    });

    this.overlay.querySelector('#btn-adv-mob')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.startAdventureBattle(this.selectedArea, false);
    });
    this.overlay.querySelector('#btn-adv-boss')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.startAdventureBattle(this.selectedArea, true);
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
