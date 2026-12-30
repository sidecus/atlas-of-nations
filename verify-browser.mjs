// Run with Playwright Core and Chromium available. No server or network is needed.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright-core');
const local=path=>new URL(path,import.meta.url);
execFileSync(process.execPath,[fileURLToPath(local('build.mjs'))]);
const built=readFileSync(local('dist/index.html'),'utf8');
const files=new Map([['/index.html',fileURLToPath(local('dist/index.html'))]]);
const source=readFileSync(local('index.html'),'utf8');
for(const [,asset] of source.matchAll(/<(?:script|link) [^>]*(?:src|href)="([^"]+)"/g)){
  const bytes=readFileSync(local(asset));
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16);
  const name=asset.replace(/\.(js|css)$/,'.'+hash+'.$1');
  assert.ok(built.includes('"'+name+'"'),name);
  const path=fileURLToPath(local('dist/'+name));
  assert.deepEqual(readFileSync(path),bytes);
  files.set('/'+name,path);
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
async function check(name,test){
  const page=await browser.newPage({offline:true,viewport:{width:1380,height:880}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await test(page);
    assert.deepEqual(errors,[]);
    console.log('PASS',name);
  }finally{
    await page.close();
  }
}

// Intercept the built page locally so we can suspend a request without sleeping.
async function startup(page,script,fail=false){
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  const target=[...files.keys()].find(path=>path.startsWith('/js/'+script+'.'));
  assert.ok(target);
  await page.route('**/*',async route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/_vercel/insights/script.js')return route.fulfill({body:'',contentType:'application/javascript'});
    if(!files.has(pathname))return route.abort();
    if(pathname===target){
      if(fail)return route.abort('failed');
      await gate;
    }
    return route.fulfill({path:files.get(pathname)});
  });
  const requested=page.waitForRequest('https://atlas.invalid'+target);
  await page.goto('https://atlas.invalid/index.html',{waitUntil:'commit'});
  await requested;
  return release;
}

async function advance(page){
  await page.waitForSelector('#startup',{state:'hidden'});
  await page.keyboard.press('ArrowRight');
  await page.hover('#world');
  assert.ok(await page.evaluate(()=>state.turn>=2&&!running));
}

async function offlineBatch(page,file,workers){
  const network=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await page.addInitScript(enabled=>{
    Math.random=()=>0.375;
    window.replies=0;
    if(!enabled){window.Worker=undefined;return}
    window.Worker=class extends Worker{
      constructor(...args){
        super(...args);
        this.addEventListener('message',()=>window.replies++);
      }
    };
  },workers);
  await page.goto(local(file).href);
  await advance(page);
  const snapshot=()=>page.evaluate(()=>[state.seed,state.turn,running,state.nations.map(c=>[c.name,c.strategy,c.hp])]);
  const before=await snapshot();
  await page.click('#batch');
  await page.click('#batchSetup');
  await page.fill('#seed','42345');
  await page.click('#apply');
  await page.fill('#runs','4');
  await page.fill('#turns','35');
  await page.click('#run');
  await page.waitForSelector('#results table',{timeout:60000});
  const rows=await page.evaluate(()=>batchHistory[0].rows);
  assert.equal(rows.length,6);
  assert.equal(await page.evaluate(()=>window.replies),workers?4:0);
  await page.click('#byWins');
  assert.match(await page.innerText('#results'),/获胜局数/);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#experiment',{state:'hidden'});
  assert.deepEqual(await snapshot(),before);
  if(file==='index.html'&&workers){
    await page.click('#review');
    await page.click('#labStart');
    await page.waitForSelector('#guidedResults table',{timeout:180000});
    assert.equal(await page.evaluate(()=>window.replies),104);
    await page.click('#guidedBack');
    assert.deepEqual(await snapshot(),before);
  }
  assert.deepEqual(network,[]);
  return {before,rows};
}

try{
  await check('analytics never blocks play',async page=>{
    const release=await startup(page,'analytics');
    try{await advance(page)}finally{release()}
  });
  await check('input before the interface loads',async page=>{
    const release=await startup(page,'interface');
    try{
      await page.waitForFunction(()=>typeof makeAtlas==='function');
      assert.ok(await page.isVisible('#startup'));
      await page.keyboard.press('ArrowRight');
      await page.mouse.move(400,400);
      assert.ok(await page.evaluate(()=>!document.getElementById('world').onpointermove));
    }finally{release()}
    await advance(page);
  });
  await check('late experiments attach to an open recap',async page=>{
    const release=await startup(page,'experiments');
    try{
      await advance(page);
      assert.ok(await page.isDisabled('#batch'));
      await page.click('#review');
      assert.ok(await page.isHidden('#lab'));
    }finally{release()}
    await page.waitForSelector('#labStart:enabled');
    assert.ok(await page.isEnabled('#batch'));
    assert.ok(await page.textContent('#nextExperiment'));
  });
  await check('missing experiments leave the game playable',async page=>{
    await startup(page,'experiments',true);
    await page.waitForLoadState('domcontentloaded');
    await advance(page);
    assert.ok(await page.isDisabled('#batch'));
    assert.match(await page.textContent('#batch'),/加载失败/);
    await page.click('#restart');
    await page.click('#review');
    assert.ok(await page.isVisible('#honors')&&await page.isHidden('#lab'));
  });
  for(const name of ['engine','motion','atlas','comparison','king','interface']){
    await check('missing '+name+' reports an error',async page=>{
      await startup(page,name,true);
      await page.waitForLoadState('domcontentloaded');
      assert.match(await page.innerText('#startup'),/加载失败/);
      assert.ok(await page.evaluate(()=>document.querySelector('main').inert));
      await page.keyboard.press('ArrowRight');
    });
  }
  let reference;
  for(const [file,workers] of [['index.html',true],['dist/index.html',true],['index.html',false]]){
    await check(file+' offline '+(workers?'workers':'fallback'),async page=>{
      const result=await offlineBatch(page,file,workers);
      if(reference)assert.deepEqual(result,reference);
      reference=result;
    });
  }
}finally{
  await browser.close();
}
