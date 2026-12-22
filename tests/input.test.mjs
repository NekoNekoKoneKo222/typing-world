import {test} from 'node:test';
import assert from 'node:assert/strict';
const listeners={};
globalThis.document={visibilityState:'visible',hasFocus:()=>true,addEventListener:(name,fn)=>{listeners[name]=fn;}};
globalThis.window={addEventListener:()=>{}};
const {validTypingKey,validTypingChar,bindTypingInput,setTypingBlocked}=await import('../dist/client/src/services/typingInput.js');
const {soundManager}=await import('../dist/client/src/audio/soundManager.js');
const key=(args={})=>({key:'a',isTrusted:true,...args});
test('only direct focused ASCII typing is permitted',()=>{
  assert.equal(validTypingKey(key()),true);
  for(const args of [{isComposing:true},{keyCode:229},{key:'Process'},{isTrusted:false},{repeat:true},{ctrlKey:true},{altKey:true},{metaKey:true}])assert.equal(validTypingKey(key(args)),false);
  for(const ch of ['あ','ａ','Ａ','1',' '])assert.equal(validTypingChar(ch),false);
  assert.equal(validTypingChar('a'),true);assert.equal(validTypingChar('-'),true);assert.equal(validTypingChar('ー'),false);
  listeners.compositionstart();assert.equal(validTypingChar('a'),false);assert.equal(validTypingKey(key()),false);listeners.compositionend();
  setTypingBlocked(true);assert.equal(validTypingKey(key()),false);assert.equal(validTypingChar('a'),false);setTypingBlocked(false);
  document.visibilityState='hidden';assert.equal(validTypingChar('a'),false);document.visibilityState='visible';
});
test('mobile input excludes IME commit, paste, nonletters and untrusted input',()=>{
  const callbacks={};const input={value:'',setAttribute:()=>{},addEventListener:(name,fn)=>{callbacks[name]=fn;}};
  const accepted=[];bindTypingInput(input,c=>accepted.push(c));
  const event=(args={})=>({isTrusted:true,inputType:'insertText',data:'a',preventDefault(){this.prevented=true;},...args});
  const emit=(value,args={})=>{input.value=value;callbacks.input(event(args));};
  emit('a');emit('B');emit('-');emit('あ');emit('Ａ');emit('ab');emit('c',{isTrusted:false});emit('d',{inputType:'insertFromPaste'});
  callbacks.compositionstart();emit('e',{isComposing:true});callbacks.compositionend();emit('f',{inputType:'insertFromComposition'});
  callbacks.keydown(key());emit('g');
  const paste=event();callbacks.paste(paste);assert.equal(paste.prevented,true);
  setTypingBlocked(true);emit('h');setTypingBlocked(false);
  assert.deepEqual(accepted,['a','b','-','g']);
});
test('sound remains disabled even when callers request playback',()=>{
  soundManager.unlock();soundManager.setMuted(false);soundManager.setVolumes(1,1);soundManager.playBgm('town');soundManager.playBgm('none');soundManager.playSfx('key_ok');soundManager.playBattleVictory();assert.equal(soundManager.toggleMute(),true);assert.equal(soundManager.isMuted(),true);
});
