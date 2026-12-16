(() => {
'use strict';
const core=globalThis.SidechatReaderCore;
const provider=core?.providerFor(location.hostname);
if(!provider||document.getElementById('sidechat-reader-root')||document.getElementById('sidechat-extension-root')||document.getElementById('studyside-extension-root'))return;

const host=document.createElement('div');
host.id='sidechat-reader-root';
host.setAttribute('data-sidechat-control','');
host.style.cssText='position:fixed!important;top:0!important;left:0!important;width:0!important;height:0!important;z-index:2147483646!important;pointer-events:none!important;';
const root=host.attachShadow({mode:'open'});
const styles=`
:host{font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;color-scheme:light dark;--surface:#fff;--paper:#fbfaf7;--ink:#253033;--muted:#647174;--line:#dfe4df;--soft:#edf1ed;--accent:#176b60;--accentText:white;--shadow:0 7px 30px #172a2828;font-size:14px;color:var(--ink);line-height:1.45}
@media(prefers-color-scheme:dark){:host{--surface:#272b2b;--paper:#202423;--ink:#e6e8e1;--muted:#a9b3af;--line:#414b46;--soft:#303935;--accent:#9ad8c6;--accentText:#1c3630;--shadow:0 7px 30px #0007}}
*{box-sizing:border-box}[hidden]{display:none!important}button,select,textarea{font:inherit}button,select{cursor:pointer}button{border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);padding:7px 11px;line-height:1.4}button:hover{background:var(--soft)}button:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}button.primary{background:var(--accent);border-color:transparent;color:var(--accentText);font-weight:650}button.primary:hover{opacity:.87}a{color:var(--accent)}button:disabled{opacity:.45;cursor:default}.icon{font-size:21px;line-height:1}
/* The launcher stays anchored as the controls expand toward the viewport. */
.corner-tools{pointer-events:auto;position:fixed;display:flex;flex-direction:column;align-items:flex-start;max-width:calc(100vw - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px))}
.corner-tools[data-corner^="top"]{top:calc(12px + env(safe-area-inset-top,0px))}
.corner-tools[data-corner^="bottom"]{bottom:calc(12px + env(safe-area-inset-bottom,0px));flex-direction:column-reverse}
.corner-tools[data-corner$="left"]{left:calc(12px + env(safe-area-inset-left,0px))}
.corner-tools[data-corner$="right"]{right:calc(12px + env(safe-area-inset-right,0px));align-items:flex-end}
.corner-trigger{width:44px;height:44px;padding:0;border-radius:50%;box-shadow:var(--shadow);font-size:21px;touch-action:none;cursor:grab}
.corner-trigger:active{cursor:grabbing}
.corner-actions{display:flex;align-items:center;flex-wrap:wrap;gap:5px;padding:6px;background:var(--surface);border:1px solid var(--line);border-radius:15px;box-shadow:var(--shadow);max-width:100%;max-height:calc(100vh - 72px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow:auto}
.corner-actions button,.corner-actions select,.corner-actions strong{font-size:12px}
.corner-actions strong{padding:0 4px}
.corner-actions select{max-width:100%}#selected{color:var(--accent)}
#hover{position:fixed;pointer-events:auto;font-size:12px;box-shadow:var(--shadow);white-space:nowrap}#outline{position:fixed;border:2px solid #258c7c;background:#258c7c0b;border-radius:8px;pointer-events:none}#toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);pointer-events:none;max-width:calc(100vw - 40px);width:max-content;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:10px 16px;box-shadow:var(--shadow);font-size:13px}
#reader{pointer-events:auto;position:fixed;inset:0;display:flex;flex-direction:column;background:var(--paper);color:var(--ink);box-shadow:var(--shadow);--fontSize:18px;--measure:760px}
#reader[data-mode="left"]{right:auto;width:var(--panelWidth,44vw);min-width:320px;max-width:90vw;border-right:1px solid var(--line)}
#reader[data-mode="right"]{left:auto;width:var(--panelWidth,44vw);min-width:320px;max-width:90vw;border-left:1px solid var(--line)}
#reader[data-theme="light"]{color-scheme:light;--surface:#fff;--paper:#fbfaf7;--ink:#253033;--muted:#586661;--line:#dfe4df;--soft:#edf1ed;--accent:#176b60;--accentText:white}
#reader[data-theme="sepia"]{color-scheme:light;--surface:#f8eed8;--paper:#f2e7d0;--ink:#473a2a;--muted:#75634e;--line:#ded1b6;--soft:#eadfc5;--accent:#76552c;--accentText:white}
#reader[data-theme="dark"]{color-scheme:dark;--surface:#272b2b;--paper:#202423;--ink:#e6e8e1;--muted:#a9b3af;--line:#414b46;--soft:#303935;--accent:#9ad8c6;--accentText:#1c3630}
.top{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line);background:var(--surface);padding:12px 18px;flex-wrap:wrap}
.brand{font-size:16px;font-weight:750;letter-spacing:-.025em;display:flex;align-items:center;gap:9px}.book{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:var(--accent);color:var(--accentText);font-size:15px}
.tools{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.tools button,.tools select{font-size:12px;padding:6px 9px;max-width:100%}select{min-width:0;border:1px solid var(--line);color:var(--ink);background:var(--surface);border-radius:8px;padding:6px 8px}#history{max-width:190px}#toc{max-width:210px}
#settings{padding:10px 18px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:var(--surface);border-bottom:1px solid var(--line);font-size:12px}#settings label{display:flex;align-items:center;gap:8px}#settings input{accent-color:var(--accent);max-width:125px}
#scroller{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:48px 28px 100px;outline:0}
#meta,#body,#empty{max-width:var(--measure);margin:0 auto}
#meta{border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:26px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.provider{display:inline-block;padding:3px 9px;border-radius:20px;background:var(--soft);color:var(--ink);font-weight:600}#source{margin-left:auto;text-decoration:none;color:var(--accent);font-weight:650}#source:hover{text-decoration:underline}#notice{font-size:12px;color:var(--muted);flex-basis:100%}
#body{font-size:var(--fontSize);line-height:1.83;overflow-wrap:anywhere;word-break:normal;user-select:text;-webkit-user-select:text}
#body p{margin:0 0 .9em;white-space:pre-wrap}#body h1,#body h2,#body h3,#body h4,#body h5,#body h6{line-height:1.3;letter-spacing:-.028em;margin:1.55em 0 .65em;font-weight:720;scroll-margin-top:20px}#body h1:first-child,#body h2:first-child{margin-top:0}#body h1{font-size:1.85em}#body h2{font-size:1.48em}#body h3{font-size:1.22em}#body h4,#body h5,#body h6{font-size:1.07em}
#body ul,#body ol{padding-left:1.55em;margin:.65em 0 1em}#body li{padding-left:.14em;margin:.25em 0}#body li p{margin:0}#body blockquote{border-left:3px solid var(--accent);margin:1.1em 0;padding:.25em 1em;color:var(--muted);background:var(--soft);border-radius:0 6px 6px 0}#body hr{border:0;border-top:1px solid var(--line);margin:1.7em 0}
#body pre{white-space:pre;overflow:auto;background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:16px;line-height:1.55;font-size:.82em;margin:1em 0}#body code,#body kbd,#body samp{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.9em;background:var(--soft);border-radius:4px;padding:.12em .3em}#body pre code{font-size:inherit;padding:0;background:none}
#body table{border-collapse:collapse;font-size:.88em;min-width:100%}.table-wrap{overflow-x:auto;margin:1em 0;border:1px solid var(--line);border-radius:8px}#body th,#body td{padding:.55em .75em;text-align:left;border:1px solid var(--line);vertical-align:top}#body th{background:var(--soft);font-weight:650}#body .sc-visual{max-width:100%;overflow:auto;margin:.85em 0;text-align:center;border-radius:8px}#body .sc-visual img{display:block;max-width:100%;height:auto;object-fit:contain;border-radius:7px;margin:0 auto}#body .sc-visual svg{display:block;max-width:100%;height:auto;margin:auto}#body .sc-mermaid{padding:12px;border:1px solid var(--line);background:var(--soft)}#body .sc-visual-caption,#body .sc-visual-note{font-size:.78em;color:var(--muted);display:block;line-height:1.5;margin:7px 0}#body .sc-media-button{font-size:.82em;max-width:100%}#body .sc-layout-grid{display:grid;grid-template-columns:repeat(var(--sc-columns,2),minmax(0,1fr));gap:12px;margin:12px 0}#reader[data-mode="left"] .sc-layout-grid,#reader[data-mode="right"] .sc-layout-grid{grid-template-columns:repeat(2,minmax(0,1fr))}@media(max-width:560px){#body .sc-layout-grid{grid-template-columns:1fr!important}}#body math{font-size:1em;max-width:100%}#body math[display="block"]{display:block;overflow:auto;margin:1em 0}#body a{color:var(--accent);text-underline-offset:3px}#body mark{background:#f4d472;color:#312a12}
#body ol.sc-steps{--sc-step-label:6rem;list-style:none;margin:1em 0;padding:.75em;border:1px solid var(--line);border-radius:10px}
#body .sc-steps>li{position:relative;display:grid;grid-template-columns:minmax(0,var(--sc-step-label)) minmax(0,1fr);align-items:center;gap:.75em;margin:0}
#body .sc-steps>li+li{margin-top:1.2em}
#body .sc-steps>li>div:first-child{padding:.35em;text-align:center;font-weight:650;border-radius:6px;background:var(--soft);overflow-wrap:anywhere}
#body .sc-steps>li>p{margin:0;min-width:0}
#body .sc-steps>li+li::before{content:"";position:absolute;top:-.9em;left:calc(var(--sc-step-label) / 2);width:.42em;height:.42em;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:translateX(-50%) rotate(45deg)}
#body ol.sc-steps-numbered{--sc-step-label:2.5rem}
#body .sc-steps-numbered>li{align-items:start}
#body .sc-steps-numbered>li>div>p{margin:0}
#body .sc-steps-numbered>li>div>p+p{margin-top:.2em}
#body figure{margin:1em 0}#body details{border:1px solid var(--line);border-radius:8px;padding:9px 12px;margin:.65em 0}#body summary{cursor:pointer;font-weight:600}.empty-title{font-size:22px;letter-spacing:-.025em;margin:0 0 8px}.empty-sub{color:var(--muted);margin:0 0 20px}#paste{width:100%;min-height:210px;resize:vertical;padding:13px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:10px;font-size:15px;line-height:1.6}#loadPaste{margin-top:10px}#status{font-size:12px;color:var(--muted);padding:7px 18px;border-top:1px solid var(--line);background:var(--surface);min-height:32px}
@media(max-width:720px){#reader[data-mode]{inset:0;width:auto;min-width:0;max-width:none}#scroller{padding:24px 19px 80px}.top{padding:9px 12px}#settings{padding:9px 12px}#status{padding-bottom:calc(7px + env(safe-area-inset-bottom,0px))}.brand{font-size:15px}}
`;
if(typeof CSSStyleSheet==='function'&&'adoptedStyleSheets' in root){
 const sheet=new CSSStyleSheet();
 sheet.replaceSync(styles);
 root.adoptedStyleSheets=[sheet];
}
const corners={'top-left':'왼쪽 위','top-right':'오른쪽 위','bottom-left':'왼쪽 아래','bottom-right':'오른쪽 아래'};
const defaultCorner='bottom-left';
function toolbarMarkup(id,label,actions,hidden=false){
 const options=Object.entries(corners).map(([value,name])=>`<option value="${value}">${name}</option>`).join('');
 return `<div id="${id}" class="corner-tools" role="group" aria-label="${label}" data-corner="${defaultCorner}" ${hidden?'hidden':''}>
 <button id="${id}Trigger" class="corner-trigger" type="button" aria-label="${label}" aria-controls="${id}Actions" aria-expanded="false" title="${label} · 드래그하여 이동">▤</button>
 <div id="${id}Actions" class="corner-actions" hidden>${actions}<select id="${id}Corner" aria-label="도구 위치">${options}</select></div>
 </div>`;
}
root.innerHTML=`${root.adoptedStyleSheets?.length?'':'<style>'+styles+'</style>'}
${toolbarMarkup('dock','readglint 도구','<button id="open" class="primary" aria-label="readglint 답변 선택" title="Shift+클릭: 현재 탭">새 탭 읽기</button><button id="openHere">현재 탭에서 읽기</button><button id="selected" hidden>선택한 부분 읽기</button><button id="resume" hidden>최근 문서</button><button id="pasteOpen" aria-label="텍스트 붙여넣기">붙여넣기</button>')}
<button id="hover" class="primary" title="Shift+클릭: 현재 탭" hidden>새 탭에서 원본 보기</button><div id="outline" hidden></div><div id="toast" role="status" aria-live="polite" hidden></div>
${toolbarMarkup('autoBar','답변 찾기 도구','<strong role="status">답변을 자동으로 찾는 중…</strong><button id="autoManual">직접 선택</button>',true)}
${toolbarMarkup('nativeBar','readglint · 원본 집중 도구','<button id="nativeStart" aria-label="답변 처음으로">처음</button><button id="nativeEnd" aria-label="답변 끝으로">끝</button><button id="nativeNewTab">새 탭에서 집중 읽기</button><button id="nativeSnapshot">독립 패널로</button><button id="nativeClose" class="primary">원래 화면</button>',true)}
<section id="reader" role="region" aria-label="readglint Reader" data-mode="full" data-theme="auto" hidden>
<header class="top"><div class="brand"><span class="book" aria-hidden="true">▤</span>readglint Reader</div><div class="tools">
<select id="history" aria-label="최근 읽은 문서" hidden></select><select id="toc" aria-label="목차" hidden></select>
<select id="mode" aria-label="읽기 화면 배치"><option value="full">전체 화면</option><option value="left">왼쪽 패널</option><option value="right">오른쪽 패널</option></select>
<button id="style" aria-expanded="false" aria-label="글자 및 화면 설정">Aa</button><button id="copy" hidden>텍스트 복사</button><button id="remove" hidden>문서 지우기</button><button id="close" aria-label="읽기 모드 닫기" class="icon">×</button>
</div></header>
<div id="settings" hidden><label>글자 크기 <input id="size" type="range" min="14" max="26" step="1" value="18"><span id="sizeVal">18</span></label><label>테마 <select id="theme"><option value="auto">시스템</option><option value="light">밝게</option><option value="sepia">종이</option><option value="dark">어둡게</option></select></label><label>패널 폭 <input id="width" type="range" min="34" max="70" value="44"></label></div>
<div id="scroller" tabindex="0"><div id="meta" hidden><span id="provider" class="provider"></span><span id="label"></span><a id="source" target="_blank" rel="noopener noreferrer" hidden>원본 대화 보기</a><span id="notice" hidden></span></div><article id="body" hidden></article><div id="empty" hidden><h1 class="empty-title">읽을 답변 붙여넣기</h1><p class="empty-sub">ChatGPT, Claude, Gemini에서 답변을 복사한 뒤 여기에 붙여넣으세요.</p><textarea id="paste" aria-label="읽을 답변" placeholder="답변 Markdown 또는 텍스트를 붙여넣으세요."></textarea><button id="loadPaste" class="primary">읽기 시작</button></div></div>
<footer id="status" role="status" aria-live="polite">답변은 현재 탭에만 보관됩니다.</footer>
</section>`;
document.documentElement.appendChild(host);
const $=id=>root.getElementById(id), reader=$('reader'), dock=$('dock'), scroller=$('scroller'), body=$('body'), hover=$('hover'), outline=$('outline');
const extensionAPI=globalThis.browser||globalThis.chrome;
const toolbarIds=['dock','nativeBar','autoBar'];
const cornerKey='sidechat-toolbar-corner';
const cornerStorage=extensionAPI?.storage?.local;
let cornerChanged=false;
function applyCorner(value){
 const corner=Object.hasOwn(corners,value)?value:defaultCorner;
 for(const id of toolbarIds){
  $(id).dataset.corner=corner;
  $(id+'Corner').value=corner;
 }
}
function saveCorner(value){
 if(!Object.hasOwn(corners,value))return;
 cornerChanged=true;
 applyCorner(value);
 if(cornerStorage)void cornerStorage.set({[cornerKey]:value}).catch(()=>{});
}
function wireToolbar(id){
 const group=$(id),trigger=$(id+'Trigger'),actions=$(id+'Actions'),position=$(id+'Corner');
 let hovered=false,opened=false,drag=null,ignoreClick=false;
 function render(){
  const expanded=!group.hidden&&(hovered||opened)&&!drag?.moved;
  actions.hidden=!expanded;
  trigger.setAttribute('aria-expanded',String(expanded));
 }
 function reset(){
  hovered=false;opened=false;drag=null;render();
 }
 group.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=true;render();}});
 group.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovered=false;render();}});
 group.addEventListener('focusin',e=>{
  if(e.target!==trigger&&e.target.matches(':focus-visible')){opened=true;render();}
 });
 group.addEventListener('focusout',e=>{
  if(!group.contains(e.relatedTarget)){opened=false;render();}
 });
 document.addEventListener('pointerdown',e=>{if(opened&&!e.composedPath().includes(group))reset();},true);
 trigger.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  ignoreClick=false;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,pointer:e.pointerType,moved:false};
  trigger.setPointerCapture(e.pointerId);
 });
 trigger.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
  drag.moved=true;
  render();
 });
 trigger.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const {moved,pointer}=drag;
  if(moved){
   const vertical=e.clientY<innerHeight/2?'top':'bottom';
   const horizontal=e.clientX<innerWidth/2?'left':'right';
   saveCorner(vertical+'-'+horizontal);
   ignoreClick=true;
   reset();
  }else{
   drag=null;
   if(pointer!=='mouse')hovered=false;
   render();
  }
 });
 trigger.addEventListener('lostpointercapture',()=>{if(drag)reset();});
 trigger.addEventListener('click',e=>{
  if(ignoreClick&&e.detail!==0){ignoreClick=false;return;}
  if(e.detail===0||!hovered){opened=!opened;render();}
 });
 position.addEventListener('change',()=>saveCorner(position.value));
 return {
  show(visible){group.hidden=!visible;reset();},
  dismiss(){
   if(actions.hidden)return;
   trigger.focus();
   reset();
  }
 };
}
const toolbars=Object.fromEntries(toolbarIds.map(id=>[id,wireToolbar(id)]));
applyCorner(defaultCorner);
extensionAPI?.storage?.onChanged?.addListener((changes,area)=>{
 if(area!=='local'||!Object.hasOwn(changes,cornerKey))return;
 cornerChanged=true;
 applyCorner(changes[cornerKey].newValue);
});
if(cornerStorage)void cornerStorage.get(cornerKey).then(items=>{
 if(!cornerChanged)applyCorner(items[cornerKey]);
}).catch(()=>{});

