import { TITLE_EFFECTS } from '../../../shared/constants/evolution.js';
import {
  renderBattleScene,
  renderDojoScene,
  renderQuizScene,
  renderRaceScene,
  renderSurvivalScene,
  renderTownScene,
} from './pixelScenes.js';
import { getPixelSpriteAtlas, type BakedSprite, type PixelSpriteAtlas } from './pixelSprites.js';

export type CanvasSceneMode = 'town' | 'dojo' | 'race' | 'battle' | 'survival' | 'quiz';

export interface RaceRacerVisual {
  name: string;
  progress: number; // 0..1
  colorIdx: number; // 0..3
  isPlayer: boolean;
}

export interface BattleVisualState {
  monsterId: 'goblin' | 'golem' | 'dragon';
  monsterHpPct: number;
  enemies?: {role:string;hpPct:number;targeted:boolean}[];
  heroHpPct: number;
  phase: 'normal' | 'defense';
  guarding: boolean;
  monsterWindupPct: number;
}

export interface SurvivalEnemyVisual {
  id: number;
  xPct: number; // 1.0 (right edge) -> 0.0 (reached hero)
  lane: number; // 0, 1, 2
  kind: 'slime' | 'bat' | 'goblin';
  targeted: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  shape: 'pixel' | 'star' | 'spark';
  gravity: number;
  drag: number;
  twinkle?: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  text: string;
  subText?: string;
  color: string;
  strokeColor: string;
  baseSize: number;
  popScale: number;
  life: number;
  maxLife: number;
}

interface MagicBolt {
  x: number;
  y: number;
  tx: number;
  ty: number;
  progress: number;
  speed: number;
  arcHeight: number;
  color: string;
  coreColor: string;
  size: number;
  kind: 'key' | 'heavy';
  trailAccum: number;
  onImpact?: () => void;
}

interface ShockwaveRing {
  x: number;
  y: number;
  rx: number;
  ry: number;
  maxRx: number;
  maxRy: number;
  life: number;
  maxLife: number;
  color: string;
  thickness: number;
}

interface SlashEffect {
  x: number;
  y: number;
  length: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
}

interface MagicCircleEffect {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  accentColor: string;
  kind: 'cast' | 'impact';
  hasBeam: boolean;
}

/**
 * 16-bit Retro RPG Animated Background & Character Canvas.
 * Renders hand-crafted pixel art onto a crisp low-resolution virtual framebuffer
 * using strictly integer sprite scales (1x or 2x) to guarantee zero mixel distortion.
 */
