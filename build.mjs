import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs';

// Keep the source tree directly playable. Only the deployed HTML needs versioned URLs.
const dist=new URL('./dist/',import.meta.url);
mkdirSync(new URL('js/',dist),{recursive:true});
const html=readFileSync(new URL('index.html',import.meta.url),'utf8');
const assets=new Set();
const output=html.replace(/(src|href)="(js\/[\w-]+\.js|styles\.css|favicon\.svg)"/g,(_,attr,path)=>{
  const bytes=readFileSync(new URL(path,import.meta.url));
  const version=createHash('sha256').update(bytes).digest('hex').slice(0,16);
  const filename=path.replace(/\.(js|css|svg)$/, `.${version}.$1`);
  assets.add(filename);
  writeFileSync(new URL(filename,dist),bytes);
  return `${attr}="${filename}"`;
});
writeFileSync(new URL('index.html',dist),output);

// Prune only fingerprinted output left over from previous builds.
for(const folder of ['','js/']){
  for(const name of readdirSync(new URL(folder,dist))){
    const path=folder+name;
    if(!assets.has(path)&&/^(js\/[\w-]+|styles|favicon)\.[a-f0-9]{16}\.(js|css|svg)$/.test(path)){
      unlinkSync(new URL(path,dist));
    }
  }
}
