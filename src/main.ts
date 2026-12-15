import { TypingWorldApp } from '../client/src/App.js';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const overlay = document.getElementById('app-overlay') as HTMLElement | null;

  if (!canvas || !overlay) {
    throw new Error('Required DOM containers (#game-canvas, #app-overlay) are missing.');
  }

  // Safari/iPadOS: suppress gesture zoom and double-tap zoom without swallowing ordinary clicks.
  const editable=(target:EventTarget|null)=>target instanceof Element&&!!target.closest('input,textarea,select,[contenteditable="true"]');
  overlay.addEventListener('dblclick',event=>{if(!editable(event.target))event.preventDefault();},{passive:false});
  for(const type of ['gesturestart','gesturechange','gestureend']){
    document.addEventListener(type,event=>{if(!editable(event.target)&&event.cancelable)event.preventDefault();},{passive:false});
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
