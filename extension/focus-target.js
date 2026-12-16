/* Match a native answer in a reloaded copy of the conversation. No raw answer text is transferred. */
(function(scope){
'use strict';
const MESSAGE_ATTRS=['data-message-id','data-response-id','message-id','data-message-uuid','id'];
const ATTRS=[...MESSAGE_ATTRS,'data-turn-id'];
const HOSTS=new Set(['chatgpt.com','chat.openai.com','claude.ai','gemini.google.com']);
function safeConversation(raw){
 try{const u=new URL(raw);if(u.protocol!=='https:'||!HOSTS.has(u.hostname)||u.port||u.username||u.password)return null;return u.href;}
 catch{return null;}
}
const CHATGPT_HOSTS=new Set(['chatgpt.com','chat.openai.com']);
function conversationIdentity(url){
 const u=new URL(url);
 const path=u.pathname.replace(/\/+$/,'');
 let route=u.origin+path;
 // The legacy host and GPT-specific routes can redirect to the same saved chat.
 if(CHATGPT_HOSTS.has(u.hostname)){
  const saved=path.match(/^\/(?:g\/g-[a-zA-Z0-9-]+\/)?c\/([a-zA-Z0-9-]+)$/);
  if(saved)route='https://chatgpt.com/c/'+saved[1];
 }
 for(const key of ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'])u.searchParams.delete(key);
 u.searchParams.sort();
 return route+u.search;
}
function sameConversation(a,b){
 const x=safeConversation(a),y=safeConversation(b);
 return !!x&&!!y&&conversationIdentity(x)===conversationIdentity(y);
}
function hash(text){
 let a=2166136261,b=0x9e3779b9;
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);}
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
const TEXT_SKIP=new Set(['script','style','noscript','template','button','input','textarea','select','nav']);
function textOf(el){
 const stack=[el],parts=[];let chars=0,visits=0;
 while(stack.length&&chars<500000&&visits++<50000){
  const n=stack.pop();
  if(n.nodeType===3){const t=n.nodeValue||'';parts.push(t);chars+=t.length;continue;}
  if(n.nodeType!==1||TEXT_SKIP.has(n.localName)||n.hasAttribute?.('data-sidechat-control')||['button','toolbar','menu','navigation'].includes(n.getAttribute?.('role')))continue;
  if(n.localName==='img'){const alt=n.getAttribute?.('alt');if(alt){parts.push(alt);chars+=alt.length;}}
  const kids=Array.from(n.childNodes||[]);for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
 }
 return parts.join(' ').replace(/\s+/g,' ').trim().slice(0,500000);
}
function fingerprint(el){
 const text=textOf(el);
 return {length:text.length,full:hash(text)};
}
function ids(el){
 const found=[];
 for(let p=el,depth=0;p&&depth<5;depth++,p=p.parentElement){
  if(['body','html','main'].includes(p.localName))break;
  for(const attr of ATTRS){
   const value=p.getAttribute?.(attr);
   if(!value||value.length>200||/[\x00-\x1f]/.test(value))continue;
   if(attr==='id'&&(p.getAttribute('data-message-role')!=='assistant'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)))continue;
   if(!found.some(x=>x.attr===attr&&x.value===value))found.push({attr,value});
  }
 }
 return found.slice(0,12);
}
const isHash=x=>typeof x==='string'&&/^[0-9a-f]{16}$/.test(x);
function valid(d){
 return !!d&&['chatgpt','claude','gemini'].includes(d.provider)&&typeof d.manual==='boolean'&&typeof d.tag==='string'&&/^[a-z][a-z0-9-]{0,40}$/.test(d.tag)&&
 Array.isArray(d.ids)&&d.ids.length<=12&&d.ids.every(x=>x&&ATTRS.includes(x.attr)&&typeof x.value==='string'&&x.value.length>0&&x.value.length<=200&&!/[\x00-\x1f]/.test(x.value))&&
 Number.isInteger(d.length)&&d.length>=0&&d.length<=500000&&isHash(d.full);
}
function describe(el,provider,core){
 if(!el||!el.isConnected||!core.providers[provider])return null;
 const known=core.findAnswer(el,provider),target=known||el;
 const d={provider,manual:!known,tag:target.localName,ids:ids(target),...fingerprint(target)};
 return valid(d)?d:null;
}
function candidates(doc,d,core){
 const roots=new Set();
 if(d.manual){
  for(const el of Array.from(doc.querySelectorAll(d.tag)).slice(0,2500)){
   if(core.findManual(el,d.provider)===el)roots.add(el);
  }
 }else{
  for(const el of Array.from(doc.querySelectorAll(core.providers[d.provider].selectors.join(','))).slice(0,2500)){
   const root=core.findAnswer(el,d.provider);if(root&&root.isConnected)roots.add(root);
  }
 }
 return [...roots];
}
function locate(doc,d,core){
 if(!valid(d))return null;
 const expectedIds=d.ids.filter(x=>MESSAGE_ATTRS.includes(x.attr));
 const matchId=(a,b)=>a.attr===b.attr&&a.value===b.value;
 const all=candidates(doc,d,core).map(el=>({el,ids:ids(el)}));
 const stable=all.filter(item=>item.ids.some(x=>expectedIds.some(y=>matchId(x,y))));
 // A shared turn ID can include multiple regenerated answers.
 const eligible=all.filter(item=>!item.ids.some(x=>
  expectedIds.some(y=>x.attr===y.attr)&&!expectedIds.some(y=>matchId(x,y))));
 if(!d.manual&&stable.length===1&&eligible.includes(stable[0]))return stable[0].el;
 const pool=(stable.length?stable.filter(item=>eligible.includes(item)):eligible).map(item=>item.el);
 if(d.length===0)return null;
 const texts=pool.map(el=>({el,text:textOf(el)}));
 const exact=texts.filter(({text})=>text.length===d.length&&hash(text)===d.full);
 if(exact.length===1)return exact[0].el;
 if(exact.length>1||d.length<96)return null;
 // Compare the complete original text when a streaming answer grows.
 const prefix=texts.filter(({text})=>text.length>d.length&&hash(text.slice(0,d.length))===d.full);
 return prefix.length===1?prefix[0].el:null;
}
const api={safeConversation,sameConversation,describe,valid,locate,hash};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
scope.SidechatFocusTarget=api;
})(typeof globalThis!=='undefined'?globalThis:this);
