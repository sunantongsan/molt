// MOLT — welcome screen. Shown every time the game opens: loads the pictures, checks for an
// over-the-air patch and installs it on the spot (the app restarts into the new version by itself),
// then waits for a tap. The story intro and the tutorial only start after it closes.
"use strict";

const WEL = { open: true, after: [], ready: false, auto: false, t0: performance.now() };
// coming back from a march: the page reopened itself to start clean (see freshPage in expedition.js),
// so skip the welcome screen and drop the player straight back where they were
WEL.resume = (() => { try { const r = sessionStorage.getItem('molt_resume'); sessionStorage.removeItem('molt_resume'); return r; } catch (e) { return null; } })();
// the version of the game files this page was loaded from (read before any background download can finish;
// after a patch reload the app reports the new number, and the sessionStorage guard below stops loops)
window.MOLT_RUNNING_V = (() => { try { const v = window.AndroidPatch ? +AndroidPatch.version() : 0; const st = window.AndroidPatch && AndroidPatch.state ? JSON.parse(AndroidPatch.state()) : {}; return st.s === 'ready' && st.v === v && !sessionStorage.getItem('molt_reload_' + v) ? v - 1 : v; } catch (e) { return 0; } })();
function onWelcomeDone(fn) { if (WEL.open) WEL.after.push(fn); else fn(); }

