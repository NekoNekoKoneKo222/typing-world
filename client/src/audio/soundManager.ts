// Silent build: retain the interface used by game controllers, without creating
// Audio elements, AudioContexts, loading sound files, or playing anything.
type BgmTrack = 'town' | 'training' | 'none';
type SfxName = 'key_ok' | 'key_miss' | 'word_clear' | 'combo_up' | 'btn_click' | 'level_up';
class SoundManager {
  public unlock(): void {}
  public setVolumes(_bgm: number, _sfx: number): void {}
  public setMuted(_value: boolean): void {}
  public isMuted(): boolean { return true; }
  public toggleMute(): boolean { return true; }
  public playBgm(_track: BgmTrack): void {}
  public playSfx(_name: SfxName): void {}
  public playBattleAttackHit(_combo = 0): void {}
  public playBattleMagicCast(): void {}
  public playBattleMagicImpact(_combo = 0): void {}
  public playBattleComboFanfare(_combo: number): void {}
  public playBattleGuard(): void {}
  public playBattleHeroHurt(): void {}
  public playBattleVictory(): void {}
}
export const soundManager = new SoundManager();
