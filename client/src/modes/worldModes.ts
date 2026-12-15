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
    this.subView = subView;
    this.activeTypingKind = null;
    this.statusMsg = '';
    this.errorMsg = '';
    this.canvas.setMode('town');
    this.render();
  }

  public dispose(): void {
    this.activeTypingKind = null;
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (!this.activeTypingKind || !this.fsm) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      this.activeTypingKind = null;
      this.canvas.setMode('town');
      this.render();
      return;
    }
    if (e.key.length !== 1 || !/^[a-zA-Z0-9\-,.!? ]$/.test(e.key)) return;
    e.preventDefault();
    this.processChar(e.key.toLowerCase());
  }

  private processChar(ch: string): void {
    if (!this.fsm || !this.activeTypingKind) return;
    const outcome = this.fsm.handleKey(ch);
    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      this.canvas.triggerTypingHit(this.combo);
      soundManager.playSfx(this.combo % 10 === 0 ? 'combo_up' : 'key_ok');

      if (this.activeTypingKind === 'adventure') {
        this.advEnemyHp = Math.max(0, this.advEnemyHp - 7);
        this.canvas.setBattleState({
          monsterId: this.selectedArea.bossSpriteId,
          monsterHpPct: this.advEnemyHp / Math.max(1, this.advEnemyMaxHp),
          heroHpPct: 1,
          phase: 'normal',
          guarding: false,
          monsterWindupPct: 0,
        });
      }

      if (outcome.wordCompleted) {
        this.promptIdx += 1;
        soundManager.playSfx('word_clear');
        if (this.activeTypingKind === 'adventure') {
          const dmg = this.advIsBoss ? 48 : 38;
          this.advEnemyHp = Math.max(0, this.advEnemyHp - dmg);
          this.canvas.triggerBattleDamage(dmg);
          if (this.advEnemyHp <= 0 || this.promptIdx >= this.targetWords) {
            void this.finishTypingEncounter();
            return;
          }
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
    this.advIsBoss = isBoss;
    this.advEnemyMaxHp = isBoss ? area.bossHp : area.monsterHp;
    this.advEnemyHp = this.advEnemyMaxHp;
    this.prompts = [...area.prompts, ...apiClient.getQuestions(isBoss?'SENTENCE':'WORD', {}).slice(0, 12)].sort(() => Math.random() - 0.5);
    this.promptIdx = 0;
    this.targetWords = isBoss ? 5 : 3;
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.startMs = Date.now();
    this.fsm = new RomajiTypingFSM(this.prompts[0].reading);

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
    this.activeTypingKind = 'life';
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
    const kind = this.activeTypingKind;
    this.activeTypingKind = null;
    const mins = Math.max(1 / 60, (Date.now() - this.startMs) / 60_000);
    const cpm = Math.round(this.correctKeys / mins);
    const total = Math.max(1, this.correctKeys + this.missKeys);
    const acc = Number(((this.correctKeys / total) * 100).toFixed(1));

    const cinematic=kind?this.canvas.playClearCinematic(kind==='adventure'?'VICTORY!':'CLEAR!'):Promise.resolve();
    if (kind === 'adventure') {
      const res = await apiClient.completeAdventureEncounter(
        this.selectedArea.id,
        this.advIsBoss,
        cpm,
        acc,
      );
      const mat = MATERIAL_META[res.materialId];
      this.statusMsg = `🎉 ${this.advIsBoss ? this.selectedArea.bossName : this.selectedArea.monsterName}を討伐！ +${res.exp}EXP / +${res.coins}🪙 / ${mat.icon}${mat.nameJa}×${res.materialQty}`;
      if (res.leveledUp) soundManager.playSfx('level_up');
    } else if (kind === 'life') {
      const res = await apiClient.completeLifeActivity(this.lifeActivity, this.promptIdx, cpm);
      const mat = MATERIAL_META[res.gainedMaterial];
      this.statusMsg = `✨ 作業完了！ +${res.exp}EXP / +${res.coins}🪙 / ${mat.icon}${mat.nameJa}×${res.gainedQty} を獲得！`;
      if (res.leveledUp) soundManager.playSfx('level_up');
    }

    await cinematic;
    this.canvas.setMode('town');
    soundManager.playBgm('town');
    await this.cb.onProfileUpdated();
    this.render();
  }

  private updateTypingDom(): void {
    if (!this.fsm) return;
    const d = this.fsm.getDisplayState();
    const p = this.prompts[this.promptIdx % this.prompts.length];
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
    const p = this.prompts[this.promptIdx % this.prompts.length];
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
          <div class="prompt-display-jp" id="w-prompt">${escapeHtml(p.display)}</div>
          <div class="prompt-kana" id="w-kana">
            <span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(d.remainingKana)}</span>
          </div>
          <div class="romaji-box" id="w-romaji">
            <span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${next ? `<span class="romaji-next">${escapeHtml(next)}</span>` : ''}<span class="romaji-todo">${escapeHtml(rest)}</span>
          </div>
          <div class="romaji-hint">キーボードで入力してクリアしよう！（ESCで中断）</div>
          <input id="world-mobile-input" class="sr-only-input" type="text" autocomplete="off" />
        </div>
      </div>
    `;

    this.overlay.querySelector('#btn-w-abort')?.addEventListener('click', () => {
      this.activeTypingKind = null;
      this.canvas.setMode('town');
      this.render();
    });
    const inp = this.overlay.querySelector<HTMLInputElement>('#world-mobile-input');
    inp?.addEventListener('input', () => {
      const val = inp.value;
      inp.value = '';
      for (const ch of val) {
        if (/^[a-zA-Z0-9\-,.!? ]$/.test(ch)) this.processChar(ch.toLowerCase());
      }
    });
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
          <span style="font-size:11px; color:#4ade80;">※すべて見た目専用（能力差・課金優位なし）</span>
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
