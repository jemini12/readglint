'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'), ext=path.join(root,'extension');
execFileSync(process.execPath,[path.join(__dirname,'check.cjs')],{stdio:'inherit'});
const manifest=JSON.parse(fs.readFileSync(path.join(ext,'manifest.json'),'utf8'));
assert(/^\d+\.\d+\.\d+$/.test(manifest.version));
const dist=path.join(root,'dist'), output=path.join(dist,'readglint-Safari-v'+manifest.version+'.zip');
fs.mkdirSync(dist,{recursive:true});
const files=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 if(e.name.startsWith('.'))return [];
 const f=path.join(dir,e.name);
 if(e.isDirectory())return files(f);
 assert(e.isFile(),'Unexpected non-file: '+f);
 return [path.relative(ext,f)];
}).sort();
const entries=files(ext);
if(fs.existsSync(output))fs.unlinkSync(output);
try{
 execFileSync('zip',['-X','-q',output,...entries],{cwd:ext,stdio:'inherit'});
 execFileSync('unzip',['-tq',output],{stdio:'inherit'});
 const actual=execFileSync('unzip',['-Z1',output],{encoding:'utf8'}).trim().split('\n').sort();
 assert.deepEqual(actual,entries);
 for(const file of entries)assert.deepEqual(execFileSync('unzip',['-p',output,file]),fs.readFileSync(path.join(ext,file)));
}catch(err){
 if(fs.existsSync(output))fs.unlinkSync(output);
 console.error('Packaging failed. Install zip and unzip and retry.');
 throw err;
}
console.log('Created '+path.relative(root,output)+' ('+entries.length+' files)');
