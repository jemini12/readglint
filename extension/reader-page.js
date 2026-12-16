(() => {
'use strict';
const $=id=>document.getElementById(id),core=globalThis.SidechatReaderCore;
let current=null;
$('paste').addEventListener('paste',e=>core.rememberPaste(e,null,''));
$('read').addEventListener('click',()=>{
 const next=core.readPaste($('paste'),null,'');
 if(!next){$('status').textContent='읽을 답변을 붙여넣으세요.';$('paste').focus();return;}
 current=next;
 $('article').replaceChildren();core.render(document,current.nodes,$('article'));
 $('entry').hidden=true;$('article').hidden=false;$('edit').hidden=false;$('copy').hidden=false;
 document.title='readglint Reader — '+current.title;
 $('scroller').scrollTop=0;$('article').focus();$('status').textContent=current.truncated?'매우 긴 답변이므로 일부만 표시합니다.':'독립 읽기 화면 · 원본 AI 서비스와 통신하지 않습니다.';
});
$('edit').addEventListener('click',()=>{$('entry').hidden=false;$('article').hidden=true;$('edit').hidden=true;$('copy').hidden=true;$('paste').value='';$('article').replaceChildren();current=null;$('paste').focus();$('status').textContent='새 답변을 붙여넣으세요.';});
$('size').addEventListener('input',()=>document.documentElement.style.setProperty('--size',$('size').value+'px'));
$('theme').addEventListener('change',()=>document.documentElement.dataset.theme=$('theme').value);
$('copy').addEventListener('click',async()=>{if(!current)return;try{await navigator.clipboard.writeText(core.plainText(current.nodes));$('status').textContent='텍스트를 복사했습니다.';}catch{$('status').textContent='본문을 직접 선택하여 복사하세요.';}});
})();
