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
  const name=asset.replace(/\.(js|css|svg)$/,'.'+hash+'.$1');
  assert.ok(built.includes('"'+name+'"'),name);
  const path=fileURLToPath(local('dist/'+name));
  assert.deepEqual(readFileSync(path),bytes);
  files.set('/'+name,path);
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
async function check(name,test,locale='zh-CN'){
  const page=await browser.newPage({locale,offline:true,viewport:{width:1380,height:880}});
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
  for(const name of ['language','engine','motion','tabletop','atlas','comparison','king','interface']){
    await check('missing '+name+' reports an error',async page=>{
      await startup(page,name,true);
      await page.waitForLoadState('domcontentloaded');
      assert.match(await page.innerText('#startup'),/加载失败/);
      assert.ok(await page.evaluate(()=>document.querySelector('main').inert));
      await page.keyboard.press('ArrowRight');
    });
  }
  await check('browser language, live switching and saved preference',async page=>{
    await page.addInitScript(()=>{Math.random=()=>0.375});
    await page.goto(local('index.html').href);
    await advance(page);
    assert.equal(await page.getAttribute('html','lang'),'en');
    assert.match(await page.title(),/Atlas of Nations/);
    const english=async selector=>{
      const text=await page.locator(selector).evaluate(el=>{
        const copy=el.cloneNode(true);
        copy.querySelector('#language')?.remove();
        return [copy.textContent,...[...copy.querySelectorAll('[title],[aria-label]')].map(n=>n.title||n.getAttribute('aria-label'))].join(' ');
      });
      assert.doesNotMatch(text,/\p{Script=Han}/u,selector+' contains '+text.match(/.{0,25}\p{Script=Han}.{0,25}/u)?.[0]);
    };
    await english('body');
    await page.click('#top .country');
    await page.selectOption('#eventFilter','3');
    await page.click('#plus');
    await english('#details');
    const snapshot=()=>page.evaluate(()=>[state.seed,state.turn,running,selected,zoom,$('eventFilter').value,state.nations.map(c=>[c.name,c.hp,c.strategy])]);
    const before=await snapshot();
    await page.click('#language');
    assert.equal(await page.getAttribute('html','lang'),'zh-CN');
    assert.match(await page.innerText('#details'),/国力值/);
    assert.deepEqual(await snapshot(),before);
    await page.reload();
    await advance(page);
    assert.equal(await page.getAttribute('html','lang'),'zh-CN');
    await page.click('#language');
    for(const [button,dialog] of [['help','rules'],['setup','settings'],['all','countries'],['review','recap'],['king','kingSetup']]){
      await page.click('#'+button);
      await english('#'+dialog);
      await page.keyboard.press('Escape');
    }
    await page.click('#batch');
    await page.fill('#runs','2');
    await page.fill('#turns','3');
    await page.click('#run');
    await page.waitForSelector('#results table');
    await page.fill('#turns','4');
    await page.click('#run');
    await page.waitForSelector('#results [data-run="1"]');
    await english('#experiment');
    await page.keyboard.press('Escape');
    await page.click('#language');
    await page.click('#batch');
    assert.match(await page.innerText('#results'),/每局年数/);
    await page.keyboard.press('Escape');
    await page.click('#language');
    await page.click('#king');
    await page.click('#kingRandom');
    await page.click('#skip');
    await english('#meeting');
    await page.click('#offer');
    await english('#meeting');
    await page.keyboard.press('Escape');
    await page.click('#language');
    await page.click('#language');
    await page.click('#review');
    await english('#kingReport');
  },'en-GB');
  await check('guide topics, keyboard navigation and narrow layouts',async page=>{
    await page.goto(local('index.html').href);
    await advance(page);
    const turn=await page.evaluate(()=>state.turn);
    for(const [width,contactLabel] of [[1280,'联系我们'],[320,'Contact us']]){
      await page.setViewportSize({width,height:720});
      assert.ok(await page.evaluate(()=>$('help').getBoundingClientRect().right<=$('language').getBoundingClientRect().left));
      await page.click('#help');
      assert.ok(await page.isVisible('#observeGuide'));
      const contact=page.locator('#rules .sectionHead').getByRole('link',{name:contactLabel});
      assert.ok(await contact.isVisible());
      assert.equal(await contact.getAttribute('href'),'mailto:support@hungryfool.net');
      assert.ok(await page.locator('#rules .sectionHead').evaluate(el=>el.scrollWidth<=el.clientWidth));
      await page.focus('#observeTab');
      await page.keyboard.press('ArrowDown');
      assert.ok(await page.isVisible('#batchGuide'));
      await page.keyboard.press('ArrowRight');
      assert.ok(await page.isVisible('#settingsGuide'));
      for(const tab of await page.locator('#rules [role=tab]').all()){
        await tab.click();
        const panel=page.locator('#rules [role=tabpanel]:visible');
        assert.equal(await panel.getAttribute('id'),await tab.getAttribute('aria-controls'));
        assert.equal(await tab.getAttribute('aria-selected'),'true');
        await panel.evaluate(el=>el.querySelectorAll('details').forEach(d=>d.open=true));
        assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
      }
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#rules [data-rule]')].every(el=>
        el.textContent!==''&&Number(el.textContent)===state.rules[el.dataset.rule])));
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>state.turn),turn);
      await page.click('#language');
    }
  });
  await check('Chinese browser and narrow layouts',async page=>{
    await page.goto(local('dist/index.html').href);
    await advance(page);
    assert.equal(await page.getAttribute('html','lang'),'zh-CN');
    for(const width of [320,351,375,376,385,390,391,415,540,768,901,1024,1171,1271,1280,1381,1440]){
      await page.setViewportSize({width,height:820});
      for(let i=0;i<2;i++){
        const layout=await page.evaluate(()=>{
          const controls=['#legend','#mapView','.zoom'].map(s=>document.querySelector(s).getBoundingClientRect());
          const brand=document.querySelector('.brand').getBoundingClientRect();
          const actions=document.querySelector('.headActions').getBoundingClientRect();
          const year=$('round').textContent;
          $('round').textContent='10000 / 10000';
          const header=document.querySelector('header');
          const headerOverflow=header.scrollWidth-header.clientWidth;
          $('round').textContent=year;
          return {
            overflow:document.documentElement.scrollWidth-innerWidth,
            headerOverflow,
            aligned:brand.right<=actions.left&&brand.bottom>actions.top&&actions.right<=innerWidth,
            clear:controls.every((r,j)=>r.left>=0&&r.right<=innerWidth&&!controls.slice(j+1).some(b=>overlaps(r,b)))
          };
        });
        assert.ok(layout.overflow<=0 && layout.headerOverflow<=0 && layout.aligned && layout.clear,JSON.stringify({width,i,layout}));
        await page.click('#language');
      }
    }
  },'zh-TW');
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
