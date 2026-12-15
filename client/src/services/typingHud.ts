// Reuse span nodes instead of parsing HTML for every keypress.
export function setTypingSpans(el: Element, parts: readonly (readonly [string,string])[]): void {
  if (el.children.length!==parts.length || parts.some(([cls],i)=>el.children[i]?.className!==cls)) {
    const fragment=document.createDocumentFragment();
    for(const [cls,value] of parts){const span=document.createElement('span');span.className=cls;span.textContent=value;fragment.append(span);}
    el.replaceChildren(fragment);return;
  }
  parts.forEach(([,value],i)=>{const node=el.children[i];if(node.textContent!==value)node.textContent=value;});
}
export function setText(el: Element|null, value: string): void {if(el&&el.textContent!==value)el.textContent=value;}