(function () {
  const css = document.createElement('style');
  css.textContent = `
  #welcome{position:fixed;inset:0;z-index:1000;overflow:hidden;background:linear-gradient(#7fd0ff 0%,#bfeaff 38%,#9ad86a 62%,#5fae3e 100%);
    display:flex;flex-direction:column;align-items:center;justify-content:flex-end;font-family:Mitr,system-ui,sans-serif;color:#fff;user-select:none}
  #welcome .wbg{position:absolute;inset:0;background-size:cover;background-position:center}
  #welcome .wart{position:absolute;left:50%;top:44%;width:min(108vw,560px);transform:translate(-52%,-50%);filter:drop-shadow(0 10px 18px rgba(0,0,0,.25));animation:wfloat 3.2s ease-in-out infinite}
  #welcome .wtitle{position:absolute;left:0;right:0;top:7%;text-align:center}
  #welcome .wtitle b{display:block;font-weight:900;font-size:min(22vw,104px);line-height:1;letter-spacing:2px;color:#ffd84a;
    -webkit-text-stroke:6px #6a3a08;paint-order:stroke fill;text-shadow:0 6px 0 #6a3a08,0 12px 22px rgba(0,0,0,.35);animation:wpop .7s cubic-bezier(.2,1.6,.4,1) both}
  #welcome .wtitle span{display:inline-block;margin-top:8px;padding:6px 16px;border-radius:999px;background:rgba(106,58,8,.82);font-weight:800;font-size:min(5vw,22px)}
  #welcome .wbox{position:relative;width:min(86vw,420px);margin-bottom:max(8vh,40px);display:flex;flex-direction:column;align-items:center;gap:10px}
  #welcome .wbar{width:100%;height:18px;border-radius:999px;background:rgba(0,0,0,.35);border:3px solid #6a3a08;overflow:hidden;box-shadow:0 4px 0 rgba(0,0,0,.25)}
  #welcome .wfill{height:100%;width:0;border-radius:999px;background:linear-gradient(#ffe680,#f2b318);transition:width .25s}
  #welcome .wfill.busy{width:35%!important;animation:wbusy 1.1s ease-in-out infinite alternate}
  #welcome .wmsg{font-weight:800;font-size:15px;text-shadow:0 2px 0 rgba(0,0,0,.45);text-align:center;min-height:22px}
  #welcome .wgo{border:0;border-radius:20px;padding:14px 34px;font:900 22px Mitr,system-ui,sans-serif;color:#fff;background:linear-gradient(#ffb03a,#f2711c);
    box-shadow:0 6px 0 #a8460c,0 12px 24px rgba(0,0,0,.3);animation:wpulse 1.1s ease-in-out infinite}
  #welcome .wskip{border:0;background:rgba(0,0,0,.35);color:#fff;border-radius:12px;padding:6px 12px;font:700 13px Mitr,system-ui,sans-serif}
  #welcome .wver{position:absolute;right:10px;bottom:8px;font-size:11px;opacity:.75}
  @keyframes wfloat{50%{transform:translate(-52%,-53%)}}
  @keyframes wpop{from{transform:scale(.2);opacity:0}}
  @keyframes wpulse{50%{transform:scale(1.06)}}
  @keyframes wbusy{from{margin-left:0}to{margin-left:65%}}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'welcome';
  el.innerHTML = tr("<div class=\"wbg\"></div><img class=\"wart\" src=\"img/shrine.webp\" alt=\"\">\n    <div class=\"wtitle\"><b>MOLT</b><span>🦆 เป็ดพิทักษ์ไข่ทองคำ 🥚</span></div>\n    <div class=\"wbox\"><div class=\"wmsg\">กำลังโหลด…</div><div class=\"wbar\"><div class=\"wfill\"></div></div>\n    <button class=\"wgo\" style=\"display:none\">แตะเพื่อเริ่มเล่น ▶</button><button class=\"wskip\" style=\"display:none\">เล่นเลย (อัปเดตต่อเบื้องหลัง)</button></div>\n    <div class=\"wver\"></div>");
  document.body.appendChild(el);
  if (WEL.resume) { el.style.background = '#1D5FA8'; for (const q of ['.wbg', '.wart', '.wtitle']) { const n = el.querySelector(q); if (n) n.style.visibility = 'hidden'; } }
  // a painted welcome picture (img/welcome.jpg) replaces the drawn title screen once it exists
  const pic = new Image();
  pic.onload = () => { if (WEL.resume) return; el.querySelector('.wbg').style.backgroundImage = 'url(img/welcome.jpg)'; el.querySelector('.wart').style.display = 'none'; el.querySelector('.wtitle').style.display = 'none'; };
  pic.src = 'img/welcome.jpg';
  const msg = el.querySelector('.wmsg'), fill = el.querySelector('.wfill'), go = el.querySelector('.wgo'), skip = el.querySelector('.wskip');
  try { el.querySelector('.wver').textContent = window.AndroidPatch ? tr("รุ่น ") + window.MOLT_RUNNING_V : ''; } catch (e) {}

  // last session died in the middle of a march? show where, so it can be reported (screenshot)
  try {
    const tr0 = localStorage.getItem('molt_trace'), er = localStorage.getItem('molt_err');
    let ac = ''; try { ac = window.AndroidPatch && AndroidPatch.lastCrash ? String(AndroidPatch.lastCrash() || '') : ''; } catch (e) {}
    if (tr0 || er || ac) {
      localStorage.removeItem('molt_trace'); localStorage.removeItem('molt_err');
      const q = tr0 ? JSON.parse(tr0) : {}, box = document.createElement('div');
      box.style.cssText = 'position:absolute;left:10px;right:10px;top:10px;z-index:5;background:rgba(0,0,0,.72);color:#fff;border-radius:12px;padding:8px 10px;font:700 12px/1.4 system-ui';
      box.textContent = (tr0 ? `⚠️ ครั้งก่อนเกมปิดกลางศึก: วันที่ ${q.day} • วินาที ${q.t} • ป้อม ${q.forts} • แมว ${q.cats} • เป็ด ${q.ducks} • ค่าย ${q.huts} • fx ${q.fx} • mem ${q.mem}MB • โฆษณา ${q.ads || 0} • เล่นมา ${q.days || 0} วัน • วาด ${q.ms || 0}ms • RAM ${q.ram || '?'}GB • คม ${q.dpr || '?'}${q.step ? ' • ' + q.step : ''}` : '') + (er ? ' • error: ' + er : '') + (ac ? ' • แอป: ' + ac.slice(0, 260) : '') + ' (แคปจอส่งให้ Claude ได้)';
      el.appendChild(box); setTimeout(() => box.remove(), 25000);
    }
  } catch (e) {}
  function imgProgress() {
    const all = Object.values(typeof IMG !== 'undefined' ? IMG : {});
    if (!all.length) return 1;
    // sprites cut from sheets are <canvas> (no .complete), so count them as loaded;
    // a picture that failed to load also counts, so one missing file can't hang the screen
    return all.filter(i => i instanceof HTMLCanvasElement || i.complete).length / all.length;
  }
  // New Year gift. One atomic local save for both the coins and the receipt.
  function showNewYearGift() {
    const active = () => Date.now() >= Date.parse('2027-01-01T00:00:00+07:00') &&
      Date.now() < Date.parse('2027-01-15T00:00:00+07:00');
    if (WEL.resume || save.ny2027 || !active()) return;
    const th = gameLanguage === 'th';
    const gift = document.createElement('button');
    gift.id = 'nyGift';
    gift.style.cssText = 'font:700 min(4.5vw,19px) Mitr,sans-serif;line-height:1.28;padding:10px 14px;border:2px solid #ffe397;border-radius:16px;background:linear-gradient(#ca3048,#971338);color:white;box-shadow:0 4px #61122b;transition:transform .09s';
    gift.innerHTML = th ? '🎁 ปีใหม่ 2027 · รับ 127 เหรียญ<br><small>1–14 ม.ค. · ครั้งเดียวต่อเซฟ</small>' : '🎁 New Year · Claim 127 coins<br><small>1–14 Jan 2027 · Once per save</small>';
    gift.onpointerdown = () => gift.style.transform = 'scale(.95)';
    gift.onpointercancel = gift.onpointerup = gift.onpointerleave = () => gift.style.transform = '';
    gift.onclick = () => {
      if (!WEL.open || gift.disabled || save.ny2027) return;
      if (!active()) { gift.remove(); return; }
      try {
        const stored = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
        if (stored.ny2027) { gift.remove(); return; }
        const total = save.coins + 127;
        if (!Number.isFinite(total)) throw Error('Invalid balance');
        localStorage.setItem(SAVE_KEY, JSON.stringify({...save,coins:total,ny2027:true}));
        save.coins = total;
        save.ny2027 = true;
      } catch (_) {
        gift.textContent = th ? 'บันทึกไม่ได้ · แตะเพื่อลองอีกครั้ง' : 'Save failed · Tap to retry';
        return;
      }
      gift.disabled = true;
      gift.style.background = '#097352';
      gift.textContent = th ? '✓ รับแล้ว +127 เหรียญ' : '✓ 127 coins added';
      try { SFX.init(); SFX.play('reward'); } catch (_) {}
    };
    go.before(gift);
  }
  function setReady(text) {
    if (WEL.ready) return; WEL.ready = true;
    fill.classList.remove('busy'); fill.style.width = '100%';
    msg.textContent = text || tr("พร้อมแล้ว!"); go.style.display = ''; skip.style.display = 'none';
    showNewYearGift();
    if(!WEL.resume)queueMicrotask(()=>{if(WEL.open)Campaign.menu(go);});
    if (WEL.resume) { const r = WEL.resume; WEL.resume = null; close(); if (r === 'exp') setTimeout(() => { try { if (state === 'td' && D && D.phase === 'build') startWave(); } catch (e) {} }, 250); }
  }
  function curVersion() { try { return window.AndroidPatch ? AndroidPatch.version() : 0; } catch (e) { return 0; } }
  function restartInto(v) {
    // already running this version: don't reload again. Compare with the version this page STARTED as —
    // AndroidPatch.version() already reports the new number the moment the download finishes, even though
    // the old game is still on screen (that hid every patch until the app was force-closed).
    if (v && v <= (window.MOLT_RUNNING_V || 0)) { setReady(tr("เกมเป็นรุ่นล่าสุดแล้ว ✅")); return; }
    let tries = 0; try { tries = +(sessionStorage.getItem('molt_reload_' + v) || 0); sessionStorage.setItem('molt_reload_' + v, tries + 1); } catch (e) {}
    if (tries >= 1) { setReady(tr("พร้อมแล้ว!")); return; }
    if (WEL.auto) return; WEL.auto = true;
    fill.classList.remove('busy'); fill.style.width = '100%';
    msg.textContent = tr("✨ โหลดรุ่นใหม่ {0}เสร็จแล้ว กำลังเปิดเกมใหม่…", v ? '(' + v + ') ' : '');
    go.style.display = 'none'; skip.style.display = 'none';
    setTimeout(() => { try { persist(); } catch (e) {} try { AndroidPatch.reload(); } catch (e) { location.reload(); } }, 700);
  }
  // td.js asks us first when a patch finishes downloading
  window.welcomePatchReady = v => { if (!WEL.open) return false; restartInto(v); return true; };

  const hasState = !!(window.AndroidPatch && typeof AndroidPatch.state === 'function');
  function tick() {
    if (!WEL.open || WEL.auto) return;
    const ip = imgProgress();
    if (hasState) {
      let st = {}; try { st = JSON.parse(AndroidPatch.state()); } catch (e) {}
      if (st.s === 'checking' || st.s === 'idle') { msg.textContent = tr("กำลังตรวจหาอัปเดต…"); fill.style.width = Math.round(ip * 30) + '%'; }
      else if (st.s === 'download') { const k = st.total ? st.done / st.total : 0; msg.textContent = tr("📥 กำลังโหลดอัปเดต {0}/{1} ไฟล์", st.done, st.total); fill.style.width = Math.round(30 + k * 70) + '%'; }
      else if (st.s === 'ready') { restartInto(st.v); if (!WEL.auto) return; return; }
      else if (st.s === 'none' || st.s === 'offline') { if (ip >= 1) { setReady(st.s === 'offline' ? tr("ออฟไลน์อยู่ เล่นรุ่นเดิมได้เลย") : tr("เกมเป็นรุ่นล่าสุดแล้ว ✅")); return; } msg.textContent = tr("กำลังโหลดภาพ…"); fill.style.width = Math.round(30 + ip * 70) + '%'; }
    } else if (window.AndroidPatch) {
      // older app: it can only tell us when a patch is done, so give it a few seconds
      const t = (performance.now() - WEL.t0) / 1000;
      msg.textContent = tr("กำลังตรวจหาอัปเดต…"); fill.classList.add('busy');
      if (t > 4.5 && ip >= 1) { setReady(tr("พร้อมแล้ว!")); return; }
    } else {
      fill.style.width = Math.round(ip * 100) + '%'; msg.textContent = tr("กำลังโหลดภาพ…");
      if (ip >= 1 && performance.now() - WEL.t0 > 700) { setReady(tr("พร้อมแล้ว!")); return; }
    }
    // safety net: never keep the player waiting on pictures for more than 6 s once the update check is over
    if (!WEL.ready && performance.now() - WEL.t0 > 6000 && !(hasState && /checking|idle|download/.test((() => { try { return JSON.parse(AndroidPatch.state()).s; } catch (e) { return ''; } })()))) { setReady(tr("พร้อมแล้ว!")); return; }
    if (!WEL.ready && performance.now() - WEL.t0 > 9000) skip.style.display = '';
    setTimeout(tick, 150);
  }
  tick();

  function close() {
    if (!WEL.open) return;
    try { SFX.init(); SFX.play('click'); } catch (e) {}
    WEL.open = false; el.style.transition = 'opacity .35s'; el.style.opacity = '0';
    setTimeout(() => el.remove(), 380);
    const q = WEL.after; WEL.after = []; q.forEach(f => { try { f(); } catch (e) {} });
  }
  window.closeWelcome = close;
  go.onclick = close;
  skip.onclick = close;
})();

// Coin rules use Bangkok calendar days. Save data never grants paid privileges.
const Campaign = (() => {
  const thai = gameLanguage==='th', t=(a,b)=>thai?a:b;
  const day=()=>Math.floor((Date.now()+25200000)/86400000);
  const weekend=()=>[0,6].includes((day()+4)%7);
  let vip=1, label;
  function sync(){
    try { const n=window.MoltStore?.level(); vip=n===2||n===3?n:1; } catch(_){vip=1}
    if(label)label.textContent='👑 VIP '+(vip>1?'×'+vip:t('ถาวร','shop'));
  }
  window.refreshVIP=sync;sync();
  function coins(n){return Math.round(n)*Math.max(vip,weekend()?2:1)}
  function week(){
    const d=day(), x=save.eggPatrol;
    if(!x || d>=x.start+7)save.eggPatrol={start:d,stamps:[],boss:false};
    return save.eggPatrol;
  }
  function finish(battle,won){
    if(battle.patrolDone && !won)return;
    battle.patrolDone=true;
    const x=week(), d=day();
    if(d<x.start)return;
    let plus=0;
    if(won&&battle.kingDown&&!x.boss){x.boss=true;plus+=100}
    if((won||battle.killed>=10)&&!x.stamps.includes(d)){
      x.stamps.push(d);plus+=25;
      if(x.stamps.length===5){save.eggCrown=true;plus+=100}
    }
    if(plus){
      save.coins+=plus;
      $('rInfo').textContent+=' • 🥚 '+x.stamps.length+'/7  +'+plus+' 🪙';
      persist();
    }
  }
  function menu(go){
    const x=week();persist();
    const bar=document.createElement('div');
    bar.style.cssText='display:flex;gap:8px;justify-content:center;width:100%';
    go.before(bar);
    function button(str,fn,color){
      const b=document.createElement('button');b.textContent=str;b.onclick=fn;
      b.style.cssText='border:2px solid #ffdc86;border-radius:15px;padding:10px 12px;font:700 min(4vw,17px) Mitr,sans-serif;background:'+color+';color:white;box-shadow:0 3px #452039';
      b.onpointerdown=()=>b.style.transform='scale(.94)';
      b.onpointerup=b.onpointercancel=b.onpointerleave=()=>b.style.transform='';
      bar.appendChild(b);return b;
    }
    button('🥚 '+t('ภารกิจ','Patrol')+' '+x.stamps.length+'/7',()=>{
      const win=document.createElement('div');win.style.cssText='position:fixed;inset:0;background:#141130c9;display:grid;place-items:center;z-index:999999;padding:15px';
      const card=document.createElement('section');card.style.cssText='max-height:85vh;overflow:auto;background:linear-gradient(#234566,#152745);border:3px solid #ffdb83;border-radius:24px;color:white;padding:20px;max-width:370px;font:500 16px/1.45 Mitr,sans-serif;text-align:center;box-shadow:0 9px #10203e';
      card.innerHTML='<strong style="font-size:21px;color:#ffe27c">'+t('7 วันพิทักษ์ไข่ทองคำ','7-day Golden Egg Patrol')+'</strong><p>'+Array.from({length:7},(_,i)=>x.stamps.includes(x.start+i)?'✅':x.start+i<day()?'➖':'🥚').join(' ')+'</p>'+t('วันที่ ','Day ')+(day()-x.start+1)+'/7 • '+t('เวลาไทย','UTC+7')+'<p>'+t('ชนะหรือล้มแมว 10 ตัวในศึกเดียว รับ 25 เหรียญวันละครั้งเมื่อจบศึก สะสม 5 วันรับมงกุฎพร้อมผ้าคลุมและ 100 เหรียญ','Win or defeat 10 cats in a single battle. Earn 25 coins daily at the results screen. Five days earn a crown, cape and 100 coins.')+'</p><p>'+t('โค่นราชาแมวแล้วชนะ รับ 100 เหรียญครั้งเดียวต่อรอบ','Defeat the Cat King and win for 100 coins once per week.')+(x.boss?' ✅':'')+'</p><p>'+t('เสาร์–อาทิตย์ เหรียญต่อสู้ ×2','Weekend battle coins ×2')+'</p><small>'+t('VIP ×2 หรือ ×3 ถาวร ใช้ตัวคูณสูงสุดเท่านั้น ×3 ได้ชุดผู้บัญชาการด้วย ไม่คูณของขวัญหรือภารกิจ','Permanent VIP ×2 or ×3. Highest rate only. ×3 includes commander gear. Gifts and missions excluded.')+'</small><br>';
      const close=button(t('กลับ','Back'),()=>win.remove(),'#126b65');card.appendChild(close);win.appendChild(card);document.body.appendChild(win);
    },'#186458');
    if(window.MoltStore){
      label=button('VIP',()=>{try{window.MoltStore.shop(thai)}catch(_){toast(t('ร้านค้าไม่พร้อม','Store unavailable'))}},'#703288');sync();
    }
  }
  function gear(h,front){
    if(vip!==3&&!save.eggCrown)return false;
    ctx.save();ctx.scale(h,h);ctx.lineWidth=.035;ctx.strokeStyle='#572618';
    const gold=vip===3;
    const poly=(points,color)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.stroke()};
    if(!front)poly([[-.2,-.56],[.16,-.5],[-.13,-.02],[-.59,-.13]],gold?'#8c2de3':'#ec3447');
    else {
      poly([[-.24,-.85],[-.29,-1.16],[-.1,-1.05],[0,-1.24],[.1,-1.05],[.29,-1.16],[.24,-.85]],gold?'#ffcc32':'#6ee7ff');
      poly([[0,-1.1],[.078,-1],[0,-.92],[-.078,-1]],gold?'#e52246':'#fff495');
    }
    ctx.restore();return true;
  }
  return {menu,coins,finish,gear,week};
})();
