export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    view: string;
    score: number;
    lives: number;
    player: {
      displayName: string;
      level: number;
      coins: number;
      cpm: number;
      combo: number;
    };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
