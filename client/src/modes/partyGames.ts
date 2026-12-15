import { setTypingSpans } from '../services/typingHud.js';
import {
  PARTY_MINIGAMES,
  SEASONAL_EVENTS,
  type PartyMiniGameMeta,
} from '../../../shared/constants/worldData.js';
import { RomajiTypingFSM } from '../../../shared/typing/romajiEngine.js';
import type { PartyMiniGameId } from '../../../shared/types/index.js';
import { escapeHtml } from '../../../shared/utils/security.js';
import { soundManager } from '../audio/soundManager.js';
import type { WorldCanvasRenderer } from '../canvas/worldCanvas.js';
import { apiClient } from '../services/apiClient.js';

export type PartyHubTab = 'party' | 'events';

export interface PartyGamesCallbacks {
  onExitToLobby: () => void;
  onProfileUpdated: () => Promise<void>;
}

const COOKING_ORDERS = [
  { display: '焼きたてカレーパン', reading: 'やきたてかれーぱん' },
  { display: 'とろとろオムライス', reading: 'とろとろおむらいす' },
  { display: 'いちごショートケーキ', reading: 'いちごしょーとけーき' },
  { display: '特製ラーメン大盛り', reading: 'とくせいらーめんおおもり' },
  { display: '森のきのこリゾット', reading: 'もりのきのこりぞっと' },
  { display: '海の幸シーフードピザ', reading: 'うみのさちしーふーどぴざ' },
];

const CHAOS_MODIFIERS = [
  { label: '⚡ ポイント2倍フィーバー！', mult: 2 },
  { label: '🔥 コンボボーナス超強化！', mult: 1.5 },
  { label: '🌀 タイム加速中！急げ！', mult: 1.8 },
  { label: '✨ ゴールデンタイム！', mult: 2.5 },
];

export class PartyEventsController {
  private overlay: HTMLElement;
  private canvas: WorldCanvasRenderer;
  private cb: PartyGamesCallbacks;

  private tab: PartyHubTab = 'party';
  private activeGame: PartyMiniGameId | 'EVENT_BOSS' | 'TOURNAMENT' | null = null;
  private running = false;
  private statusMsg = '';

  // Live session state
  private prompts: { display: string; reading: string }[] = [];
  private qIdx = 0;
  private fsm: RomajiTypingFSM | null = null;
  private correctKeys = 0;
  private missKeys = 0;
  private combo = 0;
  private score = 0;
  private startMs = 0;
  private timeLeft = 35;
  private bombFuse = 8;
  private gateHp = 100;
  private bossStage = 1;
  private bossHp = 150;
  private bossMaxHp = 150;
  private chaosIdx = 0;
  private chaosTimer = 0;
  private tickTimer: number | null = null;

  constructor(
    overlay: HTMLElement,
    canvas: WorldCanvasRenderer,
    callbacks: PartyGamesCallbacks,
  ) {
    this.overlay = overlay;
    this.canvas = canvas;
    this.cb = callbacks;
  }

  public open(tab: PartyHubTab = 'party'): void {
    this.stopTick();
    this.tab = tab;
    this.activeGame = null;
    this.running = false;
    this.statusMsg = '';
    this.canvas.setMode('town');
    this.render();
  }

  public dispose(): void {
    this.stopTick();
    this.running = false;
  }

