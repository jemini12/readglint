/* Native focus mode: never move, clone, render or inspect the contents of the chosen answer. */
(function(scope){
'use strict';
const MARK='data-sidechat-native-mask', VALUE='v030';
const skip=new Set(['head','script','style','link','meta','template','noscript','base']);
function create(doc,win,options={}){
 let target=null, marked=new Map(), parents=new Set(), scrolls=[], originalWindow=null, observer=null;
 const excluded=options.exclude;
 function plan(node){
  if(!node||node.nodeType!==1||!node.isConnected||node===doc.body||node===doc.documentElement||node.getRootNode?.()!==doc)return null;
  const hide=new Set(), pathParents=new Set();
  let cur=node;
  while(cur!==doc.body){
   const parent=cur.parentElement;
   if(!parent)return null;
   pathParents.add(parent);
   for(const sib of Array.from(parent.children||[])){
    if(sib===cur||sib===excluded||skip.has(sib.localName)||sib.hasAttribute?.('data-sidechat-control'))continue;
    hide.add(sib);
   }
   cur=parent;
  }
  return {hide,pathParents};
 }
 function unmark(el,old){
  if(el.getAttribute(MARK)===VALUE){
   if(old.mask===null)el.removeAttribute(MARK);else el.setAttribute(MARK,old.mask);
  }
  if(old.addedInert&&el.getAttribute('inert')==='')el.removeAttribute('inert');
 }
 function reconcile(){
  if(!target)return false;
  const next=plan(target);
  if(!next){stop(false);options.onLost?.();return false;}
  for(const [el,old] of marked){if(!next.hide.has(el)){unmark(el,old);marked.delete(el);}}
  for(const el of next.hide){
   if(marked.has(el))continue;
   const addedInert=!el.hasAttribute('inert');
   marked.set(el,{mask:el.getAttribute(MARK),addedInert});
   el.setAttribute(MARK,VALUE);
   if(addedInert)el.setAttribute('inert','');
  }
  parents=next.pathParents;
  return true;
 }
 function jump(edge='start'){
  if(!target?.isConnected)return false;
  try{target.scrollIntoView?.({block:edge,inline:'nearest',behavior:'instant'});}
  catch{try{target.scrollIntoView?.(edge==='start');}catch{}}
  return true;
 }
 function start(node){
  if(!plan(node))return false;
  if(target)stop(true);
  target=node;
  originalWindow={x:win.scrollX||0,y:win.scrollY||0};
  scrolls=[];
  for(let p=node.parentElement;p;p=p.parentElement)scrolls.push({el:p,x:p.scrollLeft||0,y:p.scrollTop||0});
  if(!reconcile())return false;
  const Observer=win.MutationObserver||scope.MutationObserver;
  if(Observer){
   observer=new Observer(records=>{
    if(target&&(!target.isConnected||records.some(r=>parents.has(r.target))))reconcile();
   });
   observer.observe(doc.body,{childList:true,subtree:true});
  }
  jump();
  return true;
 }
 function stop(restore=true){
  if(!target)return;
  observer?.disconnect();observer=null;
  for(const [el,old] of marked)unmark(el,old);
  marked.clear();parents.clear();target=null;
  if(restore){
   for(const entry of scrolls){try{entry.el.scrollLeft=entry.x;entry.el.scrollTop=entry.y;}catch{}}
   try{win.scrollTo?.(originalWindow.x,originalWindow.y);}catch{}
  }
  scrolls=[];originalWindow=null;
 }
 return {start,stop,jump,reconcile,get active(){return !!target;},get target(){return target;}};
}
const api={create,MARK,VALUE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
scope.SidechatNativeFocus=api;
})(typeof globalThis!=='undefined'?globalThis:this);
