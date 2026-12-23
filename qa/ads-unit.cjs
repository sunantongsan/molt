const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const s=fs.readFileSync('web/index.html','utf8');
const block=s.slice(s.indexOf('// ---------- Rewarded ads ----------'),s.indexOf('// ---------- Levels ----------'));
function harness(bridge) {
  const button={innerHTML:'Watch x3',disabled:false,setAttribute(){},removeAttribute(){}};
  let clock=0, seq=0,tasks=new Map(),click, messages=[], rewards=[];
  const context={window:{AndroidAds:bridge},document:{hidden:false,getElementById(id){return id==='adBtn'?button:{addEventListener(_,cb){click=cb}}}},Date:{now:()=>clock},gameLanguage:'en',toast:m=>messages.push(m),setTimeout:(fn,ms)=>{tasks.set(++seq,{fn,t:clock+ms});return seq},clearTimeout:id=>tasks.delete(id)};
  vm.createContext(context);vm.runInContext(block+'\nwindow.Ads=Ads;',context);
  const w=context.window;
  function advance(ms){let end=clock+ms;while(true){let t=[...tasks].sort((a,b)=>a[1].t-b[1].t)[0];if(!t||t[1].t>end)break;clock=t[1].t;tasks.delete(t[0]);t[1].fn()}clock=end}
  return {button,w,advance,click:()=>click(),messages,rewards,show:()=>w.Ads.show(ok=>rewards.push(ok))};
}
let a=harness();a.show();assert.deepEqual(a.rewards,[false]);assert.equal(a.button.disabled,false);
a=harness({showRewarded(){throw Error()},isReady(){return false}});a.show();a.advance(10150);assert.deepEqual(a.rewards,[false]);assert.equal(a.button.disabled,false);
let ready=false, calls=0;
let bridge={showRewarded(){calls++;return ready},isReady(){return ready}};
a=harness(bridge);a.show();assert.equal(a.button.disabled,true);a.show();assert.equal(calls,1);a.advance(2000);assert.equal(calls,1);ready=true;a.advance(500);assert.equal(calls,2);a.w.__adDone(true);a.w.__adDone(true);assert.deepEqual(a.rewards,[true]);assert.equal(a.w.__adsSeen,1);assert.equal(a.button.disabled,false);
ready=false;a=harness(bridge);a.show();a.click();ready=true;a.advance(12000);assert.deepEqual(a.rewards,[false]);assert.equal(a.button.disabled,false);
a=harness(bridge);a.show();a.w.__adDone(false);assert.deepEqual(a.rewards,[false]);assert.equal(a.w.__adsSeen,undefined);
a=harness(bridge);a.show();a.click();a.show();a.w.__adDone(true);assert.deepEqual(a.rewards,[false]);a.show();a.w.__adDone(true);assert.deepEqual(a.rewards,[false,true]);
a=harness(bridge);a.show();a.advance(180001);a.show();a.w.__adDone(true);assert.deepEqual(a.rewards,[false]);a.show();a.w.__adDone(true);assert.deepEqual(a.rewards,[false,true]);
ready=false;a=harness(bridge);a.show();a.w.__adDone(true);assert.deepEqual(a.rewards,[]);a.advance(10150);assert.deepEqual(a.rewards,[false]);
console.log('PASS: offline, bridge failure, wait for preloaded ad, duplicate tap, duplicate callback, cancellation before/after display, denied reward, 10s timeout, late callback after 180s, unexpected callback; no ad network');
