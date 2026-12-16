'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'), ext=path.join(root,'extension');
const read=p=>fs.readFileSync(p,'utf8');
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
const manifest=JSON.parse(read(path.join(ext,'manifest.json')));
const pkg=JSON.parse(read(path.join(root,'package.json')));
assert.equal(manifest.name,'readglint');
assert.equal(manifest.version,pkg.version,'Keep manifest and project versions aligned');
assert.equal(manifest.manifest_version,3);
function localRef(file,base=ext){
 assert.equal(typeof file,'string');
 const full=path.resolve(base,file);
 assert(full.startsWith(ext+path.sep),'Reference must remain in extension folder: '+file);
 assert(fs.statSync(full).isFile(),'Missing referenced file: '+file);
}
for(const item of manifest.content_scripts||[])for(const file of [...(item.js||[]),...(item.css||[])])localRef(file);
for(const file of manifest.background?.scripts||[])localRef(file);
if(manifest.background?.service_worker)localRef(manifest.background.service_worker);
localRef(manifest.action.default_popup);
for(const f of Object.values(manifest.icons||{}))localRef(f);
for(const f of Object.values(manifest.action.default_icon||{}))localRef(f);
for(const file of walk(ext)){
 if(file.endsWith('.html'))for(const m of read(file).matchAll(/(?:src|href)="([^"]+)"/g)){
  if(!/^(?:https?:|#|data:)/.test(m[1]))localRef(m[1],path.dirname(file));
 }
}
const files=[...walk(ext),...walk(path.join(root,'tests')),...walk(path.join(root,'scripts'))].filter(f=>/\.(?:js|cjs|mjs)$/.test(f));
for(const file of files)execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
console.log('Verified manifest references and JavaScript syntax ('+files.length+' files).');
