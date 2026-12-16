const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'../extension');
const core=require(path.join(dir,'reader-core.js')), nativeFocus=require(path.join(dir,'native-focus.js'));
const MARK=nativeFocus.MARK, locator=require(path.join(dir,'focus-target.js'));
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const src=fs.readFileSync(path.join(dir,'content.js'),'utf8');
let passed=0,failed=0;
function test(label,fn){try{fn();passed++;console.log('PASS '+label)}catch(e){failed++;console.log('FAIL '+label+'\n'+e.stack)}}
class Text {constructor(text){this.nodeType=3;this.nodeValue=text;this.parentElement=null;}get textContent(){return this.nodeValue}}
class Element {
 constructor(tag,attrs={},children=[]){this.nodeType=1;this.localName=tag.toLowerCase();this.tagName=tag.toUpperCase();this.attrs={...attrs};this.childNodes=[];this.parentElement=null;this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};this.hidden='hidden'in attrs;this.value=attrs.value||'';this.scrollTop=0;this.scrollLeft=0;this.listeners={};this.isConnected=true;this.classList={contains:cls=>(this.getAttribute('class')||'').split(/\s+/).includes(cls)};for(const c of children)this.appendChild(typeof c==='string'?new Text(c):c);}
 get attributes(){return Object.entries(this.attrs).map(([name,value])=>({name,value:String(value)}))}
 get children(){return this.childNodes.filter(c=>c.nodeType===1)}
 get firstChild(){return this.childNodes[0]}
 set className(v){this.attrs.class=v}get className(){return this.attrs.class||''}
 get id(){return this.attrs.id||''}set id(v){this.attrs.id=v}
 get textContent(){return this.childNodes.map(c=>c.textContent).join('')}
 set textContent(v){this.replaceChildren(new Text(String(v)))}
 appendChild(e){e.parentElement=this;this.childNodes.push(e);return e}
 prepend(e){e.parentElement=this;this.childNodes.unshift(e)}
 replaceChildren(...children){this.childNodes=[];for(const c of children)this.appendChild(typeof c==='string'?new Text(c):c)}
 getAttribute(k){return Object.hasOwn(this.attrs,k)?String(this.attrs[k]):null}
 hasAttribute(k){return Object.hasOwn(this.attrs,k)}
 setAttribute(k,v){this.attrs[k]=String(v)}
 removeAttribute(k){delete this.attrs[k]}
 matches(s){return s.split(',').some(sel=>{sel=sel.trim();const tag=sel.match(/^[a-z][\w-]*/i)?.[0];if(tag&&this.localName!==tag.toLowerCase())return false;const id=sel.match(/#([\w-]+)/)?.[1];if(id&&this.id!==id)return false;for(const c of sel.matchAll(/\.([\w-]+)/g))if(!this.classList.contains(c[1]))return false;for(const m of sel.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)){const v=this.getAttribute(m[1]);if(v===null||m[2]!==undefined&&m[2]!==v)return false;}return true})}
 closest(s){for(let p=this;p;p=p.parentElement)if(p.matches(s))return p;return null}
 querySelectorAll(s){return this.children.flatMap(c=>[...(c.matches(s)?[c]:[]),...c.querySelectorAll(s)])}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 getBoundingClientRect(){return {left:100,right:800,top:100,bottom:600,width:700,height:500}}
 getRootNode(){return currentDocument}
 addEventListener(t,fn){(this.listeners[t]??=[]).push(fn)}
 fire(t,props={}){const e={type:t,target:this,composedPath:()=>[this],preventDefault(){this.prevented=true},stopPropagation(){},stopImmediatePropagation(){},...props};for(const f of this.listeners[t]||[])f(e);if(t==='change')this.onchange?.(e);return e}
 scrollIntoView(opts){this.lastScroll=opts;}
 focus(){}
 setPointerCapture(){}
 click(){this.fire('click')}
 attachShadow(){const map=new Map();this.shadowRoot={getElementById:id=>map.get(id),set innerHTML(html){for(const m of html.matchAll(/<([a-z]+)\b([^<>]*?\bid="([^"]+)"[^<>]*)>/gi)){const attrs={id:m[3]};if(/\bhidden\b/.test(m[2]))attrs.hidden='';const value=m[2].match(/\bvalue="([^"]*)"/);if(value)attrs.value=value[1];const e=new Element(m[1],attrs);map.set(m[3],e);} }};return this.shadowRoot;}
}
const E=(t,a={},...c)=>new Element(t,a,c);
class Fragment extends Element{constructor(children){super('fragment',{},children);this.nodeType=11}}
let currentDocument;
function makeDocument(content){
 const html=E('html',{},E('body',{},content)), listeners={};
 const doc={documentElement:html,body:html.children[0],querySelectorAll:s=>html.querySelectorAll(s),getElementById:id=>html.querySelector('#'+id),createElement:t=>E(t),createTextNode:t=>new Text(t),createElementNS:(ns,t)=>{const el=E(t);el.namespaceURI=ns;return el},addEventListener:(t,fn)=>{(listeners[t]??=[]).push(fn)},fire:(t,target,props={})=>{const e={type:t,target,composedPath:()=>[target],preventDefault(){this.prevented=true},stopPropagation(){},stopImmediatePropagation(){},...props};for(const f of listeners[t]||[])f(e);return e}};
 currentDocument=doc;return doc;
}
const providers=[
 ['chatgpt','chatgpt.com',()=>E('div',{'data-message-author-role':'assistant'},E('div',{class:'markdown'},E('h2',{},'가상 메모리'),E('p',{},'MMU는 주소를 변환합니다.'),E('pre',{},E('code',{},'const x = 3;\n  return x;'))),E('button',{},'복사'))],
 ['claude','claude.ai',()=>E('div',{'data-testid':'assistant-message'},E('div',{class:'font-claude-response'},E('h2',{},'Claude 설명'),E('p',{},'MMU 설명')),E('button',{},'Retry'))],
 ['gemini','gemini.google.com',()=>E('model-response',{},E('message-content',{},E('h2',{},'Gemini 설명'),E('p',{},'MMU 설명')),E('button',{},'Share'))]
];
test('Manifest scopes exactly four approved hosts + seven local scripts and CSS; only session storage permission',()=>{assert.equal(manifest.name,'readglint');assert.equal(manifest.version,'0.4.6');assert.deepEqual(manifest.content_scripts[0].matches,['https://chatgpt.com/*','https://chat.openai.com/*','https://claude.ai/*','https://gemini.google.com/*']);assert.deepEqual(manifest.permissions,['storage']);for(const file of manifest.background.scripts)assert(fs.existsSync(path.join(dir,file)));assert(!manifest.host_permissions);for(const file of manifest.content_scripts[0].js)assert(fs.existsSync(path.join(dir,file)));assert.deepEqual(manifest.content_scripts[0].css,['native-focus.css']);assert(fs.existsSync(path.join(dir,'native-focus.css')));});
for(const [provider,host,make] of providers)test(provider+' whole answer capture and toolbar exclusion',()=>{const answer=make();makeDocument(answer);assert.equal(core.providerFor(host),provider);const target=answer.querySelector('p');assert.equal(core.findAnswer(target,provider),answer);const d=core.capture(answer,provider,'https://'+host+'/c/test','답변');assert.match(core.plainText(d.nodes),/MMU/);assert.equal(core.headings(d.nodes).length,1);assert.doesNotMatch(core.plainText(d.nodes),/복사|Retry|Share/);});
test('Shared ChatGPT pages focus the complete assistant row using its message ID',()=>{
 const source=E('li',{'data-message-role':'assistant',id:'f5a9acfb-aede-4fd8-9b2e-6783dc075af0'},
  E('h2',{},'Neighbor State'),E('p',{},'A diagram follows'));
 const user=E('li',{'data-message-role':'user'},E('p',{},'Question'));
 makeDocument(E('ol',{},user,source));
 const title=source.querySelector('h2');
 assert.equal(core.findAnswer(title,'chatgpt'),source);
 assert.equal(core.findManual(title,'chatgpt'),source);
 assert.equal(core.capture(source,'chatgpt','https://chatgpt.com/share/example','Answer').nodes[0].tag,'article');
 assert.equal(core.findManual(user.querySelector('p'),'chatgpt'),null);
 const descriptor=locator.describe(source,'chatgpt',core);
 assert.deepEqual(descriptor.ids,[{attr:'id',value:source.id}]);
 const actual=E('li',{'data-message-role':'assistant',id:source.id},E('p',{},'Hydrated answer with a diagram'));
 const duplicate=E('li',{'data-message-role':'assistant',id:'dda96ac6-fa88-4db1-9fe0-c2d368d2f351'},E('p',{},'A diagram follows'));
 const reload=makeDocument(E('ol',{},duplicate,actual));
 assert.equal(locator.locate(reload,descriptor,core),actual);
});
test('Generated state diagrams retain their ordered rows and label-description layout',()=>{
 const generatedBox=(...children)=>E('div',{'data-d-component':'box','data-d-direction':'col'},...children);
 const generatedRow=(...children)=>E('div',{'data-d-component':'row','data-d-direction':'row'},...children);
 const generatedText=text=>E('p',{'data-d-component':'text'},text);
 const step=(label,description)=>generatedRow(generatedBox(generatedText(label)),generatedText(description));
 const connector=generatedRow(generatedBox(E('svg',{'aria-hidden':'true','data-d-component':'icon'})));
 const widget=generatedBox(step('Init','Hello received'),connector,step('Full','Synchronization complete'));
 const doc=makeDocument(widget),out=E('article');
 const captured=core.capture(widget,'chatgpt','https://chatgpt.com/share/example','Answer');
 core.render(doc,captured.nodes,out);
 const list=out.querySelector('ol.sc-steps');
 assert.equal(list.getAttribute('role'),'list');
 assert.deepEqual(list.children.map(item=>item.children[0].textContent),['Init','Full']);
 assert.deepEqual(list.children.map(item=>item.children[1].textContent),['Hello received','Synchronization complete']);
 assert.match(core.plainText(captured.nodes),/Init\nHello received/);
 assert.equal(out.querySelector('svg'),null);
 const other=generatedBox(step('A','One'),generatedText('A paragraph, not a connector'),step('B','Two'));
 const genericOutput=E('article');
 core.render(makeDocument(other),core.snapshotTree(other,'https://chatgpt.com/share/example').nodes,genericOutput);
 assert.equal(genericOutput.querySelector('ol.sc-steps'),null);
 const numbered=(number,title,description)=>generatedRow(generatedBox(generatedText(number)),
  generatedBox(E('p',{'data-d-component':'text'},E('span',{},title)),generatedText(description)));
 const process=generatedBox(numbered('01','Discovery','Find peers'),connector,numbered('02','Synchronization','Share state'));
 const processDoc=makeDocument(process),processOutput=E('article');
 const processCapture=core.capture(process,'chatgpt','https://chatgpt.com/share/example','Process');
 core.render(processDoc,processCapture.nodes,processOutput);
 const numberedList=processOutput.querySelector('ol.sc-steps.sc-steps-numbered');
 assert.deepEqual(numberedList.children.map(item=>item.children[0].textContent),['01','02']);
 assert.deepEqual(numberedList.children.map(item=>item.children[1].children.map(p=>p.textContent)),
  [['Discovery','Find peers'],['Synchronization','Share state']]);
 assert.equal(numberedList.children[1].children[1].querySelector('strong').textContent,'Synchronization');

});
test('Rich clipboard keeps generated step layout and edited text uses the plain fallback',()=>{
 const component=(tag,type,children,attributes={})=>E(tag,{'data-d-component':type,...attributes},...children);
 const box=(...children)=>component('div','box',children,{'data-d-direction':'col'});
 const row=(...children)=>component('div','row',children,{'data-d-direction':'row'});
 const line=text=>component('p','text',[text]);
 const fragment=new Fragment([box(row(box(line('Init')),line('Hello received')),
  row(box(component('svg','icon',[],{'aria-hidden':'true'}))),
  row(box(line('Full')),line('Synchronized')))]);
 const doc=makeDocument(E('main'));
 const text='Init\nHello received\nFull\nSynchronized';
 const input={ownerDocument:{createElement:()=>({content:fragment})},value:'',selectionStart:0,selectionEnd:0};
 const event={currentTarget:input,clipboardData:{getData:type=>type==='text/plain'?text:'<div data-d-component="box"></div>'}};
 core.rememberPaste(event,null,'');
 input.value=text;
 const out=E('article');
 core.render(doc,core.readPaste(input,null,'').nodes,out);
 assert.equal(out.querySelector('.sc-steps').children.length,2);
 input.value='';core.rememberPaste(event,null,'');
 input.value='Edited text';
 const edited=core.readPaste(input,null,'');
 assert.equal(core.plainText(edited.nodes),'Edited text');
 assert.equal(edited.nodes[0].tag,'p');
});
test('Reader preserves columns and step connectors from ordinary HTML layout',()=>{
 function arrange(tag,direction,...children){
  const node=E(tag,{},...children);
  Object.assign(node.style,{display:'flex',flexDirection:direction,position:'fixed',backgroundImage:'url(https://example.com/tracker)'});
  return node;
 }
 const row=arrange('x-cards','row',E('p',{},'Input'),E('button',{},'Copy'),E('p',{},'Output'));
 const flow=arrange('section','column',
  arrange('div','row',E('span',{},'Start'),E('p',{},'Read the request')),
  arrange('div','row',E('span',{},'↓')),
  arrange('div','row',E('span',{},'Finish'),E('p',{},'Return the result')));
 const answer=E('article',{},row,flow);
 const doc=makeDocument(answer),out=E('article');
 core.render(doc,core.capture(answer,null,'','Answer').nodes,out);
 const columns=out.querySelector('.sc-layout-grid');
 assert.match(columns.textContent,/InputOutput/);
 assert.equal(columns.style['--sc-columns'],'2');
 assert.equal(columns.style.position,undefined);
 assert.equal(columns.style.backgroundImage,undefined);
 const list=out.querySelector('ol.sc-steps');
 assert.deepEqual(list.children.map(item=>item.children[0].textContent),['Start','Finish']);
 assert.equal(out.querySelector('button'),null);
});
test('Rich paste from other HTML sources preserves table semantics and drops embedded markup',()=>{
 const fragment=new Fragment([
  E('script',{},'bad()'),E('p',{},'Inventory'),
  E('div',{role:'table'},E('div',{role:'rowgroup'},
   E('div',{role:'row'},E('div',{role:'columnheader'},'Part'),E('div',{role:'columnheader'},'Quantity')),
   E('div',{role:'row'},E('div',{role:'rowheader'},'Brackets'),E('div',{role:'cell'},'12')))),
  E('ol',{role:'list',start:'4'},E('li',{role:'listitem'},'Reorder stock'))
 ]);
 const input={ownerDocument:{createElement:()=>({content:fragment})},value:'',selectionStart:0,selectionEnd:0};
 const text='Inventory\nPart Quantity\nBrackets 12\nReorder stock';
 core.rememberPaste({currentTarget:input,clipboardData:{getData:type=>type==='text/plain'?text:'<div role="table"></div>'}},null,'');
 input.value=text;
 const out=E('article');
 core.render(makeDocument(E('main')),core.readPaste(input,null,'').nodes,out);
 assert.equal(out.querySelectorAll('table').length,1);
 assert.deepEqual(out.querySelectorAll('th').map(cell=>cell.getAttribute('scope')),['col','col','row']);
 assert.equal(out.querySelector('td').textContent,'12');
 assert.equal(out.querySelector('ol').getAttribute('start'),'4');
 assert.equal(out.querySelector('script'),null);
 assert.doesNotMatch(out.textContent,/bad\(\)/);
});
test('Hydration comments cannot exhaust the snapshot node budget',()=>{
 const markers=Array.from({length:30},()=>({nodeType:8,textContent:''}));
 const answer=E('div',{},...markers,E('h2',{},'Visible diagram'));
 const captured=core.snapshotTree(answer,'https://chatgpt.com/share/example',{maxNodes:3});
 assert.equal(captured.truncated,false);
 assert.equal(core.plainText(captured.nodes),'Visible diagram');
});
test('Unrecognized DOM explicit semantic selection works, not entire page',()=>{const target=E('p',{},'직접 지정한 설명');const shell=E('main',{},E('div',{},target,E('div',{},'다른 내용')));makeDocument(shell);assert.equal(core.findAnswer(target,'chatgpt'),null);assert.equal(core.findManual(target,'chatgpt'),target);assert.equal(core.findManual(shell,'chatgpt'),null);assert.equal(core.plainText(core.capture(target,'chatgpt','https://chatgpt.com/c/x','직접').nodes),'직접 지정한 설명');});
test('User message, search and native composer are never automatically selected',()=>{const target=E('p',{},'user text');makeDocument(E('div',{'data-message-author-role':'user'},target));assert.equal(core.findAnswer(target,'chatgpt'),null);assert.equal(core.findManual(target,'chatgpt'),null);const text=E('p',{},'draft');makeDocument(E('div',{contenteditable:'true'},text));assert.equal(core.findManual(text,'chatgpt'),null);});
test('Selection range snapshot preserves headings, list, code and table',()=>{const f=new Fragment([E('h2',{},'설명'),E('ul',{},E('li',{},'첫 항목')),E('pre',{},E('code',{class:'language-js'},'  a();\n  b();')),E('table',{},E('tr',{},E('td',{colspan:'2'},'값')))]);const d=core.capture(f,'chatgpt','https://chatgpt.com/c/x','선택');assert.match(core.plainText(d.nodes),/  a\(\);\n  b\(\);/);assert.equal(core.headings(d.nodes)[0].text,'설명');assert.match(JSON.stringify(d.nodes),/"colspan":"2"/);assert.match(JSON.stringify(d.nodes),/"language":"js"/);});
test('Sanitizer removes scripts, event attributes, JavaScript URLs, hidden/UI content and external image fetch',()=>{const f=E('div',{},E('script',{},'bad'),E('button',{},'send'),E('p',{onclick:'attack()',style:'color:red'},'정상'),E('a',{href:'javascript:alert(1)'},'unsafe link'),E('a',{href:'https://example.com/x'},'safe link'),E('img',{src:'https://example.com/tracker',alt:'그림'}),E('span',{'aria-hidden':'true'},'숨김'),E('iframe',{src:'https://example.com'},'iframe'));const d=core.capture(f,'chatgpt','https://chatgpt.com/c/x','답변');const json=JSON.stringify(d.nodes);assert.doesNotMatch(json,/attack|javascript:|숨김|iframe|bad|send|onclick/);assert.match(json,/tracker/);assert.equal(d.nodes[0].children.find(x=>x.visual).visual.auto,false);assert.match(json,/https:\/\/example.com\/x/);assert.match(json,/"alt":"그림"/);assert.equal(core.safeURL(null,'https://chatgpt.com'),null);assert.equal(core.safeURL('https://u:p@example.com','https://chatgpt.com'),null);});
test('MathML preserved without KaTeX duplicate visual layer',()=>{const math=E('math',{display:'block'},E('semantics',{},E('mfrac',{},E('mi',{},'a'),E('mi',{},'b')),E('annotation',{encoding:'application/x-tex'},'duplicate-tex')));const wrapped=E('span',{class:'katex'},E('span',{class:'katex-mathml'},math),E('span',{class:'katex-html'},'duplicate-visual'));const d=core.capture(wrapped,'claude','https://claude.ai/chat/x','답변');assert.match(JSON.stringify(d.nodes),/"tag":"mfrac"/);assert.doesNotMatch(JSON.stringify(d.nodes),/duplicate/);const doc=makeDocument(E('div'));const container=E('article');core.render(doc,d.nodes,container);assert.equal(container.querySelector('math').namespaceURI,'http://www.w3.org/1998/Math/MathML');});
test('Capture budget reports truncation',()=>{const result=core.snapshotTree(E('div',{},'a'.repeat(400)),'https://chatgpt.com',{maxChars:100});assert.equal(core.plainText(result.nodes).length,100);assert.equal(result.truncated,true)});
test('Plain-text paste preserves user text as text, not HTML',()=>{const d=core.fromText('<script>alert(1)</script>\n\n두 번째 문단','gemini','https://gemini.google.com/app/x');assert.match(core.plainText(d.nodes),/<script>alert\(1\)<\/script>/);const doc=makeDocument(E('div'));const container=E('article');core.render(doc,d.nodes,container);assert.equal(container.querySelector('script'),null);assert.match(container.textContent,/<script>/);assert.equal(core.fromText('   ','gemini','https://gemini.google.com'),null)});
test('Renderer safely builds DOM and implements heading and table wrappers',()=>{const doc=makeDocument(E('main')),out=E('article');const d=core.capture(E('div',{},E('h2',{},'Title'),E('table',{},E('tr',{},E('td',{},'value'))),E('a',{href:'https://example.com'},'link')),'chatgpt','https://chatgpt.com','답변');const toc=core.render(doc,d.nodes,out);assert.equal(toc[0].text,'Title');assert(out.querySelector('.table-wrap'));assert.equal(out.querySelector('a').target,'_blank');assert.equal(out.querySelector('a').rel,'noopener noreferrer');});
function ui(answer,hostname='chatgpt.com',sendMessage=null,storage){
 const composer=E('div',{contenteditable:'true'},'기존 질문 초안'),shell=E('main',{},answer,composer);const doc=makeDocument(shell);let selection=null;const callbacks=new Map();let id=0;
 let observer; const sandbox={SidechatReaderCore:core,SidechatNativeFocus:nativeFocus,SidechatFocusTarget:locator,browser:sendMessage||storage?{runtime:{sendMessage},storage}:undefined,document:doc,location:{hostname,href:'https://'+hostname+'/test',pathname:'/test'},window:{getSelection:()=>selection,addEventListener(){},scrollX:0,scrollY:0,scrollTo(){},MutationObserver:class{constructor(fn){this.fn=fn;observer=this;}observe(){this.observing=true;}disconnect(){this.observing=false;}}},navigator:{clipboard:{writeText:async()=>{}}},innerWidth:1280,innerHeight:850,setTimeout:(f)=>{callbacks.set(++id,f);return id},clearTimeout:i=>callbacks.delete(i),setInterval:()=>0,requestAnimationFrame:f=>f(),console};
 vm.runInNewContext(src,sandbox,{filename:'content.js'});
 const root=doc.getElementById('sidechat-reader-root').shadowRoot,$=id=>root.getElementById(id);
 return {$,doc,composer,answer,shell,mutate:(records)=>observer?.fn(records),setSelection:s=>{selection=s},flush:()=>{for(const [k,f] of [...callbacks]){callbacks.delete(k);f();}}};
}
for(const [provider,host,make] of providers)test(provider+' actual content-script hover -> reader -> close, draft untouched',()=>{const t=ui(make(),host);t.doc.fire('pointerover',t.answer.querySelector('p'));assert.equal(t.$('hover').hidden,false);t.$('hover').fire('click',{shiftKey:true});assert.equal(t.$('nativeBar').hidden,false);t.$('nativeSnapshot').click();assert.equal(t.$('reader').hidden,false);assert.match(t.$('body').textContent,/MMU/);assert.equal(t.composer.textContent,'기존 질문 초안');t.$('close').click();assert.equal(t.$('reader').hidden,true);assert.equal(t.$('resume').hidden,false);t.$('resume').click();assert.match(t.$('body').textContent,/MMU/);});
test('Corner tools open on mouse hover and collapse on leave or keyboard toggle',()=>{
 const t=ui(providers[0][2]()),dock=t.$('dock'),actions=t.$('dockActions'),trigger=t.$('dockTrigger');
 assert.equal(actions.hidden,true);
 dock.fire('pointerenter',{pointerType:'touch'});
 assert.equal(actions.hidden,true);
 dock.fire('pointerenter',{pointerType:'mouse'});
 assert.equal(actions.hidden,false);
 assert.equal(trigger.getAttribute('aria-expanded'),'true');
 dock.fire('pointerleave',{pointerType:'mouse'});
 assert.equal(actions.hidden,true);
 trigger.fire('click',{detail:0});
 assert.equal(actions.hidden,false);
 trigger.fire('click',{detail:0});
 assert.equal(actions.hidden,true);
});
test('Dragging moves every toolbar and does not expand it on the release click',()=>{
 const t=ui(providers[0][2]()),trigger=t.$('dockTrigger');
 trigger.fire('pointerdown',{button:0,isPrimary:true,pointerId:1,pointerType:'mouse',clientX:23,clientY:820});
 trigger.fire('pointermove',{pointerId:1,clientX:1257,clientY:23});
 trigger.fire('pointerup',{pointerId:1,clientX:1257,clientY:23});
 trigger.fire('click',{detail:1});
 for(const id of ['dock','nativeBar','autoBar']){
  assert.equal(t.$(id).dataset.corner,'top-right');
  assert.equal(t.$(id+'Corner').value,'top-right');
 }
 assert.equal(t.$('dockActions').hidden,true);
});
test('Unknown DOM: manual picker captures paragraph, preserves source composer',()=>{const p=E('p',{},'알 수 없는 레이아웃의 문장');const t=ui(E('div',{},p));t.$('open').fire('click',{shiftKey:true});assert.match(t.$('open').textContent,/답변 클릭/);t.doc.fire('pointermove',p);assert.equal(t.$('outline').hidden,false);const click=t.doc.fire('click',p);assert.equal(click.prevented,true);assert.equal(t.$('nativeBar').hidden,false);t.$('nativeSnapshot').click();assert.equal(t.$('reader').hidden,false);assert.match(t.$('body').textContent,/알 수 없는 레이아웃/);assert.equal(t.composer.textContent,'기존 질문 초안');});
test('Unknown DOM: selection capture and read without selectors',()=>{const p=E('p',{},'선택한 문장');const t=ui(E('div',{},p));t.setSelection({rangeCount:1,isCollapsed:false,toString:()=>p.textContent,getRangeAt:()=>({commonAncestorContainer:p,cloneContents:()=>new Fragment([E('p',{},p.textContent)])})});t.doc.fire('selectionchange',p);t.flush();assert.equal(t.$('selected').hidden,false);t.$('selected').click();assert.equal(t.$('reader').hidden,false);assert.match(t.$('body').textContent,/선택한 문장/);});
test('Paste mode and clear current snapshot',()=>{const t=ui(E('div',{},'unused'));t.$('pasteOpen').click();assert.equal(t.$('empty').hidden,false);t.$('paste').value='붙여넣은 답변';t.$('loadPaste').click();assert.match(t.$('body').textContent,/붙여넣은 답변/);t.$('remove').click();assert.equal(t.$('empty').hidden,false);assert.equal(t.$('resume').hidden,true);});
test('Layout and typography settings are independent of native page',()=>{const t=ui(providers[0][2]());t.doc.fire('pointerover',t.answer.querySelector('p'));t.$('hover').fire('click',{shiftKey:true});t.$('nativeSnapshot').click();t.$('mode').value='right';t.$('mode').fire('change');assert.equal(t.$('reader').dataset.mode,'right');t.$('theme').value='sepia';t.$('theme').fire('change');assert.equal(t.$('reader').dataset.theme,'sepia');t.$('size').value='21';t.$('size').fire('input');assert.equal(t.$('reader').style['--fontSize'],'21px');assert.equal(t.composer.textContent,'기존 질문 초안');});
test('Generic div-only answer can be explicitly selected without provider DOM structure',()=>{const d=E('div',{},'div 형식의 답변');const t=ui(d);t.$('open').fire('click',{shiftKey:true});t.doc.fire('click',d);assert.equal(t.$('nativeBar').hidden,false);t.$('nativeSnapshot').click();assert.equal(t.$('reader').hidden,false);assert.match(t.$('body').textContent,/div 형식의 답변/);assert.equal(t.composer.textContent,'기존 질문 초안');});

const visual=require(path.join(dir,'visual-core.js')), mermaid=require(path.join(dir,'mermaid-lite.js'));
test('Image-only answers work and previously loaded network images still need confirmation',()=>{const img=E('img',{src:'https://example.com/photo.png',alt:'캡처 이미지'});img.complete=true;img.naturalWidth=800;img.naturalHeight=450;const d=core.capture(img,'chatgpt','https://chatgpt.com/c/x','답변');assert(d);assert.equal(d.nodes[0].visual.auto,false);const doc=makeDocument(E('main')),out=E('article');core.render(doc,d.nodes,out);assert.equal(out.querySelector('img').src,undefined);out.querySelector('button').click();assert.equal(out.querySelector('img').src,'https://example.com/photo.png');assert.equal(out.querySelector('img').referrerPolicy,'no-referrer');assert.equal(out.querySelector('img').alt,'캡처 이미지');});
test('Image snapshots copy available pixels even without a reusable source URL',()=>{
 const img=E('img',{src:'blob:null/unavailable',alt:'sample'});
 img.complete=true;img.naturalWidth=100;img.naturalHeight=90;
 let drawn=false;
 img.ownerDocument={createElement:()=>({
  getContext:()=>({drawImage:()=>{drawn=true;}}),toDataURL:()=> 'data:image/png;base64,AAAA'
 })};
 const snap=visual.imageSnapshot(img,'https://chatgpt.com/c/x');
 assert.equal(drawn,true);
 assert.equal(snap.src,'data:image/png;base64,AAAA');
 assert.equal(snap.auto,true);
});
test('Image snapshots use lazy and responsive candidates when a placeholder or unusable URL is present',()=>{
 const img=E('img',{src:'data:image/png;base64,AAAA', 'data-lazy-src':'/images/figure.webp'});
 img.currentSrc=img.getAttribute('src');
 img.complete=true;img.naturalWidth=1;img.naturalHeight=1;img.baseURI='https://claude.ai/chat/x';
 const lazy=visual.imageSnapshot(img,'https://claude.ai/chat/y');
 assert.equal(lazy.src,'https://claude.ai/images/figure.webp');assert.equal(lazy.auto,false);
 const responsive=E('img',{src:'javascript:bad()',srcset:'/small.png 1x, /large.png 2x'});
 responsive.currentSrc='blob:null/bad';
 assert.equal(visual.imageSnapshot(responsive,'https://chatgpt.com/c/x').src,'https://chatgpt.com/small.png');
 assert.equal(visual.imageSnapshot(E('img',{src:'javascript:bad()'}),'https://chatgpt.com/c/x').kind,'unavailable');
});
test('New external image waits for explicit click; image protocols are validated',()=>{const doc=makeDocument(E('main')),out=E('article');const d=core.fromText('![image](https://example.com/a.png)','chatgpt','https://chatgpt.com/x');core.render(doc,d.nodes,out);assert.equal(out.querySelector('img').hidden,true);assert.equal(out.querySelector('img').src,undefined);out.querySelector('button').click();assert.equal(out.querySelector('img').src,'https://example.com/a.png');assert.equal(visual.safeImageURL('javascript:alert(1)','https://chatgpt.com'),null);assert.equal(visual.safeImageURL('data:image/svg+xml;base64,PHN2Zz4=','https://chatgpt.com'),null);assert(visual.safeImageURL('data:image/png;base64,AAAA','https://chatgpt.com'));});
test('Markdown lexer preserves heading, bold, nested list, table, fenced code, task list',()=>{const d=core.fromText('# 제목\n\n**강조**와 *기울임*\n\n- 상위\n  - 하위\n- [x] 완료\n\n| A | B |\n|---|---|\n| x | y |\n\n```js\nconst x=1;\n```','claude','https://claude.ai/chat/x'),doc=makeDocument(E('main')),out=E('article');core.render(doc,d.nodes,out);assert.equal(out.querySelector('h1').textContent,'제목');assert.equal(out.querySelector('strong').textContent,'강조');assert.equal(out.querySelectorAll('ul').length,2);assert(out.querySelector('table'));assert.equal(out.querySelector('pre').textContent,'const x=1;');assert.match(out.textContent,/☑/);});
test('Rendered Mermaid SVG preserves geometry, labels, XHTML and rewrites local IDs',()=>{const svg=E('svg',{viewBox:'0 0 300 150',class:'mermaid','aria-label':'Flow',onload:'bad()'},E('defs',{},E('marker',{id:'arrow',markerWidth:'10',markerHeight:'10'},E('path',{d:'M0,0 L10,5 L0,10 Z'}))),E('rect',{x:'4',y:'5',width:'70',height:'30',fill:'blue'}),E('path',{d:'M30,30 L80,80','marker-end':'url(#arrow)',onclick:'bad()'}),E('text',{x:'40',y:'20'},'시작'),E('foreignObject',{x:'10',y:'40',width:'100',height:'45'},E('div',{},E('span',{},'HTML 라벨'))),E('script',{},'bad()'),E('use',{href:'https://example.com/remote.svg#x'}));const d=core.capture(svg,'chatgpt','https://chatgpt.com/c/x','답변');assert(d);const ser=JSON.stringify(d.nodes);assert.doesNotMatch(ser,/bad\(\)|remote.svg|onload|onclick/);const doc=makeDocument(E('main')),out=E('article');core.render(doc,d.nodes,out);const rendered=out.querySelector('svg');assert.equal(rendered.namespaceURI,'http://www.w3.org/2000/svg');assert.equal(rendered.querySelector('rect').getAttribute('width'),'70');assert.match(rendered.textContent,/시작.*HTML 라벨/);const marker=rendered.querySelector('marker');assert.match(marker.id,/^sc-r\d+-id\d+$/);assert.equal(rendered.querySelectorAll('path')[1].getAttribute('marker-end'),'url(#'+marker.id+')');assert.equal(rendered.querySelector('div').namespaceURI,'http://www.w3.org/1999/xhtml');});
test('Mermaid flowchart code renders SVG and retains original source',()=>{const d=core.capture(E('pre',{},E('code',{class:'language-mermaid'},'flowchart TD\n A[시작] --> B{질문}\n B -->|yes| C[답변]')),'gemini','https://gemini.google.com/app/x','답변');const doc=makeDocument(E('main')),out=E('article');core.render(doc,d.nodes,out);assert(out.querySelector('svg'));assert.match(out.querySelector('svg').textContent,/시작.*질문.*답변/);assert.match(out.querySelector('details').textContent,/flowchart TD/);assert.equal(out.querySelector('details').open,false);});
test('Sequence diagram parses dashed response correctly; unsupported diagram preserves source',()=>{const m=mermaid.parse('sequenceDiagram\nparticipant A as Alice\nA->>B: hello\nB-->>A: response');assert.equal(m.participants.length,2);assert.equal(m.events[1].from,'B');assert.equal(m.events[1].dashed,true);const doc=makeDocument(E('main')),out=E('article');assert.equal(mermaid.render(doc,out,'sequenceDiagram\nA->>B: hello\nB-->>A: reply'),true);assert.match(out.querySelector('svg').textContent,/reply/);const d=core.fromText('```mermaid\nclassDiagram\n A <|-- B\n```','chatgpt','https://chatgpt.com');const other=E('article');core.render(doc,d.nodes,other);assert.equal(other.querySelector('svg'),null);assert.equal(other.querySelector('details').open,true);assert.match(other.textContent,/classDiagram/);});
test('Accessible iframe diagram capture and inaccessible iframe fallback without re-embedding',()=>{const frame=E('iframe',{src:'https://other.com/embed'});frame.contentDocument={location:{href:'https://chatgpt.com/c/x'},querySelectorAll:()=>[E('svg',{class:'mermaid',viewBox:'0 0 300 150'},E('text',{},'내부'))]};const d=core.capture(frame,'chatgpt','https://chatgpt.com/c/x','답변');assert.equal(d.nodes[0].visual.kind,'group');const opaque=E('iframe',{src:'https://other.com'});assert.equal(core.capture(opaque,'chatgpt','https://chatgpt.com/c/x','답변').nodes[0].visual.kind,'unavailable');const doc=makeDocument(E('main')),out=E('article');core.render(doc,d.nodes,out);assert(out.querySelector('svg'));assert.equal(out.querySelector('iframe'),null);});
test('Browser-style scripts load in manifest order with vendored markdown and renderers',()=>{const ctx=vm.createContext({URL,console});for(const file of manifest.content_scripts[0].js.slice(0,-1))vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),ctx,{filename:file});assert(ctx.SidechatReaderCore);assert(ctx.SidechatVisual);assert(ctx.SidechatMermaidLite);assert(ctx.SidechatNativeFocus);assert(ctx.SidechatFocusTarget);assert.equal(ctx.SidechatReaderCore.fromText('# heading','chatgpt','https://chatgpt.com').nodes[0].tag,'h1');});
test('Plain-text rendered Markdown is reinterpreted without changing rich snapshots',()=>{const d=core.capture(E('div',{},'# 제목\n\n- 첫 번째\n- 두 번째'),'chatgpt','https://chatgpt.com/c/x','답변');assert.equal(d.nodes[0].tag,'h1');assert(d.nodes.some(n=>n.tag==='ul'));});
test('Standalone Reader accepts absolute image and link URLs without a source URL',()=>{const d=core.fromText('[링크](https://example.com/x)\n\n![사진](https://example.com/a.png)',null,'');assert.match(JSON.stringify(d.nodes),/https:\/\/example.com\/a.png/);assert.match(JSON.stringify(d.nodes),/https:\/\/example.com\/x/);assert.equal(d.source,null);});
for(const [provider,host,make] of providers)test(provider+' native focus preserves all original DOM nodes and restores surroundings',()=>{
 const answer=make(), iframe=E('iframe',{src:'https://different.example/visual'}), canvas=E('canvas'), svg=E('svg',{},E('path',{d:'M0 0L2 2'})), img=E('img',{src:'https://different.example/photo.png'});
 for(const el of [iframe,canvas,svg,img])answer.appendChild(el);
 const t=ui(answer,host), originalParent=answer.parentElement, originalNodes=[...answer.childNodes];
 const originalStyle=answer.getAttribute('style');t.shell.scrollTop=97;
 t.doc.fire('pointerover',answer.querySelector('p'));t.$('hover').fire('click',{shiftKey:true});
 assert.equal(t.$('reader').hidden,true);assert.equal(t.$('nativeBar').hidden,false);assert.equal(t.$('dock').hidden,true);
 assert.equal(t.composer.getAttribute(MARK),'v030');assert.equal(answer.getAttribute(MARK),null);assert.equal(t.shell.getAttribute(MARK),null);
 assert.equal(answer.parentElement,originalParent);assert.deepEqual(answer.childNodes,originalNodes);assert.equal(answer.getAttribute('style'),originalStyle);
 for(const el of [iframe,canvas,svg,img])assert.equal(el.parentElement,answer);
 assert.equal(answer.lastScroll.block,'start');
 t.$('nativeEnd').click();assert.equal(answer.lastScroll.block,'end');
 t.$('nativeStart').click();assert.equal(answer.lastScroll.block,'start');t.shell.scrollTop=450;
 t.$('nativeClose').click();assert.equal(t.composer.getAttribute(MARK),null);assert.equal(t.shell.scrollTop,97);assert.equal(t.$('dock').hidden,false);assert.equal(t.$('nativeBar').hidden,true);
 assert.equal(t.composer.textContent,'기존 질문 초안');
});
test('Native focus masks branches, preserves layout and ignores extension controls and styles',()=>{
 const answer=E('article',{},E('p',{},'answer')), together=E('div',{},answer), chrome=E('nav',{},'navigation'), css=E('style',{},'p{color:red}'), doc=makeDocument(E('main',{},chrome,together,css));const ext=E('div',{'data-sidechat-control':''});doc.body.appendChild(ext);
 chrome.setAttribute(MARK,'previous');
 const controller=nativeFocus.create(doc,{scrollTo(){}});assert(controller.start(answer));assert.equal(chrome.getAttribute(MARK),'v030');assert.equal(css.getAttribute(MARK),null);assert.equal(ext.getAttribute(MARK),null);assert.equal(together.getAttribute(MARK),null);assert.equal(answer.getAttribute(MARK),null);
 controller.stop();assert.equal(chrome.getAttribute(MARK),'previous');assert.equal(chrome.textContent,'navigation');
 const stylesheet=fs.readFileSync(path.join(dir,'native-focus.css'),'utf8');assert.match(stylesheet,/opacity:\s*0/);assert.doesNotMatch(stylesheet,/display:\s*none/);
});
test('Native focus masks new outside siblings, retains dynamic answer content and exits on removal',()=>{
 const t=ui(providers[0][2]());t.doc.fire('pointerover',t.answer.querySelector('p'));t.$('hover').fire('click',{shiftKey:true});
 const newer=E('div',{},'new surrounding chat'), visual=E('iframe',{src:'https://example.com/interactive'});t.shell.appendChild(newer);t.answer.appendChild(visual);
 t.mutate([{target:t.shell},{target:t.answer}]);assert.equal(newer.getAttribute(MARK),'v030');assert.equal(visual.getAttribute(MARK),null);
 t.answer.isConnected=false;t.mutate([{target:t.shell}]);assert.equal(t.$('nativeBar').hidden,true);assert.equal(t.$('dock').hidden,false);assert.equal(newer.getAttribute(MARK),null);assert.equal(t.composer.getAttribute(MARK),null);
});
test('Escape restores surrounding UI and preserves existing native draft',()=>{const t=ui(providers[0][2]());t.doc.fire('pointerover',t.answer.querySelector('p'));t.$('hover').fire('click',{shiftKey:true});t.doc.fire('keydown',t.answer,{key:'Escape'});assert.equal(t.$('nativeBar').hidden,true);assert.equal(t.composer.getAttribute(MARK),null);assert.equal(t.composer.textContent,'기존 질문 초안');});
test('Native focus rejects whole page, detached target, and nodes outside document',()=>{const answer=E('article',{},'answer'),doc=makeDocument(answer),controller=nativeFocus.create(doc,{});assert.equal(controller.start(doc.body),false);assert.equal(controller.start(doc.documentElement),false);const detached=E('article',{},'detached');detached.isConnected=false;assert.equal(controller.start(detached),false);assert.equal(controller.active,false);});
test('Explicit current-tab control enters native focus without opening a tab',()=>{
 const t=ui(providers[0][2]());
 t.$('openHere').click();t.doc.fire('click',t.answer.querySelector('p'));
 assert.equal(t.$('nativeBar').hidden,false);
 assert.equal(t.composer.getAttribute(MARK),'v030');
});

for(const [provider,host,make] of providers)test(provider+' locator identifies same reloaded answer despite changed ordering',()=>{
 const original=make();original.setAttribute('data-message-id','msg-unique');makeDocument(original);
 const d=locator.describe(original,provider,core);assert(locator.valid(d));assert.doesNotMatch(JSON.stringify(d),/MMU|메모리/);
 const duplicate=make(),expected=make();expected.setAttribute('data-message-id','msg-unique');const doc=makeDocument(E('main',{},duplicate,expected));
 assert.equal(locator.locate(doc,d,core),expected);
});
test('No stable ID: exact fingerprint selects unique matching answer, refuses ambiguity',()=>{
 const answer=providers[0][2]();makeDocument(answer);const d=locator.describe(answer,'chatgpt',core);
 const other=E('div',{'data-message-author-role':'assistant'},E('p',{},'other answer')),match=providers[0][2]();
 const doc=makeDocument(E('main',{},other,match));assert.equal(locator.locate(doc,d,core),match);
 const ambiguous=makeDocument(E('main',{},providers[0][2](),providers[0][2]()));assert.equal(locator.locate(ambiguous,d,core),null);
});
test('Growing answer matches unique long prefix but not a short/ambiguous prefix',()=>{
 const long='AA specific explanation '.repeat(15),a=E('div',{'data-message-author-role':'assistant'},long);makeDocument(a);const d=locator.describe(a,'chatgpt',core);
 const later=E('div',{'data-message-author-role':'assistant'},long+' more text'),doc=makeDocument(E('main',{},later,E('div',{'data-message-author-role':'assistant'},'different')));
 assert.equal(locator.locate(doc,d,core),later);
 const sameHead=E('div',{'data-message-author-role':'assistant'},long+' another');doc.body.children[0].appendChild(sameHead);assert.equal(locator.locate(doc,d,core),null);
});
test('A shared turn ID cannot select a different regenerated answer',()=>{
 const original=E('div',{'data-message-author-role':'assistant','data-turn-id':'turn','data-message-id':'original'},'selected answer');
 makeDocument(original);
 const target=locator.describe(original,'chatgpt',core);
 const other=E('div',{'data-message-author-role':'assistant','data-turn-id':'turn','data-message-id':'different'},'selected answer');
 assert.equal(locator.locate(makeDocument(other),target,core),null);
 const weak=E('div',{'data-message-author-role':'assistant','data-turn-id':'turn'},'different text');
 assert.equal(locator.locate(makeDocument(weak),target,core),null);
});
test('Streaming match requires the entire original, including text beyond the first 256 characters',()=>{
 const text='shared content '.repeat(25);
 const original=E('div',{'data-message-author-role':'assistant'},text+'selected ending');
 makeDocument(original);
 const target=locator.describe(original,'chatgpt',core);
 const other=E('div',{'data-message-author-role':'assistant'},text+'different ending that is longer');
 assert.equal(locator.locate(makeDocument(other),target,core),null);
});
test('Native focus removes temporary inert attributes and preserves existing ones',()=>{
 const answer=E('article',{},'answer'), original=E('nav',{inert:'original'}), sibling=E('button');
 const doc=makeDocument(E('main',{},original,answer,sibling));
 const focus=nativeFocus.create(doc,{});
 assert.equal(focus.start(answer),true);
 assert.equal(sibling.getAttribute('inert'),'');
 assert.equal(answer.hasAttribute('inert'),false);
 focus.stop();
 assert.equal(sibling.hasAttribute('inert'),false);
 assert.equal(original.getAttribute('inert'),'original');
});
test('Manual element can be reidentified by unique fingerprint',()=>{
 const a=E('p',{},'A standalone manually selected paragraph');makeDocument(E('div',{},a));const d=locator.describe(a,'chatgpt',core);assert.equal(d.manual,true);
 const b=E('p',{},a.textContent),doc=makeDocument(E('div',{},E('p',{},'other'),b));assert.equal(locator.locate(doc,d,core),b);
});
test('Fingerprint ignores changed native action labels and uses image alt text',()=>{const a=E('div',{'data-message-author-role':'assistant'},E('img',{alt:'diagram'}),E('button',{},'Copy'));makeDocument(a);const d=locator.describe(a,'chatgpt',core);const b=E('div',{'data-message-author-role':'assistant'},E('img',{alt:'diagram'}),E('button',{},'Copied'));const doc=makeDocument(b);assert.equal(locator.locate(doc,d,core),b);});
test('Conversation validation rejects unsafe and different destinations',()=>{
 assert.equal(locator.safeConversation('https://evil.example/c/a'),null);assert.equal(locator.safeConversation('javascript:alert(1)'),null);
 assert.equal(locator.safeConversation('https://u:p@chatgpt.com/c/a'),null);assert.equal(locator.sameConversation('https://chatgpt.com/c/a#x','https://chatgpt.com/c/a#y'),true);
 assert.equal(locator.sameConversation('https://chatgpt.com/c/a','https://chatgpt.com/c/b'),false);
});
test('Known ChatGPT redirects keep the same saved conversation identity',()=>{
 const source='https://chat.openai.com/g/g-project/c/chat-1?utm_source=app&view=full';
 assert.equal(locator.sameConversation(source,'https://chatgpt.com/c/chat-1?view=full'),true);
 assert.equal(locator.sameConversation(source,'https://chatgpt.com/c/chat-2?view=full'),false);
 assert.equal(locator.sameConversation(source,'https://chatgpt.com/c/chat-1?view=branch'),false);
 assert.equal(locator.sameConversation('https://chat.openai.com/','https://chatgpt.com/'),false);
});
test('readglint product name is consistent on the manifest, popup, reader and focus UI',()=>{assert.equal(manifest.name,'readglint');assert.equal(manifest.action.default_title,'readglint Reader');assert.match(manifest.description,/Your reading companion for AI\./);assert.match(fs.readFileSync(path.join(dir,'popup.html'),'utf8'),/Your reading companion for AI\./);for(const file of ['popup.html','reader.html','reader-page.js','content.js']){const text=fs.readFileSync(path.join(dir,file),'utf8');assert.match(text,/readglint Reader/);assert.doesNotMatch(text,/sidechat Reader/);}assert.match(src,/readglint · 원본/);assert.match(src,/readglint 답변 선택/);});
async function testAsync(label,fn){try{await fn();passed++;console.log('PASS '+label)}catch(e){failed++;console.log('FAIL '+label+'\n'+e.stack)}}
const tick=()=>new Promise(r=>setImmediate(r));
function mockBackground({writeFails=false,removeFails=false}={}){
 const session={},tabs=[],removed=[],updated=[];let listener,onRemove;
 const browser={runtime:{onMessage:{addListener:fn=>listener=fn}},storage:{session:{set:async o=>{if(writeFails)throw Error("storage unavailable");Object.assign(session,o);},get:async k=>({[k]:session[k]}),remove:async k=>{if(removeFails)throw Error("storage unavailable");delete session[k];}}},tabs:{create:async opts=>{tabs.push(opts);return {id:99};},update:async(id,opts)=>{if(!writeFails)assert(session['sidechat-focus-ticket-'+id]);updated.push([id,opts]);return{id};},remove:async id=>{removed.push(id)},onRemoved:{addListener:fn=>onRemove=fn}}};
 function load(){vm.runInNewContext(fs.readFileSync(path.join(dir,'background.js'),'utf8'),{SidechatFocusTarget:locator,browser,Date,console});}
 load();return {session,tabs,updated,removed,load,onRemove:(id)=>onRemove(id),send:(m,s)=>new Promise(resolve=>listener(m,s,resolve))};
}
(async()=>{
 await testAsync('Toolbar placement persists and a late initial read cannot override a new choice',async()=>{
  const key='sidechat-toolbar-corner';
  const settings={[key]:'top-left'};
  let finishGet,applyChange;
  const storage={
   local:{get:()=>new Promise(resolve=>{finishGet=resolve;}),set:async values=>Object.assign(settings,values)},
   onChanged:{addListener:fn=>{applyChange=fn;}}
  };
  const t=ui(providers[0][2](),'chatgpt.com',null,storage);
  t.$('dockCorner').value='bottom-right';
  t.$('dockCorner').fire('change');
  finishGet({[key]:'top-left'});
  await tick();
  assert.equal(settings[key],'bottom-right');
  assert.equal(t.$('nativeBar').dataset.corner,'bottom-right');
  applyChange({[key]:{newValue:'top-right'}},'local');
  assert.equal(t.$('dock').dataset.corner,'top-right');
  const reloaded=ui(providers[0][2](),'chatgpt.com',null,{local:{get:async()=>settings}});
  await tick();
  assert.equal(reloaded.$('dock').dataset.corner,'bottom-right');
 });
 await testAsync('Source hover click requests new tab and never masks original page',async()=>{
  const messages=[],answer=providers[0][2](),t=ui(answer,'chatgpt.com',async m=>{messages.push(m);return {ok:true,ticket:null};});await tick();
  t.doc.fire('pointerover',answer.querySelector('p'));t.$('hover').click();await tick();
  const req=messages.find(m=>m.type==='sidechat:open-focus');assert(req);assert.equal(req.url,'https://chatgpt.com/test');assert(locator.valid(req.target));assert.doesNotMatch(JSON.stringify(req.target),/MMU/);
  assert.equal(t.composer.getAttribute(MARK),null);assert.equal(t.$('nativeBar').hidden,true);assert.equal(t.composer.textContent,'기존 질문 초안');
 });
 await testAsync('Native focus opens a focused copy without leaving the original focus mode',async()=>{
  const requests=[],t=ui(providers[0][2](),'chatgpt.com',async message=>{
   requests.push(message);return {ok:true};
  });
  await tick();
  t.$('openHere').click();t.doc.fire('click',t.answer.querySelector('p'));
  t.$('nativeNewTab').click();await tick();
  const request=requests.find(m=>m.type==='sidechat:open-focus');
  assert(locator.valid(request.target));
  assert.equal(t.$('nativeBar').hidden,false);
  assert.equal(t.composer.getAttribute(MARK),'v030');
 });
 await testAsync('A delayed claim is ignored after the user opens the independent reader',async()=>{
  let receive;
  const a=providers[0][2]();makeDocument(a);
  const target=locator.describe(a,'chatgpt',core),ticket={url:'https://chatgpt.com/test',target,expires:Date.now()+120000};
  const t=ui(providers[0][2](),'chatgpt.com',()=>new Promise(resolve=>{receive=resolve;}));
  t.$('pasteOpen').click();
  receive({ok:true,ticket});await tick();
  assert.equal(t.$('reader').hidden,false);
  assert.equal(t.$('nativeBar').hidden,true);
  assert.equal(t.composer.hasAttribute(MARK),false);
 });
 await testAsync('Background safely claims a ticket after a legacy ChatGPT redirect',async()=>{
  const a=providers[0][2]();makeDocument(a);
  const bg=mockBackground(),url='https://chat.openai.com/g/g-project/c/chat-1?utm_source=copy';
  await bg.send({type:'sidechat:open-focus',url,target:locator.describe(a,'chatgpt',core)},{tab:{id:5,url},url:''});
  const actual='https://chatgpt.com/c/chat-1';
  const response=await bg.send({type:'sidechat:claim-focus',url:actual},{tab:{id:99},url:actual});
  assert.equal(response.ticket.url,url);
 });
 await testAsync('Background creates blank tab, stages one-use ticket, navigates, survives worker restart',async()=>{
  const a=providers[0][2]();makeDocument(a);const d=locator.describe(a,'chatgpt',core),bg=mockBackground(),url='https://chatgpt.com/c/abc';
  const source={tab:{id:5,index:2,windowId:7},url,frameId:0};
  assert.equal((await bg.send({type:'sidechat:open-focus',url,target:d},source)).ok,true);assert.equal(bg.tabs[0].url,'about:blank');assert.equal(bg.tabs[0].active,true);assert.equal(bg.updated[0][1].url,url);
  bg.load(); // New background execution loses in-memory cache, keeps session data.
  assert.equal((await bg.send({type:'sidechat:claim-focus',url},{tab:{id:5},url,frameId:0})).ticket,null);
  assert.equal((await bg.send({type:'sidechat:claim-focus',url:'https://chatgpt.com/c/other'},{tab:{id:99},url:'https://chatgpt.com/c/other',frameId:0})).ticket,null);
  const claim=await bg.send({type:'sidechat:claim-focus',url},{tab:{id:99},url,frameId:0});assert.equal(claim.ticket.target.full,d.full);assert.equal(Object.keys(bg.session).length,0);
  assert.equal((await bg.send({type:'sidechat:claim-focus',url},{tab:{id:99},url,frameId:0})).ticket,null);
 });
 await testAsync('Background rejects invalid URL and nested frame, expires and clears ticket',async()=>{
  const a=providers[0][2]();makeDocument(a);const d=locator.describe(a,'chatgpt',core),bg=mockBackground(),url='https://chatgpt.com/c/abc',sender={tab:{id:5},url,frameId:0};
  assert.equal((await bg.send({type:'sidechat:open-focus',url:'https://evil.example',target:d},sender)).ok,false);
  assert.equal((await bg.send({type:'sidechat:open-focus',url,target:d},{...sender,frameId:1})).ok,false);
  assert.equal(bg.tabs.length,0);await bg.send({type:'sidechat:open-focus',url,target:d},sender);
  bg.session['sidechat-focus-ticket-99'].expires=0;bg.load();
  assert.equal((await bg.send({type:'sidechat:claim-focus',url},{tab:{id:99},url,frameId:0})).ticket,null);assert.equal(Object.keys(bg.session).length,0);
 });
 await testAsync('Concurrent claims deliver a ticket only once and strip extra request fields',async()=>{
  const answer=providers[0][2]();makeDocument(answer);
  const target=locator.describe(answer,'chatgpt',core),bg=mockBackground(),url='https://chatgpt.com/c/abc';
  const open={type:'sidechat:open-focus',url,target:{...target,rawText:'private text'}};
  const claim={type:'sidechat:claim-focus',url};
  assert.equal((await bg.send(open,{tab:{id:5},url:'https://example.com'})).ok,false);
  assert.equal((await bg.send(open,{tab:{id:5},url})).ok,true);
  assert(!JSON.stringify(bg.session).includes('private text'));
  assert.equal((await bg.send(claim,{tab:{id:99},url:'https://example.com'})).ok,false);
  const results=await Promise.all([bg.send(claim,{tab:{id:99},url}),bg.send(claim,{tab:{id:99},url})]);
  assert.equal(results.filter(result=>result.ticket).length,1);
 });
 await testAsync('Storage failure opens a manual fallback and prevents replay of undeleted tickets',async()=>{
  const answer=providers[0][2]();makeDocument(answer);
  const target=locator.describe(answer,'chatgpt',core),url='https://chatgpt.com/c/abc';
  const open={type:'sidechat:open-focus',url,target}, sender={tab:{id:5},url};
  const failedWrite=mockBackground({writeFails:true});
  const fallback=await failedWrite.send(open,sender);
  assert.equal(fallback.ok,true);
  assert.equal(fallback.manual,true);
  assert.deepEqual(failedWrite.removed,[]);
  assert.equal(failedWrite.updated[0][1].url,url);
  const failedRemoval=mockBackground({removeFails:true});
  assert.equal((await failedRemoval.send(open,sender)).ok,true);
  for(let i=0;i<2;i++){
   const result=await failedRemoval.send({type:'sidechat:claim-focus',url},{tab:{id:99},url});
   assert.equal(result.ok,false);
   assert.equal(result.ticket,undefined);
  }
 });
 await testAsync('New tab automatically enters original focus for matching native DOM',async()=>{
  const a=providers[0][2]();makeDocument(a);const target=locator.describe(a,'chatgpt',core);
  const ticket={url:'https://chatgpt.com/test',target,expires:Date.now()+120000};
  const b=providers[0][2](),t=ui(b,'chatgpt.com',async m=>({ok:true,ticket:m.type==='sidechat:claim-focus'?ticket:null}));await tick();
  assert.equal(t.$('nativeBar').hidden,false);assert.equal(t.$('autoBar').hidden,true);assert.equal(t.composer.getAttribute(MARK),'v030');assert.equal(b.lastScroll.block,'start');
 });
 await testAsync('New tab waits for delayed message, finds it after hydration',async()=>{
  const a=providers[0][2]();makeDocument(a);const target=locator.describe(a,'chatgpt',core),ticket={url:'https://chatgpt.com/test',target,expires:Date.now()+120000};
  const t=ui(E('div',{},'loading'),'chatgpt.com',async()=>({ok:true,ticket}));await tick();assert.equal(t.$('autoBar').hidden,false);assert.equal(t.$('dock').hidden,true);
  const b=providers[0][2]();t.shell.appendChild(b);t.flush();assert.equal(t.$('nativeBar').hidden,false);assert.equal(b.lastScroll.block,'start');assert.equal(t.$('autoBar').hidden,true);
 });
 await testAsync('Missing match allows direct picker in the new tab, not another tab',async()=>{
  const a=providers[0][2]();makeDocument(a);const target=locator.describe(a,'chatgpt',core),ticket={url:'https://chatgpt.com/test',target,expires:Date.now()+120000},messages=[];
  const p=E('p',{},'a manually chosen alternative'),t=ui(E('div',{},p),'chatgpt.com',async m=>{messages.push(m);return {ok:true,ticket};});await tick();
  assert.equal(t.$('autoBar').hidden,false);t.$('autoManual').click();t.doc.fire('click',p);assert.equal(t.$('nativeBar').hidden,false);assert.equal(messages.filter(m=>m.type==='sidechat:open-focus').length,0);
 });
 console.log('RESULT '+passed+' passed, '+failed+' failed');process.exitCode=failed?1:0;
})();
