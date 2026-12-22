// Gameplay accepts only direct ASCII letter input and a hyphen in the foreground.
let blocked=false;
let composing=false;
export function setTypingBlocked(value:boolean):void{blocked=value;}
export function isAsciiTypingChar(ch:unknown):ch is string{return typeof ch==='string'&&/^[a-zA-Z-]$/.test(ch);}
export function typingForeground():boolean{return !blocked&&document.visibilityState==='visible'&&document.hasFocus();}
export function validTypingKey(e:KeyboardEvent):boolean{
 return typingForeground()&&e.isTrusted&&!e.defaultPrevented&&!e.repeat&&!composing&&!e.isComposing&&e.keyCode!==229&&e.key!=='Process'&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
}
export function validTypingChar(ch:string):boolean{return typingForeground()&&!composing&&isAsciiTypingChar(ch);}
if(typeof document!=='undefined'){
 document.addEventListener('compositionstart',()=>{composing=true;},true);
 document.addEventListener('compositionend',()=>{composing=false;},true);
 window.addEventListener('blur',()=>{composing=false;});
}
export function bindTypingInput(input:HTMLInputElement|null,accept:(char:string)=>void):void{
 if(!input)return;
 input.setAttribute('autocomplete','off');input.setAttribute('autocorrect','off');input.setAttribute('autocapitalize','off');input.setAttribute('spellcheck','false');input.setAttribute('inputmode','text');input.setAttribute('lang','en');
 input.setAttribute('aria-label','タイピング入力（半角英字・長音ハイフン・英数モード）');
 let imeActive=false,discardCommit=false;
 const clear=()=>{input.value='';};
 for(const type of ['paste','drop','cut'])input.addEventListener(type,e=>{e.preventDefault();clear();});
 input.addEventListener('blur',()=>{imeActive=false;discardCommit=false;composing=false;clear();});
 input.addEventListener('compositionstart',()=>{imeActive=true;discardCommit=true;clear();});
 input.addEventListener('compositionend',()=>{imeActive=false;clear();});
 input.addEventListener('keydown',e=>{
   // A new direct key resets the guard for the previous IME commit.
   if(!imeActive&&!e.isComposing&&e.keyCode!==229&&isAsciiTypingChar(e.key))discardCommit=false;
   if(e.isComposing||e.keyCode===229||e.key==='Process'){discardCommit=true;return;}
   if(e.key.length===1&&!isAsciiTypingChar(e.key)){e.preventDefault();clear();}
 });
 input.addEventListener('beforeinput',e=>{
   const event=e as InputEvent;
   if(!typingForeground()||!event.isTrusted||imeActive||composing||event.isComposing||discardCommit||event.inputType!=='insertText'||!isAsciiTypingChar(event.data)){e.preventDefault();clear();if(!imeActive&&!composing&&!event.isComposing)discardCommit=false;}
 });
 input.addEventListener('input',e=>{
   const event=e as InputEvent;const value=input.value;clear();
   if(!event.isTrusted||imeActive||composing||event.isComposing||discardCommit||event.inputType!=='insertText'||!validTypingChar(value)){if(!imeActive&&!composing&&!event.isComposing)discardCommit=false;return;}
   accept(value.toLowerCase());
 });
}
