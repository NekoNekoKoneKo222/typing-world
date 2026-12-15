import {
  BATTLE_DEFENSE_WORDS,
  BATTLE_HEAVY_SENTENCES,
  BATTLE_MONSTERS,
  BATTLE_NORMAL_WORDS,
  RACE_PROMPTS,
  RACE_RIVALS,
  SURVIVAL_WORDS,
  TYPING_QUIZ_QUESTIONS,
} from '../../../shared/constants/gameCenterData.js';
import { RomajiTypingFSM } from '../../../shared/typing/romajiEngine.js';
import type {
  BattleMonsterConfig,
  GameCenterMode,
  GameCenterResult,
  QuizQuestion,
  TypingQuestion,
  UserProfile,
} from '../../../shared/types/index.js';
import { escapeHtml } from '../../../shared/utils/security.js';
import { soundManager } from '../audio/soundManager.js';
import type {
  RaceRacerVisual,
  SurvivalEnemyVisual,
  WorldCanvasRenderer,
} from '../canvas/worldCanvas.js';
import { apiClient } from '../services/apiClient.js';

type RaceDifficulty = 'easy' | 'normal' | 'hard';

interface RaceRunner {
  id: string;
  name: string;
  colorIdx: number;
  isPlayer: boolean;
  progress: number; // 0..1
  baseCpm: number;
  wobbleSeed: number;
  finishTimeMs: number | null;
}

interface SurvivalEnemy {
  id: number;
  question: TypingQuestion;
  xPct: number; // 1.0 -> 0.0
  speedPerSec: number;
  lane: number;
  kind: 'slime' | 'bat' | 'goblin';
}

