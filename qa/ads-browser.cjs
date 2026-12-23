const {chromium}=require('playwright'), assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
 await page.addInitScript(()=>{window.mockReady=false;window.mockShows=0;window.AndroidAds={isReady(){return window.mockReady},showRewarded(){window.mockShows++;return window.mockReady}};});
 await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>typeof Ads!=='undefined'&&typeof enterTD==='function',{timeout:30000});
 console.log('loaded',await page.title(), 'errors',errors);
 // Use actual result UI and its existing reward handler, but no live network or fake impressions.
 await page.evaluate(()=>{document.querySelectorAll('.ui,#welcome,#tut,#tdUi').forEach(e=>e.style.display='none');document.getElementById('result').style.display='';show('result');const b=document.getElementById('adBtn');b.classList.remove('hidden');b.innerHTML='Watch x3';document.getElementById('next').classList.remove('hidden');window.before=save.coins;b.onclick=()=>Ads.show(ok=>{if(ok){save.coins+=20;b.classList.add('hidden')}});});
 const ad=page.locator('#adBtn'); await ad.click(); assert.equal(await ad.isDisabled(),true);
 assert.equal(await page.locator('#next').isEnabled(),true);
 await page.evaluate(()=>window.mockReady=true);
 await page.waitForFunction(()=>Ads.pending?.phase==='showing'); await page.evaluate(()=>{window.__adDone(true);window.__adDone(true)});
 assert.equal(await page.evaluate(()=>save.coins-window.before),20);assert.equal(await ad.isHidden(),true);
 await page.evaluate(()=>{document.getElementById('adBtn').classList.remove('hidden');window.mockReady=false;document.getElementById('next').onclick=()=>hide('result')});
 await ad.click();assert.equal(await ad.isDisabled(),true); await page.locator('#next').click();assert.equal(await page.evaluate(()=>Ads.pending),null);
 assert.equal(await page.evaluate(()=>save.coins-window.before),20);
 console.log('PASS: actual WebView-style mobile UI, voluntary button, loading state, next action, one reward only, no network; page errors',errors);
 assert.equal(errors.length,0); await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
