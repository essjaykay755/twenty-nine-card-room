const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const {chromium,devices}=require('playwright');
const url=process.env.TEST_URL||pathToFileURL(resolve(__dirname,'../index.html')).href;
const click=(p,selector)=>p.locator(selector).first().tap();
const b=(p,act)=>p.locator('[data-act="'+act+'"]');
async function finish(p,already=0){
  for(let i=already;i<8;i++){
    const next=b(p,'advance');
    while(!await next.count()){
      const card=p.locator('.hand button:not([disabled])').first();
      await card.or(next).first().waitFor({timeout:5000});
      if(!await next.count())await card.tap({timeout:5000});
    }
    await next.tap();
  }
  await p.locator('.finish').waitFor();
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 try {
  const mobile=await browser.newContext({...devices['iPhone 13'],reducedMotion:'reduce'});
  const p=await mobile.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  await p.screenshot({path:'/tmp/twentynine-home.png'});
  await p.getByRole('button',{name:'Rules',exact:true}).tap();assert.equal(await p.locator('dialog').evaluate(d=>d.open),true);
  await p.getByRole('button',{name:'Close rules'}).tap();
  await b(p,'guide').tap();assert.equal(await p.locator('.hand button').count(),4);
  await b(p,'bid').tap();await p.getByRole('button',{name:'Choose diamonds'}).tap();
  assert.equal(await p.locator('.hand button').count(),8);
  assert.equal(await p.locator('.hand button:not([disabled])').count(),1);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.screenshot({path:'/tmp/twentynine-mobile.png'});
  await click(p,'[data-value="7S"]');await b(p,'advance').tap();await b(p,'reveal').waitFor();
  assert.match(await p.locator('#turn-help').innerText(),/out of spades/);await b(p,'reveal').tap();
  assert.equal(await p.locator('.hand button:not([disabled]):not(.red)').count(),0);
  assert.equal(await p.locator('.hand button:not([disabled])').count(),4);
  await finish(p,1);
  assert.equal(await p.locator('.summary li').count(),8);
  const result=await p.locator('.finish').innerText();
  assert.equal([...result.matchAll(/(\d+) card points/g)].slice(-2).reduce((s,m)=>s+Number(m[1]),0),29);
  await b(p,'home').tap();await p.locator('#bonus').uncheck();await b(p,'practice').tap();
  await p.locator('#bid-value').selectOption('28');await b(p,'bid').tap();await click(p,'[data-act="trump"]');
  await finish(p);
  assert.equal([...((await p.locator('.finish').innerText()).matchAll(/(\d+) card points/g))].slice(-2).reduce((s,m)=>s+Number(m[1]),0),28);
  await b(p,'next').tap();await b(p,'pass').waitFor();
  await b(p,'pass').tap();assert.equal(await b(p,'pass').count(),0);
  assert.deepEqual(errors,[]);
  const desktop=await browser.newPage({viewport:{width:1280,height:800}});
  await desktop.goto(url);await desktop.getByRole('button',{name:'Start guided hand'}).press('Enter');
  assert.equal(await desktop.locator('#turn-heading').evaluate(el=>el===document.activeElement),true);
  await desktop.screenshot({path:'/tmp/twentynine-desktop.png'});
  const small=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});
  await small.goto(url);await b(small,'guide').click();await b(small,'bid').click();await small.getByRole('button',{name:'Choose diamonds'}).click();
  assert.equal(await small.evaluate(()=>document.documentElement.scrollWidth),320);
  console.log('Touch: guided all 8 tricks, forced-trump legality, 29 scoring; practice all 8 tricks, 28 scoring, next round/pass. Keyboard launch; 320/390px without horizontal overflow; no page errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
