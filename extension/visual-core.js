/* Safe visual snapshots. Never re-embed live iframe documents or executable SVG. */
(function(scope){
'use strict';
const NS='http://www.w3.org/2000/svg', XHTML='http://www.w3.org/1999/xhtml';
const svgMap=Object.fromEntries('svg g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath title desc marker clipPath mask linearGradient radialGradient stop pattern foreignObject switch'.split(' ').map(x=>[x.toLowerCase(),x]));
const attrs=new Set('viewBox preserveAspectRatio width height x y x1 x2 y1 y2 cx cy r rx ry d points transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit opacity color font-family font-size font-style font-weight text-anchor dominant-baseline alignment-baseline baseline-shift dx dy rotate textLength lengthAdjust marker-start marker-mid marker-end markerWidth markerHeight markerUnits refX refY orient clip-path clipPathUnits mask maskUnits maskContentUnits gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity patternUnits patternContentUnits patternTransform vector-effect overflow'.split(' '));
const styleKeys='fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset opacity color font-family font-size font-style font-weight text-anchor dominant-baseline alignment-baseline marker-start marker-mid marker-end clip-path stop-color stop-opacity visibility display'.split(' ');
const htmlTags=new Set('div span p b strong i em u small br code ul ol li'.split(' '));
const htmlStyles='display flex-direction align-items justify-content text-align white-space overflow-wrap word-break line-height color font-family font-size font-weight font-style text-decoration width height max-width min-width padding margin background-color'.split(' ');
let renderSerial=0;
function safeImageURL(raw,base){
 if(typeof raw!=='string'||!raw.trim()||raw.length>4_000_000)return null;
 if(/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(raw))return raw;
 try{const u=base?new URL(raw,base):new URL(raw);if(u.username||u.password)return null;if(u.protocol==='https:'||u.protocol==='http:')return u.href;if(u.protocol==='blob:'&&base&&u.origin===new URL(base).origin)return u.href;}catch{}
 return null;
}
function imageSnapshot(e,base){
 const alt=(e.getAttribute?.('alt')||'').trim().slice(0,1000);
 const imageBase=e.baseURI||base;
 const firstURL=values=>{
  for(const value of values){
   const url=safeImageURL(value,imageBase);
   if(url)return url;
  }
  return null;
 };
 const current=safeImageURL(e.currentSrc,imageBase);
 const source=safeImageURL(e.getAttribute?.('src'),imageBase);
 const responsive=e.getAttribute?.('srcset')||e.getAttribute?.('data-srcset');
 const firstCandidate=responsive?.trim().match(/^\S+/)?.[0].replace(/,+$/,'');
 const alternate=firstURL([e.getAttribute?.('data-src'),e.getAttribute?.('data-lazy-src'),
  e.getAttribute?.('data-original'),firstCandidate]);
 const placeholder=!!alternate&&e.naturalWidth<=1&&e.naturalHeight<=1&&
  (e.complete||/^data:/i.test(current||source||''));
 // Copy displayed pixels even when the browser does not provide a reusable URL.
 if(!placeholder&&e.complete&&e.naturalWidth>0&&e.naturalHeight>0&&e.ownerDocument?.createElement){
  try{
   const canvas=e.ownerDocument.createElement('canvas');
   const scale=Math.min(1,1800/Math.max(e.naturalWidth,e.naturalHeight));
   canvas.width=Math.max(1,Math.round(e.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(e.naturalHeight*scale));
   const ctx=canvas.getContext('2d');
   if(ctx){
    ctx.drawImage(e,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/png');
    if(safeImageURL(data,imageBase))return {kind:'image',src:data,alt,auto:true,width:canvas.width,height:canvas.height};
   }
  }catch{}
 }
 const src=(placeholder&&alternate)||current||source||alternate;
 if(!src)return {kind:'unavailable',label:alt||'이미지',reason:'읽기 화면에서 사용할 이미지 주소가 없습니다. 원본 답변에서 확인하세요.'};
 return {kind:'image',src,alt,auto:/^(?:data:|blob:)/i.test(src),width:Number(e.naturalWidth)||0,height:Number(e.naturalHeight)||0};
}
function canvasSnapshot(e,base){try{if(!e.width||!e.height||e.width*e.height>8_000_000)return null;const src=e.toDataURL('image/png');if(safeImageURL(src,base)&&src.length<4_000_000)return {kind:'image',src,alt:'캔버스 도형',auto:true,width:e.width,height:e.height};}catch{}return null}
function isDiagram(e){
 if(!e)return false;
 const marker=[e.id,e.getAttribute?.('class'),e.getAttribute?.('role'),e.getAttribute?.('aria-roledescription')].filter(Boolean).join(' ');
 if(/mermaid|flowchart|diagram|chart|sequence/i.test(marker))return true;
 if(e.querySelector?.('text,foreignObject,foreignobject')&&(e.querySelector?.('path,rect,line,circle,polygon,polyline,g')||e.querySelector?.('foreignObject,foreignobject')))return true;
 try{const r=e.getBoundingClientRect?.();if(r&&r.width>0&&r.height>0)return r.width>=80&&r.height>=65;}catch{}
 const vb=(e.getAttribute?.('viewBox')||'').trim().split(/[ ,]+/).map(Number);
 return vb.length===4&&vb[2]>=80&&vb[3]>=65;
}
function computed(e,k){try{return e.ownerDocument?.defaultView?.getComputedStyle(e)?.getPropertyValue(k)||e.style?.getPropertyValue?.(k)||'';}catch{return e.style?.getPropertyValue?.(k)||'';}}
function svgSnapshot(svg,base){
 if(!isDiagram(svg))return null;
 let count=0,chars=0,attrChars=0;const idMap=new Map();let ids=0;
 const assign=e=>{if(e?.nodeType!==1||++count>9000)return;const id=e.getAttribute?.('id');if(id&&!idMap.has(id))idMap.set(id,'id'+(++ids));for(const n of Array.from(e.childNodes||[]))assign(n);};assign(svg);count=0;
 const frag=raw=>{if(typeof raw!=='string')return null;const v=raw.trim();let id;if(v.startsWith('#'))id=v.slice(1);else try{const a=new URL(v,base),b=new URL(base);if(a.origin===b.origin&&a.pathname===b.pathname&&a.search===b.search)id=decodeURIComponent(a.hash.slice(1));}catch{}return idMap.get(id)||null;};
 function value(v){v=String(v||'').trim().replace(/[\r\n\t]+/g,' ');attrChars+=v.length;if(attrChars>2500000||!v||v.length>150000||/[<>\u0000-\u001f]/.test(v)||/javascript:|expression\s*\(|var\s*\(|attr\s*\(|@import|data:|https?:|\/\//i.test(v.replace(/url\([^)]*\)/gi,'')))return null;
  let invalid=false;const rewritten=v.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi,(_,q,u)=>{const f=frag(u);if(!f){invalid=true;return 'none';}return 'url(#'+f+')';});if(invalid||/url\(/i.test(rewritten.replace(/url\(#id\d+\)/g,'')))return null;return rewritten;}
 function walk(n,depth=0,inHTML=false){
  if(!n||++count>9000||depth>80||chars>300000||attrChars>2500000)return null;
  if(n.nodeType===3){const text=String(n.nodeValue||'').slice(0,300000-chars);chars+=text.length;return {text};}
  if(n.nodeType!==1)return null;
  const lower=(n.localName||n.tagName||'').toLowerCase(),tag=inHTML?(htmlTags.has(lower)?lower:null):svgMap[lower];if(!tag)return null;
  const data={tag,html:inHTML,attrs:{},style:{},children:[]};
  if(!inHTML){
   for(const a of Array.from(n.attributes||[])){
    if(a.name==='id'){if(idMap.has(a.value))data.attrs.id=idMap.get(a.value);continue;}
    if(a.name==='href'||a.name==='xlink:href'){if(['use','textPath','linearGradient','radialGradient','pattern'].includes(tag)){const f=frag(a.value);if(f)data.attrs.href='#'+f;}continue;}
    if(attrs.has(a.name)){const v=value(a.value);if(v!==null)data.attrs[a.name]=v;}
   }
   for(const key of styleKeys){const v=value(computed(n,key));if(v!==null)data.style[key]=v;}
  }else for(const key of htmlStyles){const v=value(computed(n,key));if(v!==null)data.style[key]=v;}
  const childHTML=inHTML||tag==='foreignObject';
  for(const child of Array.from(n.childNodes||[])){const sub=walk(child,depth+1,childHTML);if(sub)data.children.push(sub);}
  return data;
 }
 const tree=walk(svg);if(!tree)return null;
 const label=(svg.getAttribute?.('aria-label')||svg.querySelector?.('title')?.textContent||'다이어그램').slice(0,200);
 let background=null;
 for(let p=svg,i=0;p&&i<15;p=p.parentElement,i++){const c=computed(p,'background-color');if(c&&/^(?:rgb\(.*\)|rgba\(.*\)|#[0-9a-f]{3,8})$/i.test(c)&&!/^rgba\(.*[, ]0\s*\)$/.test(c)&&c!=='transparent'){background=c;break;}}
 return {kind:'svg',tree,label,background};
}
function snapshot(e,base){
 const tag=(e.localName||e.tagName||'').toLowerCase();
 if(tag==='img')return imageSnapshot(e,base);
 if(tag==='svg')return svgSnapshot(e,base);
 if(tag==='canvas')return canvasSnapshot(e,base)||{kind:'unavailable',label:'캔버스 도형',reason:'다른 출처의 캔버스는 읽을 수 없습니다.'};
 if(tag==='iframe'){
  try{const doc=e.contentDocument;if(doc){const items=[];for(const v of Array.from(doc.querySelectorAll('svg,canvas,img')).slice(0,20)){const snap=snapshot(v,doc.location?.href||base);if(snap&&snap.kind!=='unavailable')items.push(snap);if(items.length>=4)break;}if(items.length)return {kind:'group',items,label:'프레임의 시각 자료'};}}catch{}
  return {kind:'unavailable',label:'격리된 시각 자료',reason:'보안상 프레임 내부에 직접 접근할 수 없습니다. 원본에서 확인하세요.'};
 }
 return null;
}
function render(doc,parent,visual){
 if(!visual)return;
 const fig=doc.createElement('div');fig.className='sc-visual';parent.appendChild(fig);
 const note=msg=>{const e=doc.createElement('p');e.className='sc-visual-note';e.textContent=msg;fig.appendChild(e);return e;};
 if(visual.kind==='group'){for(const item of visual.items||[])render(doc,fig,item);return;}
 if(visual.kind==='image'){
  const src=safeImageURL(visual.src,visual.src);if(!src){note('안전하지 않은 이미지 주소를 표시하지 않았습니다.');return;}
  const img=doc.createElement('img');img.alt=visual.alt||'AI 답변 이미지';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  const load=()=>{img.hidden=false;img.src=src;};
  img.addEventListener('error',()=>{img.hidden=true;note('이미지를 다시 불러올 수 없습니다. 원본 답변을 확인하세요.');},{once:true});fig.appendChild(img);
  if(visual.auto)load();else{img.hidden=true;const b=doc.createElement('button');b.className='sc-media-button';b.textContent='이미지 불러오기'+(visual.alt?' · '+visual.alt.slice(0,60):'');b.addEventListener('click',()=>{b.hidden=true;load();});fig.appendChild(b);}
  if(visual.alt){const cap=doc.createElement('span');cap.className='sc-visual-caption';cap.textContent=visual.alt;fig.appendChild(cap);}return;
 }
 if(visual.kind==='svg'){
  if(visual.background)fig.style.setProperty('background-color',visual.background);
  const prefix='sc-r'+(++renderSerial)+'-';
  const local=v=>String(v).replace(/url\(#(id\d+)\)/g,'url(#'+prefix+'$1)');
  function append(parent,n){if(n.text!==undefined){parent.appendChild(doc.createTextNode(n.text));return;}if(n.html?!htmlTags.has(n.tag):!Object.values(svgMap).includes(n.tag))return;
   const el=doc.createElementNS(n.html?XHTML:NS,n.tag);
   for(const [k,v] of Object.entries(n.attrs||{})){
    if(k==='id'&&/^id\d+$/.test(v))el.setAttribute('id',prefix+v);
    else if(k==='href'&&/^#id\d+$/.test(v))el.setAttribute('href','#'+prefix+v.slice(1));
    else if(attrs.has(k))el.setAttribute(k,local(v));
   }
   for(const [k,v] of Object.entries(n.style||{}))if((n.html?htmlStyles:styleKeys).includes(k))el.style.setProperty(k,local(v));
   for(const c of n.children||[])append(el,c);parent.appendChild(el);
  }
  append(fig,visual.tree);return;
 }
 note((visual.label||'시각 자료')+' — '+(visual.reason||'원본에서 확인하세요.'));
}
const api={safeImageURL,isDiagram,imageSnapshot,svgSnapshot,snapshot,render};if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.SidechatVisual=api;
})(globalThis);
