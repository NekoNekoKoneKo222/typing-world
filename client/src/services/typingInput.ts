// Only foreground, genuine, non-repeating ASCII letter input counts in gameplay.
export function typingForeground():boolean{return document.visibilityState==='visible'&&document.hasFocus();}
export function validTypingKey(e:KeyboardEvent):boolean{return typingForeground()&&e.isTrusted&&!e.repeat&&!e.isComposing&&e.keyCode!==229;}
export function validTypingChar(ch:string):boolean{return typingForeground()&&/^[a-zA-Z]$/.test(ch);}
export function bindTypingInput(input:HTMLInputElement|null,accept:(char:string)=>void):void{
 if(!input)return;
 input.setAttribute('autocomplete','off');input.setAttribute('autocorrect','off');input.setAttribute('autocapitalize','off');input.setAttribute('spellcheck','false');input.setAttribute('inputmode','text');
 for(const type of ['paste','drop','cut'])input.addEventListener(type,e=>e.preventDefault());
 input.addEventListener('blur',()=>{input.value='';});
 input.addEventListener('beforeinput',e=>{const event=e as InputEvent;if(!typingForeground()||!event.isTrusted||event.isComposing||event.inputType!=='insertText'||(event.data!==null&&!/^[a-zA-Z]$/.test(event.data)))e.preventDefault();});
 input.addEventListener('input',e=>{const event=e as InputEvent;const value=input.value;input.value='';if(!event.isTrusted||event.isComposing||event.inputType!=='insertText'||!validTypingChar(value))return;accept(value.toLowerCase());});
}
