// Physical keyboard and single-character tablet input only; no clipboard, drag/drop or IME bulk insertion.
export function validTypingKey(e:KeyboardEvent):boolean{return e.isTrusted&&!e.repeat&&!e.isComposing;}
export function bindTypingInput(input:HTMLInputElement|null,accept:(char:string)=>void):void{
 if(!input)return;
 for(const type of ['paste','drop','cut'])input.addEventListener(type,e=>e.preventDefault());
 input.addEventListener('beforeinput',e=>{const event=e as InputEvent;if(!event.isTrusted||event.isComposing||event.inputType!=='insertText'||(event.data!==null&&event.data.length!==1))e.preventDefault();});
 input.addEventListener('input',e=>{const event=e as InputEvent;const value=input.value;input.value='';if(!event.isTrusted||event.isComposing||event.inputType!=='insertText'||value.length!==1||!/^[a-zA-Z\-,.!? ]$/.test(value))return;accept(value.toLowerCase());});
}
