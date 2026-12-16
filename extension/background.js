/* Create a real browser tab, deliver a one-use, tab-scoped locator in extension session storage. */
(function(scope){
'use strict';
const locator=scope.SidechatFocusTarget;
const api=scope.browser||scope.chrome;
if(!api?.runtime?.onMessage||!locator)return;
const cache=new Map(), claims=new Map(), PREFIX='sidechat-focus-ticket-', TTL=120000;
const session=api.storage?.session;
const key=id=>PREFIX+id;
async function put(id,ticket){
 if(session)await session.set({[key(id)]:ticket});
 else cache.set(id,ticket);
}
async function get(id){
 return session?(await session.get(key(id)))[key(id)]:cache.get(id);
}
async function remove(id){
 if(session)await session.remove(key(id));
 else cache.delete(id);
}
function sourceURL(sender){return locator.safeConversation(sender.url||sender.tab?.url);}
function claim(id,origin){
 const previous=claims.get(id)||Promise.resolve();
 const next=previous.catch(()=>{}).then(async()=>{
  const ticket=await get(id);
  if(!ticket)return {ok:true,ticket:null};
  if(ticket.expires<=Date.now()){
   await remove(id);
   return {ok:true,ticket:null};
  }
  if(!locator.sameConversation(ticket.url,origin))return {ok:true,ticket:null,pending:true};
  await remove(id);
  return {ok:true,ticket};
 });
 claims.set(id,next);
 return next.finally(()=>{if(claims.get(id)===next)claims.delete(id);});
}
async function handle(message,sender){
 const id=sender.tab?.id,origin=sourceURL(sender);
 if(!Number.isInteger(id)||!origin||sender.frameId!=null&&sender.frameId!==0)return {ok:false};
 if(message.type==='sidechat:open-focus'){
  const url=locator.safeConversation(message.url);
  if(!locator.sameConversation(url,origin)||!locator.valid(message.target))return {ok:false};
  const {provider,manual,tag,ids,length,full}=message.target;
  const target={provider,manual,tag,ids:ids.map(({attr,value})=>({attr,value})),length,full};
  let tab;
  try{
   const opts={url:'about:blank',active:true};
   if(Number.isInteger(sender.tab.windowId))opts.windowId=sender.tab.windowId;
   if(Number.isInteger(sender.tab.index))opts.index=sender.tab.index+1;
   tab=await api.tabs.create(opts);
   if(!Number.isInteger(tab?.id))throw Error('tab unavailable');
   let manual=false;
   try{await put(tab.id,{url,target,expires:Date.now()+TTL});}
   catch{manual=true;}
   await api.tabs.update(tab.id,{url});
   return {ok:true,manual};
  }catch{
   if(Number.isInteger(tab?.id)){await remove(tab.id).catch(()=>{});try{await api.tabs.remove(tab.id);}catch{}}
   return {ok:false};
  }
 }
 if(message.type==='sidechat:claim-focus')return claim(id,origin);
 return {ok:false};
}
api.runtime.onMessage.addListener((message,sender,sendResponse)=>{
 if(!message||!['sidechat:open-focus','sidechat:claim-focus'].includes(message.type))return false;
 handle(message,sender).then(sendResponse,()=>sendResponse({ok:false}));
 return true;
});
api.tabs?.onRemoved?.addListener(id=>{void remove(id).catch(()=>{});});
})(typeof globalThis!=='undefined'?globalThis:this);