const documents=[];let active=null,hoverTarget=null,selecting=false,selectionSnapshot=null,toastTimer,hoverTimer,selectorTimer,lastURL=location.href,readerTab=false,pickHere=false,autoFinding=false,autoTimer=null,opening=false,claimGeneration=0;
const native=globalThis.SidechatNativeFocus?.create(document,window,{exclude:host,onLost:()=>{finishNativeUI();toast('원본 답변 위치가 변경되었습니다. 다시 선택하세요.');}});
function finishNativeUI(){toolbars.nativeBar.show(false);toolbars.dock.show(reader.hidden);selectionSnapshot=null;$('selected').hidden=true;}
function closeNative(restore=true){native?.stop(restore);finishNativeUI();}
function startNative(target){
 if(!target?.isConnected){toast('답변 위치가 바뀌었습니다. 다시 선택하세요.');return false;}
 if(!target?.isConnected||!native?.start(target))return false;
 cancelAuto();cancelPick();hideHover();reader.hidden=true;
 toolbars.dock.show(false);toolbars.nativeBar.show(true);$('toast').hidden=true;selectionSnapshot=null;$('selected').hidden=true;return true;
}
const targetLocator=globalThis.SidechatFocusTarget;
function defaultLabel(){return readerTab?'원본 집중 모드':'새 탭 읽기';}
function beginPick(here=false){selecting=true;pickHere=here||readerTab;hideHover();$('open').textContent='답변 클릭 · 취소';toast('원본 그대로 보고 싶은 답변을 클릭하세요.');}
function cancelAuto(){
 claimGeneration++;
 if(autoTimer!==null)clearTimeout(autoTimer);
 autoTimer=null;
 if(autoFinding&&reader.hidden&&!native?.active)toolbars.dock.show(true);
 autoFinding=false;
 toolbars.autoBar.show(false);
}
async function openInNewTab(target){
 if(opening)return;
 if(!target?.isConnected){toast('답변 위치가 바뀌었습니다. 다시 선택하세요.');return;}
 const locator=targetLocator?.describe(target,provider,core);
 if(!locator||!extensionAPI?.runtime?.sendMessage){toast('새 탭 기능을 사용할 수 없습니다. 현재 탭에서 읽기를 선택하세요.');return;}
 hideHover();cancelPick();opening=true;
 try{
  const response=await extensionAPI.runtime.sendMessage({type:'sidechat:open-focus',url:location.href,target:locator});
  if(response?.manual)toast('대화를 새 탭에 열었습니다. 새 탭에서 현재 탭에서 읽기를 눌러 답변을 선택하세요.');
  else if(!response?.ok)toast('새 탭을 열지 못했습니다. 현재 탭에서 읽기를 선택하세요.');
 }catch{toast('새 탭을 열지 못했습니다. 현재 탭에서 읽기를 선택하세요.');}
 finally{opening=false;}
}
function openOrFocus(target,here=false){
 if(!here&&!readerTab){void openInNewTab(target);return;}
 if(!startNative(target))toast('원본 집중 모드를 시작할 수 없습니다. 답변을 다시 선택하세요.');
}
function markReaderTab(){
 readerTab=true;
 $('openHere').hidden=true;
 cancelPick();
 hover.textContent='원본 집중 보기';
}
function beginAuto(ticket){
 cancelAuto();markReaderTab();autoFinding=true;
 toolbars.dock.show(false);toolbars.autoBar.show(true);
 const expires=Math.min(ticket.expires,Date.now()+45000);
 function attempt(){
  if(!autoFinding)return;
  if(!targetLocator.sameConversation(location.href,ticket.url)){cancelAuto();return;}
  let match=null;
  try{match=targetLocator.locate(document,ticket.target,core);}catch{}
  if(match&&startNative(match))return;
  if(Date.now()>=expires){cancelAuto();beginPick(true);toast('같은 답변을 자동으로 찾지 못했습니다. 이 탭에서 원하는 답변을 직접 클릭하세요.');return;}
  autoTimer=setTimeout(attempt,500);
 }
 attempt();
}
async function claimAuto(generation=claimGeneration,tries=0){
 if(generation!==claimGeneration||!extensionAPI?.runtime?.sendMessage||!targetLocator)return;
 const requestURL=location.href;
 let response;
 try{response=await extensionAPI.runtime.sendMessage({type:'sidechat:claim-focus',url:requestURL});}catch{}
 if(generation!==claimGeneration||!targetLocator.sameConversation(requestURL,location.href))return;
 const ticket=response?.ticket;
 if(ticket&&targetLocator.valid(ticket.target)&&targetLocator.sameConversation(location.href,ticket.url)&&ticket.target.provider===provider&&ticket.expires>Date.now()){
  beginAuto(ticket);
 }else if(response?.pending&&tries>=15){
  markReaderTab();beginPick(true);
  toast('원본 대화가 새 탭에 로드되지 않았습니다. 열린 탭에서 답변을 선택하세요.');
 }else if(response?.pending||(!response?.ok&&tries<2)){
  autoTimer=setTimeout(()=>void claimAuto(generation,tries+1),700);
 }
}
function announce(msg){$('status').textContent=msg;}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500);}
function inExtension(event){return event.composedPath?.().includes(host);}
function rememberScroll(){if(active&&!reader.hidden)active.scroll=scroller.scrollTop;}
function hideHover(){hover.hidden=true;hoverTarget=null;}
function cancelPick(){selecting=false;pickHere=false;outline.hidden=true;$('open').textContent=defaultLabel();}
function showReader(){cancelAuto();if(native?.active)closeNative();cancelPick();hideHover();reader.hidden=false;toolbars.dock.show(false);$('toast').hidden=true;}
function updateHistory(){
 const list=$('history');list.replaceChildren();
 for(const d of documents){const o=document.createElement('option');o.value=d.id;o.textContent=d.title.length>38?d.title.slice(0,38)+'…':d.title;list.appendChild(o);}
 list.hidden=!documents.length;list.value=active?.id||'';
 $('resume').hidden=!documents.length;
}
function renderDocument(d){
 rememberScroll();active=d;showReader();$('empty').hidden=true;$('meta').hidden=false;body.hidden=false;
 $('provider').textContent=core.providers[d.provider]?.name||'AI';$('label').textContent=d.label;
 const a=$('source');a.hidden=!d.source;if(d.source)a.href=d.source;else a.removeAttribute('href');
 $('notice').hidden=!d.truncated;$('notice').textContent=d.truncated?'답변이 매우 길어 일부만 가져왔습니다. 원본을 확인하세요.':'';
 body.replaceChildren();const heads=core.render(document,d.nodes,body);
 const toc=$('toc');toc.replaceChildren();const first=document.createElement('option');first.value='';first.textContent='목차';toc.appendChild(first);
 for(let i=0;i<heads.length;i++){const o=document.createElement('option');o.value=String(i);o.textContent='  '.repeat(Math.max(0,heads[i].level-1))+heads[i].text.slice(0,65);toc.appendChild(o);}
 toc.hidden=!heads.length;toc.onchange=()=>{const head=heads[Number(toc.value)];if(toc.value!==''&&head){const delta=head.el.getBoundingClientRect().top-scroller.getBoundingClientRect().top;scroller.scrollTop+=delta-20;}toc.value='';};
 $('copy').hidden=false;$('remove').hidden=false;updateHistory();
 const offset=d.scroll||0;scroller.scrollTop=offset;requestAnimationFrame(()=>{if(active===d)scroller.scrollTop=offset;});
 announce('고정된 답변 · 원본 채팅과 독립적으로 읽을 수 있습니다.');
}
function add(d){if(!d){toast('읽을 텍스트가 없습니다. 답변을 드래그하거나 붙여넣기를 이용하세요.');return;}rememberScroll();documents.unshift(d);if(documents.length>12)documents.pop();renderDocument(d);}
function captureAnswer(target,label='답변 스냅샷'){if(!target?.isConnected){toast('답변 위치가 바뀌었습니다. 다시 선택하세요.');return;}add(core.capture(target,provider,location.href,label));}
function renderPaste(){rememberScroll();active=null;showReader();body.hidden=true;$('meta').hidden=true;$('empty').hidden=false;$('copy').hidden=true;$('remove').hidden=true;$('toc').hidden=true;updateHistory();scroller.scrollTop=0;announce('직접 붙여넣는 방식은 사이트의 답변 구조와 관계없이 사용할 수 있습니다.');$('paste').focus();}
function closeReader(){rememberScroll();reader.hidden=true;toolbars.dock.show(true);selectionSnapshot=null;$('selected').hidden=true;$('resume').hidden=!documents.length;cancelPick();}
function positionHover(){if(!hoverTarget?.isConnected||selecting||!reader.hidden||native?.active||autoFinding){hideHover();return;}const r=hoverTarget.getBoundingClientRect();if(r.bottom<40||r.top>innerHeight-40||r.width<15){hideHover();return;}hover.hidden=false;const w=hover.getBoundingClientRect().width||108;hover.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';hover.style.top=Math.max(40,Math.min(innerHeight-44,r.top+4))+'px';}
function highlight(el){if(!el){outline.hidden=true;return;}const r=el.getBoundingClientRect(),left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);if(right<=left||bottom<=top){outline.hidden=true;return;}Object.assign(outline.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});outline.hidden=false;}
function selectionChanged(){if(!reader.hidden||selecting||native?.active||autoFinding)return;const sel=window.getSelection();if(!sel||sel.isCollapsed||!sel.rangeCount||!sel.toString().trim()){selectionSnapshot=null;$('selected').hidden=true;return;}const range=sel.getRangeAt(0),el=range.commonAncestorContainer?.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer?.parentElement;if(!el||el.getRootNode?.()!==document||el.closest('textarea,input,[contenteditable="true"],[role="textbox"]')){selectionSnapshot=null;$('selected').hidden=true;return;}
 try{selectionSnapshot=core.capture(range.cloneContents(),provider,location.href,'선택한 부분');if(!selectionSnapshot)selectionSnapshot=core.fromText(sel.toString(),provider,location.href);$('selected').hidden=!selectionSnapshot;}catch{selectionSnapshot=core.fromText(sel.toString(),provider,location.href);$('selected').hidden=!selectionSnapshot;}
}
dock.addEventListener('pointerdown',e=>{if(e.target===$('selected'))e.preventDefault();});
$('selected').addEventListener('click',()=>{const snap=selectionSnapshot;if(snap)add(snap);else toast('답변 텍스트를 다시 드래그하세요.');});
$('open').addEventListener('click',e=>{cancelAuto();if(selecting){cancelPick();toast('답변 선택을 취소했습니다.');return;}beginPick(e.shiftKey);});
$('openHere').addEventListener('click',()=>{
 cancelAuto();
 if(selecting){cancelPick();return;}
 beginPick(true);
});
$('resume').addEventListener('click',()=>{if(documents.length)renderDocument(active||documents[0]);});
$('pasteOpen').addEventListener('click',renderPaste);
$('paste').addEventListener('paste',e=>core.rememberPaste(e,provider,location.href));
$('loadPaste').addEventListener('click',()=>{const d=core.readPaste($('paste'),provider,location.href);if(d){$('paste').value='';add(d);}else announce('붙여넣을 텍스트를 입력하세요.');});
hover.addEventListener('pointerdown',e=>e.preventDefault());
hover.addEventListener('click',e=>{const target=hoverTarget;void openOrFocus(target,e.shiftKey);});
$('autoManual').addEventListener('click',()=>{cancelAuto();beginPick(true);});
$('close').addEventListener('click',closeReader);
$('nativeClose').addEventListener('click',()=>closeNative());
$('nativeStart').addEventListener('click',()=>native?.jump('start'));
$('nativeEnd').addEventListener('click',()=>native?.jump('end'));
$('nativeNewTab').addEventListener('click',()=>void openInNewTab(native?.target));
$('nativeSnapshot').addEventListener('click',()=>{const target=native?.target;closeNative();if(target)captureAnswer(target,'답변 스냅샷');});
$('history').addEventListener('change',()=>{const d=documents.find(d=>d.id===$('history').value);if(d)renderDocument(d);});
$('remove').addEventListener('click',()=>{if(!active)return;const i=documents.indexOf(active);if(i>=0)documents.splice(i,1);active=null;if(documents.length)renderDocument(documents[0]);else renderPaste();announce('고정한 문서를 현재 탭에서 삭제했습니다.');});
$('style').addEventListener('click',()=>{$('settings').hidden=!$('settings').hidden;$('style').setAttribute('aria-expanded',String(!$('settings').hidden));});
$('mode').addEventListener('change',()=>{reader.dataset.mode=$('mode').value;});
$('theme').addEventListener('change',()=>{reader.dataset.theme=$('theme').value;});
$('size').addEventListener('input',()=>{reader.style.setProperty('--fontSize',$('size').value+'px');$('sizeVal').textContent=$('size').value;});
$('width').addEventListener('input',()=>reader.style.setProperty('--panelWidth',$('width').value+'vw'));
$('copy').addEventListener('click',async()=>{if(!active)return;const text=core.plainText(active.nodes);try{await navigator.clipboard.writeText(text);announce('답변 텍스트를 복사했습니다.');}catch{announce('클립보드에 접근할 수 없습니다. 읽기 화면의 텍스트를 드래그하여 복사하세요.');}});
document.addEventListener('pointerover',e=>{if(inExtension(e)||!reader.hidden||selecting||native?.active||autoFinding)return;const candidate=core.findAnswer(e.target,provider);if(candidate){clearTimeout(hoverTimer);hoverTarget=candidate;positionHover();}else{clearTimeout(hoverTimer);hoverTimer=setTimeout(hideHover,450);}},true);
hover.addEventListener('pointerenter',()=>clearTimeout(hoverTimer));
document.addEventListener('pointermove',e=>{if(selecting&&!inExtension(e))highlight(core.findManual(e.target,provider));},true);
document.addEventListener('click',e=>{if(!selecting||inExtension(e))return;const target=core.findManual(e.target,provider);if(!target){toast('답변의 본문을 클릭하거나 취소한 뒤 텍스트를 드래그하세요.');return;}e.preventDefault();e.stopImmediatePropagation();const here=pickHere||e.shiftKey;cancelPick();void openOrFocus(target,here);},true);
document.addEventListener('selectionchange',()=>{clearTimeout(selectorTimer);selectorTimer=setTimeout(selectionChanged,120);});
document.addEventListener('pointerup',e=>{if(!inExtension(e)){clearTimeout(selectorTimer);selectorTimer=setTimeout(selectionChanged,40);}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(selecting||!reader.hidden||native?.active||autoFinding)){e.preventDefault();e.stopPropagation();if(autoFinding)cancelAuto();else if(selecting)cancelPick();else if(native?.active)closeNative();else closeReader();}else if(e.key==='Escape'&&inExtension(e))toolbars.dock.dismiss();},true);
document.addEventListener('scroll',()=>{if(hoverTarget&&reader.hidden)positionHover();if(selecting)outline.hidden=true;},true);
window.addEventListener('resize',()=>{if(hoverTarget)positionHover();if(selecting)outline.hidden=true;});
setInterval(()=>{if(native?.active&&!native.target?.isConnected){closeNative(false);toast('원본 답변 위치가 변경되었습니다. 다시 선택하세요.');}if(!targetLocator.sameConversation(lastURL,location.href)){cancelAuto();if(native?.active)closeNative(false);lastURL=location.href;hideHover();cancelPick();selectionSnapshot=null;$('selected').hidden=true;}},600);
void claimAuto();
})();