export class WorldCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private buffer: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private bufW = 384;
  private bufH = 216;

  private atlas: PixelSpriteAtlas;
  private whiteSpriteCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private mode: CanvasSceneMode = 'town';
  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private paused = false;

  private particles: SparkParticle[] = [];
  private floats: FloatingText[] = [];
  private bolts: MagicBolt[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private slashes: SlashEffect[] = [];
  private magicCircles: MagicCircleEffect[] = [];

  private heroAttackTimer = 0;
  private heroGuardTimer = 0;
  private heroHurtTimer = 0;
  private dummyShakeTimer = 0;
  private enemyFlashTimer = 0;
  private enemyFlashDuration = 0.16;
  private missFlashTimer = 0;
  private screenFlashTimer = 0;
  private screenFlashDuration = 0.14;
  private screenFlashColor = '#ffffff';
  private screenFlashAlpha = 0.22;
  private shakeTime = 0;
  private shakeDuration = 0.001;
  private shakeIntensity = 0;
  private hitStopTimer = 0;
  private heroWalkPhase = 0;
  private townHeroYRatio = 0.90;

  // Phase 2 mode visual states
  private raceRacers: RaceRacerVisual[] = [];
  private battleVisual: BattleVisualState = {
    monsterId: 'goblin',
    monsterHpPct: 1,
    heroHpPct: 1,
    phase: 'normal',
    guarding: false,
    monsterWindupPct: 0,
  };
  private survivalEnemies: SurvivalEnemyVisual[] = [];

  private resizeHandler: () => void;
  private sceneCache = document.createElement('canvas');
  private sceneCacheKey='';
  private sceneCacheTime=-1;
  private lastHitFx=0;
  private effectsEnabled=true;
  private clearUntil=0;
  private clearCancel:(()=>void)|null=null;
  public cancelClearCinematic():void{this.clearCancel?.();}
  public playClearCinematic(label='CLEAR!'):Promise<void>{
    if(this.paused||!this.effectsEnabled||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();
    this.cancelClearCinematic();this.clearUntil=performance.now()+900;
    this.triggerWordClear(label);const layer=document.createElement('div');layer.className='clear-cinematic';layer.setAttribute('role','status');
    const content=document.createElement('div');content.className='clear-cinematic-title';const title=document.createElement('strong');title.textContent=label;const caption=document.createElement('small');caption.textContent='COMPLETE';content.append(title,caption);layer.append(content);document.body.append(layer);
    return new Promise<void>(resolve=>{let timer=0;const finish=()=>{window.clearTimeout(timer);layer.remove();this.clearUntil=0;this.clearCancel=null;resolve();};this.clearCancel=finish;timer=window.setTimeout(finish,900);});
  }
  private skinColor='#38bdf8';
  private equippedPet='slime_mint';
  private nukoImage:HTMLImageElement|null=null;
  private developerEffect=false;
  private titleEffect='';
  private tintedHeroes=new WeakMap<HTMLCanvasElement,BakedSprite>();
  public setEffects(enabled:boolean):void {this.effectsEnabled=enabled;if(!enabled)this.cancelClearCinematic();}
  public setCosmetics(color:string,pet:string,title:string):void {if(this.skinColor!==color){this.skinColor=color;this.tintedHeroes=new WeakMap();}this.equippedPet=pet;if(pet==='pet_nuko'&&!this.nukoImage){this.nukoImage=new Image();this.nukoImage.src='/assets/pets/nuko.png';}this.titleEffect=title;this.developerEffect=title==='title_developer_auth'||title==='title_developer_noauth';}
  private heroSkin(sprite:BakedSprite):BakedSprite {if(this.skinColor==='#38bdf8')return sprite;const old=this.tintedHeroes.get(sprite.canvas);if(old)return old;const c=document.createElement('canvas');c.width=sprite.width;c.height=sprite.height;const ctx=c.getContext('2d')!;ctx.drawImage(sprite.canvas,0,0);const im=ctx.getImageData(0,0,c.width,c.height);const rgb=this.skinColor.slice(1).match(/../g)?.map(x=>parseInt(x,16))??[56,189,248];for(let i=0;i<im.data.length;i+=4){const [r,g,b]=[im.data[i],im.data[i+1],im.data[i+2]];if(im.data[i+3]&&b>r*1.2&&b>g*1.04&&b>70){const shade=Math.max(.25,b/255);for(let j=0;j<3;j++)im.data[i+j]=Math.round(rgb[j]*shade);}}ctx.putImageData(im,0,0);const result={...sprite,canvas:c};this.tintedHeroes.set(sprite.canvas,result);return result;}
  private drawDeveloperEffect(ctx:CanvasRenderingContext2D,x:number,y:number,scale:number):void {if(!this.developerEffect||!this.effectsEnabled||matchMedia('(prefers-reduced-motion: reduce)').matches)return;ctx.save();ctx.font='bold 7px monospace';ctx.textAlign='center';for(let i=0;i<10;i++){const side=i%2===0?-1:1;const t=(this.elapsed*.38+i*.173)%1;const px=Math.round(x+side*(13*scale+((i%3)*5))+Math.sin(t*6.28+i)*2);const py=Math.round(y-3-t*40*scale);ctx.globalAlpha=.65*Math.sin(t*Math.PI);ctx.lineWidth=2;ctx.strokeStyle='#08120c';const digit=i%3===0?'0':'1';ctx.strokeText(digit,px,py);ctx.fillStyle=i%4===0?'#143620':'#75b98b';ctx.fillText(digit,px,py);}ctx.restore();}
  private drawHero(ctx:CanvasRenderingContext2D,sprite:BakedSprite,x:number,y:number,scale:1|2,flip:boolean):void {this.drawDeveloperEffect(ctx,x,y,scale);const fx=TITLE_EFFECTS[this.titleEffect];if(fx&&this.effectsEnabled&&!matchMedia('(prefers-reduced-motion: reduce)').matches){ctx.save();ctx.fillStyle=fx.color;ctx.font='8px monospace';for(let i=0;i<5;i++){const a=this.elapsed*.7+i*1.256;ctx.globalAlpha=.7;ctx.fillText(fx.glyph,x+Math.cos(a)*20*scale,y-15*scale+Math.sin(a)*10*scale);}ctx.restore();}this.drawSprite(ctx,this.heroSkin(sprite),x,y,scale,flip);}
  private drawCat(ctx:CanvasRenderingContext2D,x:number,y:number,nuko:boolean):void {x=Math.round(x);y=Math.round(y);ctx.fillStyle='#403c43';ctx.fillRect(x-6,y-8,12,7);ctx.fillRect(x-6,y-12,3,5);ctx.fillRect(x+3,y-12,3,5);ctx.fillStyle='#f2e9d8';ctx.fillRect(x-5,y-7,10,5);ctx.fillRect(x-5,y-10,2,3);ctx.fillRect(x+3,y-10,2,3);ctx.fillStyle=nuko?'#bd8856':'#96715d';ctx.fillRect(x-4,y-7,3,3);ctx.fillRect(x+2,y-7,3,2);ctx.fillStyle='#2d3038';ctx.fillRect(x-3,y-5,1,1);ctx.fillRect(x+2,y-5,1,1);ctx.fillRect(x,y-3,1,1);ctx.fillRect(x+6,y-5,3,1);ctx.fillRect(x+8,y-8,1,4);}
  private vignette: CanvasGradient|null=null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;

    this.buffer = document.createElement('canvas');
    const bctx = this.buffer.getContext('2d');
    if (!bctx) throw new Error('Offscreen 2D context unavailable');
    this.bctx = bctx;

    this.atlas = getPixelSpriteAtlas();

    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);
    this.resize();
  }

  public setMode(mode: CanvasSceneMode): void {
    this.mode = mode;
    this.particles = [];
    this.floats = [];
    this.bolts = [];
    this.shockwaves = [];
    this.slashes = [];
    this.magicCircles = [];
    this.heroAttackTimer = 0;
    this.heroGuardTimer = 0;
    this.heroHurtTimer = 0;
    this.dummyShakeTimer = 0;
    this.enemyFlashTimer = 0;
    this.screenFlashTimer = 0;
    this.shakeTime = 0;
    this.hitStopTimer = 0;
  }

  public setTownHeroY(ratio: number): void {
    this.townHeroYRatio = ratio;
  }

  public setRaceState(racers: RaceRacerVisual[]): void {
    this.raceRacers = racers;
  }

  public setBattleState(state: BattleVisualState): void {
    this.battleVisual = state;
  }

  public setSurvivalState(enemies: SurvivalEnemyVisual[]): void {
    this.survivalEnemies = enemies;
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    const aspect = w / h;
    this.bufH = aspect < 0.85 ? 240 : 216;
    this.bufW = Math.max(160, Math.min(480, Math.round(this.bufH * aspect)));
    this.buffer.width = this.bufW;
    this.buffer.height = this.bufH;
    this.bctx.imageSmoothingEnabled = false;
    this.sceneCache.width=this.bufW;this.sceneCache.height=this.bufH;this.sceneCacheKey='';
    this.vignette=this.ctx.createLinearGradient(0,0,0,h);this.vignette.addColorStop(0,'rgba(12,18,34,0.24)');this.vignette.addColorStop(0.5,'rgba(12,18,34,0.03)');this.vignette.addColorStop(1,'rgba(12,18,34,0.30)');
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      this.rafId = requestAnimationFrame(loop);
      if(document.hidden || this.paused){this.lastTs=ts;return;}
      const elapsed=ts-this.lastTs;
      // 30 FPS animation budget; keyboard handling and game timers are independent.
      if(elapsed<(this.effectsEnabled?31:66))return;
      const dt=Math.min(0.1,Math.max(0.001,elapsed/1000));this.lastTs=ts;
      const remaining=this.clearUntil-ts;const scale=remaining>0?0.25+0.75*Math.max(0,1-remaining/220):1;
      this.step(dt*scale);this.render();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public pause(): void {
    this.cancelClearCinematic();this.paused = true;
  }

  public resume(): void {
    this.paused = false;
    this.lastTs = performance.now();
  }

  public destroy(): void {
    this.cancelClearCinematic();    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resizeHandler);
  }

  private addScreenShake(intensity: number, duration: number): void {
    if(!this.effectsEnabled||matchMedia('(prefers-reduced-motion: reduce)').matches)return;intensity=Math.min(2,intensity);duration=Math.min(.12,duration);
    const currentRemaining =
      this.shakeTime > 0 ? this.shakeIntensity * (this.shakeTime / this.shakeDuration) : 0;
    if (intensity >= currentRemaining) {
      this.shakeIntensity = intensity;
      this.shakeDuration = Math.max(0.04, duration);
      this.shakeTime = this.shakeDuration;
    } else {
      this.shakeTime = Math.max(this.shakeTime, duration * 0.6);
    }
  }

  private triggerScreenFlash(color: string, alpha: number, duration: number): void {
    this.screenFlashColor = color;
    this.screenFlashAlpha = 0;
    this.screenFlashDuration = Math.max(0.04, duration);
    this.screenFlashTimer = this.screenFlashDuration;
  }

  private getWhiteSilhouette(sprite: BakedSprite): HTMLCanvasElement {
    const cached = this.whiteSpriteCache.get(sprite.canvas);
    if (cached) return cached;

    const c = document.createElement('canvas');
    c.width = sprite.width;
    c.height = sprite.height;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite.canvas, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sprite.width, sprite.height);
    }
    this.whiteSpriteCache.set(sprite.canvas, c);
    return c;
  }

  public triggerTypingHit(combo: number): void {
    if(!this.effectsEnabled)return;
    const now=performance.now();if(combo%10!==0&&now-this.lastHitFx<80)return;this.lastHitFx=now;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.heroAttackTimer = Math.max(this.heroAttackTimer, 0.22);
    this.dummyShakeTimer = Math.max(this.dummyShakeTimer, 0.18);

    const startX = this.bufW * 0.26;
    const startY = this.bufH * 0.72;
    const targetX = this.bufW * 0.76;
    const targetY = this.bufH * 0.70;

    const boltColor =
      combo >= 30 ? '#f472b6' : combo >= 20 ? '#fde047' : combo >= 10 ? '#38bdf8' : '#34d399';
    this.bolts.push({
      x: startX,
      y: startY,
      tx: targetX,
      ty: targetY,
      progress: 0,
      speed: 8.5,
      arcHeight: 14,
      color: boltColor,
      coreColor: '#ffffff',
      size: combo >= 20 ? 1.3 : 1,
      kind: 'key',
      trailAccum: 0,
    });

    const burstCount = combo >= 20 ? 8 : combo >= 10 ? 6 : 4;
    this.spawnBurst(targetX, targetY, boltColor, burstCount, {
      speedMin: 26,
      speedMax: 68,
      gravity: 48,
      starRatio: combo >= 10 ? 0.35 : 0.15,
    });

    if (this.mode === 'battle' && combo >= 15) {
      this.addScreenShake(1.8, 0.06);
    }

    if (combo > 0 && combo % 10 === 0) {
      const isHighTier = combo >= 20;
      this.shockwaves.push({
        x: targetX,
        y: targetY,
        rx: 4,
        ry: 3,
        maxRx: isHighTier ? 34 : 24,
        maxRy: isHighTier ? 24 : 18,
        life: 0.32,
        maxLife: 0.32,
        color: isHighTier ? '#fde047' : '#7dd3fc',
        thickness: 2,
      });
      this.spawnBurst(targetX, targetY, '#fde047', isHighTier ? 22 : 16, {
        speedMin: 35,
        speedMax: 85,
        gravity: 30,
        starRatio: 0.55,
      });
      if (this.mode === 'battle') {
        this.addScreenShake(isHighTier ? 6.5 : 4.5, 0.18);
        this.triggerScreenFlash('#fef08a', isHighTier ? 0.22 : 0.14, 0.14);
      }
      this.floats.push({
        x: w * 0.50,
        y: h * 0.68,
        vx: 0,
        vy: -52,
        gravity: 110,
        text: `${combo} COMBO!!`,
        subText: combo >= 30 ? 'FEVER!!' : combo >= 20 ? 'GREAT!!' : 'NICE!!',
        color: '#fde047',
        strokeColor: '#7c2d12',
        baseSize: isHighTier ? 30 : 25,
        popScale: 1.65,
        life: 1.05,
        maxLife: 1.05,
      });
    }
  }

  public triggerHeavyAttack(damage: number, combo = 0, onImpact?: () => void): void {
    const startX = this.bufW * 0.24;
    const startY = this.bufH * 0.72;
    const targetX = this.bufW * 0.76;
    const targetY = this.bufH * 0.68;
    const isSuperCrit = combo >= 20;

    // Phase 1: Immediate Magic Cast Choreography
    this.heroAttackTimer = 0.52;
    this.addScreenShake(3.8, 0.14);
    this.triggerScreenFlash('#e0f2fe', 0.15, 0.12);

    // Arcane Magic Circle under hero
    this.magicCircles.push({
      x: this.bufW * 0.22,
      y: this.bufH * 0.85,
      radius: 24,
      life: 0.46,
      maxLife: 0.46,
      color: isSuperCrit ? '#f472b6' : '#fde047',
      accentColor: '#38bdf8',
      kind: 'cast',
      hasBeam: true,
    });

    // Rising cast sparkles around hero
    this.spawnBurst(startX, startY, '#fde047', 16, {
      speedMin: 20,
      speedMax: 62,
      gravity: -35,
      starRatio: 0.5,
      secondaryColor: '#c084fc',
    });

    // Launch massive glowing magic orb -> triggers full explosion on impact!
    this.bolts.push({
      x: startX,
      y: startY,
      tx: targetX,
      ty: targetY,
      progress: 0,
      speed: 5.2, // ~0.19s travel time for punchy cast -> impact beat
      arcHeight: 22,
      color: isSuperCrit ? '#f472b6' : '#fde047',
      coreColor: '#ffffff',
      size: 2.6,
      kind: 'heavy',
      trailAccum: 0,
      onImpact: () => {
        onImpact?.();
        this.detonateHeavyMagicImpact(targetX, targetY, damage, combo);
      },
    });
  }

  private detonateHeavyMagicImpact(
    targetX: number,
    targetY: number,
    damage: number,
    combo: number,
  ): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isSuperCrit = combo >= 20;

    this.dummyShakeTimer = 0.48;
    this.enemyFlashDuration = 0.22;
    this.enemyFlashTimer = 0.22;
    this.hitStopTimer = isSuperCrit ? 0.082 : 0.068;
    this.addScreenShake(isSuperCrit ? 16 : 13, 0.40);
    this.triggerScreenFlash(isSuperCrit ? '#fef08a' : '#ffffff', isSuperCrit ? 0.38 : 0.32, 0.22);

    // Impact Magic Circle & Sky Pillar on Monster
    this.magicCircles.push({
      x: targetX,
      y: this.bufH * 0.85,
      radius: 34,
      life: 0.52,
      maxLife: 0.52,
      color: '#fde047',
      accentColor: isSuperCrit ? '#f472b6' : '#38bdf8',
      kind: 'impact',
      hasBeam: true,
    });

    // Double concentric shockwave rings
    this.shockwaves.push({
      x: targetX,
      y: targetY,
      rx: 6,
      ry: 5,
      maxRx: 52,
      maxRy: 38,
      life: 0.36,
      maxLife: 0.36,
      color: '#fde047',
      thickness: 2,
    });
    this.shockwaves.push({
      x: targetX,
      y: targetY,
      rx: 3,
      ry: 3,
      maxRx: 34,
      maxRy: 26,
      life: 0.26,
      maxLife: 0.26,
      color: '#ffffff',
      thickness: 2,
    });

    // Dramatic cross-slash energy burst
    this.slashes.push({
      x: targetX,
      y: targetY,
      length: 34,
      angle: -Math.PI * 0.25,
      life: 0.24,
      maxLife: 0.24,
      color: '#fde047',
      coreColor: '#ffffff',
    });
    this.slashes.push({
      x: targetX,
      y: targetY,
      length: 34,
      angle: Math.PI * 0.25,
      life: 0.24,
      maxLife: 0.24,
      color: isSuperCrit ? '#f472b6' : '#c084fc',
      coreColor: '#ffffff',
    });

    // Massive multi-color explosion particle shower
    this.spawnBurst(targetX, targetY, '#fde047', 26, {
      speedMin: 42,
      speedMax: 125,
      gravity: 85,
      starRatio: 0.45,
      secondaryColor: '#f97316',
    });
    this.spawnBurst(targetX, targetY, isSuperCrit ? '#f472b6' : '#c084fc', 16, {
      speedMin: 24,
      speedMax: 95,
      gravity: 40,
      starRatio: 0.65,
      secondaryColor: '#ffffff',
    });

    // Huge bouncy damage number (positioned clearly in unobstructed arena zone over monster)
    this.floats.push({
      x: w * 0.77 + (Math.random() - 0.5) * 14,
      y: h * 0.64,
      vx: (Math.random() - 0.5) * 28,
      vy: -78,
      gravity: 190,
      text: `-${damage}`,
      subText: isSuperCrit ? 'SUPER MAGIC!!' : 'MAGIC CRITICAL!!',
      color: '#fef08a',
      strokeColor: isSuperCrit ? '#be185d' : '#c2410c',
      baseSize: isSuperCrit ? 40 : 35,
      popScale: 1.85,
      life: 1.25,
      maxLife: 1.25,
    });
  }

  public triggerBattleDamage(damage: number, combo = 0): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const targetX = this.bufW * 0.76;
    const targetY = this.bufH * 0.68;

    const isCrit = combo >= 20;
    const isHighCombo = combo >= 10;

    this.heroAttackTimer = Math.max(this.heroAttackTimer, 0.28);
    this.dummyShakeTimer = isCrit ? 0.38 : 0.30;
    this.enemyFlashDuration = isCrit ? 0.18 : 0.14;
    this.enemyFlashTimer = this.enemyFlashDuration;
    this.hitStopTimer = isCrit ? 0.052 : 0.036;
    this.addScreenShake(isCrit ? 9.5 : isHighCombo ? 7.2 : 5.5, isCrit ? 0.24 : 0.19);
    this.triggerScreenFlash(
      isCrit ? '#fef08a' : '#e0f2fe',
      isCrit ? 0.24 : 0.15,
      isCrit ? 0.14 : 0.10,
    );

    // Pixel slash arc (double X-slash on high-combo critical!)
    const slashCol = isCrit ? '#fde047' : isHighCombo ? '#38bdf8' : '#7dd3fc';
    this.slashes.push({
      x: targetX,
      y: targetY,
      length: isCrit ? 30 : 24,
      angle: -Math.PI * 0.22 + (Math.random() - 0.5) * 0.25,
      life: 0.20,
      maxLife: 0.20,
      color: slashCol,
      coreColor: '#ffffff',
    });
    if (isCrit) {
      this.slashes.push({
        x: targetX,
        y: targetY,
        length: 28,
        angle: Math.PI * 0.24,
        life: 0.22,
        maxLife: 0.22,
        color: '#fb923c',
        coreColor: '#ffffff',
      });
    }

    // Impact shockwave ring
    this.shockwaves.push({
      x: targetX,
      y: targetY,
      rx: 4,
      ry: 3,
      maxRx: isCrit ? 34 : 25,
      maxRy: isCrit ? 24 : 18,
      life: 0.24,
      maxLife: 0.24,
      color: slashCol,
      thickness: isCrit ? 2 : 1,
    });

    // Sparks & pixel stars
    this.spawnBurst(targetX, targetY, slashCol, isCrit ? 24 : isHighCombo ? 18 : 14, {
      speedMin: 32,
      speedMax: isCrit ? 105 : 80,
      gravity: 75,
      starRatio: isCrit ? 0.45 : 0.28,
      secondaryColor: isCrit ? '#f97316' : '#fef08a',
    });

    // Bouncy combo-scaled damage number (positioned clearly in unobstructed arena zone over monster)
    this.floats.push({
      x: w * 0.77 + (Math.random() - 0.5) * 16,
      y: h * 0.65,
      vx: (Math.random() - 0.5) * 32,
      vy: isCrit ? -76 : -64,
      gravity: 185,
      text: `-${damage}`,
      subText: isCrit ? 'CRITICAL!!' : isHighCombo ? 'COMBO HIT!' : undefined,
      color: isCrit ? '#fde047' : isHighCombo ? '#7dd3fc' : '#f8fafc',
      strokeColor: isCrit ? '#9a3412' : '#0369a1',
      baseSize: isCrit ? 32 : isHighCombo ? 27 : 23,
      popScale: isCrit ? 1.65 : 1.45,
      life: isCrit ? 1.05 : 0.92,
      maxLife: isCrit ? 1.05 : 0.92,
    });
  }

  public triggerGuardBlock(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const hx = this.bufW * 0.26;
    const hy = this.bufH * 0.72;
    this.heroGuardTimer = 0.65;
    this.addScreenShake(4.2, 0.14);
    this.triggerScreenFlash('#7dd3fc', 0.18, 0.14);
    this.shockwaves.push({
      x: hx,
      y: hy,
      rx: 5,
      ry: 5,
      maxRx: 28,
      maxRy: 28,
      life: 0.28,
      maxLife: 0.28,
      color: '#7dd3fc',
      thickness: 2,
    });
    this.spawnBurst(hx, hy, '#7dd3fc', 20, {
      speedMin: 30,
      speedMax: 78,
      gravity: 40,
      starRatio: 0.5,
      secondaryColor: '#ffffff',
    });
    this.floats.push({
      x: w * 0.24,
      y: h * 0.64,
      vx: 0,
      vy: -62,
      gravity: 140,
      text: 'GUARD!!',
      color: '#7dd3fc',
      strokeColor: '#0c4a6e',
      baseSize: 26,
      popScale: 1.5,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  public triggerHeroHit(damageText = 'HIT!'): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.heroHurtTimer = 0.35;
    this.missFlashTimer = 0.28;
    this.addScreenShake(8.5, 0.26);
    this.spawnBurst(this.bufW * 0.22, this.bufH * 0.72, '#fb7185', 18, {
      speedMin: 30,
      speedMax: 85,
      gravity: 90,
      starRatio: 0.25,
      secondaryColor: '#fde047',
    });
    this.floats.push({
      x: w * 0.24,
      y: h * 0.64,
      vx: (Math.random() - 0.5) * 24,
      vy: -68,
      gravity: 180,
      text: damageText,
      color: '#fb7185',
      strokeColor: '#4c0519',
      baseSize: 26,
      popScale: 1.5,
      life: 0.98,
      maxLife: 0.98,
    });
  }

  public triggerWordClear(label = 'CLEAR! +EXP'): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const targetX = this.bufW * 0.74;
    const targetY = this.bufH * 0.68;

    this.floats.push({
      x: w * 0.72,
      y: h * 0.52,
      vx: 0,
      vy: -82,
      gravity: 130,
      text: label,
      color: '#4ade80',
      strokeColor: '#052e16',
      baseSize: 24,
      popScale: 1.45,
      life: 1.0,
      maxLife: 1.0,
    });

    this.spawnBurst(targetX, targetY, '#fde047', 18, {
      speedMin: 28,
      speedMax: 78,
      gravity: 55,
      starRatio: 0.4,
      secondaryColor: '#4ade80',
    });
  }

  public triggerTypingMiss(): void {
    this.missFlashTimer = 0.18;
    if (this.mode === 'battle') {
      this.addScreenShake(3.0, 0.09);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    opts?: {
      speedMin?: number;
      speedMax?: number;
      gravity?: number;
      starRatio?: number;
      secondaryColor?: string;
    },
  ): void {
    const speedMin = opts?.speedMin ?? 25;
    const speedMax = opts?.speedMax ?? 65;
    const gravity = opts?.gravity ?? 55;
    const starRatio = opts?.starRatio ?? 0.2;
    const secondary = opts?.secondaryColor ?? '#fef08a';

    // Cap particle pool for smooth 60fps on mobile devices
    count=Math.min(count,this.effectsEnabled?16:3);
    if (this.particles.length + count > 100) {
      this.particles.splice(0, this.particles.length + count - 100);
    }

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const r = Math.random();
      const shape: SparkParticle['shape'] =
        r < starRatio ? 'star' : r < starRatio + 0.35 ? 'spark' : 'pixel';
      const maxLife = 0.38 + Math.random() * 0.32;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        life: maxLife,
        maxLife,
        color: i % 4 === 0 ? '#ffffff' : i % 3 === 0 ? secondary : color,
        size: shape === 'pixel' ? (i % 2 === 0 ? 2 : 1) : 2,
        shape,
        gravity,
        drag: 0.94,
        twinkle: shape === 'star',
      });
    }
  }

  public step(dt: number): void {
    // Screen shake & hit flashes always decay even during hit-stop
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.screenFlashTimer > 0) this.screenFlashTimer = Math.max(0, this.screenFlashTimer - dt);
    if (this.missFlashTimer > 0) this.missFlashTimer = Math.max(0, this.missFlashTimer - dt);

    // Hit-stop freezes world motion briefly for crisp arcade impact weight
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    this.elapsed += dt;
    this.heroWalkPhase += dt * 6.0;
    if (this.heroAttackTimer > 0) this.heroAttackTimer = Math.max(0, this.heroAttackTimer - dt);
    if (this.heroGuardTimer > 0) this.heroGuardTimer = Math.max(0, this.heroGuardTimer - dt);
    if (this.heroHurtTimer > 0) this.heroHurtTimer = Math.max(0, this.heroHurtTimer - dt);
    if (this.dummyShakeTimer > 0) this.dummyShakeTimer = Math.max(0, this.dummyShakeTimer - dt);
    if (this.enemyFlashTimer > 0) this.enemyFlashTimer = Math.max(0, this.enemyFlashTimer - dt);

    // Ambient pixel fireflies / motes
    if (Math.random() < dt * 4 && this.particles.length < 44) {
      this.particles.push({
        x: Math.random() * this.bufW,
        y: this.bufH * (0.25 + Math.random() * 0.62),
        vx: (Math.random() - 0.5) * 6,
        vy: -5 - Math.random() * 8,
        life: 1.8,
        maxLife: 1.8,
        color: this.mode === 'town' || this.mode === 'quiz' ? '#fef08a' : '#7dd3fc',
        size: 1,
        shape: 'pixel',
        gravity: 0,
        drag: 1,
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.drag < 1) {
        const damp = Math.pow(p.drag, dt * 60);
        p.vx *= damp;
        p.vy *= damp;
      }
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.progress += dt * b.speed;
      b.trailAccum += dt;

      // Spawn glowing trail particles along the bolt arc
      const trailStep = b.kind === 'heavy' ? 0.012 : 0.032;
      while (b.trailAccum >= trailStep && b.progress < 1) {
        b.trailAccum -= trailStep;
        const t = Math.min(1, b.progress);
        const cx = b.x + (b.tx - b.x) * t;
        const cy = b.y + (b.ty - b.y) * t - Math.sin(t * Math.PI) * b.arcHeight;
        const spread = b.kind === 'heavy' ? 6 : 2;
        const count = b.kind === 'heavy' ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const isStar = b.kind === 'heavy' && Math.random() < 0.45;
          this.particles.push({
            x: cx + (Math.random() - 0.5) * spread,
            y: cy + (Math.random() - 0.5) * spread,
            vx: -14 + (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18 - (b.kind === 'heavy' ? 8 : 0),
            life: b.kind === 'heavy' ? 0.34 : 0.18,
            maxLife: b.kind === 'heavy' ? 0.34 : 0.18,
            color: k === 0 ? b.color : '#ffffff',
            size: b.kind === 'heavy' ? 2 : 1,
            shape: isStar ? 'star' : 'pixel',
            gravity: b.kind === 'heavy' ? 18 : 0,
            drag: 0.94,
            twinkle: isStar,
          });
        }
      }

      if (b.progress >= 1) {
        const impactCb = b.onImpact;
        this.bolts.splice(i, 1);
        impactCb?.();
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
      } else {
        const p = 1 - s.life / s.maxLife;
        const eased = 1 - Math.pow(1 - p, 2.5);
        s.rx = 3 + (s.maxRx - 3) * eased;
        s.ry = 2 + (s.maxRy - 2) * eased;
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.magicCircles.length - 1; i >= 0; i--) {
      this.magicCircles[i].life -= dt;
      if (this.magicCircles[i].life <= 0) this.magicCircles.splice(i, 1);
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.gravity * dt;
      f.life -= dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  /**
   * Draws a baked pixel sprite at STRICT integer scale (1 or 2) with exact pixel-aligned
   * horizontal mirroring so pixels never stretch, double unevenly, or shimmer.
   */
  private drawSprite(
    ctx: CanvasRenderingContext2D,
    sprite: BakedSprite,
    cx: number,
    bottomY: number,
    scale: 1 | 2,
    flipX = false,
  ): void {
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(bottomY - dh);

    if (flipX) {
      ctx.save();
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(sprite.canvas, 0, 0, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(sprite.canvas, dx, dy, dw, dh);
    }
  }

  private drawWhiteFlashSprite(
    ctx: CanvasRenderingContext2D,
    sprite: BakedSprite,
    cx: number,
    bottomY: number,
    scale: 1 | 2,
    alpha: number,
  ): void {
    const white = this.getWhiteSilhouette(sprite);
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(bottomY - dh);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(white, dx, dy, dw, dh);
    ctx.restore();
  }

  private drawCompanionSlime(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    scale: 1 | 2,
    flipX: boolean,
    speed = 3.8,
  ): void {
    if(this.equippedPet==='pet_nuko'){const img=this.nukoImage;if(img?.complete&&img.naturalWidth){const size=24*scale;ctx.drawImage(img,Math.round(x-size/2),Math.round(baseY-size+2),size,size);}return;}
    if(this.equippedPet==='pet_ember'||this.equippedPet==='pet_arcade'){const px=Math.round(x),py=Math.round(baseY-10);ctx.fillStyle=this.equippedPet==='pet_ember'?'#fb923c':'#a78bfa';ctx.fillRect(px-6,py,12,9);ctx.fillRect(px-3,py-3,6,3);ctx.fillStyle='#fff4cf';ctx.fillRect(px-1,py-4,2,3);ctx.fillStyle='#26303a';ctx.fillRect(px-3,py+3,2,2);ctx.fillRect(px+2,py+3,2,2);return;}
    if(this.equippedPet==='pet_cat'){this.drawCat(ctx,x,baseY,false);return;}
    if(['pet_mochi','pet_typebot','pet_data_cat'].includes(this.equippedPet)){const px=Math.round(x),py=Math.round(baseY-10);ctx.fillStyle=this.equippedPet==='pet_mochi'?'#e0ded5':this.equippedPet==='pet_typebot'?'#80bdc0':'#293e36';ctx.fillRect(px-6,py,12,9);ctx.fillRect(px-5,py-3,3,3);ctx.fillRect(px+2,py-3,3,3);ctx.fillStyle=this.equippedPet==='pet_data_cat'?'#80bd9b':'#26303a';ctx.fillRect(px-3,py+3,2,2);ctx.fillRect(px+2,py+3,2,2);return;}
    const hopCycle = (this.elapsed * speed) % Math.PI;
    const slimeHop = Math.round(Math.sin(hopCycle) * (scale === 2 ? 6 : 4));
    const slimeSprite =
      slimeHop > (scale === 2 ? 3 : 2)
        ? this.atlas.slimeJump
        : slimeHop < 1
          ? this.atlas.slimeSquish
          : this.atlas.slimeIdle;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    const sw = 10 * scale;
    ctx.fillRect(Math.round(x - sw / 2), baseY - 2, sw, 2);
    this.drawSprite(ctx, slimeSprite, x, baseY - slimeHop, scale, flipX);
  }

  private renderMagicCircles(bctx: CanvasRenderingContext2D, bh: number): void {
    for (const mc of this.magicCircles) {
      const t = 1 - mc.life / mc.maxLife;
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      const rx = Math.round(mc.radius * (0.75 + 0.35 * Math.sin(Math.min(1, t * 2) * Math.PI * 0.5)));
      const ry = Math.max(4, Math.round(rx * 0.34));
      const cx = Math.round(mc.x);
      const cy = Math.round(mc.y);

      bctx.save();
      // Vertical arcane light pillar
      if (mc.hasBeam) {
        const beamW = Math.max(4, Math.round(rx * 0.7 * (1 - t * 0.45)));
        bctx.globalAlpha = alpha * (mc.kind === 'impact' ? 0.48 : 0.28);
        bctx.fillStyle = mc.color;
        bctx.fillRect(cx - Math.floor(beamW / 2), 0, beamW, cy);
        bctx.globalAlpha = alpha * (mc.kind === 'impact' ? 0.55 : 0.3);
        bctx.fillStyle = '#ffffff';
        const coreW = Math.max(2, Math.floor(beamW * 0.4));
        bctx.fillRect(cx - Math.floor(coreW / 2), 0, coreW, cy);
      }

      // Pixelated ellipse magic circle on ground
      bctx.globalAlpha = alpha * 0.95;
      const steps = 28;
      for (let i = 0; i < steps; i++) {
        const ang = (Math.PI * 2 * i) / steps + this.elapsed * 4;
        const px = Math.round(cx + Math.cos(ang) * rx);
        const py = Math.round(cy + Math.sin(ang) * ry);
        bctx.fillStyle = i % 3 === 0 ? '#ffffff' : mc.color;
        bctx.fillRect(px, py, 2, 1);

        // Inner rune ring
        if (i % 2 === 0) {
          const ix = Math.round(cx + Math.cos(-ang * 1.4) * rx * 0.62);
          const iy = Math.round(cy + Math.sin(-ang * 1.4) * ry * 0.62);
          bctx.fillStyle = mc.accentColor;
          bctx.fillRect(ix, iy, 2, 1);
        }
      }

      // Rotating 4-point arcane rune nodes
      for (let k = 0; k < 4; k++) {
        const ang = (Math.PI * 0.5 * k) + this.elapsed * 6;
        const nx = Math.round(cx + Math.cos(ang) * (rx * 0.85));
        const ny = Math.round(cy + Math.sin(ang) * (ry * 0.85));
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(nx - 1, ny - 1, 2, 2);
      }

      // Rising mana streaks inside the pillar
      if (mc.hasBeam && bh > 0) {
        bctx.globalAlpha = alpha * 0.7;
        for (let s = 0; s < 5; s++) {
          const sx = cx + Math.round(Math.sin(s * 2.3 + t * 10) * rx * 0.45);
          const sy = Math.round(cy - ((t * 140 + s * 28) % Math.max(20, cy)));
          bctx.fillStyle = s % 2 === 0 ? '#ffffff' : mc.accentColor;
          bctx.fillRect(sx, sy, 1, 6);
        }
      }
      bctx.restore();
    }
  }

  private renderShockwavesAndSlashes(bctx: CanvasRenderingContext2D): void {
    // Pixelated shockwave rings
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      const steps = Math.max(20, Math.round((s.rx + s.ry) * 1.5));
      bctx.save();
      bctx.globalAlpha = alpha;
      bctx.fillStyle = s.color;
      for (let i = 0; i < steps; i++) {
        const ang = (Math.PI * 2 * i) / steps;
        const px = Math.round(s.x + Math.cos(ang) * s.rx);
        const py = Math.round(s.y + Math.sin(ang) * s.ry);
        bctx.fillRect(px, py, s.thickness, s.thickness);
      }
      bctx.restore();
    }

    // Crisp 16-bit slash arcs
    for (const sl of this.slashes) {
      const p = 1 - sl.life / sl.maxLife;
      const alpha = Math.max(0, 1 - p * p);
      const cos = Math.cos(sl.angle);
      const sin = Math.sin(sl.angle);
      const half = sl.length * 0.5;
      const steps = Math.max(12, Math.round(sl.length));

      bctx.save();
      bctx.globalAlpha = alpha;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps; // 0..1 along slash
        // Slight crescent bow
        const dist = (u - 0.5) * 2 * half;
        const bow = Math.sin(u * Math.PI) * 5;
        const px = Math.round(sl.x + cos * dist - sin * bow);
        const py = Math.round(sl.y + sin * dist + cos * bow);
        const thick = Math.sin(u * Math.PI) > 0.45 ? 3 : 2;
        bctx.fillStyle = sl.color;
        bctx.fillRect(px - 1, py - 1, thick, thick);
        if (thick >= 3 && p < 0.7) {
          bctx.fillStyle = sl.coreColor;
          bctx.fillRect(px, py, 1, 1);
        }
      }
      bctx.restore();
    }
  }

  private drawCachedScene(ctx:CanvasRenderingContext2D,w:number,h:number,draw:(c:CanvasRenderingContext2D,w:number,h:number,t:number)=>void):void {
    const frame=Math.floor(this.elapsed*8);
    if(this.sceneCacheKey!==this.mode||this.sceneCacheTime!==frame){const c=this.sceneCache.getContext('2d')!;c.imageSmoothingEnabled=false;c.clearRect(0,0,w,h);draw(c,w,h,this.elapsed);this.sceneCacheKey=this.mode;this.sceneCacheTime=frame;}
    ctx.drawImage(this.sceneCache,0,0);
  }
  public render(): void {
    const bctx = this.bctx;
    const bw = this.bufW;
    const bh = this.bufH;
    bctx.imageSmoothingEnabled = false;
    bctx.clearRect(0, 0, bw, bh);

    if (this.mode === 'town') {
      this.renderTownEntities(bctx, bw, bh);
    } else if (this.mode === 'dojo') {
      this.renderDojoEntities(bctx, bw, bh);
    } else if (this.mode === 'race') {
      this.renderRaceEntities(bctx, bw, bh);
    } else if (this.mode === 'battle') {
      this.renderBattleEntities(bctx, bw, bh);
    } else if (this.mode === 'survival') {
      this.renderSurvivalEntities(bctx, bw, bh);
    } else if (this.mode === 'quiz') {
      this.renderQuizEntities(bctx, bw, bh);
    }

    // Arcane Magic Circles & Beams (over ground/characters)
    this.renderMagicCircles(bctx, bh);

    // Pixel-art Magic Bolts
    for (const b of this.bolts) {
      const cx = Math.round(b.x + (b.tx - b.x) * b.progress);
      const cy = Math.round(
        b.y + (b.ty - b.y) * b.progress - Math.sin(b.progress * Math.PI) * b.arcHeight,
      );
      const s = b.size;
      if (b.kind === 'heavy') {
        // Outer pulsing magic halo
        bctx.globalAlpha = 0.45;
        bctx.fillStyle = b.color;
        bctx.fillRect(Math.round(cx - 5 * s), Math.round(cy - 3 * s), Math.round(10 * s), Math.round(6 * s));
        bctx.fillRect(Math.round(cx - 3 * s), Math.round(cy - 5 * s), Math.round(6 * s), Math.round(10 * s));
        bctx.globalAlpha = 1;
        // Star-cross core
        bctx.fillStyle = b.color;
        bctx.fillRect(Math.round(cx - 4 * s), Math.round(cy - 1.5 * s), Math.round(8 * s), Math.round(3 * s));
        bctx.fillRect(Math.round(cx - 1.5 * s), Math.round(cy - 4 * s), Math.round(3 * s), Math.round(8 * s));
        bctx.fillStyle = b.coreColor;
        bctx.fillRect(Math.round(cx - 1.5 * s), Math.round(cy - 1.5 * s), Math.round(3 * s), Math.round(3 * s));
        // Orbiting rune sparks
        const orbAng = this.elapsed * 22;
        const ox = Math.round(Math.cos(orbAng) * 5 * s);
        const oy = Math.round(Math.sin(orbAng) * 4 * s);
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(cx + ox, cy + oy, 2, 2);
        bctx.fillRect(cx - ox, cy - oy, 2, 2);
      } else {
        bctx.fillStyle = b.color;
        bctx.fillRect(Math.round(cx - 3 * s), Math.round(cy - 1 * s), Math.round(7 * s), Math.round(3 * s));
        bctx.fillRect(Math.round(cx - 1 * s), Math.round(cy - 3 * s), Math.round(3 * s), Math.round(7 * s));
        bctx.fillStyle = b.coreColor;
        bctx.fillRect(Math.round(cx - 1 * s), Math.round(cy - 1 * s), Math.round(3 * s), Math.round(3 * s));
      }
    }

    // Shockwaves & Slash Arcs
    this.renderShockwavesAndSlashes(bctx);

    // Pixel Particles (pixels, 4-point pixel stars, velocity sparks)
    for (const p of this.particles) {
      let alpha = Math.max(0, p.life / p.maxLife);
      if (p.twinkle) {
        alpha *= 0.65 + 0.35 * Math.sin(this.elapsed * 32 + p.x);
      }
      bctx.globalAlpha = alpha;
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      bctx.fillStyle = p.color;

      if (p.shape === 'star') {
        // 16-bit 4-point star (+) with white center
        bctx.fillRect(px - 2, py, 5, 1);
        bctx.fillRect(px, py - 2, 1, 5);
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(px, py, 1, 1);
      } else if (p.shape === 'spark') {
        const dx = Math.sign(p.vx);
        const dy = Math.sign(p.vy);
        bctx.fillRect(px, py, 2, 2);
        bctx.fillRect(px - dx * 2, py - dy * 2, 1, 1);
      } else {
        bctx.fillRect(px, py, p.size, p.size);
      }
    }
    bctx.globalAlpha = 1;

    // Blit low-res pixel buffer to full viewport with crisp nearest-neighbor scaling + Screen Shake
    const ctx = this.ctx;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      const decay = Math.pow(this.shakeTime / this.shakeDuration, 1.45);
      const amp = this.shakeIntensity * decay;
      shakeX = Math.round((Math.random() * 2 - 1) * amp);
      shakeY = Math.round((Math.random() * 2 - 1) * amp * 0.85);
    }

    // Slight overscan when shaking so edges never show dark borders
    const pad = this.shakeTime > 0 ? Math.ceil(this.shakeIntensity) : 0;
    ctx.drawImage(this.buffer, 0, 0, bw, bh, shakeX - pad, shakeY - pad, w + pad * 2, h + pad * 2);

    // Subtle vignette for HUD readability
    ctx.fillStyle = this.vignette ?? '#00000000';
    ctx.fillRect(0, 0, w, h);

    // Impact screen flash (gold/cyan/white)
    if (this.screenFlashTimer > 0) {
      const fAlpha = (this.screenFlashTimer / this.screenFlashDuration) * this.screenFlashAlpha;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fAlpha);
      ctx.fillStyle = this.screenFlashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Floating combat text (crisp full-resolution Silkscreen font with pop-in bounce & outline)
    if (this.floats.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const f of this.floats) {
        const age = f.maxLife - f.life;
        const fade = Math.min(1, (f.life / f.maxLife) * 1.4);
        // Overshoot pop-in over first 0.14s
        const popT = Math.min(1, age / 0.14);
        const pop=Math.min(1.12,f.popScale);const scale = pop + (1 - pop) * (1 - Math.pow(1 - popT, 3));

        ctx.save();
        ctx.translate(f.x + shakeX * 0.5, f.y + shakeY * 0.5);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.max(0, fade);

        if (f.subText) {
          ctx.font = `bold ${Math.max(11, Math.round(f.baseSize * 0.44))}px "Silkscreen", monospace`;
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#0f172a';
          ctx.strokeText(f.subText, 0, -f.baseSize * 0.72);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(f.subText, 0, -f.baseSize * 0.72);
        }

        ctx.font = `bold ${f.baseSize}px "Silkscreen", monospace`;
        ctx.lineWidth = Math.max(4, Math.round(f.baseSize * 0.18));
        ctx.lineJoin = 'round';
        ctx.strokeStyle = f.strokeColor;
        ctx.strokeText(f.text, 0, 0);

        ctx.fillStyle = '#0f172a';
        ctx.fillText(f.text, 2, 3);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // Miss / hurt screen flash
    // Incorrect input is indicated by a small, static edge rather than a full-screen flash.
    if (this.missFlashTimer > 0 && this.effectsEnabled) {ctx.fillStyle='#81424a';ctx.fillRect(0,h-3,w,3);}
  }

  private renderTownEntities(bctx: CanvasRenderingContext2D, bw: number, bh: number): void {
    this.drawCachedScene(bctx,bw,bh,renderTownScene);

    const birdFrame = this.atlas.birdFrames[Math.floor(this.elapsed * 5) % 2];
    const bird1X = ((this.elapsed * 18 + 20) % (bw + 40)) - 20;
    const bird1Y = bh * 0.22 + Math.sin(this.elapsed * 2.5) * 4;
    this.drawSprite(bctx, birdFrame, bird1X, bird1Y, 1, false);

    const bird2X = ((this.elapsed * 14 + bw * 0.6) % (bw + 40)) - 20;
    const bird2Y = bh * 0.16 + Math.cos(this.elapsed * 2.1) * 3;
    this.drawSprite(bctx, birdFrame, bird2X, bird2Y, 1, false);

    // Patrolling Hero & Companion Slime on cobblestone plaza at strict 1x integer scale
    const patrolRadius = Math.min(48, bw * 0.16);
    const patrolAngle = this.elapsed * 0.65;
    const patrolOffset = Math.sin(patrolAngle) * patrolRadius;
    const facingLeft = Math.cos(patrolAngle) < 0;

    const heroX = Math.round(bw * 0.5 + patrolOffset);
    const heroBaseY = Math.round(bh * this.townHeroYRatio);
    const walkIdx = Math.floor(this.heroWalkPhase) % this.atlas.heroWalk.length;
    const heroSprite = this.atlas.heroWalk[walkIdx];

    bctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    bctx.fillRect(heroX - 7, heroBaseY - 2, 14, 2);
    this.drawHero(bctx, heroSprite, heroX, heroBaseY, 1, facingLeft);

    const slimeDir = facingLeft ? 1 : -1;
    const slimeX = Math.round(heroX + slimeDir * 20);
    this.drawCompanionSlime(bctx, slimeX, heroBaseY, 1, facingLeft, 3.8);
  }

  private renderDojoEntities(bctx: CanvasRenderingContext2D, bw: number, bh: number): void {
    this.drawCachedScene(bctx,bw,bh,renderDojoScene);

    const groundY = Math.round(bh * 0.88);
    const lunge =
      this.heroAttackTimer > 0
        ? Math.round(Math.sin((this.heroAttackTimer / 0.22) * Math.PI) * 10)
        : 0;
    const heroX = Math.round(bw * 0.22 + lunge);
    const heroSprite =
      this.heroAttackTimer > 0
        ? this.atlas.heroAttack
        : this.atlas.heroIdle[Math.floor(this.elapsed * 2.5) % 2];

    bctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    bctx.fillRect(heroX - 13, groundY - 3, 26, 3);
    this.drawHero(bctx, heroSprite, heroX, groundY, 2, false);

    // Companion slime cheering behind hero at strict 1x scale (proportionate to 2x hero)
    const slimeX = Math.round(heroX - 28);
    this.drawCompanionSlime(bctx, slimeX, groundY, 1, false, 4.2);

    // Training dummy on right
    const shakeX =
      this.dummyShakeTimer > 0 ? Math.round(Math.sin(this.dummyShakeTimer * 75) * 3) : 0;
    const dummyX = Math.round(bw * 0.78 + shakeX);
    const dummySprite = this.dummyShakeTimer > 0 ? this.atlas.dummyHit : this.atlas.dummyIdle;

    bctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    bctx.fillRect(Math.round(bw * 0.78) - 12, groundY - 3, 24, 3);
    this.drawSprite(bctx, dummySprite, dummyX, groundY, 2, false);

    if (this.dummyShakeTimer > 0.14) {
      this.drawWhiteFlashSprite(bctx, dummySprite, dummyX, groundY, 2, 0.65);
    }
  }

  private renderRaceEntities(bctx: CanvasRenderingContext2D, bw: number, bh: number): void {
    this.drawCachedScene(bctx,bw,bh,renderRaceScene);

    const trackTopY = Math.round(bh * 0.44);
    const trackH = Math.round(bh * 0.50);
    const laneH = Math.floor(trackH / 4);
    const startX = Math.round(bw * 0.10);
    const finishX = Math.round(bw * 0.88);
    const walkIdx = Math.floor(this.heroWalkPhase * 1.4) % 4;

    const racers =
      this.raceRacers.length > 0
        ? this.raceRacers
        : [
            { name: 'あなた', progress: 0.05, colorIdx: 0, isPlayer: true },
            { name: 'そらまる', progress: 0.05, colorIdx: 1, isPlayer: false },
            { name: 'ことね', progress: 0.05, colorIdx: 2, isPlayer: false },
            { name: 'りく', progress: 0.05, colorIdx: 3, isPlayer: false },
          ];

    for (let i = 0; i < Math.min(4, racers.length); i++) {
      const r = racers[i];
      const rx = Math.round(startX + Math.min(1, Math.max(0, r.progress)) * (finishX - startX));
      const ry = trackTopY + i * laneH + laneH - 2;
      const walkSet = this.atlas.rivalsWalk[r.colorIdx % this.atlas.rivalsWalk.length];
      const spr = walkSet[(walkIdx + i) % walkSet.length];

      bctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      bctx.fillRect(rx - 7, ry - 2, 14, 2);
      this.drawSprite(bctx, spr, rx, ry, 1, false);

      // Gold marker arrow above player
      if (r.isPlayer) {
        const bob = Math.round(Math.sin(this.elapsed * 8) * 1.5);
        bctx.fillStyle = '#fde047';
        bctx.fillRect(rx - 2, ry - 32 + bob, 5, 2);
        bctx.fillRect(rx - 1, ry - 30 + bob, 3, 1);
        bctx.fillRect(rx, ry - 29 + bob, 1, 1);
      }
    }
  }

  private renderBattleEntities(bctx: CanvasRenderingContext2D, bw: number, bh: number): void {
    this.drawCachedScene(bctx,bw,bh,renderBattleScene);

    const groundY = Math.round(bh * 0.88);
    const lunge =
      this.heroAttackTimer > 0
        ? Math.round(Math.sin(Math.min(1, this.heroAttackTimer / 0.28) * Math.PI) * 14)
        : 0;
    const hurtShake =
      this.heroHurtTimer > 0 ? Math.round(Math.sin(this.heroHurtTimer * 60) * 3) : 0;
    const heroX = Math.round(bw * 0.22 + lunge + hurtShake);

    let heroSprite = this.atlas.heroIdle[Math.floor(this.elapsed * 2.5) % 2];
    if (this.heroGuardTimer > 0 || this.battleVisual.guarding) {
      heroSprite = this.atlas.heroGuard;
    } else if (this.heroAttackTimer > 0) {
      heroSprite = this.atlas.heroAttack;
    }

    bctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    bctx.fillRect(heroX - 13, groundY - 3, 26, 3);
    this.drawHero(bctx, heroSprite, heroX, groundY, 2, false);

    // Companion slime behind hero
    this.drawCompanionSlime(bctx, heroX - 28, groundY, 1, false, 4.5);

    // Adventure group: draw each living enemy and individual HP in the battle scene.
    if(this.battleVisual.enemies&&this.battleVisual.enemies.length>1){
      const enemies=this.battleVisual.enemies,space=Math.min(49,Math.round(bw*.58/enemies.length));
      for(let i=0;i<enemies.length;i++){
        const e=enemies[i];if(e.hpPct<=0)continue;
        const spr=e.role==='tank'?this.atlas.monsters.golem:e.role==='boss'?this.atlas.monsters[this.battleVisual.monsterId]:e.role==='healer'?this.atlas.batFrames[Math.floor(this.elapsed*5)%2]:this.atlas.monsters.goblin;
        const scale=1;const x=Math.round(bw*.95-space*(enemies.length-i-.5));const y=groundY+Math.round(Math.sin(this.elapsed*3+i)*2);
        bctx.fillStyle='rgba(15,23,42,.45)';bctx.fillRect(x-15,groundY-3,30,3);
        this.drawSprite(bctx,spr,x,y,scale,false);
        if(this.enemyFlashTimer>0&&e.targeted)this.drawWhiteFlashSprite(bctx,spr,x,y,scale,.7);
        const top=y-spr.height*scale-10;bctx.fillStyle='#111827';bctx.fillRect(x-15,top,30,4);
        bctx.fillStyle=e.targeted?'#fbbf24':'#ef4444';bctx.fillRect(x-15,top,Math.round(30*e.hpPct),4);
        if(e.targeted){bctx.fillStyle='#fbbf24';bctx.fillRect(x-2,top-5,4,3);}
      }
      return;
    }
    // Monster on right
    const monSprite = this.atlas.monsters[this.battleVisual.monsterId];
    const monBob = Math.round(Math.sin(this.elapsed * 3.2) * 2);
    const monKnockback =
      this.dummyShakeTimer > 0
        ? Math.round(Math.sin(this.dummyShakeTimer * 85) * 4 + (this.dummyShakeTimer > 0.2 ? 5 : 2))
        : 0;
    const windupAdvance =
      this.battleVisual.phase === 'defense'
        ? -Math.round(14 * (0.5 + 0.5 * Math.sin(this.elapsed * 12)))
        : 0;
    const monX = Math.round(bw * 0.76 + monKnockback + windupAdvance);

    bctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    bctx.fillRect(monX - 18, groundY - 3, 36, 4);
    this.drawSprite(bctx, monSprite, monX, groundY + monBob, 2, false);

    // Pixel-accurate white hit flash over monster silhouette
    if (this.enemyFlashTimer > 0) {
      const ratio = this.enemyFlashTimer / Math.max(0.01, this.enemyFlashDuration);
      const flashAlpha = ratio > 0.55 ? 0.95 : ratio * 1.4;
      this.drawWhiteFlashSprite(bctx, monSprite, monX, groundY + monBob, 2, flashAlpha);
    }

    // Danger aura when monster is attacking (defense phase)
    if (this.battleVisual.phase === 'defense') {
      bctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.elapsed * 14);
      bctx.fillStyle = '#f43f5e';
      bctx.fillRect(monX - 24, groundY - 46, 48, 46);
      bctx.globalAlpha = 1;
    }
  }

  private renderSurvivalEntities(bctx: CanvasRenderingContext2D, bw: number, bh: number): void {
    this.drawCachedScene(bctx,bw,bh,renderSurvivalScene);

    const groundY = Math.round(bh * 0.56);
    const fieldH = bh - groundY;
    const heroX = Math.round(bw * 0.12);
    const heroY = groundY + Math.round(fieldH * 0.62);

    const heroSprite =
      this.heroAttackTimer > 0
        ? this.atlas.heroAttack
        : this.atlas.heroIdle[Math.floor(this.elapsed * 3) % 2];

    bctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    bctx.fillRect(heroX - 12, heroY - 3, 24, 3);
    this.drawHero(bctx, heroSprite, heroX, heroY, 2, false);

    const wallX = Math.round(bw * 0.22);
    const rightX = bw - 18;
    const batFrame = this.atlas.batFrames[Math.floor(this.elapsed * 8) % 2];

    for (const enemy of this.survivalEnemies) {
      const ex = Math.round(wallX + Math.max(0, Math.min(1, enemy.xPct)) * (rightX - wallX));
      const laneY = groundY + Math.round(fieldH * (0.28 + enemy.lane * 0.28));

      let spr = this.atlas.enemySlimeIdle;
      if (enemy.kind === 'bat') {
        spr = batFrame;
      } else if (enemy.kind === 'goblin') {
        spr = this.atlas.monsters.goblin;
      } else {
        spr = Math.floor(this.elapsed * 5 + enemy.id) % 2 === 0
          ? this.atlas.enemySlimeIdle
          : this.atlas.enemySlimeJump;
      }

      bctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      bctx.fillRect(ex - 8, laneY - 2, 16, 2);
      this.drawSprite(bctx, spr, ex, laneY, 1, false);

      // Target reticle above locked enemy
      if (enemy.targeted) {
        const bob = Math.round(Math.sin(this.elapsed * 10) * 1.5);
        bctx.fillStyle = '#fde047';
        bctx.fillRect(ex - 3, laneY - spr.height - 6 + bob, 7, 2);
        bctx.fillRect(ex - 1, laneY - spr.height - 4 + bob, 3, 2);
      }
    }
  }

  private renderQuizEntities(bctx: CanvasRenderingContext2D, bw: number, bh: number): void {
    this.drawCachedScene(bctx,bw,bh,renderQuizScene);

    const groundY = Math.round(bh * 0.88);
    const heroX = Math.round(bw * 0.22);
    const heroSprite =
      this.heroAttackTimer > 0
        ? this.atlas.heroAttack
        : this.atlas.heroIdle[Math.floor(this.elapsed * 2.5) % 2];

    bctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    bctx.fillRect(heroX - 13, groundY - 3, 26, 3);
    this.drawHero(bctx, heroSprite, heroX, groundY, 2, false);

    this.drawCompanionSlime(bctx, Math.round(bw * 0.78), groundY, 2, true, 3.6);
  }
}
