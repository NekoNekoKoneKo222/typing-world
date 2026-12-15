import { TypingWorldApp } from '../client/src/App.js';

async function bootstrap(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const overlay = document.getElementById('app-overlay') as HTMLElement | null;

  if (!canvas || !overlay) {
    throw new Error('Required DOM containers (#game-canvas, #app-overlay) are missing.');
  }

  const app = new TypingWorldApp(canvas, overlay);
  await app.mount();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bootstrap();
  });
} else {
  void bootstrap();
}
