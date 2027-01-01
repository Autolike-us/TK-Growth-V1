// Builds dist/<name>-<version>.zip containing only what Chrome needs (no tests, no git data).
// `--tester` adds tester/tester.js, an on-page panel for browser agents, and switches live tasks off: dist/<name>-<version>-tester.zip.
// `--store` makes the Chrome Web Store package: no tabs permission, store name and summary, no .md files: dist/<name>-<version>-store.zip.
// Usage: npm run package   (no dependencies; works on Windows, macOS and Linux)
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.join(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const name=require(path.join(root,'package.json')).name;
if(!process.argv.includes('--dev')&&!/enforce:\s*true|"enforce":\s*true/.test(fs.readFileSync(path.join(root,'license-config.js'),'utf8'))){console.error('Refusing to package: license enforcement is off. Run `node scripts/configure-license.cjs --api https://your-site --jwk \'{...}\'` first, or pass --dev for an unlocked test build.');process.exit(1);}
const files=[],TESTER=process.argv.includes('--tester'),STORE=process.argv.includes('--store');
if(STORE&&(TESTER||process.argv.includes('--dev'))){console.error('--store cannot be combined with --tester or --dev.');process.exit(1);}
for(const f of fs.readdirSync(root)){if(/\.(js|html|css|json|md)$/.test(f)&&!(STORE&&f.endsWith('.md'))&&!['package.json','package-lock.json'].includes(f))files.push(f);}
for(const f of fs.existsSync(path.join(root,'icons'))?fs.readdirSync(path.join(root,'icons')):[])files.push('icons/'+f);
if(TESTER)files.push('tester/tester.js');
const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0;});
const crc32=b=>{let c=0xFFFFFFFF;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
const parts=[],central=[];let offset=0;
const dosTime=0,dosDate=((2026-1980)<<9)|(1<<5)|1;
const DEV=process.argv.includes('--dev');
for(const f of files){
  let data=fs.readFileSync(path.join(root,f));if(DEV&&f==='license-config.js')data=Buffer.from(data.toString('utf8').replace(/"enforce":\s*true/,'"enforce": false'));
  if(TESTER&&f==='manifest.json'){const m=JSON.parse(data);m.name+=' TEST';m.content_scripts[0].js.push('replies.js','tester/tester.js');data=Buffer.from(JSON.stringify(m,null,2));}
  if(STORE&&f==='manifest.json'){const m=JSON.parse(data);Object.assign(m,JSON.parse(fs.readFileSync(path.join(root,'store/manifest.store.json'),'utf8')));m.permissions=m.permissions.filter(p=>p!=='tabs');data=Buffer.from(JSON.stringify(m,null,2));}
  const comp=zlib.deflateRawSync(data,{level:9}),nameBuf=Buffer.from(f),crc=crc32(data);
  const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(20,4);lh.writeUInt16LE(0x0800,6);lh.writeUInt16LE(8,8);lh.writeUInt16LE(dosTime,10);lh.writeUInt16LE(dosDate,12);lh.writeUInt32LE(crc,14);lh.writeUInt32LE(comp.length,18);lh.writeUInt32LE(data.length,22);lh.writeUInt16LE(nameBuf.length,26);
  parts.push(lh,nameBuf,comp);
  const ch=Buffer.alloc(46);ch.writeUInt32LE(0x02014b50,0);ch.writeUInt16LE(20,4);ch.writeUInt16LE(20,6);ch.writeUInt16LE(0x0800,8);ch.writeUInt16LE(8,10);ch.writeUInt16LE(dosTime,12);ch.writeUInt16LE(dosDate,14);ch.writeUInt32LE(crc,16);ch.writeUInt32LE(comp.length,20);ch.writeUInt32LE(data.length,24);ch.writeUInt16LE(nameBuf.length,28);ch.writeUInt32LE(offset,42);
  central.push(ch,nameBuf);offset+=30+nameBuf.length+comp.length;
}
const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const out=path.join(root,'dist',`${name}-${manifest.version}${STORE?'-store':TESTER?'-tester':DEV?'-dev-unlocked':''}.zip`);
fs.writeFileSync(out,Buffer.concat([...parts,cd,end]));
console.log(`Built ${path.relative(root,out)} (${files.length} files). Unzip it and load the folder with chrome://extensions → Load unpacked.`);
