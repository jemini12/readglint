/* A deliberately limited local renderer for common Mermaid flowcharts and sequence diagrams.
   Unsupported syntax is shown as source rather than guessed. */
(function(scope){
'use strict';
const NS='http://www.w3.org/2000/svg';
function nodeToken(raw){
 const s=raw.trim(),m=s.match(/^([A-Za-z_][\w-]*)(.*)$/);if(!m)return null;
 const id=m[1],tail=m[2].trim();if(!tail)return {id,label:id,shape:'rect'};
 const forms=[[/^\(\((.+)\)\)$/s,'circle'],[/^\{(.+)\}$/s,'diamond'],[/^\[\((.+)\)\]$/s,'rounded'],[/^\[(.+)\]$/s,'rect'],[/^\((.+)\)$/s,'rounded']];
 for(const [re,shape] of forms){const a=tail.match(re);if(a)return {id,label:a[1].replace(/^"|"$/g,'').replace(/<br\s*\/?>/gi,' ').slice(0,90),shape};}return null;
}
function flow(source){
 const lines=source.replace(/\r/g,'').split(/\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('%%'));
 const header=lines.shift()?.match(/^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\s*;?$/i);if(!header)return null;
 const dir=header[1].toUpperCase(),nodes=new Map(),edges=[];
 function add(n){if(!n)return false;const old=nodes.get(n.id);if(!old||old.label===old.id&&n.label!==n.id)nodes.set(n.id,n);return true;}
 for(const row of lines){for(const line of row.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.trim()).filter(Boolean)){
  // Do not silently drop styles, subgraphs or multi-edge chains we cannot faithfully handle.
  if(/^(?:subgraph|end\b|classDef|class\b|style\b|linkStyle|click\b|direction\b)/i.test(line))return null;
  const m=line.match(/^(.*?)\s*(-->|==>|-\.->|--\s+[^-]+?\s+-->)\s*(?:\|([^|]*)\|\s*)?(.*?)$/);
  if(!m){if(!add(nodeToken(line)))return null;continue;}
  let left=nodeToken(m[1]),right=nodeToken(m[4]);if(!left||!right||!add(left)||!add(right))return null;
  const type=m[2],label=(m[3]|| (type.startsWith('-- ') ? type.slice(3,-3).trim(): '')).replace(/^"|"$/g,'').slice(0,70);
  edges.push({from:left.id,to:right.id,label,dashed:type==='-.->'});
  if(nodes.size>40||edges.length>80)return null;
 }}
 if(!nodes.size||!edges.length)return null;
 return {type:'flow',dir,nodes:[...nodes.values()],edges};
}
function sequence(source){
 const lines=source.replace(/\r/g,'').split(/\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('%%'));
 if(lines.shift()!=='sequenceDiagram')return null;const names=new Map(),events=[];
 for(const line of lines){if(line==='autonumber')continue;const p=line.match(/^(?:participant|actor)\s+([\w-]+)(?:\s+as\s+(.+))?$/i);if(p){names.set(p[1],p[2]||p[1]);continue;}
 const m=line.match(/^([\w-]+?)\s*(-->>|->>|-->|->|--x|-x)\s*([\w-]+)\s*:\s*(.+)$/);if(!m)return null;if(m[1]===m[3])return null;
 if(!names.has(m[1]))names.set(m[1],m[1]);if(!names.has(m[3]))names.set(m[3],m[3]);events.push({from:m[1],to:m[3],label:m[4].slice(0,120),dashed:m[2].startsWith('--')});if(names.size>10||events.length>40)return null;
 }return names.size&&events.length?{type:'sequence',participants:[...names].map(([id,label])=>({id,label})),events}:null;
}
function parse(source){if(typeof source!=='string'||source.length>12000)return null;const normalized=source.trim();return /^sequenceDiagram\b/.test(normalized)?sequence(normalized):flow(normalized);}
function render(doc,parent,source){
 const model=parse(source);if(!model)return false;
 const el=(tag,a={},t)=>{const e=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);if(t!==undefined)e.appendChild(doc.createTextNode(t));return e};
 const svg=el('svg',{role:'img','aria-label':'Mermaid diagram',width:'100%',preserveAspectRatio:'xMidYMid meet'});
 const arrow=(x1,y1,x2,y2,dashed)=>{svg.appendChild(el('line',{x1,y1,x2,y2,stroke:'currentColor','stroke-width':'1.6',...(dashed?{'stroke-dasharray':'5 4'}:{})}));const a=Math.atan2(y2-y1,x2-x1),l=9;svg.appendChild(el('path',{d:`M ${x2} ${y2} L ${x2-l*Math.cos(a-.5)} ${y2-l*Math.sin(a-.5)} L ${x2-l*Math.cos(a+.5)} ${y2-l*Math.sin(a+.5)} Z`,fill:'currentColor'}));};
 const txt=(x,y,t,opts={})=>{const val=String(t);const lines=val.length>24?val.match(/.{1,24}/gu)||[val]:[val];const text=el('text',{x,y:y-(lines.length-1)*8,fill:'currentColor','font-family':'system-ui,sans-serif','font-size':12,'text-anchor':'middle',...opts});lines.slice(0,4).forEach((s,i)=>text.appendChild(el('tspan',{x,dy:i===0?0:16},s)));svg.appendChild(text);};
 if(model.type==='sequence'){
  const width=Math.max(300,model.participants.length*158),height=95+model.events.length*52,positions=new Map();
  model.participants.forEach((p,i)=>{const x=(i+.5)*width/model.participants.length;positions.set(p.id,x);svg.appendChild(el('rect',{x:x-65,y:15,width:130,height:38,rx:7,fill:'#168f8517',stroke:'#168f85'}));txt(x,38,p.label);svg.appendChild(el('line',{x1:x,y1:54,x2:x,y2:height-20,stroke:'currentColor','stroke-opacity':.4,'stroke-dasharray':'4 5'}));});
  model.events.forEach((m,i)=>{const y=88+i*52,x1=positions.get(m.from),x2=positions.get(m.to);arrow(x1,y,x2,y,m.dashed);txt((x1+x2)/2,y-13,m.label,{'font-size':11});});
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
 }else{
  const incoming=new Map(model.nodes.map(n=>[n.id,0])),levels=new Map(model.nodes.map(n=>[n.id,0])),byStart=new Map(model.nodes.map(n=>[n.id,[]]));
  for(const e of model.edges){incoming.set(e.to,incoming.get(e.to)+1);byStart.get(e.from).push(e.to);}
  const q=model.nodes.filter(n=>!incoming.get(n.id)).map(n=>n.id);let processed=0;
  while(q.length){const id=q.shift();processed++;for(const dest of byStart.get(id)){levels.set(dest,Math.max(levels.get(dest),levels.get(id)+1));incoming.set(dest,incoming.get(dest)-1);if(incoming.get(dest)===0)q.push(dest);}}
  // Cyclic graphs fall back to source instead of a misleading layout.
  if(processed!==model.nodes.length)return false;
  const groups=[];for(const n of model.nodes){const i=levels.get(n.id);(groups[i]??=[]).push(n);}
  const horizontal=['LR','RL'].includes(model.dir),reverse=['RL','BT'].includes(model.dir),cross=Math.max(...groups.map(g=>g.length)),length=groups.length,w=horizontal?length*212+40:cross*174+40,h=horizontal?cross*116+40:length*128+40;
  const pos=new Map();groups.forEach((g,l)=>{g.forEach((n,i)=>{const lv=reverse?length-1-l:l;const main=horizontal?126+lv*212:84+lv*128,c=(horizontal?h:w)/2+(i-(g.length-1)/2)*(horizontal?116:174);pos.set(n.id,{x:horizontal?main:c,y:horizontal?c:main})})});
  for(const edge of model.edges){const a=pos.get(edge.from),b=pos.get(edge.to),sign=horizontal?Math.sign(b.x-a.x):Math.sign(b.y-a.y);const x1=a.x+(horizontal?sign*72:0),y1=a.y+(horizontal?0:sign*34),x2=b.x-(horizontal?sign*72:0),y2=b.y-(horizontal?0:sign*34);arrow(x1,y1,x2,y2,edge.dashed);if(edge.label)txt((x1+x2)/2,(y1+y2)/2-8,edge.label,{'font-size':10});}
  for(const n of model.nodes){const {x,y}=pos.get(n.id),a={fill:'#168f851a',stroke:'#168f85','stroke-width':'1.5'};
   if(n.shape==='diamond')svg.appendChild(el('polygon',{...a,points:`${x},${y-38} ${x+72},${y} ${x},${y+38} ${x-72},${y}`}));
   else if(n.shape==='circle')svg.appendChild(el('ellipse',{...a,cx:x,cy:y,rx:72,ry:34}));
   else svg.appendChild(el('rect',{...a,x:x-72,y:y-34,width:144,height:68,rx:n.shape==='rounded'?25:7}));
   txt(x,y+4,n.label);
  }
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
 }
 const fig=doc.createElement('div');fig.className='sc-visual sc-mermaid';fig.appendChild(svg);parent.appendChild(fig);return true;
}
const api={parse,render};if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.SidechatMermaidLite=api;
})(globalThis);
