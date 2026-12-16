/* Read-only content capture. No requests, storage, or composer manipulation. */
(function (scope) {
  'use strict';
  const visual=scope.SidechatVisual||(typeof require==='function'?require('./visual-core.js'):null);
  const mermaid=scope.SidechatMermaidLite||(typeof require==='function'?require('./mermaid-lite.js'):null);
  const markdown=scope.marked||(typeof require==='function'?require('./vendor/marked.umd.js'):null);
  const providers = {
    chatgpt: { name: 'ChatGPT', selectors: ['[data-message-author-role="assistant"]', '[data-testid="assistant-message"]', '[data-testid="assistant-turn"]', '[data-message-role="assistant"]'] },
    claude: { name: 'Claude', selectors: ['[data-testid="assistant-message"]', '[data-testid="assistant-turn"]', '[data-message-author-role="assistant"]', '.font-claude-response', '.standard-markdown'] },
    gemini: { name: 'Gemini', selectors: ['model-response', '[data-message-author-role="assistant"]', '.model-response-text', 'message-content.model-response-text'] }
  };
  const badContext = '[data-message-author-role="user"],[data-message-role="user"],[data-testid="user-message"],[data-testid="user-turn"],.human-turn,user-query,.user-query,form,textarea,input,[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"],nav,[role="navigation"],[role="dialog"],[role="search"]';
  const excluded = new Set('script style noscript template input textarea select button form nav object embed video audio link meta base'.split(' '));
  const tags = new Set('div section article p h1 h2 h3 h4 h5 h6 br hr ul ol li dl dt dd blockquote pre code kbd samp strong b em i u s del ins mark sub sup table thead tbody tfoot tr th td a span details summary figure figcaption caption colgroup col small abbr time'.split(' '));
  const mathTags = new Set('math mrow mi mn mo mtext mspace ms mfrac msqrt mroot mstyle merror mpadded mphantom mfenced menclose msub msup msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mtd semantics'.split(' '));
  const mathAttrs = new Set('display mathvariant stretchy fence separator accent accentunder movablelimits largeop form open close separators notation columnalign rowalign columnspacing rowspacing rowspan columnspan linethickness width height depth'.split(' '));
  function providerFor(hostname) {
    if (hostname === 'chatgpt.com' || hostname === 'chat.openai.com') return 'chatgpt';
    if (hostname === 'claude.ai') return 'claude';
    if (hostname === 'gemini.google.com') return 'gemini';
    return null;
  }
  function asElement(node) { return node?.nodeType === 1 ? node : node?.parentElement || null; }
  function hidden(e) {
    return e.hidden || e.hasAttribute?.('hidden') || e.getAttribute?.('aria-hidden') === 'true' || e.getAttribute?.('inert') !== null && e.hasAttribute?.('inert') ||
      /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:!important)?\s*(?:;|$)/i.test(e.getAttribute?.('style') || '');
  }
  function validTarget(e) {
    if (!e || !e.closest || e.closest(badContext) || e.closest('[hidden],[aria-hidden="true"],[inert]')) return false;
    return !['html','body','main'].includes((e.localName || '').toLowerCase());
  }
  function findAnswer(target, provider) {
    const el = asElement(target);
    if (!validTarget(el) || !providers[provider]) return null;
    for (const selector of providers[provider].selectors) {
      const candidate = el.closest(selector);
      if (candidate && validTarget(candidate) && !hidden(candidate)) return candidate;
    }
    return null;
  }
  function findManual(target, provider) {
    const el = asElement(target);
    if (!validTarget(el)) return null;
    const answer = findAnswer(el, provider);
    if (answer) return answer;
    // Prefer a bounded semantic document, but never capture the whole page or a form.
    for (const selector of ['[role="document"],.markdown,.prose,.standard-markdown','article,section','pre,table,blockquote,p,li,h1,h2,h3,h4,h5,h6']) {
      const candidate = el.closest(selector);
      if (candidate && validTarget(candidate) && !candidate.querySelector?.('textarea,input,[contenteditable="true"],[role="textbox"],[data-message-author-role="user"],[data-message-role="user"],[data-testid="user-message"],[data-testid="user-turn"],user-query')) return candidate;
    }
    // Last resort: explicitly clicked bounded DIV for layouts without semantic markup.
    const block=el.closest('div');
    if(block && validTarget(block) && (block.textContent||'').trim().length>0 && (block.textContent||'').length<=30000 &&
       !block.querySelector?.('form,textarea,input,[contenteditable="true"],[role="textbox"],[data-message-author-role="user"],[data-message-role="user"],[data-testid="user-message"],user-query,nav'))return block;
    return null;
  }
  function safeURL(raw, base) {
    if(typeof raw!=='string'||!raw.trim())return null;
    try { const u = base ? new URL(raw, base) : new URL(raw); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null; } catch { return null; }
  }
  function generatedSteps(node) {
    if (node.getAttribute('data-d-component')!=='box' || node.getAttribute('data-d-direction')!=='col') return null;
    const rows=Array.from(node.children);
    if (rows.length<3 || rows.length>79 || rows.length%2===0) return null;
    const steps=[];
    for (const [index,row] of rows.entries()) {
      if (hidden(row) || row.getAttribute('data-d-component')!=='row' || row.getAttribute('data-d-direction')!=='row') return null;
      const [box,description]=row.children;
      if (box?.getAttribute('data-d-component')!=='box' || box.children.length!==1 || hidden(box)) return null;
      const [label]=box.children;
      if (index%2===1) {
        if (row.children.length!==1 || label.localName!=='svg' || label.getAttribute('data-d-component')!=='icon' ||
          label.getAttribute('aria-hidden')!=='true' || row.textContent.trim()) return null;
      } else {
        if (row.children.length!==2 || label.localName!=='p' || label.getAttribute('data-d-component')!=='text' ||
          hidden(label) || hidden(description)) return null;
        const paragraph=child=>child.localName==='p' && child.getAttribute('data-d-component')==='text' && !hidden(child);
        const boxed=description.getAttribute('data-d-component')==='box' && description.getAttribute('data-d-direction')==='col';
        if (!paragraph(description) && !(boxed && description.children.length>=2 && Array.from(description.children).every(paragraph))) return null;
        steps.push({label,description,numbered:boxed && /^\d{1,3}$/.test(label.textContent.trim())});
      }
    }
    return steps;
  }
  function snapshotTree(root, base, limits = {}) {
    const maxNodes = limits.maxNodes || 18000, maxChars = limits.maxChars || 300000;
    let count = 0, chars = 0, mediaChars=0, mediaCount=0, truncated = false;
    const text = value => {
      const remain = Math.max(0, maxChars - chars);
      const result = String(value || '').slice(0, remain); chars += result.length;
      if (result.length < String(value || '').length) truncated = true;
      return result ? [{ text: result }] : [];
    };
    function walk(node, depth=0, inMath=false, isRoot=false) {
      // Renderer markers such as comments do not consume the snapshot budget.
      if (!node || ![1,3,9,11].includes(node.nodeType)) return [];
      if (count++ >= maxNodes || depth > 100 || chars >= maxChars) { truncated = true; return []; }
      if (node.nodeType === 3) return text(node.nodeValue || '');
      const kids = () => {
        let list=Array.from(node.childNodes||[]);
        if(node.shadowRoot?.childNodes?.length)list=Array.from(node.shadowRoot.childNodes);
        if(node.localName==='slot'&&typeof node.assignedNodes==='function'){const assigned=node.assignedNodes({flatten:true});if(assigned.length)list=assigned;}
        return list.flatMap(n=>walk(n,depth+1,inMath));
      };
      if (node.nodeType !== 1) return kids();
      const tag = (node.localName || node.tagName || '').toLowerCase();
      if (excluded.has(tag) || (!isRoot && hidden(node)) || (!isRoot && ['button','toolbar','menu','navigation','search','textbox'].includes(node.getAttribute?.('role')))) return [];
      if (node.hasAttribute?.('data-sidechat-control')) return [];
      if (!inMath && (node.classList?.contains('katex') || node.classList?.contains('katex-display') || node.classList?.contains('MathJax'))) {
        const math = node.querySelector?.('math');
        if (math) return walk(math,depth+1,true,true);
      }
      if (tag === 'math' || inMath) {
        if (!mathTags.has(tag)) return tag === 'annotation' || tag === 'annotation-xml' ? [] : kids();
        const attrs = {};
        for (const a of Array.from(node.attributes || [])) if (mathAttrs.has(a.name) && String(a.value).length <= 100) attrs[a.name] = a.value;
        return [{tag,math:true,attrs,children:Array.from(node.childNodes||[]).flatMap(n=>walk(n,depth+1,true))}];
      }
      if (['img','svg','canvas','iframe'].includes(tag)) {
        const snap=visual?.snapshot(node,base);if(!snap)return [];
        const size=JSON.stringify(snap).length;
        if(++mediaCount>40||mediaChars+size>12000000){truncated=true;return text('[시각 자료 — 용량 제한으로 생략]');}
        mediaChars+=size;
        return [{visual:snap}];
      }
      const steps=tag==='div'?generatedSteps(node):null;
      if (steps) return [{
        tag:'ol',attrs:{steps:steps.every(step=>step.numbered)?'numbered':'labelled'},
        children:steps.map(({label,description,numbered})=>{
          const content=walk(description,depth+1);
          const title=numbered?content[0]?.children[0]:null;
          if (title?.tag==='p') title.children=[{tag:'strong',children:title.children}];
          return {tag:'li',children:[
            {tag:'p',children:[{tag:'strong',children:Array.from(label.childNodes).flatMap(child=>walk(child,depth+1))}]},
            ...content
          ]};
        })
      }];
      if(tag==='pre'){
        const code=node.querySelector?.('code')||node,raw=(code.textContent||'').replace(/^\s*mermaid\s*\r?\n/i,'');
        const language=(code.getAttribute?.('class')||'').match(/(?:^|\s)language-([\w+#.-]{1,24})(?:\s|$)/)?.[1]||code.getAttribute?.('data-language')||node.getAttribute?.('data-language')||'';
        if((language.toLowerCase()==='mermaid'||/^(?:flowchart|graph)\s+(?:TD|TB|LR|RL|BT)\b|^sequenceDiagram\b/i.test(raw.trim()))&&raw.trim()){
          const source=raw.slice(0,Math.max(0,maxChars-chars));chars+=source.length;
          return [{diagramSource:source}];
        }
      }
      const children = kids();
      let normalized=tag;
      const role=node.getAttribute?.('role');
      if(role==='heading'&&/^([1-6])$/.test(node.getAttribute?.('aria-level')||''))normalized='h'+node.getAttribute('aria-level');
      else if(role==='list')normalized='ul';else if(role==='listitem')normalized='li';
      if (isRoot&&tag==='li'&&node.getAttribute('data-message-role')==='assistant')normalized='article';
      if (!tags.has(normalized)) return children;
      const attrs = {};
      if (tag === 'a') { const href=safeURL(node.getAttribute?.('href'),base); if(href) attrs.href=href; }
      if (tag==='td'||tag==='th') for(const key of ['colspan','rowspan']) { const v=node.getAttribute?.(key); if (/^[1-9]\d?$/.test(v||'')) attrs[key]=v; }
      if (tag==='ol') {const v=node.getAttribute?.('start');if(/^-?\d{1,5}$/.test(v||''))attrs.start=v;}
      if (tag==='code') {const lang=(node.getAttribute?.('class')||'').match(/(?:^|\s)language-([\w+#.-]{1,24})(?:\s|$)/);if(lang)attrs.language=lang[1];}
      if (tag==='details') attrs.open='';
      if(['th','td'].includes(tag)){const align=node.getAttribute?.('align')||node.style?.textAlign;if(['left','right','center'].includes(align))attrs.align=align;}
      if(['div','section','article','figure'].includes(tag)&&node.children?.length>=2)try{
        const st=node.ownerDocument?.defaultView?.getComputedStyle(node);
        if(st?.display==='grid'){const count=String(st.gridTemplateColumns||'').trim().split(/\s+/).filter(x=>/^\d+(?:\.\d+)?px$/.test(x)).length;if(count>=2&&count<=4)attrs.columns=count;}
        else if(st?.display==='flex'&&st.flexDirection?.startsWith('row')&&st.flexWrap==='wrap'&&node.children.length<=4)attrs.columns=Math.min(4,node.children.length);
      }catch{}
      if(['span','code'].includes(tag)&&node.closest?.('pre'))try{const st=node.ownerDocument?.defaultView?.getComputedStyle(node);if(st?.color&&/^(?:rgba?\([\d.,% ]+\)|#[\da-f]{3,8})$/i.test(st.color))attrs.codeColor=st.color;}catch{}
      return [{tag:normalized,attrs,children}];
    }
    const nodes=walk(root,0,false,true);
    return {nodes,truncated};
  }
  function plainText(nodes) {
    const blocks = new Set('div section article p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd blockquote pre table tr figure figcaption details summary'.split(' '));
    const walk = list => list.map(n=>n.text!==undefined?n.text:n.visual?'['+(n.visual.alt||n.visual.label||'이미지')+']\n':n.diagramSource?'\n```mermaid\n'+n.diagramSource+'\n```\n':n.tag==='br'?'\n':n.tag==='hr'?'\n———\n':walk(n.children||[])+(n.tag==='td'||n.tag==='th'?'\t':blocks.has(n.tag)?'\n':'')).join('');
    // Preserve indentation and line breaks inside code.
    return walk(nodes).trim();
  }
  function headings(nodes) {
    const list=[];
    function visit(items){ for(const n of items){ if(/^h[1-6]$/.test(n.tag||'')){ const text=plainText(n.children||[]); if(text)list.push({text:text.slice(0,140),level:Number(n.tag[1])}); } if(n.children)visit(n.children); } }
    visit(nodes);return list;
  }
  function titleFor(nodes, provider) { return headings(nodes)[0]?.text || plainText(nodes).split(/\r?\n/).find(x=>x.trim())?.trim().slice(0,85) || providers[provider]?.name || '읽기 문서'; }
  function capture(root, provider, url, label) {
    const tree=snapshotTree(root,url);
    const plain=plainText(tree.nodes);if(!plain)return null;
    function hasRich(items){return items.some(n=>n.visual||n.diagramSource||/^h[1-6]$|^(?:table|ul|ol|pre|blockquote|strong|em|code)$/.test(n.tag||'')||(n.children&&hasRich(n.children)));}
    if(!hasRich(tree.nodes)&&/(?:^|\n)\s*(?:#{1,6}\s+|```[\w-]*\s*$|\|.+\|\s*$|[-*+]\s+|\d+\.\s+)/m.test(plain)){
      const parsed=fromText(plain,provider,url);if(parsed){parsed.label=label;parsed.truncated=parsed.truncated||tree.truncated;return parsed;}
    }
    return {id:String(Date.now())+'-'+Math.random().toString(36).slice(2,8),provider,source:safeURL(url,url),title:titleFor(tree.nodes,provider),label,nodes:tree.nodes,truncated:tree.truncated,scroll:0};
  }
  const pastedDocuments=new WeakMap();
  function rememberPaste(event, provider, url) {
    const input=event.currentTarget;
    pastedDocuments.delete(input);
    // Preserve a rich paste only when it replaces the entire textarea.
    if (input.selectionStart!==0 || input.selectionEnd!==input.value.length) return;
    const html=event.clipboardData?.getData('text/html');
    const text=event.clipboardData?.getData('text/plain')?.replace(/\r\n?/g,'\n');
    if (!text?.trim() || text.length>300000 || !html || html.length>4000000 || !html.includes('data-d-component')) return;
    try {
      // A template's contents stay inert. The Reader only renders the sanitized snapshot.
      const template=input.ownerDocument.createElement('template');
      template.innerHTML=html;
      const document=capture(template.content,provider,url,'붙여넣은 답변');
      function includesSteps(nodes) {
        return nodes.some(node=>node.attrs?.steps || (node.children&&includesSteps(node.children)));
      }
      if (document && includesSteps(document.nodes)) pastedDocuments.set(input,{text,document});
    } catch {}
  }
  function readPaste(input, provider, url) {
    const saved=pastedDocuments.get(input);
    pastedDocuments.delete(input);
    return saved?.text===input.value?saved.document:fromText(input.value,provider,url);
  }
  function fromText(text, provider, url) {
    const clean=String(text||'').slice(0,300000);
    if(!clean.trim())return null;
    let nodes;
    try{
      const T=text=>({text:String(text??'')});
      const N=(tag,children=[],attrs={})=>({tag,attrs,children});
      let count=0;
      function tokens(items,depth=0){if(depth>70)return [];return (items||[]).flatMap(t=>{
        if(++count>18000)return [];
        const next=()=>tokens(t.tokens,depth+1),body=()=>t.tokens?next():[T(t.text)];
        switch(t.type){
          case 'space':return [];
          case 'heading':return [N('h'+Math.min(6,Math.max(1,t.depth)),body())];
          case 'paragraph':return [N('p',body())];
          case 'text':return t.tokens?next():[T(t.text)];
          case 'escape':return [T(t.text)];
          case 'strong':return [N('strong',body())];
          case 'em':return [N('em',body())];
          case 'del':return [N('del',body())];
          case 'codespan':return [N('code',[T(t.text)])];
          case 'br':return [N('br')];
          case 'hr':return [N('hr')];
          case 'blockquote':return [N('blockquote',next())];
          case 'list':return [N(t.ordered?'ol':'ul',(t.items||[]).map(i=>N('li',[...(i.task?[T(i.checked?'☑ ':'☐ ')]:[]),...tokens(i.tokens,depth+1)])),t.ordered&&Number.isFinite(t.start)?{start:String(t.start)}:{})];
          case 'table':{const row=(cells,tag)=>N('tr',cells.map(c=>N(tag,tokens(c.tokens,depth+1),['left','center','right'].includes(c.align)?{align:c.align}:{})));return [N('table',[N('thead',[row(t.header,'th')]),N('tbody',(t.rows||[]).map(r=>row(r,'td')))])];}
          case 'code':{const language=(t.lang||'').split(/\s+/)[0];return language==='mermaid'?[{diagramSource:t.text}]:[N('pre',[N('code',[T(t.text)],/^[\w+#.-]{1,24}$/.test(language)?{language}: {})])];}
          case 'link':{const href=safeURL(t.href,url);return href?[N('a',body(),{href})]:body();}
          case 'image':{const src=visual?.safeImageURL(t.href,url);return src?[{visual:{kind:'image',src,alt:String(t.text||''),auto:/^data:/i.test(src)}}]:[T('[이미지: '+(t.text||'')+']')];}
          // Never interpret raw HTML from Markdown as DOM.
          case 'html':return [T(t.raw||t.text)];
          default:return t.tokens?next():t.text?[T(t.text)]:[T(t.raw||'')];
        }
      });}
      nodes=markdown?.lexer?tokens(markdown.lexer(clean,{gfm:true,breaks:false})):null;
    }catch{}
    if(!nodes?.length)nodes=clean.split(/\n{2,}/).map(t=>({tag:'p',attrs:{},children:[{text:t}]}));
    return {id:String(Date.now())+'-'+Math.random().toString(36).slice(2,8),provider,source:safeURL(url,url),title:titleFor(nodes,provider),label:'붙여넣은 Markdown / 텍스트',nodes,truncated:String(text).length>clean.length,scroll:0};
  }
  function render(doc,nodes,container) {
    const toc=[];
    function append(parent, items) {
      for(const n of items) {
        if(n.text!==undefined){parent.appendChild(doc.createTextNode(n.text));continue;}
        if(n.visual){visual?.render(doc,parent,n.visual);continue;}
        if(n.diagramSource){const shown=mermaid?.render(doc,parent,n.diagramSource);const details=doc.createElement('details');details.open=!shown;const summary=doc.createElement('summary');summary.textContent=shown?'Mermaid 원본 코드 (간이 렌더링)':'이 Mermaid 문법은 자동 렌더링할 수 없습니다 · 원본 코드';details.appendChild(summary);const pre=doc.createElement('pre'),code=doc.createElement('code');code.textContent=n.diagramSource;pre.appendChild(code);details.appendChild(pre);parent.appendChild(details);continue;}
        if(n.math?!mathTags.has(n.tag):!tags.has(n.tag))continue;
        const el=n.math?doc.createElementNS('http://www.w3.org/1998/Math/MathML',n.tag):doc.createElement(n.tag);
        for(const [k,v] of Object.entries(n.attrs||{})) {
          if(n.math && mathAttrs.has(k))el.setAttribute(k,v);
          else if(n.tag==='a'&&k==='href'&&safeURL(v,v)){el.href=v;el.target='_blank';el.rel='noopener noreferrer';}
          else if(['th','td'].includes(n.tag)&&['rowspan','colspan'].includes(k))el.setAttribute(k,v);
          else if(n.tag==='ol'&&k==='start')el.setAttribute(k,v);
          else if(n.tag==='ol'&&k==='steps'&&(v==='numbered'||v==='labelled')){
            el.className=v==='numbered'?'sc-steps sc-steps-numbered':'sc-steps';
            el.setAttribute('role','list');
          }
          else if(n.tag==='details'&&k==='open')el.open=true;
          else if(n.tag==='code'&&k==='language')el.dataset.language=v;
          else if(['th','td'].includes(n.tag)&&k==='align'&&['left','right','center'].includes(v))el.style.textAlign=v;
          else if(k==='columns'&&v>=2&&v<=4){el.className='sc-layout-grid';el.style.setProperty('--sc-columns',String(v));}
          else if(k==='codeColor'&&/^(?:rgba?\([\d.,% ]+\)|#[\da-f]{3,8})$/i.test(v))el.style.color=v;
        }
        append(el,n.children||[]);
        if(/^h[1-6]$/.test(n.tag))toc.push({el,text:plainText(n.children||[]),level:Number(n.tag[1])});
        if(n.tag==='table'){const wrap=doc.createElement('div');wrap.className='table-wrap';wrap.appendChild(el);parent.appendChild(wrap);}
        else parent.appendChild(el);
      }
    }
    append(container,nodes);return toc.filter(x=>x.text);
  }
  const api={providers,providerFor,findAnswer,findManual,safeURL,snapshotTree,plainText,headings,titleFor,capture,rememberPaste,readPaste,fromText,render};
  if(typeof module!=='undefined'&&module.exports)module.exports=api; else scope.SidechatReaderCore=api;
})(globalThis);