export interface GameCenterCallbacks {
  onExitToLobby: () => void;
  onProfileUpdated: () => Promise<void>;
  onStateSync: (info: { score: number; combo: number; cpm: number }) => void;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class GameCenterController {
  private overlay: HTMLElement;
  private canvas: WorldCanvasRenderer;
  private cb: GameCenterCallbacks;

  private activeMode: GameCenterMode | null = null;
  private running = false;
  private result: GameCenterResult | null = null;
  private tickTimer: number | null = null;
  private lastTickMs = 0;

  // Shared typing session stats
  private fsm: RomajiTypingFSM | null = null;
  private sessionStartMs = 0;
  private correctKeys = 0;
  private missKeys = 0;
  private combo = 0;
  private maxCombo = 0;
  private completedWords = 0;
  private score = 0;
  private weakKeys: Record<string, number> = {};

  // --- RACE state ---
  private raceDifficulty: RaceDifficulty = 'normal';
  private racePrompts: TypingQuestion[] = [];
  private raceWordIdx = 0;
  private raceTargetWords = 8;
  private raceRunners: RaceRunner[] = [];

  // --- BATTLE state ---
  private battleMonster: BattleMonsterConfig = BATTLE_MONSTERS[0];
  private battleHeroHp = 100;
  private battleHeroMaxHp = 100;
  private battleMonsterHp = 160;
  private battleAttackStyle: 'normal' | 'heavy' = 'normal';
  private battlePhase: 'normal' | 'defense' = 'normal';
  private battlePrompt: TypingQuestion = BATTLE_NORMAL_WORDS[0];
  private battleChargeSec = 0;
  private battleDefenseLeftSec = 0;
  private battleDefensesSucceeded = 0;
  private battleFeedback = '';

  // --- SURVIVAL state ---
  private survivalDurationSec = 60;
  private survivalTimeLeft = 60;
  private survivalHearts = 3;
  private survivalMaxHearts = 3;
  private survivalEnemies: SurvivalEnemy[] = [];
  private survivalNextId = 1;
  private survivalSpawnCooldown = 0.5;
  private survivalTargetId: number | null = null;
  private survivalWave = 1;

  // --- QUIZ state ---
  private quizList: QuizQuestion[] = [];
  private quizIdx = 0;
  private quizTotal = 8;
  private quizCorrectCount = 0;
  private quizTimeLeft = 20;
  private quizHintRevealed = false;
  private quizFeedback = '';

  constructor(
    overlay: HTMLElement,
    canvas: WorldCanvasRenderer,
    callbacks: GameCenterCallbacks,
  ) {
    this.overlay = overlay;
    this.canvas = canvas;
    this.cb = callbacks;
  }

  public open(initialMode: GameCenterMode | null = null): void {
    this.stopTick();
    this.activeMode = initialMode;
    this.running = false;
    this.result = null;
    this.applySceneForMode();
    soundManager.playBgm(initialMode ? 'training' : 'town');
    this.render();
  }

  public dispose(): void {
    this.stopTick();
    this.running = false;
  }

  private applySceneForMode(): void {
    if (this.activeMode === 'RACE') {
      this.canvas.setMode('race');
    } else if (this.activeMode === 'BATTLE') {
      this.canvas.setMode('battle');
      this.canvas.setBattleState({
        monsterId: this.battleMonster.id,
        monsterHpPct: 1,
        heroHpPct: 1,
        phase: 'normal',
        guarding: false,
        monsterWindupPct: 0,
      });
    } else if (this.activeMode === 'SURVIVAL') {
      this.canvas.setMode('survival');
      this.canvas.setSurvivalState([]);
    } else if (this.activeMode === 'QUIZ') {
      this.canvas.setMode('quiz');
    } else {
      this.canvas.setMode('town');
      this.canvas.setTownHeroY(0.84);
    }
  }

  private resetCommonStats(): void {
    this.result = null;
    this.sessionStartMs = Date.now();
    this.correctKeys = 0;
    this.missKeys = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.completedWords = 0;
    this.score = 0;
    this.weakKeys = {};
  }

  private computeLiveCpm(): number {
    if (!this.running || !this.sessionStartMs) return 0;
    const mins = Math.max(1 / 60, (Date.now() - this.sessionStartMs) / 60_000);
    return Math.round(this.correctKeys / mins);
  }

  private startTick(): void {
    this.stopTick();
    this.lastTickMs = performance.now();
    this.tickTimer = window.setInterval(() => {
      if (!this.running) return;
      const now = performance.now();
      const dt = Math.min(0.2, Math.max(0.01, (now - this.lastTickMs) / 1000));
      this.lastTickMs = now;
      this.onTick(dt);
    }, 100);
  }

  private stopTick(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private focusMobileInput(): void {
    const inp = this.overlay.querySelector<HTMLInputElement>('#gc-mobile-input');
    inp?.focus();
  }

  // ==================== START MODES ====================
  private startRace(): void {
    this.resetCommonStats();
    this.running = true;
    this.racePrompts = shuffle(RACE_PROMPTS);
    this.raceWordIdx = 0;
    this.raceTargetWords = 8;

    const playerName = apiClient.getActiveUser()?.profile.displayName ?? 'あなた';
    this.raceRunners = [
      {
        id: 'player',
        name: playerName,
        colorIdx: 0,
        isPlayer: true,
        progress: 0,
        baseCpm: 0,
        wobbleSeed: 0,
        finishTimeMs: null,
      },
      ...RACE_RIVALS.map((r, i) => ({
        id: r.id,
        name: r.name,
        colorIdx: r.colorIdx,
        isPlayer: false,
        progress: 0,
        baseCpm: r.baseCpm[this.raceDifficulty],
        wobbleSeed: i * 1.9 + 0.5,
        finishTimeMs: null,
      })),
    ];

    this.fsm = new RomajiTypingFSM(this.racePrompts[0].reading);
    this.canvas.setMode('race');
    this.syncRaceCanvas();
    soundManager.playSfx('btn_click');
    soundManager.playBgm('training');
    this.startTick();
    this.render();
    this.focusMobileInput();
  }

  private startBattle(): void {
    this.resetCommonStats();
    this.running = true;
    this.battleHeroMaxHp = 100;
    this.battleHeroHp = 100;
    this.battleMonsterHp = this.battleMonster.maxHp;
    this.battleAttackStyle = 'normal';
    this.battlePhase = 'normal';
    this.battleChargeSec = 0;
    this.battleDefenseLeftSec = 0;
    this.battleDefensesSucceeded = 0;
    this.battleFeedback = `${this.battleMonster.name} があらわれた！`;

    this.pickNextBattlePrompt();
    this.canvas.setMode('battle');
    this.syncBattleCanvas(false);
    soundManager.playSfx('btn_click');
    soundManager.playBgm('training');
    this.startTick();
    this.render();
    this.focusMobileInput();
  }

  private startSurvival(): void {
    this.resetCommonStats();
    this.running = true;
    this.survivalDurationSec = 60;
    this.survivalTimeLeft = 60;
    this.survivalHearts = 3;
    this.survivalMaxHearts = 3;
    this.survivalEnemies = [];
    this.survivalNextId = 1;
    this.survivalSpawnCooldown = 0.2;
    this.survivalTargetId = null;
    this.survivalWave = 1;

    this.canvas.setMode('survival');
    this.spawnSurvivalEnemy();
    this.lockClosestSurvivalEnemy();
    soundManager.playSfx('btn_click');
    soundManager.playBgm('training');
    this.startTick();
    this.render();
    this.focusMobileInput();
  }

  private startQuiz(): void {
    this.resetCommonStats();
    this.running = true;
    this.quizList = shuffle(TYPING_QUIZ_QUESTIONS).slice(0, this.quizTotal);
    this.quizIdx = 0;
    this.quizCorrectCount = 0;
    this.quizTimeLeft = 20;
    this.quizHintRevealed = false;
    this.quizFeedback = '';
    this.fsm = new RomajiTypingFSM(this.quizList[0].reading);

    this.canvas.setMode('quiz');
    soundManager.playSfx('btn_click');
    soundManager.playBgm('training');
    this.startTick();
    this.render();
    this.focusMobileInput();
  }

  // ==================== TICK LOOP ====================
  private onTick(dt: number): void {
    if (this.activeMode === 'RACE') {
      this.tickRace(dt);
    } else if (this.activeMode === 'BATTLE') {
      this.tickBattle(dt);
    } else if (this.activeMode === 'SURVIVAL') {
      this.tickSurvival(dt);
    } else if (this.activeMode === 'QUIZ') {
      this.tickQuiz(dt);
    }
    this.cb.onStateSync({
      score: this.score,
      combo: this.combo,
      cpm: this.computeLiveCpm(),
    });
  }

  private tickRace(dt: number): void {
    const elapsedSec = (Date.now() - this.sessionStartMs) / 1000;
    // Approximate total keystrokes for 8 race words (~140 keys)
    const approxTotalKeys = 140;
    for (const r of this.raceRunners) {
      if (r.isPlayer || r.progress >= 1) continue;
      const wobble = 0.88 + 0.24 * Math.sin(elapsedSec * 1.4 + r.wobbleSeed);
      const keysPerSec = (r.baseCpm / 60) * wobble;
      r.progress = Math.min(1, r.progress + (keysPerSec / approxTotalKeys) * dt);
      if (r.progress >= 1 && r.finishTimeMs === null) {
        r.finishTimeMs = Date.now() - this.sessionStartMs;
      }
    }
    this.syncRaceCanvas();
    this.updateLiveHud();
  }

  private tickBattle(dt: number): void {
    if (this.battlePhase === 'normal') {
      this.battleChargeSec += dt;
      if (this.battleChargeSec >= this.battleMonster.attackIntervalSec) {
        // Trigger monster attack -> Defense input phase!
        this.battlePhase = 'defense';
        this.battleChargeSec = 0;
        this.battleDefenseLeftSec = this.battleMonster.defenseWindowSec;
        this.battlePrompt =
          BATTLE_DEFENSE_WORDS[Math.floor(Math.random() * BATTLE_DEFENSE_WORDS.length)];
        this.fsm = new RomajiTypingFSM(this.battlePrompt.reading);
        this.battleFeedback = '⚠ 敵の攻撃！防御ワードを素早く入力しろ！';
        soundManager.playSfx('combo_up');
        this.syncBattleCanvas(false);
        this.render();
        this.focusMobileInput();
        return;
      }
    } else {
      this.battleDefenseLeftSec -= dt;
      if (this.battleDefenseLeftSec <= 0) {
        // Defense failed -> take damage!
        const partial = this.fsm ? this.fsm.getDisplayState().progress : 0;
        const dmg = Math.max(6, Math.round(this.battleMonster.attackPower * (1 - partial * 0.45)));
        this.battleHeroHp = Math.max(0, this.battleHeroHp - dmg);
        this.combo = 0;
        this.canvas.triggerHeroHit(`-${dmg} HP`);
        soundManager.playBattleHeroHurt();
        this.battlePhase = 'normal';
        this.battleFeedback = `${this.battleMonster.name} の攻撃！ ${dmg} ダメージを受けた！`;

        if (this.battleHeroHp <= 0) {
          void this.finishSession(
            false,
            `${this.battleMonster.name} に敗北…（防御成功 ${this.battleDefensesSucceeded}回）`,
            this.battleMonster.rewardMultiplier,
          );
          return;
        }
        this.pickNextBattlePrompt();
        this.syncBattleCanvas(false);
        this.render();
        this.focusMobileInput();
        return;
      }
    }
    this.syncBattleCanvas(false);
    this.updateLiveHud();
  }

  private tickSurvival(dt: number): void {
    this.survivalTimeLeft = Math.max(0, this.survivalTimeLeft - dt);
    const elapsed = this.survivalDurationSec - this.survivalTimeLeft;
    this.survivalWave = elapsed >= 40 ? 3 : elapsed >= 20 ? 2 : 1;

    if (this.survivalTimeLeft <= 0) {
      void this.finishSession(
        true,
        `60秒防衛クリア！ ${this.completedWords}体撃破（WAVE ${this.survivalWave}）`,
        1.25,
      );
      return;
    }

    this.survivalSpawnCooldown -= dt;
    const maxConcurrent = this.survivalWave === 3 ? 4 : 3;
    if (this.survivalSpawnCooldown <= 0 && this.survivalEnemies.length < maxConcurrent) {
      this.spawnSurvivalEnemy();
      this.survivalSpawnCooldown = Math.max(1.8, 3.6 - this.survivalWave * 0.6);
    }

    let tookDamage = false;
    for (let i = this.survivalEnemies.length - 1; i >= 0; i--) {
      const e = this.survivalEnemies[i];
      e.xPct -= e.speedPerSec * dt;
      if (e.xPct <= 0) {
        this.survivalEnemies.splice(i, 1);
        this.survivalHearts = Math.max(0, this.survivalHearts - 1);
        this.combo = 0;
        tookDamage = true;
        this.canvas.triggerHeroHit('BREACH! -1♥');
        soundManager.playSfx('key_miss');
        if (this.survivalTargetId === e.id) {
          this.survivalTargetId = null;
          this.fsm = null;
        }
      }
    }

    if (this.survivalHearts <= 0) {
      void this.finishSession(
        false,
        `防衛突破… ${this.completedWords}体撃破（残り${Math.ceil(this.survivalTimeLeft)}秒）`,
        0.9,
      );
      return;
    }

    if (this.survivalTargetId === null) {
      if (this.survivalEnemies.length === 0) {
        this.spawnSurvivalEnemy();
      }
      this.lockClosestSurvivalEnemy();
      this.render();
      this.focusMobileInput();
    } else if (tookDamage) {
      this.render();
      this.focusMobileInput();
    } else {
      this.syncSurvivalCanvas();
      this.updateLiveHud();
    }
  }

  private tickQuiz(dt: number): void {
    this.quizTimeLeft = Math.max(0, this.quizTimeLeft - dt);
    if (this.quizTimeLeft <= 0) {
      const q = this.quizList[this.quizIdx];
      this.combo = 0;
      this.quizFeedback = `時間切れ！ 正解は「${q.answerDisplay}（${q.reading}）」`;
      soundManager.playSfx('key_miss');
      this.advanceQuiz();
      return;
    }
    this.updateLiveHud();
  }

  // ==================== INPUT HANDLING ====================
  public handleKeyDown(e: KeyboardEvent): void {
    if (!this.running || !this.fsm) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      this.abortRun();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (this.activeMode === 'BATTLE' && this.battlePhase === 'normal') {
        this.toggleBattleAttackStyle();
      } else if (this.activeMode === 'QUIZ' && !this.quizHintRevealed) {
        this.revealQuizHint();
      }
      return;
    }

    if (e.key.length !== 1) return;
    if (!/^[a-zA-Z0-9\-,.!? ]$/.test(e.key)) return;

    e.preventDefault();
    this.processTypingChar(e.key.toLowerCase());
  }

  private processTypingChar(char: string): void {
    if (!this.running || !this.fsm) return;
    const outcome = this.fsm.handleKey(char);

    if (outcome.hit) {
      this.correctKeys += 1;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 10 + Math.min(20, Math.floor(this.combo / 5) * 2);

      if (this.combo > 0 && this.combo % 10 === 0) {
        if (this.activeMode === 'BATTLE') {
          soundManager.playBattleComboFanfare(this.combo);
        } else {
          soundManager.playSfx('combo_up');
        }
      } else {
        soundManager.playSfx('key_ok');
      }

      if (this.activeMode === 'RACE') {
        this.onRaceKeyHit(outcome.wordCompleted);
      } else if (this.activeMode === 'BATTLE') {
        this.onBattleKeyHit(outcome.wordCompleted);
      } else if (this.activeMode === 'SURVIVAL') {
        this.onSurvivalKeyHit(outcome.wordCompleted);
      } else if (this.activeMode === 'QUIZ') {
        this.onQuizKeyHit(outcome.wordCompleted);
      }
    } else {
      this.missKeys += 1;
      this.combo = 0;
      const expected = outcome.expectedKey || char;
      if (expected) {
        this.weakKeys[expected] = (this.weakKeys[expected] ?? 0) + 1;
      }
      this.canvas.triggerTypingMiss();
      soundManager.playSfx('key_miss');
      this.updateLiveHud();
    }
  }

  private onRaceKeyHit(wordCompleted: boolean): void {
    const player = this.raceRunners.find((r) => r.isPlayer);
    if (!player || !this.fsm) return;

    if (wordCompleted) {
      this.completedWords += 1;
      this.raceWordIdx += 1;
      soundManager.playSfx('word_clear');
      this.canvas.triggerWordClear('BOOST!');
      player.progress = Math.min(1, this.raceWordIdx / this.raceTargetWords);

      if (this.raceWordIdx >= this.raceTargetWords) {
        player.finishTimeMs = Date.now() - this.sessionStartMs;
        this.syncRaceCanvas();
        const place = this.getPlayerRaceRank();
        const won = place <= 2;
        const mult = place === 1 ? 1.5 : place === 2 ? 1.2 : 0.9;
        void this.finishSession(
          won,
          `${place}位でゴール！（難易度: ${this.getRaceDifficultyLabel()}）`,
          mult,
        );
        return;
      }
      this.fsm = new RomajiTypingFSM(this.racePrompts[this.raceWordIdx % this.racePrompts.length].reading);
    } else {
      const subProg = this.fsm.getDisplayState().progress;
      player.progress = Math.min(1, (this.raceWordIdx + subProg) / this.raceTargetWords);
    }

    this.syncRaceCanvas();
    this.updateLiveHud();
  }

  private onBattleKeyHit(wordCompleted: boolean): void {
    if (this.battlePhase === 'normal') {
      this.canvas.triggerTypingHit(this.combo);
    }

    if (!wordCompleted) {
      this.updateLiveHud();
      return;
    }

    this.completedWords += 1;

    if (this.battlePhase === 'defense') {
      this.battleDefensesSucceeded += 1;
      this.score += 120;
      this.battlePhase = 'normal';
      this.battleFeedback = '🛡 完全防御成功！ノーダメージ！';
      soundManager.playBattleGuard();
      this.canvas.triggerGuardBlock();
      this.pickNextBattlePrompt();
      this.syncBattleCanvas(true);
      this.render();
      this.focusMobileInput();
      return;
    }

    // Attack lands!
    const comboMult = Math.min(2.0, 1 + Math.floor(this.combo / 10) * 0.15);
    const isHeavy = this.battleAttackStyle === 'heavy';
    const baseDmg = isHeavy ? 64 : 24;
    const damage = Math.round(baseDmg * comboMult);
    this.battleMonsterHp = Math.max(0, this.battleMonsterHp - damage);
    this.score += damage * 3;
    const currentCombo = this.combo;

    if (isHeavy) {
      soundManager.playBattleMagicCast();
      this.canvas.triggerHeavyAttack(damage, currentCombo, () => {
        soundManager.playBattleMagicImpact(currentCombo);
      });
      this.battleFeedback = `⚡ 強攻撃（魔法）炸裂！ ${damage} ダメージ！（コンボ x${comboMult.toFixed(1)}）`;
    } else {
      soundManager.playBattleAttackHit(currentCombo);
      this.canvas.triggerBattleDamage(damage, currentCombo);
      this.battleFeedback = `⚔ 通常攻撃！ ${damage} ダメージ！（コンボ x${comboMult.toFixed(1)}）`;
    }

    if (this.battleMonsterHp <= 0) {
      soundManager.playBattleVictory();
      this.syncBattleCanvas(false);
      void this.finishSession(
        true,
        `${this.battleMonster.name} を討伐！（防御成功 ${this.battleDefensesSucceeded}回）`,
        this.battleMonster.rewardMultiplier,
      );
      return;
    }

    this.pickNextBattlePrompt();
    this.syncBattleCanvas(false);
    this.render();
    this.focusMobileInput();
  }

  private onSurvivalKeyHit(wordCompleted: boolean): void {
    this.canvas.triggerTypingHit(this.combo);

    if (!wordCompleted) {
      this.updateLiveHud();
      return;
    }

    this.completedWords += 1;
    this.score += 100 + this.survivalWave * 25;
    soundManager.playSfx('word_clear');
    this.canvas.triggerWordClear('DEFEAT!');

    const idx = this.survivalEnemies.findIndex((e) => e.id === this.survivalTargetId);
    if (idx >= 0) {
      this.survivalEnemies.splice(idx, 1);
    }
    this.survivalTargetId = null;
    this.fsm = null;

    if (this.survivalEnemies.length === 0) {
      this.spawnSurvivalEnemy();
    }
    this.lockClosestSurvivalEnemy();
    this.render();
    this.focusMobileInput();
  }

  private onQuizKeyHit(wordCompleted: boolean): void {
    if (!wordCompleted) {
      this.updateLiveHud();
      return;
    }

    const q = this.quizList[this.quizIdx];
    this.completedWords += 1;
    this.quizCorrectCount += 1;
    const bonus = this.quizHintRevealed ? 80 : 180;
    this.score += bonus + Math.round(this.quizTimeLeft * 5);
    soundManager.playSfx('word_clear');
    this.canvas.triggerWordClear(this.quizHintRevealed ? 'NICE!' : 'PERFECT!');
    this.quizFeedback = `⭕ 正解！「${q.answerDisplay}（${q.reading}）」 +${bonus}点`;
    this.advanceQuiz();
  }

  // ==================== HELPERS ====================
  private getPlayerRaceRank(): number {
    const player = this.raceRunners.find((r) => r.isPlayer);
    if (!player) return 1;
    let ahead = 0;
    for (const r of this.raceRunners) {
      if (r.isPlayer) continue;
      if (r.finishTimeMs !== null && player.finishTimeMs !== null) {
        if (r.finishTimeMs < player.finishTimeMs) ahead += 1;
      } else if (r.progress > player.progress) {
        ahead += 1;
      }
    }
    return ahead + 1;
  }

  private getRaceDifficultyLabel(): string {
    return this.raceDifficulty === 'easy'
      ? '初級'
      : this.raceDifficulty === 'hard'
        ? '上級'
        : '中級';
  }

  private pickNextBattlePrompt(): void {
    const pool = this.battleAttackStyle === 'heavy' ? BATTLE_HEAVY_SENTENCES : BATTLE_NORMAL_WORDS;
    this.battlePrompt = pool[Math.floor(Math.random() * pool.length)];
    this.fsm = new RomajiTypingFSM(this.battlePrompt.reading);
  }

  private toggleBattleAttackStyle(target?: 'normal' | 'heavy'): void {
    if (this.battlePhase !== 'normal') return;
    this.battleAttackStyle =
      target ?? (this.battleAttackStyle === 'normal' ? 'heavy' : 'normal');
    this.pickNextBattlePrompt();
    soundManager.playSfx('btn_click');
    this.render();
    this.focusMobileInput();
  }

  private spawnSurvivalEnemy(): void {
    const maxDiff = this.survivalWave === 1 ? 1 : this.survivalWave === 2 ? 2 : 3;
    const pool = SURVIVAL_WORDS.filter((w) => w.difficulty <= maxDiff);
    const q = pool[Math.floor(Math.random() * pool.length)];
    const kindPool: ('slime' | 'bat' | 'goblin')[] =
      this.survivalWave === 1 ? ['slime', 'bat'] : ['slime', 'bat', 'goblin'];
    const kind = kindPool[Math.floor(Math.random() * kindPool.length)];
    const lane = Math.floor(Math.random() * 3);
    const speedPerSec = 0.055 + this.survivalWave * 0.015 + Math.random() * 0.015;

    this.survivalEnemies.push({
      id: this.survivalNextId++,
      question: q,
      xPct: 0.98,
      speedPerSec,
      lane,
      kind,
    });
    this.syncSurvivalCanvas();
  }

  private lockClosestSurvivalEnemy(): void {
    if (this.survivalEnemies.length === 0) {
      this.survivalTargetId = null;
      this.fsm = null;
      this.syncSurvivalCanvas();
      return;
    }
    const closest = [...this.survivalEnemies].sort((a, b) => a.xPct - b.xPct)[0];
    this.survivalTargetId = closest.id;
    this.fsm = new RomajiTypingFSM(closest.question.reading);
    this.syncSurvivalCanvas();
  }

  private revealQuizHint(): void {
    this.quizHintRevealed = true;
    soundManager.playSfx('btn_click');
    this.render();
    this.focusMobileInput();
  }

  private skipQuizQuestion(): void {
    const q = this.quizList[this.quizIdx];
    this.combo = 0;
    this.quizFeedback = `スキップしました（正解：${q.answerDisplay}）`;
    soundManager.playSfx('btn_click');
    this.advanceQuiz();
  }

  private advanceQuiz(): void {
    this.quizIdx += 1;
    if (this.quizIdx >= this.quizList.length) {
      const won = this.quizCorrectCount >= Math.ceil(this.quizList.length * 0.5);
      void this.finishSession(
        won,
        `${this.quizList.length}問中 ${this.quizCorrectCount}問正解！（スコア ${this.score}）`,
        1.0 + this.quizCorrectCount * 0.08,
      );
      return;
    }
    this.quizTimeLeft = 20;
    this.quizHintRevealed = false;
    this.fsm = new RomajiTypingFSM(this.quizList[this.quizIdx].reading);
    this.render();
    this.focusMobileInput();
  }

  private syncRaceCanvas(): void {
    const visuals: RaceRacerVisual[] = this.raceRunners.map((r) => ({
      name: r.name,
      progress: r.progress,
      colorIdx: r.colorIdx,
      isPlayer: r.isPlayer,
    }));
    this.canvas.setRaceState(visuals);
  }

  private syncBattleCanvas(guarding: boolean): void {
    this.canvas.setBattleState({
      monsterId: this.battleMonster.id,
      monsterHpPct: this.battleMonsterHp / this.battleMonster.maxHp,
      heroHpPct: this.battleHeroHp / this.battleHeroMaxHp,
      phase: this.battlePhase,
      guarding,
      monsterWindupPct:
        this.battlePhase === 'defense'
          ? 1
          : Math.min(1, this.battleChargeSec / this.battleMonster.attackIntervalSec),
    });
  }

  private syncSurvivalCanvas(): void {
    const visuals: SurvivalEnemyVisual[] = this.survivalEnemies.map((e) => ({
      id: e.id,
      xPct: e.xPct,
      lane: e.lane,
      kind: e.kind,
      targeted: e.id === this.survivalTargetId,
    }));
    this.canvas.setSurvivalState(visuals);
  }

  private abortRun(): void {
    this.stopTick();
    this.running = false;
    soundManager.playSfx('btn_click');
    this.render();
  }

  private async finishSession(
    won: boolean,
    detailLabel: string,
    rewardMultiplier = 1.0,
  ): Promise<void> {
    this.stopTick();
    this.running = false;
    const mode = this.activeMode ?? 'RACE';
    const durationMs = Math.max(1000, Date.now() - this.sessionStartMs);

    try {
      const res = await apiClient.submitGameCenterSession({
        mode,
        won,
        score: this.score,
        durationMs,
        totalKeystrokes: this.correctKeys + this.missKeys,
        correctKeystrokes: this.correctKeys,
        missKeystrokes: this.missKeys,
        completedWords: this.completedWords,
        maxCombo: this.maxCombo,
        weakKeys: this.weakKeys,
        detailLabel,
        rewardMultiplier,
      });
      this.result = res;
      await this.cb.onProfileUpdated();
      if (res.leveledUp) {
        soundManager.playSfx('level_up');
      } else if (won) {
        soundManager.playSfx('combo_up');
      }
    } catch {
      // Ignore fallback errors
    }

    this.render();
  }

  // ==================== LIVE DOM UPDATES ====================
  private updateLiveHud(): void {
    if (!this.running || !this.fsm) return;
    const d = this.fsm.getDisplayState();
    const total = this.correctKeys + this.missKeys;
    const acc = total > 0 ? ((this.correctKeys / total) * 100).toFixed(1) : '100.0';

    const elCpm = this.overlay.querySelector('#gc-cpm');
    const elAcc = this.overlay.querySelector('#gc-acc');
    const elCombo = this.overlay.querySelector('#gc-combo');
    if (elCpm) elCpm.textContent = String(this.computeLiveCpm());
    if (elAcc) elAcc.textContent = `${acc}%`;
    if (elCombo) elCombo.textContent = String(this.combo);

    const elKana = this.overlay.querySelector('#gc-kana');
    const elRomaji = this.overlay.querySelector('#gc-romaji');
    const maskQuiz = this.activeMode === 'QUIZ' && !this.quizHintRevealed;

    if (elKana) {
      const remKana = maskQuiz ? '●'.repeat(d.remainingKana.length) : d.remainingKana;
      elKana.innerHTML = `<span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(remKana)}</span>`;
    }
    if (elRomaji) {
      if (maskQuiz) {
        const maskedRem = '•'.repeat(Math.max(0, d.remainingRomaji.length));
        elRomaji.innerHTML = `<span class="romaji-done">${escapeHtml(d.typedRomaji)}</span><span class="romaji-todo">${escapeHtml(maskedRem)}</span>`;
      } else {
        const nextChar = d.remainingRomaji.slice(0, 1);
        const rest = d.remainingRomaji.slice(1);
        elRomaji.innerHTML = `<span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${
          nextChar ? `<span class="romaji-next">${escapeHtml(nextChar)}</span>` : ''
        }<span class="romaji-todo">${escapeHtml(rest)}</span>`;
      }
    }

    if (this.activeMode === 'RACE') {
      const elPrompt = this.overlay.querySelector('#gc-prompt-jp');
      const curQ = this.racePrompts[this.raceWordIdx % this.racePrompts.length];
      if (elPrompt && curQ) elPrompt.textContent = curQ.display;
      const elPlace = this.overlay.querySelector('#gc-race-place');
      if (elPlace) elPlace.textContent = `${this.getPlayerRaceRank()}位 / 4`;
      for (const r of this.raceRunners) {
        const bar = this.overlay.querySelector<HTMLElement>(`#race-bar-${r.id}`);
        if (bar) bar.style.width = `${Math.round(r.progress * 100)}%`;
      }
    } else if (this.activeMode === 'BATTLE') {
      const chargeBar = this.overlay.querySelector<HTMLElement>('#battle-charge-fill');
      if (chargeBar) {
        const pct =
          this.battlePhase === 'defense'
            ? Math.round((this.battleDefenseLeftSec / this.battleMonster.defenseWindowSec) * 100)
            : Math.round((this.battleChargeSec / this.battleMonster.attackIntervalSec) * 100);
        chargeBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      }
      const elDefSec = this.overlay.querySelector('#battle-def-sec');
      if (elDefSec) elDefSec.textContent = `${this.battleDefenseLeftSec.toFixed(1)}秒`;
    } else if (this.activeMode === 'SURVIVAL') {
      const elTime = this.overlay.querySelector('#gc-surv-time');
      const elWave = this.overlay.querySelector('#gc-surv-wave');
      const elKills = this.overlay.querySelector('#gc-surv-kills');
      if (elTime) elTime.textContent = `${Math.ceil(this.survivalTimeLeft)}秒`;
      if (elWave) elWave.textContent = `WAVE ${this.survivalWave}`;
      if (elKills) elKills.textContent = `${this.completedWords}体`;
    } else if (this.activeMode === 'QUIZ') {
      const elTime = this.overlay.querySelector('#gc-quiz-time');
      if (elTime) elTime.textContent = `${Math.ceil(this.quizTimeLeft)}秒`;
    }
  }

  // ==================== RENDERING ====================
  public render(): void {
    const profile: UserProfile | undefined = apiClient.getActiveUser()?.profile;

    if (!this.activeMode) {
      this.renderHub(profile);
      return;
    }

    const modeTitles: Record<GameCenterMode, string> = {
      RACE: '🏁 タイピングレース',
      BATTLE: '🔥 タイピングバトル',
      SURVIVAL: '🛡 ワードサバイバル',
      QUIZ: '❓ タイピングクイズ',
    };

    const total = this.correctKeys + this.missKeys;
    const accStr = total > 0 ? `${((this.correctKeys / total) * 100).toFixed(1)}%` : '100.0%';

    let bodyHtml = '';
    if (this.result) {
      bodyHtml = this.renderResultCard(this.result);
    } else if (!this.running) {
      bodyHtml = this.renderModePreStart(this.activeMode);
    } else {
      bodyHtml = this.renderActiveGame(this.activeMode);
    }

    this.overlay.innerHTML = `
      <div class="dojo-shell">
        <header class="rpg-panel dojo-topbar interactive">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <button class="rpg-btn rpg-btn-secondary" id="gc-btn-hub" style="min-height:34px; padding:5px 10px; font-size:12px;">
              ◀ ゲーム一覧
            </button>
            <button class="rpg-btn rpg-btn-secondary" id="gc-btn-lobby" style="min-height:34px; padding:5px 10px; font-size:12px;">
              🏘 街へ戻る
            </button>
            <span class="pixel-title" style="font-size:15px; color:#fde047;">${modeTitles[this.activeMode]}</span>
          </div>
          <div class="dojo-metrics">
            <div class="metric-chip">速度 <strong id="gc-cpm">${this.computeLiveCpm()}</strong></div>
            <div class="metric-chip">正確率 <strong id="gc-acc" style="color:#4ade80;">${accStr}</strong></div>
            <div class="metric-chip">コンボ <strong id="gc-combo" style="color:#38bdf8;">${this.combo}</strong></div>
            <button class="rpg-btn rpg-btn-secondary" id="gc-btn-mute" style="min-height:32px; padding:4px 10px; font-size:12px;">
              ${soundManager.isMuted() ? '🔇' : '🔊'}
            </button>
          </div>
        </header>
        ${bodyHtml}
      </div>
    `;

    this.bindModeEvents();
  }

  private renderHub(profile?: UserProfile): void {
    this.overlay.innerHTML = `
      <div class="dojo-shell" style="max-width:1040px;">
        <header class="rpg-panel dojo-topbar interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-secondary" id="gc-btn-lobby" style="min-height:34px; padding:5px 12px; font-size:12px;">
              ◀ はじまりの街へ戻る
            </button>
            <span class="pixel-title" style="font-size:17px; color:#fde047;">🎮 PHASE 2 : GAME CENTER</span>
          </div>
          <div class="dojo-metrics">
            <div class="metric-chip">⚔ バトル熟練度 <strong style="color:#fb7185;">${profile?.battleMastery ?? 0}</strong></div>
            <div class="metric-chip">🎉 パーティー熟練度 <strong style="color:#38bdf8;">${profile?.partyMastery ?? 0}</strong></div>
            <button class="rpg-btn rpg-btn-secondary" id="gc-btn-mute" style="min-height:32px; padding:4px 10px; font-size:12px;">
              ${soundManager.isMuted() ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        <div class="rpg-panel interactive gc-hub-card">
          <div style="text-align:center; margin-bottom:14px;">
            <h2 class="pixel-title" style="font-size:22px; color:#fde047; margin-bottom:4px;">ゲームセンターへようこそ！</h2>
            <p style="font-size:13px; color:#cbd5e1;">
              4つのタイピングゲームで経験値・コイン・熟練度をゲットしよう！（すべて柔軟ローマ字入力対応）
            </p>
          </div>

          <div class="gc-grid">
            <button class="gc-mode-tile interactive" data-gc-mode="RACE">
              <div class="gc-tile-head">
                <span class="gc-tile-icon">🏁</span>
                <span class="mode-badge-play">PLAY</span>
              </div>
              <div class="gc-tile-title">タイピングレース</div>
              <div class="gc-tile-sub">Typing Race</div>
              <div class="gc-tile-desc">ライバル3人（AI）とタイピング速度で白熱レース！2位以内で勝利ボーナス！</div>
            </button>

            <button class="gc-mode-tile interactive" data-gc-mode="BATTLE">
              <div class="gc-tile-head">
                <span class="gc-tile-icon">🔥</span>
                <span class="mode-badge-play">PLAY</span>
              </div>
              <div class="gc-tile-title">タイピングバトル</div>
              <div class="gc-tile-sub">Typing Battle</div>
              <div class="gc-tile-desc">単語で通常攻撃・長文で強攻撃！ノーミスコンボと防御入力でボスを討伐せよ！</div>
            </button>

            <button class="gc-mode-tile interactive" data-gc-mode="SURVIVAL">
              <div class="gc-tile-head">
                <span class="gc-tile-icon">🛡</span>
                <span class="mode-badge-play">PLAY</span>
              </div>
              <div class="gc-tile-title">ワードサバイバル</div>
              <div class="gc-tile-sub">Word Survival</div>
              <div class="gc-tile-desc">60秒間、迫りくるモンスターのワードを次々と打ち落として城壁を防衛！</div>
            </button>

            <button class="gc-mode-tile interactive" data-gc-mode="QUIZ">
              <div class="gc-tile-head">
                <span class="gc-tile-icon">❓</span>
                <span class="mode-badge-play">PLAY</span>
              </div>
              <div class="gc-tile-title">タイピングクイズ</div>
              <div class="gc-tile-sub">Typing Quiz</div>
              <div class="gc-tile-desc">クイズの問題文を読んで答えをローマ字で入力！ひらめきと速さで高得点を狙え！</div>
            </button>
          </div>
        </div>
      </div>
    `;

    this.overlay.querySelector('#gc-btn-lobby')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.dispose();
      this.cb.onExitToLobby();
    });
    this.overlay.querySelector('#gc-btn-mute')?.addEventListener('click', () => {
      soundManager.toggleMute();
      this.render();
    });
    this.overlay.querySelectorAll<HTMLButtonElement>('[data-gc-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        const m = btn.dataset.gcMode as GameCenterMode;
        this.activeMode = m;
        this.running = false;
        this.result = null;
        this.applySceneForMode();
        this.render();
      });
    });
  }

  private renderModePreStart(mode: GameCenterMode): string {
    if (mode === 'RACE') {
      return `
        <div class="rpg-panel typing-stage-card interactive" style="margin-top:8px;">
          <h2 class="pixel-title" style="font-size:20px; color:#fde047; margin-bottom:6px;">🏁 タイピングレース</h2>
          <p style="font-size:13px; color:#cbd5e1; margin-bottom:12px;">
            8問のワードを誰よりも速く入力してゴールを目指そう！ライバルの強さを選んでスタート！
          </p>
          <div class="submode-bar">
            <button class="rpg-btn ${this.raceDifficulty === 'easy' ? 'rpg-btn-emerald' : 'rpg-btn-secondary'}" data-race-diff="easy">初級（ゆっくり）</button>
            <button class="rpg-btn ${this.raceDifficulty === 'normal' ? 'rpg-btn-sky' : 'rpg-btn-secondary'}" data-race-diff="normal">中級（標準）</button>
            <button class="rpg-btn ${this.raceDifficulty === 'hard' ? 'rpg-btn-danger' : 'rpg-btn-secondary'}" data-race-diff="hard">上級（高速ライバル）</button>
          </div>
          <button class="rpg-btn" id="gc-btn-start" style="font-size:16px; min-width:220px;">🏁 レーススタート！</button>
        </div>
      `;
    }

    if (mode === 'BATTLE') {
      return `
        <div class="rpg-panel typing-stage-card interactive" style="margin-top:8px;">
          <h2 class="pixel-title" style="font-size:20px; color:#fde047; margin-bottom:6px;">🔥 タイピングバトル</h2>
          <p style="font-size:13px; color:#cbd5e1; margin-bottom:12px;">
            <strong>通常攻撃（単語）</strong>と<strong>強攻撃（長文）</strong>を使い分け、敵の攻撃時は<strong>防御ワード</strong>でガード！
          </p>
          <div class="submode-bar">
            ${BATTLE_MONSTERS.map(
              (m) => `
              <button class="rpg-btn ${this.battleMonster.id === m.id ? 'rpg-btn-danger' : 'rpg-btn-secondary'}" data-battle-mon="${m.id}">
                ${escapeHtml(m.name)}（${m.difficultyLabel} / HP ${m.maxHp}）
              </button>
            `,
            ).join('')}
          </div>
          <button class="rpg-btn" id="gc-btn-start" style="font-size:16px; min-width:220px;">⚔ バトル開始！</button>
        </div>
      `;
    }

    if (mode === 'SURVIVAL') {
      return `
        <div class="rpg-panel typing-stage-card interactive" style="margin-top:8px;">
          <h2 class="pixel-title" style="font-size:20px; color:#fde047; margin-bottom:6px;">🛡 ワードサバイバル</h2>
          <p style="font-size:13px; color:#cbd5e1; margin-bottom:14px;">
            右から迫りくるモンスターのワードを次々と打ち落として、<strong>60秒間</strong>城壁を守り抜け！（ライフ ♥♥♥）
          </p>
          <button class="rpg-btn rpg-btn-emerald" id="gc-btn-start" style="font-size:16px; min-width:220px;">🛡 防衛スタート！</button>
        </div>
      `;
    }

    return `
      <div class="rpg-panel typing-stage-card interactive" style="margin-top:8px;">
        <h2 class="pixel-title" style="font-size:20px; color:#fde047; margin-bottom:6px;">❓ タイピングクイズ</h2>
        <p style="font-size:13px; color:#cbd5e1; margin-bottom:14px;">
          クイズの問題文を読んで、答えをローマ字でタイピングしよう！（全${this.quizTotal}問・制限時間20秒／ヒント機能あり）
        </p>
        <button class="rpg-btn rpg-btn-sky" id="gc-btn-start" style="font-size:16px; min-width:220px;">❓ クイズスタート！</button>
      </div>
    `;
  }

  private renderActiveGame(mode: GameCenterMode): string {
    if (!this.fsm) return '';
    const d = this.fsm.getDisplayState();
    const maskQuiz = mode === 'QUIZ' && !this.quizHintRevealed;
    const nextChar = d.remainingRomaji.slice(0, 1);
    const restRomaji = d.remainingRomaji.slice(1);

    const kanaHtml = maskQuiz
      ? `<span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml('●'.repeat(d.remainingKana.length))}</span>`
      : `<span class="kana-done">${escapeHtml(d.typedKana)}</span><span class="kana-todo">${escapeHtml(d.remainingKana)}</span>`;

    const romajiHtml = maskQuiz
      ? `<span class="romaji-done">${escapeHtml(d.typedRomaji)}</span><span class="romaji-todo">${escapeHtml('•'.repeat(d.remainingRomaji.length))}</span>`
      : `<span class="romaji-done">${escapeHtml(d.typedRomaji)}</span>${
          nextChar ? `<span class="romaji-next">${escapeHtml(nextChar)}</span>` : ''
        }<span class="romaji-todo">${escapeHtml(restRomaji)}</span>`;

    if (mode === 'RACE') {
      const q = this.racePrompts[this.raceWordIdx % this.racePrompts.length];
      return `
        <div class="rpg-panel typing-stage-card interactive gc-compact-stage">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:12px;">
            <span>現在順位: <strong id="gc-race-place" style="color:#fde047; font-size:14px;">${this.getPlayerRaceRank()}位 / 4</strong></span>
            <span>ワード ${this.raceWordIdx + 1} / ${this.raceTargetWords}</span>
          </div>
          <div class="gc-race-bars">
            ${this.raceRunners
              .map(
                (r) => `
              <div class="gc-race-row">
                <span class="gc-race-name ${r.isPlayer ? 'is-player' : ''}">${r.isPlayer ? '★' : ''}${escapeHtml(r.name)}</span>
                <div class="gc-bar-track"><div id="race-bar-${r.id}" class="gc-bar-fill ${r.isPlayer ? 'bar-gold' : 'bar-sky'}" style="width:${Math.round(r.progress * 100)}%"></div></div>
              </div>
            `,
              )
              .join('')}
          </div>
          <div class="prompt-display-jp" id="gc-prompt-jp" style="font-size:clamp(18px,2.8vw,26px);">${escapeHtml(q.display)}</div>
          <div class="prompt-kana" id="gc-kana" style="margin-bottom:6px;">${kanaHtml}</div>
          <div class="romaji-box" id="gc-romaji" style="min-height:48px; padding:8px 12px; font-size:clamp(17px,2.5vw,24px);">${romajiHtml}</div>
          ${this.renderMobileControlsRow()}
        </div>
      `;
    }

    if (mode === 'BATTLE') {
      const isDef = this.battlePhase === 'defense';
      const heroHpPct = Math.round((this.battleHeroHp / this.battleHeroMaxHp) * 100);
      const monHpPct = Math.round((this.battleMonsterHp / this.battleMonster.maxHp) * 100);
      const chargePct = isDef
        ? Math.round((this.battleDefenseLeftSec / this.battleMonster.defenseWindowSec) * 100)
        : Math.round((this.battleChargeSec / this.battleMonster.attackIntervalSec) * 100);
      const comboMult = Math.min(2.0, 1 + Math.floor(this.combo / 10) * 0.15).toFixed(1);

      return `
        <div class="rpg-panel typing-stage-card interactive gc-compact-stage ${isDef ? 'gc-defense-alert' : ''}">
          <div class="gc-battle-hud">
            <div class="gc-hp-box">
              <div class="gc-hp-label">🧙 あなた <span>HP ${this.battleHeroHp}/${this.battleHeroMaxHp} (倍率 x${comboMult})</span></div>
              <div class="gc-bar-track"><div class="gc-bar-fill bar-emerald" style="width:${heroHpPct}%"></div></div>
            </div>
            <div class="gc-hp-box">
              <div class="gc-hp-label">👹 ${escapeHtml(this.battleMonster.name)} <span>HP ${this.battleMonsterHp}/${this.battleMonster.maxHp}</span></div>
              <div class="gc-bar-track"><div class="gc-bar-fill bar-rose" style="width:${monHpPct}%"></div></div>
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px; font-size:12px;">
            <span style="color:${isDef ? '#fda4af' : '#fbbf24'}; font-weight:700; white-space:nowrap;">
              ${isDef ? `🛡 防御残り <strong id="battle-def-sec">${this.battleDefenseLeftSec.toFixed(1)}秒</strong>` : '⚡ 敵の攻撃ゲージ'}
            </span>
            <div class="gc-bar-track" style="flex:1;"><div id="battle-charge-fill" class="gc-bar-fill ${isDef ? 'bar-rose' : 'bar-gold'}" style="width:${chargePct}%"></div></div>
            ${
              !isDef
                ? `
              <button class="chip-btn ${this.battleAttackStyle === 'normal' ? 'chip-active' : ''}" id="gc-atk-normal">単語(通常)</button>
              <button class="chip-btn ${this.battleAttackStyle === 'heavy' ? 'chip-active' : ''}" id="gc-atk-heavy">長文(強攻撃)</button>
            `
                : ''
            }
          </div>

          <div style="font-size:12px; color:${isDef ? '#fecdd3' : '#7dd3fc'}; margin-bottom:4px; font-weight:700;">
            ${escapeHtml(this.battleFeedback)}
          </div>
          <div class="prompt-display-jp" style="font-size:clamp(18px,2.8vw,26px);">
            ${isDef ? '🛡 ' : this.battleAttackStyle === 'heavy' ? '⚡ ' : '⚔ '}${escapeHtml(this.battlePrompt.display)}
          </div>
          <div class="prompt-kana" id="gc-kana" style="margin-bottom:6px;">${kanaHtml}</div>
          <div class="romaji-box" id="gc-romaji" style="min-height:48px; padding:8px 12px; font-size:clamp(17px,2.5vw,24px);">${romajiHtml}</div>
          ${this.renderMobileControlsRow('Tabで通常/強攻撃切替')}
        </div>
      `;
    }

    if (mode === 'SURVIVAL') {
      const target = this.survivalEnemies.find((e) => e.id === this.survivalTargetId);
      const hearts = '♥'.repeat(this.survivalHearts) + '♡'.repeat(this.survivalMaxHearts - this.survivalHearts);
      return `
        <div class="rpg-panel typing-stage-card interactive gc-compact-stage">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px; font-size:13px;">
            <span>残り時間 <strong id="gc-surv-time" style="color:#fde047;">${Math.ceil(this.survivalTimeLeft)}秒</strong></span>
            <span style="color:#fb7185; font-size:16px; letter-spacing:2px;">${hearts}</span>
            <span><strong id="gc-surv-wave" style="color:#38bdf8;">WAVE ${this.survivalWave}</strong> ／ 撃破 <strong id="gc-surv-kills" style="color:#4ade80;">${this.completedWords}体</strong></span>
          </div>
          <div style="display:flex; justify-content:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
            ${this.survivalEnemies
              .map(
                (e) =>
                  `<span class="chip-btn ${e.id === this.survivalTargetId ? 'chip-active' : ''}">${e.id === this.survivalTargetId ? '🎯 ' : ''}${escapeHtml(e.question.display)}</span>`,
              )
              .join('')}
          </div>
          <div class="prompt-display-jp" style="font-size:clamp(20px,3vw,28px);">
            🎯 ${escapeHtml(target?.question.display ?? '...')}
          </div>
          <div class="prompt-kana" id="gc-kana" style="margin-bottom:6px;">${kanaHtml}</div>
          <div class="romaji-box" id="gc-romaji" style="min-height:48px; padding:8px 12px; font-size:clamp(18px,2.6vw,26px);">${romajiHtml}</div>
          ${this.renderMobileControlsRow()}
        </div>
      `;
    }

    // QUIZ
    const q = this.quizList[this.quizIdx];
    return `
      <div class="rpg-panel typing-stage-card interactive gc-compact-stage">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:12px;">
          <span><span class="event-badge">${escapeHtml(q.category)}</span> 第 <strong>${this.quizIdx + 1} / ${this.quizList.length}</strong> 問</span>
          <span>正解: <strong style="color:#4ade80;">${this.quizCorrectCount}</strong> ／ 残り <strong id="gc-quiz-time" style="color:#fde047;">${Math.ceil(this.quizTimeLeft)}秒</strong></span>
        </div>
        ${
          this.quizFeedback
            ? `<div style="font-size:12px; color:#4ade80; margin-bottom:4px; font-weight:700;">${escapeHtml(this.quizFeedback)}</div>`
            : ''
        }
        <div class="prompt-display-jp" style="font-size:clamp(17px,2.5vw,23px); margin-bottom:6px;">
          Q. ${escapeHtml(q.question)}
        </div>
        <div style="font-size:13px; color:#fde047; margin-bottom:6px;">
          ヒント: ${escapeHtml(q.hint)} ${this.quizHintRevealed ? `（答え: ${escapeHtml(q.answerDisplay)}）` : ''}
        </div>
        <div class="prompt-kana" id="gc-kana" style="margin-bottom:6px;">${kanaHtml}</div>
        <div class="romaji-box" id="gc-romaji" style="min-height:48px; padding:8px 12px; font-size:clamp(18px,2.6vw,26px);">${romajiHtml}</div>
        <div style="margin-top:8px; display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
          ${
            !this.quizHintRevealed
              ? `<button class="rpg-btn rpg-btn-sky" id="gc-btn-hint" style="min-height:34px; font-size:12px;">💡 答えのローマ字を表示 (Tab)</button>`
              : ''
          }
          <button class="rpg-btn rpg-btn-secondary" id="gc-btn-skip" style="min-height:34px; font-size:12px;">⏭ スキップ</button>
          <button class="rpg-btn rpg-btn-danger" id="gc-btn-abort" style="min-height:34px; font-size:12px;">中断する</button>
        </div>
        <input id="gc-mobile-input" class="sr-only-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
      </div>
    `;
  }

  private renderMobileControlsRow(extraTip = ''): string {
    return `
      <input id="gc-mobile-input" class="sr-only-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
      <div style="margin-top:8px; display:flex; justify-content:center; align-items:center; gap:8px; flex-wrap:wrap;">
        ${extraTip ? `<span style="font-size:11px; color:#94a3b8;">${escapeHtml(extraTip)}</span>` : ''}
        <button class="rpg-btn rpg-btn-secondary" id="gc-btn-focus" style="min-height:32px; padding:4px 10px; font-size:12px;">⌨ 入力フォーカス</button>
        <button class="rpg-btn rpg-btn-danger" id="gc-btn-abort" style="min-height:32px; padding:4px 10px; font-size:12px;">中断する</button>
      </div>
    `;
  }

  private renderResultCard(r: GameCenterResult): string {
    const masteryLabel = r.masteryType === 'battle' ? 'バトル熟練度' : 'パーティー熟練度';
    return `
      <div class="rpg-panel typing-stage-card interactive" style="margin-top:8px;">
        <div style="font-size:13px; color:${r.won ? '#4ade80' : '#fbbf24'}; font-weight:700; margin-bottom:4px;">
          ${r.won ? '🎉 CLEAR!!' : '✨ FINISH!'} — ${escapeHtml(r.detailLabel)}
        </div>
        <h2 class="pixel-title" style="font-size:30px; color:#fde047; margin-bottom:10px;">RANK ${r.rank}</h2>
        ${
          r.leveledUp
            ? `<div style="background:rgba(250,204,21,0.2); border:2px solid #fde047; border-radius:6px; padding:6px; margin-bottom:10px; font-weight:700; color:#fef08a;">🎉 LEVEL UP! Lv.${r.newLevel} になりました！</div>`
            : ''
        }
        <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; margin-bottom:12px;">
          <div class="metric-chip">速度<br/><strong>${r.cpm}</strong> <span style="font-size:11px;">文字/分</span></div>
          <div class="metric-chip">正確率<br/><strong style="color:#4ade80;">${r.accuracy}%</strong></div>
          <div class="metric-chip">最大コンボ<br/><strong style="color:#38bdf8;">${r.maxCombo}</strong></div>
          <div class="metric-chip">報酬<br/><strong style="color:#fde047;">+${r.expGained}EXP / +${r.coinsGained}🪙</strong></div>
        </div>
        <div style="font-size:13px; color:#bae6fd; margin-bottom:14px;">
          🏅 <strong>${masteryLabel} +${r.masteryGained}</strong> アップ！
        </div>
        <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
          <button class="rpg-btn rpg-btn-emerald" id="gc-btn-retry">⚔ もう一回遊ぶ</button>
          <button class="rpg-btn rpg-btn-sky" id="gc-btn-hub-res">🎮 ゲームセンターへ</button>
          <button class="rpg-btn rpg-btn-secondary" id="gc-btn-lobby-res">🏘 はじまりの街へ戻る</button>
        </div>
      </div>
    `;
  }

  private bindModeEvents(): void {
    this.overlay.querySelector('#gc-btn-hub')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.open(null);
    });
    this.overlay.querySelector('#gc-btn-hub-res')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.open(null);
    });
    this.overlay.querySelector('#gc-btn-lobby')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.dispose();
      this.cb.onExitToLobby();
    });
    this.overlay.querySelector('#gc-btn-lobby-res')?.addEventListener('click', () => {
      soundManager.playSfx('btn_click');
      this.dispose();
      this.cb.onExitToLobby();
    });
    this.overlay.querySelector('#gc-btn-mute')?.addEventListener('click', () => {
      soundManager.toggleMute();
      this.render();
    });
    this.overlay.querySelector('#gc-btn-abort')?.addEventListener('click', () => {
      this.abortRun();
    });

    const startCurrentMode = () => {
      if (this.activeMode === 'RACE') this.startRace();
      else if (this.activeMode === 'BATTLE') this.startBattle();
      else if (this.activeMode === 'SURVIVAL') this.startSurvival();
      else if (this.activeMode === 'QUIZ') this.startQuiz();
    };
    this.overlay.querySelector('#gc-btn-start')?.addEventListener('click', startCurrentMode);
    this.overlay.querySelector('#gc-btn-retry')?.addEventListener('click', startCurrentMode);

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-race-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        this.raceDifficulty = (btn.dataset.raceDiff as RaceDifficulty) || 'normal';
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-battle-mon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playSfx('btn_click');
        const found = BATTLE_MONSTERS.find((m) => m.id === btn.dataset.battleMon);
        if (found) {
          this.battleMonster = found;
          this.applySceneForMode();
          this.render();
        }
      });
    });

    this.overlay.querySelector('#gc-atk-normal')?.addEventListener('click', () => {
      this.toggleBattleAttackStyle('normal');
    });
    this.overlay.querySelector('#gc-atk-heavy')?.addEventListener('click', () => {
      this.toggleBattleAttackStyle('heavy');
    });
    this.overlay.querySelector('#gc-btn-hint')?.addEventListener('click', () => {
      this.revealQuizHint();
    });
    this.overlay.querySelector('#gc-btn-skip')?.addEventListener('click', () => {
      this.skipQuizQuestion();
    });

    const hidden = this.overlay.querySelector<HTMLInputElement>('#gc-mobile-input');
    this.overlay.querySelector('#gc-btn-focus')?.addEventListener('click', () => {
      hidden?.focus();
    });
    hidden?.addEventListener('input', () => {
      const val = hidden.value;
      hidden.value = '';
      for (const ch of val) {
        if (/^[a-zA-Z0-9\-,.!? ]$/.test(ch)) {
          this.processTypingChar(ch.toLowerCase());
        }
      }
    });
  }
}
