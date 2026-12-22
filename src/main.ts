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
  // Prevent iPad's default double-tap zoom even when Safari ignores the viewport hint.
  // Native click is preserved on first tap. On a second stationary tap, dispatch
  // exactly one click to the current button after suppressing the native gesture.
  let start:{x:number;y:number;id:number}|null=null;
  let last:{x:number;y:number;time:number}|null=null;
  const control=(target:EventTarget|null)=>target instanceof Element?target.closest<HTMLElement>('button,[role="button"],a[href]'):null;
  document.addEventListener('touchstart',e=>{if(e.touches.length!==1||editable(e.target)){start=null;return;}const t=e.touches[0];start={x:t.clientX,y:t.clientY,id:t.identifier};},{capture:true,passive:true});
  // A swipe must never be interpreted as the second tap of a double-tap.
  document.addEventListener('touchmove',e=>{
    if(!start)return;
    const t=Array.from(e.touches).find(t=>t.identifier===start!.id);
    if(!t||e.touches.length!==1||Math.hypot(t.clientX-start.x,t.clientY-start.y)>12){start=null;last=null;}
  },{capture:true,passive:true});
  document.addEventListener('touchcancel',()=>{start=null;last=null;},{capture:true,passive:true});
  document.addEventListener('touchend',e=>{
    if(!start||editable(e.target)||e.touches.length){start=null;last=null;return;}
    const t=Array.from(e.changedTouches).find(t=>t.identifier===start!.id);
    const s=start;start=null;if(!t||Math.hypot(t.clientX-s.x,t.clientY-s.y)>12){last=null;return;}
    const now=performance.now(),repeat=last&&now-last.time<350&&Math.hypot(last.x-t.clientX,last.y-t.clientY)<32;
    last={x:t.clientX,y:t.clientY,time:now};
    if(repeat&&e.cancelable){e.preventDefault();const button=control(e.target);if(button&&button.isConnected&&!button.matches(':disabled,[aria-disabled="true"]'))button.click();}
  },{capture:true,passive:false});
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