  private stopTick(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (!this.running || !this.fsm) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      this.stopTick();
      this.running = false;
      this.activeGame = null;
      this.canvas.setMode('town');
      this.render();
      return;
    }
    if (e.key.length !== 1 || !/^[a-zA-Z0-9\-,.!? ]$/.test(e.key)) return;
    e.preventDefault();
    this.processChar(e.key.toLowerCase());
  }

  public startGame(id: PartyMiniGameId | 'EVENT_BOSS' | 'TOURNAMENT'): void {
    this.activeGame = id;
    this.running = true;
    this.statusMsg = '';
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.score = 0;
    this.qIdx = 0;
    this.startMs = Date.now();
    this.timeLeft = id === 'BOSS_RUSH' ? 60 : id === 'EVENT_BOSS' ? 50 : 35;
    this.bombFuse = 8;
    this.gateHp = 100;
    this.bossStage = 1;
    this.chaosIdx = 0;
    this.chaosTimer = 0;

    const evt = apiClient.getActiveEvent();
    if (id === 'TYPING_COOKING') {
      this.prompts = [...COOKING_ORDERS, ...apiClient.listAllQuestions().filter(q=>q.category==='FOOD')].sort(() => Math.random() - 0.5);
    } else if (id === 'EVENT_BOSS' || id === 'TOURNAMENT') {
      this.prompts = [...evt.prompts, ...apiClient.getQuestions('WORD', {}).slice(0, 6).map((q) => ({ display: q.display, reading: q.reading }))];
    } else {
      this.prompts = apiClient.getQuestions('WORD', {}).map((q) => ({ display: q.display, reading: q.reading }));
    }

    if (id === 'EVENT_BOSS') {
      this.bossMaxHp = evt.bossHp;
      this.bossHp = evt.bossHp;
      this.canvas.setMode('battle');
      this.canvas.setBattleState({
        monsterId: evt.bossSpriteId,
        monsterHpPct: 1,
        heroHpPct: 1,
        phase: 'normal',
        guarding: false,
        monsterWindupPct: 0,
      });
    } else if (id === 'BOSS_RUSH') {
      this.bossMaxHp = 140;
      this.bossHp = 140;
      this.canvas.setMode('battle');
      this.canvas.setBattleState({
        monsterId: 'goblin',
        monsterHpPct: 1,
        heroHpPct: 1,
        phase: 'normal',
        guarding: false,
        monsterWindupPct: 0,
      });
    } else if (id === 'COOP_DEFENSE') {
      this.canvas.setMode('survival');
    } else {
      this.canvas.setMode('dojo');
    }

    this.fsm = new RomajiTypingFSM(this.prompts[0].reading);
    soundManager.playBgm('training');
    soundManager.playSfx('btn_click');

    this.stopTick();
    this.tickTimer = window.setInterval(() => this.onTick(), 200);
    this.render();
    this.overlay.querySelector<HTMLInputElement>('#party-mobile-input')?.focus();
  }

  private onTick(): void {
    if (!this.running || !this.activeGame) return;
    const dt = 0.2;
    const timeMult = this.activeGame === 'CHAOS_MODE' && this.chaosIdx === 2 ? 1.4 : 1.0;
    this.timeLeft = Math.max(0, this.timeLeft - dt * timeMult);

    if (this.activeGame === 'TYPING_BOMB') {
      this.bombFuse = Math.max(0, this.bombFuse - dt);
      if (this.bombFuse <= 0) {
        this.canvas.triggerHeroHit('BOOM!');
        void this.finishGame(false);
        return;
      }
    } else if (this.activeGame === 'COOP_DEFENSE') {
      this.gateHp = Math.max(0, this.gateHp - 1.2);
      if (this.gateHp <= 0) {
        void this.finishGame(false);
        return;
      }
    } else if (this.activeGame === 'CHAOS_MODE') {
      this.chaosTimer += dt;
      if (this.chaosTimer >= 3.5) {
        this.chaosTimer = 0;
        this.chaosIdx = (this.chaosIdx + 1) % CHAOS_MODIFIERS.length;
      }
    }

    if (this.timeLeft <= 0) {
      const won =
        this.activeGame === 'COOP_DEFENSE' ||
        this.activeGame === 'WORD_COLLECTOR' ||
        this.activeGame === 'TYPING_COOKING' ||
        this.activeGame === 'CHAOS_MODE' ||
        this.activeGame === 'TOURNAMENT';
      void this.finishGame(won && this.score >= 200);
      return;
    }

    this.updateLiveDom();
  }

  private processChar(ch: string): void {
    if (!this.fsm || !this.running || !this.activeGame) return;
    const outcome = this.fsm.handleKey(ch);
    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      const mult = this.activeGame === 'CHAOS_MODE' ? CHAOS_MODIFIERS[this.chaosIdx].mult : 1;
      this.score += Math.round((12 + this.combo * 0.5) * mult);
      this.canvas.triggerTypingHit(this.combo);
      soundManager.playSfx(this.combo % 10 === 0 ? 'combo_up' : 'key_ok');

      if (this.activeGame === 'EVENT_BOSS' || this.activeGame === 'BOSS_RUSH') {
        this.bossHp = Math.max(0, this.bossHp - 6);
        const spr =
          this.activeGame === 'EVENT_BOSS'
            ? apiClient.getActiveEvent().bossSpriteId
            : this.bossStage === 1
              ? 'goblin'
              : this.bossStage === 2
                ? 'golem'
                : 'dragon';
        this.canvas.setBattleState({
          monsterId: spr,
          monsterHpPct: this.bossHp / Math.max(1, this.bossMaxHp),
          heroHpPct: 1,
          phase: 'normal',
          guarding: false,
          monsterWindupPct: 0,
        });
      }

      if (outcome.wordCompleted) {
        this.qIdx += 1;
        this.score += Math.round(110 * mult);
        soundManager.playSfx('word_clear');
        this.canvas.triggerWordClear('NICE!');

        if (this.activeGame === 'TYPING_BOMB') {
          this.bombFuse = Math.min(9, this.bombFuse + 4.5);
          if (this.qIdx >= 8) {
            void this.finishGame(true);
            return;
          }
        } else if (this.activeGame === 'COOP_DEFENSE') {
          this.gateHp = Math.min(100, this.gateHp + 10);
        } else if (this.activeGame === 'EVENT_BOSS') {
          this.bossHp = Math.max(0, this.bossHp - 42);
          if (this.bossHp <= 0) {
            void this.finishGame(true);
            return;
          }
        } else if (this.activeGame === 'BOSS_RUSH') {
          this.bossHp = Math.max(0, this.bossHp - 45);
          if (this.bossHp <= 0) {
            if (this.bossStage < 3) {
              this.bossStage += 1;
              this.bossMaxHp = this.bossStage === 2 ? 190 : 240;
              this.bossHp = this.bossMaxHp;
              this.canvas.triggerHeavyAttack(99);
            } else {
              void this.finishGame(true);
              return;
            }
          }
        }

        const nextP = this.prompts[this.qIdx % this.prompts.length];
        this.fsm = new RomajiTypingFSM(nextP.reading);
      }
    } else {
      this.missKeys += 1;
      this.combo = 0;
      this.canvas.triggerTypingMiss();
      soundManager.playSfx('key_miss');
    }

    this.updateLiveDom();
  }

  private async finishGame(won: boolean): Promise<void> {
    this.stopTick();
    this.running = false;
    const modeId = this.activeGame;
    this.activeGame = null;
    const mins = Math.max(1 / 60, (Date.now() - this.startMs) / 60_000);
    const cpm = Math.round(this.correctKeys / mins);
    const total = Math.max(1, this.correctKeys + this.missKeys);
    const accuracy = Number(((this.correctKeys / total) * 100).toFixed(1));
    const isEvent = modeId === 'EVENT_BOSS' || modeId === 'TOURNAMENT';

    const cinematic=won?this.canvas.playClearCinematic('VICTORY!'):Promise.resolve();
    const res = await apiClient.submitPartyOrEventSession({
      label: String(modeId || 'PARTY'),
      score: this.score,
      cpm,
      accuracy,
      won,
      isEvent,
    });

    this.statusMsg = `${won ? '🎉 クリア成功！' : '⚔ チャレンジ終了！'} スコア ${this.score}pt ／ 速度 ${cpm}文字/分 ／ 報酬 +${res.exp}EXP / +${res.coins}🪙${
      res.eventPoints > 0 ? ` ／ イベントPt +${res.eventPoints}` : ''
    }`;
    if (res.leveledUp) soundManager.playSfx('level_up');
    await cinematic;
    this.canvas.setMode('town');
    soundManager.playBgm('town');
    await this.cb.onProfileUpdated();
    this.render();
  }

  private updateLiveDom(): void {
    if (!this.fsm || !this.activeGame) return;
    const d = this.fsm.getDisplayState();
    const p = this.prompts[this.qIdx % this.prompts.length];
    const elP = this.overlay.querySelector('#pt-prompt');
    const elK = this.overlay.querySelector('#pt-kana');
    const elR = this.overlay.querySelector('#pt-romaji');
    const elInfo = this.overlay.querySelector('#pt-info');

    if (elP && p) elP.textContent = p.display;
    if (elK) {
      setTypingSpans(elK, [['kana-done',d.typedKana],['kana-todo',d.remainingKana]]);
    }
    if (elR) {
      const next = d.remainingRomaji.slice(0, 1);
      const rest = d.remainingRomaji.slice(1);
      setTypingSpans(elR, [['romaji-done',d.typedRomaji],['romaji-next',next],['romaji-todo',rest]]);
    }
    if (elInfo) {
      let extra = '';
      if (this.activeGame === 'TYPING_BOMB') extra = `💣 爆発まで ${this.bombFuse.toFixed(1)}秒`;
      else if (this.activeGame === 'COOP_DEFENSE') extra = `🛡 城門耐久 ${Math.round(this.gateHp)}%`;
      else if (this.activeGame === 'BOSS_RUSH') extra = `🐉 ボス ${this.bossStage}/3 HP:${this.bossHp}`;
      else if (this.activeGame === 'EVENT_BOSS') extra = `🐉 イベントボス HP:${this.bossHp}/${this.bossMaxHp}`;
      else if (this.activeGame === 'CHAOS_MODE') extra = CHAOS_MODIFIERS[this.chaosIdx].label;
      elInfo.textContent = `スコア ${this.score}pt ／ 残り ${Math.ceil(this.timeLeft)}秒 ${extra ? '／ ' + extra : ''}`;
    }
  }

  public render(): void {
    if (this.running && this.fsm && this.activeGame) {
      this.renderLiveStage();
      return;
    }

    this.overlay.innerHTML = `
      <div class="lobby-shell" style="max-width:1060px;">
        <header class="rpg-panel top-hud interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-secondary" id="btn-pt-back" style="min-height:34px; padding:5px 12px; font-size:12px;">◀ 街へ戻る</button>
            <span class="pixel-title" style="font-size:17px; color:#fde047;">🎪 PARTY & LIVE EVENTS</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="rpg-btn ${this.tab === 'party' ? '' : 'rpg-btn-secondary'}" data-pt-tab="party" style="min-height:34px; font-size:12px;">🎉 パーティ6種</button>
            <button class="rpg-btn ${this.tab === 'events' ? '' : 'rpg-btn-secondary'}" data-pt-tab="events" style="min-height:34px; font-size:12px;">🏆 季節イベント＆大会</button>
          </div>
        </header>

        ${this.statusMsg ? `<div class="rpg-panel interactive" style="padding:10px 14px; border-color:#34d399; color:#a7f3d0; font-size:13px;">${escapeHtml(this.statusMsg)}</div>` : ''}

        ${this.tab === 'party' ? this.renderPartyTab() : this.renderEventsTab()}
      </div>
    `;

    this.bindEvents();
  }

  private renderLiveStage(): void {
    const d = this.fsm!.getDisplayState();
    const p = this.prompts[this.qIdx % this.prompts.length];
    const next = d.remainingRomaji.slice(0, 1);
    const rest = d.remainingRomaji.slice(1);

    this.overlay.innerHTML = `
      <div class="dojo-shell">
        <header class="rpg-panel dojo-topbar interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-danger" id="btn-pt-abort" style="min-height:34px; font-size:12px;">中断</button>
            <span class="pixel-title" style="font-size:15px; color:#fde047;">${escapeHtml(String(this.activeGame))}</span>
          </div>
          <div id="pt-info" style="font-size:13px; color:#fde047; font-weight:700;">
            スコア ${this.score}pt ／ 残り ${Math.ceil(this.timeLeft)}秒
          </div>
        </header>

        <div class="rpg-panel typing-stage-card interactive" style="margin-top:10px;">
          <div class="prompt-display-jp" id="pt-prompt">${escapeHtml(p.display)}</div>
          <div class="prompt-kana" id="pt-kana">
            <span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(d.remainingKana)}</span>
          </div>
          <div class="romaji-box" id="pt-romaji">
            <span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${next ? `<span class="romaji-next">${escapeHtml(next)}</span>` : ''}<span class="romaji-todo">${escapeHtml(rest)}</span>
          </div>
          <div class="romaji-hint">キーボードで入力！（ESCで中断）</div>
          <input id="party-mobile-input" class="sr-only-input" type="text" autocomplete="off" />
        </div>
      </div>
    `;

    this.overlay.querySelector('#btn-pt-abort')?.addEventListener('click', () => {
      this.stopTick();
      this.running = false;
      this.activeGame = null;
      this.canvas.setMode('town');
      this.render();
    });
    const inp = this.overlay.querySelector<HTMLInputElement>('#party-mobile-input');
    inp?.addEventListener('input', () => {
      const val = inp.value;
      inp.value = '';
      for (const ch of val) {
        if (/^[a-zA-Z0-9\-,.!? ]$/.test(ch)) this.processChar(ch.toLowerCase());
      }
    });
  }

  private renderPartyTab(): string {
    return `
      <div class="rpg-panel interactive" style="padding:14px;">
        <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🎉 PHASE 6 パーティミニゲーム（全6種）</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:10px;">
          ${PARTY_MINIGAMES.map(
            (g: PartyMiniGameMeta) => `
            <button class="mode-card" data-play-party="${g.id}" style="border-color:${g.accent};">
              <div class="mode-card-head">
                <span class="mode-en" style="color:${g.accent};">${g.icon} ${g.nameEn}</span>
                <span class="mode-badge-play">PLAY</span>
              </div>
              <div class="mode-ja">${escapeHtml(g.nameJa)}</div>
              <div class="mode-desc">${escapeHtml(g.desc)}</div>
            </button>
          `,
          ).join('')}
        </div>
      </div>
    `;
  }

  private renderEventsTab(): string {
    const evt = apiClient.getActiveEvent();
    const standings = apiClient.getTournamentStandings();
    const prog = apiClient.getWorldProgress();

    return `
      <div style="display:grid; grid-template-columns:1.1fr 1fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px; border-color:${evt.themeColor};">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
            <span class="event-badge">${escapeHtml(evt.badge)}</span>
            <strong style="font-size:16px; color:#fde047;">${escapeHtml(evt.title)}</strong>
          </div>
          <p style="font-size:13px; color:#e2e8f0; margin-bottom:10px;">${escapeHtml(evt.subtitle)}</p>
          <div style="background:rgba(15,23,42,0.85); border:1px solid #475569; border-radius:6px; padding:10px; font-size:12px; margin-bottom:12px;">
            <div>限定イベントボス: <strong style="color:#fb7185;">${escapeHtml(evt.bossName)} (HP ${evt.bossHp})</strong></div>
            <div>コイン倍率: <strong style="color:#fde047;">${evt.coinMultiplier}倍</strong> ／ あなたの獲得イベントPt: <strong style="color:#38bdf8;">${prog.eventPoints} pt</strong></div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="rpg-btn rpg-btn-danger" id="btn-event-boss">🐉 限定ボスに挑戦！</button>
            <button class="rpg-btn rpg-btn-emerald" id="btn-event-tourney">🏆 クラス対抗戦に出場！</button>
          </div>

          <h4 style="font-size:13px; color:#94a3b8; margin:14px 0 6px;">📅 シーズンイベント一覧（/adminで切替可能）</h4>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${SEASONAL_EVENTS.map(
              (s) => `<span class="chip-btn" style="cursor:default; ${s.id === evt.id ? 'border-color:#fde047; color:#fde047;' : 'opacity:0.7;'}">${escapeHtml(s.badge)}: ${escapeHtml(s.id)}</span>`,
            ).join('')}
          </div>
        </div>

        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">🏆 クラス対抗トーナメント順位表</h3>
          <table class="rpg-table">
            <thead>
              <tr>
                <th>順位</th>
                <th>クラス名</th>
                <th>学校</th>
                <th>合計Pt</th>
                <th>平均速度</th>
              </tr>
            </thead>
            <tbody>
              ${standings
                .map(
                  (s) => `
                <tr>
                  <td style="font-weight:700; color:${s.rank === 1 ? '#fde047' : '#e2e8f0'};">#${s.rank}</td>
                  <td><strong>${escapeHtml(s.className)}</strong></td>
                  <td style="font-size:12px; color:#94a3b8;">${escapeHtml(s.schoolName)}</td>
                  <td style="color:#38bdf8; font-weight:700;">${s.totalPoints} pt</td>
                  <td style="color:#4ade80;">${s.avgCpm}</td>
                </tr>
              `,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    this.overlay.querySelector('#btn-pt-back')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.dispose();
      this.cb.onExitToLobby();
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-pt-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.tab = btn.dataset.ptTab as PartyHubTab;
        this.render();
      });
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-play-party]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.startGame(btn.dataset.playParty as PartyMiniGameId);
      });
    });
    this.overlay.querySelector('#btn-event-boss')?.addEventListener('click', () => {
      this.startGame('EVENT_BOSS');
    });
    this.overlay.querySelector('#btn-event-tourney')?.addEventListener('click', () => {
      this.startGame('TOURNAMENT');
    });
  }
}
