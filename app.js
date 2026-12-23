// ── CAUGHT-ERROR LOG (v480) ─────────────────────────────────────────────
// A catch that used to swallow an error silently now calls ftCaught(e,'where'). Entries
// are de-duplicated (same place + same message bumps a counter), capped at the last 40,
// kept on this device only (never synced), and listed in Settings → Sync & Backup → "Caught errors".
// Leave a catch truly empty only for best-effort device calls (vibrate, audio, wake lock, focus).
var FT_ERRLOG=null;
function ftErrLogLoad(){
  if(FT_ERRLOG) return FT_ERRLOG;
  FT_ERRLOG=[];
  try{
    var a=JSON.parse(localStorage.getItem('ft_errlog')||'[]'), cut=Date.now()-14*86400000;
    if(Array.isArray(a)) FT_ERRLOG=a.filter(function(x){ return x&&x.t>cut&&typeof x.m==='string'; });
  }catch(_){}
  return FT_ERRLOG;
}
function ftErrLogSave(){ try{ localStorage.setItem('ft_errlog',JSON.stringify(FT_ERRLOG||[])); }catch(_){} }
function ftCaught(err,where){
  try{
    var log=ftErrLogLoad(), msg=String((err&&err.message)||err).slice(0,200), now=Date.now();
    for(var i=0;i<log.length;i++){ var x=log[i]; if(x.w===where&&x.m===msg){ x.n++; x.t=now; x.b=String(typeof APP_BUILD==='string'?APP_BUILD:'').split(' ')[0]; if(x.n===10||x.n%100===0) ftErrLogSave(); return; } }
    log.push({w:where,m:msg,n:1,t:now,b:String(typeof APP_BUILD==='string'?APP_BUILD:'').split(' ')[0]});
    if(log.length>40) log.splice(0,log.length-40);
    ftErrLogSave();
    if(window.console&&console.warn) console.warn('[caught] '+where+': '+msg, err);
  }catch(_){}
}
function ftErrLogText(){
  return ftErrLogLoad().slice().sort(function(a,b){return b.t-a.t;}).map(function(x){
    return new Date(x.t).toLocaleString()+'  '+(x.b||'')+'  '+x.w+': '+x.m+(x.n>1?'  (×'+x.n+')':''); }).join('\n');
}
function ftRenderErrLog(){
  var el=document.getElementById('ft-errlog'); if(!el) return;
  var log=ftErrLogLoad();
  if(!log.length){ el.innerHTML='Caught errors: none'; return; }
  var esc=function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); };
  el.innerHTML='<details><summary style="cursor:pointer;color:#fbbf24">Caught errors: '+log.length+'</summary>'
    +'<pre style="white-space:pre-wrap;word-break:break-word;font:10px/1.5 \'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;color:#a8a8ad;margin:6px 0;max-height:220px;overflow:auto">'+esc(ftErrLogText())+'</pre>'
    +'<button class="bs" style="font-size:11px;padding:6px 10px;margin-right:6px" onclick="ftErrLogCopy()">Copy</button>'
    +'<button class="bs" style="font-size:11px;padding:6px 10px" onclick="ftErrLogClear()">Clear</button></details>';
}
function ftErrLogCopy(){
  var txt=ftErrLogText();
  try{ navigator.clipboard.writeText(txt).then(function(){ toast('Copied'); },function(){ toast('Could not copy'); }); }catch(_){ toast('Could not copy'); }
}
function ftErrLogClear(){ FT_ERRLOG=[]; ftErrLogSave(); ftRenderErrLog(); }

// ── THEMES (v294) ───────────────────────────────────────────────────────
// Dark is the native palette. Gray and Light are produced by remapping every
// color in the app at runtime — stylesheet rules, inline styles (including the
// thousands of inline styles app.js generates), and SVG fill/stroke — through a
// lightness transform that keeps each color's hue. That way no screen has to be
// hand-themed and new features pick the theme up automatically.
//   light: lightness is mirrored (dark bg → near-white, light text → dark),
//          accents darken just enough to stay readable on white.
//   gray:  near-black surfaces lift to a neutral charcoal and lose their navy
//          tint; mid-grays lift slightly to keep text contrast.
// Switching themes reloads the page so the remap always starts from the
// original dark values.
var FT_THEME=(function(){ try{ var t=localStorage.getItem('ft_theme'); return (t==='light'||t==='gray')?t:'dark'; }catch(e){ ftCaught(e,'startup'); return 'dark'; } })();
function ftSetTheme(t){ try{ if(t==='dark') localStorage.removeItem('ft_theme'); else localStorage.setItem('ft_theme',t); }catch(e){ftCaught(e,'ftSetTheme');} location.reload(); }
(function(){
  if(FT_THEME==='dark') return;
  var root=document.documentElement;
  function clamp(x){ return x<0?0:x>1?1:x; }
  function rgb2hsl(r,g,b){ r/=255; g/=255; b/=255; var mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2, h=0, s=0;
    if(mx!==mn){ var d=mx-mn; s=l>0.5?d/(2-mx-mn):d/(mx+mn);
      h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h/=6; } return [h,s,l]; }
  function hue(p,q,t){ if(t<0)t+=1; if(t>1)t-=1; if(t<1/6)return p+(q-p)*6*t; if(t<1/2)return q; if(t<2/3)return p+(q-p)*(2/3-t)*6; return p; }
  function hsl2rgb(h,s,l){ if(s===0){ var v=Math.round(l*255); return [v,v,v]; }
    var q=l<0.5?l*(1+s):l+s-l*s, p=2*l-q; return [Math.round(hue(p,q,h+1/3)*255),Math.round(hue(p,q,h)*255),Math.round(hue(p,q,h-1/3)*255)]; }
  function mapHSL(h,s,l){
    if(FT_THEME==='light'){
      var nl=1-l;
      if(s>0.35 && nl>0.3 && nl<0.75) nl=Math.min(nl,0.42);      // accents: keep them dark enough for white bg
      if(l<0.12) nl=0.985-l*0.6, s=s*0.35;                        // page/surface backgrounds → soft off-white
      return [h,s,clamp(nl)];
    }
    // gray
    if(l<0.3) return [h,s*0.25,0.155+l*0.6];
    if(l<0.65) return [h,s,clamp(l+0.08*(1-(l-0.3)/0.35))];
    return [h,s,l];
  }
  var cache={};
  function mapColor(r,g,b,a){
    var k=r+','+g+','+b+','+a; if(cache[k]) return cache[k];
    var hsl=rgb2hsl(r,g,b), m=mapHSL(hsl[0],hsl[1],hsl[2]), c=hsl2rgb(m[0],m[1],m[2]);
    var out=(a>=1)?'rgb('+c[0]+', '+c[1]+', '+c[2]+')':'rgba('+c[0]+', '+c[1]+', '+c[2]+', '+(+a.toFixed(3))+')';
    cache[k]=out; return out;
  }
  var RE=/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,\/]\s*([\d.]+%?))?\s*\)|\b(white|black)\b/g;
  function mapValue(v){
    if(!v || v.indexOf('var(')>=0 && !/#|rgb|white|black/.test(v)) return v;
    return v.replace(RE,function(all,hex,r,g,b,a,named){
      if(named) return named==='white'?mapColor(255,255,255,1):mapColor(0,0,0,1);
      if(hex){ var x=hex; if(x.length<=4) x=x.split('').map(function(c){return c+c;}).join('');
        var al=x.length===8?parseInt(x.slice(6,8),16)/255:1;
        return mapColor(parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4,6),16),al); }
      var A=a==null?1:(/%$/.test(a)?parseFloat(a)/100:parseFloat(a));
      return mapColor(+r,+g,+b,A);
    });
  }
  var PROP=/color|background|border|fill|stroke|shadow|outline|caret|column-rule|text-decoration/;
  function mapDecl(st){
    for(var i=0;i<st.length;i++){
      var p=st[i]; if(p.indexOf('--')!==0 && !PROP.test(p)) continue;
      var v=st.getPropertyValue(p), nv=mapValue(v);
      if(nv!==v) st.setProperty(p,nv,st.getPropertyPriority(p));
    }
  }
  function mapRules(rules){
    for(var i=0;i<rules.length;i++){ var r=rules[i];
      if(r.style) mapDecl(r.style);
      if(r.cssRules) mapRules(r.cssRules);
    }
  }
  var seenSheet=new WeakSet();
  function mapSheets(){
    for(var i=0;i<document.styleSheets.length;i++){ var sh=document.styleSheets[i];
      if(seenSheet.has(sh)) continue; var rules; try{ rules=sh.cssRules; }catch(e){ continue; }
      seenSheet.add(sh); mapRules(rules); }
  }
  var done=new WeakMap(), doneA=new WeakMap();
  var ATTRS=['fill','stroke','stop-color','flood-color','color'];
  function mapEl(el){
    if(el.nodeType!==1 || el===root || (el.classList&&el.classList.contains('th-sw'))) return;
    var s=el.getAttribute('style');
    if(s && done.get(el)!==s){ mapDecl(el.style); done.set(el,el.getAttribute('style')); }
    if(el.namespaceURI==='http://www.w3.org/2000/svg' || el.tagName==='FONT'){
      var dm=doneA.get(el)||{};
      for(var i=0;i<ATTRS.length;i++){ var a=el.getAttribute(ATTRS[i]);
        if(a && dm[ATTRS[i]]!==a){ var na=mapValue(a); if(na!==a) el.setAttribute(ATTRS[i],na); dm[ATTRS[i]]=na; } }
      doneA.set(el,dm);
    }
    if(el.tagName==='STYLE') mapSheets();
  }
  function mapTree(node){
    if(node.nodeType!==1) return; mapEl(node);
    var all=node.querySelectorAll('[style],svg *,svg,style'); for(var i=0;i<all.length;i++) mapEl(all[i]);
  }
  function run(){
    mapSheets(); mapTree(document.documentElement);
    var meta=document.querySelector('meta[name=theme-color]'); if(meta) meta.setAttribute('content',FT_THEME==='light'?'#f6f6f8':'#27272b');
    new MutationObserver(function(muts){
      for(var i=0;i<muts.length;i++){ var m=muts[i];
        if(m.type==='attributes') mapEl(m.target);
        else for(var j=0;j<m.addedNodes.length;j++) mapTree(m.addedNodes[j]);
      }
    }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['style','fill','stroke']});
    root.style.background=''; root.classList.remove('th-pending');
  }
  root.style.colorScheme=FT_THEME==='light'?'light':'dark';
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',run); else run();
})();


var SUPPS = []; // loaded from store after the storage layer is defined (see config block)
// ═══════════════════════════════════════════════════════════════════════
// DAVID'S HEALTH SUITE — TRACKER CORE  (single source of truth, no dupes)
// ═══════════════════════════════════════════════════════════════════════

// ── SAFE STORAGE (works on file://, content://, and https://) ───────────
var _memStore = {};
var store = (function() {
  try {
    localStorage.setItem('__test__', '1');
    localStorage.removeItem('__test__');
    return {
      get: function(k) { try { var v=localStorage.getItem(k); if(v==='undefined'){ localStorage.removeItem(k); return null; } return v; } catch(e) { ftCaught(e,'get'); return _memStore[k]||null; } },
      set: function(k,v) { if(v===undefined||v==='undefined'){ try{ localStorage.removeItem(k); }catch(_){} return; } try { localStorage.setItem(k,v); } catch(e) { ftCaught(e,'set'); _memStore[k]=v; } },
      remove: function(k) { try { localStorage.removeItem(k); } catch(e) { ftCaught(e,'remove'); delete _memStore[k]; } }
    };
  } catch(e) { ftCaught(e,'startup');
    return {
      get: function(k) { return _memStore[k]||null; },
      set: function(k,v) { _memStore[k]=v; },
      remove: function(k) { delete _memStore[k]; }
    };
  }
})();

// ── SECRETS — stored in localStorage, entered via Settings UI ───────────
var APP_BUILD = "v580 — 2026-12-22";
try{ console.log("Fitness Tracker build:", APP_BUILD); }catch(e){}
var SHEETS_DEPLOYMENT   = store.get('ft_sheets_deployment')  || "";
var APP_PIN = (function(){ var p=store.get('ft_pin'); p=(p==null?"":String(p)).trim(); return /^\d{4}$/.test(p)?p:""; })();
var START_WEIGHT = parseFloat(store.get('ft_start_weight')) || 200;
var USER_NAME = store.get('ft_name') || "";
var GOAL_WEIGHT = parseFloat(store.get('ft_goal_weight')) || 0;
var GOALS = {
  cal:     parseInt(store.get('ft_cal'))     || 2000,
  calRest:     parseInt(store.get('ft_cal_rest'))     || 2050,
  calActive:   parseInt(store.get('ft_cal_active'))   || 2250,
  calRide:     parseInt(store.get('ft_cal_ride'))      || 2350,
  calRecovery: parseInt(store.get('ft_cal_recovery'))  || 2200,
  calMaint:    parseInt(store.get('ft_cal_maint'))     || 0, // v404: no fixed default; see dsMaintFallback()
  protein: parseInt(store.get('ft_protein')) || 170,
  carbs:   parseInt(store.get('ft_carbs'))   || 200,
  fat:     parseInt(store.get('ft_fat'))     || 65,
  fiber:   parseInt(store.get('ft_fiber'))   || 30,
  sodium:  parseInt(store.get('ft_sodium'))  || 2300,
  satfat:  parseInt(store.get('ft_satfat'))  || 20,
  chol:    parseInt(store.get('ft_chol'))    || 200,
  burned:  parseInt(store.get('ft_burned'))  || 400
};

// Day-of-week -> day-type map for calorie targeting.
// 0=Sun 1=Mon 2=Tue 3=Wed 4=Thu 5=Fri 6=Sat
// Mon/Tue/Thu/Fri = lift days ("active"), Sat = ride day, Wed = active recovery (yoga + walk/ride), Sun = true rest
var DAY_TYPE_MAP = {0:"rest", 1:"active", 2:"active", 3:"recovery", 4:"active", 5:"active", 6:"ride"};
function dayTypeForKey(dateKey){
  var d = keyToDate(dateKey);
  if(dsGuestMode()){ var gt=dsGuestDayTypes()[DS_WEEKMAP_CAL[d.getDay()]]; if(gt) return gt; }
  return DAY_TYPE_MAP[d.getDay()] || "active";
}
var DS_WEEKMAP_CAL=['sun','mon','tue','wed','thu','fri','sat'];
// ── GUEST / CUSTOM-PLAN MODE ────────────────────────────────────────────
// On automatically whenever an imported plan is active. Hides David's home
// extras, locks session rotation, genericizes deload/maintenance text, and
// derives calorie day types from the plan instead of David's fixed week.
// v411: David-only content (Word of Wisdom, family grocery list, 2-week family meal
// plan) carries class "owner-only" and shows only when body has .is-owner. Owner =
// not an imported plan and profile name starts with "David"; ft_owner '1'/'0' forces it.
function ftIsOwner(){ try{ var o=store.get('ft_owner'); if(o==='1') return true; if(o==='0') return false; return !dsGuestMode() && /^\s*david\b/i.test(store.get('ft_name')||''); }catch(e){ ftCaught(e,'ftIsOwner'); return false; } }
function ftApplyOwner(){ try{ document.body.classList.toggle('is-owner', ftIsOwner()); }catch(e){ftCaught(e,'ftApplyOwner');} }
function dsGuestMode(){ try{ return !!(store.get('ds_custom_plan')||""); }catch(e){ ftCaught(e,'dsGuestMode'); return false; } }
var DS_GUEST_TYPES_CACHE=null, DS_GUEST_TYPES_RAW=null;
// Per day: the plan's own "dayType" (rest|active|recovery|ride) if given;
// otherwise a day with no plan session or only a log:"done" rest move = rest,
// anything else = active.
function dsGuestDayTypes(){
  var raw=""; try{ raw=store.get('ds_custom_plan')||""; }catch(e){ftCaught(e,'dsGuestDayTypes');}
  if(raw===DS_GUEST_TYPES_RAW && DS_GUEST_TYPES_CACHE) return DS_GUEST_TYPES_CACHE;
  var out={}, o={}; try{ o=JSON.parse(raw)||{}; }catch(e){ftCaught(e,'dsGuestDayTypes');}
  ['mon','tue','wed','thu','fri','sat','sun'].forEach(function(d){
    var s=o[d], valid={rest:1,active:1,recovery:1,ride:1};
    if(s && valid[s.dayType]) { out[d]=s.dayType; return; }
    if(!s || !Array.isArray(s.moves) || !s.moves.length){ out[d]=(o.replace===true)?'rest':null; return; }
    var real=s.moves.filter(function(m){ return m && m.log!=='done'; });
    out[d]=real.length?'active':'rest';
  });
  DS_GUEST_TYPES_RAW=raw; DS_GUEST_TYPES_CACHE=out; return out;
}
function dsDaysOfType(t){
  var map=dsGuestMode()?dsGuestDayTypes():null, names={mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri',sat:'Sat',sun:'Sun'}, res=[];
  var order=['mon','tue','wed','thu','fri','sat','sun'], idx={sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};
  order.forEach(function(d){ var dt=map&&map[d]?map[d]:(DAY_TYPE_MAP[idx[d]]||'active'); if(dt===t) res.push(names[d]); });
  return res.length?res.join(' \u00b7 '):'none';
}
// ── CALORIE GOAL MODE — one maintenance number drives every target ──────
// v404: every calorie target in the app is built the same way:
//   measured maintenance  +  goal offset (cut / recomp / gain)  +  small day-type nudge.
// The old fixed day-type numbers (2050/2200/2250/2350), the old fixed default,
// and the separate Maintenance/Bulk toggles each told a different story; they're
// folded into this. Day nudges average to zero across the week, so the weekly
// average equals maintenance + goal offset exactly.
var GOAL_MODES = {
  cut:    {label:'Lean cut', short:'Cut',    off:-375, col:'#6fcf97',
           blurb:'About 375 kcal under maintenance — roughly 0.6–0.8 lb/week, slow enough to keep building muscle while belly fat comes down. Weigh food and keep protein high.'},
  recomp: {label:'Recomp',   short:'Recomp', off:0,    col:'#a78bfa',
           blurb:'At maintenance. Fat and muscle trade slowly; the scale stays flat while the waist shrinks.'},
  gain:   {label:'Lean gain',short:'Gain',   off:250,  col:'#fb923c',
           blurb:'About 250 kcal over maintenance — roughly 0.25–0.5 lb/week. Fastest muscle gain, some fat comes with it.'}
};
var DAY_CAL_NUDGE = {rest:-150, recovery:-50, active:40, ride:40}; // Sun -150, Wed -50, 5 training days +40 → averages to 0
var GOAL_MODE = store.get('ft_goal_mode') || null;
(function migrateGoalMode(){
  if(GOAL_MODE && GOAL_MODES[GOAL_MODE]) return;
  // First run on v404: carry forward whatever the old toggles implied.
  var bulkOn=!!store.get('ft_bulk_start');
  GOAL_MODE = bulkOn ? 'gain' : 'recomp';
  try{ store.set('ft_goal_mode', GOAL_MODE); store.remove('ft_bulk_start'); store.remove('ft_maint_start'); }catch(e){ftCaught(e,'migrateGoalMode');}
})();
function dsGoalMode(){ return GOAL_MODES[GOAL_MODE] ? GOAL_MODE : 'recomp'; }
function dsSetGoalMode(m){
  if(!GOAL_MODES[m]) return;
  GOAL_MODE=m; store.set('ft_goal_mode', m);
  try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsSetGoalMode');}
  try{ renderAll(); }catch(e){ftCaught(e,'dsSetGoalMode');}
  dsRenderGoalUI();
  toast(GOAL_MODES[m].label+' — targets updated');
}
// Fallback when there isn't enough data for a measured number: the last
// measured value we saw, else the weekly average of the old day-type settings.
function dsMaintFallback(){
  var s=parseInt(store.get('ft_cal_maint')); if(s>0) return s;
  return Math.round((GOALS.calRest+GOALS.calRecovery+4*GOALS.calActive+GOALS.calRide)/7);
}
// v470: body-size + steps sanity check on measured maintenance.
// Mifflin-St Jeor BMR (weight from the 7-day average, height/age from Settings)
// × an activity factor from your logged daily steps (14-day average).
function dsAvgSteps(days){
  var t=0,n=0; for(var i=1;i<=days;i++){ var d=new Date(); d.setDate(d.getDate()-i); var dd=appData[localDateKey(d)];
    var v=dd&&dd.wellness&&+dd.wellness.steps; if(v>0){t+=v;n++;} }
  return n>=5?{avg:Math.round(t/n),n:n}:null;
}
// v472: resistance training, yoga and (v473) bike rides on top of steps. Walks/runs are left out
// because their movement already shows up in the step count. Net METs (above
// rest): band/resistance work ~2.5, yoga ~1.5. Averaged over every day in the
// window, so rest days count as zero.
function dsAvgTrainingKcal(days, kg){
  var kcal=0, min=0;
  for(var i=1;i<=days;i++){ var d=new Date(); d.setDate(d.getDate()-i); var dd=appData[localDateKey(d)];
    (dd&&dd.exercises||[]).forEach(function(ex){
      var nm=String(ex.name||''); if(ex.type==='cardio'||/^walk|run|ride|bike/i.test(nm)) return;
      var m=0; try{ m=dsEstimateSeconds(ex)/60; }catch(e){ftCaught(e,'dsAvgTrainingKcal');} if(!(m>0)) return;
      var net=(ex.type==='yoga'||/yoga|stretch|mobility|flow/i.test(nm))?1.5:2.5;
      kcal+=net*kg*m/60; min+=m;
    });
    // v473: bike rides — no steps, so they'd otherwise be invisible. Net ~5 METs
    // (moderate leisure/trail riding). Duration if logged, else miles at ~10 mph.
    (dd&&dd.rides||[]).forEach(function(r){
      var m=parseFloat(r.duration)||0; if(!m && parseFloat(r.miles)>0) m=parseFloat(r.miles)*6;
      if(m>0){ kcal+=5*kg*Math.min(m,240)/60; min+=m; }
    }); }
  return {kcal:Math.min(600,Math.round(kcal/days)), min:Math.round(min/days)};
}
function dsFormulaMaint(){
  var hIn=parseFloat(store.get('ft_height_in'))||0, age=parseInt(store.get('ft_age'))||0;
  if(!(hIn>0&&age>0)) return null;
  var w=null; try{ var a=weightAvgWindow(7); w=a&&a.avg; }catch(e){ftCaught(e,'dsFormulaMaint');}
  if(!w) w=parseFloat(getLatestWeight()); if(!(w>0)) return null;
  var sex=store.get('ft_sex')==='f'?'f':'m';
  var bmr=10*(w/2.2046)+6.25*(hIn*2.54)-5*age+(sex==='f'?-161:5);
  var st=dsAvgSteps(14), steps=st?st.avg:5000;
  var pal=1.2+Math.max(0,Math.min(0.3,(steps-3000)/1000*0.04));
  var tr=dsAvgTrainingKcal(14, w/2.2046);
  return {tdee:Math.round(bmr*pal+tr.kcal), bmr:Math.round(bmr), pal:Math.round(pal*100)/100, steps:steps, stepsLogged:!!st, stepDays:st?st.n:0, trainKcal:tr.kcal, trainMin:tr.min};
}
// What the calorie targets actually use: the measured number, kept within
// ±300 kcal of the formula when it's reliable, or averaged with the formula
// while the windows are settling (water swings).
function dsUsedMaint(r){
  var f=dsFormulaMaint(); if(!f) return {tdee:r.tdee, f:null, how:'measured'};
  if(r.settling||!r.reliable) return {tdee:Math.round((r.tdee+f.tdee)/2/10)*10, f:f, how:'blend'};
  var c=Math.max(f.tdee-300, Math.min(f.tdee+300, r.tdee));
  return {tdee:c, f:f, how:c===r.tdee?'measured':'clamped'};
}
var _dsBaseMaintGuard=false;
function dsBaseMaint(){
  if(_dsBaseMaintGuard) return dsMaintFallback();
  _dsBaseMaintGuard=true;
  try{
    var r=measuredTDEE();
    if(r && r.ok && r.tdee){
      var u=dsUsedMaint(r);
      if(GOALS.calMaint!==u.tdee){ GOALS.calMaint=u.tdee; try{ store.set('ft_cal_maint', u.tdee); }catch(e){ftCaught(e,'dsBaseMaint');} }
      return u.tdee;
    }
    var f0=dsFormulaMaint(); if(f0) return f0.tdee;
  }catch(e){ftCaught(e,'dsBaseMaint');}
  finally{ _dsBaseMaintGuard=false; }
  return dsMaintFallback();
}
function dsGoalCalFor(dateKey){
  var t=dayTypeForKey(dateKey), m=GOAL_MODES[dsGoalMode()];
  return Math.round((dsBaseMaint()+m.off+(DAY_CAL_NUDGE[t]||0))/10)*10;
}
function calGoalForKey(dateKey){
  return dsGoalCalFor(dateKey);
}
function calGoalLabelForKey(dateKey){
  var m=GOAL_MODES[dsGoalMode()];
  var t = dayTypeForKey(dateKey);
  var dl = t==="rest"?"rest day":(t==="ride"?(dsGuestMode()?"long cardio day":"Saturday"):(t==="recovery"?"recovery day":"training day"));
  return m.label+" \u00b7 "+dl;
}
function dsRenderGoalUI(){
  var sel=document.getElementById('ds-goal-mode'), pv=document.getElementById('ds-goal-preview');
  var mk=dsGoalMode(), m=GOAL_MODES[mk], base=dsBaseMaint();
  if(sel){
    sel.innerHTML=Object.keys(GOAL_MODES).map(function(k){
      var g=GOAL_MODES[k], on=k===mk;
      return '<button type="button" onclick="dsSetGoalMode(\''+k+'\')" style="flex:1;padding:10px 6px;border-radius:10px;border:1px solid '+(on?g.col:'#333')+';background:'+(on?'rgba(255,255,255,.06)':'transparent')+';color:'+(on?g.col:'#aaa')+';font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;cursor:pointer">'+g.label+'<br><span style="font-size:10px;opacity:.8">'+(g.off===0?'\u00b10':(g.off>0?'+':'\u2212')+Math.abs(g.off))+' kcal</span></button>';
    }).join('');
  }
  if(pv){
    var r=null; try{ r=measuredTDEE(); }catch(e){ftCaught(e,'dsRenderGoalUI');}
    var src=(r&&r.ok)?('measured maintenance \u2248'+base+' kcal'):('estimated maintenance '+base+' kcal (not enough data for a measured number yet)')
    var row=function(lbl,t){ return '<div style="display:flex;justify-content:space-between"><span>'+lbl+'</span><b style="color:#f0f0f0">'+Math.round((base+m.off+(DAY_CAL_NUDGE[t]||0))/10)*10+'</b></div>'; };
    pv.innerHTML='<div style="color:'+m.col+';margin-bottom:6px">'+m.blurb+'</div>'
      +'<div style="color:#888;margin-bottom:6px">Built from your '+src+(m.off===0?'':' '+(m.off>0?'+ '+m.off:'\u2212 '+Math.abs(m.off)))+'. Moves automatically as that number updates.</div>'
      +row('Training days ('+dsDaysOfType('active')+')','active')
      +(dsDaysOfType('ride')!=='none'?row('Saturday','ride'):'')
      +row('Recovery ('+dsDaysOfType('recovery')+')','recovery')
      +row('Rest ('+dsDaysOfType('rest')+')','rest')
      +'<div style="color:#8b8b9c;margin-top:6px">Weekly average: <b style="color:#f0f0f0">'+Math.round(base+m.off)+'</b> kcal. Protein stays at '+GOALS.protein+' g every day.</div>';
  }
}
var WATER_GOAL = parseInt(store.get('ft_water')) || 64;
var USER_AGE = parseInt(store.get('ft_age')) || 0; // used only to estimate max HR if Max HR isn't set directly
var USER_MAXHR = parseInt(store.get('ft_maxhr')) || 0; // if unset, estimated with the Tanaka formula (208 - 0.7 x age)
function dsEstMaxHR(){ if(USER_MAXHR>0) return USER_MAXHR; if(USER_AGE>0) return Math.round(208-(0.7*USER_AGE)); return null; }
// Zone 2 = ~60-70% of max HR (Seiler/aerobic-base literature). Returns null if no max HR available.
function dsHrZone(avgHr){
  var mx=dsEstMaxHR(); if(!mx||!avgHr) return null;
  var pct=avgHr/mx*100;
  if(pct<60) return {zone:'Below Z2',pct:pct};
  if(pct<=70) return {zone:'Zone 2',pct:pct};
  if(pct<=80) return {zone:'Zone 3',pct:pct};
  if(pct<=90) return {zone:'Zone 4',pct:pct};
  return {zone:'Zone 5',pct:pct};
}

// ── DELOAD WEEK — manual toggle, auto-expires after 7 days ─────────────
var DELOAD_START = store.get('ft_deload_start') || null;
function dsDeloadDaysElapsed(){
  if(!DELOAD_START) return 0;
  var ms = Date.now() - keyToDate(DELOAD_START).getTime();
  return Math.floor(ms/86400000);
}
function dsDeloadActive(){ return !!DELOAD_START && dsDeloadDaysElapsed() < 7; }
function dsSetDeload(on){
  if(on){ DELOAD_START = todayKey(); store.set('ft_deload_start', DELOAD_START); store.set('ft_last_deload', DELOAD_START); }
  else { DELOAD_START = null; store.remove('ft_deload_start'); }
  try{ renderAll(); }catch(e){ftCaught(e,'dsSetDeload');}
  dsRenderDeloadUI();
}
function dsRenderDeloadUI(){
  var badge = document.getElementById('ds-deload-badge');
  var toggle = document.getElementById('ds-deload-toggle');
  var preview = document.getElementById('ds-deload-preview');
  var active = dsDeloadActive();
  if(toggle) toggle.checked = active;
  if(preview) preview.textContent = active
    ? ("Active — day "+(dsDeloadDaysElapsed()+1)+" of 7. "+(dsGuestMode()
        ? "Cut working weights ~30-40% (or drop a set per exercise), stop 3-4 reps shy of failure, keep cardio easy."
        : "Cut lift load ~30-40%, skip deep stretch-position lifts, easy/flat rides only, keep yoga daily."))
    : (dsGuestMode() ? "Off. Turning this on flags a lighter training week for 7 days." : "Off. Turning this on flags a lighter week across lifts and rides for 7 days.");
  if(badge) badge.style.display = active ? "" : "none";
  if(badge) badge.textContent = "⏸ Deload — day "+(dsDeloadDaysElapsed()+1)+"/7";
}


try { var _sv = JSON.parse(store.get('ft_supps')||'null'); if(Array.isArray(_sv)) SUPPS = _sv; } catch(e){ftCaught(e,'startup');}
var TREND_METRICS=[
  {key:"weight",  label:"Weight",   unit:"lbs", dir:"lower",   color:"#a78bfa", goal:function(){return GOAL_WEIGHT||0;}, get:function(d){return (d.weight!=null&&d.weight!=="")?d.weight:null;}},
  {key:"waist",   label:"Waist",    unit:"in",  dir:"lower",   color:"#38bdf8", get:function(d){return _meas(d,"waist");}},
  {key:"chest",   label:"Chest",    unit:"in",  dir:"lower",   color:"#22d3ee", get:function(d){return _meas(d,"chest");}},
  {key:"hips",    label:"Hips",     unit:"in",  dir:"lower",   color:"#2dd4bf", get:function(d){return _meas(d,"hips");}},
  {key:"thighs",  label:"Thighs",   unit:"in",  dir:"lower",   color:"#34d399", get:function(d){return _meas(d,"thighs");}},
  {key:"neck",    label:"Neck",     unit:"in",  dir:"lower",   color:"#60a5fa", get:function(d){return _meas(d,"neck");}},
  {key:"biceps",  label:"Biceps (relaxed)", unit:"in",  dir:"higher",  color:"#c084fc", get:function(d){return _meas(d,"biceps");}},
  {key:"bicepsFlexed", label:"Biceps (flexed)", unit:"in",  dir:"higher",  color:"#e879f9", get:function(d){return _meas(d,"bicepsFlexed");}},
  {key:"cal",     label:"Calories", unit:"kcal",dir:"neutral", color:"#6fcf97", goal:function(){return calGoalForKey(todayKey())||0;}, get:function(d){return (d.foods&&d.foods.length)?d.foods.reduce(function(a,x){return a+(+x.cal||0);},0):null;}},
  {key:"protein", label:"Protein",  unit:"g",   dir:"higher",  color:"#fbbf24", goal:function(){return GOALS.protein||0;}, get:function(d){return (d.foods&&d.foods.length)?d.foods.reduce(function(a,x){return a+(+x.protein||0);},0):null;}},
  {key:"fiber",   label:"Fiber",    unit:"g",   dir:"higher",  color:"#4ade80", goal:function(){return GOALS.fiber||0;}, get:function(d){if(!d.foods||!d.foods.length)return null;var s=d.foods.reduce(function(a,x){return a+(+x.fiber||0);},0);return s>0?Math.round(s*10)/10:null;}},
  {key:"sodium",  label:"Sodium",   unit:"mg",  dir:"lower",   color:"#f472b6", goal:function(){return GOALS.sodium||0;}, get:function(d){if(!d.foods||!d.foods.length)return null;var s=d.foods.reduce(function(a,x){return a+(+x.sodium||0);},0);return s>0?Math.round(s):null;}},
  {key:"satfat",  label:"Sat Fat",  unit:"g",   dir:"lower",   color:"#f87171", goal:function(){return GOALS.satfat||0;}, get:function(d){if(!d.foods||!d.foods.length)return null;var s=d.foods.reduce(function(a,x){return a+(+x.satfat||0);},0);return s>0?Math.round(s*10)/10:null;}},
  {key:"chol",    label:"Cholesterol", unit:"mg", dir:"lower",  color:"#fb7185", goal:function(){return GOALS.chol||0;}, get:function(d){if(!d.foods||!d.foods.length)return null;var s=d.foods.reduce(function(a,x){return a+(+x.chol||0);},0);return s>0?Math.round(s):null;}},
  {key:"burned",  label:"Burned",   unit:"kcal",dir:"higher",  color:"#fb923c", goal:function(){return GOALS.burned||0;}, get:function(d){return (d.exercises&&d.exercises.length)?d.exercises.reduce(function(a,x){return a+(+x.calories||0);},0):null;}},
  {key:"water",   label:"Water",    unit:"oz",  dir:"higher",  color:"#38bdf8", goal:function(){return WATER_GOAL||0;}, get:function(d){return (d.waterOz>0)?d.waterOz:null;}},
  {key:"traintime", label:"Time Trained", unit:"min", dir:"neutral", color:"#cfe84f", get:function(d){return (d.exercises&&d.exercises.length)?Math.round(d.exercises.reduce(function(a,ex){return a+dsEstimateSeconds(ex);},0)/60):null;}},
  {key:"bodyfat", label:"Body Fat",  unit:"%",  dir:"lower",  color:"#f472b6", get:function(d){return (d.bodyComp&&d.bodyComp.bodyFat!=null)?d.bodyComp.bodyFat:null;}},
  {key:"muscle",  label:"Muscle",    unit:"lbs",dir:"higher", color:"#facc15", get:function(d){return (d.bodyComp&&d.bodyComp.muscle!=null)?d.bodyComp.muscle:null;}},
  {key:"bcWater", label:"Body Water",unit:"%",  dir:"neutral",color:"#22d3ee", get:function(d){return (d.bodyComp&&d.bodyComp.water!=null)?d.bodyComp.water:null;}},
  {key:"bpsys", label:"Blood Pressure \u2014 Systolic", unit:"mmHg", dir:"lower", color:"#fbbf24", goal:function(){return 120;}, get:function(d){
    var r=_dayBpReadings(d); if(!r.length) return null;
    return Math.round(r.reduce(function(a,x){return a+(+x.sys||0);},0)/r.length);
  }},
  {key:"bpdia", label:"Blood Pressure \u2014 Diastolic", unit:"mmHg", dir:"lower", color:"#fb923c", goal:function(){return 80;}, get:function(d){
    var r=_dayBpReadings(d); if(!r.length) return null;
    return Math.round(r.reduce(function(a,x){return a+(+x.dia||0);},0)/r.length);
  }},
  {key:"workoutHR", label:"Workout Avg HR", unit:"bpm", dir:"neutral", color:"#fb7185", get:function(d){
    if(!d.exercises||!d.exercises.length) return null;
    var vals=d.exercises.map(function(e){return e.avgHR;}).filter(function(v){return v!=null&&!isNaN(v);});
    if(!vals.length) return null;
    return Math.round(vals.reduce(function(a,v){return a+v;},0)/vals.length);
  }},
  {key:"squathold", label:"Squat Hold", unit:"sec", dir:"higher", color:"#fb7185", get:function(d){
    var e=d.exercises&&d.exercises.filter(function(x){return x.id==="sess_mob-squathold";})[0];
    if(!e||e.reps==null) return null;
    var v=parseInt(e.reps,10); return isNaN(v)?null:v;
  }},
  {key:"meditation", label:"Meditation", unit:"min", dir:"higher", color:"#c084fc", get:function(d){
    if(!d.meditation||!d.meditation.length) return null;
    var s=d.meditation.reduce(function(a,x){return a+(+x.mins||0);},0);
    return s>0?s:null;
  }}
];

// SUPPS injected just above this block (data.js)

// ── DATE (local time only) ──────────────────────────────────────────────
function localDateKey(d){ d=d||new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function todayKey(){ return localDateKey(new Date()); }
function keyToDate(k){ var p=k.split("-"); return new Date(parseInt(p[0]),parseInt(p[1])-1,parseInt(p[2])); }
// Fixed-timezone "today" anchor (America/Denver / Utah), used ONLY for week-boundary
// math (Weekly Activity, Calendar Week) so phone/desktop/tablet agree regardless of
// each device's own timezone or clock drift. Does not affect food/exercise "today" logging.
function utahDateKey(d){ d=d||new Date();
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Denver",year:"numeric",month:"2-digit",day:"2-digit"}).format(d); }
function utahTodayKey(){ return utahDateKey(new Date()); }
function prettyDate(k){ return keyToDate(k).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}); }

// ── STATE ───────────────────────────────────────────────────────────────
var appData = {};
try { appData = JSON.parse(store.get("ft_data")||"{}"); } catch(e){ ftCaught(e,'startup'); appData={}; }
// ── One-time repair: purge corrupted/duplicated exercise entries created by the
// old comma-split sheet parser (junk names like "20)" or unterminated "(… cal|…"),
// and collapse duplicate session snapshots down to the max-sets version.
(function dsRepairLog(){
  try{
    var changed=false;
    Object.keys(appData).forEach(function(k){
      var d=appData[k]; if(!d||!d.exercises||!d.exercises.length) return;
      var kept=[], byName={};
      d.exercises.forEach(function(e){
        var nm=String((e&&e.name)||"").trim();
        // Junk patterns from the split bug:
        if(/^\d+[\)\/]*$/.test(nm)){ changed=true; return; }
        if(nm.indexOf("cal|")!==-1){ changed=true; return; }
        if(/\(\d+\s*cal/.test(nm) && !/\)\s*$/.test(nm)){ changed=true; return; }
        if(e.reps!=null && String(e.reps).indexOf(",")!==-1){ e.reps=String(e.reps).replace(/,/g,"/"); changed=true; }
        var id=String((e&&e.id)||"");
        // See the matching comment in dsMergeExercises' mkey() — cardio/yoga entries
        // need name-based keying too, not just sess_/sheet_ ids, or a local GPS/yoga
        // entry and its own sheet round-trip copy pass right through this dedup pass
        // as if they were two different exercises.
        var key=(id.indexOf("sess_")===0||id.indexOf("sheet_")===0||e.type==="cardio"||e.type==="yoga")?("n_"+nm.toLowerCase()):(id||("n_"+nm.toLowerCase()));
        if(byName[key]==null){ byName[key]=kept.length; kept.push(e); }
        else{
          var cur=kept[byName[key]];
          var pick=((e.sets||0)>(cur.sets||0))?e:((e.sets||0)<(cur.sets||0)?cur:(String(cur.id||"").indexOf("sess_")===0?cur:e));
          if(pick!==cur){ kept[byName[key]]=pick; }
          changed=true;
        }
      });
      if(kept.length!==d.exercises.length) d.exercises=kept;
    });
    if(changed){ store.set("ft_data",JSON.stringify(appData)); }
  }catch(e){ftCaught(e,'dsRepairLog');}
})();
var activeDate = todayKey();
var wellnessRatings = {sleepQ:0, energy:0, mood:0, medClarity:0};
var medType = "";

function getDay(key){
  key = key || activeDate;
  if(!appData[key]) appData[key] = {foods:[],exercises:[],weight:null,waterOz:0,wellness:{},supplements:{},measurements:{},meditation:[],rides:[]};
  var d = appData[key];
  if(!d.foods) d.foods=[]; if(!d.exercises) d.exercises=[];
  if(!d.waterOz) d.waterOz=0; if(!d.wellness) d.wellness={};
  if(!d.supplements) d.supplements={}; if(!d.measurements) d.measurements={};
  if(!d.meditation) d.meditation=[]; if(!d.rides) d.rides=[];
  return d;
}
function getTotals(){
  return getDay().foods.reduce(function(a,x){
    return {cal:a.cal+(+x.cal||0),protein:a.protein+(+x.protein||0),carbs:a.carbs+(+x.carbs||0),fat:a.fat+(+x.fat||0),fiber:a.fiber+(+x.fiber||0),sodium:a.sodium+(+x.sodium||0),satfat:a.satfat+(+x.satfat||0),chol:a.chol+(+x.chol||0)};
  },{cal:0,protein:0,carbs:0,fat:0,fiber:0,sodium:0,satfat:0,chol:0});
}
function getBurned(){ return getDay().exercises.reduce(function(a,e){return a+(+e.calories||0);},0); }
function getLatestWeight(){
  var keys = Object.keys(appData).filter(function(k){return appData[k]&&appData[k].weight;}).sort();
  return keys.length ? appData[keys[keys.length-1]].weight : START_WEIGHT;
}
// All baked-in calorie estimates were calibrated at 240 lbs (plan starting weight).
// calAdj() rescales them to the latest logged body weight so burn estimates track fat loss.
var CAL_REF_WEIGHT = 240;
// ── MEASURED TDEE ────────────────────────────────────────────────────────
// Every calorie target in this app is a prediction. This is the one place the
// prediction gets checked against reality: over a long enough window,
// avg intake - (lb change x 3500 / days) is actual maintenance. Short windows are
// dominated by water weight, so this stays hidden until there is enough data.
var TDEE_WINDOW_DAYS=28, TDEE_MIN_INTAKE_DAYS=14, TDEE_MIN_SPAN=21, KCAL_PER_LB=3500;
// Show a single maintenance number only when its ~90% range is within +/- this
// many kcal/day; wider than that and the weight trend can't pin it down yet.
var TDEE_MAX_HALFWIDTH=200;
// A day logged well below its own target is far more likely to be a log that got
// abandoned mid-afternoon than a day of genuine near-fasting. Counting those at
// face value is what drags a mean intake down and fakes a huge deficit.
var TDEE_PARTIAL_FRAC=0.6;   // under 60% of that day's goal = treat as incomplete
var TDEE_PARTIAL_FLOOR=1000; // ...but never flag anything at or above this
function tdeeDayFloor(dateKey){
  var goal=calGoalForKey(dateKey)||2050;
  return Math.min(TDEE_PARTIAL_FLOOR, Math.round(goal*TDEE_PARTIAL_FRAC));
}
function median(arr){
  if(!arr.length) return 0;
  var a=arr.slice().sort(function(x,y){return x-y;}), m=Math.floor(a.length/2);
  return a.length%2 ? a[m] : (a[m-1]+a[m])/2;
}
// Every logged day in the window, with its total and whether it looks complete.
function intakeDaysDetail(windowDays, endKeyOpt){
  var days=windowDays||TDEE_WINDOW_DAYS;
  var endKey=endKeyOpt||todayKey();
  var startD=new Date(endKey+'T00:00:00'); startD.setDate(startD.getDate()-(days-1));
  var startKey=localDateKey(startD);
  return Object.keys(appData).filter(function(k){
    if(k<startKey||k>endKey) return false;
    var d=appData[k]; if(!d||!d.foods||!d.foods.length) return false;
    return d.foods.reduce(function(a,f){return a+(+f.cal||0);},0)>0;
  }).sort().map(function(k){
    var foods=appData[k].foods;
    var cal=foods.reduce(function(a,f){return a+(+f.cal||0);},0);
    var pro=Math.round(foods.reduce(function(a,f){return a+(+f.protein||0);},0));
    var floor=tdeeDayFloor(k);
    return {key:k, cal:Math.round(cal), protein:pro, goal:calGoalForKey(k), floor:floor,
            complete:cal>=floor, items:foods.length};
  });
}
function tdeeWindowRaw(windowDays, endKeyOpt){
  var days=windowDays||TDEE_WINDOW_DAYS;
  var endKey=endKeyOpt||todayKey();
  var startD=new Date(endKey+'T00:00:00'); startD.setDate(startD.getDate()-(days-1));
  var startKey=localDateKey(startD);
  // The end day's log may still be in progress, so it never counts as a complete day.
  var all=intakeDaysDetail(days, endKey).filter(function(d){ return d.key<endKey; });
  if(all.length<TDEE_MIN_INTAKE_DAYS) return {ok:false,reason:'needs '+TDEE_MIN_INTAKE_DAYS+' days of logged intake in the last '+days+' \u2014 you have '+all.length};
  var full=all.filter(function(d){return d.complete;});
  var partial=all.filter(function(d){return !d.complete;});
  if(full.length<TDEE_MIN_INTAKE_DAYS) return {ok:false,reason:'only '+full.length+' of '+all.length+' logged days look complete; needs '+TDEE_MIN_INTAKE_DAYS,
    partial:partial, all:all};
  var cals=full.map(function(d){return d.cal;});
  var meanIntake=cals.reduce(function(a,c){return a+c;},0)/cals.length;
  var medIntake=median(cals);
  var pts=weightSeries().filter(function(p){return p.key>=startKey&&p.key<=endKey;});
  if(pts.length<4) return {ok:false,reason:'needs 4 weigh-ins in the last '+days+' days \u2014 you have '+pts.length};
  var span=Math.round((new Date(pts[pts.length-1].key+'T00:00:00')-new Date(pts[0].key+'T00:00:00'))/86400000);
  if(span<TDEE_MIN_SPAN) return {ok:false,reason:'weigh-ins only span '+span+' days, needs '+TDEE_MIN_SPAN};
  // Theil-Sen slope: the median of every pairwise slope between weigh-ins. Ordinary
  // least squares gave the newest points heavy leverage, so a single +3 lb morning
  // near the end of the window (water/sodium/glycogen) tilted the whole line and
  // dragged measured maintenance down by 100+ kcal. The median of pairwise slopes
  // barely moves for one outlier, and needs no tuning or cutoffs.
  var t0=new Date(pts[0].key+'T00:00:00').getTime();
  var xs=pts.map(function(p){ return Math.round((new Date(p.key+'T00:00:00').getTime()-t0)/86400000); });
  var ts=theilSen(xs, pts.map(function(p){return p.w;}));
  var slope=ts.slope;                             // lbs per day
  var lbChange=slope*span;
  var dailyBalance=slope*KCAL_PER_LB;             // negative when losing
  // The slope's own uncertainty, in kcal/day. If the weigh-ins are too noisy for
  // this window to pin maintenance down, the panel says so instead of showing a
  // single confident-looking number.
  var tdee=Math.round(medIntake-dailyBalance);
  var tdeeLo=Math.round(medIntake-ts.hi*KCAL_PER_LB), tdeeHi=Math.round(medIntake-ts.lo*KCAL_PER_LB);
  var halfWidth=Math.round((tdeeHi-tdeeLo)/2);
  // Median is the headline: the failure mode here is a handful of abandoned logs,
  // which is a one-sided outlier problem the median barely notices.
  return {ok:true,
    tdee:tdee, tdeeLo:tdeeLo, tdeeHi:tdeeHi, halfWidth:halfWidth,
    reliable:halfWidth<=TDEE_MAX_HALFWIDTH,
    tdeeMean:Math.round(meanIntake-dailyBalance),
    medIntake:Math.round(medIntake), avgIntake:Math.round(meanIntake),
    lbChange:lbChange, span:span, nIntake:full.length, nPartial:partial.length,
    nWeights:pts.length, lbPerWeek:(lbChange/span)*7,
    windowDays:days, all:all, partial:partial, full:full};
}
// ── SMOOTHED MEASURED MAINTENANCE ──────────────────────────────────────────
// A single window recomputed from scratch each day can't tell water from fat: a
// 3-4 lb glycogen/water swing that straddles the window edge reads as a real
// slope, and x3500 turns it into a 300-500 kcal error (Sept 2026: the 28-day
// window said ~1660 while 42/56-day windows said ~2035/2207). So:
//  1. Seed from a long (56-day) window ending TDEE_SMOOTH_DAYS ago.
//  2. Walk forward one day at a time, nudging the estimate a small step
//     (TDEE_SMOOTH_ALPHA) toward that day's 42-day window estimate. A two-week
//     water swing moves it ~100 kcal; a real change shows up over 4-6 weeks.
//  3. Stability check: if the 28/42/56-day windows disagree by more than
//     TDEE_STABLE_SPREAD, the card says "settling" and shows the range instead
//     of one confident number.
var TDEE_LONG_WINDOW=42, TDEE_SEED_WINDOW=56, TDEE_SMOOTH_DAYS=42, TDEE_SMOOTH_ALPHA=0.05;
// v471: the 28-day window swung 300–600 kcal with ordinary water shifts (creatine, sodium),
// which kept the card "settling" nearly every week since late Sept. Check only 42 vs 56.
var TDEE_STABLE_SPREAD=250, TDEE_CHECK_WINDOWS=[42,56];
var TDEE_ANCHOR_KEY='ft_tdee_anchor', TDEE_ANCHOR_BAND=100, TDEE_ANCHOR_MAX_AGE=60;
var _tdeeCache=null;
function measuredTDEE(){
  // Cheap memo: calGoalForKey() and several panels ask for this in one render.
  var now=Date.now();
  if(_tdeeCache && _tdeeCache.day===todayKey() && now-_tdeeCache.t<3000) return _tdeeCache.r;
  // While computing, calorie goals (used only for the day-completeness floor)
  // come from the fallback maintenance, so goals and maintenance never recurse.
  var _prevGuard=_dsBaseMaintGuard; _dsBaseMaintGuard=true;
  var r;
  try{ r=_measuredTDEEUncached(); } finally { _dsBaseMaintGuard=_prevGuard; }
  _tdeeCache={day:todayKey(), t:now, r:r};
  return r;
}
function _measuredTDEEUncached(){
  var today=todayKey();
  // Headline window: 42 days if it has enough data, otherwise the old 28-day rules.
  var base=tdeeWindowRaw(TDEE_LONG_WINDOW, today);
  if(!base.ok) base=tdeeWindowRaw(TDEE_WINDOW_DAYS, today);
  if(!base.ok) return base;
  // Carried-forward estimate.
  var keyBack=function(n){ var d=new Date(today+'T00:00:00'); d.setDate(d.getDate()-n); return localDateKey(d); };
  var seedR=tdeeWindowRaw(TDEE_SEED_WINDOW, keyBack(TDEE_SMOOTH_DAYS));
  if(!seedR.ok) seedR=tdeeWindowRaw(TDEE_LONG_WINDOW, keyBack(TDEE_SMOOTH_DAYS));
  var smooth=null, steps=0;
  if(seedR.ok){
    smooth=seedR.tdee;
    for(var i=TDEE_SMOOTH_DAYS-1;i>=0;i--){
      var im=tdeeWindowRaw(TDEE_LONG_WINDOW, keyBack(i));
      if(im.ok){ smooth+=TDEE_SMOOTH_ALPHA*(im.tdee-smooth); steps++; }
    }
    smooth=Math.round(smooth);
  }
  // Stability check across window lengths.
  var checks=TDEE_CHECK_WINDOWS.map(function(n){
    var c=tdeeWindowRaw(n, today); return {days:n, ok:c.ok, tdee:c.ok?c.tdee:null};
  });
  var okVals=checks.filter(function(c){return c.ok;}).map(function(c){return c.tdee;});
  var spreadLo=okVals.length?Math.min.apply(null,okVals):base.tdee;
  var spreadHi=okVals.length?Math.max.apply(null,okVals):base.tdee;
  var settling=okVals.length>=2 && (spreadHi-spreadLo)>TDEE_STABLE_SPREAD;
  // Lag is the point of smoothing, but it should never sit outside what every
  // current window says (e.g. still remembering a water drop that has since
  // reversed). Clamp it into the range of the window estimates.
  if(smooth!=null && okVals.length) smooth=Math.max(spreadLo, Math.min(spreadHi, smooth));
  var r=Object.assign({}, base);
  r.rawTdee=base.tdee;
  r.smoothed=smooth!=null;
  if(smooth!=null) r.tdee=smooth;
  r.checks=checks; r.spreadLo=spreadLo; r.spreadHi=spreadHi; r.settling=settling;
  r.reliable=base.reliable && !settling;
  // Anchor to the last reliable reading. While the windows disagree ("settling"),
  // the smoothed number may not stray more than TDEE_ANCHOR_BAND from the last
  // value that passed every check, so calorie targets can't lurch when the
  // estimate flips in and out of settling. With no recent anchor, the smoothed
  // value is used as-is.
  try{
    if(r.reliable){
      store.set(TDEE_ANCHOR_KEY, JSON.stringify({tdee:r.tdee, day:today}));
    } else if(settling){
      var an=JSON.parse(store.get(TDEE_ANCHOR_KEY)||'null');
      if(an && an.tdee>0 && an.day){
        var ageDays=Math.round((new Date(today+'T00:00:00')-new Date(an.day+'T00:00:00'))/86400000);
        if(ageDays>=0 && ageDays<=TDEE_ANCHOR_MAX_AGE){
          var held=Math.max(an.tdee-TDEE_ANCHOR_BAND, Math.min(an.tdee+TDEE_ANCHOR_BAND, r.tdee));
          if(held!==r.tdee){ r.unanchored=r.tdee; r.tdee=held; }
          r.anchored=an.tdee; r.anchorAge=ageDays;
        }
      }
    }
  }catch(e){ftCaught(e,'_measuredTDEEUncached');}
  return r;
}
// Theil-Sen estimator with a distribution-free ~90% confidence interval for the
// slope (Sen's method, normal approximation to Kendall's S). Returns lbs/day.
function theilSen(xs, ys){
  var sl=[], n=xs.length;
  for(var i=0;i<n;i++) for(var j=i+1;j<n;j++){
    var dx=xs[j]-xs[i]; if(dx>0) sl.push((ys[j]-ys[i])/dx);
  }
  if(!sl.length) return {slope:0,lo:0,hi:0};
  sl.sort(function(a,b){return a-b;});
  var N=sl.length, C=1.645*Math.sqrt(n*(n-1)*(2*n+5)/18);
  var iLo=Math.max(0,Math.floor((N-C)/2)), iHi=Math.min(N-1,Math.ceil((N+C)/2)-1);
  return {slope:median(sl), lo:sl[iLo], hi:sl[iHi]};
}
function calScale(){ var w = parseFloat(getLatestWeight()); return (w > 0) ? (w / CAL_REF_WEIGHT) : 1; }
function calAdj(c){ return Math.round((+c || 0) * calScale()); }
function getWeekKeys(){ var a=[]; for(var i=6;i>=0;i--){var d=new Date();d.setDate(d.getDate()-i);a.push(localDateKey(d));} return a; }
function isToday(){ return activeDate===todayKey(); }

// ── SAVE + AUTO-SYNC ────────────────────────────────────────────────────
var _syncTimer = null, sheetRevision = 0;
function saveAll(){
  try { store.set("ft_data", JSON.stringify(appData)); } catch(err) { ftCaught(err,"saveAll"); }
  sheetRevision++;
  store.set("ft_daily_pending", "1");
  clearTimeout(_syncTimer);
  _syncTimer = setTimeout(flushPendingSync, 8000);
}
function saveDay(day,key){ key=key||activeDate; appData[key]=day; saveAll(); }

function flushPendingSync(){
  if (sheetsAuthorized() && store.get("ft_daily_pending")) pushToSheets();
}
document.addEventListener("visibilitychange", flushPendingSync);
window.addEventListener("online", flushPendingSync);

// v8 fix: supplements are fully user-configurable (SUPPS), but Code.gs only
// ever had two hardcoded names to write to the sheet. This sends the current
// id->name map alongside the daily data so Code.gs can resolve each day's
// checked supplement ids to real names instead. _suppNames isn't a date key,
// so Code.gs's date-pattern filter skips right over it when processing days.
function buildFtPayload(){
  var out={}; for(var k in appData){ if(appData.hasOwnProperty(k)){ var _d=appData[k]; if(_d&&_d.supplements){ try{ _d.supplements=_normSupps(_d.supplements); }catch(e){ftCaught(e,'buildFtPayload');} } out[k]=_d; } }
  var suppNames={}; (SUPPS||[]).forEach(function(s){ if(s&&s.id) suppNames[s.id]=s.name||s.id; });
  out._suppNames=suppNames;
  return out;
}
function buildWkPayload(){
  var rides=[];
  Object.keys(appData).forEach(function(k){
    (appData[k].rides||[]).forEach(function(r){
      rides.push({date:k,miles:r.miles||"",duration:r.duration||"",effort:r.effort||"",daughter:!!r.daughter,notes:r.notes||"",avgHr:r.avgHr||""});
    });
  });
  return rides.length ? {rides:rides} : null;
}
// v526: the Progressive Overload tab is for strength work only. Warm-ups, mobility,
// yoga flows, walks/rides and stray custom ids stay on the device but aren't sent.
var OV_SKIP_RE=/^(warmup-|mob-|wed-flow-|atg-|desk-|user_|post-ride$|sun-walk$|sat-ride$)/;
// v526: one name per band so a lift's history compares cleanly. Old logs used bare
// numbers ("50") and older picker labels; map them to the current picker names.
var OV_BAND_MAP={
  "10":"10 lb tube","20":"20 lb tube","30":"30 lb tube","40":"40 lb tube","50":"50 lb tube",
  "60":"50+10 tubes (~60)","70":"50+20 tubes (~70)","90":"50+40 tubes (~90)","100":"50+40+10 tubes (~100)",
  "75":"Clench black (75)","clench 75 loop (black 41in)":"Clench black (75)",
  "orange loop 41in (5–15)":"Clench orange (5–15)",
  "clench 75 loop (black 41in":"Clench black (75)",
  "green mini loop 13in (2–20)":"Clench green mini 13in (2–20)"
};
function ovNormBand(s){
  if(!s) return "";
  return String(s).split("|").map(function(p){ var t=p.trim(); return OV_BAND_MAP[t.toLowerCase()]||t; }).join("|");
}
function buildOverloadPayload(){
  var ov={};
  Object.keys(appData).forEach(function(k){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    (appData[k].exercises||[]).forEach(function(e){
      if(!e || !e.id || String(e.id).indexOf("sess_")!==0) return;
      if(!e.sets && !e.reps && !e.load) return;
      var exId=String(e.id).slice(5);
      if(OV_SKIP_RE.test(exId)) return;
      if(!ov[exId]) ov[exId]=[];
      ov[exId].push({date:k, band:ovNormBand(e.load), reps:(e.reps!=null?String(e.reps):""), sets:(e.sets!=null?String(e.sets):""), rir:(e.rir!=null?e.rir:"")});
    });
  });
  return Object.keys(ov).length ? {overload:ov} : null;
}
var sheetsToken = "", sheetsTokenExpires = 0, sheetsReady = false;
var sheetsScope = "https://www.googleapis.com/auth/spreadsheets";

function sheetsAuthorized(){
  return sheetsReady && !!sheetsToken && Date.now() < sheetsTokenExpires;
}

function sheetsConnectionStatus(message){
  document.getElementById("ft-sheets-auth-status").textContent = message;
}

function saveSheetsConnection(){
  var deployment = document.getElementById("ft-sheets-deployment").value.trim();
  var client = document.getElementById("ft-sheets-client-id").value.trim();
  if (deployment !== SHEETS_DEPLOYMENT || client !== store.get("ft_sheets_client_id")) {
    sheetsToken = "";
    sheetsReady = false;
    sheetsConnectionStatus("Sign in to verify the connection.");
  }
  SHEETS_DEPLOYMENT = deployment;
  store.set("ft_sheets_deployment", deployment);
  store.set("ft_sheets_client_id", client);
  document.getElementById("ft-open-sheet-btn").style.display = deployment ? "block" : "none";
}

function sheetsConfigured(){ return !!SHEETS_DEPLOYMENT && !!store.get("ft_sheets_client_id"); }

// v567: banner shown whenever Sheets sync is not signed in. Tap = sign in (or open Settings if not set up).
function updateSigninBanner(){
  var b=document.getElementById("sync-banner"); if(!b) return;
  if(sheetsAuthorized()){ b.style.display="none"; return; }
  b.textContent = sheetsConfigured()
    ? "Not signed in to Google Sheets \u2014 tap to sign in. Your workouts are saved on this phone and sync after you sign in."
    : "Google Sheets sync is not set up. Tap to open Settings.";
  b.style.display="block";
}
function signinBannerTap(){ if(sheetsConfigured()) connectSheets(); else openSettings(); }

// v567: quiet sign-in. Uses Google's no-prompt flow, so there is no account picker when Google already
// knows you. If the browser blocks it (it can without a tap), the banner stays up for a manual tap.
var _silentTry=0;
function sheetsSilentSignIn(){
  if(!sheetsConfigured() || sheetsAuthorized()) return Promise.resolve(false);
  if(Date.now()-_silentTry<30000) return Promise.resolve(false);
  _silentTry=Date.now();
  return new Promise(function(resolve){
    var finished=false, fin=function(ok){ if(finished) return; finished=true; resolve(ok); };
    setTimeout(function(){ fin(false); },10000);
    connectSheets(true, fin);
  });
}
// Wait briefly for Google's script (loaded async), then try the quiet sign-in.
function sheetsAutoSignIn(){
  var tries=0, t=setInterval(function(){
    tries++;
    if(window.google && google.accounts && google.accounts.oauth2){ clearInterval(t); sheetsSilentSignIn(); }
    else if(tries>24){ clearInterval(t); }
  },250);
}

var _connectVerifying=false;
function connectSheets(silent, done){
  var _done=function(ok){ _connectVerifying=false; try{ updateSigninBanner(); }catch(e){ftCaught(e,'connectSheets');} if(typeof done==="function") done(ok); };
  if (_connectVerifying) { if(typeof done==="function") done(false); return; } // v568: a sign-in check is already running
  saveSheetsConnection();
  var deployment = SHEETS_DEPLOYMENT;
  var clientId = store.get("ft_sheets_client_id") || "";
  if (!/^[\w-]+$/.test(deployment) || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
    sheetsConnectionStatus("Enter the API executable deployment ID and Google OAuth web client ID.");
    _done(false); return;
  }
  if (!window.google || !google.accounts || !google.accounts.oauth2) {
    if (!silent) sheetsConnectionStatus("Google sign-in could not load. Check your connection and reload.");
    _done(false); return;
  }
  var oauth = google.accounts.oauth2;
  oauth.initTokenClient({
    client_id: clientId,
    scope: sheetsScope,
    include_granted_scopes: false,
    error_callback: function(){
      if (!silent) sheetsConnectionStatus("Google sign-in did not finish. Try again.");
      _done(false);
    },
    callback: async function(response){
      if (deployment !== SHEETS_DEPLOYMENT || clientId !== store.get("ft_sheets_client_id")) { _done(false); return; }
      if (response.error || !response.access_token || !oauth.hasGrantedAllScopes(response, sheetsScope)) {
        if (!silent) sheetsConnectionStatus("Google Sheets permission was not granted.");
        _done(false);
        return;
      }
      if (_connectVerifying) { if(typeof done==="function") done(false); return; } // v568: second token arrived mid-check; keep the first
      _connectVerifying = true;
      sheetsReady = false;
      sheetsToken = response.access_token;
      sheetsTokenExpires = Date.now() + (Number(response.expires_in) - 30) * 1000;
      sheetsConnectionStatus("Checking the private Sheets connection…");
      try {
        var rows = await sheetsRequest("daily", recentSheetsDays(), true);
        if (!Array.isArray(rows)) throw new Error("Invalid daily log response.");
        mergeRows(rows);
        sheetsReady = true;
        var planChanged = false;
        if (store.get("ft_config_pending")) await syncConfig();
        else {
          var cfg = await sheetsRequest("config");
          if (!store.get("ft_config_pending")) {
            planChanged = dsApplySyncedPlan(cfg);
            if (!store.get("ft_name") && !store.get("ft_cal")) applyConfig(cfg);
          }
        }
        if (store.get("ft_workouts_pending")) await syncWorkouts();
        // v567: back up automatically right after every sign-in (not only when something is pending).
        var backedUp = false;
        try {
          await syncDaily();
          var nowB = new Date();
          store.set("ft_last_backup", nowB.toISOString());
          var bkLast = document.getElementById("bk-last"); if (bkLast) bkLast.textContent = "Last backup: " + nowB.toLocaleString();
          backedUp = true;
        } catch(be) { ftCaught(be,'connectSheets'); sheetsConnectionStatus("Signed in, but the automatic backup failed: " + be.message); }
        if (planChanged) toast("Plan synced. Reopen the app to use it.");
        if (_bn) _bn.style.display = "none";
        fetchOverloadCache();
        renderAll();
        if (backedUp) sheetsConnectionStatus("Signed in. Backed up to Google Sheets.");
        _done(true);
      } catch(err) {
        sheetsConnectionStatus(err.message);
        _done(false);
      }
    }
  }).requestAccessToken({prompt: silent ? "" : "select_account"});
}

async function sheetsRequest(operation, value, verifying){
  if ((!verifying && !sheetsAuthorized()) || !sheetsToken || Date.now() >= sheetsTokenExpires) {
    if (!verifying) { try{ updateSigninBanner(); sheetsSilentSignIn(); }catch(e){ftCaught(e,'sheetsRequest');} } // v567: retry quietly; pending data syncs after sign-in
    throw new Error("Sign in under Settings → Google Sheets & Security.");
  }
  var token = sheetsToken, deployment = SHEETS_DEPLOYMENT;
  var res = await fetch("https://script.googleapis.com/v1/scripts/" + encodeURIComponent(deployment) + ":run", {
    method:"POST",
    headers:{"Authorization":"Bearer " + token, "Content-Type":"application/json"},
    body:JSON.stringify({function:"fitnessSync", parameters:[operation, value == null ? null : value]})
  });
  var rpc = await res.json();
  // v568: a refreshed token is fine; only a changed deployment or a cleared sign-in invalidates this response.
  if (deployment !== SHEETS_DEPLOYMENT || !sheetsToken) throw new Error("Sheets connection changed during sync.");
  if (res.status === 401) {
    sheetsReady = false;
    sheetsConnectionStatus("Google sign-in expired. Sign in again to resume sync.");
  }
  if (res.status === 403) {
    sheetsReady = false;
    throw new Error("Google denied access. Use the deploying account and verify the API executable and OAuth client share the same Google Cloud project.");
  }
  if (res.status === 404) {
    sheetsReady = false;
    throw new Error("Private deployment not found. Enter the API executable deployment ID from Manage deployments.");
  }
  if (!res.ok || rpc.error) {
    var details = rpc.error && rpc.error.details;
    throw new Error((details && details[0] && details[0].errorMessage) ||
      (rpc.error && rpc.error.message) || ("Sheets sync failed (HTTP " + res.status + ")."));
  }
  if (!rpc.done || !rpc.response || !Object.prototype.hasOwnProperty.call(rpc.response, "result")) {
    throw new Error("Apps Script did not confirm the request.");
  }
  return rpc.response.result;
}

async function postPayload(payload){
  var result = await sheetsRequest("write", payload);
  if (!result || result.status !== "ok") throw new Error("Sheets did not confirm every change. Check Sync Debug and retry.");
}

function recentSheetsDays(){
  return Object.keys(appData).filter(function(k){ return /^\d{4}-\d{2}-\d{2}$/.test(k); }).length >= 30 ? 21 : 0;
}

var dailySyncTask;
async function syncDaily(){
  if (dailySyncTask) return dailySyncTask;
  dailySyncTask = (async function(){
    var rows = await sheetsRequest("daily", recentSheetsDays());
    if (!Array.isArray(rows)) throw new Error("Invalid daily log response.");
    mergeRows(rows);
    var revision = sheetRevision;
    var daily = buildFtPayload(), rides = buildWkPayload(), overload = buildOverloadPayload();
    await postPayload(daily);
    if (rides) await postPayload(rides);
    if (overload) await postPayload(overload);
    if (revision === sheetRevision) store.set("ft_daily_pending", "");
    else _syncTimer = setTimeout(flushPendingSync, 0);
  })();
  try { await dailySyncTask; }
  finally { dailySyncTask = null; }
}

function pushToSheets(){
  if (sheetsAuthorized()) return syncDaily().catch(function(err){ ftCaught(err,"pushToSheets"); });
}

// ── PROGRESSIVE OVERLOAD CLOUD CACHE (cross-device last-time history) ───
var DS_CLOUD_LAST = {};
// Sheets sometimes auto-converts slash-separated text (e.g. "10/12" reps) into a real
// date, which we then read back as a stringified JS Date like "Thu Oct 15 2020 00:00:00
// GMT-0600 (Mountain Daylight Time)". Detect and blank that out rather than display it.
function dsCleanField(v){
  if(v==null) return v;
  var s=String(v);
  if(/^[A-Za-z]{3}\s[A-Za-z]{3}\s\d{1,2}\s\d{4}\s\d{2}:\d{2}:\d{2}\sGMT/.test(s)) return "";
  return v;
}
var DS_CLOUD_VOL = {};   // {date: {exId: sets}} — clean per-day set counts from the Overload sheet
var DS_CLOUD_HIST = {};  // {exId: [{date,reps,load,sets,rir}, ...]} — full per-date history for the in-app Progress view
function fetchOverloadCache(){
  if(!SHEETS_DEPLOYMENT) return;
  function ingest(rows){
    if(!rows || !rows.length) return;
    var weekAgo=new Date(); weekAgo.setDate(weekAgo.getDate()-8);
    var cutoff=localDateKey(weekAgo);
    var volChanged=false;
    rows.forEach(function(r){
      var exId=r["Exercise ID"]||""; var date=r["Date"]||"";
      if(!exId||!date) return;
      var prev=DS_CLOUD_LAST[exId];
      if(!prev || date>prev.date){
        DS_CLOUD_LAST[exId]={date:date, reps:dsCleanField(r["Reps"]||""), load:dsCleanField(r["Band / Weight"]||""), sets:dsCleanField(r["Sets"]||""), rir:dsCleanField(r["RIR"]||"")};
      }
      // Per-date volume history for the Weekly Volume card (survives cache wipes)
      if(date>=cutoff){
        var s=parseInt(r["Sets"],10)||0;
        if(s>0){
          if(!DS_CLOUD_VOL[date])DS_CLOUD_VOL[date]={};
          if(!DS_CLOUD_VOL[date][exId]||s>DS_CLOUD_VOL[date][exId]){ DS_CLOUD_VOL[date][exId]=s; volChanged=true; }
        }
      }
      // Full history (every date, not just the latest) for the per-exercise Progress view
      if(!DS_CLOUD_HIST[exId])DS_CLOUD_HIST[exId]=[];
      if(!DS_CLOUD_HIST[exId].some(function(x){return x.date===date;})){
        DS_CLOUD_HIST[exId].push({date:date, reps:dsCleanField(r["Reps"]||""), load:dsCleanField(r["Band / Weight"]||""), sets:dsCleanField(r["Sets"]||""), rir:dsCleanField(r["RIR"]||"")});
      }
    });
    if(volChanged){ try{ renderAll(); }catch(e){ftCaught(e,'ingest');} }
  }
  if (sheetsAuthorized()) sheetsRequest("overload").then(ingest).catch(function(err){ ftCaught(err,"fetchOverloadCache"); });
}

function fetchSheet(onRows){
  window._ftSyncInFlight = (window._ftSyncInFlight || 0) + 1;
  sheetsRequest("daily", recentSheetsDays()).then(function(rows){
    if (!Array.isArray(rows)) throw new Error("Invalid daily log response.");
    return [rows,true];
  }).catch(function(err){ return [null,false,err.message]; }).then(function(result){
    window._ftSyncInFlight--;
    onRows.apply(null,result);
  });
}
// v8 fix: the sheet used to only ever store two hardcoded supplements
// (fish-oil/simvastatin); it now also stores a comma-joined "Supplements"
// column with every checked supplement's real name. This resolves that list
// back to ids by matching against the currently-configured SUPPS, on top of
// (not instead of) the old two columns, so older rows still restore correctly.
// Resolve a stored supplement key/name to a canonical id. Strips any stacked
// "n_" fallback prefixes (a past round-trip bug re-prefixed names on every sync
// and bloated the Sheet cell past 50k chars), then matches SUPPS by id or name.
function _normSuppKey(k){
  k=String(k);
  if(!/^n_/i.test(k)) return k;
  var base=k.replace(/^(n_)+/i,"").trim().toLowerCase();
  var m=(SUPPS||[]).filter(function(s){return s&&(String(s.id).toLowerCase()===base||String(s.name||"").toLowerCase()===base);})[0];
  return m?m.id:("n_"+base);
}
function _normSupps(sup){
  var out={};
  Object.keys(sup||{}).forEach(function(k){ var nk=_normSuppKey(k); if(sup[k]) out[nk]=true; else if(!(nk in out)) out[nk]=false; });
  return out;
}
function _parseSuppsFromSheet(row){
  var out={"fish-oil":row["Fish Oil"]==="Yes","simvastatin":row["Simvastatin"]==="Yes"};
  var listed=row["Supplements"];
  if(listed){
    var names=String(listed).split(",").map(function(s){return s.trim();}).filter(Boolean);
    names.forEach(function(nm){ out[_normSuppKey("n_"+nm)]=true; });
  }
  return out;
}
function rowToDay(row){
  var remote={
    weight: row["Weight (lbs)"]?parseFloat(row["Weight (lbs)"]):null,
    waterOz: row["Water (oz)"]?parseFloat(row["Water (oz)"]):0,
    foods:[], exercises:[],
    wellness:{
      sleepHours:row["Sleep Hours"]?parseFloat(row["Sleep Hours"]):0,
      steps:row["Steps"]?parseFloat(String(row["Steps"]).replace(/,/g,"")):0,
      sleepQ:row["Sleep Quality (1-5)"]?parseFloat(row["Sleep Quality (1-5)"]):0,
      energy:row["Energy (1-5)"]?parseFloat(row["Energy (1-5)"]):0,
      mood:row["Mood (1-5)"]?parseFloat(row["Mood (1-5)"]):0,
      // v4 fix: these were being written to the sheet (Code.gs v4) but never
      // read back here, so any day rebuilt from a synced row silently lost
      // its RHR/BP data. Restored as legacy single-value fields — the sheet
      // only carries the day's average, not each individual reading, so a
      // day resynced from the sheet after a cache clear will show one
      // averaged reading rather than the original multiple readings. Still
      // far better than losing the data outright.
      restingHR: row["Resting HR (bpm)"]?parseFloat(row["Resting HR (bpm)"]):undefined,
      bp: (row["BP Systolic (mmHg)"]||row["BP Diastolic (mmHg)"]) ? {
        sys: row["BP Systolic (mmHg)"]?parseFloat(row["BP Systolic (mmHg)"]):null,
        dia: row["BP Diastolic (mmHg)"]?parseFloat(row["BP Diastolic (mmHg)"]):null
      } : undefined
    },
    supplements:_parseSuppsFromSheet(row),
    measurements:{waist:row["Waist (in)"]||"",chest:row["Chest (in)"]||"",hips:row["Hips (in)"]||"",thighs:row["Thighs (in)"]||"",neck:row["Neck (in)"]||"",biceps:row["Biceps (in)"]||"",bicepsFlexed:row["Biceps Flexed (in)"]||""},
    bodyComp:{},
    habits:{}
  };
  if(row["Body Fat (%)"]!==undefined && row["Body Fat (%)"]!=="") remote.bodyComp.bodyFat=parseFloat(row["Body Fat (%)"]);
  if(row["Muscle (lbs)"]!==undefined && row["Muscle (lbs)"]!=="") remote.bodyComp.muscle=parseFloat(row["Muscle (lbs)"]);
  if(row["Body Water (%)"]!==undefined && row["Body Water (%)"]!=="") remote.bodyComp.water=parseFloat(row["Body Water (%)"]);
  if(row["Bone Mass (lbs)"]!==undefined && row["Bone Mass (lbs)"]!=="") remote.bodyComp.bone=parseFloat(row["Bone Mass (lbs)"]);
  if(row["Habits Completed"]) String(row["Habits Completed"]).split(",").forEach(function(n){ n=n.trim(); if(n) remote.habits[n]=true; });
  if(row["Foods"]) row["Foods"].split(",").forEach(function(f){ f=f.trim(); if(!f) return;
    var m=f.match(/^(.+)\((\d+(?:\.\d+)?)\s*kcal(?:\|(\d+(?:\.\d+)?)p\|(\d+(?:\.\d+)?)c\|(\d+(?:\.\d+)?)f(?:\|(\d+(?:\.\d+)?)fb)?(?:\|(\d+(?:\.\d+)?)na)?(?:\|(\d+(?:\.\d+)?)sf)?(?:\|(\d+(?:\.\d+)?)ch)?(?:\|t(\d{13}))?(?:\|m(Breakfast|Lunch|Dinner|Snack))?)?\)$/);
    if(m){ var _pf={name:m[1].trim(),cal:parseFloat(m[2]),protein:m[3]?parseFloat(m[3]):0,carbs:m[4]?parseFloat(m[4]):0,fat:m[5]?parseFloat(m[5]):0,id:(m[10]||"sheet_"+f)}; if(m[6]) _pf.fiber=parseFloat(m[6]); if(m[7]) _pf.sodium=parseFloat(m[7]); if(m[8]) _pf.satfat=parseFloat(m[8]); if(m[9]) _pf.chol=parseFloat(m[9]); if(m[11]) _pf.mealTag=m[11]; remote.foods.push(_pf); }
    else remote.foods.push({name:f,cal:0,protein:0,carbs:0,fat:0,id:"sheet_"+f}); });
  if(row["Exercises"]){
    // Split on commas, but re-join fragments until parentheses balance —
    // commas inside "(...)" details must not split an exercise apart.
    var EX_RE=/^(.+)\((\d+)\s*cal(?:\|([^)]+))?\)$/;
    function emitEx(e,allowSalvage){
      e=e.trim(); if(!e) return;
      // Junk patterns from previously-corrupted rows (e.g. "20)", "(18 cal|2x20")
      if(/^\d+[\)\/]*$/.test(e)) return;
      var m=e.match(EX_RE);
      var badName=m && m[1].indexOf("cal|")!==-1;
      if(!m || badName){
        if(e.indexOf("cal|")!==-1 && !/\)\s*$/.test(e)) return; // unterminated junk
        if((badName || e.indexOf("cal|")!==-1) && allowSalvage && e.indexOf(",")!==-1){
          // A junk prefix swallowed valid entries — evaluate fragments individually.
          e.split(",").forEach(function(f){ emitEx(f,false); });
          return;
        }
        if(e.indexOf("cal|")!==-1) return;
        remote.exercises.push({name:e,calories:0,type:"logged",id:"sheet_n_"+e.toLowerCase()});
        return;
      }
      var ex={name:m[1].trim(),calories:parseInt(m[2]),type:"logged",id:"sheet_n_"+m[1].trim().toLowerCase()};
      if(m[3]){
        m[3].split("|").forEach(function(seg){
          var dm=seg.match(/^(\d+)x([^@]+)(?:@(.+))?$/);
          if(dm){ ex.sets=parseInt(dm[1]); ex.reps=dm[2].trim().replace(/,/g,"/"); ex.load=(dm[3]||"").trim(); return; }
          var hm=seg.match(/^hr(\d+)(?:-(\d+))?$/);
          if(hm){ ex.avgHR=parseInt(hm[1]); if(hm[2]) ex.peakHR=parseInt(hm[2]); return; }
          // v8 fix: restores the real type (cardio/yoga) once Code.gs actually
          // encodes it — see the matching v8 note in Code.gs. Rows written
          // before that fix won't have this tag and fall back to "logged",
          // same as before; nothing to recover there, the info was never sent.
          var tm=seg.match(/^t:(cardio|yoga)$/);
          if(tm){ ex.type=tm[1]; return; }
          // v9: start/end wall-clock timestamps (epoch ms), round-tripped through the sheet.
          var tsm=seg.match(/^ts:(\d+)-(\d+)$/);
          if(tsm){ ex.startTs=parseInt(tsm[1],10); ex.endTs=parseInt(tsm[2],10); }
        });
      }
      remote.exercises.push(ex);
    }
    var buf="";
    String(row["Exercises"]).split(",").forEach(function(frag){
      buf=buf?buf+","+frag:frag;
      var open=(buf.match(/\(/g)||[]).length, close=(buf.match(/\)/g)||[]).length;
      if(open<=close){ emitEx(buf,true); buf=""; }
    });
    if(buf) emitEx(buf,true);
  }
  return remote;
}
function mergeDay(key,remote){
  var local=appData[key];
  if(!local){ appData[key]=remote; return; }
  if(local.exTombs) remote.exTombs=local.exTombs;
  // Union-merge by content key: take the max count of each distinct item
  // between the two devices, preferring the richer local instance and padding
  // with remote's when remote has MORE of that same item (i.e. logged on
  // another device and not yet reflected here). This correctly keeps genuine
  // same-day duplicates (two identical snacks really is two entries) while
  // never silently dropping an entry the way a whole-array length comparison
  // could — the old rule replaced the entire day with whichever side had more
  // food rows total, which meant a shorter-but-different array on either side
  // just lost its unique entries outright.
  // Foods match by their 13-digit log timestamp (the id prefix, which the
  // Sheet round-trip preserves as |t...). Matching by macros failed because
  // the Sheet stores macros rounded (1.5g fat comes back as 2g), so every
  // synced food looked "new" and got duplicated. Entries without a timestamp
  // (very old data) still fall back to name+calories.
  if(local.foodTombs){
    var _ft=local.foodTombs, _cut=Date.now()-30*24*3600*1000;
    Object.keys(_ft).forEach(function(k){ if(!(_ft[k]>_cut)) delete _ft[k]; });
    remote.foods=(remote.foods||[]).filter(function(f){ return !_ft[dsFoodKey(f)]; });
  }
  local.foods=dsDedupeFoods(dsMergeArrayByKey(local.foods,remote.foods,dsFoodKey));
  if(!local.weight && remote.weight) local.weight=remote.weight;
  // Water is an additive running total, logged from whichever device is at
  // hand — phone at lunch, laptop at dinner. "Only fill if empty" (the old
  // rule) meant a device that already had ANY number for the day, even a
  // stale one from before another device's later add, would never pick up
  // the higher total again. Taking the max is the safe merge for a same-day
  // counter that only normally goes up; the rare deliberate correction via
  // removeWater on one device is a smaller loss than silently freezing a
  // device's water count for the rest of the day.
  if(remote.waterOz>local.waterOz) local.waterOz=remote.waterOz;
  // Scalar daily readings (one number per field per day): fill in only what's
  // missing locally. rhrLog/bpLog are excluded here and merged as logs below,
  // since they're multi-reading arrays, not single scalars.
  ["wellness","measurements","bodyComp"].forEach(function(grp){
    if(remote[grp]){ local[grp]=local[grp]||{};
      Object.keys(remote[grp]).forEach(function(k){
        if(k==='rhrLog'||k==='bpLog') return;
        if(grp==='wellness'&&k==='steps'){ if((+remote[grp][k]||0)>(+local[grp][k]||0)) local[grp][k]=remote[grp][k]; return; }
        if(local[grp][k]==null && remote[grp][k]!=null) local[grp][k]=remote[grp][k];
      }); }
  });
  // Daily checklist flags: "done" logged on either device should stick, so a
  // stale local false/undefined must not block a true that already happened
  // elsewhere today — same class of bug as water, just boolean instead of additive.
  ["supplements","habits"].forEach(function(grp){
    if(remote[grp]){ local[grp]=local[grp]||{};
      Object.keys(remote[grp]).forEach(function(k){ if(remote[grp][k]===true && local[grp][k]!==true) local[grp][k]=true; }); }
  });
  local.wellness=local.wellness||{};
  if(remote.wellness){
    local.wellness.rhrLog=dsMergeArrayByKey(local.wellness.rhrLog,remote.wellness.rhrLog,function(r){return r.t+'|'+r.v;});
    local.wellness.bpLog=dsMergeArrayByKey(local.wellness.bpLog,remote.wellness.bpLog,function(r){return r.t+'|'+r.sys+'|'+r.dia;});
  }
  local.meditation=dsMergeArrayByKey(local.meditation,remote.meditation,function(m){return m.mins+'|'+m.type+'|'+(m.clarity||0);});
  local.exercises=dsMergeExercises(local.exercises,remote.exercises,local.exTombs);
  appData[key]=local;
}
// Generic same-day union merge: buckets both arrays by a content key and, for
// each key, keeps the higher of the two counts — local instances first (they
// tend to carry richer/original fields), padded with remote instances if
// remote logged more of that same item. This is the one fix that covers
// foods, RHR/BP readings, and meditation sessions at once: any field where
// multiple same-shaped entries can legitimately exist per day and can be
// added from more than one device before either has synced.
function dsFoodKey(f){
  var t=String((f&&f.id)||"").match(/^(\d{13})/);
  return t ? "t"+t[1] : "c|"+String((f&&f.name)||"").toLowerCase().trim()+"|"+Math.round(+(f&&f.cal)||0);
}
// Collapses entries that share a timestamp key: one log action = one food.
// Genuine repeats (two identical snacks) are logged at different times, so
// they have different timestamps and are kept. Local copies come first in
// the merged array, so the richer local entry wins.
function dsDedupeFoods(arr){
  var seen={};
  return (arr||[]).filter(function(f){
    if(!f) return false;
    var k=dsFoodKey(f); if(k.charAt(0)!=="t") return true;
    if(seen[k]) return false; seen[k]=1; return true;
  });
}
function dsMergeArrayByKey(localArr,remoteArr,keyFn){
  localArr=localArr||[]; remoteArr=remoteArr||[];
  if(!remoteArr.length) return localArr;
  if(!localArr.length) return remoteArr;
  function bucket(arr){
    var m={}, order=[];
    arr.forEach(function(item){ var k=keyFn(item); if(!m[k]){m[k]=[];order.push(k);} m[k].push(item); });
    return {m:m,order:order};
  }
  var L=bucket(localArr), R=bucket(remoteArr);
  var order=L.order.slice();
  R.order.forEach(function(k){ if(order.indexOf(k)<0) order.push(k); });
  var out=[];
  order.forEach(function(k){
    var lItems=L.m[k]||[], rItems=R.m[k]||[], n=Math.max(lItems.length,rItems.length);
    for(var i=0;i<n;i++) out.push(lItems[i]||rItems[i]);
  });
  return out;
}
function dsMergeExercises(localEx,remoteEx,tombs){
  localEx=localEx||[]; remoteEx=remoteEx||[];
  if(tombs){
    var cutoff=Date.now()-30*24*3600*1000;
    remoteEx=remoteEx.filter(function(e){
      var t=tombs["n_"+String((e&&e.name)||"").toLowerCase().trim()];
      return !(t && t>cutoff);
    });
  }
  if(!remoteEx.length)return localEx;
  if(!localEx.length)return remoteEx;
  // Session-logged exercises (sess_*) and sheet round-trips (sheet_*) describe the
  // same real-world exercise — key them by name so they merge instead of stacking.
  // Cardio/yoga entries need the same treatment even though they're logged with a
  // raw Date.now() id (GPS tracker, yoga session end): once that entry round-trips
  // through the Google Sheet it comes back as a *different* id (sheet_n_<name>),
  // so without this they'd fail to match their own local original and duplicate
  // every time a sync pulled the sheet copy back down.
  // Every exercise matches by name. The Sheet round-trip gives each entry a
  // new sheet_ id, so id-based matching for manually logged exercises could
  // never pair a local entry with its own synced copy, duplicating it.
  function mkey(e){ return "n_"+String((e&&e.name)||"").toLowerCase().trim(); }
  function better(a,b){
    if(!a)return b; if(!b)return a;
    var as=a.sets||0, bs=b.sets||0;
    if(as!==bs) return as>bs?a:b;
    // Equal sets: prefer the local sess_ entry (has richer detail + correct id).
    if(String(a.id||"").indexOf("sess_")===0) return a;
    if(String(b.id||"").indexOf("sess_")===0) return b;
    return a;
  }
  var byId={}, order=[];
  localEx.forEach(function(e){ var k=mkey(e); if(!byId[k])order.push(k); byId[k]=better(byId[k],e); });
  remoteEx.forEach(function(e){ var k=mkey(e); if(!byId[k])order.push(k); byId[k]=better(byId[k],e); });
  return order.map(function(k){return byId[k];});
}
function mergeRows(rows){
  if(!Array.isArray(rows)) return;
  rows.forEach(function(r){ var k=(r["Date"]||"").trim(); if(/^\d{4}-\d{2}-\d{2}$/.test(k)) mergeDay(k,rowToDay(r)); });
  try { store.set("ft_data",JSON.stringify(appData)); } catch(e){ftCaught(e,'mergeRows');}
}

// ── DASHBOARD ───────────────────────────────────────────────────────────
function renderAll(){ ftApplyOwner(); renderHeader(); renderDash(); renderLog(); renderWeightTargets(); try{renderToday();}catch(e){ftCaught(e,'renderAll');} try{dsRenderDeloadUI();}catch(e){ftCaught(e,'renderAll');} try{dsRenderGoalUI();}catch(e){ftCaught(e,'renderAll');} try{mpRenderToday();}catch(e){ftCaught(e,'renderAll');} try{dsRenderStepsCard();}catch(e){ftCaught(e,'renderAll');} }

function renderHeader(){
  document.getElementById("date-str").textContent = isToday() ? "Today" : prettyDate(activeDate);
  var lw=getLatestWeight(), lost=START_WEIGHT-lw;
  document.getElementById("lost-lbl").textContent = lost>0 ? "-"+lost.toFixed(1)+" lbs" : "";
  document.getElementById("btn-next").disabled = (activeDate>=todayKey());
  document.getElementById("past-badge").style.display = isToday()?"none":"inline-block";
  document.getElementById("btn-today").style.display = isToday()?"none":"inline-block";
  var h=new Date().getHours();
  document.getElementById("greeting").textContent = h<12?"Good Morning":h<18?"Good Afternoon":"Good Evening";
  var hn=document.getElementById("hname"); if(hn) hn.textContent=(USER_NAME?USER_NAME:"Athlete")+" 💪";
}

// ── ROLLING BODY-WEIGHT AVERAGE ──────────────────────────────────────────
// Daily scale weight swings 2-3 lbs on water, sodium, glycogen and gut contents
// alone. During recomposition the trailing mean is the only scale number worth
// reading; waist tape and photos still outrank it.
function weightSeries(){
  return Object.keys(appData).filter(function(k){
    var w=appData[k]&&appData[k].weight; return w!=null&&w!=='';
  }).sort().map(function(k){ return {key:k,w:parseFloat(appData[k].weight)}; })
   .filter(function(p){ return isFinite(p.w)&&p.w>0; });
}
function weightAvgWindow(days,endKey){
  var pts=weightSeries(); if(!pts.length) return null;
  var end=endKey||todayKey();
  var startD=new Date(end+'T00:00:00'); startD.setDate(startD.getDate()-(days-1));
  var startKey=localDateKey(startD);
  var win=pts.filter(function(p){ return p.key>=startKey&&p.key<=end; });
  if(!win.length) return null;
  return {avg:win.reduce(function(a,p){return a+p.w;},0)/win.length, n:win.length};
}
// Week-over-week change between two adjacent trailing windows.
function weightTrendDelta(days){
  var now=weightAvgWindow(days); if(!now) return null;
  var pe=new Date(todayKey()+'T00:00:00'); pe.setDate(pe.getDate()-days);
  var prev=weightAvgWindow(days,localDateKey(pe));
  if(!prev||now.n<2||prev.n<2) return {avg:now.avg,n:now.n,delta:null};
  return {avg:now.avg,n:now.n,delta:now.avg-prev.avg,prevAvg:prev.avg};
}
// ── INTAKE AVERAGES OVER A WINDOW ────────────────────────────────────────
// Reuses the same completeness rule as the maintenance card: a day logged well
// under its own target is an abandoned log, not a fasting day, so it is reported
// separately rather than averaged in. Median is shown alongside the mean because
// a few partial days skew a mean badly and a median barely at all.
function intakeAverages(days){
  var startD=new Date(todayKey()+'T00:00:00'); startD.setDate(startD.getDate()-(days-1));
  var startKey=localDateKey(startD), endKey=todayKey();
  var rows=Object.keys(appData).filter(function(k){
    if(k<startKey||k>endKey) return false;
    var d=appData[k]; if(!d||!d.foods||!d.foods.length) return false;
    return d.foods.reduce(function(a,f){return a+(+f.cal||0);},0)>0;
  }).sort().map(function(k){
    var f=appData[k].foods;
    return {key:k,
      cal:f.reduce(function(a,x){return a+(+x.cal||0);},0),
      protein:f.reduce(function(a,x){return a+(+x.protein||0);},0),
      floor:tdeeDayFloor(k)};
  });
  var full=rows.filter(function(r){return r.cal>=r.floor;});
  if(!full.length) return {days:days,n:0,nPartial:rows.length,logged:rows.length};
  var cals=full.map(function(r){return r.cal;}), pro=full.map(function(r){return r.protein;});
  var mean=function(a){return a.reduce(function(x,y){return x+y;},0)/a.length;};
  return {days:days, n:full.length, nPartial:rows.length-full.length, logged:rows.length,
    cal:Math.round(mean(cals)), calMed:Math.round(median(cals)),
    protein:Math.round(mean(pro)), proteinMed:Math.round(median(pro)),
    // Protein target scoring. 170g is an approximation, not a cliff edge, so a
    // day at 168 is functionally a hit. But only forgiving the low side quietly
    // redefines the goal as 165, so near misses are counted and shown separately
    // rather than folded into the hit count.
    proHit:full.filter(function(r){return r.protein>=GOALS.protein;}).length,
    proNear:full.filter(function(r){
      return r.protein < GOALS.protein && r.protein >= (GOALS.protein-PROTEIN_BAND);
    }).length,
    proBand:PROTEIN_BAND};
}
// A day this close to the protein target is functionally on target. Kept small
// on purpose: wide enough that 168 isn't scored a failure, narrow enough that it
// cannot drift into a de facto lower goal.
var PROTEIN_BAND = 5;
var STAT_AVG_WINDOW = 14; // days: dashboard averages reflect recent adherence, not lifetime
function statAverages(){
  var allDays = Object.keys(appData).filter(function(k){
    var d=appData[k]; return d&&d.foods&&d.foods.reduce(function(a,f){return a+(+f.cal||0);},0)>0;
  }).sort();
  // "Days Logged" stays lifetime; the calorie/protein averages use a trailing window
  // so a strong recent stretch isn't diluted by months of older data.
  var days = allDays.slice(-STAT_AVG_WINDOW);
  var n=days.length;
  var avgCal=0, avgProt=0;
  if(n){
    avgCal = Math.round(days.reduce(function(a,k){return a+appData[k].foods.reduce(function(s,f){return s+(+f.cal||0);},0);},0)/n);
    avgProt= Math.round(days.reduce(function(a,k){return a+appData[k].foods.reduce(function(s,f){return s+(+f.protein||0);},0);},0)/n);
  }
  var wk = Object.keys(appData).filter(function(k){return appData[k]&&appData[k].weight;}).sort();
  var lost = wk.length>=1 ? (appData[wk[0]].weight - appData[wk[wk.length-1]].weight) : 0;
  if(wk.length && (START_WEIGHT - appData[wk[wk.length-1]].weight) > lost) lost = START_WEIGHT - appData[wk[wk.length-1]].weight;
  return {n:allDays.length, avgCal:avgCal, avgProt:avgProt, lost:lost, avgWindow:n};
}

/* ===== Weigh-in day reminder ===== */
var WEIGHIN_DAY = parseInt(store.get('ft_weighin_day')); if(isNaN(WEIGHIN_DAY)) WEIGHIN_DAY = 1;
function setWeighinDay(v){ WEIGHIN_DAY = parseInt(v); store.set('ft_weighin_day', WEIGHIN_DAY); renderDash(); }
function jumpToWeighIn(){
  switchTab('log');
  setTimeout(function(){
    var tab=document.querySelector('.ld-tab[data-ldtab="weight"]'); if(tab) tab.click();
    var inp=document.getElementById('wt-input'); if(inp){ inp.focus(); inp.scrollIntoView({behavior:'smooth',block:'center'}); }
  }, 60);
}
function dismissNudges(){ try{ store.set('ft_nudge_dismissed', todayKey()); }catch(e){ftCaught(e,'dismissNudges');} renderWeighinBanner(); }
function renderWeighinBanner(){
  var el=document.getElementById('weighin-banner'); if(!el) return;
  try{ if(store.get('ft_nudge_dismissed')===todayKey()){ el.innerHTML=''; return; } }catch(e){ftCaught(e,'renderWeighinBanner');}
  var todayDow = keyToDate(todayKey()).getDay();
  var isWeighInToday = (todayDow === WEIGHIN_DAY);
  var loggedToday = !!(getDay(todayKey()).weight);
  var _mh=measureNudgeHtml();
  var _wh='';
  if(isWeighInToday && !loggedToday){
    _wh='<div class="weighin-nudge"><div class="weighin-nudge-text">\u2696\ufe0f <b>Weigh-in day</b> \u2014 same conditions as always: morning, after bathroom, before eating.</div><button class="weighin-nudge-btn" onclick="jumpToWeighIn()">Log Now</button><button class="nudge-x" aria-label="Dismiss for today" onclick="dismissNudges()">\u2715</button></div>';
  }
  if(_mh) _mh=_mh.replace(/<\/div><\/div>$/,'<button class="nudge-x" aria-label="Dismiss for today" onclick="dismissNudges()">\u2715</button></div></div>');
  el.innerHTML=_wh+_mh;
}

/* ===== Measurement & progress-photo reminders (v275) =====
   Waist: due when none logged in the last 7 days (weekly Sunday habit).
   Full tape (chest/biceps/thighs/etc) + photos: due from the first Sunday of
   each month until done that month. Photos aren't stored in the app, so they
   clear with a tap (device-local flag). */
function _firstSundayKey(d){ var f=new Date(d.getFullYear(),d.getMonth(),1); f.setDate(1+((7-f.getDay())%7)); return localDateKey(f); }
function _measSince(sinceKey,keys){
  return Object.keys(appData||{}).some(function(k){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k) || k<sinceKey || k>todayKey()) return false;
    var m=appData[k]&&appData[k].measurements; if(!m) return false;
    return keys.some(function(x){ return m[x]!=null && m[x]!==""; });
  });
}
function measureNudgeHtml(){
  try{
    var now=keyToDate(todayKey()), tk=todayKey();
    var wk=new Date(now); wk.setDate(wk.getDate()-6);
    var waistDue=!_measSince(localDateKey(wk),["waist"]);
    var fs=_firstSundayKey(now), monthOn=(tk>=fs);
    var fullDue=monthOn && !_measSince(fs,["chest","biceps","thighs","hips","neck"]);
    var photosDue=monthOn && store.get('ft_photos_done')!==tk.slice(0,7);
    if(!waistDue && !fullDue && !photosDue) return '';
    var items=[];
    if(fullDue) items.push('full tape \u2014 waist, chest, arms, thighs, hips, neck');
    else if(waistDue) items.push('waist');
    if(photosDue) items.push('progress photos');
    var btns='';
    if(waistDue||fullDue) btns+='<button class="weighin-nudge-btn" onclick="jumpToMeasure()">Log</button>';
    if(photosDue) btns+='<button class="weighin-nudge-btn" style="margin-left:6px" onclick="markPhotosDone()">Photos \u2713</button>';
    return '<div class="weighin-nudge" style="margin-top:8px"><div class="weighin-nudge-text">\ud83d\udccf <b>Measurements due</b> \u2014 '+items.join(' + ')+'. Morning, before eating or training.</div><div style="display:flex;flex-shrink:0">'+btns+'</div></div>';
  }catch(e){ ftCaught(e,'measureNudgeHtml'); return ''; }
}
function jumpToMeasure(){
  switchTab('log');
  setTimeout(function(){
    var tab=document.querySelector('.ld-tab[data-ldtab="measure"]'); if(tab) tab.click();
    var inp=document.getElementById('m-waist'); if(inp){ inp.focus(); inp.scrollIntoView({behavior:'smooth',block:'center'}); }
  }, 60);
}
function markPhotosDone(){ try{ store.set('ft_photos_done', todayKey().slice(0,7)); }catch(e){ftCaught(e,'markPhotosDone');} toast('Photos logged for this month'); renderWeighinBanner(); }

// Trailing 7-day scale average, shown beside the raw number it should outrank.
function renderWeightTrend(){
  var el=document.getElementById("dash-weight-trend"); if(!el) return;
  var t=weightTrendDelta(7);
  if(!t||t.n<2){ el.innerHTML='<span style="color:#8b8b9c">A 7-day average appears here once there are a few more weigh-ins \u2014 it reads far cleaner than any single morning.</span>'; return; }
  var h='<b style="color:#a78bfa;font-size:15px">'+t.avg.toFixed(1)+' lbs</b> <span style="color:#888">7-day average ('+t.n+' weigh-ins)</span>';
  if(t.delta!=null){
    var d=t.delta, dn=Math.abs(d).toFixed(1);
    var col=d<-0.1?'#6fcf97':(d>0.1?'#fbbf24':'#888');
    h+='<div style="margin-top:3px;color:'+col+'">'+(d<-0.1?('down '+dn+' lbs'):(d>0.1?('up '+dn+' lbs'):'Flat'))+' vs the previous 7 days</div>';
    if(d>=-0.1&&d<=0.1) h+='<div style="margin-top:2px;color:#8b8b9c;line-height:1.4">A flat average during recomposition is expected \u2014 fat lost and muscle gained cancel out. Waist tape and photos are the tiebreaker.</div>';
  }
  el.innerHTML=h;
}
// Measured maintenance from intake vs weight change. Hidden until it can be trusted.
function dsGoalLineHtml(target){
  var m=GOAL_MODES[dsGoalMode()];
  return '<div style="margin-top:6px;color:'+m.col+';line-height:1.45">Goal: <b>'+m.label+'</b> ('+(m.off===0?'at maintenance':(m.off>0?'+'+m.off:'\u2212'+Math.abs(m.off))+' kcal')+'). Today\'s target: <b>'+target+'</b>. Change it in Settings \u2192 Nutrition.</div>';
}
function dsUsedMaintHtml(r){
  var u=dsUsedMaint(r), f=u.f;
  if(!f) return '<div style="margin-top:6px;color:#8b8b9c;line-height:1.45">Add your height and age in Settings \u2192 Nutrition \u2192 Steps & body, and log steps, to sanity-check this against your size and activity.</div>';
  var why=u.how==='blend'?'averaged with the size/steps estimate while the windows settle'
         :(u.how==='clamped'?'held within 300 kcal of the size/steps estimate':'measured number, consistent with your size and steps');
  return '<div style="margin-top:6px;padding:6px 8px;border:1px solid #a78bfa40;border-radius:8px;line-height:1.5">'
    +'<div><b style="color:#a78bfa">Used for targets: '+u.tdee+' kcal</b> <span style="color:#8b8b9c">('+why+')</span></div>'
    +'<div style="color:#8b8b9c;font-size:11px">Size/activity estimate: '+f.tdee+' kcal = BMR '+f.bmr+' \u00d7 '+f.pal+' ('
    +(f.stepsLogged?f.steps.toLocaleString()+' steps/day avg, '+f.stepDays+' days logged':'no steps logged \u2014 assuming 5,000/day')+')'
    +' + training & rides '+f.trainKcal+' kcal/day (~'+f.trainMin+' min/day logged, 14-day avg)</div></div>';
}
function renderTdeePanel(){
  var el=document.getElementById("dash-tdee"); if(!el) return;
  _renderTdeePanelFull(); var full=el.innerHTML;
  var r=measuredTDEE(), target=calGoalForKey(todayKey()), m=GOAL_MODES[dsGoalMode()];
  var head;
  if(!r.ok){ head='<div style="color:#8b8b9c;line-height:1.45">Not enough data yet for a maintenance number.</div>'; }
  else { var u=dsUsedMaint(r); head='<div style="font-size:15px;line-height:1.5">Maintenance <b style="color:#a78bfa">\u2248'+u.tdee+' kcal</b></div>'
    +'<div style="line-height:1.5;color:'+m.col+'">'+m.label+' \u00b7 today\'s target <b>'+target+'</b></div>'; }
  el.innerHTML=head+'<details style="margin-top:8px"><summary style="font-size:11px;color:#8b8b9c;cursor:pointer">How this is worked out</summary><div style="margin-top:6px">'+full+'</div></details>';
}
function _renderTdeePanelFull(){
  var el=document.getElementById("dash-tdee"); if(!el) return;
  var r=measuredTDEE();
  if(!r.ok){
    var h0='<div style="color:#8b8b9c;line-height:1.45">Measured maintenance appears here once there is enough data \u2014 '+r.reason+'.</div>';
    if(r.all&&r.all.length) h0+=tdeeDayListHtml(r,true);
    el.innerHTML=h0; return;
  }
  var target=calGoalForKey(todayKey()), gap=r.tdee-target;
  var spread=Math.abs(r.tdee-r.tdeeMean);
  var rangeTxt=r.tdeeLo+'\u2013'+r.tdeeHi+' kcal';
  var trendTxt='Across '+r.span+' days and '+r.nWeights+' weigh-ins you trended '
   +(r.lbChange<0?'down ':(r.lbChange>0?'up ':'flat at '))+Math.abs(r.lbPerWeek).toFixed(2)+' lbs/week.';
  if(r.settling){
    // Window lengths disagree: a water/glycogen swing is sitting inside some of
    // them. Show the carried-forward estimate as a range, not a confident number.
    var chk=r.checks.filter(function(c){return c.ok;}).map(function(c){return c.days+'-day: '+c.tdee;}).join(' · ');
    var hs='<div><b style="color:#fbbf24;font-size:15px">Settling — likely '+r.spreadLo+'–'+r.spreadHi+' kcal</b></div>'
     +(r.smoothed?'<div style="color:#888;margin-top:3px;line-height:1.45">Smoothed estimate: <b>≈'+r.tdee+' kcal</b>. Every calorie target in the app is built from this one number; it moves slowly on purpose.</div>':'')
     +'<div style="color:#888;margin-top:3px;line-height:1.45">Different window lengths disagree ('+chk+'). That almost always means a few pounds of water came on or off inside the shorter windows and are being read as fat. '+trendTxt+'</div>'
     +'<div style="margin-top:6px;color:#8b8b9c;line-height:1.45">Judge by the 7-day average for now. This tightens as the swing ages out of the windows.</div>';
    hs+=dsUsedMaintHtml(r);
    hs+=dsGoalLineHtml(target);
    if(r.anchored) hs+='<div style="margin-top:6px;color:#888;line-height:1.45">Held within \u00b1'+TDEE_ANCHOR_BAND+' kcal of the last reliable reading ('+r.anchored+' kcal, '+(r.anchorAge===0?'today':r.anchorAge+' days ago')+') while this settles.</div>';
    hs+=tdeeDayListHtml(r,false);
    el.innerHTML=hs; return;
  }
  if(!r.reliable){
    // Weigh-in noise is too large for this window to pin maintenance down. Say so
    // rather than show one confident-looking (and probably wrong) number.
    var hu='<div><b style="color:#888;font-size:15px">Not enough signal yet</b> <span style="color:#8b8b9c">for a maintenance number</span></div>'
     +'<div style="color:#888;margin-top:3px;line-height:1.45">Median of '+r.nIntake+' complete logged days is '+r.medIntake+' kcal. '+trendTxt
     +' Day-to-day scale swings are large enough that the data fits anything from '+rangeTxt+' (about \u00b1'+r.halfWidth+').</div>'
     +'<div style="margin-top:6px;color:#8b8b9c;line-height:1.45">This usually tightens up on its own as more steady weigh-ins accumulate. Until then, keep eating to plan and judge by the 7-day average rather than this card.</div>';
    hu+=dsUsedMaintHtml(r);
    hu+=tdeeDayListHtml(r,false);
    hu+='<div style="margin-top:6px;color:#8b8b9c;line-height:1.4">Slope is a robust (Theil-Sen) fit, so one bloated morning will not move it much. A direction, not a dose.</div>';
    el.innerHTML=hu; return;
  }
  var _u=dsUsedMaint(r), _gap=_u.f?(_u.f.tdee-r.tdee):0;
  var h='<div><b style="color:#a78bfa;font-size:15px">\u2248'+_u.tdee+' kcal</b> <span style="color:#888">maintenance \u2014 what your targets use</span></div>'
   +'<div style="color:#ccc;margin-top:4px;line-height:1.5">Your logs say <b>\u2248'+r.tdee+'</b> <span style="color:#8b8b9c;font-size:11px">(likely '+rangeTxt+')</span>'
   +(_u.f?' \u00b7 your size &amp; activity say <b>\u2248'+_u.f.tdee+'</b>':'')+'</div>'
   +(_u.f&&_gap>250?'<div style="color:#fbbf24;margin-top:3px;line-height:1.45">Logs run '+_gap+' kcal under the size/activity estimate. That gap is usually unweighed food (oil, portions) rather than a slow metabolism \u2014 weighing food for 2\u20133 weeks closes it, and the logged number will rise to meet the truth.</div>':'')
   +(_u.f&&_gap<-250?'<div style="color:#fbbf24;margin-top:3px;line-height:1.45">Logs run '+(-_gap)+' kcal over the size/activity estimate \u2014 you may be more active than your steps show, or some days are over-logged.</div>':'')
   +'<div style="color:#888;margin-top:3px;line-height:1.45">Median of '+r.nIntake+' complete logged days is '+r.medIntake+' kcal'
   +(r.nPartial?(', with '+r.nPartial+' partial '+(r.nPartial===1?'day':'days')+' set aside'):'')
   +'. '+trendTxt+'</div>';
  // When mean and median disagree, the spread is itself the finding.
  h+='<div style="color:#8b8b9c;margin-top:4px;line-height:1.45">Mean-based estimate: '+r.tdeeMean+' kcal'
   +(spread>=100?' \u2014 a '+Math.round(spread)+' kcal gap, which means a few low days are still skewing the average. Trust the median.'
                :' \u2014 within '+Math.round(spread)+' kcal of the median, so the logging looks consistent.')+'</div>';
  h+=dsUsedMaintHtml(r);
  h+=dsGoalLineHtml(target);
  if(r.tdee<1900) h+='<div style="margin-top:6px;color:#fb923c;line-height:1.45">This lands below a plausible resting rate for your size, which usually means calories are going unlogged rather than unburned \u2014 cooking oil and estimated dinner portions are the usual pair.</div>';
  h+=tdeeDayListHtml(r,false);
  if(r.smoothed&&Math.abs(r.rawTdee-r.tdee)>=50) h+='<div style="margin-top:4px;color:#8b8b9c;line-height:1.45">Latest window alone says '+r.rawTdee+' kcal; the smoothed number drifts toward it gradually so short water swings don\'t whipsaw your targets.</div>';
  h+='<div style="margin-top:6px;color:#8b8b9c;line-height:1.4">An estimate built on the 3500 kcal/lb convention and on how completely intake got logged. A direction, not a dose.</div>';
  el.innerHTML=h;
}
// ── EXPORT: calories vs weight by day ───────────────────────────────────
// One row per day that has either logged food or a weigh-in, oldest first, so a
// suspicious maintenance number can be audited outside the app.
function calWeightRows(){
  var keys=Object.keys(appData).filter(function(k){
    var d=appData[k]; if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
    var hasFood=d.foods&&d.foods.some(function(f){return (+f.cal||0)>0;});
    var w=parseFloat(d.weight);
    return hasFood||(isFinite(w)&&w>0);
  }).sort();
  return keys.map(function(k){
    var d=appData[k], foods=d.foods||[];
    var cal=Math.round(foods.reduce(function(a,f){return a+(+f.cal||0);},0));
    var pro=Math.round(foods.reduce(function(a,f){return a+(+f.protein||0);},0));
    var w=parseFloat(d.weight); w=(isFinite(w)&&w>0)?w:null;
    var avg=weightAvgWindow(7,k);
    var complete=cal>0&&cal>=tdeeDayFloor(k);
    return {date:k, cal:cal||'', protein:pro||'', goal:calGoalForKey(k)||'',
            items:foods.length, complete:cal>0?(complete?'yes':'partial'):'',
            weight:w==null?'':w, avg7:avg?(Math.round(avg.avg*10)/10):''};
  });
}
function calWeightCsv(){
  var rows=calWeightRows();
  var head=['date','calories','protein_g','calorie_goal','foods_logged','day_complete','weight_lb','weight_7day_avg_lb'];
  var lines=[head.join(',')];
  rows.forEach(function(r){
    lines.push([r.date,r.cal,r.protein,r.goal,r.items,r.complete,r.weight,r.avg7].join(','));
  });
  return {text:lines.join('\n'), n:rows.length};
}
function exportCalWeight(){
  var c=calWeightCsv();
  if(!c.n){ toast('Nothing to export yet — log some food or a weigh-in first'); return; }
  try{
    var blob=new Blob([c.text],{type:'text/csv'});
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download='calories-vs-weight-'+todayKey()+'.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('Exported '+c.n+' days');
  }catch(e){ toast('Could not download — try Copy instead'); }
}
function copyCalWeight(){
  var c=calWeightCsv();
  if(!c.n){ toast('Nothing to copy yet — log some food or a weigh-in first'); return; }
  try{
    navigator.clipboard.writeText(c.text).then(function(){ toast('Copied '+c.n+' days'); },
      function(){ toast('Could not copy — try Export instead'); });
  }catch(e){ toast('Could not copy — try Export instead'); }
}

// ── EXPORT: full strength log (Progressive Overload history) ─────────────
// One row per exercise per day, oldest first, with the muscle map so weekly
// volume per muscle can be analysed outside the app.
function overloadCsv(){
  var rows=[];
  Object.keys(appData).filter(function(k){return /^\d{4}-\d{2}-\d{2}$/.test(k);}).sort().forEach(function(k){
    (appData[k].exercises||[]).forEach(function(e){
      if(!e||!e.id||String(e.id).indexOf('sess_')!==0) return;
      if(!e.sets&&!e.reps&&!e.load) return;
      var id=String(e.id).slice(5);
      var mv=(DS_MV[id])?Object.keys(DS_MV[id]).map(function(m){return m+':'+DS_MV[id][m];}).join(';'):'';
      rows.push([k,id,e.name||id.replace(/-/g,' '),e.load||'',e.reps!=null?e.reps:'',e.sets!=null?e.sets:'',e.rir!=null?e.rir:'',mv]);
    });
  });
  var esc=function(v){v=String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
  var lines=['date,exercise_id,exercise,band_lb,reps,sets,rir,muscles'];
  rows.forEach(function(r){lines.push(r.map(esc).join(','));});
  return {text:lines.join('\n'), n:rows.length};
}
function exportOverload(){
  var c=overloadCsv();
  if(!c.n){ toast('No strength sets logged yet'); return; }
  try{
    var blob=new Blob([c.text],{type:'text/csv'});
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download='strength-log-'+todayKey()+'.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('Exported '+c.n+' exercise entries');
  }catch(e){ toast('Could not download — try Copy instead'); }
}
function copyOverload(){
  var c=overloadCsv();
  if(!c.n){ toast('No strength sets logged yet'); return; }
  try{ navigator.clipboard.writeText(c.text).then(function(){toast('Copied '+c.n+' entries');},function(){toast('Could not copy — try Download');}); }
  catch(e){ toast('Could not copy — try Download'); }
}
// Collapsible day-by-day intake so a suspicious average can actually be audited.
var TDEE_LIST_OPEN=false;
function tdeeToggleList(){ TDEE_LIST_OPEN=!TDEE_LIST_OPEN; renderTdeePanel(); }
function tdeeDayListHtml(r,forceCount){
  var all=r.all||[]; if(!all.length) return '';
  var h='<div onclick="tdeeToggleList()" style="margin-top:8px;font-size:11px;color:#6fcf97;cursor:pointer">'
   +(TDEE_LIST_OPEN?'\u25B4 Hide':'\u25BE Show')+' the '+all.length+' logged days</div>';
  if(!TDEE_LIST_OPEN) return h;
  h+='<div style="margin-top:6px;max-height:260px;overflow-y:auto">';
  all.forEach(function(d){
    var col=d.complete?'#9a9d8c':'#fb923c';
    h+='<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #1f1f1f;font-size:11px">'
     +'<span style="color:#8b8b9c">'+d.key.slice(5)+'</span>'
     +'<span style="color:'+col+';text-align:right">'+d.cal+' kcal <span style="color:#8b8b9c">/ '+d.goal+'</span>'
     +(d.complete?'':' \u00b7 partial')
     +'<br>'+dsProteinDayTag(d.protein)+'</span></div>';
  });
  h+='</div>';
  if(r.nPartial) h+='<div style="margin-top:6px;font-size:11px;color:#8b8b9c;line-height:1.4">Days marked partial fell under 60% of their own target and were left out of the median \u2014 an abandoned log is missing data, not a fasting day.</div>';
  return h;
}
// Scores one day's protein against the target and its band, so a near miss reads
// as a near miss rather than silently passing or silently failing.
function dsProteinDayTag(p){
  if(p==null) return '';
  var goal=GOALS.protein;
  if(p>=goal) return '<span style="font-size:11px;color:#6fcf97">'+p+'g protein \u2713</span>';
  if(p>=goal-PROTEIN_BAND) return '<span style="font-size:11px;color:#fbbf24">'+p+'g protein \u00b7 '+(goal-p)+'g short</span>';
  return '<span style="font-size:11px;color:#8b8b9c">'+p+'g protein <span style="color:#8b8b9c">/ '+goal+'</span></span>';
}
// Surfaces the joint log only when there is something in it.
function renderPainSummary(){
  var el=document.getElementById("dash-pain"); if(!el) return;
  var rp=dsPainReport(90), sites=Object.keys(rp);
  if(!sites.length){ el.innerHTML=''; el.style.display='none'; return; }
  el.style.display='block';
  sites.sort(function(a,b){return rp[b].n-rp[a].n;});
  var h='<div class="card-h" style="margin-bottom:8px">\u26A0 Joint Log \u00b7 last 90 days</div>';
  sites.slice(0,6).forEach(function(site){
    var r=rp[site], col=r.max>=3?'#ff6b6b':(r.max===2?'#fbbf24':'#9a9d8c');
    var top=Object.keys(r.moves).sort(function(a,b){return r.moves[b]-r.moves[a];})[0];
    h+='<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid #222;font-size:12px">'
     +'<span style="color:'+col+';font-weight:600">'+site+'</span>'
     +'<span style="color:#8b8b9c;text-align:right">'+r.n+'\u00d7 \u00b7 worst '+DS_PAIN_LVL[r.max]+'<br><span style="font-size:11px">most often: '+dsMoveName(top)+'</span></span></div>';
  });
  h+='<button onclick="dsCopyPainReport()" style="margin-top:10px;width:100%;background:none;border:1px solid #3a3a3a;color:#aaa;border-radius:9px;padding:9px;font-size:12px;cursor:pointer">Copy full log for a PT visit</button>';
  el.innerHTML=h;
}

// ── STRENGTH TREND (per-lift load/reps history) ──────────────────────────
// dsEncodeSets packs a logged exercise's sets into slash/pipe-delimited
// strings on the day's exercise record; this reverses that so history can be
// walked across days instead of only ever reading "today".
function dsDecodeSets(ex){
  if(!ex) return [];
  var reps=(ex.reps!=null?String(ex.reps):'').split('/');
  var loadsRaw=(ex.load!=null?String(ex.load):'');
  var loadDelim = loadsRaw.indexOf('|')>=0 ? '|' : (loadsRaw.indexOf('/')>=0 ? '/' : null);
  var loads=loadDelim ? loadsRaw.split(loadDelim) : reps.map(function(){return loadsRaw;});
  var rirs=(ex.rir!=null?String(ex.rir):'').split('/');
  var n=Math.max(reps.length,1);
  var out=[];
  for(var i=0;i<n;i++){
    out.push({reps:parseFloat(reps[i]), load:(loads[i]||'').trim(), rir:(rirs[i]!==''&&rirs[i]!=null)?parseFloat(rirs[i]):null});
  }
  return out;
}
// Pulls the first number out of a load string like "45 lb" or "band 40-50" —
// good enough to trend since load fields are entered as plain numbers here.
function dsParseLoadNum(s){
  if(!s) return null;
  var m=String(s).match(/[\d.]+/);
  return m ? parseFloat(m[0]) : null;
}
// ── STRENGTH TREND: reps at the same band ────────────────────────────────
// Bands don't move in small steps, so "heaviest load this session vs last" says
// "holding steady" for weeks while the reps climb. The real signal is reps at the
// SAME band: 30 lb x 15 beats 30 lb x 12. Each session is compared with the most
// recent earlier session of the same exercise AND variant at the same band.
// Moving up a band is its own event, not a regression.
// Normalizes what was typed in the load box so "30 lb", "30lbs" and "30" match,
// stacked tubes ("30+20") total 50, and named bands ("Green") still group.
// An empty load box = bodyweight, so push-ups trend too.
function dsLoadKey(s){
  var t=String(s==null?'':s).toLowerCase().replace(/(\d)\s*(lbs?|pounds?)\b/g,'$1').replace(/\s+/g,'');
  return t||'bw';
}
function dsLoadTotal(key){
  if(key==='bw') return 0;
  if(/^[\d.]+(\+[\d.]+)*$/.test(key)) return key.split('+').reduce(function(a,x){return a+parseFloat(x);},0);
  return dsParseLoadNum(key);
}
function dsLoadLabel(key){
  if(key==='bw') return 'bodyweight';
  if(/^[\d.]+(\+[\d.]+)*$/.test(key)) return key.replace(/\+/g,' + ')+' lb'+(key.indexOf('+')>=0?' ('+dsLoadTotal(key)+')':'');
  return key;
}
function strengthTrendData(){
  var byKey={};
  Object.keys(appData).filter(function(k){return /^\d{4}-\d{2}-\d{2}$/.test(k);}).sort().forEach(function(k){
    var d=appData[k]; if(!d||!d.exercises) return;
    d.exercises.forEach(function(ex){
      if(!ex.id||(ex.id.indexOf('sess_')!==0 && ex.id.indexOf('sheet_')!==0)) return;
      var sets=dsDecodeSets(ex).filter(function(s){return isFinite(s.reps)&&s.reps>0;});
      if(!sets.length) return;
      // Group this session's sets by band.
      var groups={};
      sets.forEach(function(s){
        var key=dsLoadKey(s.load);
        var g=groups[key]||(groups[key]={key:key,best:0,total:0,n:0,rirs:[]});
        g.best=Math.max(g.best,s.reps); g.total+=s.reps; g.n++;
        if(s.rir!=null&&!isNaN(s.rir)) g.rirs.push(s.rir);
      });
      // The session's working band = heaviest one used (by total lb); if none are
      // numeric, the band with the most sets.
      var top=null;
      Object.keys(groups).forEach(function(key){
        var g=groups[key]; g.lb=dsLoadTotal(key);
        if(!top) { top=g; return; }
        var a=g.lb, b=top.lb;
        if(a!=null&&b!=null){ if(a>b||(a===b&&g.n>top.n)) top=g; }
        else if(a!=null&&b==null) top=g;
        else if(a==null&&b==null&&g.n>top.n) top=g;
      });
      if(!top) return;
      var name=(ex.name||'').replace(/\s*·.*$/,'');
      var gk=ex.id+'|'+name.toLowerCase();
      if(!byKey[gk]) byKey[gk]={id:ex.id,name:name,history:[]};
      var avgRir=top.rirs.length?top.rirs.reduce(function(a,b){return a+b;},0)/top.rirs.length:null;
      byKey[gk].history.push({date:k,band:top.key,lb:top.lb,best:top.best,total:top.total,sets:top.n,rir:avgRir});
    });
  });
  var list=Object.keys(byKey).map(function(k){return byKey[k];}).filter(function(x){return x.history.length>=2;});
  list.forEach(function(x){ x.cmp=strengthCompare(x.history); });
  list.sort(function(a,b){
    var la=a.history[a.history.length-1].date, lb=b.history[b.history.length-1].date;
    return la<lb?1:(la>lb?-1:0);
  });
  return list;
}
// Latest session vs the most recent earlier session at the same band.
function strengthCompare(hist){
  var cur=hist[hist.length-1], prev=hist[hist.length-2];
  var same=null;
  for(var i=hist.length-2;i>=0;i--){ if(hist[i].band===cur.band){ same=hist[i]; break; } }
  if(prev.band!==cur.band && prev.lb!=null && cur.lb!=null && cur.lb!==prev.lb){
    return {kind:cur.lb>prev.lb?'bandup':'banddown', cur:cur, prev:prev, same:same};
  }
  if(!same) return {kind:'newband', cur:cur, prev:prev};
  var d=cur.best-same.best, dt=cur.total-same.total;
  return {kind:d>0?'up':(d<0?'down':(dt>0?'upvol':(dt<0?'downvol':'flat'))), cur:cur, same:same, d:d, dt:dt};
}
var STRENGTH_TREND_SHOW=5;
function _stDate(k){ try{ return keyToDate(k).toLocaleDateString('en-US',{month:'short',day:'numeric'}); }catch(e){ ftCaught(e,'_stDate'); return k; } }
function renderStrengthTrend(){
  var el=document.getElementById("dash-strength-trend"); if(!el) return;
  var list=strengthTrendData();
  if(!list.length){ el.innerHTML='<span style="color:#8b8b9c">Log a couple of sessions of the same exercise (enter the band in the load box) and reps at each band will trend here.</span>'; return; }
  var h='';
  list.slice(0,STRENGTH_TREND_SHOW).forEach(function(x){
    var c=x.cmp, cur=c.cur, col='#888', arrow='→', note='';
    var bandTxt=dsLoadLabel(cur.band);
    if(c.kind==='up'){ col='#6fcf97'; arrow='▲'; note='+'+c.d+' rep'+(c.d===1?'':'s')+' at '+bandTxt+' vs '+_stDate(c.same.date)+' ('+c.same.best+')'; }
    else if(c.kind==='upvol'){ col='#6fcf97'; arrow='▲'; note='same top set, +'+c.dt+' total reps at '+bandTxt+' vs '+_stDate(c.same.date); }
    else if(c.kind==='down'){ col='#fb923c'; arrow='▼'; note=c.d+' rep'+(c.d===-1?'':'s')+' at '+bandTxt+' vs '+_stDate(c.same.date)+' ('+c.same.best+') — check sleep, fatigue or rest time before calling it regression'; }
    else if(c.kind==='downvol'){ col='#fbbf24'; arrow='→'; note='same top set, '+c.dt+' total reps at '+bandTxt+' vs '+_stDate(c.same.date); }
    else if(c.kind==='flat'){ note='matched '+_stDate(c.same.date)+' at '+bandTxt+' — beat it by one rep next time'; }
    else if(c.kind==='bandup'){ col='#a78bfa'; arrow='⬆'; note='moved up from '+dsLoadLabel(c.prev.band)+' ('+c.prev.best+' reps)'+(c.same?' — last time at this band: '+c.same.best+' reps ('+_stDate(c.same.date)+')':' — first session at this band, this is the new baseline'); }
    else if(c.kind==='banddown'){ col='#fbbf24'; arrow='⬇'; note='lighter than last time ('+dsLoadLabel(c.prev.band)+')'+(c.same?' — vs '+c.same.best+' reps here on '+_stDate(c.same.date):''); }
    else { note='first session at '+bandTxt+' — new baseline'; }
    h+='<div style="padding:6px 0;border-bottom:1px solid #222">'
      +'<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px">'
      +'<span style="color:#ccc;font-weight:600">'+escH(x.name)+'</span>'
      +'<span style="color:'+col+';white-space:nowrap">'+arrow+' '+escH(bandTxt)+' × '+cur.best+'</span></div>';
    if(note) h+='<div style="font-size:11px;color:#8b8b9c;margin-top:2px;line-height:1.4">'+escH(note)+'</div>';
    if(cur.rir!=null) h+='<div style="font-size:11px;color:#8b8b9c;margin-top:2px">'+cur.sets+' set'+(cur.sets===1?'':'s')+(cur.band==='bw'?'':' at this band')+' · effort: '+dsRirLabel(cur.rir)+'</div>';
    h+='</div>';
  });
  el.innerHTML=h;
}

// ── PROTEIN STREAK ────────────────────────────────────────────────────────
// Reuses the same near-miss band as the daily protein tag (dsProteinDayTag)
// so a 168g day doesn't snap the streak to zero over a target that was never
// meant to be a hard cliff edge.
function proteinStreak(){
  var streak=0, d=new Date(), todK=todayKey();
  var todayDay=appData[todK];
  var todayLogged = todayDay&&todayDay.foods&&todayDay.foods.length &&
    todayDay.foods.reduce(function(a,f){return a+(+f.protein||0);},0) >= (GOALS.protein-PROTEIN_BAND);
  if(!todayLogged) d.setDate(d.getDate()-1);
  for(var guard=0; guard<400; guard++){
    var k=localDateKey(d), day=appData[k];
    if(!day||!day.foods||!day.foods.length) break;
    var pro=day.foods.reduce(function(a,f){return a+(+f.protein||0);},0);
    if(pro < (GOALS.protein-PROTEIN_BAND)) break;
    streak++; d.setDate(d.getDate()-1);
  }
  return streak;
}
function renderProteinStreak(){
  var el=document.getElementById("dash-protein-streak"); if(!el) return;
  var st=proteinStreak();
  if(!st){ el.innerHTML='<span style="color:#8b8b9c">Hit '+(GOALS.protein-PROTEIN_BAND)+'g\u2009+ protein today to start a streak.</span>'; return; }
  el.innerHTML='<span style="font-size:22px">\ud83d\udd25</span> <b style="color:#fb923c;font-size:18px">'+st+'</b> <span style="color:#888">day'+(st===1?'':'s')+' at or within '+PROTEIN_BAND+'g of target</span>';
}

// ── RECOVERY CHECK ────────────────────────────────────────────────────────
// A simple composite, not a device-measured readiness score: it flags the two
// patterns that actually precede burnout in this program — RIR sliding down
// across sessions (working sets are getting harder for the same target) and
// too many consecutive training days without the rest/active-recovery days
// the split already calls for.
// A day counts as "training" only if it has a real lift/ride logged. Two
// separate things need excluding, not just type:"yoga":
//   1. The condensed "Yoga (N min)" entries (type:"yoga") from the quick-log
//      button and the Wednesday-flow toggle.
//   2. The GUIDED yoga flow and general mobility library, which log each pose
//      individually through the same generic session engine as a real lift —
//      so a pure Cat-Cow/Warrior I/Savasana day comes through as ordinary
//      type:"session" entries and was still being read as a training day.
//      These are identifiable by id prefix: wed-flow-* (the guided flow) and
//      y-* (the standalone pose library) — confirmed against David's actual
//      logged data, where whole pose-flow-only days (e.g. all Cat-Cow/Bird
//      Dog/Warrior/Savasana, no lift) were being counted as training.
//      wed-rotslam and similar real Wednesday band exercises are NOT covered
//      by this prefix (only wed-flow-*), so they still count correctly.
// Name-keyed on purpose, not id/type. Once any exercise round-trips through
// the Google Sheet sync, rowToDay rebuilds its id as "sheet_n_<name>" and its
// type defaults to "logged" unless Code.gs specifically tagged it (only
// cardio/yoga get a tag at all — the guided-flow and mobility pose library
// entries are plain type:"session" and never get one). Since almost all real
// data has synced through the sheet at least once by the time anyone looks at
// it, id-prefix and type checks silently stopped working — verified against
// David's actual exported data, where an entire pure-yoga day ("Yoga (15
// min)" and nothing else) was still being counted as training. Name is the
// one field that survives the round trip unchanged, so it's the only thing
// this checks against.
// NOTE: this list is a snapshot of the wed-flow-*/y-* pose libraries' names as
// of v179. If new poses are added to either library later, their names need
// adding here too — there's no way to derive this dynamically once identity
// only survives as a name string.
var DS_RECOVERY_NAME_SET=(function(){
  var names=[
    "seated centering breath","cat-cow — breath-led","bird dog — slow flow","child's pose — side reaches",
    "downward dog — pedal out","dragon — low lunge","warrior i","warrior ii","reverse warrior","warrior iii",
    "triangle pose","cobra — gentle backbend","standing forward fold","sleeping swan","caterpillar — seated fold",
    "supine twist","slow bridge rolls","legs up the wall","savasana","extended flow — hip + shoulder cars",
    "supine knee hugs","sleeping swan (yin pigeon)","dragon (low lunge)","caterpillar","deep resting squat",
    "side lunge","t-spine twist","dancer's bridge","tailor's pose"
  ];
  var set={}; names.forEach(function(n){set[n]=true;}); return set;
})();
function dsIsYogaOrRecoveryItem(ex){
  if(!ex) return false;
  var nm=String(ex.name||"").trim();
  if(DS_RECOVERY_NAME_SET[nm.toLowerCase()]) return true;
  // Condensed quick-log entries: "Yoga (15 min)", "Wednesday Yoga Flow (20-25 min)".
  if(/^yoga\s*\(\d+/i.test(nm)) return true;
  if(/^wednesday yoga flow/i.test(nm)) return true;
  // A plain daily walk was deliberately added across every day, including
  // rest days, as low-impact movement — not training load. Anchored to the
  // start of the name so it never matches a real exercise that happens to
  // contain the word "walk" (Banded Lateral Walk, Backward Walking are real
  // training and must NOT be excluded). "Rucked Walk" (weighted) starts with
  // "Rucked", so it's unaffected and still counts, same as a bike ride.
  if(/^walk\b/i.test(nm)) return true;
  if(/^recovery walk$/i.test(nm)) return true;
  // Belt-and-suspenders: still correct for same-day, not-yet-synced entries.
  if(ex.type==="yoga") return true;
  var id=String(ex.id||"");
  if(id.indexOf("sess_wed-flow-")===0) return true;
  if(id.indexOf("sess_y-")===0) return true;
  return false;
}
function dsHasNonYogaTraining(day){
  return !!(day && day.exercises && day.exercises.some(function(e){ return !dsIsYogaOrRecoveryItem(e); }));
}
// Walks back from today over consecutive training days and returns what got counted
// on each day — a wrong count is worse than no count if it can't be checked.
function dsConsecutiveTrainingDetail(){
  var out=[], d=new Date(), todK=todayKey();
  var cursor=new Date(d);
  if(!dsHasNonYogaTraining(appData[todK])) cursor.setDate(cursor.getDate()-1);
  for(var guard=0; guard<30; guard++){
    var k=localDateKey(cursor), day=appData[k];
    if(!dsHasNonYogaTraining(day)) break;
    var names=day.exercises.filter(function(e){return !dsIsYogaOrRecoveryItem(e);}).map(function(e){return e.name||e.id;});
    out.push({date:k,names:names});
    cursor.setDate(cursor.getDate()-1);
  }
  return out;
}
function dsRirFatigueTrend(){
  // Pull avg RIR per day (across all logged sets that day), most recent first.
  var days=Object.keys(appData).sort().reverse();
  var vals=[];
  for(var i=0;i<days.length&&vals.length<6;i++){
    var d=appData[days[i]]; if(!d||!d.exercises) continue;
    var rirs=[];
    var _anc='sess_'+(dsAnchorExerciseId(days[i])||''); // v536: the weekly true-failure anchor set is 0 RIR on purpose
    d.exercises.forEach(function(ex){
      if(!ex.id||(ex.id.indexOf('sess_')!==0 && ex.id.indexOf('sheet_')!==0)) return;
      if(ex.id===_anc) return;
      dsDecodeSets(ex).forEach(function(s){ if(s.rir!=null&&!isNaN(s.rir)) rirs.push(s.rir); });
    });
    if(rirs.length) vals.push(rirs.reduce(function(a,b){return a+b;},0)/rirs.length);
  }
  if(vals.length<4) return null;
  var recent=vals.slice(0,3), older=vals.slice(3,6);
  if(!older.length) return null;
  var mean=function(a){return a.reduce(function(x,y){return x+y;},0)/a.length;};
  return mean(recent)-mean(older); // negative = getting harder (fatigue climbing)
}
var RECOVERY_LIST_OPEN=false;
function dsToggleRecoveryList(){ RECOVERY_LIST_OPEN=!RECOVERY_LIST_OPEN; renderRecoveryFlag(); }
// v286: Readiness — combines training-pattern signals (consecutive days, RIR drift)
// with recovery inputs already logged on the Log tab (sleep hours/quality,
// energy, resting HR) into one Push / Hold / Deload verdict. Each signal is
// weighted: 2 = strong, 1 = moderate. Score 0 = push, 1–2 = hold, 3+ = deload.
function dsDayRhr(w){
  if(!w) return null;
  if(w.rhrLog&&w.rhrLog.length){ var v=w.rhrLog.map(function(r){return parseFloat(r.v);}).filter(function(x){return !isNaN(x);}); if(v.length) return v.reduce(function(a,b){return a+b;},0)/v.length; }
  return (w.restingHR!=null&&!isNaN(w.restingHR))?w.restingHR:null;
}
var DS_READY_THIN=[];
function dsReadinessSignals(){
  // v535: only count readings from the last 7 calendar days (RHR baseline: the 21 days before
  // that). Before, "last 3 logged nights" could reach back weeks if logging was sparse.
  var now=new Date(), d7=localDateKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-6)),
      d28=localDateKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-27));
  var keys=Object.keys(appData).filter(function(k){return /^\d{4}-\d{2}-\d{2}$/.test(k)&&k<=todayKey()&&k>=d28;}).sort().reverse();
  var recent=keys.filter(function(k){return k>=d7;}), older=keys.filter(function(k){return k<d7;});
  var vals=function(fn,ks,n){ var out=[]; for(var i=0;i<ks.length&&out.length<n;i++){ var v=fn((appData[ks[i]]||{}).wellness||{}); if(v!=null&&v>0) out.push(v); } return out; };
  var pick=function(fn,n){ var v=vals(fn,recent,n); return v.length>=3?v:[]; }; // need 3+ in the last 7 days
  DS_READY_THIN=[];
  var mean=function(x){return x.length?x.reduce(function(a,b){return a+b;},0)/x.length:null;};
  var sig=[];
  var hrs=mean(pick(function(w){return w.sleepHours||null;},3)); if(hrs==null) DS_READY_THIN.push('sleep');
  if(hrs!=null&&hrs<6.5) sig.push({w:1,col:'#fbbf24',txt:'Sleep has averaged '+hrs.toFixed(1)+' h over your last 3 logged nights this week \u2014 recovery capacity drops below ~7 h.'});
  var sq=mean(pick(function(w){return w.sleepQ||null;},3));
  if(sq!=null&&sq<=2.5) sig.push({w:1,col:'#fbbf24',txt:'Sleep quality is averaging '+sq.toFixed(1)+'/5 recently.'});
  var en=mean(pick(function(w){return w.energy||null;},3)); if(en==null) DS_READY_THIN.push('energy');
  if(en!=null&&en<=2.5) sig.push({w:1,col:'#fbbf24',txt:'Energy ratings are averaging '+en.toFixed(1)+'/5 over the last 3 logged days.'});
  var rRecent=vals(dsDayRhr,recent,3), rBase=vals(dsDayRhr,older,14);
  if(!(rRecent.length>=2&&rBase.length>=5)) DS_READY_THIN.push('resting HR');
  if(rRecent.length>=2&&rBase.length>=5){ var d=mean(rRecent)-mean(rBase); if(d>=5) sig.push({w:1,col:'#fbbf24',txt:'Resting HR is up '+d.toFixed(0)+' bpm vs. your prior 2-week baseline \u2014 one nonspecific signal: fatigue, illness, stress, poor sleep or heat can all raise it.'}); }
  return sig;
}
function renderRecoveryFlag(){
  var el=document.getElementById("dash-recovery"); if(!el) return;
  var detail=dsConsecutiveTrainingDetail();
  var consec=detail.length;
  var rirDelta=dsRirFatigueTrend();
  var flags=[];
  if(consec>=6) flags.push({col:'#ff6b6b',txt:consec+' training days in a row with no rest/active-recovery day \u2014 the split has one built in for a reason.',showList:true});
  if(consec>=6) flags[flags.length-1].w=2;
  if(rirDelta!=null && rirDelta<=-1) flags.push({w:1,col:'#fbbf24',txt:'Average RIR has dropped '+Math.abs(rirDelta).toFixed(1)+' over your last few sessions \u2014 working sets are getting harder for the same target, a common lead-in to burnout.'});
  try{ flags=flags.concat(dsReadinessSignals()); }catch(e){ftCaught(e,'renderRecoveryFlag');}
  var score=flags.reduce(function(s,f){return s+(f.w||1);},0);
  var verdict=score>=3?'deload':(score>=1?'hold':'push');
  var vTxt={push:'Push',hold:'Hold',deload:'Deload'}[verdict];
  var vSub={push:'Recovery looks good \u2014 train as programmed and chase reps.',
            hold:'A warning sign or two \u2014 hit your sets, but don\u2019t chase PRs or go below target RIR.',
            deload:'Several signals stacking up \u2014 a deload week now is cheaper than a forced one later.'}[verdict];
  var deloadOn=dsDeloadActive();
  var head='<div class="rd-verdict"><span class="rd-pill '+verdict+'">'+vTxt+'</span>'
    +((verdict==='deload'&&!deloadOn)?'<button class="rd-btn" onclick="dsSetDeload(true);renderRecoveryFlag()">Start deload week</button>':'')
    +(deloadOn?'<span style="font-size:11px;color:#cfe84f">Deload active</span>':'')+'</div>'
    +'<div style="font-size:12px;color:#b8b8c8;line-height:1.45;margin-bottom:4px">'+vSub+'</div>';
  var thin=DS_READY_THIN.length?'<div style="font-size:11px;color:#8b8b9c;line-height:1.45;margin-top:4px">Not enough recent data for '+DS_READY_THIN.join(', ')+' (needs 3+ readings in the last 7 days), so '+(DS_READY_THIN.length>1?'they weren\u2019t':'it wasn\u2019t')+' counted.</div>':'';
  if(!flags.length){
    el.innerHTML=head+'<div style="font-size:11px;color:#8b8b9c;line-height:1.45">Checks: rest-day pattern, RIR drift, sleep, energy, resting HR. Log sleep/energy/RHR on the Log tab to sharpen this.</div>'+thin;
    return;
  }
  var h=head+flags.map(function(f){return '<div style="color:'+f.col+';padding:4px 0;font-size:12px;line-height:1.4">\u26A0 '+f.txt+'</div>';}).join('');
  if(consec>0){
    h+='<div onclick="dsToggleRecoveryList()" style="margin-top:6px;font-size:11px;color:#6fcf97;cursor:pointer">'
      +(RECOVERY_LIST_OPEN?'\u25B4 Hide':'\u25BE Show')+' what counted on each of those '+consec+' days</div>';
    if(RECOVERY_LIST_OPEN){
      h+='<div style="margin-top:6px;max-height:220px;overflow-y:auto">';
      detail.forEach(function(d){
        h+='<div style="padding:5px 0;border-bottom:1px solid #1f1f1f;font-size:11px">'
          +'<span style="color:#8b8b9c">'+d.date+'</span> '
          +'<span style="color:#aaa">'+(d.names.length?escH(d.names.join(', ')):'(unnamed entry)')+'</span></div>';
      });
      h+='</div><div style="margin-top:6px;font-size:11px;color:#8b8b9c;line-height:1.4">If a day here was meant as rest or pure yoga, whatever\u2019s listed for it is what got logged with a type other than \u201cyoga\u201d \u2014 e.g. active-recovery mobility work logged the same way as a lift.</div>';
    }
  }
  el.innerHTML=h;
}

// Weekly and monthly intake side by side, so drift shows up as a difference
// between the two columns rather than needing to be remembered.
function renderIntakeAverages(){
  var el=document.getElementById("dash-intake-avgs"); if(!el) return;
  var w=intakeAverages(7), m=intakeAverages(30);
  if(!w.n && !m.n){ el.innerHTML='<span style="color:#8b8b9c">Log a few days of food and 7- and 30-day averages will appear here.</span>'; return; }
  function col(a,label){
    if(!a.n) return '<div style="flex:1"><div style="font-size:11px;color:#8b8b9c;letter-spacing:.5px">'+label+'</div><div style="color:#8b8b9c;margin-top:4px">no complete days</div></div>';
    var pcol=a.protein>=GOALS.protein?'#6fcf97':(a.protein>=GOALS.protein*0.85?'#fbbf24':'#fb923c');
    return '<div style="flex:1">'
      +'<div style="font-size:11px;color:#8b8b9c;letter-spacing:.5px">'+label+'</div>'
      +'<div style="margin-top:5px"><b style="color:#fbbf24;font-size:16px">'+a.cal+'</b> <span style="color:#8b8b9c;font-size:11px">kcal avg</span></div>'
      +'<div style="color:#8b8b9c;font-size:11px">median '+a.calMed+'</div>'
      +'<div style="margin-top:6px"><b style="color:'+pcol+';font-size:16px">'+a.protein+'g</b> <span style="color:#8b8b9c;font-size:11px">protein avg</span></div>'
      +'<div style="color:#8b8b9c;font-size:11px">median '+a.proteinMed+'g \u00b7 hit '+a.proHit+'/'+a.n
      +(a.proNear?' <span style="color:#fbbf24">(+'+a.proNear+' within '+a.proBand+'g)</span>':'')+'</div>'
      +'<div style="color:#8b8b9c;font-size:11px;margin-top:4px">'+a.n+' complete'+(a.nPartial?' \u00b7 '+a.nPartial+' partial':'')+'</div>'
      +'</div>';
  }
  var h='<div style="display:flex;gap:14px">'+col(w,'LAST 7 DAYS')+col(m,'LAST 30 DAYS')+'</div>';
  // The comparison between windows is the part worth reading.
  if(w.n>=3 && m.n>=7){
    var dc=w.cal-m.cal, dp=w.protein-m.protein, notes=[];
    if(Math.abs(dc)>=100) notes.push('Calories this week are running '+Math.abs(dc)+' '+(dc>0?'above':'below')+' the monthly average.');
    if(Math.abs(dp)>=10) notes.push('Protein is '+Math.abs(dp)+'g '+(dp>0?'higher':'lower')+' than the month.');
    if(m.protein<GOALS.protein) notes.push('The 30-day protein average sits '+(GOALS.protein-m.protein)+'g under your '+GOALS.protein+'g target \u2014 the single most useful number here to move.');
    if(notes.length) h+='<div style="margin-top:10px;color:#888;line-height:1.45;border-top:1px solid #222;padding-top:8px">'+notes.join(' ')+'</div>';
  }
  el.innerHTML=h;
}
// ── DASHBOARD FOCUS: Weight vs Muscle ───────────────────────────────────
// Muscle focus puts waist and strength first, drops the progress-toward-goal
// lines, and keeps weekly average weight only as a guardrail. Display only:
// no targets or calorie math change when you switch.
var DASH_FOCUS = store.get('ft_dash_focus') || 'muscle';
function dashFocusSet(v){
  DASH_FOCUS=(v==='weight')?'weight':'muscle';
  try{ store.set('ft_dash_focus',DASH_FOCUS); }catch(e){ftCaught(e,'dashFocusSet');}
  renderDashFocus(); renderWeightTargets();
}
function dashDateShift(key,days){
  var d=new Date(key+'T00:00:00'); d.setDate(d.getDate()+days); return localDateKey(d);
}
function muscleCardHtml(){
  var wk=Object.keys(appData).filter(function(k){ return _meas(appData[k]||{},'waist')!=null; }).sort();
  var h='<div class="card-title" style="margin-bottom:8px">Muscle progress</div>';
  if(!wk.length){
    h+='<div style="font-size:12px;color:#9a9d8c;line-height:1.5">No waist measurements yet. Waist is the best simple check that fat is not creeping up while you build.</div>'
     +'<div style="margin-top:8px"><button class="bs" onclick="jumpToMeasure()">Log waist</button></div>';
  } else {
    var last=wk[wk.length-1], cur=_meas(appData[last],'waist');
    var cutoff=dashDateShift(last,-21), prior=null;
    wk.forEach(function(k){ if(k<=cutoff) prior=k; });
    var first=wk[0];
    function delta(fromKey){
      if(!fromKey||fromKey===last) return '';
      var dlt=cur-_meas(appData[fromKey],'waist'), col=dlt<=0?'#6fcf97':'#fbbf24';
      return '<span style="color:'+col+'">'+(dlt>0?'+':'')+dlt.toFixed(1)+' in</span>';
    }
    h+='<div style="display:flex;gap:12px;align-items:baseline"><div class="big-num" style="color:#38bdf8;font-size:32px">'+cur+'</div>'
     +'<div style="font-size:12px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">in waist · '+prettyDate(last)+'</div></div>';
    if(prior) h+='<div style="font-size:12px;color:#9a9d8c;margin-top:4px">'+delta(prior)+' vs '+prettyDate(prior)+' (about 4+ weeks back)</div>';
    if(first!==last&&first!==prior) h+='<div style="font-size:12px;color:#9a9d8c;margin-top:2px">'+delta(first)+' since '+prettyDate(first)+'</div>';
    if(wk.length<2) h+='<div style="font-size:11px;color:#8b8b9c;margin-top:6px">Log it weekly and the trend will show here.</div>';
  }
  var now=weightAvgWindow(7), then=weightAvgWindow(7,dashDateShift(todayKey(),-28));
  if(now){
    h+='<div style="margin-top:12px;padding-top:10px;border-top:1px solid #ffffff10;font-size:12px;color:#9a9d8c;line-height:1.5">'
     +'<b style="color:#d8d8d0">Guardrail — weekly average weight:</b> '+now.avg.toFixed(1)+' lb'
     +(then?(' (4 weeks ago '+then.avg.toFixed(1)+' lb)'):'')
     +'. If it climbs more than about 0.5 lb a week for 3+ weeks while your waist also grows, trim calories by 150–250.</div>';
  }
  return h;
}
function renderDashFocus(){
  var bar=document.getElementById('dash-focus-bar'); if(!bar) return;
  var m=DASH_FOCUS==='muscle';
  function btn(v,label){
    var on=(v==='muscle')===m;
    return '<button onclick="dashFocusSet(\''+v+'\')" style="flex:1;padding:8px 10px;border-radius:10px;font-size:12px;cursor:pointer;'
      +'font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;background:'+(on?'#6fcf9722':'transparent')+';color:'+(on?'#6fcf97':'#888')
      +';border:1px solid '+(on?'#6fcf97':'#3a3a58')+'">'+label+'</button>';
  }
  bar.innerHTML='<div style="display:flex;gap:6px;margin:10px 0">'+btn('weight','Weight focus')+btn('muscle','Muscle focus')+'</div>';
  var card=document.getElementById('dash-muscle-card'), str=document.getElementById('dash-strength-card'),
      home=document.getElementById('strength-home'), lost=document.getElementById('dash-lost');
  if(card){ card.style.display=m?'':'none'; if(m) card.innerHTML=muscleCardHtml(); }
  if(str&&home&&card){
    if(m){ if(card.nextElementSibling!==str) card.parentNode.insertBefore(str, card.nextSibling); }
    else { if(home.nextElementSibling!==str) home.parentNode.insertBefore(str, home.nextSibling); }
  }
  if(lost) lost.style.display=m?'none':'';
}
// ── DASHBOARD VIEWS: Daily / Progress, plus collapsible Progress cards ──
// Display only. Every card keeps its element ids, so every renderer still works
// whichever view is showing.
var DASH_JUMPS=[['cal','Calories','today'],['macros','Macros','today'],['review','Week so far','week'],['activity','Activity','week'],['thisweek','This week','week'],['water','Water','today'],['supps','Supplements','today'],['readiness','Readiness','week'],['weight','Weight','progress'],['strength','Strength','progress'],['trends','Trends','progress'],['maint','Maintenance','progress']];
function dashSecState(){ try{ return JSON.parse(store.get('ft_dash_secs')||'{}')||{}; }catch(e){ ftCaught(e,'dashSecState'); return {}; } }
function dashJump(id,sec){
  var d=document.querySelector('#panel-dash details[data-dsec="'+sec+'"]'); if(d&&!d.open){ d.open=true; }
  var el=(id==='strength'&&document.getElementById('dash-strength-card'))||document.getElementById('dj-'+id); if(!el) return;
  var c=el.querySelector('.card[data-cid]'); if(c){ var b=c.querySelector('.card-collapse-body'); if(b&&b.style.display==='none'){ var t=c.querySelector('.card-title'); if(t) t.click(); } }
  setTimeout(function(){ try{ el.scrollIntoView({behavior:'smooth',block:'start'}); }catch(e){ el.scrollIntoView(); } },60);
}
function applyDashView(){
  var bar=document.getElementById('dash-view-bar'); if(!bar) return;
  try{ var tb=document.querySelector('.tab-bar'); var th=(tb&&getComputedStyle(tb).position!=='fixed')?tb.getBoundingClientRect().height:0; bar.style.top=Math.round(th)+'px'; document.getElementById('panel-dash').style.setProperty('--djump',Math.round(th+64)+'px'); }catch(e){ftCaught(e,'applyDashView');}
  if(!bar._built){
    bar._built=true; bar.className='dash-jump';
    bar.innerHTML=DASH_JUMPS.map(function(j){ return '<button type="button" class="dash-chip" onclick="dashJump(\''+j[0]+'\',\''+j[2]+'\')">'+j[1]+'</button>'; }).join('');
    var st=dashSecState();
    document.querySelectorAll('#panel-dash details.dash-sec').forEach(function(d){
      var k=d.getAttribute('data-dsec'); if(k in st) d.open=!!st[k];
      d.addEventListener('toggle',function(){ var s2=dashSecState(); s2[k]=d.open; try{ store.set('ft_dash_secs',JSON.stringify(s2)); }catch(e){ftCaught(e,'applyDashView');} if(d.open){ try{ renderDash(); }catch(e){ftCaught(e,'applyDashView');} } });
    });
  }
}
function dashCollapseState(){ try{ return JSON.parse(store.get('ft_dash_collapse')||'{}')||{}; }catch(e){ ftCaught(e,'dashCollapseState'); return {}; } }
function dashCollapseInit(){
  var st=dashCollapseState();
  document.querySelectorAll('#panel-dash .card[data-cid]').forEach(function(c){
    if(c._cbound) return;
    var t=c.querySelector('.card-title'); if(!t) return;
    c._cbound=true;
    var body=document.createElement('div'); body.className='card-collapse-body';
    var kids=[]; for(var n=t.nextSibling;n;n=n.nextSibling) kids.push(n);
    kids.forEach(function(k){ body.appendChild(k); });
    c.appendChild(body);
    var id=c.getAttribute('data-cid'), closed=(id in st)?!!st[id]:(c.getAttribute('data-default')==='closed');
    var chev=document.createElement('span'); chev.style.cssText='color:#6fcf97;font-size:14px;margin-left:10px';
    t.style.cssText+=';cursor:pointer;display:flex;justify-content:space-between;align-items:center';
    t.appendChild(chev);
    function paint(){ body.style.display=closed?'none':''; chev.textContent=closed?'▸':'▾'; t.style.marginBottom=closed?'0':''; }
    t.addEventListener('click',function(){
      closed=!closed;
      var s2=dashCollapseState(); s2[id]=closed; try{ store.set('ft_dash_collapse',JSON.stringify(s2)); }catch(e){ftCaught(e,'dashCollapseInit');}
      paint();
      if(!closed){ try{ renderDash(); }catch(e){ftCaught(e,'dashCollapseInit');} }
    });
    paint();
  });
}
// ── THE BIG PICTURE (v404) ────────────────────────────────────────────────
// One card at the top of the dashboard that answers "is this working?" by
// putting the slow signals side by side: 7-day average weight, waist, arms,
// training consistency, effort, and the calorie goal they all hang off.
function _bpShort(k){ return keyToDate(k).toLocaleDateString("en-US",{month:"short",day:"numeric"}); }
function _bpKeyBack(n){ var d=new Date(todayKey()+'T00:00:00'); d.setDate(d.getDate()-n); return localDateKey(d); }
function _bpMeasureSeries(field){
  return Object.keys(appData).filter(function(k){
    var m=appData[k]&&appData[k].measurements; if(!m) return false;
    var v=parseFloat(m[field]); return isFinite(v)&&v>0;
  }).sort().map(function(k){ return {key:k, v:parseFloat(appData[k].measurements[field])}; });
}
// Latest reading vs the most recent reading at least `gap` days older.
function _bpMeasureDelta(field, gap){
  var s=_bpMeasureSeries(field); if(!s.length) return null;
  var last=s[s.length-1], cut=(function(){ var d=new Date(last.key+'T00:00:00'); d.setDate(d.getDate()-gap); return localDateKey(d); })();
  var prior=null; for(var i=s.length-1;i>=0;i--){ if(s[i].key<=cut){ prior=s[i]; break; } }
  if(!prior && s.length>1) prior=s[0]; // fewer than 3 weeks of history: compare to the first reading
  return {last:last, prior:prior, first:s[0], delta:prior?last.v-prior.v:null, n:s.length};
}
// A strength entry, whether logged on this device (sess_<id>) or synced back
// from the Sheet (sheet_n_<name>). Synced copies replace local ones on other
// devices and after a reload, so counting only sess_ ids badly undercounted.
function _bpIsLiftEntry(e){
  if(!e||!e.reps) return false;
  var id=String(e.id||'');
  if(id.indexOf('sess_')!==0 && id.indexOf('sheet_')!==0) return false;
  return e.type!=='cardio' && e.type!=='yoga';
}
function _bpTraining(days){
  var start=_bpKeyBack(days-1), sessions=0, multi=0, same=0, rirSum=0, rirN=0;
  Object.keys(appData).forEach(function(k){
    if(k<start||k>todayKey()) return;
    var ex=(appData[k].exercises||[]).filter(_bpIsLiftEntry);
    if(ex.length>=3) sessions++;
    ex.forEach(function(e){
      var parts=String(e.reps).split('/').map(parseFloat).filter(function(x){return !isNaN(x);});
      if(parts.length>=3){ multi++; if(parts.every(function(x){return x===parts[0];})) same++; }
      if(e.rir!=null&&e.rir!==''){
        String(e.rir).split('/').forEach(function(x){ var v=x==='4+'?4:parseFloat(x); if(!isNaN(v)){ rirSum+=v; rirN++; } });
      }
    });
  });
  return {sessions:sessions, multi:multi, same:same, samePct:multi?Math.round(same/multi*100):null, rir:rirN?rirSum/rirN:null, rirN:rirN};
}
var _bpSparkHv=null;
function _bpSpark(){
  _bpSparkHv=null;
  var pts=weightSeries().filter(function(p){ return p.key>=_bpKeyBack(55); });
  if(pts.length<4) return '';
  var W=320,H=64,P=4, x0=new Date(_bpKeyBack(55)+'T00:00:00').getTime(), x1=new Date(todayKey()+'T00:00:00').getTime();
  var avg=pts.map(function(p){ var a=weightAvgWindow(7,p.key); return {key:p.key,v:a?a.avg:p.w}; });
  var all=pts.map(function(p){return p.w;}).concat(avg.map(function(a){return a.v;}));
  var lo=Math.min.apply(null,all)-0.5, hi=Math.max.apply(null,all)+0.5;
  var X=function(k){ return P+(new Date(k+'T00:00:00').getTime()-x0)/(x1-x0||1)*(W-2*P); };
  var Y=function(v){ return P+(hi-v)/(hi-lo||1)*(H-2*P); };
  var dots=pts.map(function(p){ return '<circle cx="'+X(p.key).toFixed(1)+'" cy="'+Y(p.w).toFixed(1)+'" r="1.8" fill="#a78bfa" opacity=".35"/>'; }).join('');
  var line=avg.map(function(a,i){ return (i?'L':'M')+X(a.key).toFixed(1)+' '+Y(a.v).toFixed(1); }).join(' ');
  _bpSparkHv={W:W,H:H,series:pts.map(function(p){return {t:new Date(p.key+'T00:00:00').getTime(),v:p.w,k:p.key};})};
  _bpSparkHv.pts=pts.map(function(p,i){return {x:X(p.key),y:Y(p.w),p:_bpSparkHv.series[i]};});
  return '<div id="bp-spark"><svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'" preserveAspectRatio="none" style="display:block;margin:8px 0 2px" role="img" aria-label="Daily weigh-ins with 7-day average, last 8 weeks">'
    +dots+'<path d="'+line+'" fill="none" stroke="#a78bfa" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>'
    +'<line class="tt-guide" x1="0" y1="0" x2="0" y2="'+H+'" stroke="#aaa" stroke-width="0.6" stroke-dasharray="2 2" vector-effect="non-scaling-stroke" visibility="hidden"/>'
    +'<circle class="tt-dot" r="4" fill="none" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke" visibility="hidden"/>'
    +'<rect class="tt-hit" x="0" y="0" width="'+W+'" height="'+H+'" fill="transparent" style="cursor:crosshair"/></svg></div>'
    +'<div style="display:flex;justify-content:space-between;font-size:10px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif"><span>8 weeks ago</span><span>dots = daily · line = 7-day avg</span><span>today</span></div>';
}
function _bpTile(label, value, sub, col){
  return '<div style="flex:1;min-width:0;background:rgba(255,255,255,.03);border:1px solid #ffffff12;border-radius:10px;padding:8px 9px">'
    +'<div style="font-size:10px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;text-transform:uppercase;letter-spacing:.05em">'+label+'</div>'
    +'<div style="font-size:17px;font-weight:700;color:'+(col||'#f0f0f0')+';margin-top:2px;white-space:nowrap">'+value+'</div>'
    +'<div style="font-size:10px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-top:2px;line-height:1.35">'+sub+'</div></div>';
}
function _bpSigned(d,dp,unit){ if(d==null) return '—'; var a=Math.abs(d).toFixed(dp); return (d>0.049?'+':(d<-0.049?'−':'±'))+a+(unit||''); }

// ── DELOAD DUE? (v406) ────────────────────────────────────────────────────
// Due when 6+ weeks of training have passed since the last deload (or since
// training started, if none is recorded), or when 3+ exercises have stalled:
// three sessions in a row with no more reps than the first of them at the same band.
function _dlSessionDays(){
  return Object.keys(appData).filter(function(k){
    return (appData[k].exercises||[]).filter(_bpIsLiftEntry).length>=3;
  }).sort();
}
function dsStalledExercises(){
  var ids={}; var since=_bpKeyBack(42);
  Object.keys(appData).forEach(function(k){ if(k<since) return; (appData[k].exercises||[]).forEach(function(e){ if(String(e.id||'').indexOf('sess_')===0&&e.reps) ids[e.id.slice(5)]=1; }); });
  var out=[];
  Object.keys(ids).forEach(function(id){
    var _all=dsHistoryN(id,40); if(!_all.length) return;
    var h=dsSameDayHist(id,3,_all[_all.length-1].date); if(h.length<3) return;
    if(h[0].date<since) return;
    // v536: skip myo-rep and partial sessions, sessions in the week after a deload start,
    // and exercises already at the top of their range (that's waiting to move up, not a stall).
    var dl=store.get('ft_last_deload')||'', dlEnd=dl?localDateKey(new Date(new Date(dl+'T12:00:00').getTime()+6*864e5)):'';
    if(h.some(function(x){ return x.myo||x.partial||(dl&&x.date>=dl&&x.date<=dlEnd); })) return;
    var rng=dsRepRange(id), sum=function(x){ return dsSetReps(x).reduce(function(a,b){return a+b;},0); };
    var r=h.map(sum); if(r.some(function(x){return !x;})) return;
    if(rng && h.every(function(x){ var sr=dsSetReps(x); return sr.length&&sr[0]>=rng.hi; })) return;
    var sameLoad=h.every(function(x){ return String(x.load||'').toLowerCase().replace(/\s+/g,'')===String(h[0].load||'').toLowerCase().replace(/\s+/g,''); });
    if(sameLoad && r[1]<=r[0] && r[2]<=r[0]){ var raw=dsRawItem(id); out.push(raw&&raw.name?raw.name:id); }
  });
  return out;
}
function dsDeloadDue(){
  if(dsDeloadActive()) return null;
  var days=_dlSessionDays(); if(!days.length) return null;
  var last=store.get('ft_last_deload')||null;
  var from=last||days[0];
  var weeks=Math.floor((new Date(todayKey()+'T00:00:00')-new Date(from+'T00:00:00'))/86400000/7);
  var stalled=dsStalledExercises();
  if(weeks>=6) return {why:(last?weeks+' weeks since your last deload':'no deload logged in '+weeks+' weeks of training'), stalled:stalled};
  if(stalled.length>=3) return {why:stalled.length+' exercises have stalled for 3 sessions ('+stalled.slice(0,3).join(', ')+(stalled.length>3?'…':'')+')', stalled:stalled};
  return null;
}
function dsDeloadAlreadyDone(){ store.set('ft_last_deload', todayKey()); toast('Got it \u2014 next check in 6 weeks'); try{ renderAll(); }catch(e){ftCaught(e,'dsDeloadAlreadyDone');} }
function dsStartDeloadFromNudge(){ dsSetDeload(true); toast('Deload week started — 7 days'); try{ renderAll(); }catch(e){ftCaught(e,'dsStartDeloadFromNudge');} }
function renderBigPicture(){
  var el=document.getElementById('dash-bigpic'); if(!el) return;
  try{
    var mk=dsGoalMode(), gm=GOAL_MODES[mk], base=dsBaseMaint(), tgt=calGoalForKey(todayKey());
    var now=weightAvgWindow(7), then=weightAvgWindow(7,_bpKeyBack(28));
    var wD=(now&&then&&now.n>=2&&then.n>=2)?now.avg-then.avg:null;
    var waist=_bpMeasureDelta('waist',21), arm=_bpMeasureDelta('biceps',21);
    var tr7=_bpTraining(7), tr28=_bpTraining(28), tr14=_bpTraining(14);
    // Verdict from the slow signals together.
    var v, vcol='#f0f0f0';
    var wDl = waist&&waist.delta!=null ? waist.delta : null;
    if(wDl==null){ v='Log your waist once a week (morning, before eating). Without it the scale can’t tell fat loss from muscle gain.'; vcol='#fbbf24'; }
    else if(wDl<=-0.4 && (wD==null||Math.abs(wD)<=1.5)){ v='✅ Recomp is working: waist '+_bpSigned(wDl,1,'"')+' while weight held. That combination means fat coming off and muscle going on.'; vcol='#6fcf97'; }
    else if(wDl<=-0.4 && wD<-1.5){ v='✅ Losing fat: weight and waist are both down.'; vcol='#6fcf97'; }
    else if(wDl>=0.4 && wD!=null && wD>1.5){ v='⚠️ Weight and waist both up — the surplus is running ahead of muscle gain. Ease calories back.'; vcol='#fbbf24'; }
    else if(wD!=null && wD>1 && Math.abs(wDl)<0.4){ v='⬆ Weight up with a steady waist — consistent with lean gain.'; vcol='#fb923c'; }
    else { v='↔ Holding steady — no clear change in the last few weeks.'+(mk!=='cut'?' To move belly fat faster, switch the goal to Lean cut.':''); vcol='#8b8b9c'; }
    var h='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">'
      +'<div class="card-title" style="margin-bottom:0">The Big Picture</div>'
      +'<button type="button" onclick="openSettings();setTimeout(function(){var d=document.getElementById(\'set-nutrition\');if(d){d.open=true;d.scrollIntoView({behavior:\'smooth\'});}},120)" style="border:1px solid '+gm.col+';color:'+gm.col+';background:transparent;border-radius:999px;padding:3px 10px;font-size:11px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;cursor:pointer">Goal: '+gm.label+'</button></div>';
    h+='<div style="font-size:12.5px;line-height:1.5;color:'+vcol+';margin-bottom:8px">'+v+'</div>';
    // Tiles
    var wTile=now?_bpTile('Weight · 7d avg', now.avg.toFixed(1), wD!=null?(_bpSigned(wD,1,' lb')+' vs 4 wks ago'):'needs 4 wks of weigh-ins', '#a78bfa'):_bpTile('Weight','—','log weigh-ins');
    var waTile=waist?_bpTile('Waist', waist.last.v.toFixed(2).replace(/\.?0+$/,'')+'"', (waist.delta!=null?_bpSigned(waist.delta,2,'"')+' vs '+_bpShort(waist.prior.key):'')+(waist.first&&waist.first.key!==waist.last.key?'<br>'+_bpSigned(waist.last.v-waist.first.v,2,'"')+' since '+_bpShort(waist.first.key):''), wDl!=null&&wDl<0?'#6fcf97':null):_bpTile('Waist','—','not logged yet');
    var aTile=arm?_bpTile('Arms', arm.last.v.toFixed(2).replace(/\.?0+$/,'')+'"', arm.delta!=null?(_bpSigned(arm.delta,2,'"')+' vs '+_bpShort(arm.prior.key)):(arm.n===1?'one reading so far':'re-measure in 3 wks'), arm.delta!=null&&arm.delta>0?'#6fcf97':null):_bpTile('Arms','—','log biceps monthly');
    h+='<div style="display:flex;gap:6px">'+wTile+waTile+aTile+'</div>';
    h+=_bpSpark();
    // Training + effort
    h+='<div style="margin-top:10px;font-size:12px;line-height:1.55;color:#cfcfda">'
      +'<b>Training:</b> '+tr7.sessions+' lifting session'+(tr7.sessions===1?'':'s')+' this week · '+tr28.sessions+' in the last 4 weeks'
      +'</div>';
    if(tr14.samePct!=null && tr14.multi>=6){
      var eff = tr14.samePct>=50
        ? '<span style="color:#fbbf24">'+tr14.samePct+'% of your exercises in the last 2 weeks had the exact same reps every set.</span> That usually means stopping at the target instead of near failure. Treat the target as a minimum: keep going until 0–2 reps are left, and let the numbers fall off set to set.'
        : '<span style="color:#6fcf97">Rep counts vary set to set</span> — a good sign you’re pushing close to failure.';
      h+='<div style="margin-top:4px;font-size:12px;line-height:1.55;color:#cfcfda"><b>Effort:</b> '+eff+(tr14.rir!=null&&tr14.rirN>=10?' Average logged RIR '+tr14.rir.toFixed(1)+'.':'')+'</div>';
    }
    var dl=null; try{ dl=dsDeloadDue(); }catch(e){ftCaught(e,'renderBigPicture');}
    if(dsDeloadActive()) h+='<div style="margin-top:6px;font-size:12px;line-height:1.55;color:#6fcf97"><b>Deload week</b> \u2014 day '+(dsDeloadDaysElapsed()+1)+' of 7. Same exercises, about half the sets, stop 3\u20134 reps short of failure.</div>';
    else if(dl) h+='<div style="margin-top:8px;padding:8px 10px;border:1px solid #6fcf9755;border-radius:10px;font-size:12px;line-height:1.5;color:#cfcfda"><b style="color:#6fcf97">Deload due</b> \u2014 '+dl.why+'. One easy week now lets you come back stronger.<div style="margin-top:6px"><button type="button" onclick="dsStartDeloadFromNudge()" style="border:1px solid #6fcf97;color:#6fcf97;background:transparent;border-radius:8px;padding:5px 10px;font-size:11px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;cursor:pointer">Start deload week</button> <button type="button" onclick="dsDeloadAlreadyDone()" style="border:1px solid #444;color:#8b8b9c;background:transparent;border-radius:8px;padding:5px 10px;font-size:11px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;cursor:pointer;margin-left:4px">I deloaded recently</button></div></div>';
    // Calories
    var tdr=null; try{ tdr=measuredTDEE(); }catch(e){ftCaught(e,'renderBigPicture');}
    h+='<div style="margin-top:4px;font-size:12px;line-height:1.55;color:#cfcfda"><b>Calories:</b> maintenance '+((tdr&&tdr.ok)?'≈':'est. ')+base+' · goal '+(gm.off===0?'±0':(gm.off>0?'+':'−')+Math.abs(gm.off))+' · today’s target <b style="color:#f0f0f0">'+tgt+'</b></div>';
    el.innerHTML=h;
    var sp=document.getElementById('bp-spark');
    if(sp&&_bpSparkHv){ var wm=TREND_METRICS.filter(function(x){return x.key==='weight';})[0]; _wireTrendHover(sp,wm,_bpSparkHv.series,_bpSparkHv); }
  }catch(e){ ftCaught(e,'renderBigPicture'); el.innerHTML=''; }
}
// ── v453: WEEKLY LOWER-BODY CHECK-IN (hip / low back / knee stiffness, 0–10) ──
// One entry per Sun–Sat week. Stored in ft_stiff and synced through the Config sheet.
var STIFF_AREAS=[['hip','Hips'],['back','Low back'],['knee','Knees']];
var STIFF_SORE=[['0','None'],['1','< 1 day'],['2','1–2 days'],['3','3+ days']];
function stiffWeekKey(k){ var d=keyToDate(k||todayKey()); d.setDate(d.getDate()-d.getDay()); return localDateKey(d); }
function stiffLoad(){ try{ return JSON.parse(store.get('ft_stiff')||'{}')||{}; }catch(e){ ftCaught(e,'stiffLoad'); return {}; } }
function stiffSet(area,val){
  var all=stiffLoad(), wk=stiffWeekKey(), rec=all[wk]||{};
  rec[area]=(rec[area]===val?null:val); rec.ts=Date.now(); all[wk]=rec;
  store.set('ft_stiff',JSON.stringify(all)); try{ pushConfig(); }catch(e){ftCaught(e,'stiffSet');}
  renderStiffCard();
}
function renderStiffCard(){
  var el=document.getElementById('dash-stiff-body'); if(!el) return;
  var all=stiffLoad(), wk=stiffWeekKey(), rec=all[wk]||{};
  var h='<div style="font-size:11px;color:#8b8b9c;margin-bottom:8px">Week of '+wk+' · once a week is plenty (Sunday works). 0 = none, 10 = worst.</div>';
  STIFF_AREAS.forEach(function(a){
    h+='<div class="stiff-row"><span class="stiff-lbl">'+a[1]+'</span><div class="stiff-scale">';
    for(var i=0;i<=10;i++) h+='<button class="stiff-btn'+(rec[a[0]]===i?' on':'')+'" onclick="stiffSet(\''+a[0]+'\','+i+')">'+i+'</button>';
    h+='</div></div>';
  });
  h+='<div class="stiff-row"><span class="stiff-lbl">Soreness lasted</span><div class="stiff-scale">'+STIFF_SORE.map(function(o){ return '<button class="stiff-btn stiff-wide'+(rec.sore===o[0]?' on':'')+'" onclick="stiffSet(\'sore\',\''+o[0]+'\')">'+o[1]+'</button>'; }).join('')+'</div></div>';
  var weeks=Object.keys(all).filter(function(k){ return k<wk; }).sort().slice(-4);
  if(weeks.length){
    h+='<div style="font-size:11px;color:#8b8b9c;margin-top:8px;line-height:1.6"><b>Last weeks</b> (hip / back / knee):<br>'+weeks.map(function(k){ var r=all[k]; var f=function(v){return v==null?'–':v;}; return k.slice(5)+': '+f(r.hip)+' / '+f(r.back)+' / '+f(r.knee); }).join('<br>')+'</div>';
  }
  el.innerHTML=h;
}
function renderDash(){
  try{ renderStiffCard(); }catch(e){ftCaught(e,'renderDash');}
  try{ renderBigPicture(); }catch(e){ftCaught(e,'renderDash');}
  renderWeighinBanner();
  GOALS.cal = calGoalForKey(activeDate);
  var t=getTotals(), burned=getBurned(), netRem=GOALS.cal-t.cal;
  var netEl=document.getElementById("net-cal"); netEl.textContent=t.cal;
  netEl.style.color = t.cal>GOALS.cal?"#ff6b6b":"#6fcf97";
  document.getElementById("eaten-lbl").textContent="🍽 "+t.cal+" eaten";
  document.getElementById("burned-lbl").textContent="🔥 "+burned+" burned";
  var timeSecs=dsDailyTrainingSeconds(activeDate);
  var timeLbl=document.getElementById("time-lbl");
  if(timeLbl) timeLbl.textContent="🕐 "+dsFormatTrainingTime(timeSecs)+" trained";
  var rem=document.getElementById("rem-lbl");
  rem.textContent = netRem>0?netRem+" left":Math.abs(netRem)+" over";
  rem.style.color = netRem>0?"#6fcf97":"#ff6b6b";
  var bar=document.getElementById("cal-bar");
  bar.style.width=Math.min((t.cal/GOALS.cal)*100,100)+"%";
  bar.style.background = t.cal>GOALS.cal?"#ff6b6b":"linear-gradient(90deg,#6fcf97,#a78bfa)";
  document.getElementById("cal-title").textContent = isToday()?"Today's Calories":prettyDate(activeDate)+" Calories";

  renderRadials([
    {value:Math.round(t.protein),max:GOALS.protein,color:"#6fcf97",label:"Protein",unit:"g"},
    {value:Math.round(t.carbs),max:GOALS.carbs,color:"#a78bfa",label:"Carbs",unit:"g"},
    {value:Math.round(t.fat),max:GOALS.fat,color:"#fbbf24",label:"Fat",unit:"g"},
    {value:Math.round(t.fiber),max:GOALS.fiber,color:"#4ade80",label:"Fiber",unit:"g"}
  ]);
  var pr=GOALS.protein-Math.round(t.protein), hint=document.getElementById("protein-hint");
  if(pr>0 && isToday()){ hint.style.display="block"; hint.textContent="💡 "+pr+"g protein to go — try a shake + cottage cheese"; }
  else hint.style.display="none";
  var bNote=document.getElementById("burned-note");
  if(bNote){
    bNote.textContent = burned>=GOALS.burned
      ? "🔥 Nice — hit your activity check-in for today."
      : "🔥 Burned is just an activity check-in, not a second calorie target. Your intake goal ("+GOALS.cal+" today) already accounts for training days — being under here doesn't mean you're maintaining or gaining.";
  }

  // Averages strip (the simplified history)
  var s=statAverages();
  document.getElementById("dash-averages").innerHTML =
    '<div class="hsum-stat"><div class="hsum-val" style="color:#6fcf97">'+s.n+'</div><div class="hsum-lbl">Days Logged</div></div>'+
    '<div class="hsum-stat"><div class="hsum-val" style="color:#a78bfa">'+(s.lost>0?"-"+s.lost.toFixed(1):"0")+'</div><div class="hsum-lbl">Lbs Lost</div></div>'+
    '<div class="hsum-stat"><div class="hsum-val" style="color:#fbbf24">'+s.avgCal+'</div><div class="hsum-lbl">Avg Cal</div></div>'+
    '<div class="hsum-stat"><div class="hsum-val" style="color:#6fcf97">'+s.avgProt+'g</div><div class="hsum-lbl">Avg Protein</div></div>';

  // Water compact
  var oz=getDay().waterOz||0;
  document.getElementById("dash-water-oz").textContent=oz;
  document.getElementById("dash-water-bar").style.width=Math.min((oz/WATER_GOAL)*100,100)+"%";
  var _wg=document.getElementById("dash-water-goal"); if(_wg) _wg.textContent="oz · goal "+WATER_GOAL;
  var _cg=document.getElementById("dash-cal-goal"); if(_cg) _cg.textContent="Goal: "+GOALS.cal+" ("+calGoalLabelForKey(activeDate)+")";
  renderIntakeAverages(); renderWeightTrend(); renderTdeePanel(); renderPainSummary();
  renderStrengthTrend(); renderProteinStreak(); renderMedStreak(); renderRecoveryFlag();

  // Weekly Activity — primary stat is true calendar week (Mon–Sun, resets weekly);
  // rolling 7-day kept as a secondary reference line since it reads differently mid-week.
  // Anchor "today" to a fixed timezone (Utah) rather than activeDate's device-local
  // today-key, so phone/desktop/tablet always compute the same week window.
  var _actRefKey = isToday() ? utahTodayKey() : activeDate;
  var actMin=dsCalendarWeekActivityMinutes(_actRefKey);
  var rollMin=dsWeeklyActivityMinutes(_actRefKey);
  var _am=document.getElementById("dash-activity-min"); if(_am) _am.textContent=actMin;
  var _ag=document.getElementById("dash-activity-goal"); if(_ag) _ag.textContent="min · goal "+ACTIVITY_GOAL;
  var _ab=document.getElementById("dash-activity-bar"); if(_ab) _ab.style.width=Math.min((actMin/ACTIVITY_GOAL)*100,100)+"%";
  var _ar=document.getElementById("dash-activity-rolling"); if(_ar) _ar.textContent="Rolling 7 days: "+rollMin+" min";

  // Weight
  var day=getDay();
  var lw=getLatestWeight(), lost=START_WEIGHT-lw;
  document.getElementById("dash-wt").textContent=day.weight||lw;
  document.getElementById("dash-lost").textContent=lost>0?"-"+lost.toFixed(1)+" from start":"";

  // Supplements status
  var sup=day.supplements||{};
  document.getElementById("dash-supps").innerHTML = SUPPS.map(function(s){
    var on=!!sup[s.id];
    return '<span class="tag" style="background:'+(on?"#6fcf9722":"#88888816")+';color:'+(on?"#6fcf97":"#777")+';border:1px solid '+(on?"#6fcf9744":"#88888830")+'">'+s.emoji+' '+s.name+(on?" ✓":"")+'</span>';
  }).join(" ");

  renderWeekSummary();
  renderTrends();
  renderTrackSummary();
  dsRenderProteinMeal();
  try{ renderDashFocus(); }catch(e){ console.warn("focus render",e); }
  try{ dashCollapseInit(); }catch(e){ console.warn("collapse init",e); }
  try{ applyDashView(); }catch(e){ console.warn("view apply",e); }
  try{ dsRenderMuscleVolume(); }catch(e){ftCaught(e,'renderDash');}
}
function renderRadials(items){
  var SIZE=72;
  document.getElementById("radials").innerHTML=items.map(function(it){
    var r=(SIZE-10)/2, circ=2*Math.PI*r, dash=Math.min(it.value/it.max,1)*circ, over=it.value>it.max, color=over?"#ff6b6b":it.color;
    return '<div class="radial-wrap"><svg width="'+SIZE+'" height="'+SIZE+'" style="transform:rotate(-90deg)">'+
      '<circle cx="'+(SIZE/2)+'" cy="'+(SIZE/2)+'" r="'+r+'" fill="none" stroke="#232325" stroke-width="7"/>'+
      '<circle cx="'+(SIZE/2)+'" cy="'+(SIZE/2)+'" r="'+r+'" fill="none" stroke="'+color+'" stroke-width="7" stroke-dasharray="'+dash+' '+circ+'" stroke-linecap="round"/></svg>'+
      '<div style="text-align:center;margin-top:'+(-(SIZE*0.85))+'px;margin-bottom:'+(SIZE*0.7)+'px">'+
      '<div style="font-size:13px;font-weight:800;color:'+(over?"#ff6b6b":"#f0f0f0")+';font-family:DM Sans,system-ui,sans-serif">'+it.value+'<span style="font-size:11px;opacity:.7">'+it.unit+'</span></div>'+
      '<div style="font-size:10px;color:#888;letter-spacing:1px;text-transform:uppercase;font-family:DM Sans,system-ui,sans-serif">/'+it.max+it.unit+'</div></div>'+
      '<div class="radial-lbl">'+it.label+'</div></div>';
  }).join("");
}

// ── NAV / DATE ──────────────────────────────────────────────────────────
var DS_ACTIVE_TAB = 'today'; // tracks which tab is showing, so header items like the phase
                             // badge (lives outside the panel divs) can show only on 'today'
function switchTab(id){
  // v354: Settings is a bottom tab. It still renders in its overlay (all settings code
  // depends on it), sized to sit above the tab bar so the bar stays tappable.
  if(id==="settings"){ openSettings(); return; }
  if(_settingsOpen()) _leaveSettings();
  DS_ACTIVE_TAB = id;
  document.querySelectorAll(".tab-btn").forEach(function(b){b.classList.remove("active");});
  document.querySelectorAll(".panel").forEach(function(p){p.classList.remove("active");});
  var btn=document.querySelector("[data-tab="+id+"]"), panel=document.getElementById("panel-"+id);
  if(btn) btn.classList.add("active"); if(panel) panel.classList.add("active");
  // The dashboard's refresh button lives in the header (under the date nav)
  // rather than at the top of the dashboard panel, so it needs to hide
  // itself on every other tab instead of relying on the panel's own display.
  var hrd=document.getElementById("header-refresh-dash"); if(hrd) hrd.style.display=(id==="dash")?"flex":"none";
  if(id==="yoga") yogaSwitchTab("presets"); // always land on Presets, rendered
  if(id==="today") renderToday();
  if(id==="log") ldInit();
  if(id==="dash") dsRenderMuscleVolume();
  if(id==="meals") renderMealsTab();
  if(id==="food") renderFoodTab();
  if(id==="run") ftRunRender();
  document.querySelector(".content").scrollTop=0;
}
var _lastSheetPull = 0;
function bgRefresh(){
  if(!sheetsAuthorized()) return;
  var now=Date.now();
  if(now-_lastSheetPull < 10000) return;  // throttle: at most once per 10s
  _lastSheetPull=now;
  fetchSheet(function(rows,ok){ if(ok&&rows){ mergeRows(rows); renderAll(); } });
  if (!store.get("ft_config_pending")) pullConfig(true);
}
function shiftDay(delta){
  var d=keyToDate(activeDate); d.setDate(d.getDate()+delta);
  var nk=localDateKey(d); if(nk>todayKey()) return;
  activeDate=nk; wellnessRatings={sleepQ:0,energy:0,mood:0,medClarity:0}; renderAll(); bgRefresh();
}
function goToToday(){ activeDate=todayKey(); DS_DAY_OVERRIDE=null; wellnessRatings={sleepQ:0,energy:0,mood:0,medClarity:0}; renderAll(); bgRefresh(); }
function doRefresh(which){
  fetchOverloadCache();
  _lastSheetPull=Date.now();
  var icon=document.getElementById("refresh-icon-"+which);
  if(icon){ icon.style.transition="transform .6s ease"; icon.style.transform="rotate(360deg)";
    setTimeout(function(){icon.style.transition="none";icon.style.transform="rotate(0)";},650); }
  fetchSheet(function(rows,ok,why){ if(ok&&rows){ mergeRows(rows); toast("✓ Synced"); } else { toast("Sync failed: "+(why||"unknown")); } renderAll(); });
}

// ── LOG: FOOD ───────────────────────────────────────────────────────────
function addCustomFood(){
  var n=document.getElementById("cf-name").value.trim(), c=+document.getElementById("cf-cal").value||0;
  if(!n||!c) return;
  var _cfb=+document.getElementById("cf-fiber").value||0;
  var _cfn=+document.getElementById("cf-sodium").value||0;
  var _cfs=+document.getElementById("cf-satfat").value||0;
  var _cfh=+document.getElementById("cf-chol").value||0;
  var _cfo={name:n,cal:c,protein:+document.getElementById("cf-protein").value||0,
    carbs:+document.getElementById("cf-carbs").value||0,fat:+document.getElementById("cf-fat").value||0};
  if(_cfb) _cfo.fiber=_cfb;
  if(_cfn) _cfo.sodium=_cfn;
  if(_cfs) _cfo.satfat=_cfs;
  if(_cfh) _cfo.chol=_cfh;
  addFoodObj(_cfo);
  ["cf-name","cf-cal","cf-protein","cf-carbs","cf-fat","cf-fiber","cf-sodium","cf-satfat","cf-chol"].forEach(function(i){document.getElementById(i).value="";});
}
// Deleting leaves a tombstone keyed like the merge key, so the next pull from
// the Sheet (which still has the food until this device pushes) can't merge
// it straight back in. Same idea as exTombs for exercises.
function removeFood(id){
  var day=getDay(), gone=day.foods.filter(function(f){return f.id==id;})[0];
  if(gone){ day.foodTombs=day.foodTombs||{}; day.foodTombs[dsFoodKey(gone)]=Date.now(); }
  day.foods=day.foods.filter(function(f){return f.id!=id;});
  saveDay(day); renderAll();
}
var editingFoodId=null;
function editFood(id){
  var f=getDay().foods.filter(function(x){return x.id==id;})[0]; if(!f) return;
  editingFoodId=id;
  document.getElementById("ef-name").value=f.name||"";
  document.getElementById("ef-cal").value=(f.cal||0);
  document.getElementById("ef-protein").value=(f.protein||0);
  document.getElementById("ef-carbs").value=(f.carbs||0);
  document.getElementById("ef-fat").value=(f.fat||0);
  document.getElementById("ef-fiber").value=(f.fiber||"");
  document.getElementById("ef-sodium").value=(f.sodium||"");
  document.getElementById("ef-satfat").value=(f.satfat||"");
  document.getElementById("ef-chol").value=(f.chol||"");
  efMealSet(f.mealTag||efGuessMeal(f));
  document.getElementById("food-edit-modal").style.display="flex";
}
// v347: change which meal a logged food belongs to (Breakfast/Lunch/Dinner/Snack).
// Entries logged before meal tags existed have none, so show the time-of-day guess the app was already using.
var editingFoodTag=null;
function efGuessMeal(f){
  var ts=parseInt(f&&f.id,10), h=12;
  if(!isNaN(ts)&&ts>1e12){ var d=new Date(ts); h=d.getHours()+d.getMinutes()/60; if(h<5) h+=24; }
  return dsMealWindowFor(h);
}
function efMealSet(tag){
  editingFoodTag=tag;
  var el=document.getElementById("ef-meal-picker");
  if(el) Array.prototype.forEach.call(el.children,function(b){ b.classList.toggle("on", b.getAttribute("data-tag")===tag); });
}
function closeFoodEdit(){ editingFoodId=null; document.getElementById("food-edit-modal").style.display="none"; }
function saveFoodEdit(){
  if(editingFoodId==null) return;
  var day=getDay(), f=day.foods.filter(function(x){return x.id==editingFoodId;})[0];
  if(!f){ closeFoodEdit(); return; }
  var n=document.getElementById("ef-name").value.trim();
  f.name=n||f.name;
  f.cal=+document.getElementById("ef-cal").value||0;
  f.protein=+document.getElementById("ef-protein").value||0;
  f.carbs=+document.getElementById("ef-carbs").value||0;
  f.fat=+document.getElementById("ef-fat").value||0;
  var _fb=+document.getElementById("ef-fiber").value||0; if(_fb) f.fiber=_fb; else delete f.fiber;
  var _fn=+document.getElementById("ef-sodium").value||0; if(_fn) f.sodium=_fn; else delete f.sodium;
  var _fs=+document.getElementById("ef-satfat").value||0; if(_fs) f.satfat=_fs; else delete f.satfat;
  var _fh=+document.getElementById("ef-chol").value||0; if(_fh) f.chol=_fh; else delete f.chol;
  if(editingFoodTag && /^(Breakfast|Lunch|Dinner|Snack)$/.test(editingFoodTag)) f.mealTag=editingFoodTag;
  saveDay(day); closeFoodEdit(); renderAll();
}
// ── MACRO SOURCES: tap a bar in Macro Breakdown to see what fed it ─────────
var _macroOpen=null;
function toggleMacroSource(k){ _macroOpen=(_macroOpen===k)?null:k; renderFoodLog(); }
function macroSourceHtml(day,m){
  var dec=(m.k==='fiber'||m.k==='satfat')?1:0, rd=function(v){var p=Math.pow(10,dec);return Math.round(v*p)/p;};
  var foods=(day.foods||[]).map(function(f){return {name:f.name, tag:f.mealTag||'', v:+f[m.k]||0};}).filter(function(x){return x.v>0;});
  if(!foods.length) return '<div style="font-size:11px;color:#8b8b9c;margin:6px 0 2px">Nothing logged today has '+m.l.toLowerCase()+' data.</div>';
  var tot=foods.reduce(function(a,x){return a+x.v;},0);
  foods.sort(function(a,b){return b.v-a.v;});
  var meals={}; foods.forEach(function(x){ var t=x.tag||'Untagged'; meals[t]=(meals[t]||0)+x.v; });
  var order=(typeof DS_FOOD_EXPORT_ORDER!=='undefined'?DS_FOOD_EXPORT_ORDER:[]).concat(['Untagged']);
  var mealLine=order.filter(function(t){return meals[t];}).map(function(t){return t+' '+rd(meals[t])+m.u+' ('+Math.round(meals[t]/tot*100)+'%)';}).join(' \u00b7 ');
  var h='<div onclick="event.stopPropagation()" style="margin:8px 0 4px;padding:8px 10px;background:#ffffff08;border-radius:8px;font-size:12px">';
  h+='<div style="color:#8b8b9c;margin-bottom:6px;line-height:1.4">'+mealLine+'</div>';
  foods.forEach(function(x){
    var pct=Math.round(x.v/tot*100);
    h+='<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-top:1px solid #ffffff0d">'
     +'<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+x.name+(x.tag?' <span style="color:#6b6b80;font-size:10px">'+x.tag+'</span>':'')+'</span>'
     +'<span style="color:'+m.c+';white-space:nowrap">'+rd(x.v)+m.u+' <span style="color:#6b6b80">'+pct+'%</span></span></div>';
  });
  return h+'</div>';
}
function renderFoodLog(){
  var day=getDay(), el=document.getElementById("food-log");
  document.getElementById("log-title").textContent=isToday()?"Today's Food Log":prettyDate(activeDate)+" Food";
  el.innerHTML = (!day.foods.length)?'<div class="empty">Nothing logged yet</div>':
    day.foods.map(function(f){return '<details class="log-row"><summary class="log-row-sum"><span class="log-row-name">'+f.name+'</span>'+
      '<span class="log-row-sub">'+(f.mealTag?'<b style="color:#6fcf97">'+f.mealTag+'</b> \u00b7 ':'')+f.cal+' kcal · '+(f.protein||0)+'g P · '+(f.carbs||0)+'g C · '+(f.fat||0)+'g F'+(+f.fiber?' · '+f.fiber+'g Fb':'')+(+f.sodium?' · '+Math.round(f.sodium)+'mg Na':'')+(+f.satfat?' · '+f.satfat+'g SatFat':'')+(+f.chol?' · '+Math.round(f.chol)+'mg Chol':'')+'</span></summary>'+
      '<div class="log-row-actions"><button onclick="toggleFavById(\''+f.id+'\')" title="Favorite" style="font-size:20px;line-height:1;padding:4px 12px;border-radius:8px;background:'+(isFavObj(f)?"#fbbf2422":"transparent")+';border:1px solid '+(isFavObj(f)?"#fbbf24":"#3a3a58")+';color:'+(isFavObj(f)?"#fbbf24":"#6b6b80")+'">'+(isFavObj(f)?"★":"☆")+'</button><button class="bs" onclick="editFood(\''+f.id+'\')">Edit</button>'+
      '<button class="bd" onclick="removeFood(\''+f.id+'\')">Remove</button></div></details>';}).join("");
  var t=getTotals();
  document.getElementById("macro-bars").innerHTML=[
    {k:"cal",l:"Calories",v:t.cal,g:GOALS.cal,c:"#6fcf97",u:""},{k:"protein",l:"Protein",v:Math.round(t.protein),g:GOALS.protein,c:"#a78bfa",u:"g"},
    {k:"carbs",l:"Carbs",v:Math.round(t.carbs),g:GOALS.carbs,c:"#fbbf24",u:"g"},{k:"fat",l:"Fat",v:Math.round(t.fat),g:GOALS.fat,c:"#fb923c",u:"g"},
    {k:"fiber",l:"Fiber",v:Math.round(t.fiber*10)/10,g:GOALS.fiber,c:"#4ade80",u:"g",hi:true},
    {k:"sodium",l:"Sodium",v:Math.round(t.sodium),g:GOALS.sodium,c:"#f472b6",u:"mg"},
    {k:"satfat",l:"Sat Fat",v:Math.round(t.satfat*10)/10,g:GOALS.satfat,c:"#f87171",u:"g"},
    {k:"chol",l:"Cholesterol",v:Math.round(t.chol),g:GOALS.chol,c:"#fb7185",u:"mg"}
  ].map(function(m){var open=_macroOpen===m.k;return '<div class="mrow" onclick="toggleMacroSource(\''+m.k+'\')" style="cursor:pointer" title="Tap to see where this came from"><div class="mlrow"><span>'+m.l+' <span style="color:#6b6b80;font-size:10px">'+(open?'\u25B4':'\u25BE')+'</span></span><span>'+m.v+m.u+' / '+m.g+m.u+'</span></div>'+
    '<div class="mbar-wrap"><div class="mbar" style="width:'+Math.min((m.v/m.g)*100,100)+'%;background:'+(m.v>m.g&&!m.hi?"#ff6b6b":m.c)+'"></div></div>'+(open?macroSourceHtml(day,m):'')+'</div>';}).join("")+
    '<div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-top:10px;text-align:center">Net carbs '+(Math.round(Math.max(0,t.carbs-t.fiber)*10)/10)+'g (carbs − fiber)</div>';
}

var CARDIO_RATES={walk:{perMin:4.3,label:"Walk"},ruck:{perMin:6.2,label:"Rucked Walk"},ride:{perMin:4.5,label:"Bike Ride"},run:{perMin:10.5,label:"Run"},
  incline:{perMin:7.0,label:"Incline Treadmill Walk"},elliptical:{perMin:8.0,label:"Elliptical"},row:{perMin:7.5,label:"Rowing Machine"},
  stairs:{perMin:9.0,label:"Stair Climber"},spin:{perMin:7.0,label:"Stationary Bike"},swim:{perMin:8.0,label:"Swim"}};
function updateCardioHint(){
  var t=document.getElementById("cardio-type"); if(!t) return;
  var r=CARDIO_RATES[t.value]||CARDIO_RATES.walk;
  var hint=document.getElementById("cardio-hint");
  if(hint) hint.textContent="~"+r.perMin+" kcal/min · e.g. 40 min ≈ "+Math.round(r.perMin*40)+" kcal";
}
function logCustomWalk(){
  var minEl=document.getElementById("walk-min"); var min=+minEl.value||0;
  if(min<=0){ toast("Enter minutes first"); return; }
  var tEl=document.getElementById("cardio-type");
  var r=CARDIO_RATES[tEl?tEl.value:"walk"]||CARDIO_RATES.walk;
  var cal=Math.round(min*r.perMin);
  var day=getDay();
  var ex={name:r.label+" — "+min+" min",calories:cal,type:"cardio",id:Date.now().toString(),reps:min+" min"};
  dsAddEx(day,ex);
  saveDay(day); minEl.value=""; renderAll();
  toast("Logged "+min+" min "+r.label.toLowerCase()+" · "+cal+" kcal");
}
var LD_DEFAULTS={food:"history",ex:"dropdown",track:"water"};
function ldSwitch(group,tab){
  store.set("ld_tab_"+group, tab);
  var tabsWrap=document.getElementById("ld-"+group+"-tabs"); if(!tabsWrap) return;
  var card=tabsWrap.parentElement;
  tabsWrap.querySelectorAll(".ld-tab").forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-ldtab")===tab); });
  card.querySelectorAll(".ld-pane").forEach(function(p){ p.classList.toggle("on", p.getAttribute("data-ldpane")===tab); });
}
function ldInit(){
  ["food","ex","track"].forEach(function(group){
    var saved=store.get("ld_tab_"+group)||LD_DEFAULTS[group];
    var tabsWrap=document.getElementById("ld-"+group+"-tabs"); if(!tabsWrap) return;
    var valid=Array.prototype.some.call(tabsWrap.querySelectorAll(".ld-tab"), function(b){return b.getAttribute("data-ldtab")===saved;});
    ldSwitch(group, valid?saved:LD_DEFAULTS[group]);
  });
}
function attrId(id){ return String(id).replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"); }
function dsTombKey(nameOrEx){ var nm=(typeof nameOrEx==="string")?nameOrEx:String((nameOrEx&&nameOrEx.name)||""); return "n_"+nm.toLowerCase().trim(); }
function dsSetTomb(day,e){ if(!e)return; day.exTombs=day.exTombs||{}; day.exTombs[dsTombKey(e)]=Date.now(); }
function dsClearTomb(day,e){ if(day.exTombs){ delete day.exTombs[dsTombKey(e)]; } }
function dsAddEx(day,ex){
  if(ex && ex.type==="cardio" && !ex.reps && ex.name){
    var m=String(ex.name).match(/\((\d+(?:\.\d+)?)\s*min/i);
    if(m) ex.reps=m[1]+" min";
  }
  dsClearTomb(day,ex); day.exercises.push(ex);
}
function removeEx(id){ var day=getDay();
  var gone=day.exercises.filter(function(e){return e.id==id;})[0];
  if(gone) dsSetTomb(day,gone);
  day.exercises=day.exercises.filter(function(e){return e.id!=id;});
  // If this was a session exercise, clear the workout card's local set state too,
  // so Weekly Volume and the card's done-dots don't resurrect it.
  if(String(id).indexOf("sess_")===0){
    try{ var xid=String(id).slice(5), d=dsDayState(); if(d[xid]){ delete d[xid]; dsSaveUI(); } }catch(e){ftCaught(e,'removeEx');}
  }
  saveDay(day); renderAll(); }
var editingExId=null;
function editEx(id){
  var e=getDay().exercises.filter(function(x){return x.id==id;})[0]; if(!e) return;
  editingExId=id;
  document.getElementById("ee-name").value=e.name||"";
  document.getElementById("ee-cal").value=(e.calories||0);
  document.getElementById("ee-avghr").value=(e.avgHR!=null)?e.avgHR:"";
  document.getElementById("ee-peakhr").value=(e.peakHR!=null)?e.peakHR:"";
  document.getElementById("ee-start").value=eeTimeVal(e.startTs);
  document.getElementById("ee-end").value=eeTimeVal(e.endTs||e.startTs);
  document.getElementById("ex-edit-modal").style.display="flex";
}
// Editable start/end times: <input type=time> values ("HH:MM") mapped onto the active day.
function eeTimeVal(ts){ if(!ts) return ""; var d=new Date(ts); return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2); }
function eeTsFromVal(v){ if(!v) return null; var p=v.split(":"), d=keyToDate(activeDate); d.setHours(+p[0],+p[1],0,0); return d.getTime(); }
function eeShift(mins){
  ["ee-start","ee-end"].forEach(function(id){ var el=document.getElementById(id), ts=eeTsFromVal(el.value); if(ts!=null) el.value=eeTimeVal(ts+mins*60000); });
}
function closeExEdit(){ editingExId=null; document.getElementById("ex-edit-modal").style.display="none"; }
function saveExEdit(){
  if(editingExId==null) return;
  var day=getDay(), e=day.exercises.filter(function(x){return x.id==editingExId;})[0];
  if(!e){ closeExEdit(); return; }
  var n=document.getElementById("ee-name").value.trim();
  e.name=n||e.name;
  e.calories=+document.getElementById("ee-cal").value||0;
  var avgV=document.getElementById("ee-avghr").value, peakV=document.getElementById("ee-peakhr").value;
  if(avgV!==""){ e.avgHR=parseInt(avgV,10); } else { delete e.avgHR; }
  if(peakV!==""){ e.peakHR=parseInt(peakV,10); } else { delete e.peakHR; }
  var sTs=eeTsFromVal(document.getElementById("ee-start").value), eTs=eeTsFromVal(document.getElementById("ee-end").value);
  if(sTs!=null){
    if(eTs==null||eTs<sTs) eTs=sTs;
    e.startTs=sTs; e.endTs=eTs;
    if(e.type!=="cardio" && eTs>sTs) e.actualSecs=Math.round((eTs-sTs)/1000);
  }
  saveDay(day); closeExEdit(); renderAll();
}
function renderExLog(){
  var day=getDay(), el=document.getElementById("ex-log"); if(!el) return;
  var bl=document.getElementById("burned-lbl2"); if(bl) bl.textContent="🔥 "+getBurned()+" kcal";
  el.innerHTML=(!day.exercises.length)?'<div class="empty">No workouts logged yet</div>':
    day.exercises.map(function(e){var det=exDetailStr(e);return '<details class="log-row"><summary class="log-row-sum"><span class="log-row-name">'+e.name+'</span><span class="log-row-sub">🔥 '+e.calories+' kcal'+(det?' · '+det:'')+'</span></summary>'+
      '<div class="log-row-actions"><button class="bs" onclick="editEx(\''+attrId(e.id)+'\')">Edit</button>'+
      '<button class="bd" onclick="removeEx(\''+attrId(e.id)+'\')">Remove</button></div></details>';}).join("");
}

// ── LOG: WATER ──────────────────────────────────────────────────────────
function addWater(oz){ var d=getDay(); d.waterOz=Math.min((d.waterOz||0)+oz,WATER_GOAL*1.5); saveDay(d); renderWater(); renderDash(); }
function removeWater(oz){ var d=getDay(); d.waterOz=Math.max((d.waterOz||0)-oz,0); saveDay(d); renderWater(); renderDash(); }
function addCustomWater(){ var i=document.getElementById("water-custom"); var oz=parseFloat(i.value); if(!oz||oz<=0) return; addWater(oz); i.value=""; }
function renderWater(){
  var oz=getDay().waterOz||0;
  var inl=document.getElementById("water-inline"); if(inl) inl.textContent=oz+" oz logged";
  var hint=document.getElementById("water-hint"), rem=WATER_GOAL-oz;
  if(!hint) return;
  if(oz===0){hint.textContent="Tap a button to log water";hint.style.color="#38bdf877";}
  else if(oz>=WATER_GOAL){hint.textContent="✓ Daily water goal reached!";hint.style.color="#6fcf97";}
  else{hint.textContent=rem+" oz ("+Math.ceil(rem/8)+" cups) to goal";hint.style.color="#38bdf877";}
}

// ── LOG: WEIGHT ─────────────────────────────────────────────────────────
function logWeight(){ var v=parseFloat(document.getElementById("wt-input").value); if(!v) return;
  var d=getDay(); d.weight=v; saveDay(d); document.getElementById("wt-input").value=""; renderAll(); renderWeightHistory(); }
function openWtModal(){ document.getElementById("wt-modal").style.display="flex"; }
function closeWtModal(){ document.getElementById("wt-modal").style.display="none"; }
function logWeightModal(){ var v=parseFloat(document.getElementById("wt-modal-in").value); if(!v) return;
  var d=getDay(); d.weight=v; saveDay(d); document.getElementById("wt-modal-in").value=""; closeWtModal(); renderAll(); renderWeightHistory(); }
function renderWeightHistory(){
  var el=document.getElementById("wt-history"); if(!el) return;
  var keys=Object.keys(appData).filter(function(k){return /^\d{4}-\d{2}-\d{2}$/.test(k) && appData[k].weight!=null && appData[k].weight!=="";}).sort().reverse().slice(0,8);
  if(!keys.length){ el.innerHTML=""; return; }
  el.innerHTML = '<div class="row-sub" style="margin-bottom:6px">Recent weigh-ins</div>'+keys.map(function(k,i){
    var w=appData[k].weight;
    var diff = (i<keys.length-1) ? (w-appData[keys[i+1]].weight) : null;
    var diffStr = diff==null ? "" : (diff===0 ? " · no change" : " · "+(diff>0?"+":"")+diff.toFixed(1)+" lb");
    var diffColor = diff==null ? "#666" : (diff<0 ? "#4ade80" : (diff>0 ? "#f87171" : "#666"));
    return '<div class="row"><div class="row-name" style="font-size:11px">'+prettyDate(k)+'</div><div class="row-sub">'+w+' lb<span style="color:'+diffColor+'">'+diffStr+'</span></div></div>';
  }).join("");
}

// ── LOG: BODY COMP (body fat / muscle / water / bone from smart scale) ──
function logBodyComp(){
  var d=getDay(); d.bodyComp=d.bodyComp||{};
  var fields={bodyFat:"bc-bodyfat",muscle:"bc-muscle",water:"bc-water"};
  var any=false;
  Object.keys(fields).forEach(function(k){
    var v=document.getElementById(fields[k]).value;
    if(v!==""){ d.bodyComp[k]=parseFloat(v); any=true; }
  });
  if(!any) return;
  saveDay(d);
  Object.keys(fields).forEach(function(k){ document.getElementById(fields[k]).value=""; });
  var m=document.getElementById("bc-msg"); m.textContent="✓ Body comp saved"; setTimeout(function(){m.textContent="";},2500);
  renderBodyCompHistory();
}
function renderBodyComp(){
  var bc=getDay().bodyComp||{};
  document.getElementById("bc-bodyfat").value=(bc.bodyFat!==undefined)?bc.bodyFat:"";
  document.getElementById("bc-muscle").value=(bc.muscle!==undefined)?bc.muscle:"";
  document.getElementById("bc-water").value=(bc.water!==undefined)?bc.water:"";
  renderBodyCompHistory();
}
function renderBodyCompHistory(){
  var keys=Object.keys(appData).filter(function(k){return appData[k].bodyComp&&Object.keys(appData[k].bodyComp).length;}).sort().slice(-8).reverse();
  var el=document.getElementById("bc-history");
  if(!el) return;
  el.innerHTML = (!keys.length)?'':'<div class="row-sub" style="margin-bottom:6px">Recent body comp</div>'+keys.map(function(k){
    var b=appData[k].bodyComp, w=appData[k].weight;
    var parts=[];
    if(w) parts.push(w+" lb");
    if(b.bodyFat!==undefined) parts.push(b.bodyFat+"% BF");
    if(b.muscle!==undefined) parts.push(b.muscle+" lb muscle");
    if(b.water!==undefined) parts.push(b.water+"% water");
    return '<div class="row"><div class="row-name" style="font-size:11px">'+prettyDate(k)+'</div><div class="row-sub">'+parts.join(" · ")+'</div></div>';
  }).join("");
}

// ── LOG: WELLNESS ───────────────────────────────────────────────────────
function setMedType(el){ medType=el.dataset.type;
  document.querySelectorAll(".med-type-btn").forEach(function(b){b.classList.toggle("sel",b===el);}); }
// ── Multiple RHR / BP readings per day ──────────────────────────────────
function _nowTime(){ var d=new Date(); var h=d.getHours(),mi=d.getMinutes(); var ap=h>=12?"PM":"AM"; var h12=h%12; if(h12===0)h12=12; return h12+":"+(mi<10?"0":"")+mi+" "+ap; }
function addRhrReading(){
  var v=parseInt(document.getElementById("rhr-in").value,10); if(isNaN(v)) return;
  var d=getDay(); d.wellness=d.wellness||{}; d.wellness.rhrLog=d.wellness.rhrLog||[];
  d.wellness.rhrLog.push({t:_nowTime(),v:v});
  delete d.wellness.restingHR; // migrate away from single-value field
  saveDay(d);
  document.getElementById("rhr-in").value="";
  var m=document.getElementById("well-msg"); m.textContent="✓ Reading added"; setTimeout(function(){m.textContent="";},2000);
  renderRhrHistory(); renderDash();
}
function delRhrReading(idx){
  var d=getDay(); if(!d.wellness||!d.wellness.rhrLog) return;
  d.wellness.rhrLog.splice(idx,1); saveDay(d); renderRhrHistory(); renderDash();
}
function addBpReading(){
  var sys=parseInt(document.getElementById("bp-sys-in").value,10), dia=parseInt(document.getElementById("bp-dia-in").value,10);
  if(isNaN(sys)||isNaN(dia)) return;
  var d=getDay(); d.wellness=d.wellness||{}; d.wellness.bpLog=d.wellness.bpLog||[];
  d.wellness.bpLog.push({t:_nowTime(),sys:sys,dia:dia});
  delete d.wellness.bp; // migrate away from single-value field
  saveDay(d);
  document.getElementById("bp-sys-in").value=""; document.getElementById("bp-dia-in").value="";
  var tag=document.getElementById("bp-live-tag"); if(tag) tag.textContent="";
  var m=document.getElementById("well-msg"); m.textContent="✓ Reading added"; setTimeout(function(){m.textContent="";},2000);
  renderBpHistory(); renderDash();
}
function delBpReading(idx){
  var d=getDay(); if(!d.wellness||!d.wellness.bpLog) return;
  d.wellness.bpLog.splice(idx,1); saveDay(d); renderBpHistory(); renderDash();
}
// Day-level readings, including legacy single-value entries for old logs
function _dayRhrReadings(d){
  if(!d||!d.wellness) return [];
  if(d.wellness.rhrLog&&d.wellness.rhrLog.length) return d.wellness.rhrLog;
  if(d.wellness.restingHR!=null) return [{t:"",v:d.wellness.restingHR}];
  return [];
}
function _dayBpReadings(d){
  if(!d||!d.wellness) return [];
  if(d.wellness.bpLog&&d.wellness.bpLog.length) return d.wellness.bpLog;
  if(d.wellness.bp&&d.wellness.bp.sys!=null) return [{t:"",sys:d.wellness.bp.sys,dia:d.wellness.bp.dia}];
  return [];
}
function saveMeditation(){
  var mins=parseInt(document.getElementById("med-mins").value)||0; if(!mins) return;
  var d=getDay(); d.meditation=d.meditation||[];
  d.meditation.push({mins:mins,type:medType||"Silent",clarity:wellnessRatings.medClarity||0});
  saveDay(d);
  document.getElementById("med-mins").value=""; medType=""; wellnessRatings.medClarity=0;
  document.querySelectorAll(".med-type-btn").forEach(function(b){b.classList.remove("sel");});
  var m=document.getElementById("med-msg"); m.textContent="✓ Session logged"; setTimeout(function(){m.textContent="";},2500);
  renderMedHistory();
}
function renderMedHistory(){
  var med=getDay().meditation||[], el=document.getElementById("med-history");
  el.innerHTML = (!med.length)?'':med.map(function(s){return '<div class="row"><div><div class="row-name">'+s.type+'</div>'+
    '<div class="row-sub">'+s.mins+' min'+(s.clarity?' · clarity '+s.clarity+'/5':'')+'</div></div></div>';}).join("");
}
function renderWellness(){
  var w=getDay().wellness||{};
  document.getElementById("rhr-in").value="";
  document.getElementById("bp-sys-in").value="";
  document.getElementById("bp-dia-in").value="";
  renderRhrHistory();
  renderBpHistory();
}
function liveBpCheck(){
  var tag=document.getElementById("bp-live-tag"); if(!tag) return;
  var sys=parseInt(document.getElementById("bp-sys-in").value,10), dia=parseInt(document.getElementById("bp-dia-in").value,10);
  if(isNaN(sys)||isNaN(dia)){ tag.textContent=""; return; }
  var c=bpCategory(sys,dia);
  tag.textContent=c.label; tag.style.color=c.color;
}
function bpCategory(sys,dia){
  if(sys>=180||dia>=120) return {label:"Crisis",color:"#f87171"};
  if(sys>=140||dia>=90)  return {label:"High (Stage 2)",color:"#fb923c"};
  if(sys>=130||dia>=80)  return {label:"High (Stage 1)",color:"#fbbf24"};
  if(sys>=120&&dia<80)   return {label:"Elevated",color:"#facc15"};
  if(sys<90||dia<60)     return {label:"Low",color:"#60a5fa"};
  return {label:"Normal",color:"#4ade80"};
}
function renderBpHistory(){
  var el=document.getElementById("bp-history"); if(!el) return;
  var todayReadings=_dayBpReadings(getDay());
  var todayHtml=todayReadings.length?('<div class="row-sub" style="margin-bottom:6px">Today\'s readings</div>'+todayReadings.map(function(r,i){
    var c=bpCategory(r.sys,r.dia);
    return '<div class="row"><div class="row-name" style="font-size:11px">'+(r.t||"—")+'</div><div class="row-sub" style="display:flex;align-items:center;gap:6px">'+r.sys+'/'+r.dia+' mmHg &nbsp; <span style="color:'+c.color+';font-weight:600">'+c.label+'</span>'+(getDay().wellness.bpLog?' <span onclick="delBpReading('+i+')" style="cursor:pointer;color:#8b8b9c;margin-left:4px">✕</span>':'')+'</div></div>';
  }).join(""))+'<div style="height:8px"></div>':'';
  var keys=Object.keys(appData).filter(function(k){return k!==activeDate && _dayBpReadings(appData[k]).length;}).sort().slice(-5).reverse();
  var pastHtml=keys.length?('<div class="row-sub" style="margin-bottom:6px">Recent days</div>'+keys.map(function(k){
    var readings=_dayBpReadings(appData[k]);
    return readings.map(function(r){
      var c=bpCategory(r.sys,r.dia);
      return '<div class="row"><div class="row-name" style="font-size:11px">'+prettyDate(k)+(r.t?' · '+r.t:'')+'</div><div class="row-sub">'+r.sys+'/'+r.dia+' mmHg &nbsp; <span style="color:'+c.color+';font-weight:600">'+c.label+'</span></div></div>';
    }).join("");
  }).join("")):'';
  el.innerHTML = todayHtml+pastHtml;
}
function rhrCategory(bpm){
  if(bpm<60)  return {label:"Athletic",color:"#4ade80"};
  if(bpm<=100)return {label:"Normal",color:"#6fcf97"};
  if(bpm<=110)return {label:"Elevated",color:"#fbbf24"};
  return {label:"High",color:"#f87171"};
}
function renderRhrHistory(){
  var el=document.getElementById("rhr-history"); if(!el) return;
  var todayReadings=_dayRhrReadings(getDay());
  var todayHtml=todayReadings.length?('<div class="row-sub" style="margin-bottom:6px">Today\'s readings</div>'+todayReadings.map(function(r,i){
    var c=rhrCategory(r.v);
    return '<div class="row"><div class="row-name" style="font-size:11px">'+(r.t||"—")+'</div><div class="row-sub" style="display:flex;align-items:center;gap:6px">'+r.v+' bpm &nbsp; <span style="color:'+c.color+';font-weight:600">'+c.label+'</span>'+(getDay().wellness.rhrLog?' <span onclick="delRhrReading('+i+')" style="cursor:pointer;color:#8b8b9c;margin-left:4px">✕</span>':'')+'</div></div>';
  }).join(""))+'<div style="height:8px"></div>':'';
  var keys=Object.keys(appData).filter(function(k){return k!==activeDate && _dayRhrReadings(appData[k]).length;}).sort().slice(-5).reverse();
  var pastHtml=keys.length?('<div class="row-sub" style="margin-bottom:6px">Recent days</div>'+keys.map(function(k){
    var readings=_dayRhrReadings(appData[k]);
    return readings.map(function(r){
      var c=rhrCategory(r.v);
      return '<div class="row"><div class="row-name" style="font-size:11px">'+prettyDate(k)+(r.t?' · '+r.t:'')+'</div><div class="row-sub">'+r.v+' bpm &nbsp; <span style="color:'+c.color+';font-weight:600">'+c.label+'</span></div></div>';
    }).join("");
  }).join("")):'';
  el.innerHTML = todayHtml+pastHtml;
}

// ── LOG: MEASUREMENTS ───────────────────────────────────────────────────
function logMeasurements(){
  var d=getDay(); d.measurements=d.measurements||{};
  ["waist","chest","hips","thighs","neck","biceps","bicepsFlexed"].forEach(function(k){
    var v=document.getElementById("m-"+k).value; if(v!=="") d.measurements[k]=v;
  });
  saveDay(d);
  var m=document.getElementById("measure-msg"); m.textContent="✓ Measurements saved"; setTimeout(function(){m.textContent="";},2500);
  renderMeasurements();
  try{ renderWeighinBanner(); }catch(e){ftCaught(e,'logMeasurements');}
}
function renderMeasurements(){
  var ms=getDay().measurements||{};
  ["waist","chest","hips","thighs","neck","biceps","bicepsFlexed"].forEach(function(k){ var el=document.getElementById("m-"+k); if(el) el.value=ms[k]||""; });
  // recent waist trend
  var keys=Object.keys(appData).filter(function(k){return appData[k].measurements&&appData[k].measurements.waist;}).sort().slice(-5);
  var el=document.getElementById("measurements-history");
  el.innerHTML = (!keys.length)?'':'<div class="row-sub" style="margin-bottom:6px">Recent waist</div>'+keys.map(function(k){
    return '<div class="row"><div class="row-name" style="font-size:11px">'+prettyDate(k)+'</div><div class="row-sub">'+appData[k].measurements.waist+'"</div></div>';
  }).join("");
}

// ── LOG: SUPPLEMENTS ────────────────────────────────────────────────────
function toggleSupp(id){ var d=getDay(); d.supplements=d.supplements||{}; d.supplements[id]=!d.supplements[id]; saveDay(d); renderSupps(); renderDash(); }
function renderSupps(){
  var sup=getDay().supplements||{};
  if(!SUPPS.length){ document.getElementById("supp-list").innerHTML='<div style="text-align:center;color:#8b8b9c;font-size:11px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;padding:10px 0">Add supplements in Settings below ↓</div>'; return; }
  document.getElementById("supp-list").innerHTML=SUPPS.map(function(s){
    var on=!!sup[s.id];
    return '<div class="row" onclick="toggleSupp(\''+s.id+'\')" style="cursor:pointer">'+
      '<div><div class="row-name">'+s.emoji+' '+s.name+'</div><div class="row-sub">'+s.desc+'</div></div>'+
      '<div style="width:26px;height:26px;border-radius:7px;border:1px solid '+(on?"#6fcf97":"#38383a")+';background:'+(on?"#6fcf97":"transparent")+';color:#1a1a1c;display:flex;align-items:center;justify-content:center;font-weight:900">'+(on?"✓":"")+'</div></div>';
  }).join("");
}

// ── LOG: DISTANCE TRACKER (GPS + manual) ────────────────────────────────
var trk = {active:false, paused:false, activity:"ride", watchId:null,
           startTs:0, elapsedMs:0, lastPt:null, distM:0, wakeLock:null, ticker:null, ruckLb:0};

// Persist the trackable parts of trk state (not watchId/wakeLock/ticker, which
// are runtime handles that can't survive a reload) so an in-progress GPS
// session — distance, elapsed time, last known position — isn't lost outright
// if the tab gets backgrounded/killed or the page reloads mid-walk/ride.
function trkPersist(){
  try{
    if(!trk.active){ localStorage.removeItem("trk_session"); return; }
    localStorage.setItem("trk_session", JSON.stringify({
      active:trk.active, paused:trk.paused, activity:trk.activity,
      startTs:trk.startTs, elapsedMs:trk.elapsedMs, lastPt:trk.lastPt, distM:trk.distM, ruckLb:trk.ruckLb
    }));
  }catch(e){ftCaught(e,'trkPersist');}
}
function trkTryRestore(){
  try{
    var raw=localStorage.getItem("trk_session"); if(!raw) return;
    var s=JSON.parse(raw); if(!s||!s.active) return;
    trk.active=true; trk.paused=true; // always resume paused — GPS watch needs a fresh user tap to reacquire cleanly
    trk.activity=s.activity||"ride"; trk.elapsedMs=(s.elapsedMs||0)+(s.paused?0:(Date.now()-(s.startTs||Date.now())));
    trk.distM=s.distM||0; trk.lastPt=s.lastPt||null; trk.startTs=Date.now(); trk.ruckLb=s.ruckLb||0;
    var rideBtn=document.getElementById("trk-ride"), walkBtn=document.getElementById("trk-walk"), ruckBtn=document.getElementById("trk-ruck"), runBtn=document.getElementById("trk-run");
    if(rideBtn&&walkBtn&&ruckBtn){ rideBtn.classList.toggle("sel",trk.activity==="ride"); walkBtn.classList.toggle("sel",trk.activity==="walk"); ruckBtn.classList.toggle("sel",trk.activity==="ruck"); if(runBtn) runBtn.classList.toggle("sel",trk.activity==="run"); }
    var distEl=document.getElementById("trk-dist"); if(distEl) distEl.style.color = trk.activity==="ride" ? "#fb923c" : (trk.activity==="ruck" ? "#c4b5fd" : (trk.activity==="run" ? "#f472b6" : "#6fcf97"));
    var ruckLbEl=document.getElementById("trk-ruck-lb"); if(ruckLbEl){ ruckLbEl.style.display = trk.activity==="ruck" ? "block" : "none"; if(trk.ruckLb) ruckLbEl.value=trk.ruckLb; }
    var ivlPanelR=document.getElementById('ivl-panel'); if(ivlPanelR) ivlPanelR.style.display = (trk.activity==="ride"||trk.activity==="walk"||trk.activity==="run") ? "block" : "none";
    var startBtn=document.getElementById("trk-start"), pauseBtn=document.getElementById("trk-pause"), finishBtn=document.getElementById("trk-finish");
    if(startBtn) startBtn.style.display="none";
    if(pauseBtn){ pauseBtn.style.display="block"; pauseBtn.textContent="Resume"; }
    if(finishBtn) finishBtn.style.display="block";
    trkUpdate();
    trkStatus("Recovered a session from before reload — tap Resume to keep tracking, or Finish to save what you have","#fbbf24");
  }catch(e){ftCaught(e,'trkTryRestore');}
}

function setTrackActivity(a){
  if(trk.active) return; // don't switch mid-session
  trk.activity=a;
  document.getElementById("trk-ride").classList.toggle("sel",a==="ride");
  document.getElementById("trk-walk").classList.toggle("sel",a==="walk");
  var ruckBtn=document.getElementById("trk-ruck"); if(ruckBtn) ruckBtn.classList.toggle("sel",a==="ruck");
  var runBtn=document.getElementById("trk-run"); if(runBtn) runBtn.classList.toggle("sel",a==="run");
  document.getElementById("trk-dist").style.color = a==="ride" ? "#fb923c" : (a==="ruck" ? "#c4b5fd" : (a==="run" ? "#f472b6" : "#6fcf97"));
  var ruckLbEl=document.getElementById("trk-ruck-lb"); if(ruckLbEl) ruckLbEl.style.display = a==="ruck" ? "block" : "none";
  // Intervals apply to rides, plain walks, and runs (steady pace is the point of a ruck, so skip there)
  var ivlPanel=document.getElementById('ivl-panel'); if(ivlPanel) ivlPanel.style.display = (a==="ride"||a==="walk"||a==="run") ? "block" : "none";
  var ivlHint=document.getElementById('ivl-hint'); if(ivlHint) ivlHint.textContent = a==="walk" ? "Great for interval walking — try 1:00 push / 1:30 ease" : (a==="run" ? "Run/walk intervals — try 1:00 push / 2:00 ease while building up" : "Optional push/ease surges");
  if(a==="ruck"){ ivlOff(); }
}
// ── RIDE INTERVALS (push/ease surge intervals layered on top of GPS tracking) ──
var ivl = {on:false, work:60, rest:120, rounds:6, phase:null, phaseEndsAt:0, roundsDone:0, remainMs:0, label:'', started:false};
var IVL_PRESETS = {
  short:  {work:30,  rest:90,  rounds:8, label:'30s push / 90s ease \u00d7 8'},
  std:    {work:60,  rest:120, rounds:6, label:'1:00 push / 2:00 ease \u00d7 6'},
  long:   {work:120, rest:180, rounds:5, label:'2:00 push / 3:00 ease \u00d7 5'},
  walk1:  {work:60,  rest:90,  rounds:9, label:'1:00 push / 1:30 ease \u00d7 9'}
};
function ivlSetPreset(key){
  var p=IVL_PRESETS[key]; if(!p) return;
  ivl.work=p.work; ivl.rest=p.rest; ivl.rounds=p.rounds; ivl.label=p.label; ivl.on=true; ivl.started=false;
  document.querySelectorAll('.ivl-preset').forEach(function(b){b.style.border='1px solid #ffffff1a';b.style.background='transparent';b.style.color='#ccc';});
  var btn=document.getElementById('ivl-preset-'+key); if(btn){btn.style.border='1px solid #fb923c';btn.style.background='#fb923c18';btn.style.color='#fb923c';}
  if(trk.active && (trk.activity==='ride'||trk.activity==='walk'||trk.activity==='run') && !trk.paused) ivlBegin();
  ivlRenderStatus();
}
function ivlSetCustom(){
  var w=parseInt(document.getElementById('ivl-c-work').value)||0;
  var r=parseInt(document.getElementById('ivl-c-rest').value)||0;
  var n=parseInt(document.getElementById('ivl-c-rounds').value)||0;
  if(w<=0||r<=0||n<=0){ return; }
  ivl.work=w; ivl.rest=r; ivl.rounds=n; ivl.label=w+'s push / '+r+'s ease \u00d7 '+n; ivl.on=true; ivl.started=false;
  document.querySelectorAll('.ivl-preset').forEach(function(b){b.style.border='1px solid #ffffff1a';b.style.background='transparent';b.style.color='#ccc';});
  if(trk.active && (trk.activity==='ride'||trk.activity==='walk'||trk.activity==='run') && !trk.paused) ivlBegin();
  ivlRenderStatus();
}
function ivlOff(){
  ivl.on=false; ivl.phase=null; ivl.started=false;
  document.querySelectorAll('.ivl-preset').forEach(function(b){b.style.border='1px solid #ffffff1a';b.style.background='transparent';b.style.color='#ccc';});
  ivlRenderStatus();
}
function ivlBeep(freq,durMs){
  try{
    var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    if(!ivl._ctx) ivl._ctx=new AC();
    var ctx=ivl._ctx, o=ctx.createOscillator(), g=ctx.createGain();
    o.frequency.value=freq; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.15,ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+durMs/1000);
    o.start(); o.stop(ctx.currentTime+durMs/1000);
  }catch(e){ftCaught(e,'ivlBeep');}
}
function ivlCue(phase){
  try{ if(navigator.vibrate) navigator.vibrate(phase==='work'?[220]:[110,90,110,90,110]); }catch(e){}
  if(phase==='work') ivlBeep(880,220); else ivlBeep(440,300);
}
function ivlBegin(){
  if(!ivl.on) return;
  ivl.phase='work'; ivl.roundsDone=0; ivl.phaseEndsAt=Date.now()+ivl.work*1000; ivl.started=true;
  ivlCue('work');
}
function ivlPauseFreeze(){
  if(!ivl.on||!ivl.phase) return;
  ivl.remainMs=Math.max(ivl.phaseEndsAt-Date.now(),0);
}
function ivlResume(){
  if(!ivl.on||!ivl.phase) return;
  ivl.phaseEndsAt=Date.now()+ivl.remainMs;
}
function ivlTick(){
  if(!ivl.on||!ivl.phase) return;
  var now=Date.now();
  if(now>=ivl.phaseEndsAt){
    if(ivl.phase==='work'){
      ivl.phase='rest'; ivl.phaseEndsAt=now+ivl.rest*1000; ivlCue('rest');
    } else {
      ivl.roundsDone++;
      if(ivl.roundsDone>=ivl.rounds){ ivl.phase='done'; try{ if(navigator.vibrate) navigator.vibrate([200,100,200,100,200]); }catch(e){} }
      else { ivl.phase='work'; ivl.phaseEndsAt=now+ivl.work*1000; ivlCue('work'); }
    }
  }
  ivlRenderStatus();
}
function ivlRenderStatus(){
  var el=document.getElementById('ivl-status'); if(!el) return;
  if(!ivl.on){ el.textContent=''; el.style.color='#555'; return; }
  if(!trk.active){ el.textContent='Intervals armed: '+ivl.label+' \u2014 starts when you tap Start'; el.style.color='#888'; return; }
  if(ivl.phase==='done'){ el.textContent='\ud83c\udfc1 Intervals complete \u2014 '+ivl.rounds+'/'+ivl.rounds+' rounds'; el.style.color='#4ade80'; return; }
  var remain=Math.max(Math.ceil((ivl.phaseEndsAt-Date.now())/1000),0);
  var m=Math.floor(remain/60), s=remain%60;
  var tstr=m+':'+String(s).padStart(2,'0');
  if(ivl.phase==='work'){ el.textContent='\ud83d\udd25 PUSH \u2014 '+tstr+'  (round '+(ivl.roundsDone+1)+'/'+ivl.rounds+')'; el.style.color='#fb923c'; }
  else { el.textContent='\ud83d\ude0c EASE \u2014 '+tstr+'  (round '+(ivl.roundsDone+1)+'/'+ivl.rounds+')'; el.style.color='#6fcf97'; }
}

function trkStatus(msg,color){ var s=document.getElementById('trk-status'); s.textContent=msg; s.style.color=color||'#666'; }
function _hav(a,b){
  var R=6371000, toR=Math.PI/180;
  var dLa=(b.lat-a.lat)*toR, dLo=(b.lng-a.lng)*toR, la1=a.lat*toR, la2=b.lat*toR;
  var h=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(la1)*Math.cos(la2)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2*R*Math.asin(Math.sqrt(h));
}
function trkReqWake(){ try{ if("wakeLock" in navigator) navigator.wakeLock.request("screen").then(function(w){trk.wakeLock=w;}).catch(function(){}); }catch(e){} }
function trkRelWake(){ try{ if(trk.wakeLock){ trk.wakeLock.release(); trk.wakeLock=null; } }catch(e){} }

function trkStart(){
  if(!navigator.geolocation){ trkStatus("GPS not available — use manual entry below","#f87171"); return; }
  trk.active=true; trk.paused=false; trk.startTs=Date.now(); trk.elapsedMs=0; trk.distM=0; trk.lastPt=null;
  if(trk.activity==='ruck'){ var rlb=document.getElementById("trk-ruck-lb"); trk.ruckLb=rlb?(parseFloat(rlb.value)||0):0; }
  document.getElementById("trk-start").style.display="none";
  document.getElementById("trk-pause").style.display="block";
  document.getElementById("trk-finish").style.display="block";
  document.getElementById("trk-pause").textContent="Pause";
  trkStatus("Acquiring GPS…","#fbbf24");
  trkReqWake();
  trk.watchId=navigator.geolocation.watchPosition(trkOnPos, trkOnErr, {enableHighAccuracy:true, maximumAge:1000, timeout:20000});
  trk.ticker=setInterval(trkTick,1000); trkTick();
  if((trk.activity==='ride'||trk.activity==='walk'||trk.activity==='run') && ivl.on) ivlBegin(); else { ivl.phase=null; }
  trkPersist();
}
function trkOnErr(e){
  if(e && e.code===1) trkStatus("Location permission denied — use manual entry","#f87171");
  else trkStatus("GPS signal weak — keep moving outdoors","#fbbf24");
}
function trkOnPos(p){
  if(!trk.active||trk.paused) return;
  var acc=p.coords.accuracy;
  var pt={lat:p.coords.latitude, lng:p.coords.longitude, t:p.timestamp||Date.now()};
  if(acc>35){ trkStatus("Weak GPS (±"+Math.round(acc)+"m) — waiting for better fix","#fbbf24"); return; }
  if(trk.lastPt){
    var d=_hav(trk.lastPt,pt);
    var dt=Math.max((pt.t-trk.lastPt.t)/1000,0.5);
    var spd=d/dt; // m/s
    var cap   = trk.activity==="ride" ? 25 : (trk.activity==="run" ? 8.5 : 6);   // ~56mph ride / ~19mph sprint ceiling / ~13mph walk ceiling
    var floor = trk.activity==="ride" ? 3 : 1;    // min meters per fix to count as real movement
    if(d>=floor && spd<=cap){ trk.distM+=d; trk.lastPt=pt; }   // real movement
    else if(spd>cap){ /* implausible jump — drop point, keep anchor */ }
    else { /* below floor = standing jitter — advance anchor, add no distance */ trk.lastPt=pt; }
  } else { trk.lastPt=pt; }
  trkStatus("Tracking · GPS ±"+Math.round(acc)+"m","#6fcf97");
  trkUpdate();
  trkPersist();
}
function trkTick(){
  if(trk.active && !trk.paused){ /* elapsed advances live via startTs */ ivlTick(); }
  trkUpdate();
  trkPersist();
}
function trkElapsedMs(){ return trk.elapsedMs + ((trk.active && !trk.paused) ? (Date.now()-trk.startTs) : 0); }
function trkUpdate(){
  var miles=trk.distM/1609.344;
  document.getElementById("trk-dist").textContent=miles.toFixed(2);
  var ms=trkElapsedMs(), sec=Math.floor(ms/1000), m=Math.floor(sec/60), s=sec%60;
  document.getElementById("trk-time").textContent=m+":"+String(s).padStart(2,"0");
  var pace=document.getElementById("trk-pace");
  if(miles>0.02){
    if(trk.activity==="ride"){ var mph=miles/(ms/3600000); pace.textContent=mph.toFixed(1)+" mph"; }
    else { var pm=(ms/60000)/miles; var pmM=Math.floor(pm), pmS=Math.round((pm-pmM)*60); pace.textContent=pmM+":"+String(pmS).padStart(2,"0")+" /mi"; }
  } else pace.textContent = trk.activity==="ride" ? "— mph" : "— /mi";
}
function trkTogglePause(){
  if(!trk.active) return;
  if(trk.paused){
    trk.paused=false; trk.startTs=Date.now(); document.getElementById("trk-pause").textContent="Pause"; trkReqWake(); trkStatus("Resumed","#6fcf97");
    if(trk.watchId==null && navigator.geolocation){ trk.watchId=navigator.geolocation.watchPosition(trkOnPos, trkOnErr, {enableHighAccuracy:true, maximumAge:1000, timeout:20000}); }
    if(!trk.ticker){ trk.ticker=setInterval(trkTick,1000); }
    ivlResume();
  }
  else { trk.paused=true; trk.elapsedMs+=Date.now()-trk.startTs; document.getElementById("trk-pause").textContent="Resume"; trkStatus("Paused","#888"); ivlPauseFreeze(); }
  trkUpdate();
  ivlRenderStatus();
  trkPersist();
}
function trkStop(){
  if(trk.watchId!=null){ navigator.geolocation.clearWatch(trk.watchId); trk.watchId=null; }
  if(trk.ticker){ clearInterval(trk.ticker); trk.ticker=null; }
  trkRelWake();
  trk.active=false; trk.paused=false;
  document.getElementById("trk-start").style.display="block";
  document.getElementById("trk-pause").style.display="none";
  document.getElementById("trk-finish").style.display="none";
  try{ localStorage.removeItem("trk_session"); }catch(e){ftCaught(e,'trkStop');}
  ivl.phase=null;
}
function trkFinish(){
  if(trk._finishing) return;
  trk._finishing=true;
  var miles=+(trk.distM/1609.344).toFixed(2);
  var dur=Math.round(trkElapsedMs()/60000);
  var ivlData=ivl.started?{label:ivl.label,work:ivl.work,rest:ivl.rest,rounds:ivl.rounds,roundsDone:ivl.roundsDone}:null;
  var ivlNote=ivlData?(' \u00b7 Intervals: '+ivl.label+' ('+ivl.roundsDone+'/'+ivl.rounds+' rounds completed)'):'';
  trkStop();
  if(miles<=0 && dur<=0){ trkStatus("Nothing to save",""); trkReset(); trk._finishing=false; return; }
  trkCommit(miles,dur,"GPS tracked"+ivlNote,null,ivlData);
  trkReset();
  ivlOff();
  var _lbl=trk.activity==="ride"?"ride":(trk.activity==="ruck"?"ruck":(trk.activity==="run"?"run":"walk"));
  trkStatus("✓ Saved "+miles.toFixed(2)+" mi "+_lbl,"#6fcf97");
  trk._finishing=false;
}
function trkReset(){ trk.distM=0; trk.elapsedMs=0; trk.lastPt=null; trkUpdate(); }
function trkSaveManual(){
  var miles=parseFloat(document.getElementById("trk-m-miles").value)||0;
  var dur=parseInt(document.getElementById("trk-m-min").value)||0;
  var avgHr=parseInt((document.getElementById("trk-m-hr")||{}).value)||0;
  if(trk.activity==='ruck'){ var rlb=document.getElementById("trk-ruck-lb"); trk.ruckLb=rlb?(parseFloat(rlb.value)||0):0; }
  if(miles<=0 && dur<=0){ trkStatus("Enter miles or minutes first","#fbbf24"); return; }
  trkCommit(+miles.toFixed(2),dur,"manual",avgHr);
  document.getElementById("trk-m-miles").value=""; document.getElementById("trk-m-min").value="";
  var hrEl=document.getElementById("trk-m-hr"); if(hrEl) hrEl.value="";
  var zoneMsg="";
  if(avgHr && (trk.activity==="ride"||trk.activity==="run")){ var z=dsHrZone(avgHr); if(z) zoneMsg=" \u2014 "+z.zone+" ("+Math.round(z.pct)+"% max HR)"; }
  var _lbl=trk.activity==="ride"?"ride":(trk.activity==="ruck"?"ruck":(trk.activity==="run"?"run":"walk"));
  trkStatus("✓ Saved "+miles.toFixed(2)+" mi "+_lbl+" (manual)"+zoneMsg,"#6fcf97");
}
function trkCommit(miles,dur,source,avgHr,intervals){
  var day=getDay();
  var _startTs=trk.startTs||null, _endTs=Date.now();
  if(trk.activity==="ride"){
    day.rides=day.rides||[];
    var rideEntry={miles:miles,duration:dur,effort:"",daughter:false,notes:source};
    if(avgHr) rideEntry.avgHr=avgHr;
    if(intervals) rideEntry.intervals=intervals;
    day.rides.push(rideEntry);
    var rideCals = dur ? calAdj(dur*4.5) : calAdj(miles*48.25);
    if(miles>0 || dur>0) dsAddEx(day,{name:"Mountain Bike Ride — "+miles.toFixed(2)+" mi"+(dur?" ("+dur+" min)":""),calories:rideCals,type:"cardio",id:Date.now().toString(),startTs:_startTs,endTs:_endTs});
  } else if(trk.activity==="ruck"){
    // Baseline ~7.7 cal/min at 15 lb (matches the prescribed 230 kcal/30min Rucked Walk),
    // scaled up ~0.9% per lb over/under that reference load.
    var lb = trk.ruckLb || 15;
    var lbMult = 1 + (lb-15)*0.009;
    var cals = dur ? calAdj(dur*7.7*lbMult) : calAdj(miles*115*lbMult);
    var walkMin = dur>0 ? dur : Math.round(miles*22);
    dsAddEx(day,{name:"Rucked Walk — "+miles.toFixed(2)+" mi"+(dur?" ("+dur+" min)":"")+(lb?" · "+lb+" lb":""),calories:cals,type:"cardio",id:Date.now().toString(),reps:walkMin+" min",load:lb?(lb+" lb"):"",startTs:_startTs,endTs:_endTs});
  } else if(trk.activity==="run"){
    // ~10.5 cal/min baseline jog pace; scale up modestly with pace once distance+duration are both known
    var cals = dur ? calAdj(dur*10.5) : calAdj(miles*115);
    var runMin = dur>0 ? dur : Math.round(miles*11); // fallback est. (~11 min/mi easy jog) if only distance was logged
    var nm = "Run — "+miles.toFixed(2)+" mi"+(dur?" ("+dur+" min)":"");
    if(avgHr){ var z=dsHrZone(avgHr); if(z) nm += " \u2014 "+z.zone; }
    if(intervals) nm += " \u00b7 Run/walk: "+intervals.label+" ("+intervals.roundsDone+"/"+intervals.rounds+")";
    var runEx={name:nm,calories:cals,type:"cardio",id:Date.now().toString(),reps:runMin+" min",startTs:_startTs,endTs:_endTs};
    if(avgHr) runEx.avgHr=avgHr;
    dsAddEx(day,runEx);
  } else {
    var cals = dur ? calAdj(dur*6.5) : calAdj(miles*100);
    var walkMin = dur>0 ? dur : Math.round(miles*20); // fallback est. if only distance was logged (manual, no duration)
    var nm = "Walk — "+miles.toFixed(2)+" mi"+(dur?" ("+dur+" min)":"");
    if(intervals) nm += " \u00b7 Intervals: "+intervals.label+" ("+intervals.roundsDone+"/"+intervals.rounds+")";
    dsAddEx(day,{name:nm,calories:cals,type:"cardio",id:Date.now().toString(),reps:walkMin+" min",startTs:_startTs,endTs:_endTs});
  }
  saveDay(day); renderAll();
}
function renderTrackSummary(){
  // week-to-date distance from rides + walk + ruck exercise entries
  var wk=getWeekKeys(), rideMi=0, walkMi=0, ruckMi=0, sessions=0;
  wk.forEach(function(k){
    var d=appData[k]; if(!d) return;
    (d.rides||[]).forEach(function(r){ rideMi+=(+r.miles||0); if(+r.miles>0) sessions++; });
    (d.exercises||[]).forEach(function(e){
      var rm=(e.name||"").match(/^Rucked Walk — ([\d.]+) mi/);
      if(rm){ ruckMi+=parseFloat(rm[1])||0; sessions++; return; }
      var m=(e.name||"").match(/^Walk — ([\d.]+) mi/);
      if(m){ walkMi+=parseFloat(m[1])||0; sessions++; }
    });
  });
  var _dd=document.getElementById("dash-distance"); if(!_dd) return;
  _dd.innerHTML=
    '<div class="hsum-stat"><div class="hsum-val" style="color:#fb923c">'+rideMi.toFixed(1)+'</div><div class="hsum-lbl">Ride mi (7d)</div></div>'+
    '<div class="hsum-stat"><div class="hsum-val" style="color:#6fcf97">'+walkMi.toFixed(1)+'</div><div class="hsum-lbl">Walk mi (7d)</div></div>'+
    '<div class="hsum-stat"><div class="hsum-val" style="color:#c4b5fd">'+ruckMi.toFixed(1)+'</div><div class="hsum-lbl">Ruck mi (7d)</div></div>'+
    '<div class="hsum-stat"><div class="hsum-val" style="color:#a78bfa">'+(rideMi+walkMi+ruckMi).toFixed(1)+'</div><div class="hsum-lbl">Total mi (7d)</div></div>';
}


// keep wake lock alive if iOS drops it on tab refocus
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible" && trk.active && !trk.paused) trkReqWake(); });
document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible" && qtInterval && !qtPaused && qtEndTs!=null){
    try{ qtTick(); }catch(e){ftCaught(e,'startup');}
    qtReqWake();
  }
});

// ── LOG render (everything entry-side) ──────────────────────────────────
function renderLog(){
  var banner=document.getElementById("banner-log");
  if(isToday()){ banner.style.display="none"; } else { banner.style.display="flex"; document.getElementById("banner-log-lbl").textContent=prettyDate(activeDate); }
  renderFoodLog(); renderExLog(); renderWater(); renderWellness(); renderMedHistory(); renderMeasurements(); renderBodyComp(); renderWeightHistory(); renderSupps();
  document.getElementById("wt-input").value="";
  var _mt=dsMealTagGet(), _mtEl=document.getElementById("meal-tag-picker");
  if(_mtEl){ Array.prototype.forEach.call(_mtEl.children, function(btn){ btn.classList.toggle("on", btn.getAttribute("data-tag")===_mt); }); }
}

// ── SETTINGS ────────────────────────────────────────────────────────────
function saveHealthSettings(){
  var g=function(id){var e=document.getElementById(id);return e?(e.value||""):"";};
  var nm=g("ft-name-input").trim(); store.set("ft_name",nm); USER_NAME=nm;
  var hn=document.getElementById("hname"); if(hn) hn.textContent=(nm?nm:"Athlete")+" 💪";
  var pin=g("ft-pin-input").trim(); if(/^\d{4}$/.test(pin)){ store.set("ft_pin",pin); APP_PIN=pin; } else { store.set("ft_pin",""); APP_PIN=""; }
  var sw=parseFloat(g("ft-start-weight"))||0; if(sw>0){ store.set("ft_start_weight",sw); START_WEIGHT=sw; }
  var gw=parseFloat(g("ft-goal-weight"))||0; store.set("ft_goal_weight",gw||""); GOAL_WEIGHT=gw;
  [["cal-rest","calRest"],["cal-recovery","calRecovery"],["cal-active","calActive"],["cal-ride","calRide"]].forEach(function(pair){ var v=parseInt(g("ft-"+pair[0]))||0; if(v>0){ store.set("ft_"+pair[0].replace("-","_"),v); GOALS[pair[1]]=v; } });
  ["protein","carbs","fat","fiber","sodium","satfat","chol","burned"].forEach(function(k){ var v=parseInt(g("ft-"+k))||0; if(v>0){ store.set("ft_"+k,v); GOALS[k]=v; } });
  var w=parseInt(g("ft-water"))||0; if(w>0){ store.set("ft_water",w); WATER_GOAL=w; }
  var am=parseInt(g("ft-activity"))||0; if(am>0){ store.set("ft_activity_goal",am); ACTIVITY_GOAL=am; }
  var age=parseInt(g("ft-age"))||0; if(age>0){ store.set("ft_age",age); USER_AGE=age; }
  var mhr=parseInt(g("ft-maxhr"))||0; if(mhr>0){ store.set("ft_maxhr",mhr); USER_MAXHR=mhr; } else { store.set("ft_maxhr",""); USER_MAXHR=0; }
  var supps=[]; document.querySelectorAll(".ft-sup-inp").forEach(function(el,i){ if(el.value.trim()) supps.push({id:"s"+i,name:el.value.trim(),desc:"",emoji:"💊"}); });
  SUPPS=supps; store.set("ft_supps",JSON.stringify(supps));
  store.set("ft_cfg_ts", String(Date.now()));
  var msg=document.getElementById("ft-settings-msg"); if(msg){ msg.textContent="✓ Saved"; setTimeout(function(){msg.textContent="";},2500); }
  var b=document.getElementById("ft-open-sheet-btn"); if(b) b.style.display=SHEETS_DEPLOYMENT?"block":"none";
  pushConfig();
  renderAll();
}

function openHealthSheet(){
  window.open("https://docs.google.com/spreadsheets/", "_blank", "noopener");
}

function initHealthSettings(){
  var setv=function(id,val){var e=document.getElementById(id); if(e) e.value=val;};
  setv("ft-name-input", store.get("ft_name")||"");
  setv("ft-sheets-deployment", SHEETS_DEPLOYMENT);
  setv("ft-sheets-client-id", store.get("ft_sheets_client_id") || "");
  setv("ft-pin-input", store.get("ft_pin")||"");
  setv("ft-start-weight", store.get("ft_start_weight")||"");
  setv("ft-goal-weight", store.get("ft_goal_weight")||"");
  setv("ft-cal-rest", GOALS.calRest); setv("ft-cal-recovery", GOALS.calRecovery); setv("ft-cal-active", GOALS.calActive); setv("ft-cal-ride", GOALS.calRide); setv("ft-protein", GOALS.protein); setv("ft-carbs", GOALS.carbs);
  setv("ft-fat", GOALS.fat); setv("ft-fiber", GOALS.fiber); setv("ft-sodium", GOALS.sodium); setv("ft-satfat", GOALS.satfat); setv("ft-chol", GOALS.chol); setv("ft-burned", GOALS.burned); setv("ft-water", WATER_GOAL); setv("ft-activity", ACTIVITY_GOAL); setv("ft-age", USER_AGE||""); setv("ft-maxhr", USER_MAXHR||"");
  var wd=document.getElementById("ft-weighin-day"); if(wd) wd.value=WEIGHIN_DAY;
  var sups=document.querySelectorAll(".ft-sup-inp");
  for(var i=0;i<sups.length;i++) sups[i].value=(SUPPS[i]&&SUPPS[i].name)||"";
  if (store.get("ft_sheets_deployment")) { var b=document.getElementById("ft-open-sheet-btn"); if(b) b.style.display="block"; }
  var ts = store.get("ft_last_backup");
  var lbl = document.getElementById("bk-last");
  if (lbl) lbl.textContent = ts ? "Last backup: "+new Date(ts).toLocaleString() : "";
}

// ── BACKUP (push, then pull TODAY's row and show it) ────────────────────
async function doBackup(){
  var btn = document.getElementById("bk-btn"), status = document.getElementById("bk-status");
  btn.disabled = true;
  btn.textContent = "Backing up…";
  status.textContent = "Sending to Google Sheets…";
  try {
    await syncDaily();
    if (store.get("ft_config_pending")) await syncConfig();
    if (store.get("ft_workouts_pending")) await syncWorkouts();
    var now = new Date();
    store.set("ft_last_backup", now.toISOString());
    document.getElementById("bk-last").textContent = "Last backup: " + now.toLocaleString();
    status.textContent = "Google Sheets confirmed the backup.";
    fetchSheet(function(rows,ok){
      if (!ok) return;
      var row = rows.find(function(entry){ return entry.Date === todayKey(); });
      if (row) showTodayRow(row);
    });
  } catch(err) {
    status.textContent = "Backup failed. " + err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Backup Now";
  }
}
function showTodayRow(r){
  var cal=+r["Calories Eaten"]||0, prot=+r["Protein (g)"]||0, burn=+r["Calories Burned"]||0,
      water=+r["Water (oz)"]||0, wt=+r["Weight (lbs)"]||0, waist=r["Waist (in)"]||"";
  document.getElementById("bk-today-row").innerHTML=
    '<div class="hcard" style="margin-top:10px">'+
    '<div class="hdate">Today in the sheet — '+prettyDate(todayKey())+'</div>'+
    '<div class="hstats">'+
      '<div class="hstat"><div class="hstat-lbl">Calories</div><div class="hstat-val" style="color:#6fcf97">'+cal+'</div></div>'+
      '<div class="hstat"><div class="hstat-lbl">Protein</div><div class="hstat-val" style="color:#fbbf24">'+prot+'g</div></div>'+
      '<div class="hstat"><div class="hstat-lbl">Water</div><div class="hstat-val" style="color:#38bdf8">'+water+'oz</div></div>'+
    '</div>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+
      (burn>0?'<span class="tag tc">🔥 '+burn+' burned</span>':'')+
      (wt>0?'<span class="tag ts">⚖️ '+wt+' lbs</span>':'')+
      (waist?'<span class="tag tm">📏 '+waist+'"</span>':'')+
    '</div>'+
    (r["Foods"]?'<div class="hlbl">Foods</div><div class="hfoods">'+r["Foods"]+'</div>':'')+
    (r["Exercises"]?'<div class="hlbl">Workouts</div><div class="hfoods">'+r["Exercises"]+'</div>':'')+
    '</div>';
}
function clearLocalData(){
  if(!confirm("Clear all locally stored data on this device? Your Google Sheet backup is NOT affected.")) return;
  store.remove("ft_data"); appData={}; renderAll();
}

// ── PIN ─────────────────────────────────────────────────────────────────
var pinEntry="";
function pinKey(d){ if(pinEntry.length>=4) return; pinEntry+=d; pinDots(); if(pinEntry.length===4) setTimeout(checkPin,150); }
function pinDel(){ pinEntry=pinEntry.slice(0,-1); pinDots(); document.getElementById("pin-error").textContent=""; }
function pinDots(){ for(var i=0;i<4;i++) document.getElementById("d"+i).classList.toggle("filled",i<pinEntry.length); }
function checkPin(){
  if(!APP_PIN || pinEntry===APP_PIN){ document.getElementById("pin-screen").style.display="none"; sessionStorage.setItem("unlocked","1"); }
  else { document.getElementById("pin-error").textContent="Incorrect PIN"; pinEntry=""; pinDots();
    var dots=document.querySelector(".pin-dots"); dots.style.transform="translateX(-8px)";
    setTimeout(function(){dots.style.transform="translateX(8px)";},80);
    setTimeout(function(){dots.style.transform="translateX(0)";},200); }
}

// ── INIT ────────────────────────────────────────────────────────────────
(function(){ var need = APP_PIN && sessionStorage.getItem("unlocked")!=="1"; document.getElementById("pin-screen").style.display = need ? "flex" : "none"; })();

document.querySelectorAll(".tab-btn").forEach(function(btn){ btn.addEventListener("click",function(){ switchTab(btn.dataset.tab); }); });
// v501: hide Food / Yoga / Learn tabs from Settings → App (per device)
var FT_HIDEABLE_TABS=[['food','Food'],['yoga','Yoga'],['run','Run'],['meals','Learn']];
function ftHiddenTabs(){ try{ return JSON.parse(store.get('ft_hidden_tabs')||'[]')||[]; }catch(e){ ftCaught(e,'ftHiddenTabs'); return []; } }
function ftApplyHiddenTabs(){
  var hid=ftHiddenTabs();
  document.querySelectorAll('.tab-btn').forEach(function(b){ b.style.display=hid.indexOf(b.dataset.tab)>=0?'none':''; });
  var cur=document.querySelector('.tab-btn.active'); if(cur&&hid.indexOf(cur.dataset.tab)>=0){ try{ switchTab('today'); }catch(e){ftCaught(e,'ftApplyHiddenTabs');} }
  var box=document.getElementById('ft-tabtoggles'); if(box) box.innerHTML=FT_HIDEABLE_TABS.map(function(t){ var off=hid.indexOf(t[0])>=0;
    return '<button onclick="ftToggleTab(\''+t[0]+'\')" style="flex:1;min-width:90px;padding:9px 10px;border-radius:10px;cursor:pointer;font-size:12px;border:1px solid '+(off?'#ffffff2a':'#6fcf97')+';background:'+(off?'transparent':'#6fcf9718')+';color:'+(off?'#888':'#6fcf97')+'">'+(off?'Show ':'Hide ')+t[1]+'</button>'; }).join('');
}
function ftToggleTab(t){ var hid=ftHiddenTabs(), i=hid.indexOf(t); if(i>=0) hid.splice(i,1); else hid.push(t); store.set('ft_hidden_tabs',JSON.stringify(hid)); ftApplyHiddenTabs(); }
try{ ftApplyHiddenTabs(); }catch(e){ ftCaught(e,'startup'); }
// v579: Run tab — 10-week couch-to-5K for two. Checkoffs are saved on this device only.
var FT_RUN_WHO=['Dad','Daughter'];
// Each week is a list of [kind, seconds] pairs: r = run, w = walk
function ftRunRepeat(run,walk,n){ var a=[]; for(var i=0;i<n;i++) a.push(['r',run*60],['w',walk*60]); return a; }
var FT_RUN_WEEKS=[
  {t:'Run 1 min, walk 2 × 8',s:ftRunRepeat(1,2,8)},
  {t:'Run 1.5 min, walk 2 × 7',s:ftRunRepeat(1.5,2,7)},
  {t:'Run 2 min, walk 2 × 6',s:ftRunRepeat(2,2,6)},
  {t:'Run 3 min, walk 2 × 5',s:ftRunRepeat(3,2,5)},
  {t:'Run 5 min, walk 2 × 3',s:ftRunRepeat(5,2,3)},
  {t:'Run 8 min, walk 2 × 2',s:ftRunRepeat(8,2,2)},
  {t:'Run 10 min, walk 2 × 2',s:ftRunRepeat(10,2,2)},
  {t:'Run 15 min, walk 2, run 8',s:[['r',900],['w',120],['r',480]]},
  {t:'Run 25 min',s:[['r',1500]]},
  {t:'Run 30 min, then race (easy 20 min two days before)',s:[['r',1800]]}
];
// v580: two-panel figures for the Run tab. Each panel is written in left-panel coordinates.
function ftRunPic(a,b,lab,notes){ a.arrow=true; a.arrowLabel=lab; return dsPic2(a,b,notes); }
function ftP(title,head,torso,legs,arm,more){ return dsMk({title:title,head:head,torso:torso,legs:legs,arm:arm},more||{}); }
var FT_STAND_T=[[95,76],[95,146]], FT_STAND_L=[[95,146],[95,198],[95,249],[112,249]], FT_WALL=[[170,60,170,252]];
var FT_RUN_FIGS={
  walk:function(){ return ftRunPic(
    ftP('Step',[95,56],[[95,72],[95,142]],[[95,142],[118,194],[134,249],[148,247]],[[95,86],[82,118],[70,142]],{legs2:[[95,142],[78,196],[58,247],[70,251]],arm2:[[95,86],[110,116],[128,132]]}),
    ftP('Next step',[95,56],[[95,72],[95,142]],[[95,142],[78,196],[58,247],[70,251]],[[95,86],[110,116],[128,132]],{legs2:[[95,142],[118,194],[134,249],[148,247]],arm2:[[95,86],[82,118],[70,142]]}),
    'Step',['Quick, easy pace with swinging arms','You should feel warmer, not tired']); },
  legswing:function(){ var w={lines:FT_WALL,legs2:FT_STAND_L}; return ftRunPic(
    ftP('Swing forward',[108,60],[[108,76],[108,146]],[[108,146],[140,184],[166,214]],[[108,90],[140,104],[168,104]],dsMk(w,{legs2:[[108,146],[108,198],[108,249],[124,249]]})),
    ftP('Swing back',[108,60],[[108,76],[108,146]],[[108,146],[76,190],[48,222]],[[108,90],[140,104],[168,104]],dsMk(w,{legs2:[[108,146],[108,198],[108,249],[124,249]]})),
    'Swing',['Hold a wall, stay tall, swing loosely','Then face the wall and swing side to side']); },
  lunge:function(){ return ftRunPic(
    ftP('Step out',[95,60],[[95,76],[95,146]],[[95,146],[118,196],[134,249],[150,249]],[[95,90],[88,120],[92,148]],{legs2:[[95,146],[76,198],[56,249],[70,249]]}),
    ftP('Sink down',[95,92],[[95,108],[95,178]],[[95,178],[142,188],[142,249],[158,249]],[[95,122],[88,150],[92,178]],{legs2:[[95,178],[72,232],[36,240],[34,250]]}),
    'Lower',['Front knee over the foot, back knee near the floor','Stand up and step through with the other leg']); },
  highknees:function(){ return ftRunPic(
    ftP('High knees',[95,60],[[95,76],[95,146]],[[95,146],[140,142],[138,194],[152,196]],[[95,90],[78,116],[96,134]],{legs2:FT_STAND_L,arm2:[[95,90],[120,108],[130,82]]}),
    ftP('Butt kicks',[95,60],[[95,76],[95,146]],[[95,146],[96,198],[54,164],[46,176]],[[95,90],[78,116],[96,134]],{legs2:FT_STAND_L,arm2:[[95,90],[120,108],[130,82]]}),
    'Then',['Light, quick feet, switching legs','20 seconds of each, twice']); },
  ankle:function(){ var s={lines:FT_WALL,legs2:FT_STAND_L}; return ftRunPic(
    ftP('Toes up',[95,60],[[95,76],[95,146]],[[95,146],[130,184],[140,228],[156,216]],[[95,90],[132,108],[168,108]],s),
    ftP('Toes down',[95,60],[[95,76],[95,146]],[[95,146],[130,184],[140,228],[148,244]],[[95,90],[132,108],[168,108]],s),
    'Circle',['Lift one foot and draw slow circles','10 each way, then the other foot']); },
  bridge:function(){ return ftRunPic(
    ftP('Start',[32,237],[[48,240],[108,240]],[[108,240],[145,200],[156,249],[172,249]],[[56,243],[80,249],[102,249]]),
    ftP('Top (squeeze)',[32,237],[[48,238],[108,206]],[[108,206],[154,196],[156,249],[172,249]],[[56,243],[80,249],[102,249]]),
    'Lift',['On your back, knees bent, feet flat','Drive through the heels, squeeze, lower slowly']); },
  sideplank:function(){ return ftRunPic(
    ftP('Set up',[38,206],[[54,214],[108,240]],[[108,240],[145,244],[180,248]],[[58,218],[52,249],[84,249]]),
    ftP('Hold',[38,192],[[54,200],[108,218]],[[108,218],[145,233],[180,248]],[[58,202],[54,249],[86,249]]),
    'Lift',['Elbow under shoulder, lift hips into a straight line','Hold 20 seconds each side. Knees down is fine']); },
  birddog:function(){ var k=[[120,190],[120,247],[152,249]]; return ftRunPic(
    ftP('Start',[44,176],[[60,186],[120,190]],k,[[62,188],[62,218],[62,249]]),
    ftP('Reach',[44,176],[[60,186],[120,190]],[[120,190],[154,188],[186,186]],[[62,190],[38,202],[10,204]],{legs2:k,arm2:[[68,188],[68,218],[68,249]]}),
    'Reach',['Reach the opposite arm and leg, back stays flat','Hold 2 seconds, switch sides']); },
  calfstretch:function(){ var a=[[100,100],[136,108],[168,100]]; return ftRunPic(
    ftP('Set up',[100,70],[[98,86],[84,152]],[[84,152],[112,198],[112,249],[128,249]],a,{lines:FT_WALL,legs2:[[84,152],[64,200],[44,249],[60,249]]}),
    ftP('Stretch',[116,86],[[112,101],[90,162]],[[90,162],[126,200],[112,249],[128,249]],[[111,112],[140,122],[168,108]],{lines:FT_WALL,work:[[[90,162],[66,206],[42,249]]]}),
    'Lean',['Hands on the wall, back leg straight, heel down','Lean in until the back calf stretches']); },
  hipflex:function(){ var l=[[95,188],[142,192],[142,249],[158,249]], b=[[95,188],[74,244],[36,246]]; return ftRunPic(
    ftP('Half kneel',[95,102],[[95,118],[95,188]],l,[[95,132],[112,160],[124,188]],{legs2:b}),
    ftP('Shift forward',[110,104],[[110,120],[108,192]],[[108,192],[150,196],[142,249],[158,249]],[[110,134],[126,164],[140,192]],{work:[[[108,192],[78,246],[40,248]]]}),
    'Shift',['Tuck the hips under, stay tall','Ease forward until the front of the back hip stretches']); },
  hamstring:function(){ var box=[{t:'rect',x:142,y:218,w:40,h:34}], s=[[86,152],[88,200],[88,249],[104,249]]; return ftRunPic(
    ftP('Heel on step',[88,66],[[88,82],[86,152]],[[86,152],[120,184],[154,216],[154,202]],[[88,96],[94,128],[98,156]],{props:box,legs2:s}),
    ftP('Hinge forward',[124,92],[[112,102],[68,156]],[[68,156],[112,188],[154,216],[154,202]],[[108,108],[118,142],[122,170]],{props:box,legs2:[[68,156],[86,202],[84,249],[100,249]]}),
    'Hinge',['Front leg straight, toes up, back knee soft','Push hips back with a flat back']); },
  quad:function(){ var s={lines:FT_WALL}; return ftRunPic(
    ftP('Catch the ankle',[105,60],[[105,76],[105,146]],[[105,146],[104,198],[66,178]],[[105,90],[84,132],[68,176]],dsMk(s,{legs2:[[105,146],[105,198],[105,249],[121,249]],arm2:[[105,90],[138,104],[168,104]]})),
    ftP('Heel to glute',[105,60],[[105,76],[105,146]],[[105,146],[100,198],[82,150]],[[105,90],[80,120],[82,148]],dsMk(s,{legs2:[[105,146],[105,198],[105,249],[121,249]],arm2:[[105,90],[138,104],[168,104]]})),
    'Pull',['Hold the wall, knees side by side','Tuck hips under until the front thigh stretches']); },
  figure4:function(){ var s={lines:FT_WALL}; return ftRunPic(
    ftP('Cross ankle',[105,60],[[105,76],[105,146]],[[105,146],[142,172],[102,194]],[[105,90],[138,108],[168,108]],dsMk(s,{legs2:[[105,146],[105,198],[105,249],[121,249]]})),
    ftP('Sit back',[100,96],[[94,111],[66,170]],[[66,170],[126,182],[98,214]],[[92,118],[130,122],[168,112]],dsMk(s,{legs2:[[66,170],[116,208],[96,249],[112,249]]})),
    'Sit',['Ankle over the opposite knee, hold the wall','Sit back until the outer hip stretches']); }
};
var FT_RUN_LISTS=[
  ['Warm-up (8 min, every run)',[['Brisk walk, 3 min','walk'],['Leg swings front-back and side-side, 10 each leg','legswing'],['Walking lunges, 8 each leg','lunge'],['High knees and butt kicks, 2 × 20 sec each','highknees'],['Ankle circles, 10 each way','ankle']]],
  ['Cool-down (30 sec each side)',[['Calf stretch against a wall','calfstretch'],['Half-kneeling hip flexor stretch','hipflex'],['Hamstring stretch, heel on a low step','hamstring'],['Standing quad stretch','quad'],['Figure-four glute stretch','figure4']]],
  ['Strength (2 rounds, twice a week)',[['Glute bridge, 12','bridge'],['Split squat, 8 each leg','Split Squat (back foot on floor)'],['Calf raise, 15','Standing Calf Raise'],['Side plank, 20 sec each side','sideplank'],['Bird dog, 8 each side','birddog'],'Dad: skip this on lower-body days']],
  ['Tips',['3 days a week with a rest day between','Pace: slow enough to talk in full sentences','Wiped out or sore? Repeat the week','Stop for sharp pain, limping, chest pain or dizziness. See a doctor if pain lasts more than a few days','Icy or cold: warm up indoors, or use a treadmill or indoor track']]
];
var ftRunT={week:-1,start:0,held:0,paused:false,iv:null,seg:-1,ctx:null,wl:null};
var ftRunSel=null;
function ftRunDone(){ try{ return JSON.parse(store.get('ft_run_done')||'{}')||{}; }catch(e){ ftCaught(e,'ftRunDone'); return {}; } }
function ftRunToggle(key){ var d=ftRunDone(); if(d[key]) delete d[key]; else d[key]=todayKey(); store.set('ft_run_done',JSON.stringify(d)); ftRunRender(); }
function ftRunNextWeek(){ var d=ftRunDone(); for(var w=0;w<FT_RUN_WEEKS.length;w++) for(var n=0;n<3;n++) for(var p=0;p<FT_RUN_WHO.length;p++) if(!d[w+'-'+n+'-'+p]) return w; return FT_RUN_WEEKS.length-1; }
function ftRunPick(w){ ftRunStop(); ftRunSel=w; ftRunRender(); }
function ftRunElapsed(){ return ftRunT.paused?ftRunT.held:(Date.now()-ftRunT.start)/1000; }
function ftRunBeep(f){ try{ var c=ftRunT.ctx; if(!c) return; var o=c.createOscillator(),g=c.createGain(); o.frequency.value=f; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.3,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.6); o.start(); o.stop(c.currentTime+0.6); }catch(e){ftCaught(e,'ftRunBeep');} }
function ftRunWake(){ try{ if('wakeLock' in navigator) navigator.wakeLock.request('screen').then(function(l){ftRunT.wl=l;}).catch(function(){}); }catch(e){} }
function ftRunStop(){ if(ftRunT.iv) clearInterval(ftRunT.iv); ftRunT.iv=null; ftRunT.week=-1; ftRunT.seg=-1; ftRunT.paused=false; try{ if(ftRunT.wl) ftRunT.wl.release(); }catch(e){} ftRunT.wl=null; }
function ftRunStart(w){
  ftRunStop();
  try{ var C=window.AudioContext||window.webkitAudioContext; if(C){ if(!ftRunT.ctx) ftRunT.ctx=new C(); if(ftRunT.ctx.state==='suspended') ftRunT.ctx.resume(); } }catch(e){ftCaught(e,'ftRunStart');}
  ftRunT.week=w; ftRunT.start=Date.now(); ftRunT.iv=setInterval(ftRunTick,500); ftRunWake(); ftRunRender();
}
function ftRunPause(){ if(ftRunT.paused){ ftRunT.start=Date.now()-ftRunT.held*1000; ftRunT.paused=false; } else { ftRunT.held=ftRunElapsed(); ftRunT.paused=true; } ftRunRender(); }
function ftRunEnd(){ ftRunStop(); ftRunRender(); }
function ftRunClock(s){ s=Math.max(0,Math.ceil(s)); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); }
function ftRunTick(){
  if(ftRunT.week<0) return;
  var segs=FT_RUN_WEEKS[ftRunT.week].s, e=ftRunElapsed(), i=0, end=0;
  for(;i<segs.length;i++){ end+=segs[i][1]; if(e<end) break; }
  if(i!==ftRunT.seg){ if(ftRunT.seg>=0){ ftRunBeep(i>=segs.length?1046:(segs[i][0]==='r'?880:440)); try{ navigator.vibrate&&navigator.vibrate(400); }catch(_){} } ftRunT.seg=i; }
  var box=document.getElementById('ft-run-live'); if(!box) return;
  if(i>=segs.length){ clearInterval(ftRunT.iv); ftRunT.iv=null; box.innerHTML='<div style="font-size:30px;font-weight:800;color:#6fcf97">Done! Cool down.</div>'; return; }
  box.innerHTML='<div style="font-size:22px;font-weight:800;color:'+(segs[i][0]==='r'?'#6fcf97':'#8ab4f8')+'">'+(segs[i][0]==='r'?'RUN':'WALK')+(ftRunT.paused?' (paused)':'')+'</div>'
    +'<div style="font-size:56px;font-weight:800">'+ftRunClock(end-e)+'</div>'
    +'<div style="font-size:13px;opacity:.7">Part '+(i+1)+' of '+segs.length+'</div>';
}
function ftRunItem(x){
  if(typeof x==='string') return '<li>'+x+'</li>';
  var draw=FT_RUN_FIGS[x[1]]||DS_SETUPPICS[x[1]], fig='';
  var was=DS_PIC_NAME; DS_PIC_NAME=x[1];
  try{ if(draw) fig=draw(); }catch(e){ ftCaught(e,'ftRunItem'); }
  DS_PIC_NAME=was;
  return '<li><details><summary style="cursor:pointer;padding:6px 0">'+x[0]+' <span style="color:#6fcf97;font-size:12px">figure</span></summary>'+fig+'</details></li>';
}
function ftRunRender(){
  var el=document.getElementById('panel-run'); if(!el) return;
  if(ftRunSel===null) ftRunSel=ftRunNextWeek();
  var w=ftRunSel, wk=FT_RUN_WEEKS[w], d=ftRunDone(), live=ftRunT.week===w;
  var btn=function(label,fn,on){ return '<button onclick="'+fn+'" style="min-height:44px;padding:8px 12px;border-radius:10px;cursor:pointer;font-size:14px;border:1px solid '+(on?'#6fcf97':'#8886')+';background:'+(on?'#6fcf9722':'transparent')+';color:inherit">'+label+'</button>'; };
  var h='<div class="card"><div class="card-title">Couch to 5K</div><div style="display:flex;flex-wrap:wrap;gap:6px">'
    +FT_RUN_WEEKS.map(function(_,i){ return btn('Wk '+(i+1),'ftRunPick('+i+')',i===w); }).join('')+'</div></div>';
  h+='<div class="card"><div class="card-title">Week '+(w+1)+'</div><div style="font-size:17px;font-weight:700;margin-bottom:12px">'+wk.t+'</div>';
  h+=live?'<div id="ft-run-live" style="text-align:center;margin-bottom:12px"></div><div style="display:flex;gap:8px;justify-content:center">'+btn(ftRunT.paused?'Resume':'Pause','ftRunPause()',true)+btn('End','ftRunEnd()')+'</div>'
    :btn('▶ Start run/walk timer','ftRunStart('+w+')',true)+'<div style="font-size:12px;opacity:.65;margin-top:8px">Warm up first. Keep the app open so you hear the beeps.</div>';
  h+='</div><div class="card"><div class="card-title">Check off</div>';
  for(var n=0;n<3;n++){ h+='<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><div style="flex:1">Run '+(n+1)+'</div>';
    FT_RUN_WHO.forEach(function(who,p){ var k=w+'-'+n+'-'+p; h+=btn((d[k]?'✓ ':'')+who,"ftRunToggle('"+k+"')",!!d[k]); }); h+='</div>'; }
  h+='</div>';
  FT_RUN_LISTS.forEach(function(l){ h+='<div class="card"><div class="card-title">'+l[0]+'</div><ul style="margin:0;padding-left:18px;line-height:1.8">'+l[1].map(ftRunItem).join('')+'</ul></div>'; });
  el.innerHTML=h;
  if(live) ftRunTick();
}
document.addEventListener('visibilitychange',function(){ if(!document.hidden&&ftRunT.week>=0&&ftRunT.iv){ ftRunWake(); ftRunTick(); } });

// v505: the app opens on Stats
window.addEventListener('load',function(){ try{ switchTab('dash'); }catch(e){ ftCaught(e,'startup'); } });
// v286: the app now opens on Today (index.html marks it active; renderAll renders it).

setTimeout(renderAll, 0);
try{ldInit();}catch(e){ftCaught(e,'startup');}

// ── CUSTOMIZATION RENDERS (config-driven) ───────────────────────────────
function escH(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function renderWeightTargets(){
  var el=document.getElementById("weight-targets"); if(!el) return;
  el.textContent="Start: "+START_WEIGHT+" lbs"+((GOAL_WEIGHT&&DASH_FOCUS!=="muscle")?" \u00b7 Goal: "+GOAL_WEIGHT+" lbs":"");
}


function dsRenderRotatePreview(){
  var cb=document.getElementById('ds-rotate-toggle'); if(cb) cb.checked=!!DS_ROTATE;
  var host=document.getElementById('ds-rotate-preview'); if(!host)return;
  if(!DS_ROTATE){ host.textContent='Off — sessions stay on their fixed weekdays.'; return; }
  var base=new Date(activeDate+'T12:00:00');
  var dow=base.getDay(); var monday=new Date(base); monday.setDate(base.getDate()-((dow+6)%7));
  var out=[];
  for(var w=0;w<3;w++){
    var row=[];
    DS_ROTATE_POOL.forEach(function(dayKey){
      var idx=['sun','mon','tue','wed','thu','fri','sat'].indexOf(dayKey);
      var dt=new Date(monday); dt.setDate(monday.getDate()+((idx+6)%7)+w*7);
      var k=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
      var sess=DS_SESSIONS[dsRealSessionKey(k)];
      row.push(DS_DAYLABEL[dayKey]+': '+((sess&&sess.title)||'—'));
    });
    out.push((w===0?'This week — ':'Week +'+w+' — ')+row.join(' · '));
  }
  host.innerHTML=out.join('<br>');
}
function dsRenderVarRotatePreview(){
  var cb=document.getElementById('ds-var-rotate-toggle'); if(cb) cb.checked=!!DS_VAR_ROTATE;
  var host=document.getElementById('ds-var-rotate-preview'); if(!host)return;
  if(!DS_VAR_ROTATE){ host.textContent='Off — exercises stay on whatever variant you last picked (or the base move).'; return; }
  var count=0, sample=[];
  try{
    Object.keys(DS_SESSIONS||{}).forEach(function(k){
      (DS_SESSIONS[k].moves||[]).forEach(function(it){
        if(it&&it.variants&&it.variants.length&&it.lockVar==null){
          count++;
          if(sample.length<3){
            var idx=dsVariantAutoIndex(it);
            var label=idx===0?it.name:it.variants[idx-1].name;
            sample.push(it.name+' → '+label);
          }
        }
      });
    });
  }catch(e){ftCaught(e,'dsRenderVarRotatePreview');}
  var out='On — '+count+' exercise'+(count===1?'':'s')+' with variants cycle automatically, one slot per week, overriding manual swaps.';
  if(sample.length) out+='<br>This week, e.g.: '+sample.join(' · ');
  host.innerHTML=out;
}
function dsGuestSettingsText(){
  var g=dsGuestMode();
  function set(id,txt){ var el=document.getElementById(id); if(el) el.textContent=txt; }
  set('ds-deload-desc', g
    ? "For a week when joints, sleep, or recovery are lagging. A visual reminder for 7 days to cut working weights ~30-40% (or a set per exercise) and stop well short of failure. Auto-turns off after 7 days."
    : "For a high-volume or joint-stress week. Drops your step goal ~35% for 7 days as a visual reminder — you're still responsible for cutting lift load ~30-40%, skipping deep stretch-position work, keeping rides easy/flat, and leaning into yoga. Auto-turns off after 7 days.");
  set('ds-maint-desc', "A maintenance block — sits at your measured maintenance instead of the deficit, for as long as you leave it on. Counters metabolic adaptation from sustained dieting and lets training intensity/recovery catch up. Tracks your measured maintenance as it updates, and stays on until you manually turn it off. Keep protein at "+GOALS.protein+"g+ and train as normal.");
  set('ds-rotate-desc', g
    ? "Not available with a custom plan \u2014 it assumes the built-in week (recovery Wed, ride Sat) and would scramble your own days."
    : "Shifts the four resistance sessions one weekday per week, so the same session isn't always on the same day. Wednesday yoga, Saturday Upper C and Sunday rest stay put.");
  var rt=document.getElementById('ds-rotate-toggle'); if(rt){ rt.disabled=g; if(g) rt.checked=false; }
  set('ds-cal-days-rest', '('+dsDaysOfType('rest')+')');
  set('ds-cal-days-recovery', '('+dsDaysOfType('recovery')+')');
  set('ds-cal-days-active', '('+dsDaysOfType('active')+')');
  set('ds-cal-days-ride', '('+dsDaysOfType('ride')+')');
  set('ds-cal-lbl-recovery', g?'Active recovery calories':'Active recovery calories');
  set('ds-cal-lbl-ride', g?'Long cardio day calories':'Ride day calories');
  var gx=document.getElementById('ds-guest-extras-toggle'); if(gx){ gx.checked=dsGuestShowExtras(); gx.parentNode.parentNode.style.display=g?'':'none'; }
}
function openSettings(){ ftRenderErrLog(); try{document.querySelectorAll("#th-pick button").forEach(function(b){b.classList.toggle("on",b.dataset.th===FT_THEME);});}catch(e){ftCaught(e,'openSettings');} initHealthSettings(); try{dsApplySimpleSettings();}catch(e){ftCaught(e,'openSettings');} dsGuestSettingsText(); dsRenderRotatePreview(); dsRenderVarRotatePreview(); dsRenderDeloadUI(); try{dsRenderGoalUI();}catch(e){ftCaught(e,'openSettings');} var ps=document.getElementById("ds-plan-status"); if(ps) ps.textContent=dsCustomPlanStatus(); document.getElementById("settings-overlay").style.display="flex"; document.getElementById("settings-overlay").scrollTop=0; _SET_DIRTY=false; _markTab("settings"); _setTop(); }
function dsSetJump(id){ var g=document.getElementById("set-"+id); if(!g) return; g.open=true; g.scrollIntoView({behavior:"smooth",block:"start"}); }
// v291: Simple Settings — hides [data-mu] multi-user / plan-import controls.
// Off by default. The Revert button is never hidden while a custom plan is active,
// so you can't lock yourself into an imported plan with no visible way out.
function dsSimpleSettingsOn(){ return store.get('ft_simple_settings')==='1'; }
function dsSetSimpleSettings(on){ if(on) store.set('ft_simple_settings','1'); else store.remove('ft_simple_settings'); dsApplySimpleSettings(); }
function dsApplySimpleSettings(){
  var on=dsSimpleSettingsOn(), guest=dsGuestMode();
  var t=document.getElementById('ds-simple-toggle'); if(t) t.checked=on;
  document.querySelectorAll('#settings-overlay [data-mu]').forEach(function(el){
    var keep=guest && /dsResetCustomPlan/.test(el.getAttribute('onclick')||'');
    el.classList.toggle('mu-hide',on&&!keep);
  });
  var sub=document.getElementById('sg-program-sub'); if(sub) sub.textContent=on?'Weekly plan editor':'Weekly plan, custom set';
}
function closeSettings(){ document.getElementById("settings-overlay").style.display="none"; _markTab(typeof DS_ACTIVE_TAB!=="undefined"&&DS_ACTIVE_TAB?DS_ACTIVE_TAB:"today"); }
var _SET_DIRTY=false;
// Desktop: the tab bar sits at the top, so pin Settings' top edge to the bar's bottom edge.
function _setTop(){ try{ var tb=document.getElementById("main-tabs"); if(!tb) return; var fixed=getComputedStyle(tb).position==="fixed"; document.documentElement.style.setProperty("--setop", fixed?"0px":Math.max(0,Math.round(tb.getBoundingClientRect().bottom))+"px"); }catch(e){ftCaught(e,'_setTop');} }
function _settingsOpen(){ var o=document.getElementById("settings-overlay"); return !!(o&&o.style.display==="flex"); }
// Leaving Settings by tapping another tab keeps edits (saves only if something changed).
function _leaveSettings(){ if(_SET_DIRTY){ try{ saveHealthSettings(); }catch(e){ftCaught(e,'_leaveSettings');} } _SET_DIRTY=false; document.getElementById("settings-overlay").style.display="none"; }
function _markTab(id){ document.querySelectorAll(".tab-btn").forEach(function(b){ b.classList.toggle("active", b.dataset.tab===id); }); }
(function(){
  function setTabH(){ try{ var tb=document.getElementById("main-tabs"); if(tb) document.documentElement.style.setProperty("--tabh", Math.round(tb.getBoundingClientRect().height)+"px"); }catch(e){ftCaught(e,'setTabH');} }
  function init(){
    setTabH(); window.addEventListener("resize", function(){ setTabH(); if(_settingsOpen()) _setTop(); });
    var o=document.getElementById("settings-overlay"); if(o){ o.addEventListener("input",function(){ _SET_DIRTY=true; }); o.addEventListener("change",function(){ _SET_DIRTY=true; }); }
    // Hide the bottom bar while typing so the iOS keyboard doesn't push it over inputs.
    var typing=function(t){ return t&&(t.tagName==="INPUT"&&!/^(checkbox|radio|button|range|file|color)$/i.test(t.type)||t.tagName==="TEXTAREA"||t.tagName==="SELECT"); };
    document.addEventListener("focusin",function(e){ if(typing(e.target)) document.body.classList.add("kb-open"); });
    document.addEventListener("focusout",function(){ setTimeout(function(){ if(!typing(document.activeElement)) document.body.classList.remove("kb-open"); },50); });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();
function saveAndClose(){ saveHealthSettings(); closeSettings(); }


// ── BATCH A: WEEKLY SUMMARY + TREND CHARTS ──────────────────────────────
function _weekStartMon(){ var d=new Date(); var wd=d.getDay(); var diff=(wd===0?6:wd-1); d.setDate(d.getDate()-diff); d.setHours(0,0,0,0); return d; }
function renderWeekSummary(){
  var el=document.getElementById("week-summary"); if(!el) return;
  var start=_weekStartMon(), now=new Date(), keys=[];
  for(var i=0;i<7;i++){ var d=new Date(start); d.setDate(start.getDate()+i); if(d>now) break; keys.push(localDateKey(d)); }
  var logged=0,calSum=0,calDays=0,protSum=0,protDays=0,fibSum=0,fibDays=0,waterSum=0,waterDays=0,strength=0,rides=0; var bpS=0,bpD=0,bpN=0;
  keys.forEach(function(k){
    var dd=appData[k]; if(!dd) return;
    var hasFood=dd.foods&&dd.foods.length, hasEx=dd.exercises&&dd.exercises.length, hasW=!!dd.weight;
    if(hasFood||hasEx||hasW||(dd.waterOz>0)) logged++;
    if(hasFood){ var t=dd.foods.reduce(function(a,x){return {c:a.c+(+x.cal||0),p:a.p+(+x.protein||0),fb:a.fb+(+x.fiber||0)};},{c:0,p:0,fb:0}); calSum+=t.c; calDays++; protSum+=t.p; protDays++; if(t.fb>0){fibSum+=t.fb; fibDays++;} }
    if(dd.waterOz>0){ waterSum+=dd.waterOz; waterDays++; }
    _dayBpReadings(dd).forEach(function(r){ if(r.sys!=null&&r.dia!=null){ bpS+=+r.sys; bpD+=+r.dia; bpN++; } });
    if(hasEx && dd.exercises.some(function(e){return e.type==="strength" || (e.sets && e.sets>0);})) strength++;
    rides += Math.max(dd.rides?dd.rides.length:0, hasEx?dd.exercises.filter(function(e){return /ride/i.test(e.name||"");}).length:0);
  });
  if(!logged){ el.innerHTML='<div style="text-align:center;color:#8b8b9c;font-size:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;padding:12px 0">Nothing logged this week yet.</div>'; return; }
  function tile(val,label,color){ return '<div style="text-align:center;padding:8px 4px"><div style="font-size:20px;font-weight:800;color:'+color+'">'+val+'</div><div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;text-transform:uppercase;letter-spacing:1px;margin-top:3px">'+label+'</div></div>'; }
  el.innerHTML='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">'+
    tile(logged+"/"+keys.length,"Days","#6fcf97")+
    tile(calDays?Math.round(calSum/calDays):"\u2014","Avg Cal","#6fcf97")+
    tile(protDays?Math.round(protSum/protDays)+"g":"\u2014","Avg Protein","#fbbf24")+
    tile(fibDays?Math.round(fibSum/fibDays)+"g":"\u2014","Avg Fiber","#4ade80")+
    tile(strength,"Workouts","#a78bfa")+

  '</div>';
}
function _series(getter){
  return Object.keys(appData).filter(function(k){return appData[k];}).sort().map(function(k){
    var v=getter(appData[k]); if(v==null||v===""||isNaN(+v)) return null; return {t:keyToDate(k).getTime(),v:+v,k:k};
  }).filter(Boolean);
}
function sparkSVG(series,opt){
  opt=opt||{}; var W=320,H=opt.h||130,padL=34,padR=12,padT=12,padB=20;
  if(series.length<2) return '';
  var ts=series.map(function(p){return p.t;}), vs=series.map(function(p){return p.v;});
  var tMin=Math.min.apply(null,ts),tMax=Math.max.apply(null,ts);
  var vMin=Math.min.apply(null,vs),vMax=Math.max.apply(null,vs);
  if(opt.goal){ vMin=Math.min(vMin,opt.goal); vMax=Math.max(vMax,opt.goal); }
  var projPts=null;
  if(opt.proj){
    var pS=new Date(opt.proj.start+'T00:00:00').getTime(), pE=Math.max(tMax, Date.now()+28*864e5);
    tMax=pE; projPts=[]; var _st=Math.max(pS,tMin);
    for(var _t=_st; _t<=pE+1; _t+=(pE-_st)/30){ var _v=dsProjAt(opt.proj,_t); projPts.push({t:_t,v:_v}); vMin=Math.min(vMin,_v); vMax=Math.max(vMax,_v); }
  }
  var pad=(vMax-vMin)*0.12||1; vMin-=pad; vMax+=pad;
  function sx(t){ return tMax===tMin?(padL):padL+(t-tMin)/(tMax-tMin)*(W-padL-padR); }
  function sy(v){ return padT+(vMax-v)/(vMax-vMin)*(H-padT-padB); }
  var color=opt.color||"#a78bfa";
  var pts=series.map(function(p){return sx(p.t).toFixed(1)+","+sy(p.v).toFixed(1);}).join(" ");
  var svg='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block">';
  if(opt.goal){ var gy=sy(opt.goal).toFixed(1);
    svg+='<line x1="'+padL+'" y1="'+gy+'" x2="'+(W-padR)+'" y2="'+gy+'" stroke="#6fcf97" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>';
    svg+='<text x="'+(W-padR)+'" y="'+(gy-3)+'" text-anchor="end" font-size="10" font-weight="600" fill="#6fcf97" font-family="DM Sans,system-ui,sans-serif" stroke="#252527" stroke-width="4" stroke-linejoin="round" paint-order="stroke">goal '+opt.goal+'</text>';
  }
  if(projPts&&projPts.length>1){
    svg+='<polyline points="'+projPts.map(function(q){return sx(q.t).toFixed(1)+','+sy(q.v).toFixed(1);}).join(' ')+'" fill="none" stroke="#fbbf24" stroke-width="1.4" stroke-dasharray="5 4" opacity="0.85"/>';
    var _lp=projPts[projPts.length-1], _last=series[series.length-1];
    var _below=sy(_last.v)<=sy(_lp.v); // data sits above the plan line -> label goes under it
    var _ly=sy(_lp.v)+(_below?13:-6);
    svg+='<text x="'+(W-padR).toFixed(1)+'" y="'+_ly.toFixed(1)+'" text-anchor="end" font-size="10" font-weight="600" fill="#fbbf24" font-family="DM Sans,system-ui,sans-serif" stroke="#252527" stroke-width="4" stroke-linejoin="round" paint-order="stroke">plan '+(Math.round(_lp.v*10)/10)+'</text>';
  }
  // v541: daily readings as small faint dots, 7-day rolling average as the main line
  series.forEach(function(p){ svg+='<circle cx="'+sx(p.t).toFixed(1)+'" cy="'+sy(p.v).toFixed(1)+'" r="1.3" fill="'+color+'" opacity="0.35"/>'; });
  var avgPts=series.map(function(p){ var w=series.filter(function(q){return q.t<=p.t&&q.t>p.t-7*864e5;}); return {t:p.t,v:w.reduce(function(a,b){return a+b.v;},0)/w.length}; });
  svg+='<polyline points="'+avgPts.map(function(p){return sx(p.t).toFixed(1)+','+sy(p.v).toFixed(1);}).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
  var _la=avgPts[avgPts.length-1]; svg+='<circle cx="'+sx(_la.t).toFixed(1)+'" cy="'+sy(_la.v).toFixed(1)+'" r="3.2" fill="'+color+'"/>';
  svg+='<text x="2" y="'+(padT+4)+'" font-size="9" fill="#888" font-family="DM Sans,system-ui,sans-serif">'+(Math.round(vMax*10)/10)+'</text>';
  svg+='<text x="2" y="'+(H-padB+4)+'" font-size="9" fill="#888" font-family="DM Sans,system-ui,sans-serif">'+(Math.round(vMin*10)/10)+'</text>';
  function md(t){ var d=new Date(t); return (d.getMonth()+1)+"/"+d.getDate(); }
  svg+='<text x="'+padL+'" y="'+(H-4)+'" font-size="9" fill="#8e8e93" font-family="DM Sans,system-ui,sans-serif">'+md(tMin)+'</text>';
  svg+='<text x="'+(W-padR)+'" y="'+(H-4)+'" text-anchor="end" font-size="9" fill="#8e8e93" font-family="DM Sans,system-ui,sans-serif">'+md(tMax)+'</text>';
  if(opt.hover){
    svg+='<line class="tt-guide" x1="0" y1="'+padT+'" x2="0" y2="'+(H-padB)+'" stroke="#aaa" stroke-width="0.6" stroke-dasharray="2 2" visibility="hidden"/>';
    svg+='<circle class="tt-dot" r="4.5" fill="none" stroke="#fff" stroke-width="1.5" visibility="hidden"/>';
    svg+='<rect class="tt-hit" x="'+padL+'" y="0" width="'+(W-padL-padR)+'" height="'+H+'" fill="transparent" style="cursor:crosshair"/>';
    opt.hover.pts=series.map(function(p){return {x:sx(p.t),y:sy(p.v),p:p};}); opt.hover.W=W;
  }
  return svg+'</svg>';
}
// ── Trend chart hover: nearest point → tooltip with that day's details ──
function _trendTipHtml(m,series,i){
  var p=series[i], d=appData[p.k]||{}, dt=keyToDate(p.k);
  var DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  function r1(x){return Math.round(x*10)/10;}
  var h='<div style="color:#fff;font-weight:600;margin-bottom:3px">'+DOW[dt.getDay()]+' '+(dt.getMonth()+1)+'/'+dt.getDate()+'/'+String(dt.getFullYear()).slice(2)+'</div>';
  h+='<div><span style="color:'+m.color+'">'+m.label+':</span> <b>'+r1(p.v)+' '+m.unit+'</b>';
  if(i>0){ var c=p.v-series[i-1].v; h+=' <span style="color:#8b8b9c">('+(c>0?'+':'')+r1(c)+')</span>'; }
  h+='</div>';
  var win=series.filter(function(q){return q.t<=p.t && q.t>p.t-7*864e5;});
  if(win.length>1) h+='<div style="color:#aaa">7-day avg: '+r1(win.reduce(function(a,q){return a+q.v;},0)/win.length)+' '+m.unit+' <span style="color:#666">(n='+win.length+')</span></div>';
  var ctx=[];
  if(m.key!=="weight" && d.weight) ctx.push("Weight "+d.weight);
  if(d.foods&&d.foods.length){ var cal=0,pro=0; d.foods.forEach(function(f){cal+=+f.cal||0;pro+=+f.protein||0;}); if(m.key!=="cal") ctx.push(Math.round(cal)+" kcal"); if(m.key!=="protein") ctx.push(Math.round(pro)+"g protein"); }
  if(d.exercises&&d.exercises.length){ var mins=0; try{ mins=Math.round(d.exercises.reduce(function(a,ex){return a+dsEstimateSeconds(ex);},0)/60); }catch(e){ftCaught(e,'_trendTipHtml');} ctx.push(d.exercises.length+" exercise"+(d.exercises.length>1?"s":"")+(mins?" · "+mins+" min":"")); }
  if(d.rides&&d.rides.length) ctx.push(d.rides.length+" ride"+(d.rides.length>1?"s":""));
  if(m.key!=="water" && d.waterOz>0) ctx.push(d.waterOz+" oz water");
  if(ctx.length) h+='<div style="color:#8b8b9c;margin-top:3px;border-top:1px solid #38383a;padding-top:3px">'+ctx.join(" · ")+'</div>';
  return h;
}
function _wireTrendHover(el,m,series,hv){
  var svg=el.querySelector("svg"); if(!svg||!hv.pts) return;
  var hit=svg.querySelector(".tt-hit"), guide=svg.querySelector(".tt-guide"), dot=svg.querySelector(".tt-dot");
  el.style.position="relative";
  var tip=document.createElement("div");
  tip.style.cssText="position:absolute;pointer-events:none;display:none;z-index:20;background:#1b1b2b;border:1px solid #3a3a5a;border-radius:8px;padding:6px 9px;font:11px/1.45 'DM Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:#ddd;box-shadow:0 4px 14px rgba(0,0,0,.5);max-width:230px;white-space:normal";
  el.appendChild(tip);
  function show(ev){
    var r=svg.getBoundingClientRect(); if(!r.width) return;
    var cx=(ev.touches?ev.touches[0].clientX:ev.clientX), x=(cx-r.left)*hv.W/r.width;
    var bi=0,bd=1e9; hv.pts.forEach(function(q,i){var dd=Math.abs(q.x-x); if(dd<bd){bd=dd;bi=i;}});
    var q=hv.pts[bi], sc=r.width/hv.W, scy=hv.H?r.height/hv.H:sc;
    guide.setAttribute("x1",q.x); guide.setAttribute("x2",q.x); guide.setAttribute("visibility","visible");
    dot.setAttribute("cx",q.x); dot.setAttribute("cy",q.y); dot.setAttribute("visibility","visible");
    if(hv.H){ var rx=4/sc, ry=4/scy; if(dot.tagName.toLowerCase()==="circle"){ dot.setAttribute("r",Math.min(rx,ry)); dot.setAttribute("transform","translate("+q.x+" "+q.y+") scale("+(rx/Math.min(rx,ry))+" "+(ry/Math.min(rx,ry))+") translate("+(-q.x)+" "+(-q.y)+")"); } }
    tip.innerHTML=_trendTipHtml(m,series,bi); tip.style.display="block";
    var er=el.getBoundingClientRect(), px=r.left-er.left+q.x*sc, py=r.top-er.top+q.y*scy;
    var tw=tip.offsetWidth, th=tip.offsetHeight, left=px+12; if(left+tw>el.clientWidth) left=px-tw-12; if(left<0) left=0;
    var top=py-th-10; if(top<0) top=py+12;
    tip.style.left=left+"px"; tip.style.top=top+"px";
  }
  function hide(){ tip.style.display="none"; guide.setAttribute("visibility","hidden"); dot.setAttribute("visibility","hidden"); }
  hit.addEventListener("mousemove",show); hit.addEventListener("mouseleave",hide);
  hit.addEventListener("touchstart",function(e){show(e);},{passive:true});
  hit.addEventListener("touchmove",function(e){show(e);},{passive:true});
  hit.addEventListener("touchend",function(){setTimeout(hide,2500);});
}
function _trendHdr(label,series,unit,dir){
  var f=series[0].v,l=series[series.length-1].v,c=l-f;
  var col,arr=(c<0?"\u25bc ":(c>0?"\u25b2 ":"\u2192 "));
  if(dir==="higher") col=(c>=0?"#6fcf97":"#fb923c");
  else if(dir==="neutral") col="#6fcf97";
  else col=(c<=0?"#6fcf97":"#fb923c"); // lower-is-better (default)
  return '<div style="display:flex;justify-content:space-between;align-items:baseline;margin:0 0 4px"><span style="font-size:11px;color:#aaa;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;letter-spacing:1px">'+label+'</span><span style="font-size:11px;color:'+col+';font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+arr+Math.abs(Math.round(c*10)/10)+" "+unit+'</span></div>';
}
function _meas(d,k){ return (d.measurements&&d.measurements[k]!=null&&d.measurements[k]!=="")?parseFloat(d.measurements[k]):null; }
function setTrendMetric(k){ store.set("ft_trend_metric",k); renderTrends(); }
function renderTrends(){
  var chartEl=document.getElementById("trend-chart"); if(!chartEl) return;
  var chips=document.getElementById("trend-chips");
  var avail=[];
  TREND_METRICS.forEach(function(m){ m._s=_series(m.get); if(m._s.length>=2) avail.push(m); });
  if(!avail.length){ if(chips) chips.innerHTML=""; chartEl.innerHTML='<div style="font-size:11px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;padding:8px 0">Log a metric at least twice (weight, waist, food, water\u2026) and your trend appears here.</div>'; return; }
  var sel=store.get("ft_trend_metric")||"weight";
  if(!avail.some(function(m){return m.key===sel;})) sel=avail[0].key;
  if(chips) chips.innerHTML='<select onchange="setTrendMetric(this.value)" style="width:100%;font-size:12px;padding:8px 10px;border-radius:10px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;border:1px solid #38383a;background:#14141f;color:#eee">'+
    avail.map(function(m){ return '<option value="'+m.key+'"'+(m.key===sel?' selected':'')+'>'+m.label+'</option>'; }).join("")+
    '</select>';
  var m=avail.filter(function(x){return x.key===sel;})[0];
  var hv={};
  var _pj=(m.key==='weight')?dsProjGet():null;
  chartEl.innerHTML=_trendHdr(m.label.toUpperCase(), m._s, m.unit, m.dir)+(_pj?dsProjStatusHtml(_pj):'')+sparkSVG(m._s,{color:m.color, goal:(m.goal?m.goal():0), hover:hv, proj:_pj});
  _wireTrendHover(chartEl,m,m._s,hv);
}


// ── BATCH B: FAST FOOD LOGGING (favorites/history search) ──────
function loadFav(){ try{ var a=JSON.parse(store.get("ft_fav_foods")||"[]"); return Array.isArray(a)?a:[]; }catch(e){ ftCaught(e,'loadFav'); return []; } }
function saveFav(a){ store.set("ft_fav_foods", JSON.stringify(a)); }
// ── Explicit meal tag (Breakfast/Lunch/Dinner/Snack), independent of when you
// happen to log — this is what the protein-by-meal graph trusts first, falling
// back to a time-of-day guess only for entries logged before this existed.
function dsCurrentHourFloat(){ var d=new Date(); var h=d.getHours()+d.getMinutes()/60; if(h<5) h+=24; return h; }
function dsMealTagGet(){
  try{
    var raw=store.get("ft_meal_tag");
    if(raw){ var o=JSON.parse(raw); if(o.date===activeDate && o.tag) return o.tag; }
  }catch(e){ftCaught(e,'dsMealTagGet');}
  return dsMealWindowFor(dsCurrentHourFloat()); // sensible default: guess from the clock, user can override
}
function dsMealTagSet(tag){
  try{ store.set("ft_meal_tag", JSON.stringify({date:activeDate, tag:tag})); }catch(e){ftCaught(e,'dsMealTagSet');}
  var el=document.getElementById("meal-tag-picker");
  if(el){ Array.prototype.forEach.call(el.children, function(btn){ btn.classList.toggle("on", btn.getAttribute("data-tag")===tag); }); }
}
function _foodKey(f){ return (f.name||"").toLowerCase().trim()+"|"+(+f.cal||0); }
function _foodCopy(f){ var o={name:f.name,cal:+f.cal||0,protein:+f.protein||0,carbs:+f.carbs||0,fat:+f.fat||0}; if(+f.fiber) o.fiber=+f.fiber; if(+f.sodium) o.sodium=+f.sodium; if(+f.satfat) o.satfat=+f.satfat; if(+f.chol) o.chol=+f.chol; if(f.fdcId) o.fdcId=f.fdcId; if(+f.grams) o.grams=+f.grams; return o; }
function isFavObj(f){ var k=_foodKey(f); return loadFav().some(function(x){return _foodKey(x)===k;}); }
function addFoodObj(f){ var day=getDay(); var o=_foodCopy(f); o.id=Date.now().toString()+Math.floor(Math.random()*1000); o.mealTag=dsMealTagGet(); day.foods.push(o); saveDay(day); renderAll(); }

// ── JSON FOOD IMPORT (file upload, replaces that day's entries) ─────────
function importFoodFile(input){
  var file = input.files && input.files[0];
  if(!file) return;
  var reader = new FileReader();
  reader.onload = function(e){
    try{ importFoodJSON(JSON.parse(e.target.result)); }
    catch(err){ ftCaught(err,'reader.onload'); toast("Couldn't parse that file — check it's valid JSON"); }
    input.value = ""; // allow re-selecting the same file next time
  };
  reader.readAsText(file);
}

// Accepts either one day object {date, meals} or an array of them.
// REPLACES that date's food log entirely.
function importFoodJSON(data){
  var days = Array.isArray(data) ? data : [data];
  var importedCount = 0, dayCount = 0, skipped = [];
  days.forEach(function(d){
    if(!d || !d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)){ skipped.push(d&&d.date||"?"); return; }
    var meals = d.meals || {};
    var foods = [];
    Object.keys(meals).forEach(function(mealKey){
      var tag = mealKey.charAt(0).toUpperCase()+mealKey.slice(1).toLowerCase();
      if(!/^(Breakfast|Lunch|Dinner|Snack)$/.test(tag)) tag = "Snack"; // "other" -> Snack
      (meals[mealKey]||[]).forEach(function(f,i){
        if(!f || !f.name) return;
        var cal = +f.calories || +f.cal || 0;
        if(cal<=0) return;
        var o = {
          name: String(f.name).trim(),
          cal: cal,
          protein: +f.protein || 0,
          carbs: +f.carbs || 0,
          fat: +f.fat || 0,
          id: Date.now().toString()+Math.floor(Math.random()*10000)+i,
          mealTag: tag
        };
        if(f.fiber) o.fiber = +f.fiber;
        if(f.amount) o.name += " ("+f.amount+")";
        foods.push(o);
      });
    });
    var day = getDay(d.date);
    day.foods = foods; // replace, per import spec
    appData[d.date] = day;
    importedCount += foods.length;
    dayCount++;
  });
  saveAll();
  renderAll();
  if(skipped.length) toast("Skipped "+skipped.length+" entr"+(skipped.length===1?"y":"ies")+" with bad/missing dates");
  else toast("Imported "+importedCount+" food"+(importedCount===1?"":"s")+" across "+dayCount+" day"+(dayCount===1?"":"s"));
}
function toggleFavById(id){
  var f=getDay().foods.filter(function(x){return x.id==id;})[0]; if(!f) return;
  var fav=loadFav(), k=_foodKey(f), i=fav.map(_foodKey).indexOf(k);
  if(i>=0){ fav.splice(i,1); toast("Removed from favorites"); } else { fav.push(_foodCopy(f)); toast("\u2605 Favorited"); }
  saveFav(fav); renderAll();
}
// ── Food History Search: searches every logged day, not just the last 10 ──
var _fhDebounce=null;
var _fhCache={};
function fhSearch(q){
  clearTimeout(_fhDebounce);
  _fhDebounce=setTimeout(function(){ fhRunSearch(q); }, 180);
}
function fhRunSearch(q){
  q=(q||"").trim().toLowerCase();
  var statusEl=document.getElementById("fh-status"), resEl=document.getElementById("fh-results");
  if(!statusEl||!resEl) return;
  _fhCache={};
  if(q.length<2){ statusEl.textContent=""; resEl.innerHTML=""; return; }

  var keys=Object.keys(appData).sort().reverse();
  var grouped={}; // key -> {food, count, lastDate}
  for(var i=0;i<keys.length;i++){
    var dk=keys[i], fs=(appData[dk]&&appData[dk].foods)||[];
    for(var j=0;j<fs.length;j++){
      var fo=fs[j];
      if(!fo.name || fo.name.toLowerCase().indexOf(q)===-1) continue;
      var k=_foodKey(fo);
      if(!grouped[k]){ grouped[k]={food:_foodCopy(fo), count:0, lastDate:dk}; }
      grouped[k].count++;
      if(dk>grouped[k].lastDate) grouped[k].lastDate=dk;
    }
  }
  var results=Object.keys(grouped).map(function(k){ return grouped[k]; });
  results.sort(function(a,b){ return a.lastDate<b.lastDate?1:-1; }); // most recently eaten first

  if(!results.length){ statusEl.textContent="No matches in your food history"; resEl.innerHTML=""; return; }
  statusEl.textContent=results.length+" match"+(results.length===1?"":"es");
  resEl.innerHTML=results.slice(0,40).map(function(r,i){
    var f=r.food;
    var when = r.lastDate===todayKey() ? "today" : (r.lastDate===localDateKey(new Date(Date.now()-86400000)) ? "yesterday" : "last "+prettyDate(r.lastDate));
    var countLbl = r.count>1 ? r.count+"\u00d7 logged \u00b7 " : "";
    _fhCache[i]=f;
    return '<div class="fh-row">'+
      '<div class="fh-info"><div class="fh-name">'+escH(f.name)+'</div>'+
      '<div class="fh-meta">'+f.cal+' cal \u00b7 '+f.protein+'g P \u00b7 '+countLbl+'eaten '+when+'</div></div>'+
      '<button class="fh-add" onclick="fhAdd('+i+')">+ Log</button>'+
      '</div>';
  }).join("");
}
function fhAdd(i){
  var f=_fhCache[i]; if(!f) return;
  addFoodObj(f);
  toast("Added "+f.name);
}
function toast(msg){
  var t=document.getElementById("ft-toast");
  if(!t){ t=document.createElement("div"); t.id="ft-toast"; t.style.cssText="position:fixed;left:50%;bottom:88px;transform:translateX(-50%);background:#1f2937;color:#e6fffb;border:1px solid #6fcf9755;padding:10px 16px;border-radius:20px;font-size:13px;z-index:99999;opacity:0;transition:opacity .2s;pointer-events:none;max-width:80%;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.4)"; document.body.appendChild(t); }
  t.textContent=msg; t.style.opacity="1"; clearTimeout(t._tm); t._tm=setTimeout(function(){ t.style.opacity="0"; }, 1500);
}


// ── BATCH C: SETTINGS SYNC TO SHEET ─────────────────────────────────────
function buildConfig(){
  var keys=["ft_stiff","ft_name","ft_start_weight","ft_goal_weight","ft_cal","ft_cal_rest","ft_goal_mode","ft_cal_maint","ft_last_deload","ft_cal_recovery","ft_cal_active","ft_cal_ride","ft_protein","ft_carbs","ft_fat","ft_burned","ft_water","ft_supps","ds_swaps","ds_usermoves","ds_ut_on","ds_lt_on","ds_gym_on","ds_backreset","ds_pain","ds_step_max","ds_prog","ds_rotate","ds_var_rotate","ds_custom","ds_hidden","ds_layout","ds_flowcustom","ft_cfg_ts","ft_height_in","ft_age","ft_sex","ft_proj","ft_lr_force"];
  var cfg={}; keys.forEach(function(k){ var v=store.get(k); if(v!=null&&v!=="") cfg[k]=v; });
  // Imported Mon–Sun plan travels with a timestamp so the newest import/reset wins
  // across devices. Only sent once this device has touched the plan (ts set), so a
  // fresh install never blanks the copy in the Sheet. An empty string = "reverted".
  var pts=store.get("ds_custom_plan_ts");
  if(pts){ cfg.ds_custom_plan=store.get("ds_custom_plan")||""; cfg.ds_custom_plan_ts=pts; }
  return cfg;
}
var configSyncRevision = 0, configSyncChain = Promise.resolve();
function syncConfig(){
  var revision = configSyncRevision, payload = {config:buildConfig()};
  var deployment = SHEETS_DEPLOYMENT;
  var task = configSyncChain.then(function(){
    if (deployment !== SHEETS_DEPLOYMENT) throw new Error("Sheets connection changed during sync.");
    return postPayload(payload);
  }).then(function(){
    if (revision === configSyncRevision) store.set("ft_config_pending", "");
  });
  configSyncChain = task.catch(function(err){ ftCaught(err,"syncConfig"); });
  return task;
}
function pushConfig(){
  configSyncRevision++;
  store.set("ft_config_pending", "1");
  if (sheetsAuthorized()) return syncConfig().catch(function(){});
  return Promise.resolve();
}
function applyConfig(cfg){
  if(!cfg||typeof cfg!=="object") return false;
  // A setting saved as the text "undefined" (from an old build) can't be parsed; drop it.
  for(var _ck in cfg){ if(cfg[_ck]==='undefined'||cfg[_ck]===undefined) delete cfg[_ck]; }
  var allow={ft_stiff:1,ft_name:1,ft_start_weight:1,ft_goal_weight:1,ft_cal:1,ft_cal_rest:1,ft_goal_mode:1,ft_cal_maint:1,ft_last_deload:1,ft_cal_recovery:1,ft_cal_active:1,ft_cal_ride:1,ft_protein:1,ft_carbs:1,ft_fat:1,ft_burned:1,ft_water:1,ft_supps:1,ds_swaps:1,ds_usermoves:1,ds_ut_on:1,ds_lt_on:1,ds_gym_on:1,ds_backreset:1,ds_pain:1,ds_step_max:1,ds_prog:1,ds_rotate:1,ds_var_rotate:1,ds_hidden:1,ds_flowcustom:1,ft_cfg_ts:1,ft_height_in:1,ft_age:1,ft_sex:1,ft_proj:1,ft_lr_force:1};
  // Settings saved on this device are timestamped (ft_cfg_ts). If the Sheet's copy is
  // older (e.g. a background pull lands before the Save push reaches Apps Script),
  // keep the local ft_* settings instead of reverting them, and re-push them.
  var _myTs=parseInt(store.get('ft_cfg_ts'),10)||0, _inTs=parseInt(cfg.ft_cfg_ts,10)||0;
  var _staleSettings=_myTs>_inTs;
  if(_staleSettings){ try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'applyConfig');} }
  var any=false;
  var _planChanged=dsApplySyncedPlan(cfg);
  Object.keys(cfg).forEach(function(k){ if(_staleSettings&&k.indexOf('ft_')===0) return; if(allow[k]&&cfg[k]!=null){ store.set(k, typeof cfg[k]==="string"?cfg[k]:JSON.stringify(cfg[k])); any=true; } });
  if(_planChanged){
    // DS_SESSIONS is built once at startup, so a newly synced plan needs a reload.
    toast("Exercise plan synced from Sheet \u2014 reloading\u2026");
    setTimeout(function(){ location.reload(); }, 900);
    return true;
  }
  if(!any) return false;
  USER_NAME=store.get('ft_name')||"";
  START_WEIGHT=parseFloat(store.get('ft_start_weight'))||START_WEIGHT;
  GOAL_WEIGHT=parseFloat(store.get('ft_goal_weight'))||0;
  GOALS.cal=parseInt(store.get('ft_cal'))||GOALS.cal;
  GOALS.calRest=parseInt(store.get('ft_cal_rest'))||GOALS.calRest;
  if(GOAL_MODES[store.get('ft_goal_mode')]) GOAL_MODE=store.get('ft_goal_mode');
  GOALS.calRecovery=parseInt(store.get('ft_cal_recovery'))||GOALS.calRecovery;
  GOALS.calActive=parseInt(store.get('ft_cal_active'))||GOALS.calActive;
  GOALS.calRide=parseInt(store.get('ft_cal_ride'))||GOALS.calRide;
  GOALS.protein=parseInt(store.get('ft_protein'))||GOALS.protein;
  GOALS.carbs=parseInt(store.get('ft_carbs'))||GOALS.carbs; GOALS.fat=parseInt(store.get('ft_fat'))||GOALS.fat; GOALS.burned=parseInt(store.get('ft_burned'))||GOALS.burned;
  WATER_GOAL=parseInt(store.get('ft_water'))||WATER_GOAL;
  try{ var sv=JSON.parse(store.get('ft_supps')||'null'); if(Array.isArray(sv)) SUPPS=sv; }catch(e){ftCaught(e,'applyConfig');}
  initHealthSettings();
  try{ var swv=JSON.parse(store.get('ds_swaps')||'null'); if(swv&&typeof swv==='object'){ DS_SWAPS=swv; if(dsMigrateSwaps()) dsSaveSwaps(); if(dsSwapShiftV302()) dsSaveSwaps(); if(dsSwapResetV528()) dsSaveSwaps(); } }catch(e){ftCaught(e,'applyConfig');}
  // Merge (not overwrite) the four per-day/per-exercise maps below: each device may have
  // logged its own entries locally since the last sync, and a straight overwrite would
  // silently erase whichever side didn't happen to push last. Incoming keys win on conflict
  // (last pushed wins per-key), everything else from both sides is kept.
  try{ var umv=JSON.parse(cfg.ds_usermoves||'null'); if(umv&&typeof umv==='object'){ for(var k1 in umv) DS_USERMOVES[k1]=umv[k1]; store.set('ds_usermoves',JSON.stringify(DS_USERMOVES)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var brv=JSON.parse(cfg.ds_backreset||'null'); if(brv&&typeof brv==='object'){ for(var k5 in brv) DS_BR_DONE[k5]=brv[k5]; store.set('ds_backreset',JSON.stringify(DS_BR_DONE)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var ltv=JSON.parse(cfg.ds_lt_on||'null'); if(ltv&&typeof ltv==='object'){ for(var k4 in ltv) DS_LT_ON[k4]=ltv[k4]; store.set('ds_lt_on',JSON.stringify(DS_LT_ON)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var gyv=JSON.parse(cfg.ds_gym_on||'null'); if(gyv&&typeof gyv==='object'){ for(var k5 in gyv) DS_GYM_ON[k5]=gyv[k5]; store.set('ds_gym_on',JSON.stringify(DS_GYM_ON)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var utv=JSON.parse(cfg.ds_ut_on||'null'); if(utv&&typeof utv==='object'){ for(var k3 in utv) DS_UT_ON[k3]=utv[k3]; store.set('ds_ut_on',JSON.stringify(DS_UT_ON)); } }catch(e){ftCaught(e,'applyConfig');}

  try{ var smv=JSON.parse(cfg.ds_step_max||'null'); if(smv&&typeof smv==='object'){ for(var k4 in smv) DS_STEP_LIM[k4]=smv[k4]; store.set('ds_step_max',JSON.stringify(DS_STEP_LIM)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var pnv=JSON.parse(cfg.ds_pain||'null'); if(pnv&&typeof pnv==='object'){ for(var k3 in pnv) DS_PAIN[k3]=pnv[k3]; store.set('ds_pain',JSON.stringify(DS_PAIN)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var prv=JSON.parse(cfg.ds_prog||'null'); if(prv&&typeof prv==='object'){ for(var k4 in prv) DS_PROG[k4]=prv[k4]; store.set('ds_prog',JSON.stringify(DS_PROG)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var csv=JSON.parse(cfg.ds_custom||'null'); if(csv&&typeof csv==='object'){ for(var k5 in csv) DS_CUSTOM[k5]=csv[k5]; store.set('ds_custom',JSON.stringify(DS_CUSTOM)); } }catch(e){ftCaught(e,'applyConfig');}
  try{ var lyv=JSON.parse(cfg.ds_layout||'null'); if(lyv&&typeof lyv==='object'){ for(var k7 in lyv) DS_LAYOUT[k7]=lyv[k7]; _dsLayCache={}; store.set('ds_layout',JSON.stringify(DS_LAYOUT)); } dsLayoutMigrate515(true); dsLayoutMigrate527(true); dsLayoutMigrate530(true); dsLayoutMigrate545(true); dsLayoutMigrate547(true); dsLayoutMigrate556(true); dsLayoutMigrate559(true); }catch(e){ftCaught(e,'applyConfig');}
  try{ var hdv=JSON.parse(cfg.ds_hidden||'null'); if(hdv&&typeof hdv==='object'){ for(var k6 in hdv) DS_HIDDEN[k6]=hdv[k6]; _dsHidCache=null; store.set('ds_hidden',JSON.stringify(DS_HIDDEN)); } dsLayoutMigrate516(true); dsLayoutMigrate518(true); dsLayoutMigrate524(true); dsLayoutMigrate525(true); dsLayoutMigrate532(true); }catch(e){ftCaught(e,'applyConfig');}
  try{ var fcv=JSON.parse(cfg.ds_flowcustom||'null'); if(fcv&&typeof fcv==='object'&&Array.isArray(fcv.ids)&&!(store.get('ds_flow_mig292')&&dsFlowIsOldDefault(fcv.ids))){ DS_FLOW_CUSTOM.active=!!fcv.active; DS_FLOW_CUSTOM.ids=fcv.ids; } }catch(e){ftCaught(e,'applyConfig');}
  if(store.get('ds_rotate')!=null) DS_ROTATE=(store.get('ds_rotate')==='1');
  if(store.get('ds_var_rotate')!=null) DS_VAR_ROTATE=(store.get('ds_var_rotate')==='1');
  renderAll();
  return true;
}
function pullConfig(apply,cb){
  sheetsRequest("config").then(function(cfg){
    if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) throw new Error("Invalid settings response.");
    return [true,cfg,!!(apply && applyConfig(cfg))];
  }).catch(function(err){ ftCaught(err,"pullConfig"); return [false]; }).then(function(result){
    if (cb) cb.apply(null,result);
  });
}
function pullConfigManual(){
  if(!SHEETS_DEPLOYMENT){ toast("Connect Google Sheets in Settings first"); return; }
  toast("Loading settings\u2026");
  pullConfig(true,function(ok,cfg,applied){ toast(ok?(applied?"\u2713 Settings loaded from Sheet":"No saved settings in the Sheet yet"):"Couldn\u2019t reach the Sheet"); });
}


// ── BATCH D: PROGRESSIVE OVERLOAD HELPERS ──────────────────────────────
function exDetailStr(e){ if(!e||(!e.sets&&!e.reps&&!e.load&&!e.avgHR)) return ""; var sr=""; if(e.sets&&e.reps) sr=e.sets+"\u00d7"+e.reps; else if(e.sets) sr=e.sets+"\u00d7?"; else if(e.reps) sr=/^\d+$/.test(String(e.reps).trim())?(e.reps+" reps"):String(e.reps); var hr=e.avgHR?("\u2764 "+e.avgHR+(e.peakHR?("/"+e.peakHR):"")+"bpm"):""; return [sr+(e.load?(" @ "+e.load):""),hr].filter(Boolean).join(" \u00b7 ").trim(); }


// ── MEDITATION POP-OUT TIMER ────────────────────────────────────────────
var medTimer={dur:600,remaining:600,running:false,endTime:0,iv:null,wl:null,done:false};
var MED_PRESETS=[3,5,10,15,20];
function _fmtMMSS(s){ s=Math.max(0,s|0); var m=Math.floor(s/60),x=s%60; return (m<10?"0":"")+m+":"+(x<10?"0":"")+x; }
function medRenderTime(){ var el=document.getElementById("med-time"); if(el) el.textContent=_fmtMMSS(medTimer.remaining); }
function medUpdateChips(){
  var el=document.getElementById("med-chips"); if(!el) return;
  el.innerHTML=MED_PRESETS.map(function(m){ var on=medTimer.dur===m*60;
    return '<span onclick="medSetDur('+m+')" style="cursor:'+(medTimer.running?"default":"pointer")+';opacity:'+(medTimer.running?".35":"1")+';font-size:12px;padding:7px 13px;border-radius:16px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;border:1px solid '+(on?"#a78bfa":"#38383a")+';background:'+(on?"#a78bfa22":"transparent")+';color:'+(on?"#a78bfa":"#8b8ba0")+'">'+m+'m</span>';
  }).join("");
}
function medUpdateBtns(){
  var main=document.getElementById("med-btn-main"),fin=document.getElementById("med-btn-finish"),rst=document.getElementById("med-btn-reset");
  if(!main) return;
  if(medTimer.done){ main.textContent="Log session"; fin.style.display="none"; rst.style.display="inline-block"; }
  else if(medTimer.running){ main.textContent="Pause"; fin.style.display="inline-block"; rst.style.display="none"; }
  else if(medTimer.remaining<medTimer.dur){ main.textContent="Resume"; fin.style.display="inline-block"; rst.style.display="inline-block"; }
  else { main.textContent="Start"; fin.style.display="none"; rst.style.display="none"; }
}
function openMedTimer(){
  var pre=parseInt(document.getElementById("med-mins").value)||0;
  medTimer.dur=(pre>0?Math.min(pre,120):10)*60; medTimer.remaining=medTimer.dur; medTimer.running=false; medTimer.done=false;
  var st=document.getElementById("med-status"); if(st) st.textContent="";
  var c=document.getElementById("med-circle"); if(c) c.classList.remove("breathing");
  document.getElementById("med-timer-overlay").style.display="flex";
  try{ medQuoteRender(); }catch(e){ftCaught(e,'medQuote');}
  medRenderTime(); medUpdateChips(); medUpdateBtns();
}
function closeMedTimer(){ medStop(); document.getElementById("med-timer-overlay").style.display="none"; }
function medCancelQuick(){ medTimer.quick=null; }
function medSetDur(m){ if(medTimer.running) return; medTimer.dur=m*60; medTimer.remaining=m*60; medTimer.done=false; var st=document.getElementById("med-status"); if(st) st.textContent=""; medRenderTime(); medUpdateChips(); medUpdateBtns(); }
function medMain(){ if(medTimer.done) return medFinishLog(); if(medTimer.running) medPause(); else medStart(); }
function medStart(){
  if(medTimer.remaining<=0) medTimer.remaining=medTimer.dur;
  medTimer.running=true; medTimer.done=false; medTimer.endTime=Date.now()+medTimer.remaining*1000;
  clearInterval(medTimer.iv); medTimer.iv=setInterval(medTick,250);
  var c=document.getElementById("med-circle"); if(c) c.classList.add("breathing");
  document.getElementById("med-status").textContent="Breathe\u2026"; medWakeOn(); medUpdateChips(); medUpdateBtns();
}
function medPause(){
  medTimer.running=false; clearInterval(medTimer.iv); medTimer.iv=null;
  medTimer.remaining=Math.max(0,Math.round((medTimer.endTime-Date.now())/1000));
  var c=document.getElementById("med-circle"); if(c) c.classList.remove("breathing");
  document.getElementById("med-status").textContent="Paused"; medWakeOff(); medRenderTime(); medUpdateChips(); medUpdateBtns();
}
function medStop(){ medTimer.running=false; clearInterval(medTimer.iv); medTimer.iv=null; var c=document.getElementById("med-circle"); if(c) c.classList.remove("breathing"); medWakeOff(); }
function medReset(){ medStop(); medTimer.remaining=medTimer.dur; medTimer.done=false; try{ medQuoteRender(); }catch(e){ftCaught(e,'medQuote');} var st=document.getElementById("med-status"); if(st) st.textContent=""; medRenderTime(); medUpdateChips(); medUpdateBtns(); }
function medTick(){ medTimer.remaining=Math.max(0,Math.round((medTimer.endTime-Date.now())/1000)); medRenderTime(); if(medTimer.remaining<=0) medComplete(); }
function medComplete(){
  medTimer.running=false; clearInterval(medTimer.iv); medTimer.iv=null; medTimer.done=true; medTimer.remaining=0;
  var c=document.getElementById("med-circle"); if(c) c.classList.remove("breathing");
  document.getElementById("med-status").textContent="\u2713 Session complete"; medRenderTime(); medUpdateBtns(); medWakeOff(); medBell();
  try{ medReflectRender(); }catch(e){ftCaught(e,'medReflect');}
}
// ── MEDITATION: Stoic quotes (v549) ─────────────────────────────────────
// One quote per day (same all day), tap to shuffle; a reflection prompt
// replaces it when the session completes. Public-domain translations.
var STOIC_QUOTES=[
 ["You have power over your mind — not outside events. Realize this, and you will find strength.","Marcus Aurelius"],
 ["The happiness of your life depends upon the quality of your thoughts.","Marcus Aurelius"],
 ["Very little is needed to make a happy life; it is all within yourself, in your way of thinking.","Marcus Aurelius"],
 ["Waste no more time arguing about what a good man should be. Be one.","Marcus Aurelius"],
 ["The impediment to action advances action. What stands in the way becomes the way.","Marcus Aurelius"],
 ["Do every act of your life as if it were your last.","Marcus Aurelius"],
 ["Nowhere can a man find a quieter retreat than in his own soul.","Marcus Aurelius"],
 ["Begin the morning by saying to yourself: I shall meet the meddling, the ungrateful, the arrogant. None of them can hurt me.","Marcus Aurelius"],
 ["Confine yourself to the present.","Marcus Aurelius"],
 ["It is not things that disturb us, but our judgments about things.","Epictetus"],
 ["Some things are within our power, while others are not.","Epictetus"],
 ["No man is free who is not master of himself.","Epictetus"],
 ["First say to yourself what you would be; then do what you have to do.","Epictetus"],
 ["Wealth consists not in having great possessions, but in having few wants.","Epictetus"],
 ["It is impossible for a man to learn what he thinks he already knows.","Epictetus"],
 ["We suffer more often in imagination than in reality.","Seneca"],
 ["While we are postponing, life speeds by.","Seneca"],
 ["Begin at once to live, and count each separate day as a separate life.","Seneca"],
 ["It is not that we have a short time to live, but that we waste a lot of it.","Seneca"],
 ["Difficulties strengthen the mind, as labor does the body.","Seneca"],
 ["He who is everywhere is nowhere.","Seneca"],
 ["Each day, as it comes, should be welcomed and reduced to our own possession.","Seneca"],
 ["We should every night call ourselves to an account.","Seneca"]
];
var STOIC_PROMPTS=[
 "What is within my control today — and what isn't?",
 "Where did I react to an event instead of my judgment of it?",
 "What one action today would make me proud of tonight?",
 "What am I worrying about that hasn't happened?",
 "What went well today, and what would I do better?"
];
var medQuoteIdx=null;
function medQuoteDayIdx(){ var d=new Date(), n=Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/864e5); return n%STOIC_QUOTES.length; }
function medEsc(t){ return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }
function medQuoteRender(){
  var el=document.getElementById("med-quote"); if(!el) return;
  if(medQuoteIdx===null) medQuoteIdx=medQuoteDayIdx();
  var q=STOIC_QUOTES[medQuoteIdx];
  el.innerHTML='<div style="font-size:16px;line-height:1.5;color:#e8e6f5;font-style:italic">“'+medEsc(q[0])+'”</div>'
    +'<div style="font-size:12px;color:#a78bfa;margin-top:6px;font-family:\'DM Sans\',system-ui,sans-serif">— '+medEsc(q[1])+'</div>';
}
function medQuoteNext(){
  if(medTimer.done) return;
  var n=STOIC_QUOTES.length, i=Math.floor(Math.random()*(n-1)); medQuoteIdx=(i>=(medQuoteIdx||0))?i+1:i; medQuoteRender();
}
function medReflectRender(){
  var el=document.getElementById("med-quote"); if(!el) return;
  var d=new Date(), p=STOIC_PROMPTS[(d.getDate()+d.getMonth())%STOIC_PROMPTS.length];
  el.innerHTML='<div style="font-size:11px;letter-spacing:2px;color:#a78bfa;text-transform:uppercase;font-family:\'DM Sans\',system-ui,sans-serif">Reflect</div>'
    +'<div style="font-size:16px;line-height:1.5;color:#e8e6f5;margin-top:6px">'+medEsc(p)+'</div>';
}
// ── MEDITATION: daily habit (v249) ───────────────────────────────────────
// Opened from the Today card or the post-yoga prompt, the timer logs the
// session itself on Finish — no detour to the Log tab.
var MED_DAILY_TARGET=10; // minutes suggested per day
function medMinsForKey(k){ var d=appData[k]; return (d&&d.meditation)?d.meditation.reduce(function(a,x){return a+(+x.mins||0);},0):0; }
function medOpenQuick(mins,label){
  var mm=document.getElementById("med-mins"); if(mm) mm.value=mins||MED_DAILY_TARGET;
  openMedTimer(); medTimer.quick=label||"Silent";
}
function medQuickLog(mins){
  var d=getDay(); d.meditation=d.meditation||[];
  d.meditation.push({mins:mins,type:medTimer.quick||"Silent",clarity:0});
  saveDay(d); medTimer.quick=null;
  var mm=document.getElementById("med-mins"); if(mm) mm.value="";
  toast("\u2713 Meditation logged \u2014 "+mins+" min");
  try{ renderAll(); }catch(e){ftCaught(e,'medQuickLog');} try{ dsRender(); }catch(e){ftCaught(e,'medQuickLog');}
}
function medStreak(){
  var n=0, d=new Date(); if(!medMinsForKey(todayKey())) d.setDate(d.getDate()-1);
  for(var g=0;g<400;g++){ if(medMinsForKey(localDateKey(d))>0){ n++; d.setDate(d.getDate()-1); } else break; }
  return n;
}
function medWeekMins(){ var t=0,d=new Date(); for(var i=0;i<7;i++){ t+=medMinsForKey(localDateKey(d)); d.setDate(d.getDate()-1); } return t; }
// v419: Daily Back Reset — fixed ~6-min lower-back yoga add-on shown every day on the
// Today tab, below the session. Not part of any session, so no swap/custom/one-day
// mode ever replaces it. Done-state is per date and synced (ds_backreset).
var DS_BACKRESET=[
  {n:'Cat-Cow',s:60,c:'On hands and knees. Inhale, drop the belly and lift the chest; exhale, round the spine up. Slow and breath-led.'},
  {n:'Child’s Pose',s:60,c:'Knees wide, hips back to heels, arms long in front. Breathe into the low back and let it widen.'},
  {n:'Sphinx',s:45,c:'Lie on your belly, forearms down, elbows under shoulders. Lift the chest gently; glutes relaxed. Ease off if the back pinches.'},
  {n:'Knees-to-Chest',s:45,c:'On your back, hug both knees in and rock gently side to side to massage the low back.'},
  {n:'Supine Twist — left',s:30,c:'Knees fall to the left, shoulders stay down, look right. Let gravity do the work.'},
  {n:'Supine Twist — right',s:30,c:'Knees fall to the right, shoulders stay down, look left.'},
  {n:'Reclined Figure-4 — left',s:30,c:'Left ankle over right knee, pull the right thigh in. Stretches the glute and piriformis, which often pull on the low back.'},
  {n:'Reclined Figure-4 — right',s:30,c:'Right ankle over left knee, pull the left thigh in.'},
  // v558 (Dec 10 2026): shoulder add-on — back of shoulder / upper back only (nothing that
  // stretches the front of the shoulder while it's irritated).
  {n:'Thread the Needle — right',s:45,c:'From hands and knees, slide your right arm under your body, palm up, and rest the right shoulder and ear on the floor. Breathe into the upper back. Ease off if the front of the shoulder or biceps hurts.'},
  {n:'Thread the Needle — left',s:45,c:'Same on the other side: left arm slides under, left shoulder rests down.'},
  {n:'Eagle Arms (or self-hug)',s:30,c:'Seated or kneeling. Cross your arms and hug your shoulders (or wrap into eagle arms if comfortable). Lift the elbows slightly to feel the stretch between the shoulder blades. No pain at the front of the shoulder.'},
  {n:'Child’s Pose (finish)',s:30,c:'Back to child’s pose. Slow exhales.'}
];
var DS_BR_DONE={}; try{ DS_BR_DONE=JSON.parse(store.get('ds_backreset')||'{}')||{}; }catch(e){ ftCaught(e,'startup'); DS_BR_DONE={}; }
var DS_BR_OPEN=false, DS_BR_RUN=null;
function dsBrSave(){ try{ dsTrimDateKeys(DS_BR_DONE,120); }catch(e){ftCaught(e,'dsBrSave');} try{ store.set('ds_backreset',JSON.stringify(DS_BR_DONE)); }catch(e){ftCaught(e,'dsBrSave');} try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsBrSave');} }
// v421: a finished/marked Back Reset is also written to the day's exercise log as a
// yoga entry, so it flows into Google Health / weekly exports, training time and Sheets.
function dsBrLogId(dk){ return 'backreset_'+dk; }
function dsBrWriteLog(dk,on,secs){
  try{
    var ftData=JSON.parse(store.get("ft_data")||"{}");
    if(!ftData[dk]) ftData[dk]={foods:[],exercises:[],weight:null,waterOz:0,wellness:{},supplements:{}};
    if(!ftData[dk].exercises) ftData[dk].exercises=[];
    var id=dsBrLogId(dk), ex=ftData[dk].exercises, has=ex.some(function(x){return x.id===id;});
    if(on && !has){
      secs=secs||DS_BACKRESET.reduce(function(a,p){return a+p.s+DS_BR_GAP;},0);
      var mins=Math.round(secs/60), now=Date.now();
      var e={name:'Yoga — Daily Back Reset ('+mins+' min)',calories:(calAdj(mins*3)),type:'yoga',id:id,actualSecs:secs,startTs:now-secs*1000,endTs:now};
      if(ftData[dk].exTombs) delete ftData[dk].exTombs['n_'+e.name.toLowerCase()];
      ex.push(e);
    } else if(!on && has){
      var gone=ex.filter(function(x){return x.id===id;})[0];
      ftData[dk].exTombs=ftData[dk].exTombs||{}; ftData[dk].exTombs['n_'+String(gone.name).toLowerCase().trim()]=Date.now();
      ftData[dk].exercises=ex.filter(function(x){return x.id!==id;});
    } else return;
    store.set("ft_data",JSON.stringify(ftData));
    if(typeof appData!=="undefined") appData=ftData;
    try{ renderAll(); }catch(e){ftCaught(e,'dsBrWriteLog');}
    try{ pushToSheets(); }catch(e){ftCaught(e,'dsBrWriteLog');}
  }catch(e){ftCaught(e,'dsBrWriteLog');}
}
// v422: days marked done before v421 (or synced from another device) had no log
// entry, so they never reached the exports. Backfill any done day that's missing one.
function dsBrBackfill(){ try{ for(var dk in DS_BR_DONE){ if(!DS_BR_DONE[dk]) continue; var d=appData[dk]; var has=d&&d.exercises&&d.exercises.some(function(x){return x.id===dsBrLogId(dk);}); if(!has) dsBrWriteLog(dk,true); } }catch(e){ftCaught(e,'dsBrBackfill');} }
setTimeout(dsBrBackfill,1500);
function dsBrToggleDone(){ DS_BR_DONE[activeDate]=!DS_BR_DONE[activeDate]; dsBrSave(); dsBrWriteLog(activeDate,!!DS_BR_DONE[activeDate]); dsRender(); }
function dsBrToggleOpen(){ DS_BR_OPEN=!DS_BR_OPEN; dsRender(); }
function dsBrMins(){ return Math.round(DS_BACKRESET.reduce(function(a,p){return a+p.s;},0)/60); }
var DS_BR_CTX=null, DS_BR_GAP=5;
function dsBrBeep(f,ms){ try{ var C=window.AudioContext||window.webkitAudioContext; if(!C) return; if(!DS_BR_CTX) DS_BR_CTX=new C(); if(DS_BR_CTX.state==='suspended') DS_BR_CTX.resume(); var c=DS_BR_CTX,o=c.createOscillator(),g=c.createGain(); o.frequency.value=f; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+ms/1000); o.start(); o.stop(c.currentTime+ms/1000); }catch(e){ftCaught(e,'dsBrBeep');} }
function dsBrStart(){ dsBrStop(true); dsBrBeep(660,150); DS_BR_RUN={i:0,left:DS_BR_GAP,gap:true,t0:Date.now()}; DS_BR_OPEN=true; DS_BR_RUN.t=setInterval(dsBrTick,1000); try{ medWakeOn(); }catch(e){ftCaught(e,'dsBrStart');} dsRender(); }
function dsBrStop(silent){ if(DS_BR_RUN&&DS_BR_RUN.t) clearInterval(DS_BR_RUN.t); DS_BR_RUN=null; try{ medWakeOff(); }catch(e){ftCaught(e,'dsBrStop');} if(!silent) dsRender(); }
function dsBrSkip(){ if(!DS_BR_RUN) return; DS_BR_RUN.left=1; dsBrTick(); }
function dsBrTick(){
  if(!DS_BR_RUN) return;
  DS_BR_RUN.left--;
  if(DS_BR_RUN.left>0 && DS_BR_RUN.left<=3) dsBrBeep(DS_BR_RUN.gap?660:520,120);   // countdown pips
  if(DS_BR_RUN.left<=0){
    if(DS_BR_RUN.gap){ // transition over -> hold starts
      DS_BR_RUN.gap=false; DS_BR_RUN.left=DS_BACKRESET[DS_BR_RUN.i].s; dsBrBeep(880,400);
    } else {
      DS_BR_RUN.i++;
      try{ if(navigator.vibrate) navigator.vibrate(200); }catch(e){}
      if(DS_BR_RUN.i>=DS_BACKRESET.length){ dsBrBeep(784,250); setTimeout(function(){dsBrBeep(1047,500);},280); var _brSecs=DS_BR_RUN?Math.round((Date.now()-DS_BR_RUN.t0)/1000):0; dsBrStop(true); DS_BR_DONE[activeDate]=true; dsBrSave(); dsBrWriteLog(activeDate,true,_brSecs>60?_brSecs:0); try{ toast('Back Reset done \u2713'); }catch(e){ftCaught(e,'dsBrTick');} dsRender(); return; }
      dsBrBeep(440,300); DS_BR_RUN.gap=true; DS_BR_RUN.left=DS_BR_GAP;
    }
  }
  dsBrPaint();
}
function dsBrPaint(){ var el=document.getElementById('ds-br-run'); if(!el||!DS_BR_RUN) return;
  var p=DS_BACKRESET[DS_BR_RUN.i], nx=DS_BACKRESET[DS_BR_RUN.i+1], gp=DS_BR_RUN.gap;
  el.innerHTML='<div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+(gp?'GET INTO POSITION \u00b7 ':'')+(DS_BR_RUN.i+1)+' / '+DS_BACKRESET.length+'</div>'
    +'<div style="font-weight:700;font-size:16px;margin-top:4px">'+p.n+'</div>'
    +'<div style="font-size:34px;font-weight:700;color:'+(gp?'#7dd3fc':'#c9a96e')+';margin:6px 0;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+DS_BR_RUN.left+'s</div>'
    +'<div style="font-size:12px;color:#aaa;line-height:1.5">'+p.c+'</div>'+(p.kind==='work'?arFig(p.ex):'')
    +((nx&&!gp)?'<div style="font-size:11px;color:#777;margin-top:8px">Next: '+nx.n+'</div>':'')
    +'<div style="display:flex;gap:8px;margin-top:10px"><button class="bs" style="flex:1" onclick="dsBrSkip()">Next ›</button><button class="bs" style="flex:1" onclick="dsBrStop()">Stop</button></div>';
}
function dsBackResetCardHtml(){
  if(!ftIsOwner()) return '';
  var ok=!!DS_BR_DONE[activeDate];
  var h='<div style="margin:0 0 14px;padding:14px;border-radius:12px;border:1px solid '+(ok?'#6fcf9755':'#c9a96e44')+';background:'+(ok?'#6fcf9711':'#c9a96e11')+'">'
    +'<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">'
    +'<div style="min-width:0;cursor:pointer" onclick="dsBrToggleOpen()"><div style="font-weight:700;font-size:14px">'+(ok?'✓ ':'')+'🧘‍♂️ Daily Back Reset</div>'
    +'<div style="font-size:11px;color:#888;margin-top:3px">~'+dsBrMins()+' min · cat-cow, child’s pose, twists · every day '+(DS_BR_OPEN?'▾':'▸')+'</div></div>'
    +'<button class="bp" style="padding:10px 14px;font-size:12px;white-space:nowrap" onclick="dsBrStart()">'+(ok?'Again':'▷ Start')+'</button></div>';
  if(DS_BR_RUN) h+='<div id="ds-br-run" style="margin-top:12px;padding-top:12px;border-top:1px solid #ffffff14"></div>';
  else if(DS_BR_OPEN){
    h+='<div style="margin-top:10px">'+DS_BACKRESET.map(function(p){ return '<div style="padding:7px 0;border-top:1px solid #ffffff10"><div style="display:flex;justify-content:space-between;font-size:13px"><b>'+p.n+'</b><span style="color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+p.s+'s</span></div><div style="font-size:11px;color:#999;line-height:1.5;margin-top:2px">'+p.c+'</div></div>'; }).join('')
      +'<button class="bs" style="width:100%;margin-top:8px" onclick="dsBrToggleDone()">'+(ok?'Mark not done':'Mark done (did it without the timer)')+'</button></div>';
  }
  return h+'</div>';
}
// v570 (Dec 20 2026): Right Arm Tendon Rehab — guided add-on for the right biceps tendon
// (3-step loading plan: protect, calm, rebuild). Like Daily Back Reset it sits below the
// session on the Today tab and no session swap replaces it. Device-local (store 'ds_armrehab'):
// {ecc:bool, days:{date:{done,pain,secs}}}. Eccentrics are off until the holds feel calm.
var AR_PAUSE=5;
var AR_STATE={ecc:false,days:{}}; try{ var _arS=JSON.parse(store.get('ds_armrehab')||'null'); if(_arS&&typeof _arS==='object'){ AR_STATE.ecc=!!_arS.ecc; AR_STATE.days=_arS.days&&typeof _arS.days==='object'?_arS.days:{}; } }catch(e){ ftCaught(e,'startup'); }
var AR_OPEN=false, AR_RUN=null;
var AR_EX=[
  {n:'Prone External Rotation',sets:3,s:20,rest:30,c:'Face down, forehead on your other hand (or a rolled towel). Right elbow at 90° in line with the shoulder. Pull the shoulder blade back and down toward your back pocket, then lift the fist while driving the elbow into the floor. Hold. No weight.'},
  {n:'Bayesian Biceps Isometric',sets:3,s:30,rest:45,c:'Same setup as your Bayesian curl: face away from the low door anchor, band taut, right upper arm slightly behind your torso. Light tension. Raise the hand until the wrist is level with the elbow (about 90°), squeeze toward the shoulder and hold completely still.'},
  {n:'Standing Biceps Eccentric',ecc:true,sets:3,s:35,rest:60,c:'Moderate load, abs and glutes tight. Curl up with the left hand helping, let go, and lower with the right arm over 3–5 s all the way into a stretch. About 5 slow lowers per set.'}
];
function arSteps(){
  var out=[], ex=AR_EX.filter(function(e){ return !e.ecc||AR_STATE.ecc; });
  ex.forEach(function(e,ei){ for(var k=1;k<=e.sets;k++){
    out.push({n:e.n+' \u2014 set '+k+'/'+e.sets,s:e.s,c:e.c,kind:'work',ex:e});
    if(!(ei===ex.length-1&&k===e.sets)) out.push({n:'Rest',s:e.rest,c:'Shake the arm out and breathe.',kind:'rest'});
  } });
  return out;
}
function arSave(){ try{ dsTrimDateKeys(AR_STATE.days,120); }catch(e){ftCaught(e,'arSave');} try{ store.set('ds_armrehab',JSON.stringify(AR_STATE)); }catch(e){ftCaught(e,'arSave');} }
function arDay(){ return AR_STATE.days[activeDate]||{}; }
function arMins(){ return Math.round(arSteps().reduce(function(a,p){return a+p.s+(p.kind==='work'?AR_PAUSE:0);},0)/60); }
function arToggleOpen(){ AR_OPEN=!AR_OPEN; dsRender(); }
function arToggleEcc(){ AR_STATE.ecc=!AR_STATE.ecc; arSave(); dsRender(); }
function arToggleDone(){ var d=AR_STATE.days[activeDate]||(AR_STATE.days[activeDate]={}); d.done=!d.done; arSave(); dsRender(); }
function arSetPain(n){ var d=AR_STATE.days[activeDate]||(AR_STATE.days[activeDate]={}); d.pain=(d.pain===n?null:n); arSave(); dsRender(); }
function arBegin(i){ var st=AR_RUN.steps[i]; AR_RUN.i=i; if(st.kind==='work'){ AR_RUN.gap=true; AR_RUN.left=AR_PAUSE; } else { AR_RUN.gap=false; AR_RUN.left=st.s; } }
function arStart(){ arStop(true); dsBrBeep(660,150); AR_RUN={steps:arSteps(),t0:Date.now(),i:0,gap:true,left:AR_PAUSE}; arBegin(0); AR_OPEN=true; AR_RUN.t=setInterval(arTick,1000); try{ medWakeOn(); }catch(e){ftCaught(e,'arStart');} dsRender(); }
function arStop(silent){ if(AR_RUN&&AR_RUN.t) clearInterval(AR_RUN.t); AR_RUN=null; try{ medWakeOff(); }catch(e){ftCaught(e,'arStop');} if(!silent) dsRender(); }
function arSkip(){ if(!AR_RUN) return; AR_RUN.left=1; arTick(); }
function arTick(){
  if(!AR_RUN) return;
  AR_RUN.left--;
  var st=AR_RUN.steps[AR_RUN.i];
  if(AR_RUN.left>0&&AR_RUN.left<=3) dsBrBeep(AR_RUN.gap?660:520,120);
  if(AR_RUN.left<=0){
    if(AR_RUN.gap){ AR_RUN.gap=false; AR_RUN.left=st.s; dsBrBeep(880,400); }
    else {
      try{ if(navigator.vibrate) navigator.vibrate(200); }catch(e){}
      if(AR_RUN.i+1>=AR_RUN.steps.length){
        dsBrBeep(784,250); setTimeout(function(){dsBrBeep(1047,500);},280);
        var secs=Math.round((Date.now()-AR_RUN.t0)/1000); arStop(true);
        var d=AR_STATE.days[activeDate]||(AR_STATE.days[activeDate]={}); d.done=true; d.secs=secs; arSave(); dsRender(); return;
      }
      arBegin(AR_RUN.i+1); dsBrBeep(440,300);
    }
  }
  arPaint();
}
function arPaint(){ var el=document.getElementById('ds-ar-run'); if(!el||!AR_RUN) return;
  var p=AR_RUN.steps[AR_RUN.i], nx=AR_RUN.steps[AR_RUN.i+1], gp=AR_RUN.gap, rs=p.kind==='rest';
  el.innerHTML='<div style="font-size:11px;color:#888">'+(gp?'GET INTO POSITION \u00b7 ':'')+(AR_RUN.i+1)+' / '+AR_RUN.steps.length+'</div>'
    +'<div style="font-weight:700;font-size:16px;margin-top:4px">'+p.n+'</div>'
    +'<div style="font-size:34px;font-weight:700;color:'+(gp||rs?'#7dd3fc':'#f87171')+';margin:6px 0">'+AR_RUN.left+'s</div>'
    +'<div style="font-size:12px;color:#aaa;line-height:1.5">'+p.c+'</div>'
    +((nx&&!gp)?'<div style="font-size:11px;color:#777;margin-top:8px">Next: '+nx.n+'</div>':'')
    +'<div style="display:flex;gap:8px;margin-top:10px"><button class="bs" style="flex:1" onclick="arSkip()">Next \u203a</button><button class="bs" style="flex:1" onclick="arStop()">Stop</button></div>';
}
function arFig(e){ try{ var f=DS_SETUPPICS['Rehab \u2014 '+e.n]; return f?'<div style="margin-top:8px">'+f()+'</div>':''; }catch(x){ ftCaught(x,'arFig'); return ''; } }
function dsArmRehabCardHtml(){
  if(!ftIsOwner()) return '';
  var dd=arDay(), ok=!!dd.done;
  var h='<div style="margin:0 0 14px;padding:14px;border-radius:12px;border:1px solid '+(ok?'#6fcf9755':'#f8717144')+';background:'+(ok?'#6fcf9711':'#f8717111')+'">'
    +'<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">'
    +'<div style="min-width:0;cursor:pointer" onclick="arToggleOpen()"><div style="font-weight:700;font-size:14px">'+(ok?'\u2713 ':'')+'\ud83e\uddb5 Right Arm Tendon Rehab</div>'
    +'<div style="font-size:11px;color:#888;margin-top:3px">~'+arMins()+' min \u00b7 protect, calm'+(AR_STATE.ecc?', rebuild':'')+' \u00b7 3\u20134\u00d7/week '+(AR_OPEN?'\u25be':'\u25b8')+'</div></div>'
    +'<button class="bp" style="padding:10px 14px;font-size:12px;white-space:nowrap" onclick="arStart()">'+(ok?'Again':'\u25b7 Start')+'</button></div>';
  if(AR_RUN) h+='<div id="ds-ar-run" style="margin-top:12px;padding-top:12px;border-top:1px solid #ffffff14"></div>';
  else if(AR_OPEN){
    h+='<div style="margin-top:10px">'+AR_EX.map(function(e){ var off=e.ecc&&!AR_STATE.ecc; return '<div style="padding:7px 0;border-top:1px solid #ffffff10'+(off?';opacity:.45':'')+'"><div style="display:flex;justify-content:space-between;font-size:13px"><b>'+e.n+'</b><span style="color:#888">'+e.sets+'\u00d7'+(e.ecc?'5 slow':e.s+'s')+(off?' \u00b7 off':'')+'</span></div><div style="font-size:12px;color:#aaa;line-height:1.5;margin-top:3px">'+e.c+'</div>'+arFig(e)+'</div>'; }).join('')+'</div>'
      +'<button class="bs" style="width:100%;margin-top:8px" onclick="arToggleEcc()">'+(AR_STATE.ecc?'Eccentrics ON \u2014 tap to turn off':'Add the eccentrics once the holds feel calm (tap to turn on)')+'</button>'
      +'<div style="margin-top:12px;font-size:11px;color:#888">Pain after (0\u201310)</div>'
      +'<div style="display:flex;gap:4px;margin-top:6px">'+[0,1,2,3,4,5,6,7,8,9,10].map(function(n){ var on=dd.pain===n; return '<button class="bs" style="flex:1;padding:8px 0;font-size:12px;'+(on?'background:#f8717133;border-color:#f87171;color:#f87171;':'')+'" onclick="arSetPain('+n+')">'+n+'</button>'; }).join('')+'</div>'
      +'<div style="font-size:11px;color:#888;line-height:1.5;margin-top:8px">'+(dd.pain>=5?'That\u2019s too high. Cut the load or sets next time, and keep your normal right-arm curls paused.':'Stay at 3/10 or lower during the work and settled by the next morning. If it\u2019s worse the next day, drop the load, reps or sets. See a PT for sudden weakness, a pop or bulge, night pain, or no improvement in 3\u20134 weeks.')+'</div>'
      +'<button class="bs" style="width:100%;margin-top:8px" onclick="arToggleDone()">'+(ok?'Mark not done':'Mark done (did it without the timer)')+'</button>';
  }
  return h+'</div>';
}
function dsMeditateCardHtml(){
  if(dsGuestMode()) return '';
  var done=medMinsForKey(activeDate), ok=done>0;
  return '<div style="margin:0 0 14px;padding:14px;border-radius:12px;border:1px solid '+(ok?'#6fcf9755':'#a78bfa44')+';background:'+(ok?'#6fcf9711':'#a78bfa11')+'">'
    +'<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">'
    +'<div><div style="font-weight:700;font-size:14px">'+(ok?'\u2713 ':'')+'\ud83e\uddd8 Meditate</div>'
    +'<div style="font-size:11px;color:#888;margin-top:3px">'+(ok?(done+' min today \u00b7 streak '+medStreak()+' day'+(medStreak()===1?'':'s')):(MED_DAILY_TARGET+' min \u00b7 sit, breathe, let the exhale lead'))+'</div></div>'
    +'<button class="bp" style="padding:10px 14px;font-size:12px;white-space:nowrap" onclick="medOpenQuick('+MED_DAILY_TARGET+')">'+(ok?'Another session':'\u25B7 Start')+'</button>'
    +'</div></div>';
}
function renderMedStreak(){
  var el=document.getElementById("dash-med-streak"); if(!el) return;
  var st=medStreak(), wk=medWeekMins();
  el.innerHTML=(st?('<span style="font-size:22px">\ud83e\uddd8</span> <b style="color:#a78bfa;font-size:18px">'+st+'</b> <span style="color:#888">day'+(st===1?'':'s')+' in a row</span>'):'<span style="color:#8b8b9c">Meditate today to start a streak \u2014 the Today tab has a one-tap timer.</span>')
    +'<div style="color:#888;margin-top:4px">'+wk+' min in the last 7 days'+(wk?' \u00b7 target '+(MED_DAILY_TARGET*7):'')+'</div>';
}
function medFinishLog(){
  var elapsed = medTimer.done ? Math.round(medTimer.dur/60) : Math.max(1, Math.ceil((medTimer.dur-medTimer.remaining)/60));
  if(medTimer.quick){ closeMedTimer(); medQuickLog(elapsed); return; }
  var mm=document.getElementById("med-mins"); if(mm) mm.value=elapsed;
  closeMedTimer();
  toast("Meditation: "+elapsed+" min \u2014 pick type/clarity, then Log Session");
  if(mm&&mm.scrollIntoView) mm.scrollIntoView({behavior:"smooth",block:"center"});
}
function medWakeOn(){ try{ if("wakeLock" in navigator){ navigator.wakeLock.request("screen").then(function(w){medTimer.wl=w;}).catch(function(){}); } }catch(e){} }
function medWakeOff(){ try{ if(medTimer.wl){ medTimer.wl.release(); medTimer.wl=null; } }catch(e){} }
function medBell(){
  try{ var Ctx=window.AudioContext||window.webkitAudioContext; if(!Ctx) return; var ctx=new Ctx(); var notes=[528,660,792];
    [0,0.5,1.0].forEach(function(t,i){ var o=ctx.createOscillator(),g=ctx.createGain(); o.type="sine"; o.frequency.value=notes[i]; o.connect(g); g.connect(ctx.destination);
      var stt=ctx.currentTime+t; g.gain.setValueAtTime(0,stt); g.gain.linearRampToValueAtTime(0.25,stt+0.04); g.gain.exponentialRampToValueAtTime(0.0001,stt+1.6); o.start(stt); o.stop(stt+1.7); });
  }catch(e){ftCaught(e,'medBell');}
}

initHealthSettings();

// A fresh page starts with local data until Google sign-in completes.
var _bn = document.getElementById("sync-banner");
if (_bn) {
  _bn.onclick = signinBannerTap;
  updateSigninBanner();
  sheetsAutoSignIn();
}
document.addEventListener("visibilitychange", function(){
  if (document.visibilityState === "visible" && !sheetsAuthorized()) { updateSigninBanner(); sheetsSilentSignIn(); }
});
setTimeout(renderAll, 0);

setInterval(function(){
  if (sheetsReady && !sheetsAuthorized()) {
    sheetsReady = false;
    sheetsConnectionStatus("Google sign-in expired. Sign in again to resume sync.");
  }
  if (!sheetsAuthorized()) { updateSigninBanner(); sheetsSilentSignIn(); } // v567
  if (!sheetsAuthorized() || window._ftSyncInFlight || dailySyncTask) return;
  if (store.get("ft_daily_pending")) flushPendingSync();
  else fetchSheet(function(rows,ok){ if(ok){ mergeRows(rows); renderAll(); } });
}, 60000);

// Recover an in-progress GPS tracking session if the page reloaded mid-walk/ride
// (backgrounded tab getting killed, screen lock causing a refresh, etc.)
try{ trkTryRestore(); }catch(e){ftCaught(e,'startup');}



var TG_YOGA_ID="wednesday-yoga-flow"; // key for the flow in eg_done (see egSetDone)

// ── WEDNESDAY GUIDED FLOW — hands-free auto-advance through the 14-pose sequence ──
// Start Flow times each pose (or paces the one rep-based move), marks it done
// automatically when the hold ends, and moves to the next pose on its own.
var DS_FLOW_IDS_A=['wed-flow-center','wed-flow-catcow','wed-flow-birddog','wed-flow-child',
  'wed-flow-downdog','wed-flow-dragon','wed-flow-cobra','wed-flow-fold','wed-flow-swan',
  'wed-flow-cat','wed-flow-twist','wed-flow-bridge','wed-flow-legsup','wed-flow-sav'];
// Warrior-focused variant: swaps the hip-opener/backbend middle section (Dragon→Cobra→Fold)
// for a standing balance/strength block, keeping the same breath-in/breath-out bookends.
var DS_FLOW_IDS_B=['wed-flow-center','wed-flow-catcow','wed-flow-birddog','wed-flow-child',
  'wed-flow-downdog','wed-flow-warrior1','wed-flow-warrior2','wed-flow-revwarrior','wed-flow-fold','wed-flow-swan',
  'wed-flow-cat','wed-flow-twist','wed-flow-bridge','wed-flow-legsup','wed-flow-sav'];
// Balance/twist-focused variant: swaps Dragon for Warrior III (single-leg balance),
// good change-up since it hits balance + core instead of a static hip-flexor hold.
var DS_FLOW_IDS_C=['wed-flow-center','wed-flow-catcow','wed-flow-birddog','wed-flow-child',
  'wed-flow-downdog','wed-flow-warrior3','wed-flow-trianglepose','wed-flow-cobra','wed-flow-fold','wed-flow-swan',
  'wed-flow-cat','wed-flow-twist','wed-flow-bridge','wed-flow-legsup','wed-flow-sav'];
// Hip & Knee Focus — replaces the default Wednesday flow (current weak-point priority).
// Grounding open → deep hip mobility → light knee-supportive strength/stability →
// single-leg balance → release. ~45-50 min at listed holds; stretch holds or repeat
// a phase to fill a full hour if needed.
var DS_FLOW_IDS_HK=['wed-flow-center','wed-flow-catcow','wed-flow-hk-hipcircles','wed-flow-hk-anklecircles',
  'wed-flow-hk-quadpull','wed-flow-dragon','wed-flow-hk-9090','wed-flow-hk-firehydrant','wed-flow-hk-frog',
  'wed-flow-hk-butterflyfold','wed-flow-hk-reclfigure4','wed-flow-hk-wallsit','wed-flow-hk-tke','wed-flow-bridge',
  'wed-flow-hk-slbridge','wed-flow-hk-clamshell','wed-flow-hk-tree','wed-flow-hk-standfigure4','wed-flow-warrior3',
  'wed-flow-hk-pigeon','wed-flow-hk-happybaby','wed-flow-twist','wed-flow-hk-sav'];
// v292: Wednesday Focus Flow — replaces the 23-pose Hip & Knee flow as the default.
// ~25 min, 11 poses, recovery only (the strength/stability moves — wall sit, TKE,
// clamshells, SL bridge — are training stimulus, not recovery, and were cut). Each
// pose earns its spot against the week's actual stress:
//   desk sitting + Tue quad day → hip flexors (Dragon)
//   hip rotation / glutes / SI   → 90/90 switches, Pigeon
//   pulldowns + pressing         → lats/T-spine (Child's side reach), Cobra, Down Dog
//   Fri hinge day ahead          → hamstrings (Down Dog pedal, Caterpillar)
// One transition path: seated → all fours → down dog → lunge → floor → back.
var DS_FLOW_IDS_FOCUS=['wed-flow-center','wed-flow-catcow','wed-flow-child','wed-flow-downdog',
  'wed-flow-dragon','wed-flow-hk-9090','wed-flow-hk-pigeon','wed-flow-cobra','wed-flow-cat',
  'wed-flow-twist','wed-flow-sav'];
var DS_FLOW_SEQUENCES=[DS_FLOW_IDS_A,DS_FLOW_IDS_B,DS_FLOW_IDS_C];
var DS_FLOW_SEQ_LABELS=['Grounding Flow','Warrior Flow','Balance Flow'];
function dsFlowSeqIndex(dk){
  if(!DS_VAR_ROTATE) return 0; // rotation off → always the original grounding flow
  var w=dsWeekIndex(dk||activeDate);
  return ((w%DS_FLOW_SEQUENCES.length)+DS_FLOW_SEQUENCES.length)%DS_FLOW_SEQUENCES.length;
}
// ── CUSTOM FLOW ORDER — user can reorder/swap poses and save the result as their new default,
// overriding the weekly Grounding/Warrior/Balance rotation entirely once saved. ──
var DS_FLOW_POOL=['wed-flow-center','wed-flow-catcow','wed-flow-birddog','wed-flow-child','wed-flow-downdog',
  'wed-flow-dragon','wed-flow-cobra','wed-flow-fold','wed-flow-swan','wed-flow-cat','wed-flow-twist',
  'wed-flow-bridge','wed-flow-legsup','wed-flow-sav','wed-flow-warrior1','wed-flow-warrior2','wed-flow-revwarrior',
  'wed-flow-warrior3','wed-flow-trianglepose','wed-flow-extcars',
  'wed-flow-hk-hipcircles','wed-flow-hk-anklecircles','wed-flow-hk-quadpull','wed-flow-hk-9090',
  'wed-flow-hk-firehydrant','wed-flow-hk-frog','wed-flow-hk-butterflyfold','wed-flow-hk-reclfigure4',
  'wed-flow-hk-wallsit','wed-flow-hk-tke','wed-flow-hk-slbridge','wed-flow-hk-clamshell','wed-flow-hk-tree',
  'wed-flow-hk-standfigure4','wed-flow-hk-pigeon','wed-flow-hk-happybaby','wed-flow-hk-sav'];
// (v292: default is now DS_FLOW_IDS_FOCUS.) Previously: Hip & Knee Focus replaced the Grounding/Warrior/Balance rotation
// as the active Wednesday flow (current weak-point priority). Anyone who already saved
// their own custom flow keeps it — this only sets the default for a fresh install.
var DS_FLOW_CUSTOM={active:true,ids:DS_FLOW_IDS_FOCUS.slice()};
try{ var _fcv0=JSON.parse(store.get('ds_flowcustom')||'null'); if(_fcv0&&typeof _fcv0==='object'&&Array.isArray(_fcv0.ids)){ DS_FLOW_CUSTOM.active=!!_fcv0.active; DS_FLOW_CUSTOM.ids=_fcv0.ids; } }catch(e){ftCaught(e,'startup');}
// v292 one-time migration: move existing installs off the old default onto the Focus Flow.
// The Flow editor's "save as default" still works afterward if you want to change it.
function dsFlowIsOldDefault(ids){ return Array.isArray(ids) && ids.join(',')===DS_FLOW_IDS_HK.join(','); }
function dsMigrateFlow292(){
  if(store.get('ds_flow_mig292')) return;
  DS_FLOW_CUSTOM.active=true; DS_FLOW_CUSTOM.ids=DS_FLOW_IDS_FOCUS.slice();
  store.set('ds_flow_mig292','1'); dsSaveFlowCustom();
}
function dsSaveFlowCustom(){ try{store.set('ds_flowcustom',JSON.stringify(DS_FLOW_CUSTOM));}catch(e){ftCaught(e,'dsSaveFlowCustom');} try{dsQueueConfigPush();}catch(e){ftCaught(e,'dsSaveFlowCustom');} }
try{ setTimeout(function(){ try{dsMigrateFlow292();}catch(e){ftCaught(e,'startup');} },0); }catch(e){ftCaught(e,'startup');}
// v468 one-time fix: replace five confirmed bad scale readings (one-day spikes
// that reversed the next weigh-in) with the average of the weigh-ins either
// side. Only touches a day if it still holds the exact bad value, so a later
// manual correction is never overwritten. Runs once, then pushes to the Sheet.
function dsFixWeightSpikes468(){
  if(store.get("ft_fix_wt468")) return;
  if((store.get("ft_name")||"")!=="David") { store.set("ft_fix_wt468","skip"); return; }
  var fixes={"2026-07-11":[217.6,221.1],"2026-07-27":[221.0,216.8],"2026-09-01":[215.6,213.2],"2026-09-28":[214.6,212.2],"2026-10-12":[212.0,209.8]};
  var n=0;
  Object.keys(fixes).forEach(function(k){ var d=appData[k]; if(d && d.weight!=null && Math.abs(+d.weight-fixes[k][0])<0.05){ d.weight=fixes[k][1]; n++; } });
  store.set("ft_fix_wt468", String(n));
  if(n){ try{ store.set("ft_data", JSON.stringify(appData)); }catch(e){ftCaught(e,'dsFixWeightSpikes468');} try{ pushToSheets(); }catch(e){ftCaught(e,'dsFixWeightSpikes468');} try{ renderAll(); }catch(e){ftCaught(e,'dsFixWeightSpikes468');} toast("Smoothed "+n+" bad weigh-ins"); }
}
try{ setTimeout(function(){ try{dsFixWeightSpikes468();}catch(e){ftCaught(e,'startup');} },4000); }catch(e){ftCaught(e,'startup');}

function dsFlowActiveIds(){
  if(DS_FLOW_CUSTOM.active && DS_FLOW_CUSTOM.ids && DS_FLOW_CUSTOM.ids.length) return DS_FLOW_CUSTOM.ids;
  return DS_FLOW_SEQUENCES[dsFlowSeqIndex(activeDate)];
}
var DS_FLOWEDIT_OPEN=false, DS_FLOWEDIT_IDS=null, DS_FLOWEDIT_PICKER=false;
function dsFlowEditOpen(){ DS_FLOWEDIT_IDS=dsFlowActiveIds().slice(); DS_FLOWEDIT_OPEN=true; DS_FLOWEDIT_PICKER=false; dsRender(); }
function dsFlowEditClose(){ DS_FLOWEDIT_OPEN=false; DS_FLOWEDIT_IDS=null; DS_FLOWEDIT_PICKER=false; dsRender(); }
function dsFlowEditRemove(idx){ if(!DS_FLOWEDIT_IDS)return; DS_FLOWEDIT_IDS.splice(idx,1); dsRender(); }
function dsFlowEditMove(idx,dir){
  if(!DS_FLOWEDIT_IDS)return;
  var j=idx+dir; if(j<0||j>=DS_FLOWEDIT_IDS.length)return;
  var tmp=DS_FLOWEDIT_IDS[idx]; DS_FLOWEDIT_IDS[idx]=DS_FLOWEDIT_IDS[j]; DS_FLOWEDIT_IDS[j]=tmp;
  dsRender();
}
function dsFlowEditTogglePicker(){ DS_FLOWEDIT_PICKER=!DS_FLOWEDIT_PICKER; dsRender(); }
function dsFlowEditAdd(id){ if(!DS_FLOWEDIT_IDS)return; if(DS_FLOWEDIT_IDS.indexOf(id)<0) DS_FLOWEDIT_IDS.push(id); DS_FLOWEDIT_PICKER=false; dsRender(); }
function dsFlowEditSave(){
  if(!DS_FLOWEDIT_IDS||!DS_FLOWEDIT_IDS.length)return;
  DS_FLOW_CUSTOM.active=true; DS_FLOW_CUSTOM.ids=DS_FLOWEDIT_IDS.slice();
  dsSaveFlowCustom();
  try{dsToast('\u2713 Flow saved as your new default');}catch(e){ftCaught(e,'dsFlowEditSave');}
  dsFlowEditClose();
}
function dsFlowEditResetRotation(){
  DS_FLOW_CUSTOM.active=false; DS_FLOW_CUSTOM.ids=null;
  dsSaveFlowCustom();
  DS_FLOWEDIT_IDS=dsFlowActiveIds().slice();
  try{dsToast('Back to the weekly rotation');}catch(e){ftCaught(e,'dsFlowEditResetRotation');}
  dsRender();
}
// Pointer-based drag reorder (mouse + touch, no library). Visual drag is pure DOM
// transform for smoothness; the actual array reorder commits once on release.
var _fdrag={active:false,idx:-1,rows:[],rowH:0,startY:0,overIdx:-1};
function dsFlowDragStart(e,idx){
  var container=document.getElementById('ds-floweditor-list'); if(!container)return;
  e.preventDefault();
  var rows=Array.prototype.slice.call(container.querySelectorAll('.ds-flow-row'));
  _fdrag.active=true; _fdrag.idx=idx; _fdrag.overIdx=idx; _fdrag.rows=rows;
  _fdrag.rowH=rows[idx]?(rows[idx].offsetHeight+8):56;
  _fdrag.startY=e.clientY;
  rows[idx].classList.add('ds-flow-dragging');
  rows[idx].style.position='relative'; rows[idx].style.zIndex='5';
  try{ e.target.setPointerCapture(e.pointerId); }catch(err){ftCaught(err,'dsFlowDragStart');}
  window.addEventListener('pointermove',dsFlowDragMove);
  window.addEventListener('pointerup',dsFlowDragEnd);
}
function dsFlowDragMove(e){
  if(!_fdrag.active)return;
  var dy=e.clientY-_fdrag.startY;
  _fdrag.rows[_fdrag.idx].style.transform='translateY('+dy+'px)';
  var newIdx=Math.max(0,Math.min(_fdrag.rows.length-1,_fdrag.idx+Math.round(dy/_fdrag.rowH)));
  _fdrag.rows.forEach(function(r,i){
    if(i===_fdrag.idx)return;
    var shift=0;
    if(_fdrag.idx<newIdx && i>_fdrag.idx && i<=newIdx) shift=-_fdrag.rowH;
    else if(_fdrag.idx>newIdx && i>=newIdx && i<_fdrag.idx) shift=_fdrag.rowH;
    r.style.transform='translateY('+shift+'px)';
  });
  _fdrag.overIdx=newIdx;
}
function dsFlowDragEnd(){
  if(!_fdrag.active)return;
  window.removeEventListener('pointermove',dsFlowDragMove);
  window.removeEventListener('pointerup',dsFlowDragEnd);
  var from=_fdrag.idx, to=_fdrag.overIdx;
  _fdrag.rows.forEach(function(r){ r.style.transform=''; r.style.position=''; r.style.zIndex=''; r.classList.remove('ds-flow-dragging'); });
  _fdrag.active=false;
  if(to!==from && DS_FLOWEDIT_IDS){ var moved=DS_FLOWEDIT_IDS.splice(from,1)[0]; DS_FLOWEDIT_IDS.splice(to,0,moved); }
  dsRender();
}
function dsFlowEditRowHtml(id,idx,total){
  var raw=dsRawItem(id); var name=raw?raw.name:id;
  return '<div class="ds-flow-row" style="display:flex;align-items:center;gap:8px;padding:10px 12px;margin-bottom:8px;background:#232325;border:1px solid #38383a;border-radius:12px;transition:transform .15s;">'
    +'<div class="ds-flow-handle" style="touch-action:none;cursor:grab;color:#8b8b9c;font-size:16px;padding:4px;line-height:1;" onpointerdown="dsFlowDragStart(event,'+idx+')">\u22EE\u22EE</div>'
    +'<div style="flex:1;min-width:0;font-size:13px;color:#f0f0f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+(idx+1)+'. '+(name||id)+'</div>'
    +'<button onclick="dsFlowEditMove('+idx+',-1)" '+(idx===0?'disabled':'')+' style="background:transparent;border:1px solid #ffffff2a;color:#ccc;border-radius:8px;width:26px;height:26px;cursor:pointer;opacity:'+(idx===0?'.3':'1')+'">\u25B2</button>'
    +'<button onclick="dsFlowEditMove('+idx+',1)" '+(idx===total-1?'disabled':'')+' style="background:transparent;border:1px solid #ffffff2a;color:#ccc;border-radius:8px;width:26px;height:26px;cursor:pointer;opacity:'+(idx===total-1?'.3':'1')+'">\u25BC</button>'
    +'<button onclick="dsFlowEditRemove('+idx+')" style="background:transparent;border:1px solid #ff6b3540;color:#ff6b35;border-radius:8px;width:26px;height:26px;cursor:pointer;">\u2715</button>'
    +'</div>';
}
function dsRenderFlowEditor(){
  var ids=DS_FLOWEDIT_IDS||[];
  var h='<div class="card" style="margin:0 0 14px;border:1px solid #7dd3fc40;background:#7dd3fc08;">';
  h+='<div style="font-size:12px;color:#7dd3fc;font-weight:700;margin-bottom:4px;">Edit Flow Order</div>';
  h+='<div style="font-size:11px;color:#888;margin-bottom:12px;">Drag \u22EE\u22EE, use the arrows, or remove a pose \u2014 then add from the pool below.</div>';
  h+='<div id="ds-floweditor-list">'+ids.map(function(id,i){return dsFlowEditRowHtml(id,i,ids.length);}).join('')+'</div>';
  if(!DS_FLOWEDIT_PICKER){
    h+='<button onclick="dsFlowEditTogglePicker()" style="width:100%;margin-top:4px;padding:10px;border-radius:10px;border:1px solid #6fcf9740;background:#6fcf9710;color:#6fcf97;font-size:12px;cursor:pointer;">+ Add a Pose</button>';
  } else {
    var avail=DS_FLOW_POOL.filter(function(id){return ids.indexOf(id)<0;});
    h+='<div style="margin-top:8px;padding:10px;border:1px solid #6fcf9740;border-radius:10px;background:#6fcf9708;">';
    h+=avail.length?avail.map(function(id){ var r=dsRawItem(id); return '<button onclick="dsFlowEditAdd(\''+id+'\')" style="display:block;width:100%;text-align:left;padding:8px 10px;margin-bottom:6px;background:#232325;border:1px solid #38383a;border-radius:8px;color:#f0f0f0;font-size:12px;cursor:pointer;">+ '+(r?r.name:id)+'</button>'; }).join(''):'<div style="font-size:12px;color:#888;">Every pose in the pool is already in your flow.</div>';
    h+='<button onclick="dsFlowEditTogglePicker()" style="width:100%;padding:8px;border-radius:8px;border:1px solid #ffffff2a;background:transparent;color:#888;font-size:12px;cursor:pointer;">Cancel</button>';
    h+='</div>';
  }
  h+='<div style="display:flex;gap:8px;margin-top:14px;">';
  h+='<button onclick="dsFlowEditSave()" style="flex:1;padding:10px;border-radius:10px;border:none;background:#7dd3fc;color:#0a0a12;font-weight:700;font-size:13px;cursor:pointer;">Save as Default</button>';
  h+='<button onclick="dsFlowEditClose()" style="padding:10px 16px;border-radius:10px;border:1px solid #ffffff2a;background:transparent;color:#888;font-size:13px;cursor:pointer;">Cancel</button>';
  h+='</div>';
  if(DS_FLOW_CUSTOM.active) h+='<div style="margin-top:10px;text-align:center;"><span onclick="dsFlowEditResetRotation()" style="font-size:11px;color:#888;text-decoration:underline;cursor:pointer;">Reset to the weekly rotation (Grounding / Warrior / Balance)</span></div>';
  h+='</div>';
  return h;
}
var DS_FLOW_REP_SECS=60; // pacing duration for the one non-timed move (Bird Dog) in the flow
var DS_FLOW={active:false,paused:false,idx:-1,left:0,total:0,interval:null,side:null};
function dsFlowCurrentItem(){
  var _ids=dsFlowActiveIds();
  if(!DS_FLOW.active||DS_FLOW.idx<0||DS_FLOW.idx>=_ids.length) return null;
  return dsRawItem(_ids[DS_FLOW.idx]);
}
function dsFlowDurFor(item){ if(item&&item.log==='time'&&item.secs) return item.secs; return DS_FLOW_REP_SECS; }
function dsFlowStart(){
  if(DS_FLOW.active) return;
  DS_FLOW.active=true; DS_FLOW.paused=false; DS_FLOW.idx=-1;
  dsFlowNext();
}
function dsFlowStop(){
  if(DS_FLOW.interval){ clearInterval(DS_FLOW.interval); DS_FLOW.interval=null; }
  DS_FLOW.active=false; DS_FLOW.paused=false; DS_FLOW.idx=-1;
  dsRender();
}
function dsFlowNext(){
  if(DS_FLOW.interval){ clearInterval(DS_FLOW.interval); DS_FLOW.interval=null; }
  DS_FLOW.idx++;
  var _ids=dsFlowActiveIds();
  if(DS_FLOW.idx>=_ids.length){ dsFlowFinishAll(); return; }
  var raw=dsRawItem(_ids[DS_FLOW.idx]);
  if(!raw){ dsFlowNext(); return; }
  var item=dsViewOf(raw);
  DS_FLOW.side=raw.perSide?'L':null;
  var dur=raw.perSide?Math.round(item.secs/2):dsFlowDurFor(item);
  DS_FLOW.total=dur; DS_FLOW.left=dur; DS_FLOW.paused=false;
  try{ yogaBeepStart(); }catch(e){}
  var st=dsItemState(raw.id); st._open=true; dsSaveUI();
  dsRender();
  setTimeout(function(){
    var el=document.getElementById('ds-move-'+raw.id);
    if(el&&el.scrollIntoView) el.scrollIntoView({behavior:'smooth',block:'center'});
  },80);
  DS_FLOW.interval=setInterval(function(){ dsFlowTick(raw); },1000);
}
function dsFlowTick(raw){
  if(DS_FLOW.paused) return;
  DS_FLOW.left--;
  if(DS_FLOW.left===5){ try{ yogaBeepWarning(); }catch(e){} }
  dsFlowPaintBar();
  if(DS_FLOW.left<=0){
    try{ yogaBeepEnd(); }catch(e){}
    if(raw.perSide && DS_FLOW.side==='L'){
      // switch to the right side, same pose, fresh half-timer, own ding
      DS_FLOW.side='R'; DS_FLOW.left=DS_FLOW.total;
      dsToast('Switch sides \u2014 Right');
      dsFlowPaintBar();
      return; // keep the same interval running
    }
    clearInterval(DS_FLOW.interval); DS_FLOW.interval=null;
    dsFlowCompleteItem(raw);
  }
}
function dsFlowCompleteItem(raw){
  if(raw.log==='setsreps'){
    var st=dsItemState(raw.id); if(!st.manualDone) dsFinishSets(raw.id);
  } else {
    if(!dsComplete(raw.id)) dsLogComplete(dsViewOf(raw));
    dsSaveUI(); renderAll();
  }
  dsFlowNext();
}
function dsFlowPause(){ if(!DS_FLOW.active) return; DS_FLOW.paused=!DS_FLOW.paused; dsFlowPaintBar(); }
function dsFlowSkip(){ if(!DS_FLOW.active) return; dsFlowNext(); }
function dsFlowFinishAll(){
  DS_FLOW.active=false; DS_FLOW.idx=-1;
  if(DS_FLOW.interval){ clearInterval(DS_FLOW.interval); DS_FLOW.interval=null; }
  dsToast('\u2713 Yoga flow complete');
  // Just flip the "done" badge — don't also add the flat Wednesday Yoga Flow
  // summary exercise. Each pose was already logged
  // individually with its own real calories/actualSecs, so adding the summary
  // here double-counted calories and, since that summary entry never carries
  // actualSecs, dragged total logged time down to a bogus flat 90s estimate.
  try{ if(typeof egSetDone==='function' && !((typeof egIsDone==='function')&&egIsDone(TG_YOGA_ID))) egSetDone(TG_YOGA_ID,true); }catch(e){ftCaught(e,'dsFlowFinishAll');}
  renderAll();
}
function dsFlowPaintBar(){
  var nameEl=document.getElementById('ds-flow-name');
  var timeEl=document.getElementById('ds-flow-time');
  var pauseBtn=document.getElementById('ds-flow-pause');
  if(!nameEl||!timeEl) return; // bar not on screen (different day/tab) — countdown still runs, UI catches up on next render
  var raw=dsFlowCurrentItem(); if(!raw) return;
  nameEl.textContent=raw.name+(DS_FLOW.side?' \u2014 '+(DS_FLOW.side==='L'?'Left':'Right'):'');
  timeEl.textContent=dsMMSS(Math.max(0,DS_FLOW.left));
  if(pauseBtn) pauseBtn.textContent=DS_FLOW.paused?'\u25B6 Resume':'\u23F8 Pause';
}
function dsFlowBarHtml(sk){
  if(!dsFlowDay(sk)) return '';
  if(dsDayIsCustom(sk)) return '';   // imported plan owns Wednesday
  var _fids=dsFlowActiveIds();
  // Belt and braces: the sequences are hard-coded pose IDs. If any of them no
  // longer resolve to a real item, the flow would run through blank names, so
  // don't offer it at all.
  for(var _fi=0;_fi<_fids.length;_fi++){ if(!dsRawItem(_fids[_fi])) return ''; }
  var n=_fids.length;
  if(!n) return '';
  var _seqLabel=DS_FLOW_CUSTOM.active?'Your custom flow':DS_FLOW_SEQ_LABELS[dsFlowSeqIndex(activeDate)];
  if(!DS_FLOW.active){
    return '<div class="card" id="ds-flowbar" style="border:1px solid #c9a96e55;background:#c9a96e0c;text-align:center">'
      +'<div style="font-size:12px;color:#c9a96e;font-weight:700;margin-bottom:8px">\ud83e\uddd8 Guided Flow \u2014 hands-free</div>'
      +'<div style="font-size:11px;color:#a78bfa;font-weight:600;margin-bottom:4px">This week: '+_seqLabel+'</div>'
      +'<div style="font-size:11px;color:#999;margin-bottom:10px">Auto-advances through all '+n+' poses, times each hold, and marks them done as it goes</div>'
      +'<button onclick="dsFlowStart()" style="width:100%;padding:12px;border-radius:12px;border:none;background:#c9a96e;color:#0a0a12;font-weight:700;font-size:13px;cursor:pointer">\u25B6 Start Flow</button>'
      +(DS_FLOWEDIT_OPEN?'':'<div style="margin-top:8px;font-size:11px;color:#7dd3fc;text-decoration:underline;cursor:pointer" onclick="dsFlowEditOpen()">Reorder / swap poses</div>')
      +'</div>';
  }
  var raw=dsFlowCurrentItem(); var nm=raw?(raw.name+(DS_FLOW.side?' \u2014 '+(DS_FLOW.side==='L'?'Left':'Right'):'')):'';
  return '<div class="card" id="ds-flowbar" style="border:1px solid #c9a96e55;background:#c9a96e0c;text-align:center">'
    +'<div style="font-size:11px;color:#999;margin-bottom:2px">Pose '+(DS_FLOW.idx+1)+' of '+n+'</div>'
    +'<div id="ds-flow-name" style="font-size:14px;color:#f0f0f0;font-weight:700;margin-bottom:6px">'+nm+'</div>'
    +'<div id="ds-flow-time" style="font-size:28px;color:#c9a96e;font-weight:700;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-bottom:10px">'+dsMMSS(DS_FLOW.left)+'</div>'
    +'<div style="display:flex;gap:8px">'
    +'<button id="ds-flow-pause" onclick="dsFlowPause()" style="flex:1;padding:10px;border-radius:10px;border:1px solid #c9a96e55;background:transparent;color:#c9a96e;font-weight:700;font-size:12px;cursor:pointer">'+(DS_FLOW.paused?'\u25B6 Resume':'\u23F8 Pause')+'</button>'
    +'<button onclick="dsFlowSkip()" style="flex:1;padding:10px;border-radius:10px;border:1px solid #ffffff2a;background:transparent;color:#aaa;font-weight:700;font-size:12px;cursor:pointer">\u23ED Skip</button>'
    +'<button onclick="dsFlowStop()" style="flex:1;padding:10px;border-radius:10px;border:1px solid #f8717155;background:transparent;color:#f87171;font-weight:700;font-size:12px;cursor:pointer">\u2715 Stop</button>'
    +'</div>'
    +'</div>';
}


/* ===== DAILY SESSION MODULE (injected) ===== */
function dsS(dur,attr,vals){return '<animate attributeName="'+attr+'" values="'+vals+'" keyTimes="0;0.5;1" dur="'+dur+'s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/>';}
// DS_DEMOS, DS_DEMOMAP live in data-figures.js
// DS_MORNING, DS_PRE live in data-exercises.js
// DS_MOBILITY, DS_WARMUP_ARMCIRCLE, DS_WARMUP_HIPFLOW7, DS_WARMUP_BANDSHOULDER live in data-exercises.js
/* ── v410: Upper Total — one-session swap day hitting every upper muscle once.
   Picks reuse plan ids (history/volume stay linked), ordered by door-anchor
   position (mid → high → low → floor) with set counts trimmed to ~2 each. ── */
var DS_UT_SPEC=[
  /* v428: compounds first (presses, push-ups, rows, pulldowns), then arms, core last.
     One extra trip back to the high anchor for triceps is worth it. */
  ['sat-standpress',3,'3×12–20','Mid anchor · 1–2 RIR · rest 2 min'],
  ['mon-pushup#High-to-Low',2,'2×12–15','High anchor · 1–2 RIR · rest 90 s'],
  ['thu-row',3,'3×12–20','Mid anchor · 1–2 RIR · rest 2 min'],
  ['mon-fly',2,'2×15–25','Mid anchor · 0–1 RIR · rest 90 s'],
  ['mon-pulldown',2,'2×12–20','High anchor · 1–2 RIR · rest 90 s'],
  ['ut-slpulldown',2,'2×12–20/side','High anchor · 1–2 RIR · rest 60 s between sides'],
  ['thu-pullover',2,'2×15–20','High anchor · 0–1 RIR · rest 60 s'],
  ['sat-facepull',2,'2×15–25','High anchor · 0–1 RIR · rest 60 s'],
  ['mon-inclinepress',2,'2×12–20','Low anchor · 1–2 RIR · rest 90 s'],
  ['mon-ohp#Seated',2,'2×12–20','Seated, band under you · 1–2 RIR · rest 90 s'],
  ['sat-curl',2,'2×12–20','Low anchor, face away · 0–1 RIR · rest 60 s'],
  ['thu-hammer',2,'2×12–20','Low anchor, face away · 0–1 RIR · rest 60 s'],
  ['mon-tri',2,'2×15–25','High anchor · 0–1 RIR · rest 60 s'],
  ['sat-ohtriceps',2,'2×15–25','High anchor, face away · 0–1 RIR · rest 60 s'],
  ['sat-bandcrunch',2,'2×15–20','High anchor · 1 RIR · rest 60 s'],
  ['mon-lateral',2,'2×15–25','Stand on band · 0–1 RIR · rest 60 s'],
  ['thu-legraise',1,'1×12–20','Floor · 1 RIR']
];
/* v438: Upper Short — abbreviated Upper Total (~14 sets, ~30–35 min). Stored as DS_UT_ON[date]='short'. */
var DS_US_SPEC=[
  ['sat-standpress',3,'3×12–20','Mid anchor · 1–3 RIR · rest 2 min'],
  ['mon-fly',2,'2×15–25','Mid anchor · 0–2 RIR · rest 90 s'],
  ['thu-row',3,'3×12–20','Mid anchor · 1–3 RIR · rest 2 min'],
  ['mon-ohp#Seated',2,'2×12–20','Seated, band under you · 1–3 RIR · rest 90 s'],
  ['sat-curl',2,'2×12–20','Low anchor, face away · 0–2 RIR · rest 60–90 s'],
  ['sat-ohtriceps',2,'2×15–25','High anchor, face away · 0–2 RIR · rest 60–90 s']
];
var _DS_US_CACHE=null;
function dsUpperShortSession(){
  if(_DS_US_CACHE) return _DS_US_CACHE;
  var moves=[DS_WARMUP_BANDSHOULDER];
  DS_US_SPEC.forEach(function(r){
    var m=null; try{ m=dsPickResolve(dsPickNorm(r[0])); }catch(e){ftCaught(e,'dsUpperShortSession');} if(!m) return;
    var c={}; for(var k in m) c[k]=m[k];
    delete c.variants; delete c.lockVar; delete c.pair;
    c.sets=r[1]; c.rx=r[2]; c.slot=(c.slot||'')+' · '+r[3];
    moves.push(c);
  });
  _DS_US_CACHE={title:'Upper Short',sub:'Abbreviated upper session · ~14 sets · ~30–35 min · push every set to 1–3 RIR · short on time? do press, row, curl, triceps only',accent:'#a78bfa',moves:moves,_ut:true,_us:true};
  return _DS_US_CACHE;
}
function dsToggleUpperShort(){ DS_UT_ON[activeDate]=(DS_UT_ON[activeDate]==='short')?false:'short'; if(DS_UT_ON[activeDate]&&typeof DS_LT_ON!=='undefined'){ DS_LT_ON[activeDate]=false; try{ store.set('ds_lt_on', JSON.stringify(DS_LT_ON)); }catch(e){ftCaught(e,'dsToggleUpperShort');} } dsTrimDateKeys(DS_UT_ON,120); try{ store.set("ds_ut_on", JSON.stringify(DS_UT_ON)); }catch(e){ftCaught(e,'dsToggleUpperShort');} dsQueueConfigPush(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsToggleUpperShort');} }
var DS_UT_ON={}; try{ DS_UT_ON=JSON.parse(store.get("ds_ut_on")||"{}")||{}; }catch(e){ ftCaught(e,'startup'); DS_UT_ON={}; }
var _DS_UT_CACHE=null;
function dsUpperTotalSession(){
  if(_DS_UT_CACHE) return _DS_UT_CACHE;
  var moves=[DS_WARMUP_BANDSHOULDER];
  DS_UT_SPEC.forEach(function(r){
    var m=null; try{ m=dsPickResolve(dsPickNorm(r[0])); }catch(e){ftCaught(e,'dsUpperTotalSession');} if(!m) return;
    var c={}; for(var k in m) c[k]=m[k];
    delete c.variants; delete c.lockVar; delete c.pair;
    c.sets=r[1]; c.rx=r[2]; c.slot=(c.slot||'')+' · '+r[3];
    moves.push(c);
  });
  _DS_UT_CACHE={title:'Upper Total',sub:'Every upper muscle in one session · ~35 sets · ~60–70 min · swap for an upper day, max 1×/week',accent:'#a78bfa',moves:moves,_ut:true};
  return _DS_UT_CACHE;
}
function dsToggleUpperTotal(){ DS_UT_ON[activeDate]=(DS_UT_ON[activeDate]===true)?false:true; if(DS_UT_ON[activeDate]&&typeof DS_LT_ON!=='undefined'){ DS_LT_ON[activeDate]=false; try{ store.set('ds_lt_on', JSON.stringify(DS_LT_ON)); }catch(e){ftCaught(e,'dsToggleUpperTotal');} } dsTrimDateKeys(DS_UT_ON,120); try{ store.set("ds_ut_on", JSON.stringify(DS_UT_ON)); }catch(e){ftCaught(e,'dsToggleUpperTotal');} dsQueueConfigPush(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsToggleUpperTotal');} }
/* ── v416: Lower Total — lighter one-session swap hitting every lower muscle once
   (~16 sets, ~35–40 min). Same mechanics as Upper Total; the two are exclusive. ── */
var DS_LT_SPEC=[
  ['tue-squat',2,'2×12–20','Mini loop above knees · 1–2 RIR · rest 90 s'],
  ['fri-slrdl',2,'2×12–20','Stand on band · 1–2 RIR · rest 2 min'],
  ['tue-spanish',2,'2×12–20','Anchor at knee height · 1–2 RIR · rest 90 s'],
  ['sat-hipthrust#Kneeling',2,'2×12–20','Low anchor · 1 RIR · rest 90 s'],
  ['tue-legext',2,'2×15–25','Low anchor · 0–1 RIR · rest 60 s'],
  ['tue-lyingcurl',2,'2×12–20','Bottom anchor · 0–1 RIR · rest 60 s'],
  ['mon-calf',2,'2×12–20','Step edge · 0–1 RIR · rest 60 s'],
  ['tue-pallof',2,'2×10–12/side','Side anchor · core · rest 45 s']
];
var DS_LT_ON={}; try{ DS_LT_ON=JSON.parse(store.get("ds_lt_on")||"{}")||{}; }catch(e){ ftCaught(e,'startup'); DS_LT_ON={}; }
var _DS_LT_CACHE=null;
function dsLowerTotalSession(){
  if(_DS_LT_CACHE) return _DS_LT_CACHE;
  var moves=[DS_WARMUP_HIPFLOW7];
  DS_LT_SPEC.forEach(function(r){
    var m=null; try{ m=dsPickResolve(dsPickNorm(r[0])); }catch(e){ftCaught(e,'dsLowerTotalSession');} if(!m) return;
    var c={}; for(var k in m) c[k]=m[k];
    delete c.variants; delete c.lockVar; delete c.pair;
    c.sets=r[1]; c.rx=r[2]; c.slot=(c.slot||'')+' · '+r[3];
    moves.push(c);
  });
  _DS_LT_CACHE={title:'Lower Total',sub:'Every lower muscle in one lighter session · ~16 sets · ~35–40 min · swap for a lower day',accent:'#34d399',moves:moves,_lt:true};
  return _DS_LT_CACHE;
}
function dsToggleLowerTotal(){ DS_LT_ON[activeDate]=!DS_LT_ON[activeDate]; if(DS_LT_ON[activeDate]){ DS_UT_ON[activeDate]=false; try{ store.set("ds_ut_on", JSON.stringify(DS_UT_ON)); }catch(e){ftCaught(e,'dsToggleLowerTotal');} } dsTrimDateKeys(DS_LT_ON,120); try{ store.set("ds_lt_on", JSON.stringify(DS_LT_ON)); }catch(e){ftCaught(e,'dsToggleLowerTotal');} dsQueueConfigPush(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsToggleLowerTotal');} }
function dsSessOfRaw(sk){ var _od=dsOneDaySession(); if(_od)return _od; if(DS_LT_ON[activeDate]&&ftIsOwner()&&!dsDayIsCustom(sk)){ var _lt=dsLowerTotalSession(); if(_lt&&_lt.moves.length>3) return _lt; } if(DS_UT_ON[activeDate]&&ftIsOwner()&&!dsDayIsCustom(sk)){ if(sk==='wed'&&DS_UT_ON[activeDate]==='short'){ var _wy=dsWedFocusSession()||DS_SESSIONS.wed; var _us=dsUpperShortSession(); if(_wy&&_us&&_us.moves.length>3){ return {title:'Upper Short + Yoga',sub:'Lift first (~30 min, keep 2–3 RIR so Thursday stays strong), then the yoga flow as your cooldown',accent:'#a78bfa',moves:_us.moves.concat(_wy.moves||[]),_us:true}; } } var _ut=(DS_UT_ON[activeDate]==='short')?dsUpperShortSession():dsUpperTotalSession(); if(_ut&&_ut.moves.length>3) return _ut; } if(sk==='wed'){ var _w=dsWedFocusSession(); if(_w) return _w; } return DS_SESSIONS[sk]; }
// v348: exercises the user removed from a weekday on the Today tab (per-day id list, synced).
// Filtering happens here so the card list, done/total bar and Volume all agree.
var DS_HIDDEN={}; try{ DS_HIDDEN=JSON.parse(store.get("ds_hidden")||"{}")||{}; }catch(e){ ftCaught(e,'startup'); DS_HIDDEN={}; }
var _dsHidCache=null;
function dsHiddenSave(){ _dsHidCache=null; try{ store.set("ds_hidden", JSON.stringify(DS_HIDDEN)); }catch(e){ftCaught(e,'dsHiddenSave');} try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsHiddenSave');} }
// v490: Day Layout. Each weekday is Warm-up / Main work / Core, and David picks what goes
// in each. Until a day is edited it shows the current program sorted into the three
// sections (computed, not stored, so a fresh device never overwrites the Sheet copy).
// Once edited, the day is saved in ds_layout, synced to the Sheet, and stays until changed.
var DS_LAYOUT={}; try{ DS_LAYOUT=JSON.parse(store.get('ds_layout')||'{}')||{}; }catch(e){ ftCaught(e,'startup'); DS_LAYOUT={}; }
var DS_LAYOUT_SECS=[['w','Warm-Up'],['m','Main Work'],['c','Core']];
var _dsLayCache={};
function dsLayoutOn(sk){ return ftIsOwner() && !dsDayIsCustom(sk); }
function dsLayoutSave(){ _dsLayCache={}; try{ store.set('ds_layout',JSON.stringify(DS_LAYOUT)); }catch(e){ftCaught(e,'dsLayoutSave');} try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsLayoutSave');} }
// v515 (Nov 17 2026): lower-day tidy for days already saved in ds_layout — prep moves go to
// Warm-up, Friday's unloaded hinge becomes the banded RDL, and Main Work is put in lift order
// (hardest first, fewest anchor moves). Runs on startup and on the first Sheet pull after the
// update; days not yet edited already get this from the program defaults.
var DS_LAY_MIG515={
  tue:{prep:['tue-clamshell','tue-birddog'],order:['tue-spanish','sat-hipthrust','tue-legext','mon-calf','mon-elbow']},
  fri:{prep:['fri-birddog','fri-sideplank'],order:['fri-slrdl','fri-hipthrust','fri-seatcurl','fri-add','fri-calf'],swap:['fri-hinge','fri-slrdl']}
};
function dsLayoutMigrate515(fromPull){
  if(store.get('ds_lay_mig515')==='1') return;
  var changed=false;
  Object.keys(DS_LAY_MIG515).forEach(function(sk){
    var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object') return;
    var R=DS_LAY_MIG515[sk], base=function(x){ return String(x).split('#')[0]; };
    var w=(L.w||[]).slice(), m=(L.m||[]).slice(), c=(L.c||[]).slice(), before=JSON.stringify([w,m,c]);
    if(R.swap){
      var has=w.concat(m,c).some(function(x){ return base(x)===R.swap[1]; });
      [w,m,c].forEach(function(a,ai){ for(var i=a.length-1;i>=0;i--){ if(base(a[i])===R.swap[0]){ a.splice(i,1); if(!has){ m.unshift(R.swap[1]); has=true; } } } });
    }
    R.prep.forEach(function(id){
      [m,c].forEach(function(a){ for(var i=a.length-1;i>=0;i--){ if(base(a[i])===id){ a.splice(i,1); if(!w.some(function(x){return base(x)===id;})) w.push(id); } } });
    });
    var rank=function(x){ var k=R.order.indexOf(base(x)); return k<0?R.order.length:k; };
    m=m.map(function(x,i){ return [x,i]; }).sort(function(a,b){ return (rank(a[0])-rank(b[0]))||(a[1]-b[1]); }).map(function(p){ return p[0]; });
    if(JSON.stringify([w,m,c])!==before){ DS_LAYOUT[sk]={w:w,m:m,c:c}; changed=true; }
  });
  if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig515','1');
}
try{ dsLayoutMigrate515(false); }catch(e){ ftCaught(e,'dsLayoutMigrate515'); }
// v527 (Nov 25 2026): add the Standing Band Chest Press to saved Mon/Thu/Sat layouts, right
// after the low-to-high fly (or before the incline press). Same startup + first-pull pattern as 515.
function dsLayoutMigrate527(fromPull){
  if(store.get('ds_lay_mig527')==='1') return;
  var changed=false, base=function(x){ return String(x).split('#')[0]; };
  ['mon','thu','sat'].forEach(function(sk){
    var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object'||!L.m) return;
    if((L.w||[]).concat(L.m,L.c||[]).some(function(x){ return base(x)==='mon-standbandpress'; })) return;
    var m=L.m.slice(), i=m.map(base).indexOf('up-l2hfly');
    if(i>=0) m.splice(i+1,0,'mon-standbandpress');
    else { var j=m.map(base).indexOf('mon-inclinepress'); if(j>=0) m.splice(j,0,'mon-standbandpress'); else m.unshift('mon-standbandpress'); }
    DS_LAYOUT[sk]={w:(L.w||[]).slice(),m:m,c:(L.c||[]).slice()}; changed=true;
  });
  if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig527','1');
}
try{ dsLayoutMigrate527(false); }catch(e){ ftCaught(e,'dsLayoutMigrate527'); }
// v516 (Nov 21 2026): Mon/Thu/Sat now share one upper session. Clear any saved layout or
// hidden list for those days once so they pick up the new program default.
function dsLayoutMigrate516(fromPull){
  if(store.get('ds_lay_mig516')==='1') return;
  var lc=false, hc=false;
  ['mon','thu','sat'].forEach(function(sk){ if(DS_LAYOUT[sk]){ delete DS_LAYOUT[sk]; lc=true; } if(DS_HIDDEN[sk]){ delete DS_HIDDEN[sk]; hc=true; } });
  if(lc) dsLayoutSave();
  if(hc) dsHiddenSave();
  if(fromPull) store.set('ds_lay_mig516','1');
}
try{ dsLayoutMigrate516(false); }catch(e){ ftCaught(e,'dsLayoutMigrate516'); }
// v518 (Nov 22 2026): Saturday's saved layout matched the new shared default minus the pullover,
// so drop it once and let Mon/Thu/Sat all follow the shared upper session.
function dsLayoutMigrate518(fromPull){
  if(store.get('ds_lay_mig518')==='1') return;
  if(DS_LAYOUT.sat){ delete DS_LAYOUT.sat; dsLayoutSave(); }
  if(fromPull) store.set('ds_lay_mig518','1');
}
try{ dsLayoutMigrate518(false); }catch(e){ ftCaught(e,'dsLayoutMigrate518'); }
// v524 (Nov 23 2026): upper days reordered (compounds first, push/pull alternating, arms last).
// Any saved upper layout keeps David's picks but its Main Work is re-sorted into the new order.
function dsLayoutMigrate524(fromPull){
  if(store.get('ds_lay_mig524')==='1') return;
  var changed=false, base=function(x){ return String(x).split('#')[0]; };
  ['mon','thu','sat'].forEach(function(sk){
    var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object') return;
    var ord=((DS_SESSIONS[sk]||{}).moves||[]).map(function(m){ return m.id; });
    var rank=function(x){ var k=ord.indexOf(base(x)); return k<0?ord.length:k; };
    var m=(L.m||[]).slice(), before=JSON.stringify(m);
    m=m.map(function(x,i){ return [x,i]; }).sort(function(a,b){ return (rank(a[0])-rank(b[0]))||(a[1]-b[1]); }).map(function(q){ return q[0]; });
    if(JSON.stringify(m)!==before){ L.m=m; changed=true; }
  });
  if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig524','1');
}
try{ dsLayoutMigrate524(false); }catch(e){ ftCaught(e,'dsLayoutMigrate524'); }
// v530 (Nov 28 2026): re-sort saved Mon/Thu/Sat layouts to the new compounds-first default order.
function dsLayoutMigrate530(fromPull){
  if(store.get('ds_lay_mig530')==='1') return;
  var changed=false, base=function(x){ return String(x).split('#')[0]; };
  ['mon','thu','sat'].forEach(function(sk){
    var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object') return;
    var ord=((DS_SESSIONS[sk]||{}).moves||[]).map(function(m){ return m.id; });
    var rank=function(x){ var k=ord.indexOf(base(x)); return k<0?ord.length:k; };
    var m=(L.m||[]).slice(), before=JSON.stringify(m);
    m=m.map(function(x,i){ return [x,i]; }).sort(function(a,b){ return (rank(a[0])-rank(b[0]))||(a[1]-b[1]); }).map(function(q){ return q[0]; });
    if(JSON.stringify(m)!==before){ L.m=m; changed=true; }
  });
  if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig530','1');
}
try{ dsLayoutMigrate530(false); }catch(e){ ftCaught(e,'dsLayoutMigrate530'); }
// v532 (Dec 3 2026): upper session restructured (55 → ~37 sets, arms earlier, Sat forearms,
// loaded + assisted crunch). Clear saved Mon/Thu/Sat layouts and hidden lists once so the
// new default shows up.
function dsLayoutMigrate532(fromPull){
  if(store.get('ds_lay_mig532')==='1') return;
  var lc=false, hc=false;
  ['mon','thu','sat'].forEach(function(sk){ if(DS_LAYOUT[sk]){ delete DS_LAYOUT[sk]; lc=true; } if(DS_HIDDEN[sk]){ delete DS_HIDDEN[sk]; hc=true; } });
  _dsLayCache={}; if(lc) dsLayoutSave(); if(hc){ _dsHidCache=null; dsHiddenSave(); }
  if(fromPull) store.set('ds_lay_mig532','1');
}
try{ dsLayoutMigrate532(false); }catch(e){ ftCaught(e,'dsLayoutMigrate532'); }
// v545: apply the upper-day changes to saved Mon/Thu/Sat layouts: L2H fly + assisted crunch
// leave Mon/Thu (Saturday keeps them), lateral raise moves to right after the four compounds.
function dsLayoutMigrate545(fromPull){
  if(store.get('ds_lay_mig545')==='1') return;
  var changed=false, base=function(x){ return String(x).split('#')[0]; };
  var comps=['mon-inclinepress','thu-row','mon-standbandpress','ut-slpulldown'];
  ['mon','thu','sat'].forEach(function(sk){
    var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object') return;
    var w=(L.w||[]).slice(), m=(L.m||[]).slice(), c=(L.c||[]).slice(), before=JSON.stringify([w,m,c]);
    if(sk!=='sat'){ [w,m,c].forEach(function(a){ for(var i=a.length-1;i>=0;i--){ if(DS_SAT_ONLY.indexOf(base(a[i]))>=0) a.splice(i,1); } }); }
    var li=-1; for(var i=0;i<m.length;i++){ if(base(m[i])==='mon-lateral'){ li=i; break; } }
    if(li>=0){ var lat=m.splice(li,1)[0], at=0; m.forEach(function(x,j){ if(comps.indexOf(base(x))>=0) at=j+1; }); m.splice(at,0,lat); }
    if(JSON.stringify([w,m,c])!==before){ DS_LAYOUT[sk]={w:w,m:m,c:c}; changed=true; }
  });
  _dsLayCache={}; if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig545','1');
}
try{ dsLayoutMigrate545(false); }catch(e){ ftCaught(e,'dsLayoutMigrate545'); }
// v547: shorter lower day — clear saved Tue/Fri layouts once so they pick up the new list.
function dsLayoutMigrate547(fromPull){
  if(store.get('ds_lay_mig547')==='1') return;
  var lc=false; ['tue','fri'].forEach(function(sk){ if(DS_LAYOUT[sk]){ delete DS_LAYOUT[sk]; lc=true; } });
  _dsLayCache={}; if(lc) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig547','1');
}
try{ dsLayoutMigrate547(false); }catch(e){ ftCaught(e,'dsLayoutMigrate547'); }
// v556: add the split squat after the Spanish squat on saved Tue/Fri layouts (once).
function dsLayoutMigrate556(fromPull){
  if(store.get('ds_lay_mig556')==='1') return;
  var changed=false, base=function(x){ return String(x).split('#')[0]; };
  ['tue','fri'].forEach(function(sk){ var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object') return;
    var all=(L.w||[]).concat(L.m||[],L.c||[]); if(all.some(function(x){return base(x)==='low-splitsquat';})) return;
    var m=(L.m||[]).slice(), i=-1; m.forEach(function(x,j){ if(base(x)==='tue-spanish') i=j; });
    m.splice(i>=0?i+1:0,0,'low-splitsquat'); L.m=m; changed=true; });
  _dsLayCache={}; if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig556','1');
}
try{ dsLayoutMigrate556(false); }catch(e){ ftCaught(e,'dsLayoutMigrate556'); }
// v559: add the cross-body rear delt fly after the face pull on saved Mon/Thu/Sat layouts (once).
function dsLayoutMigrate559(fromPull){
  if(store.get('ds_lay_mig559')==='1') return;
  var changed=false, base=function(x){ return String(x).split('#')[0]; };
  ['mon','thu','sat'].forEach(function(sk){ var L=DS_LAYOUT[sk]; if(!L||typeof L!=='object') return;
    var all=(L.w||[]).concat(L.m||[],L.c||[]); if(all.some(function(x){return base(x)==='up-reardeltfly';})) return;
    var m=(L.m||[]).slice(), i=-1;
    var facePull=sk==='sat'?'sat-facepull':'thu-facepull';
    m.forEach(function(x,j){ if(base(x)===facePull) i=j; });
    if(i<0) return; m.splice(i+1,0,'up-reardeltfly'); L.m=m; changed=true; });
  _dsLayCache={}; if(changed) dsLayoutSave();
  if(fromPull) store.set('ds_lay_mig559','1');
}
try{ dsLayoutMigrate559(false); }catch(e){ ftCaught(e,'dsLayoutMigrate559'); }
// v525: Tue/Fri now share one lower session — clear saved layouts/hidden lists for them once.
function dsLayoutMigrate525(fromPull){
  if(store.get('ds_lay_mig525')==='1') return;
  var lc=false, hc=false;
  ['tue','fri'].forEach(function(sk){ if(DS_LAYOUT[sk]){ delete DS_LAYOUT[sk]; lc=true; } if(DS_HIDDEN[sk]){ delete DS_HIDDEN[sk]; hc=true; } });
  if(lc) dsLayoutSave(); if(hc) dsHiddenSave();
  if(fromPull) store.set('ds_lay_mig525','1');
}
try{ dsLayoutMigrate525(false); }catch(e){ ftCaught(e,'dsLayoutMigrate525'); }
function dsLayoutDefault(sk){
  var S=(sk==='wed'?(dsWedFocusSession()||DS_SESSIONS.wed):DS_SESSIONS[sk])||{moves:[]};
  var hid=DS_HIDDEN[sk]||[], out={w:[],m:[],c:[]}, seen={};
  var add=function(m){ if(!m||!m.id||seen[m.id]||hid.indexOf(m.id)>=0) return; seen[m.id]=1; var b=dsSectionBucket(m); out[b==='warmup'?'w':(b==='core'?'c':'m')].push(m.id); };
  (S.moves||[]).forEach(add);
  (DS_CUSTOM[sk]||[]).forEach(function(id){ add(dsMasterLookup(id)); });
  return out;
}
function dsLayoutGet(sk){
  var L=DS_LAYOUT[sk];
  if(L&&typeof L==='object') return {w:(L.w||[]).slice(),m:(L.m||[]).slice(),c:(L.c||[]).slice()};
  return dsLayoutDefault(sk);
}
function dsLayoutSession(sk){
  var L=dsLayoutGet(sk), key=JSON.stringify(L);
  var c=_dsLayCache[sk]; if(c&&c.key===key) return c.sess;
  var base=DS_SESSIONS[sk]||{}, sess={}; for(var k in base) sess[k]=base[k];
  var secOf={}, moves=[];
  ['w','m','c'].forEach(function(sec){ L[sec].forEach(function(id){ var m=dsMasterLookup(id); if(m&&!secOf[m.id]){ secOf[m.id]=sec; moves.push(m); } }); });
  sess.moves=moves; sess._layout=true; sess._secOf=secOf;
  _dsLayCache[sk]={key:key,sess:sess}; return sess;
}
function dsLayoutRemove(sk,id){
  var L=dsLayoutGet(sk), base=String(id).split('#')[0];
  ['w','m','c'].forEach(function(sec){ L[sec]=L[sec].filter(function(x){ return String(x).split('#')[0]!==base; }); });
  DS_LAYOUT[sk]=L; dsLayoutSave();
}
var DS_LAYOUT_SEC=null, DS_LAYOUT_SHOWALL=false;
function dsLayoutAdd(sec){
  var sk=dsSessionKey(activeDate);
  DS_LAYOUT_SEC=sec; DS_LAYOUT_SHOWALL=false;
  DS_CUSTOM_PICK=dsLayoutGet(sk)[sec].slice();
  DS_CUSTOM_PICK_ORIGINAL=null; DS_CUSTOM_DAYS={};
  dsCustomSetMode('layout');
  var nm=(DS_LAYOUT_SECS.filter(function(x){return x[0]===sec;})[0]||['',''])[1];
  var t=document.getElementById('ds-custom-title'); if(t) t.textContent=nm+' · '+DS_DAYLABEL[sk];
  document.getElementById("ds-custom-search").value="";
  dsCustomRenderSelected(); dsCustomRenderLibrary();
  document.getElementById("ds-custom-overlay").style.display="flex";
  document.getElementById("ds-custom-overlay").scrollTop=0;
}
function dsLayoutCommitPick(){
  var sk=dsSessionKey(activeDate), L=dsLayoutGet(sk), sec=DS_LAYOUT_SEC||'m';
  var pick=DS_CUSTOM_PICK.map(function(x){ return String(x).split('#')[0]; });
  // a move lives in one section only
  ['w','m','c'].forEach(function(o){ if(o!==sec) L[o]=L[o].filter(function(x){ return pick.indexOf(x)<0; }); });
  L[sec]=pick.filter(function(x,i){ return pick.indexOf(x)===i; });
  DS_LAYOUT[sk]=L; dsLayoutSave(); DS_LAYOUT_SEC=null;
}
function dsLayoutReset(sk){
  if(!confirm('Reset '+DS_DAYLABEL[sk]+' back to the original program moves?')) return;
  delete DS_LAYOUT[sk]; DS_LAYOUT[sk]=null; dsLayoutSave(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsLayoutReset');}
}
/* v573: Home / Gym, per date. Applied on top of whatever the day already is (your layout,
   removed moves, Total swaps), so the toggle never changes the home plan. */
var DS_GYM_ON={}; try{ DS_GYM_ON=JSON.parse(store.get("ds_gym_on")||"{}")||{}; }catch(e){ ftCaught(e,'startup'); DS_GYM_ON={}; }
var DS_GYM_INTRO_DAYS=14;
function dsGymDayOK(sk){ return sk!=='wed'&&sk!=='sun'&&ftIsOwner()&&!dsDayIsCustom(sk); }
function dsGymOn(sk){ return !!DS_GYM_ON[activeDate]&&sk===dsSessionKey(activeDate)&&dsGymDayOK(sk); }
// First two weeks at the gym (counted from the first gym date): stop about 3 reps short.
function dsGymIntro(){
  var first=Object.keys(DS_GYM_ON).filter(function(k){ return DS_GYM_ON[k]; }).sort()[0];
  if(!first) return false;
  var n=(new Date(activeDate+'T12:00:00')-new Date(first+'T12:00:00'))/86400000;
  return n>=0&&n<DS_GYM_INTRO_DAYS;
}
// v577: upper days at the gym run a short fixed list (about an hour) instead of mirroring the home
// session move for move. [gym id, sets, home ids to take the day's rep range from]. Lower days still mirror.
var DS_GYM_UPPER=[
  ['gym-inclinepress',3,['mon-inclinepress']],['gym-row',3,['thu-row']],['gym-pulldown',3,['mon-pulldown','ut-slpulldown']],
  ['gym-fly',2,['mon-fly']],['gym-lateral',3,['mon-lateral']],['gym-reardelt',3,['up-reardeltfly']],
  ['gym-curl',3,['sat-curl']],['gym-ohtri',3,['sat-ohtriceps']]
];
function dsGymUpper(S){
  var byId={}; S.moves.forEach(function(m){ if(m) byId[m.id]=m; });
  var list=S.moves.filter(function(m){ return m&&/^warmup/.test(m.id); });
  DS_GYM_UPPER.forEach(function(row){
    var homeId=null; for(var h in DS_GYM_BY_HOME){ if(DS_GYM_BY_HOME[h].id===row[0]){ homeId=h; break; } }
    if(!homeId) return;
    var g=DS_GYM_BY_HOME[homeId], src=null;
    row[2].forEach(function(id){ if(!src&&byId[id]) src=byId[id]; });
    var c={}; for(var k in g) c[k]=g[k];
    c.sets=row[1];
    var reps=String((src&&src.rx)||g.rx||'').replace(/^\s*\d+\s*\u00d7\s*/,'').replace('/side','');
    c.rx=row[1]+'\u00d7'+(reps||'10\u201315');
    list.push(c);
  });
  return list;
}
function dsGymSession(S,sk){
  var upper=sk==='mon'||sk==='thu'||sk==='sat';
  var moves=upper?dsGymUpper(S):S.moves.map(function(m){
    var g=m&&DS_GYM_BY_HOME[m.id]; if(!g) return m;
    var c={}; for(var k in g) c[k]=g[k];
    c.sets=m.sets||g.sets; c.slot=m.slot||g.slot; c.rx=g.rxReps?((c.sets||3)+'\u00d7'+g.rxReps):(m.rx||g.rx);
    return c;
  });
  moves=moves.map(function(m){ try{ return dsGymApplyAlt(m); }catch(e){ ftCaught(e,'dsGymApplyAlt'); return m; } });
  var out={}; for(var k2 in S) out[k2]=S[k2];
  out.moves=moves; out._gym=true; delete out._layout; delete out._secOf;
  out.title=S.title+' \u00b7 Gym';
  return out;
}
// v578: today's busy-machine swaps, {date:{plannedId:backupId}}. Kept on this device only.
var DS_GYM_PICK={}; try{ DS_GYM_PICK=JSON.parse(store.get('ds_gym_pick')||'{}')||{}; }catch(e){ ftCaught(e,'startup'); DS_GYM_PICK={}; }
function dsGymFind(id){ for(var i=0;i<DS_RESERVE_MOVES.length;i++){ if(DS_RESERVE_MOVES[i].id===id) return DS_RESERVE_MOVES[i]; } return null; }
function dsGymApplyAlt(m){
  if(!m||!m.gym||!DS_GYM_ALTS[m.id]) return m;
  var pick=(DS_GYM_PICK[activeDate]||{})[m.id];
  var src=(pick&&DS_GYM_ALTS[m.id].indexOf(pick)>=0&&dsGymFind(pick))||m;
  var c={}; for(var k in src) c[k]=src[k];
  c.sets=m.sets; c.rx=String(m.rx||'').replace('/side','')+(c.id==='gym-slpulldown'?'/side':'');
  c.slot=m.slot; c.target=m.target; c.tempo=m.tempo; c._gymSlot=m.id;
  return c;
}
function dsGymSwap(slot,id){
  if(!DS_GYM_PICK[activeDate]) DS_GYM_PICK[activeDate]={};
  if(id===slot) delete DS_GYM_PICK[activeDate][slot]; else DS_GYM_PICK[activeDate][slot]=id;
  dsTrimDateKeys(DS_GYM_PICK,30);
  try{ store.set('ds_gym_pick',JSON.stringify(DS_GYM_PICK)); }catch(e){ ftCaught(e,'dsGymSwap'); }
  dsItemState(id)._open=true; dsSaveUI(); dsRender(); try{ renderAll(); }catch(e){ ftCaught(e,'dsGymSwap'); }
}
function dsGymSwapHtml(slot,curId){
  if(!slot||!DS_GYM_ALTS[slot]) return '';
  return '<div style="margin:8px 0 4px"><div style="font-size:12px;color:#aaa;margin-bottom:4px">Machine taken? Tap to swap for today</div>'
    +[slot].concat(DS_GYM_ALTS[slot]).filter(function(id){ return id!==curId; }).map(function(id){
      var m=dsGymFind(id); if(!m) return '';
      return '<button type="button" onclick="event.stopPropagation();dsGymSwap(\''+slot+'\',\''+id+'\')" style="display:block;width:100%;text-align:left;margin-top:6px;padding:11px 12px;border-radius:10px;border:1px solid #38bdf866;background:#38bdf814;color:#e8e8f0;font-size:14px;font-weight:600;cursor:pointer">\u21C4 '+(id===slot?'Back to ':'')+m.name+'</button>';
    }).join('')+'</div>';
}
function dsSetGym(on){
  DS_GYM_ON[activeDate]=!!on;
  if(on) DS_EDIT_MODE=false;
  dsTrimDateKeys(DS_GYM_ON,120);
  try{ store.set('ds_gym_on',JSON.stringify(DS_GYM_ON)); }catch(e){ftCaught(e,'dsSetGym');}
  dsQueueConfigPush(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsSetGym');}
}
function dsGymBarHtml(sk){
  try{ return dsGymBarBuild(sk); }catch(e){ ftCaught(e,'dsGymBarHtml'); return ''; }
}
function dsGymBarBuild(sk){
  if(!dsGymDayOK(sk)||dsOneDayOn()) return '';
  var on=!!DS_GYM_ON[activeDate];
  var b=function(label,val,sel){ return '<button onclick="dsSetGym('+val+')" aria-pressed="'+sel+'" style="flex:1;padding:12px;border-radius:10px;border:0;font-family:\'DM Sans\',system-ui,sans-serif;font-size:14px;font-weight:700;cursor:pointer;background:'+(sel?'#38bdf8':'transparent')+';color:'+(sel?'#0b1220':'#aaa')+'">'+label+'</button>'; };
  var h='<div style="display:flex;gap:4px;padding:4px;margin:0 0 14px;border:1px solid #ffffff1a;border-radius:13px">'+b('\ud83c\udfe0 Home','false',!on)+b('\ud83c\udfcb\ufe0f Gym','true',on)+'</div>';
  if(on&&dsGymIntro()) h+='<div style="margin:-4px 0 14px;padding:10px 12px;border-radius:10px;border:1px solid #fbbf2466;background:#fbbf2410;font-size:13px;line-height:1.45;color:#fbbf24">First two weeks at the gym: stop every set about 3 reps short of failure, and start light on the leg press and RDL.</div>';
  return h;
}
function dsSessOf(sk){
  var S=dsSessOfHome(sk);
  try{ if(S&&!S._oneday&&Array.isArray(S.moves)&&dsGymOn(sk)) return dsGymSession(S,sk); }catch(e){ ftCaught(e,'dsGymSession'); }
  return S; // any gym error falls back to the home session
}
function dsSessOfHome(sk){
  if(dsLayoutOn(sk)) return dsLayoutSession(sk);
  var S=dsSessOfRaw(sk), hid=DS_HIDDEN[sk];
  if(!S || S._oneday || !hid || !hid.length || !Array.isArray(S.moves)) return S;
  var key=sk+'|'+hid.join(',')+'|'+S.title+'|'+S.moves.length;
  if(_dsHidCache && _dsHidCache.key===key && _dsHidCache.base===S) return _dsHidCache.sess;
  var c={}; for(var k in S) c[k]=S[k];
  c.moves=S.moves.filter(function(m){ return !(m && hid.indexOf(m.id)>=0); });
  _dsHidCache={key:key,base:S,sess:c};
  return c;
}
function dsHideMove(sk,id){
  var a=(DS_HIDDEN[sk]||[]).slice(); if(a.indexOf(id)<0) a.push(id);
  DS_HIDDEN[sk]=a; dsHiddenSave();
}
function dsRestoreMove(sk,id){
  DS_HIDDEN[sk]=(DS_HIDDEN[sk]||[]).filter(function(x){ return x!==id; }); // keep [] so the restore syncs
  dsHiddenSave(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsRestoreMove');}
}
function dsRestoreAllMoves(sk){ DS_HIDDEN[sk]=[]; dsHiddenSave(); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsRestoreAllMoves');} }
var DS_EDIT_MODE=false; // Today-tab edit mode: remove/add controls only show while on (not saved; resets on reload)
function dsToggleEditMode(){ DS_EDIT_MODE=!DS_EDIT_MODE; dsRender(); }
var DS_ITEM_CTX=null; // set only while the main Today list renders, so cards show a remove button there
function dsRemoveFromDay(id){
  var sk=dsSessionKey(activeDate);
  var m=null; try{ m=dsRawItem(id); }catch(e){ftCaught(e,'dsRemoveFromDay');}
  var nm=(m&&m.name)||'this exercise';
  if(!confirm('Remove "'+nm+'" from '+DS_DAYLABEL[sk]+'?\n\nIt stays in the library — add it back any time with the + Add button.')) return;
  var base=String(id).split('#')[0];
  if(dsLayoutOn(sk)){
    dsLayoutRemove(sk,id);
  } else if(dsOneDayOn()){
    var ids=DS_ONEDAY.ids.filter(function(x){ return String(x).split('#')[0]!==base; });
    dsOneDaySave(ids.length?ids:null);
    if(!ids.length) toast('Back to the regular plan');
  } else if((DS_USERMOVES[sk]||[]).some(function(x){ return x.id===id; })){
    dsDeleteUserMove(sk,id); return;
  } else if((DS_CUSTOM[sk]||[]).indexOf(id)>=0){
    DS_CUSTOM[sk]=DS_CUSTOM[sk].filter(function(x){ return x!==id; });
    if(!DS_CUSTOM[sk].length) delete DS_CUSTOM[sk];
    dsCustomSave();
  } else {
    dsHideMove(sk,id);
  }
  toast('Removed '+nm);
  dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsRemoveFromDay');}
}
function dsHiddenPanelHtml(sk){
  var hid=DS_HIDDEN[sk]||[]; if(!hid.length) return '';
  var rows=hid.map(function(id){
    var nm=id, mv=(DS_SESSIONS[sk]&&DS_SESSIONS[sk].moves)||[];
    for(var i=0;i<mv.length;i++){ if(mv[i]&&mv[i].id===id){ nm=mv[i].name; break; } }
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #2c2c2e"><span style="font-size:12px;color:#aaa;min-width:0">'+String(nm).replace(/</g,'&lt;')+'</span><button onclick="dsRestoreMove(\''+sk+'\',\''+id+'\')" style="flex-shrink:0;border:1px solid #6fcf9740;background:transparent;color:#6fcf97;font-size:11px;padding:4px 10px;border-radius:10px;cursor:pointer">Restore</button></div>';
  }).join('');
  return '<details style="margin:0 0 14px;padding:10px 14px;border:1px solid #ffffff1a;border-radius:12px"><summary style="font-size:12px;color:#8b8b9c;cursor:pointer;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+hid.length+' removed from '+DS_DAYLABEL[sk]+' — tap to restore</summary><div style="margin-top:8px">'+rows
    +'<button onclick="dsRestoreAllMoves(\''+sk+'\')" style="width:100%;margin-top:8px;padding:9px;border-radius:10px;border:1px solid #ffffff2a;background:transparent;color:#aaa;font-size:12px;cursor:pointer">Restore all</button></div></details>';
}
// v292: the Wednesday list used to show every pose in the library (37) even though
// the guided flow only runs the active sequence. Show just the active flow, in flow
// order; anything non-flow on Wednesday (user-added moves) stays at the end.
var _DS_WED_CACHE=null;
function dsWedFocusSession(){
  var S=DS_SESSIONS.wed; if(!S||!S.moves||(dsDayIsCustom('wed'))) return null;
  if(!S.moves.some(function(m){return m&&m.id&&m.id.indexOf('wed-flow-')===0;})) return null;
  var ids; try{ ids=dsFlowActiveIds(); }catch(e){ ftCaught(e,'dsWedFocusSession'); return null; } if(!ids||!ids.length) return null;
  var key=ids.join(',')+'|'+S.moves.length;
  if(_DS_WED_CACHE&&_DS_WED_CACHE.key===key&&_DS_WED_CACHE.src===S) return _DS_WED_CACHE.sess;
  var byId={}; S.moves.forEach(function(m){ if(m&&m.id) byId[m.id]=m; });
  var moves=ids.map(function(id){return byId[id];}).filter(Boolean)
    .concat(S.moves.filter(function(m){return !(m&&m.id&&m.id.indexOf('wed-flow-')===0);}));
  var sess={}; for(var k in S) sess[k]=S[k]; sess.moves=moves;
  _DS_WED_CACHE={key:key,src:S,sess:sess}; return sess;
}

// ── TODAY-ONLY CUSTOM SESSION ────────────────────────────────────────────────
// Built from the Today tab. Replaces the regular session for ONE date, then
// disappears on its own: it is keyed to the date it was built, so any other day
// ignores it and it is purged on the next load. Device-local on purpose (never
// pushed to the sheet/config sync) so it can't leak onto another day or device.
var DS_ONEDAY=null; try{ DS_ONEDAY=JSON.parse(store.get('ds_oneday')||'null'); }catch(e){ ftCaught(e,'startup'); DS_ONEDAY=null; }
if(DS_ONEDAY && (!DS_ONEDAY.ids || DS_ONEDAY.date!==todayKey())){ DS_ONEDAY=null; try{ store.remove('ds_oneday'); }catch(e){ftCaught(e,'startup');} }
var DS_ONEDAY_CACHE=null;
var DS_ONEDAY_PRESET=['mon-pushup#High-to-Low','mon-curl#Bayesian','sat-chest','sat-ohtriceps','mon-inclinepress','thu-hammer','mon-tri','tue-pallof','sat-bandcrunch','mon-hollow'];
function dsOneDayOn(){ return !!(DS_ONEDAY && DS_ONEDAY.date===activeDate && DS_ONEDAY.ids && DS_ONEDAY.ids.length && !DS_DAY_OVERRIDE); }
function dsOneDaySession(){
  if(!dsOneDayOn()) return null;
  var key=DS_ONEDAY.ids.join(',')+'|'+DS_ONEDAY.date;
  if(DS_ONEDAY_CACHE && DS_ONEDAY_CACHE.key===key) return DS_ONEDAY_CACHE.sess;
  var moves=DS_ONEDAY.ids.map(dsPickResolve).filter(Boolean);
  var sess=moves.length?{title:'Custom Session',sub:'Your picks \u00b7 today only \u2014 back to the regular plan tomorrow',accent:'var(--accent)',moves:moves,_oneday:true}:null;
  DS_ONEDAY_CACHE={key:key,sess:sess};
  return sess;
}
function dsOneDaySave(ids){
  DS_ONEDAY_CACHE=null;
  if(ids&&ids.length){ DS_ONEDAY={date:todayKey(),ids:ids.slice()}; try{ store.set('ds_oneday',JSON.stringify(DS_ONEDAY)); }catch(e){ftCaught(e,'dsOneDaySave');} }
  else { DS_ONEDAY=null; try{ store.remove('ds_oneday'); }catch(e){ftCaught(e,'dsOneDaySave');} }
}
function dsOneDayClear(){ dsOneDaySave(null); toast('Back to the regular plan'); dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsOneDayClear');} }
// A pick is 'id' (the exercise as-is) or 'id#N' (its Nth variant, 1-based), so a
// variant like Bayesian Curl can be used today without changing the saved
// variant choice for your regular plan.
function dsPickResolve(e){
  var p=String(e).split('#'), m=dsMasterLookup(p[0]); if(!m) return null;
  if(p[1]==null||p[1]==='') return m;
  var i=+p[1], v=m.variants&&m.variants[i-1]; if(!v) return m;
  var c={}; for(var k in m) c[k]=m[k];
  for(var k2 in v) c[k2]=v[k2];
  delete c.variants; delete c.lockVar; c._varOf=m.name;
  return c;
}
function dsPickNorm(e){
  var p=String(e).split('#'); if(p[1]==null||/^\d+$/.test(p[1])) return e;
  var m=dsMasterLookup(p[0]); if(!m) return e;
  var q=p[1].toLowerCase(), vs=m.variants||[];
  for(var i=0;i<vs.length;i++){ if(String(vs[i].name).toLowerCase().indexOf(q)!==-1) return p[0]+'#'+(i+1); }
  return p[0];
}
function dsOneDayLoadPreset(){
  DS_CUSTOM_PICK=DS_ONEDAY_PRESET.map(dsPickNorm).filter(function(e){ return !!dsPickResolve(e); });
  dsCustomRenderSelected(); dsCustomRenderLibrary();
}
function dsOneDayClearPick(){ DS_CUSTOM_PICK=[]; dsCustomRenderSelected(); dsCustomRenderLibrary(); }

// DS_SESSIONS, DS_STREAMLINE_NAMES live in data-exercises.js
// ── CUSTOM PLAN IMPORT ──────────────────────────────────────────────────
// Lets a different person load their own Mon–Sun exercise structure instead
// of the built-in one above, without touching any code. Settings > Import
// Exercise Plan (JSON) accepts a file shaped like:
// {
//   "mon": {
//     "title": "Upper Body Push",
//     "sub": "Chest · Shoulders · Triceps",     // optional
//     "accent": "var(--accent)",                 // optional, any CSS color
//     "moves": [
//       {
//         "id": "mon-pushup",                    // required, unique across the whole plan
//         "name": "Push-ups",                    // required
//         "rx": "3x10-15",                        // required, shown as the prescription
//         "log": "setsreps",                     // required: "setsreps" | "time" | "cardio" | "done"
//         "sets": 3,                             // required if log is "setsreps"
//         "secs": 40,                            // required if log is "time"
//         "perMin": 8, "defMin": 30,             // required if log is "cardio"
//         "slot": "Horizontal Push",             // optional, muscle-group label
//         "target": "Chest",                     // optional
//         "equip": "Bodyweight",                 // optional
//         "cal": 30,                             // optional, est. calories for the set
//         "cue": "Keep a flat back."             // optional, coaching cue shown under the move
//       }
//     ]
//   },
//   "tue": { ... }, "wed": { ... }, "thu": { ... }, "fri": { ... }, "sat": { ... }, "sun": { ... }
// }
// Only the days included are overridden — any day left out keeps the default
// built-in session for that weekday. Demo animations, PR/PAIL-RAIL cues, and
// variant rotation are David's own content and are not required for a custom
// plan to work; moves simply render without them if omitted.
var DS_PLAN_DAYS=['mon','tue','wed','thu','fri','sat','sun'];
function dsCustomPlanRaw(){ try{ return store.get('ds_custom_plan')||""; }catch(e){ ftCaught(e,'dsCustomPlanRaw'); return ""; } }
function dsValidateCustomPlan(obj){
  if(!obj || typeof obj!=='object') return "File isn't a JSON object.";
  var touched=false;
  for(var i=0;i<DS_PLAN_DAYS.length;i++){
    var d=DS_PLAN_DAYS[i], sess=obj[d];
    if(sess==null) continue;
    touched=true;
    if(typeof sess.title!=='string' || !sess.title.trim()) return "\""+d+"\" needs a title.";
    if(!Array.isArray(sess.moves) || !sess.moves.length) return "\""+d+"\" needs a non-empty moves array.";
    for(var j=0;j<sess.moves.length;j++){
      var m=sess.moves[j];
      if(!m || typeof m!=='object') return "\""+d+"\" has an invalid move at position "+(j+1)+".";
      if(!m.id || typeof m.id!=='string') return "\""+d+"\" move "+(j+1)+" needs a string \"id\".";
      if(!m.name || typeof m.name!=='string') return "\""+d+"\" move \""+m.id+"\" needs a \"name\".";
      if(!m.rx || typeof m.rx!=='string') return "\""+d+"\" move \""+m.id+"\" needs an \"rx\".";
      if(['setsreps','time','cardio','done'].indexOf(m.log)===-1) return "\""+d+"\" move \""+m.id+"\" needs \"log\" to be setsreps, time, cardio, or done.";
      if(m.log==='setsreps' && !(m.sets>0)) return "\""+d+"\" move \""+m.id+"\" has log:\"setsreps\" but no \"sets\" number.";
      if(m.log==='time' && !(m.secs>0)) return "\""+d+"\" move \""+m.id+"\" has log:\"time\" but no \"secs\" number.";
      if(m.log==='cardio' && !(m.perMin>0 && m.defMin>0)) return "\""+d+"\" move \""+m.id+"\" has log:\"cardio\" but is missing \"perMin\"/\"defMin\" numbers.";
    }
  }
  if(!touched) return "No recognized day keys found (mon/tue/wed/thu/fri/sat/sun).";
  // IDs key every logged set, so a collision silently cross-wires two exercises'
  // history. Reject the file and name the offender rather than fail quietly.
  var seen={}, dupes=[];
  DS_PLAN_DAYS.forEach(function(d){
    var sess=obj[d]; if(!sess||!Array.isArray(sess.moves)) return;
    sess.moves.forEach(function(m){
      if(!m||!m.id) return;
      if(seen[m.id] && dupes.indexOf(m.id)<0) dupes.push(m.id+' (in '+seen[m.id]+' and '+d+')');
      else if(!seen[m.id]) seen[m.id]=d;
    });
  });
  if(dupes.length) return "Duplicate exercise id"+(dupes.length>1?"s":"")+": "+dupes.join(', ')+". Every id must be unique across the whole plan.";
  // Optional "mv" block: exercise id -> {Muscle: weight}. Without it the Volume
  // tab has nothing to attribute the new exercises to.
  if(obj.mv!=null){
    if(typeof obj.mv!=='object' || Array.isArray(obj.mv)) return "\"mv\" must be an object mapping exercise ids to muscles.";
    // DS_MV_ORDER is declared later in the file; at load time it is still
    // undefined, so skip the muscle-name check then and run it on user import.
    var _order=(typeof DS_MV_ORDER!=='undefined')?DS_MV_ORDER:null;
    for(var id in obj.mv){
      if(!seen[id]) return "\"mv\" refers to \""+id+"\", which isn't an exercise in this plan.";
      var w=obj.mv[id];
      if(!w || typeof w!=='object') return "\"mv\" entry for \""+id+"\" must be an object like {\"Chest\":1}.";
      for(var mus in w){
        if(_order && _order.indexOf(mus)===-1) return "\"mv\" entry for \""+id+"\" uses unknown muscle \""+mus+"\". Valid: "+_order.join(', ')+".";
        if(!(w[mus]>0 && w[mus]<=1)) return "\"mv\" weight for \""+id+"\" / \""+mus+"\" must be between 0 and 1 (1 = direct, 0.5 = secondary).";
      }
    }
  }
  if(obj.replace!=null && typeof obj.replace!=='boolean') return "\"replace\" must be true or false.";
  if(obj.setups!=null && (typeof obj.setups!=='object'||Array.isArray(obj.setups))) return "\"setups\" must be an object mapping exercise ids to setup text.";
  if(obj.demos!=null && (typeof obj.demos!=='object'||Array.isArray(obj.demos))) return "\"demos\" must be an object mapping exercise ids to demo names.";
  return null; // valid
}
// A day the plan omits keeps whichever session was built in, which is right for
// tweaking one's own plan and wrong for handing the app to someone else \u2014 they
// would inherit stray days that have nothing to do with their programming.
// "replace": true swaps those days for an explicit rest day instead.
function dsRestDaySession(d){
  return {title:'Rest Day', sub:'No session programmed', accent:'var(--green)',
    moves:[{id:'plan-rest-'+d, name:'Rest', slot:'Recovery', target:'Recovery',
      equip:'None', rx:'\u2014', cal:0, log:'done',
      cue:'No session scheduled for this day in the current plan.'}]};
}
function dsPlanIsReplaceMode(){
  var raw=dsCustomPlanRaw(); if(!raw) return false;
  try{ return JSON.parse(raw).replace===true; }catch(e){ ftCaught(e,'dsPlanIsReplaceMode'); return false; }
}
// True when an imported plan owns this weekday — either it supplies its own
// moves for that day, or replace mode blanked the day out. Built-in extras
// that assume the default programming (Saturday heat-swap circuit, Wednesday
// guided yoga flow) must not render on a day the imported plan has taken over,
// or a borrowed install shows controls for a session that isn't there.
function dsDayIsCustom(sk){
  var raw=dsCustomPlanRaw(); if(!raw) return false;
  try{
    var o=JSON.parse(raw);
    if(o[sk] && Array.isArray(o[sk].moves)) return true;
    return o.replace===true;
  }catch(e){ ftCaught(e,'dsDayIsCustom'); return false; }
}
function dsApplyCustomPlan(obj){
  var replace = obj.replace===true;
  DS_PLAN_DAYS.forEach(function(d){
    if(obj[d] && Array.isArray(obj[d].moves)) DS_SESSIONS[d]=obj[d];
    else if(replace) DS_SESSIONS[d]=dsRestDaySession(d);
  });
  // Muscle attribution: without this the Volume tab shows zero for every
  // imported exercise, since it reads DS_MV rather than the target text.
  if(obj.mv) for(var id in obj.mv) DS_MV[id]=obj.mv[id];
  if(obj.setups) for(var sid in obj.setups) DS_SETUPS[sid]=obj.setups[sid];
  if(obj.demos) for(var did in obj.demos){
    // Only accept demo keys that actually exist, so a typo renders no figure
    // rather than breaking the card.
    if(DS_DEMOS[obj.demos[did]]) DS_DEMOMAP[did]=obj.demos[did];
  }
}
// Writes out the currently active plan as a starting template, so a new person
// edits a working file instead of building the shape from scratch.
function dsExportPlanTemplate(){
  var out={};
  DS_PLAN_DAYS.forEach(function(d){
    var S=DS_SESSIONS[d]; if(!S) return;
    out[d]={title:S.title, sub:S.sub||'', accent:S.accent||'var(--accent)',
      moves:(S.moves||[]).map(function(m){
        var o={id:m.id,name:m.name,rx:m.rx||'',log:m.log||'done'};
        if(m.slot)o.slot=m.slot; if(m.target)o.target=m.target;
        if(m.equip)o.equip=m.equip; if(m.cal!=null)o.cal=m.cal; if(m.cue)o.cue=m.cue;
        if(m.sets)o.sets=m.sets; if(m.secs)o.secs=m.secs;
        if(m.perMin)o.perMin=m.perMin; if(m.defMin)o.defMin=m.defMin;
        return o;
      })};
  });
  var mv={};
  DS_PLAN_DAYS.forEach(function(d){
    var S=DS_SESSIONS[d]; if(!S) return;
    (S.moves||[]).forEach(function(m){ if(DS_MV[m.id]) mv[m.id]=DS_MV[m.id]; });
  });
  out.mv=mv;
  out.replace=dsPlanIsReplaceMode();
  var txt=JSON.stringify(out,null,2);
  try{
    var blob=new Blob([txt],{type:'application/json'});
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download='plan-template.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('Template downloaded \u2014 edit it and import it back');
  }catch(e){ toast('Could not export the template'); }
}
(function dsLoadCustomPlanOnInit(){
  var raw=dsCustomPlanRaw(); if(!raw) return;
  try{
    var obj=JSON.parse(raw);
    if(!dsValidateCustomPlan(obj)) dsApplyCustomPlan(obj);
    else console.warn('Stored custom plan failed validation, ignoring it.');
  }catch(e){ console.warn('Stored custom plan is not valid JSON, ignoring it.'); }
})();
function dsImportPlanFile(input){
  var file=input && input.files && input.files[0]; if(!file) return;
  var reader=new FileReader();
  reader.onload=function(){
    var text=String(reader.result||"");
    var obj;
    try{ obj=JSON.parse(text); }
    catch(e){ ftCaught(e,'reader.onload'); toast("Not valid JSON — check the file and try again"); input.value=""; return; }
    var err=dsValidateCustomPlan(obj);
    if(err){ toast("Plan not imported: "+err); input.value=""; return; }
    try{ store.set('ds_custom_plan', text); }catch(e){ftCaught(e,'reader.onload');}
    dsApplyCustomPlan(obj);
    dsPlanStampAndPush(SHEETS_DEPLOYMENT ? "Plan imported \u2014 saving to Sheet\u2026" : "Plan imported (no Sheet connected \u2014 this device only) \u2014 reloading\u2026");
  };
  reader.onerror=function(){ toast("Couldn't read that file"); };
  reader.readAsText(file);
  input.value="";
}
// Lets the mode be flipped after import without editing the file by hand.
function dsTogglePlanReplace(){
  var raw=dsCustomPlanRaw();
  if(!raw){ toast('Import a plan first'); return; }
  var obj; try{ obj=JSON.parse(raw); }catch(e){ ftCaught(e,'dsTogglePlanReplace'); toast('Stored plan is not valid JSON'); return; }
  obj.replace = !(obj.replace===true);
  try{ store.set('ds_custom_plan', JSON.stringify(obj)); }catch(e){ftCaught(e,'dsTogglePlanReplace');}
  dsPlanStampAndPush(obj.replace ? 'Missing days will be rest days \u2014 reloading\u2026'
                                 : 'Missing days will use the built-in plan \u2014 reloading\u2026');
}
function dsResetCustomPlan(){
  try{ store.set('ds_custom_plan',''); }catch(e){ftCaught(e,'dsResetCustomPlan');}
  dsPlanStampAndPush("Reverted to the default plan \u2014 reloading\u2026");
}
// Stamps the local plan as newest, pushes it to the Sheet (waiting for the push
// so the reload can't cut it off), then reloads so DS_SESSIONS is rebuilt.
function dsPlanStampAndPush(msg){
  try{ store.set('ds_custom_plan_ts', String(Date.now())); }catch(e){ftCaught(e,'dsPlanStampAndPush');}
  toast(msg);
  var reloaded=false; function go(){ if(reloaded)return; reloaded=true; location.reload(); }
  var p; try{ p=pushConfig(); }catch(e){ ftCaught(e,'dsPlanStampAndPush'); p=null; }
  if(p && p.then) p.then(function(){ setTimeout(go,300); }, function(){ setTimeout(go,300); });
  setTimeout(go, p ? 6000 : 700);
}
// Called from applyConfig. Takes the Sheet's plan only if it is newer than this
// device's copy. Returns true when the active plan actually changed (caller reloads).
// Manual, verbose version for the Settings button — iOS has no visible console,
// so every outcome is reported on screen.
function dsPullPlanManual(){
  if(!SHEETS_DEPLOYMENT){ dsPlanMsg("No API executable deployment ID on this device \u2014 add it under Google Sheets & Security"); return; }
  dsPlanMsg("Checking Sheet for a plan\u2026 ("+APP_BUILD+")");
  pullConfig(false,function(ok,cfg){
    if(!ok){ dsPlanMsg("Couldn\u2019t reach the Sheet \u2014 sign in and confirm the API executable uses the latest version of Code.gs"); return; }
    if(!cfg || cfg.ds_custom_plan_ts==null){ dsPlanMsg("Sheet has no saved plan \u2014 re-import the JSON on the main device (needs the updated Code.gs)"); return; }
    var inTs=parseInt(cfg.ds_custom_plan_ts,10)||0, myTs=parseInt(store.get('ds_custom_plan_ts'),10)||0;
    if(inTs<=myTs){ dsPlanMsg("This device already has the newest plan ("+new Date(myTs).toLocaleString()+")"); return; }
    if(cfg.ds_custom_plan){
      var obj; try{ obj=JSON.parse(cfg.ds_custom_plan); }catch(e){ ftCaught(e,'dsPullPlanManual'); dsPlanMsg("Sheet plan is not valid JSON ("+String(cfg.ds_custom_plan).length+" chars) \u2014 it may be truncated"); return; }
      var err=dsValidateCustomPlan(obj); if(err){ dsPlanMsg("Sheet plan rejected: "+err); return; }
    }
    if(dsApplySyncedPlan(cfg)){ dsPlanMsg("\u2713 Plan loaded from Sheet \u2014 reloading\u2026"); setTimeout(function(){ location.reload(); },1200); }
    else dsPlanMsg("Plan in Sheet matches this device \u2014 nothing to change");
  });
}
// Persistent status line under the plan buttons (toasts vanish in 1.5s).
function dsPlanMsg(msg){
  toast(msg);
  var el=document.getElementById('ds-plan-sync-msg'); if(el) el.textContent=msg;
}
function dsApplySyncedPlan(cfg){
  if(!cfg || cfg.ds_custom_plan_ts==null || cfg.ds_custom_plan==null) return false;
  var inTs=parseInt(cfg.ds_custom_plan_ts,10)||0;
  var myTs=parseInt(store.get('ds_custom_plan_ts'),10)||0;
  if(inTs<=myTs) return false;
  var incoming=typeof cfg.ds_custom_plan==='string'?cfg.ds_custom_plan:JSON.stringify(cfg.ds_custom_plan);
  if(incoming){
    var obj; try{ obj=JSON.parse(incoming); }catch(e){ ftCaught(e,'dsApplySyncedPlan'); console.warn('Synced plan is not valid JSON, ignoring.'); return false; }
    var err=dsValidateCustomPlan(obj);
    if(err){ console.warn('Synced plan failed validation: '+err); return false; }
  }
  var changed = incoming !== (store.get('ds_custom_plan')||"");
  try{ store.set('ds_custom_plan', incoming); store.set('ds_custom_plan_ts', String(inTs)); }catch(e){ftCaught(e,'dsApplySyncedPlan');}
  return changed;
}
function dsCustomPlanStatus(){
  var raw=dsCustomPlanRaw(); if(!raw) return "Using default plan";
  try{
    var o=JSON.parse(raw);
    var days=DS_PLAN_DAYS.filter(function(d){return o[d];});
    var n=days.reduce(function(a,d){return a+(o[d].moves||[]).length;},0);
    var missing=DS_PLAN_DAYS.filter(function(d){return !o[d];});
    var modeTxt = missing.length
      ? (o.replace===true
          ? " \u00b7 "+missing.length+" missing day"+(missing.length===1?"":"s")+" set to Rest"
          : " \u00b7 "+missing.length+" missing day"+(missing.length===1?"":"s")+" using the built-in plan")
      : " \u00b7 all 7 days defined";
    return "Custom plan active \u2014 "+days.length+" day"+(days.length===1?"":"s")+", "+n+" exercises"+(o.mv?", muscle map included":", NO muscle map (Volume tab will be empty)")+modeTxt;
  }catch(e){ ftCaught(e,'dsCustomPlanStatus'); return "Custom plan active"; }
}

var DS_WEEKMAP=['sun','mon','tue','wed','thu','fri','sat'];
var DS_DAYLABEL={mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri',sat:'Sat',sun:'Sun'};

// ── WEEKLY OFFSET ROTATION ──────────────────────────────────────────────
// Shifts which resistance session lands on which weekday, one slot per week,
// so the same session isn't always on the same day. Wed (recovery), Sat (Upper C)
// and Sun (rest) stay anchored.
var DS_ROTATE_POOL=['mon','tue','thu','fri'];
var DS_ROTATE_EPOCH='2026-03-30'; // Monday of week 1; week index counts from here
var DS_ROTATE=false; try{ DS_ROTATE=store.get('ds_rotate')==='1'; }catch(e){ ftCaught(e,'startup'); DS_ROTATE=false; }
function dsWeekIndex(dk){
  var d=new Date(dk+'T12:00:00'), e=new Date(DS_ROTATE_EPOCH+'T12:00:00');
  return Math.floor((d-e)/604800000);
}
function dsRotateOffset(dk){
  var n=DS_ROTATE_POOL.length, w=dsWeekIndex(dk);
  return ((w%n)+n)%n; // stays correct for dates before the epoch too
}
function dsToggleRotate(on){
  DS_ROTATE=!!on;
  try{ store.set('ds_rotate', DS_ROTATE?'1':'0'); }catch(e){ftCaught(e,'dsToggleRotate');}
  dsQueueConfigPush();
  DS_DAY_OVERRIDE=null;
  dsRender();
  dsRenderRotatePreview();
  renderAll();
}
// ── VARIANT ROTATION ────────────────────────────────────────────────────
// Auto-cycles each exercise's variant (base + variants[]) one slot per week,
// using the same weekly clock as session rotation, so variants that never
// get manually swapped to still see regular use. A manual swap (dsPickVariant)
// always wins over the auto pick for that exercise — auto only fills in
// exercises nobody has explicitly touched (DS_SWAPS[id]===undefined).
var DS_VAR_ROTATE=true; try{ var _vr=store.get('ds_var_rotate'); DS_VAR_ROTATE=(_vr==null)?true:(_vr==='1'); }catch(e){ ftCaught(e,'startup'); DS_VAR_ROTATE=true; }
function dsVariantAutoIndex(item,dk){
  var n=(item&&item.variants)?item.variants.length:0; if(n===0) return 0;
  var w=dsWeekIndex(dk||activeDate);
  return ((w%(n+1))+(n+1))%(n+1); // 0=base, 1..n = variants[0..n-1]
}
function dsToggleVarRotate(on){
  DS_VAR_ROTATE=!!on;
  try{ store.set('ds_var_rotate', DS_VAR_ROTATE?'1':'0'); }catch(e){ftCaught(e,'dsToggleVarRotate');}
  dsQueueConfigPush();
  dsRender();
  dsRenderVarRotatePreview();
  renderAll();
}
// ── ANCHOR SET ROTATION ─────────────────────────────────────────────────
// One isolation/machine-safe exercise per week is flagged as the "anchor
// set" — per Jeff Nippard's RIR-calibration approach, take that one set to
// TRUE failure (not just RPE 8-9) to recalibrate what 0 RIR actually feels
// like, since self-reported RIR drifts inaccurate over time. Rotates weekly
// on the same clock as session/variant rotation. Deliberately excludes
// anything with an elbow/tendon caution flag (forearm work, incline curl)
// and any heavy spinal-loaded compound (squats, RDL, good morning) — this
// is for safe isolation/machine work only.
var DS_ANCHOR_POOL=['tue-legext','mon-pressaround','mon-tri','mon-lateral','thu-hammer','thu-facepull'];
function dsAnchorExerciseId(dk){
  var pool=DS_ANCHOR_POOL, n=pool.length; if(!n) return null;
  var w=dsWeekIndex(dk||activeDate);
  return pool[((w%n)+n)%n];
}
function dsIsAnchorSet(id){ return !!id && id===dsAnchorExerciseId(activeDate); }
var DS_ORDER=['mon','tue','wed','thu','fri','sat','sun'];
var DS_DAY_OVERRIDE=null; // when set, the Today tab shows this day's session instead of the real calendar day
var DS_EXTRAS_ACTIVE=false; // when true, the Extras tab is showing instead of any day's session
function dsRealSessionKey(dk){
  var d=new Date(dk+'T12:00:00');
  var base=DS_WEEKMAP[d.getDay()];
  if(!DS_ROTATE || dsGuestMode()) return base;
  var slot=DS_ROTATE_POOL.indexOf(base);
  if(slot<0) return base; // wed / sat / sun are anchored
  var n=DS_ROTATE_POOL.length;
  return DS_ROTATE_POOL[(slot+dsRotateOffset(dk))%n];
}
function dsSessionKey(dk){ if(DS_DAY_OVERRIDE && dk===activeDate) return DS_DAY_OVERRIDE; return dsRealSessionKey(dk); }
function dsPickDay(d){
  if(d==='extras'){ DS_EXTRAS_ACTIVE=!DS_EXTRAS_ACTIVE; dsRender(); return; }
  DS_EXTRAS_ACTIVE=false;
  DS_DAY_OVERRIDE=(d===dsRealSessionKey(activeDate))?null:d; dsRender();
}
function dsBackToRealDay(){ DS_DAY_OVERRIDE=null; DS_EXTRAS_ACTIVE=false; dsRender(); }
function dsRenderDayPicker(){
  var pickHost=document.getElementById('ds-daypick'); var bannerHost=document.getElementById('ds-dayswitched-wrap');
  if(!pickHost)return;
  var realKey=dsRealSessionKey(activeDate);
  var activeKey=DS_DAY_OVERRIDE||realKey;
  // v290: dropdown instead of 7 pills. Each option shows the session title so you
  // can see what's on each day without switching to it; today is tagged.
  var html='<div class="ds-mf ds-dp'+(activeKey!==realKey?' on':'')+'"><label for="ds-dp-sel">Day</label>'
    +'<select id="ds-dp-sel" onchange="dsPickDay(this.value)">'
    +DS_ORDER.map(function(d){
      var t='';
      return '<option value="'+d+'"'+(d===activeKey?' selected':'')+'>'+DS_DAYLABEL[d]+(d===realKey?' (today)':'')+t+'</option>';
    }).join('')+'</select></div>';
  // v250: Extra tab removed from the day picker.
  pickHost.innerHTML=html;
  if(bannerHost){
    if(DS_DAY_OVERRIDE && DS_DAY_OVERRIDE!==realKey){
      bannerHost.innerHTML='<div class="ds-dayswitched"><span>Viewing '+DS_DAYLABEL[DS_DAY_OVERRIDE]+'\u2019s session \u2014 today is really '+DS_DAYLABEL[realKey]+'</span><button onclick="dsBackToRealDay()">Back to today</button></div>';
    } else {
      bannerHost.innerHTML='';
    }
  }
}

// DS_PR lives in data-exercises.js



/* ===================== DAILY SESSION — render + logging (integrated) ===================== */

DS_MOBILITY.moves.push({id:"mob-elbow",name:"Elbow \u2014 Band Wrist Curl",rx:"3\u00d715/side",cal:12,demo:"wristecc",log:"setsreps",sets:3,target:"Medial epicondyle (golfer's elbow)",equip:"Light band \u00b7 under your foot",cue:"Up and down with the working hand only, no help. Slow 3-count on the way down. Mild ache is fine; sharp pain means a lighter band.",setup:"Sit with a light band looped under your foot, forearm resting on your knee, palm up, handle in hand. Curl the wrist up, then lower it back down over about 3 seconds. The working hand does both directions, no help from the other hand. 3\u00d715, most days. A mild ache through the forearm is fine; sharp pain means a lighter band. Do it even when the elbow feels fine."});
DS_MOBILITY.moves.push({id:"mob-elbowiso",name:"Elbow \u2014 Isometric Wrist Flexion Hold",rx:"3\u00d720\u201330s/side",cal:8,demo:"wristecc",log:"time",secs:50,perSide:true,sets:3,target:"Medial epicondyle (golfer's elbow)",equip:"light mini band",cue:"Hold still \u2014 no movement, just steady tension",setup:"Same setup as the band wrist curl: forearm on your thigh, palm up, light weight in hand. Instead of lowering, just hold the wrist at a neutral-to-slightly-flexed midpoint and press up into the weight without moving. Hold 20\u201330 seconds, 3 sets. Use this on days the band curl feels too aggravating \u2014 isometrics load the tendon with much less irritation, a good lower-intensity alternative to rotate in."});
DS_MOBILITY.moves.push({id:"mob-elbowrot",name:"Elbow \u2014 Forearm Pronation/Supination (band)",rx:"2\u00d712\u201315/direction",cal:8,demo:"extrot",log:"setsreps",sets:2,target:"Medial epicondyle \u00b7 Forearm rotators",equip:"Orange loop 41in (5\u201315 lb)",cue:"Elbow pinned to your side \u2014 only the forearm rotates. Slow 3\u20134 sec on the return.",setup:"Sit with your forearm on your knee or a table edge, elbow bent 90\u00b0 and tucked near your side, wrist just past the edge. Loop one end of the orange band under your foot (or a low door anchor) and hold the other end in your fist. Rotate the forearm against the band, then return slowly over 3\u20134 seconds. Pronation (palm turning down) hits the inner-elbow side most; supination (palm turning up) balances it \u2014 do both, switching which side of the hand the band pulls from. Mild muscle burn is fine; sharp or pinching inner-elbow pain means a lighter stretch."});
DS_MOBILITY.moves.push({id:"mob-elbowgrip",name:"Elbow \u2014 Grip Squeeze Hold",rx:"3\u00d710 squeezes, 3s each",cal:8,demo:"deadhang",log:"setsreps",sets:3,target:"Flexor-pronator mass \u00b7 Grip",equip:"Stress ball or light band folded in the palm",cue:"Squeeze and release with control \u2014 no ballistic snapping",setup:"Hold a stress ball (or a light band folded into your palm) and squeeze firmly for 3 seconds, then release slowly. 3\u00d710. This loads the whole flexor-pronator mass that anchors at the medial epicondyle, building tendon capacity without isolating the wrist the way the eccentric work does \u2014 a good complement, not a replacement."});
DS_MOBILITY.moves.push({id:"mob-elbownerve",name:"Elbow \u2014 Ulnar Nerve Glide",rx:"2\u00d78 reps, gentle",cal:5,demo:"shouldercar",log:"setsreps",sets:2,target:"Ulnar nerve",equip:"Bodyweight",cue:"Gentle glide only \u2014 never pull into a stretch or force it",setup:"Arm out to the side at shoulder height, elbow bent, palm facing away. Slowly straighten the elbow while tilting your head away from that arm, then bend the elbow back while tilting your head toward it \u2014 a smooth, gentle glide, not a stretch. 2\u00d78, slow and pain-free. Only needed if you notice tingling or numbness into your ring/pinky finger, which can accompany medial elbow issues; skip this one entirely if you're not having that symptom."});
DS_MOBILITY.moves.push({id:"mob-elbowrom",name:"Elbow \u2014 Wrist Range of Motion",rx:"3\u00d710/side",cal:5,demo:"wristecc",log:"setsreps",sets:3,target:"Wrist \u00b7 Medial epicondyle",equip:"Bodyweight",cue:"Gentle and pain-free \u2014 this is mobility, not a stretch to force",setup:"Bend your wrist forward (palm toward forearm) and then backward (back of hand toward forearm) as far as you comfortably can, without forcing it. 3\u00d710. Good as a warm-up before the eccentric or isometric work, or on its own during a flare-up when loaded exercise feels like too much."});
DS_MOBILITY.moves.push({id:"mob-elbowradial",name:"Elbow \u2014 Wrist Radial Deviation",rx:"3\u00d710/side",cal:8,demo:"wristecc",log:"setsreps",sets:3,target:"Wrist \u00b7 Medial epicondyle",equip:"light mini band",cue:"Only the wrist moves \u2014 keep the forearm completely still",setup:"Hold a light mini band (anchored under your foot) with your wrist in the sideways (thumb-up) position, forearm resting on a table or your thigh for support. Gently bend the wrist so your thumb reaches toward the ceiling, then slowly lower back to the starting position. Do not let your forearm rotate or shift \u2014 only the wrist bends. 3\u00d710."});
DS_MOBILITY.moves.push({id:"mob-squathold",name:"Deep Squat Hold \u2014 log seconds",rx:"1 \u00d7 max hold, daily",cal:15,demo:"squat",log:"setsreps",sets:1,target:"Quads \u00b7 Ankles \u00b7 Hip mobility \u00b7 Endurance",equip:"Bodyweight",cue:"Breathe steadily throughout \u2014 don't brace or hold your breath. Put the seconds you held into the Reps box and beat last time.",setup:"Feet about shoulder-width, heels flat, sink into the deepest comfortable squat \u2014 hips below knees if mobility allows. Rest elbows inside the knees or arms forward for balance. Time how long you hold before standing up or losing form, then log that number of seconds in the Reps box. Progress slowly \u2014 add 15\u201330 seconds every few sessions rather than chasing big jumps. Building from ~5 minutes toward a 30-minute hold is a months-long endurance goal; consistency daily matters more than any single session."});
DS_MOBILITY.moves.push({id:"mob-clam",name:"Clamshells (mini band)",rx:"3\u00d715/side",cal:12,demo:"clam",log:"setsreps",sets:3,target:"Glute Med \u00b7 Hip Stability (SI support)",equip:"Mini loop band (light/medium)",cue:"Feet stay glued together \u2014 open the top knee without rolling the hips back",setup:"Lie on your side, knees bent about 45\u00b0, mini band just above the knees, head resting on your arm. Keeping feet together, raise the top knee against the band as far as you can without the pelvis rolling backward, pause 1 second, lower slowly. 3\u00d715 per side. This builds the glute med stability that protects your SI joint \u2014 if the hip flexor or low back takes over, drop to a lighter band and shrink the range."});
DS_MOBILITY.moves.push({id:"mob-shoulderer",name:"Side-Lying External Rotation",rx:"3×12/side",cal:10,demo:"extrot",log:"setsreps",sets:3,target:"Rotator Cuff (posterior) · Right Shoulder",equip:"Light mini band",cue:"Lie on your side, elbow pinned to your ribs — only the forearm lifts",setup:"Lie on your side (do the right first, since that's the side popping), bottom arm cushioning your head, top elbow bent 90° and glued to your ribs, forearm resting across your stomach. Rotate the forearm up toward the ceiling, keeping the elbow pinned the whole time, then lower slowly. 3×12 per side, light weight. This isolates the posterior rotator cuff (infraspinatus/teres minor) better than the standing version in your ATG trio — the two pair well together and this one specifically targets the muscles that stabilize the joint when it pops or clicks with movement."});
DS_MOBILITY.moves.push({id:"mob-shoulderprone",name:"Prone Y-Raise",rx:"3×12",cal:10,demo:"trap3",log:"setsreps",sets:3,target:"Lower Traps · Scapular Control",equip:"Bodyweight or light mini band",cue:"Thumbs up, raise in a Y shape — squeeze the shoulder blades down and together",setup:"Lie face down (bed edge, bench, or floor with chest propped on a pillow), arms extended overhead in a Y shape, thumbs pointing up. Raise both arms a few inches, squeezing the shoulder blades down and toward each other, hold 1 second, lower slowly. Bodyweight only to start — add a light mini band once it's easy. This trains the scapular control that keeps the shoulder blade tracking correctly, which is often what's off when a shoulder pops with movement rather than the joint itself."});
DS_MOBILITY.moves.push({id:"mob-wallwalk",name:"Banded Wall Walks (wall slides)",rx:"3\u00d78 trips",cal:12,demo:"wallwalk",log:"setsreps",sets:3,target:"Serratus \u00b7 Rotator Cuff \u00b7 Lower Traps",equip:"Mini loop band around wrists",cue:"Press outward into the band the whole way up \u2014 reach tall at the top",setup:"Mini band around your wrists (light to start), palms on the wall at shoulder height, hands shoulder-width so the band is taut. Walk the hands up the wall step by step while pressing outward against the band, reaching as high as you can without the ribs flaring, then walk back down with control. 3\u00d78 slow trips. Elbow-friendly (no grip load) and it feeds directly into your pull-up progression \u2014 stop shy of any shoulder pinch."});
DS_DEMOCAP.clam="side-lying, band above the knees \u2014 open the top knee, feet stay together";
DS_DEMOCAP.wallwalk="band around the wrists \u2014 press out as the hands walk up the wall";
DS_DEMOS.clam=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="20" y1="128" x2="180" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="38" cy="110" r="9" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="47" y1="113" x2="102" y2="117" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<polyline points="102,117 138,121 122,127" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<polyline points="102,115 138,119 122,125" fill="none" stroke="#4ec98a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+dsS(2.2,'points','102,115 138,119 122,125; 102,115 128,90 122,125; 102,115 138,119 122,125')+'</polyline>'+
  '<line x1="138" y1="120" x2="138" y2="118" stroke="#f472b6" stroke-width="3" stroke-linecap="round">'+dsS(2.2,'x2','138;128;138')+dsS(2.2,'y2','118;91;118')+'</line>'+
  '</svg>';};
DS_DEMOS.wallwalk=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="30" y1="128" x2="160" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<line x1="150" y1="20" x2="150" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="74" cy="46" r="9" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="79" y1="54" x2="90" y2="96" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="90" y1="96" x2="80" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="90" y1="96" x2="102" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="81" y1="60" x2="147" y2="70" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(2.2,'y2','70;38;70')+'</line>'+
  '<line x1="83" y1="64" x2="147" y2="84" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(2.2,'y2','84;52;84')+'</line>'+
  '<line x1="147" y1="70" x2="147" y2="84" stroke="#4ec98a" stroke-width="3" stroke-linecap="round">'+dsS(2.2,'y1','70;38;70')+dsS(2.2,'y2','84;52;84')+'</line>'+
  '</svg>';};

/* ===== Figure Patch v36: redrawn + new stick-figure demos ===== */
DS_DEMOS.bridge=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="30" y1="124" x2="170" y2="124" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="50" cy="114" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<polyline points="59,118 128,118 138,96 138,122" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(2.4,'points','59,118 128,118 138,96 138,122; 59,118 118,92 138,90 138,122; 59,118 128,118 138,96 138,122')+'</polyline>'+
  '<line x1="72" y1="118" x2="118" y2="118" stroke="#6fcf97" stroke-width="3" stroke-linecap="round" opacity="0.9">'+dsS(2.4,'y1','118;100;118')+dsS(2.4,'y2','118;95;118')+'</line>'+
  '</svg>';};
DS_DEMOS.deadhang=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="45" y1="26" x2="155" y2="26" stroke="#5F5E5A" stroke-width="5" stroke-linecap="round"/>'+
  '<g>'+'<animateTransform attributeName="transform" type="translate" values="0,0;0,5;0,0" keyTimes="0;0.5;1" dur="3s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/>'+
  '<line x1="82" y1="28" x2="92" y2="62" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="118" y1="28" x2="108" y2="62" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<circle cx="100" cy="52" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="60" x2="100" y2="102" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="102" x2="93" y2="132" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="102" x2="107" y2="132" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '</g></svg>';};
DS_DEMOS.clam=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="20" y1="126" x2="180" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="38" cy="102" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="47" y1="106" x2="102" y2="112" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<polyline points="102,112 132,112 124,126" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<polyline points="102,110 132,108 124,124" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(2.4,'points','102,110 132,108 124,124; 102,110 122,80 124,124; 102,110 132,108 124,124')+'</polyline>'+
  '<line x1="130" y1="110" x2="126" y2="106" stroke="#6fcf97" stroke-width="3" stroke-linecap="round">'+dsS(2.4,'x2','126;122;126')+dsS(2.4,'y2','106;84;106')+'</line>'+
  '</svg>';};
DS_DEMOS.child=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="126" x2="175" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite"/>'+
  '<line x1="120" y1="122" x2="152" y2="124" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="120" y1="122" x2="112" y2="96" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="112" y1="96" x2="66" y2="114" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<circle cx="58" cy="112" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="62" y1="118" x2="36" y2="124" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '</g></svg>';};
DS_DEMOS.caterpillar=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="20" y1="126" x2="185" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<polyline points="48,124 60,80 96,124" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(3,'points','48,124 60,80 96,124; 48,124 84,84 154,122; 48,124 60,80 96,124')+'</polyline>'+
  '<circle cx="72" cy="104" r="8" fill="none" stroke="#9a9d8c" stroke-width="4">'+dsS(3,'cx','72;120;72')+dsS(3,'cy','104;96;104')+'</circle>'+
  '</svg>';};
DS_DEMOS.cobra=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="20" y1="126" x2="180" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<line x1="34" y1="123" x2="96" y2="123" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<path d="M96 123 Q118 116 132 100" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round">'+dsS(3.2,'d','M96 123 Q118 116 132 100; M96 123 Q120 112 134 92; M96 123 Q118 116 132 100')+'</path>'+
  '<circle cx="140" cy="90" r="8" fill="none" stroke="#9a9d8c" stroke-width="4">'+dsS(3.2,'cy','90;82;90')+'</circle>'+
  '<line x1="130" y1="104" x2="126" y2="124" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(3.2,'y1','104;96;104')+'</line>'+
  '</svg>';};
DS_DEMOS.plank=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="30" y1="124" x2="175" y2="124" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.4s" repeatCount="indefinite"/>'+
  '<line x1="58" y1="124" x2="82" y2="124" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="62" y1="124" x2="66" y2="96" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="66" y1="96" x2="160" y2="122" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<circle cx="56" cy="88" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '</g></svg>';};
DS_DEMOS.curl=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="55" y1="126" x2="145" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="96" cy="36" r="9" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="96" y1="45" x2="96" y2="92" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="96" y1="92" x2="86" y2="124" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="96" y1="92" x2="106" y2="124" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="99" y1="50" x2="120" y2="70" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="120" y1="70" x2="128" y2="102" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" transform="rotate(0 120 70)">'+
  '<animateTransform attributeName="transform" type="rotate" values="0 120 70;-118 120 70;0 120 70" keyTimes="0;0.5;1" dur="2.6s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/></line>'+
  '<line x1="132" y1="124" x2="128" y2="102" stroke="#6fcf97" stroke-width="3" stroke-linecap="round" opacity="0.9">'+
  '<animate attributeName="x2" values="128;114;128" keyTimes="0;0.5;1" dur="2.6s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/>'+
  '<animate attributeName="y2" values="102;54;102" keyTimes="0;0.5;1" dur="2.6s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/></line>'+
  '</svg>';};
DS_DEMOS.hipthrust=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="20" y1="126" x2="180" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<rect x="28" y="84" width="30" height="42" rx="4" fill="none" stroke="#5F5E5A" stroke-width="3"/>'+
  '<circle cx="48" cy="70" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<polyline points="56,78 106,112 132,96 134,124" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(2.4,'points','56,78 106,112 132,96 134,124; 56,78 108,84 132,86 134,124; 56,78 106,112 132,96 134,124')+'</polyline>'+
  '</svg>';};
DS_DEMOS.dip=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="62" y1="56" x2="62" y2="130" stroke="#5F5E5A" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="138" y1="56" x2="138" y2="130" stroke="#5F5E5A" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="50" y1="56" x2="74" y2="56" stroke="#5F5E5A" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="126" y1="56" x2="150" y2="56" stroke="#5F5E5A" stroke-width="4" stroke-linecap="round"/>'+
  '<g><animateTransform attributeName="transform" type="translate" values="0,0;0,14;0,0" keyTimes="0;0.5;1" dur="2.6s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/>'+
  '<circle cx="100" cy="40" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="48" x2="100" y2="92" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<polyline points="100,92 92,116 98,130" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<polyline points="100,92 110,114 104,130" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>'+
  '<polyline points="63,56 82,72 100,58" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(2.6,'points','63,56 82,72 100,58; 63,56 78,84 100,72; 63,56 82,72 100,58')+'</polyline>'+
  '<polyline points="137,56 118,72 100,58" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(2.6,'points','137,56 118,72 100,58; 137,56 122,84 100,72; 137,56 118,72 100,58')+'</polyline>'+
  '</svg>';};
DS_DEMOS.legswing=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="30" y1="128" x2="175" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<line x1="52" y1="34" x2="52" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="92" cy="36" r="9" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="92" y1="45" x2="92" y2="92" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="90" y1="56" x2="54" y2="62" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="92" y1="92" x2="88" y2="128" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="92" y1="92" x2="102" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" transform="rotate(0 92 92)">'+
  '<animateTransform attributeName="transform" type="rotate" values="-42 92 92;46 92 92;-42 92 92" keyTimes="0;0.5;1" dur="2.2s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.2 1;0.4 0 0.2 1"/></line>'+
  '</svg>';};
DS_DEMOS.walk=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="128" x2="175" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animateTransform attributeName="transform" type="translate" values="0,0;0,-3;0,0" keyTimes="0;0.5;1" dur="1.6s" repeatCount="indefinite"/>'+
  '<circle cx="100" cy="38" r="9" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="47" x2="98" y2="94" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="99" y1="58" x2="112" y2="86" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(1.6,'x2','112;86;112')+'</line>'+
  '<line x1="99" y1="58" x2="86" y2="86" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(1.6,'x2','86;112;86')+'</line></g>'+
  '<polyline points="98,94 116,112 122,128" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(1.6,'points','98,94 116,112 122,128; 98,94 92,112 82,128; 98,94 116,112 122,128')+'</polyline>'+
  '<polyline points="98,94 88,112 78,128" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(1.6,'points','98,94 88,112 78,128; 98,94 112,112 120,128; 98,94 88,112 78,128')+'</polyline>'+
  '</svg>';};
DS_DEMOS.ride=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="15" y1="130" x2="185" y2="130" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<circle cx="62" cy="112" r="17" fill="none" stroke="#5F5E5A" stroke-width="4"/>'+
  '<circle cx="140" cy="112" r="17" fill="none" stroke="#5F5E5A" stroke-width="4"/>'+
  '<polyline points="62,112 90,80 132,80 140,112" fill="none" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<polyline points="62,112 100,110 90,80" fill="none" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<line x1="90" y1="80" x2="86" y2="70" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<circle cx="100" cy="110" r="7" fill="none" stroke="#4ec98a" stroke-width="3"/>'+
  '<line x1="100" y1="103" x2="100" y2="117" stroke="#4ec98a" stroke-width="3" stroke-linecap="round" transform="rotate(0 100 110)">'+
  '<animateTransform attributeName="transform" type="rotate" values="0 100 110;360 100 110" dur="1.6s" repeatCount="indefinite"/></line>'+
  '<circle cx="122" cy="42" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="119" y1="50" x2="106" y2="74" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="114" y1="58" x2="88" y2="70" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<polyline points="106,74 96,94 100,110" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(1.6,'points','106,74 96,94 100,110; 106,74 108,96 100,110; 106,74 96,94 100,110')+'</polyline>'+
  '</svg>';};
DS_DEMOS.restsquat=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="126" x2="175" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite"/>'+
  '<circle cx="98" cy="80" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="88" x2="100" y2="108" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="108" x2="70" y2="122" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="70" y1="122" x2="66" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="108" x2="130" y2="122" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="130" y1="122" x2="134" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="92" x2="78" y2="112" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="100" y1="92" x2="122" y2="112" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '</g></svg>';};
DS_DEMOS.sidelunge=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="126" x2="175" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite"/>'+
  '<circle cx="98" cy="72" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="80" x2="100" y2="106" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="106" x2="80" y2="118" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="80" y1="118" x2="72" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="106" x2="152" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="85" x2="78" y2="78" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="100" y1="85" x2="122" y2="78" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '</g></svg>';};
DS_DEMOS.dancerbridge=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="126" x2="175" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite"/>'+
  '<circle cx="55" cy="118" r="7" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="60" y1="123" x2="40" y2="126" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="60" y1="123" x2="112" y2="103" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="112" y1="103" x2="128" y2="122" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="128" y1="122" x2="132" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="112" y1="103" x2="140" y2="66" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round">'+dsS(1.8,'y2','66;70;66')+'</line>'+
  '</g></svg>';};
DS_DEMOS.tspinetwist=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="126" x2="175" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite"/>'+
  '<line x1="70" y1="126" x2="115" y2="126" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="122" x2="102" y2="90" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<circle cx="104" cy="82" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="100" x2="62" y2="112" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="100" y1="95" x2="132" y2="58" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(1.8,'y2','58;54;58')+'</line>'+
  '</g></svg>';};
DS_DEMOS.tailorpose=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="126" x2="175" y2="126" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animate attributeName="opacity" values="0.7;1;0.7" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite"/>'+
  '<circle cx="100" cy="78" r="8" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="86" x2="100" y2="118" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="118" x2="72" y2="110" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="72" y1="110" x2="100" y2="124" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="118" x2="128" y2="110" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="128" y1="110" x2="100" y2="124" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<line x1="100" y1="95" x2="82" y2="118" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '<line x1="100" y1="95" x2="118" y2="118" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round"/>'+
  '</g></svg>';};
DS_DEMOCAP.restsquat="sit low between the heels, elbows brace the inner knees — spine stays long, heels down if possible";
DS_DEMOCAP.sidelunge="sink into the bent knee, straight leg reaches long to the side — chest stays up";
DS_DEMOCAP.dancerbridge="hips lifted and level, one leg reaches straight to the ceiling — shoulder blades pull down and back";
DS_DEMOCAP.tspinetwist="hips square and still, rotate from the mid-back — top arm opens toward the ceiling";
DS_DEMOCAP.tailorpose="soles of the feet together, knees float open — spine stays tall, no forcing the knees down";
DS_DEMOCAP.bridge="drive through the heels — straight line from shoulders to knees at the top, no higher";
DS_DEMOCAP.deadhang="shoulder-width grip, arms straight — shoulder blades pulled down and back";
DS_DEMOCAP.child="kneel and fold back over the heels — arms long, forehead toward the floor";
DS_DEMOCAP.caterpillar="fold, then walk the hands out to a plank and back";
DS_DEMOCAP.cobra="press the chest forward and up — hips stay grounded";
DS_DEMOCAP.plank="one straight line, head to heels — hold, breathe, no sag";
DS_DEMOCAP.curl="upper arm pinned — only the forearm moves, fight the band down";
DS_DEMOCAP.hipthrust="shoulders on the couch — hips sink, then drive up to a flat tabletop";
DS_DEMOCAP.dip="comfortable depth only — nowhere near shoulder-below-elbow";
DS_DEMOCAP.legswing="hold support, swing the leg loose and tall — a little farther each rep";
DS_DEMOCAP.walk="easy pace, tall posture — this is recovery, not a workout";
DS_DEMOCAP.ride="steady spin — push the hills, cruise the flats";
DS_DEMOS.ruck=function(){return '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">'+
  '<line x1="25" y1="128" x2="175" y2="128" stroke="#5F5E5A" stroke-width="3" stroke-linecap="round"/>'+
  '<g><animateTransform attributeName="transform" type="translate" values="0,0;0,-3;0,0" keyTimes="0;0.5;1" dur="1.7s" repeatCount="indefinite"/>'+
  '<circle cx="100" cy="38" r="9" fill="none" stroke="#9a9d8c" stroke-width="4"/>'+
  '<line x1="100" y1="47" x2="97" y2="94" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round"/>'+
  '<rect x="78" y="52" width="16" height="26" rx="5" fill="#4ec98a" opacity="0.9" transform="rotate(-4 86 65)"/>'+
  '<line x1="99" y1="58" x2="111" y2="86" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(1.7,'x2','111;88;111')+'</line>'+
  '<line x1="99" y1="58" x2="87" y2="86" stroke="#9a9d8c" stroke-width="4" stroke-linecap="round">'+dsS(1.7,'x2','87;110;87')+'</line></g>'+
  '<polyline points="97,94 115,112 121,128" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(1.7,'points','97,94 115,112 121,128; 97,94 91,112 81,128; 97,94 115,112 121,128')+'</polyline>'+
  '<polyline points="97,94 87,112 77,128" fill="none" stroke="#9a9d8c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+dsS(1.7,'points','97,94 87,112 77,128; 97,94 111,112 119,128; 97,94 87,112 77,128')+'</polyline>'+
  '</svg>';};
DS_DEMOCAP.ruck="pack high and tight, posture tall — the load should hug the back, not swing";
/* ===== end Figure Patch v36 ===== */

var DS_PULLUP={key:"pullup",title:"Pull-Up Progression",accent:"#7dd3fc",meta:"toward your first rep \u00b7 alternating days",blurb:"Your road to the first unassisted pull-up \u2014 a 10-stage ladder from Dead Hang to strict Bodyweight Pull-ups. Log each drill so the numbers climb \u2014 that climb is the progress. Hit the milestone rep/hold target for 3 sets before advancing to the next stage. Take the hardest drill close to failure; ease off if the elbow flares.",moves:[]};
// ── REACTIVE DELOAD: check actual recovery signals, not a fixed week count ──
function dsRirValue(raw){
  if(raw==null||raw==='') return null;
  var parts=(''+raw).split('/').map(function(x){return x==='4+'?4:parseFloat(x);}).filter(function(x){return !isNaN(x);});
  if(!parts.length) return null;
  return parts.reduce(function(a,b){return a+b;},0)/parts.length;
}
// Effort is now logged as one of three buckets (0/1/3, see ds-rirrow UI) rather than
// a 5-point RIR scale, since precise mid-range RIR estimates are unreliable.
// This maps a numeric value (including averages across multiple sets) back to a label.
function dsRirLabel(v){
  if(v==null) return '';
  if(v<=0.5) return 'Failure';
  if(v<=1.5) return 'Near failure';
  return 'Had more left';
}
function dsWindowAvg(endKey,daysBack,offsetDays,picker){
  var end=keyToDate(endKey); var vals=[];
  for(var i=0;i<daysBack;i++){
    var dt=new Date(end); dt.setDate(dt.getDate()-offsetDays-i);
    var k=localDateKey(dt); var day=appData[k]; if(!day) continue;
    picker(day,vals);
  }
  if(!vals.length) return null;
  return vals.reduce(function(a,b){return a+b;},0)/vals.length;
}
function dsWeekRirAvg(endKey,offsetDays){
  return dsWindowAvg(endKey,7,offsetDays||0,function(day,vals){
    if(!day.exercises) return;
    day.exercises.forEach(function(e){ var v=dsRirValue(e.rir); if(v!=null) vals.push(v); });
  });
}
// Recency-weighted version: today counts most, 6 days ago counts least (linear taper).
// A single hard/PR session early in the window no longer drags the average down
// as hard once a few days have passed — same as the flat average would.
function dsWeekRirAvgWeighted(endKey,offsetDays){
  offsetDays=offsetDays||0;
  var end=keyToDate(endKey);
  var sum=0, wsum=0;
  for(var i=0;i<7;i++){
    var dt=new Date(end); dt.setDate(dt.getDate()-offsetDays-i);
    var k=localDateKey(dt); var day=appData[k]; if(!day||!day.exercises) continue;
    var w=7-i; // i=0 (most recent day in window) -> weight 7 ... i=6 (oldest) -> weight 1
    day.exercises.forEach(function(e){ var v=dsRirValue(e.rir); if(v!=null){ sum+=v*w; wsum+=w; } });
  }
  if(!wsum) return null;
  return sum/wsum;
}
// Per-day RIR breakdown for the trailing 7-day window — lets the fatigue flag
// name which specific day is dragging the average down, instead of just a
// single opaque number.
function dsWeekRirBreakdown(endKey,offsetDays){
  offsetDays=offsetDays||0;
  var end=keyToDate(endKey);
  var days=[];
  for(var i=0;i<7;i++){
    var dt=new Date(end); dt.setDate(dt.getDate()-offsetDays-i);
    var k=localDateKey(dt); var day=appData[k];
    var vals=[];
    if(day&&day.exercises) day.exercises.forEach(function(e){ var v=dsRirValue(e.rir); if(v!=null) vals.push(v); });
    var avg = vals.length ? vals.reduce(function(a,b){return a+b;},0)/vals.length : null;
    days.push({key:k,date:dt,avg:avg,n:vals.length});
  }
  return days; // newest..oldest order (index 0 = today/end date, index 6 = 6 days back)
}
function dsWeekRhrAvg(endKey,daysBack,offsetDays){
  return dsWindowAvg(endKey,daysBack,offsetDays||0,function(day,vals){
    _dayRhrReadings(day).forEach(function(r){ vals.push(r.v); });
  });
}
function dsWeekSleepQAvg(endKey,daysBack,offsetDays){
  return dsWindowAvg(endKey,daysBack,offsetDays||0,function(day,vals){
    if(day.wellness&&day.wellness.sleepQ!=null) vals.push(day.wellness.sleepQ);
  });
}
function dsFatigueCheck(refKey){
  refKey=refKey||activeDate;
  var reasons=[];
  var rirThis=dsWeekRirAvg(refKey,0), rirPrev=dsWeekRirAvg(refKey,7);
  var rirThisW=dsWeekRirAvgWeighted(refKey,0);
  // 0.4 threshold on a 0-3 effort scale (~13% of the full range) — same proportional
  // sensitivity applied to the RHR and sleep thresholds below. Of the three fatigue
  // signals here, this one is the most directly tied to what you actually logged,
  // so it's the highest-confidence of the three.
  if(rirThis!=null && rirPrev!=null && rirThis<rirPrev-0.4){
    reasons.push('RIR trending down this week ('+rirThis.toFixed(1)+' vs '+rirPrev.toFixed(1)+' last week)');
  }
  // Use the recency-weighted average to decide whether to trip the flag at all —
  // this stops one hard/PR session from single-handedly triggering it several
  // days after the fact, once the flat average would still be dragged down.
  if(rirThisW!=null && rirThisW<=1){
    var breakdown=dsWeekRirBreakdown(refKey,0);
    var logged=breakdown.filter(function(d){return d.avg!=null;});
    var worst=null;
    logged.forEach(function(d){ if(worst==null||d.avg<worst.avg) worst=d; });
    var dayLbl = worst ? prettyDate(worst.key) : null;
    var isSingleDay = logged.length>=2 && worst!=null && logged.every(function(d){return d===worst || d.avg>=worst.avg+1;});
    var detail = 'Average RIR near failure this week ('+rirThisW.toFixed(1)+' weighted)';
    if(dayLbl && isSingleDay){
      detail += ' \u2014 mostly driven by '+dayLbl+' ('+worst.avg.toFixed(1)+'); other days look more moderate';
    } else if(dayLbl){
      detail += ' \u2014 lowest day: '+dayLbl+' ('+worst.avg.toFixed(1)+')';
    }
    reasons.push(detail);
  }
  // RHR threshold: literature on resting-HR as an overtraining marker is genuinely mixed —
  // several studies find no reliable correlation at all, and normal day-to-day RHR noise
  // is commonly cited around 3-4 bpm. Where a threshold is cited, it's usually 5+ bpm on
  // raw daily readings. We're comparing 7-day rolling averages (already smoothed vs a single
  // day), so 4 bpm is used as a middle ground — tighter than the daily-reading literature
  // number since averaging reduces noise, but not as tight as the old 2.5 bpm, which sat
  // inside normal day-to-day variation and would have false-flagged routinely.
  // Treat this signal as lower-confidence than the RIR one above.
  var rhrThis=dsWeekRhrAvg(refKey,7,0), rhrBase=dsWeekRhrAvg(refKey,14,7);
  if(rhrThis!=null && rhrBase!=null && rhrThis>=rhrBase+4){
    reasons.push('Resting HR up '+(rhrThis-rhrBase).toFixed(1)+' bpm vs your 2-week baseline');
  }
  // Sleep quality is a coarse 1-5 self-rating, so a 0.5-point average shift is well within
  // normal noise for that scale (about the same proportional move as the RIR threshold
  // above, scaled to a 1-5 range would be ~0.75). Using 0.75 instead of the old 0.5.
  var sqThis=dsWeekSleepQAvg(refKey,3,0), sqPrev=dsWeekSleepQAvg(refKey,3,3);
  if(sqThis!=null && sqPrev!=null && sqThis<sqPrev-0.75){
    reasons.push('Sleep quality dipping the last few days');
  }
  return {flag:reasons.length>0, reasons:reasons};
}

var DS_UI={}; try{DS_UI=JSON.parse(store.get("ds_ui")||"{}");}catch(e){ ftCaught(e,'startup');DS_UI={};}
// v564: free-text note per exercise per day (e.g. "mid-range hold 25 s"). Stored on this device only
// (key ds_set_notes), not synced to the Sheet. Shown on the exercise card with last time's note.
var DS_NOTES={}; try{DS_NOTES=JSON.parse(store.get("ds_set_notes")||"{}");}catch(e){ ftCaught(e,'startup');DS_NOTES={};}
function dsNoteGet(id){ var d=DS_NOTES[activeDate]; return (d&&d[id])||''; }
function dsNoteSet(id,v){
  v=String(v==null?'':v).slice(0,300);
  if(!DS_NOTES[activeDate]) DS_NOTES[activeDate]={};
  if(v.trim()) DS_NOTES[activeDate][id]=v; else delete DS_NOTES[activeDate][id];
  if(!Object.keys(DS_NOTES[activeDate]).length) delete DS_NOTES[activeDate];
  try{ store.set("ds_set_notes",JSON.stringify(DS_NOTES)); }catch(e){ ftCaught(e,'dsNoteSet'); }
}
function dsNoteLast(id){
  var keys=Object.keys(DS_NOTES).filter(function(k){ return k<activeDate && DS_NOTES[k] && DS_NOTES[k][id]; }).sort();
  if(!keys.length) return null;
  var k=keys[keys.length-1]; return {date:k,text:DS_NOTES[k][id]};
}
function dsNoteHtml(id){
  var last=dsNoteLast(id), lh='';
  if(last){ var dt=last.date.slice(5).replace('-','/'); lh='<div class="ds-note-last">Last note ('+dt+'): '+peEsc(last.text)+'</div>'; }
  return '<div class="ds-note"><input type="text" class="ds-note-in" maxlength="300" placeholder="Note \u2014 e.g. mid-range hold 25 s" value="'+peEsc(dsNoteGet(id))+'" oninput="dsNoteSet(\''+attrId(id)+'\',this.value)" onclick="event.stopPropagation()">'+lh+'</div>';
}
// ── JOINT / PAIN LOG ─────────────────────────────────────────────────────
// Kept in local storage rather than the Sheets payload, because the Apps Script
// column schema would have to change to carry it. Shape: {dateKey:{exId:{lvl,site}}}
// lvl 1 = niggle, 2 = sore, 3 = sharp / stop.
var DS_PAIN={}; try{ DS_PAIN=JSON.parse(store.get("ds_pain")||"{}"); }catch(e){ ftCaught(e,'startup'); DS_PAIN={}; }
var DS_PAIN_SITES=['R elbow','R shoulder','R SI joint','L knee','Low back','Other'];
var DS_PAIN_LVL=['','niggle','sore','sharp'];
// DS_PAIN is keyed by calendar date, so unlike the exercise-id-
// or weekday-keyed maps (DS_PROG, DS_SWAPS, DS_USERMOVES) it would otherwise grow forever
// once synced. The pain dashboard only ever reports the trailing 90 days (see
// dsPainReport), so keeping ~120 days of headroom preserves that while keeping the
// settings-sync payload bounded.
function dsTrimDateKeys(obj,days){
  try{ var cutoff=new Date(); cutoff.setDate(cutoff.getDate()-days); var ck=localDateKey(cutoff);
    Object.keys(obj).forEach(function(k){ if(/^\d{4}-\d{2}-\d{2}$/.test(k) && k<ck) delete obj[k]; });
  }catch(e){ftCaught(e,'dsTrimDateKeys');}
}
function dsPainSave(){ dsTrimDateKeys(DS_PAIN,120); try{ store.set("ds_pain",JSON.stringify(DS_PAIN)); }catch(e){ftCaught(e,'dsPainSave');} dsQueueConfigPush(); }
function dsPainGet(id,dateKey){ var d=DS_PAIN[dateKey||activeDate]; return (d&&d[id])||null; }
function dsPainSet(id,lvl,site){
  var k=activeDate; if(!DS_PAIN[k]) DS_PAIN[k]={};
  if(!lvl){ delete DS_PAIN[k][id]; if(!Object.keys(DS_PAIN[k]).length) delete DS_PAIN[k]; }
  else DS_PAIN[k][id]={lvl:lvl,site:site||(DS_PAIN[k][id]&&DS_PAIN[k][id].site)||''};
  dsPainSave(); dsRender();
}
function dsPainToggleLvl(id,lvl){
  var cur=dsPainGet(id);
  dsPainSet(id,(cur&&cur.lvl===lvl)?0:lvl,cur&&cur.site);
}
function dsPainSetSite(id,site){ var cur=dsPainGet(id); dsPainSet(id,(cur&&cur.lvl)||1,site); }
function dsPainToggleOpen(id){
  var st=dsItemState(id); st._painOpen=!st._painOpen; dsRender();
}
// Rolls the log up by site so it can be handed to a PT as a real history.
function dsPainReport(days){
  var out={}, cutoff=new Date(); cutoff.setDate(cutoff.getDate()-(days||90));
  var cutKey=localDateKey(cutoff);
  Object.keys(DS_PAIN).sort().forEach(function(dk){
    if(dk<cutKey) return;
    Object.keys(DS_PAIN[dk]).forEach(function(id){
      var e=DS_PAIN[dk][id], site=e.site||'Unspecified';
      if(!out[site]) out[site]={n:0,max:0,first:dk,last:dk,moves:{}};
      var r=out[site]; r.n++; r.max=Math.max(r.max,e.lvl); r.last=dk;
      if(dk<r.first) r.first=dk;
      r.moves[id]=(r.moves[id]||0)+1;
    });
  });
  return out;
}
function dsPainReportText(days){
  var rep=dsPainReport(days||90), sites=Object.keys(rep);
  if(!sites.length) return 'No joint or pain entries logged yet.';
  var lines=['Joint / pain log \u2014 last '+(days||90)+' days',''];
  sites.sort(function(a,b){return rep[b].n-rep[a].n;}).forEach(function(site){
    var r=rep[site];
    var top=Object.keys(r.moves).sort(function(a,b){return r.moves[b]-r.moves[a];}).slice(0,4);
    lines.push(site+' \u2014 '+r.n+' entries, worst: '+DS_PAIN_LVL[r.max]+', '+r.first+' to '+r.last);
    lines.push('   most often during: '+top.map(function(t){return dsMoveName(t)+' ('+r.moves[t]+')';}).join(', '));
    lines.push('');
  });
  return lines.join('\n');
}
function dsMoveName(id){
  var found=null;
  DS_ORDER.forEach(function(sk){
    var S=DS_SESSIONS[sk]; if(!S||!S.moves)return;
    S.moves.forEach(function(m){ if(m.id===id&&!found) found=m.name; });
  });
  return found||id;
}
function dsCopyPainReport(){
  var txt=dsPainReportText(90);
  try{ navigator.clipboard.writeText(txt); alert('Joint log copied \u2014 paste it anywhere.'); }
  catch(e){ alert(txt); }
}
var DS_SWAPS={}; try{DS_SWAPS=JSON.parse(store.get("ds_swaps")||"{}");}catch(e){ ftCaught(e,'startup');DS_SWAPS={};}
// One-time defaults: neutral-grip curl (left wrist pop) + Bird Dog for Dead Bug (right SI joint pop).
// Only applied if the user hasn't already made a swap choice for that exercise, and only once ever.
(function(){
  try{
    if(store.get("ds_wristsi_defaults_applied"))return;
    var defaults={"mon-curl":1,};
    for(var k in defaults){ if(DS_SWAPS[k]==null) DS_SWAPS[k]=defaults[k]; }
    store.set("ds_swaps",JSON.stringify(DS_SWAPS));
    store.set("ds_wristsi_defaults_applied","1");
  }catch(e){ftCaught(e,'startup');}
})();
// Remap saved swap picks by exercise NAME after the v242 streamline removed
// alternates (indices shifted). Versioned inside DS_SWAPS so an older copy
// arriving from the Sheet gets remapped too instead of landing on the wrong move.
var DS_SWAPS_VER=2;
function dsMigrateSwaps(){
  if(!DS_SWAPS||typeof DS_SWAPS!=='object'||DS_SWAPS.__v===DS_SWAPS_VER) return false;
  var cur={}; Object.keys(DS_SESSIONS).forEach(function(dk){ (DS_SESSIONS[dk].moves||[]).forEach(function(m){ if(m&&m.id&&!cur[m.id]) cur[m.id]=[m.name].concat((m.variants||[]).map(function(v){return v.name;})); }); });
  Object.keys(DS_SWAPS).forEach(function(k){
    if(k==='__v') return;
    var id=(k.indexOf('L:')===0)?k.slice(2):k, old=DS_STREAMLINE_NAMES[id], i=DS_SWAPS[k];
    if(!old||!i) return;
    var ni=cur[id]?cur[id].indexOf(old[i]):-1;
    if(ni>0) DS_SWAPS[k]=ni; else delete DS_SWAPS[k];
  });
  DS_SWAPS.__v=DS_SWAPS_VER;
  return true;
}
try{ if(dsMigrateSwaps()) store.set("ds_swaps",JSON.stringify(DS_SWAPS)); }catch(e){ftCaught(e,'startup');}
function dsFlowDay(sk){ return sk==='wed'; }
function dsSplitDaysMap(){ return {mon:1,tue:1,thu:1,fri:1}; }
// DS_RESERVE_MOVES lives in data-exercises.js
// v302 dropped the first mon-pressaround alternate -> shift saved swap picks down one.
function dsSwapShiftV302(){
  try{
    if(!DS_SWAPS||typeof DS_SWAPS!=='object'||DS_SWAPS.__v302) return false;
    ['mon-pressaround','L:mon-pressaround'].forEach(function(k){ var i=DS_SWAPS[k]; if(i==null) return; if(i===1) delete DS_SWAPS[k]; else if(i>1) DS_SWAPS[k]=i-1; });
    DS_SWAPS.__v302=1; store.set('ds_swaps',JSON.stringify(DS_SWAPS)); return true;
  }catch(e){ ftCaught(e,'dsSwapShiftV302'); return false; }
}
dsSwapShiftV302();
// v528: the press slot had been swapped to the Low-to-High Fly and the low-to-high slot to the
// Standing Band Fly, so with the Standing Band Fly also in the session it showed twice and the
// press never appeared. Clear both picks once (marker rides inside DS_SWAPS like __v302).
function dsSwapResetV528(){
  try{
    if(!DS_SWAPS||typeof DS_SWAPS!=='object'||DS_SWAPS.__v528) return false;
    ['mon-standbandpress','L:mon-standbandpress','up-l2hfly','L:up-l2hfly'].forEach(function(k){ delete DS_SWAPS[k]; });
    DS_SWAPS.__v528=1; store.set('ds_swaps',JSON.stringify(DS_SWAPS)); return true;
  }catch(e){ ftCaught(e,'dsSwapResetV528'); return false; }
}
if(dsSwapResetV528()) dsSaveSwaps();


function dsSaveUI(){ try{store.set("ds_ui",JSON.stringify(DS_UI));}catch(e){ftCaught(e,'dsSaveUI');} }
// Shared debounce for anything that should ride along on the settings-sync channel
// (see "Batch C: SETTINGS SYNC TO SHEET") so a change on one device reaches others
// without needing its own bespoke sync plumbing. 1.2s coalesces rapid edits (e.g.
// several quick swaps or pain-log taps) into a single push.
var _cfgPushTimer=null;
function dsQueueConfigPush(){ store.set("ft_config_pending","1"); configSyncRevision++; clearTimeout(_cfgPushTimer); _cfgPushTimer=setTimeout(function(){ try{pushConfig();}catch(e){ftCaught(e,'dsQueueConfigPush');} },1200); }
function dsSaveSwaps(){ try{store.set("ds_swaps",JSON.stringify(DS_SWAPS));}catch(e){ftCaught(e,'dsSaveSwaps');}
  dsQueueConfigPush(); }
function dsDayState(){ if(!DS_UI[activeDate])DS_UI[activeDate]={}; return DS_UI[activeDate]; }
function dsSyncedExercise(id){
  var day=getDay(), sid="sess_"+id;
  var nm=null; try{ var raw=dsRawItem(id); nm=raw&&raw.name?String(raw.name).toLowerCase().trim():null; }catch(e){ftCaught(e,'dsSyncedExercise');}
  // Respect deletion tombstones — a deleted exercise must not re-seed from stale sheet data.
  if(nm && day.exTombs){ var t=day.exTombs["n_"+nm]; if(t && t>Date.now()-30*24*3600*1000) return null; }
  for(var i=day.exercises.length-1;i>=0;i--){ if(day.exercises[i].id===sid) return day.exercises[i]; }
  // Sheet round-trip entries carry sheet_n_<name> ids — match those by exercise name.
  if(nm){ for(var j=day.exercises.length-1;j>=0;j--){ var e=day.exercises[j];
    if(String(e.id||"").indexOf("sheet_")===0 && String(e.name||"").toLowerCase().trim()===nm) return e; } }
  return null;
}
// ── DYNAMIC PROGRAM UPDATES: evolving reps target per exercise, based on trend ──
var DS_PROG={}; try{ DS_PROG=JSON.parse(store.get("ds_prog")||"{}"); }catch(e){ ftCaught(e,'startup'); DS_PROG={}; }
function dsProgSave(){ try{ store.set("ds_prog", JSON.stringify(DS_PROG)); }catch(e){ftCaught(e,'dsProgSave');} dsQueueConfigPush(); }
// ── DOUBLE PROGRESSION ─────────────────────────────────────────────────
// The plan's rule: work inside the rep range at 1-3 RIR, add a rep each
// session, and once the TOP of the range is hit (not at failure) two sessions
// in a row, move up one band step and restart at the bottom. The old logic had
// no idea what the rep range was, cut the target by 2 reps whenever you logged
// "near failure" (which IS the target effort), and told you to move up a band
// after one easy set even at the bottom of the range.
function dsRepRange(id){
  var raw=dsRawItem(id); if(!raw||raw.log!=='setsreps') return null;
  var v=dsViewOf(raw), rx=v.rx||'';
  var tail=String(rx).split('\u00d7').pop();          // text after the last "×"
  if(/\d\s*s\b|sec|min/i.test(tail)) return null;     // timed holds, not reps
  var m=tail.match(/(\d+)\s*[\u2013\-]\s*(\d+)/);
  if(m) return {lo:+m[1],hi:+m[2]};
  m=tail.match(/(\d+)/);
  return m?{lo:+m[1],hi:+m[1]}:null;
}
// v544: upper days (Mon/Thu/Sat) and lower days (Tue/Fri) repeat the same exercises on a
// heavy/medium/light wave with different bands, so progression and stall checks compare a
// session only with earlier sessions of the same weekday slot (Mon with Mon, Sat with Sat).
function dsSameDayHist(id,n,dk){
  var key; try{ key=dsRealSessionKey(dk||activeDate); }catch(e){ return dsHistoryN(id,n); }
  var all=dsHistoryN(id,40), f=all.filter(function(h){ try{ return dsRealSessionKey(h.date)===key; }catch(e){ return false; } });
  return f.slice(-n);
}
function dsLastSameDay(id){ var h=dsSameDayHist(id,1); return h.length?h[0]:dsLastTime(id); }
function dsProgDecision(id){
  var lt=dsLastSameDay(id); if(!lt) return null;
  var base=dsParseLastReps(lt); if(base==null) return null;
  var rir=dsParseLastRir(lt), r=Math.round(base), rng=dsRepRange(id);
  var raw=dsRawItem(id), band=raw?dsWantsLoad(dsViewOf(raw)):false;
  // v430: one clear ladder, easiest change first.
  var gym=!!(raw&&raw.gym);
  if(gym) band=false;
  var up=gym?'add the smallest weight jump (one plate or pin)':band?'step 6\u201312 in further from the anchor (mark the spot). Already at the end of the room? Slow the lowering to 3\u20134 sec with a 1\u20132 sec pause, then the next band':'make it harder (3-sec lowering, a pause in the stretch, or the next harder variation)';
  if(!rng){
    if(rir!=null&&rir>=2.5) return {reps:r+2,note:'\u26A1 Had reps left last time \u2014 aim for '+(r+2)+'.'};
    return {reps:r,note:null};
  }
  var hist=dsSameDayHist(id,2);
  // v535: a session counts toward moving up only if (a) all prescribed sets were logged,
  // (b) every set but the last reached the top of the range and the last was within 2 reps,
  // (c) average RIR was 1+ (or not logged), (d) it wasn't a myo-rep session, and
  // (e) both sessions used the same load. Changing band/stack restarts the two-session count.
  var needSets=(raw&&dsViewOf(raw).sets)||3;
  var normLoad=function(h){ return String((h&&h.load)||'').toLowerCase().replace(/\s+/g,''); };
  var topAtTarget=function(h){
    if(!h||h.myo) return false;
    var sr=dsSetReps(h), ri=dsParseLastRir(h);
    if(sr.length<needSets) return false;
    var last=sr[sr.length-1];
    for(var i=0;i<sr.length-1;i++) if(sr[i]<rng.hi) return false;
    return last>=rng.hi-2&&(ri==null||ri>=1);
  };
  var sameLoad=hist.length>=2&&normLoad(hist[0])===normLoad(hist[1]);
  // v536: pain logged on this exercise in either of the last two sessions blocks moving up.
  var pain=0; hist.forEach(function(h){ var pg=dsPainGet(id,h.date); if(pg&&pg.lvl>pain) pain=pg.lvl; });
  if(pain>=3) return {reps:Math.max(rng.lo,Math.min(r,rng.hi)),painHold:true,note:'\u26a0 Sharp pain logged here recently \u2014 don\u2019t move up. Drop one '+(gym?'weight step':band?'band step':'variation step')+' or swap the exercise until it settles.'};
  if(pain>=1&&hist.length>=2&&sameLoad&&hist.every(topAtTarget))
    return {reps:rng.hi,painHold:true,note:'\u26a0 You\u2019d qualify to move up, but you logged '+DS_PAIN_LVL[pain]+' pain here recently. Stay at this '+(gym?'weight':'band')+' until a session is pain-free.'};
  // v546: every set beat the top of the range by 5+ reps in the last same-day session -> band is
  // clearly too light, move up now instead of waiting for a second confirming session.
  var _lastH=hist[hist.length-1], _ov=_lastH?dsSetReps(_lastH):[];
  var overshoot=!!_lastH&&!_lastH.myo&&_ov.length>=needSets&&_ov.every(function(x){return x>=rng.hi+5;});
  if(overshoot&&!pain){
    if(band&&dsStepOf(_lastH.load)>=dsStepMax(id)) up='move to the next band or tube stack and set Step back to 0';
    else if(band) up='add a step (stand 6\u201312 in further back) or go to the next band';
    return {reps:rng.lo,bandUp:true,maxStep:band&&dsStepOf(_lastH.load)>=dsStepMax(id),note:'\u25B2 Every set went '+(rng.hi+5)+'+ reps last time (target '+rng.lo+'\u2013'+rng.hi+') \u2014 the '+(gym?'weight':'band')+' is too light. '+up.charAt(0).toUpperCase()+up.slice(1)+'. Aim for '+rng.lo+'\u2013'+rng.hi+'.'};
  }
  if(hist.length>=2&&sameLoad&&hist.every(topAtTarget))
    { if(band&&dsStepOf(hist[1].load)>=dsStepMax(id)) up='you\u2019re at the last useful step for this band \u2014 move to the next band or tube stack and set Step back to 0';
      else if(band) up='add one step (stand 6\u201312 in further back). '+(DS_STEP_LIM[id]!=null?'Step '+dsStepMax(id)+' is your limit here':'if you can\u2019t finish the full range from there, tap \u201ccan\u2019t finish\u201d under Step');
      return {reps:rng.lo,bandUp:true,maxStep:band&&dsStepOf(hist[1].load)>=dsStepMax(id),note:'\u25B2 Top of the range ('+rng.hi+') two sessions running \u2014 '+up+'. Restart at '+rng.lo+' reps.'+(hist.every(function(h){return dsParseLastRir(h)==null;})?' (Based on reps only \u2014 no effort logged. Tag the last set Easy/Hard/Limit to confirm.)':'')+''}; }
  // v481: two sessions in a row logged Easy, or stopped exactly on the floor of the range
  // with reps left -> the set is ending too early; the band isn't the problem.
  var easyStop=function(h){ var rp=dsParseLastReps(h), ri=dsParseLastRir(h); if(rp==null||rp>=rng.hi) return false; return (ri!=null&&ri>=2.5)||(Math.round(rp)===rng.lo&&ri!=null&&ri>=2); };
  if(hist.length>=2&&hist.every(easyStop)){
    var tp=Math.min(rng.hi,r+2);
    return {reps:tp,push:true,note:'\ud83d\udd25 Two sessions in a row with reps left in the tank. The target is a minimum: go until another clean rep is unlikely (aim '+tp+'+) and log the real number.'};
  }
  if(r<rng.lo)
    return {reps:rng.lo,note:'\u2193 Came in under '+rng.lo+' last time \u2014 aim for '+rng.lo+'. Short again next time? '+(gym?'Lower the weight one step.':band?'Drop one band step.':'Use an easier variation.')};
  if(r>=rng.hi)
    return {reps:rng.hi,note:'\u2713 Hit the top ('+rng.hi+') last time \u2014 match it on all '+needSets+' sets (last set can be 1\u20132 short) at the same '+(gym?'weight':'band')+' with a rep in reserve and you move up next session.'};
  if(rir!=null&&rir>=2.5){ var t=Math.min(rng.hi,r+2); return {reps:t,note:'\u26A1 Had reps left at '+r+' \u2014 aim for '+t+' this session.'}; }
  if(rir!=null&&rir<0.5) return {reps:r,note:'\u2192 Hit failure at '+r+' \u2014 match '+r+' with a rep in reserve before adding more.'};
  var t2=Math.min(rng.hi,r+1);
  return {reps:t2,note:'\u2713 Beat last time by one \u2014 aim for '+t2+' (range '+rng.lo+'\u2013'+rng.hi+').'};
}
// v430/v535: true when the last two sessions (same load, all sets logged) hit the top of the range at 1+ RIR.
function dsReadyToProgress(id){ try{ var d=dsProgDecision(id); return !!(d&&d.bandUp); }catch(e){ ftCaught(e,'dsReadyToProgress'); return false; } }
// v481: true when the last two sessions ended with reps left (see dsProgDecision).
function dsNeedsPush(id){ try{ var d=dsProgDecision(id); return !!(d&&d.push); }catch(e){ ftCaught(e,'dsNeedsPush'); return false; } }
function dsProgTarget(id){
  var rec=DS_PROG[id];
  if(rec && rec.day===activeDate) return rec.reps; // already computed for today, don't recompute mid-session
  var _dec=dsProgDecision(id);
  if(_dec || dsRepRange(id)){
    var _rng=dsRepRange(id);
    var _nr=_dec?_dec.reps:(rec?rec.reps:(_rng?_rng.lo:10));
    // v404: a short session never drags the target under the bottom of the
    // prescribed range. One off day is a fatigue/setup signal, not a new ceiling.
    if(_rng) _nr=Math.max(_rng.lo,_nr);
    else if(rec && rec.reps && _nr<rec.reps) _nr=rec.reps;
    _nr=Math.max(1,_nr);
    DS_PROG[id]={reps:_nr, day:activeDate, prevReps:rec?rec.reps:null, bandUp:!!(_dec&&_dec.bandUp)};
    dsProgSave();
    return _nr;
  }
  var lt=dsLastTime(id);
  var baseline = lt ? dsParseLastReps(lt) : null;
  if(baseline==null) baseline = rec ? rec.reps : 10;
  var newReps=Math.round(baseline);
  var hist=dsHistoryN(id,3);
  if(hist.length>=2){
    var rirs=hist.map(dsParseLastRir).filter(function(x){return x!=null;});
    if(rirs.length>=2){
      if(rirs.every(function(r){return r>=3;})) newReps=Math.round(baseline)+2;
      else if(rirs.every(function(r){return r<0.5;})) newReps=Math.max(1,Math.round(baseline)-1);
    }
  } else if(lt){
    var avgRir=dsParseLastRir(lt);
    if(avgRir!=null){
      if(avgRir>=3.5) newReps=Math.round(baseline)+2;
      else if(avgRir<=1) newReps=Math.max(1,Math.round(baseline)-1);
    }
  }
  // v404: hold rather than lower when there's no prescribed range to anchor to.
  if(rec && rec.reps && newReps<rec.reps) newReps=rec.reps;
  newReps=Math.max(1,newReps);
  DS_PROG[id]={reps:newReps, day:activeDate, prevReps:rec?rec.reps:null};
  dsProgSave();
  return newReps;
}
function dsItemState(id){ var d=dsDayState();
  if(!d[id]){
    d[id]={sets:[]};
    // Seed from synced appData (Google Sheet) the first time this device sees this id today,
    // so progress logged on another device shows up here instead of looking blank/incomplete.
    var ex=dsSyncedExercise(id);
    if(ex){
      var n=ex.sets!=null?Math.min(ex.sets,20):1;
      var repsArr=ex.reps!=null?String(ex.reps).split('/'):[];
      var loadsArr=ex.load!=null?String(ex.load).split('|'):[];
      var rirsArr=ex.rir!=null?String(ex.rir).split('/'):[];
      for(var k=0;k<n;k++){
        d[id].sets.push({
          reps:(repsArr[k]!=null&&repsArr[k]!=='')?repsArr[k]:(repsArr[0]||10),
          load:(loadsArr.length>1?(loadsArr[k]||''):(loadsArr[0]||'')),
          rir:(rirsArr[k]!=null&&rirsArr[k]!==''?rirsArr[k]:null),
          ts:null
        });
      }
    }
    if(ex && !ex.partial) d[id].manualDone=true;
    if(!ex || ex.partial){ d[id]._reps=dsProgTarget(id); }
    // Deload: pre-fill the load field with ~70% of last session's numeric weight,
    // but only if nothing has already been seeded/entered for this item today.
    if(!d[id]._load){
      var deloadLoad=dsDeloadSuggestedLoad(id);
      if(deloadLoad!=null) d[id]._load=deloadLoad;
    }
  }
  if(!d[id].sets)d[id].sets=[];
  return d[id];
}
var ds_timers={}; // {id: {interval, left, done}} — interval is null while paused, left persists across pause/resume, done survives re-renders until marked/restarted
function dsTimerLabel(id,secs){
  var t=ds_timers[id];
  if(!t) return {cls:'', txt:'\u23F1 Start '+dsMMSS(secs)};
  if(t.done) return {cls:'', txt:'\u2713 done \u2014 mark it'};
  if(t.interval) return {cls:'ds-run', txt:'\u23F8 '+dsMMSS(t.left)};
  return {cls:'', txt:'\u25B6 Resume '+dsMMSS(t.left)};
}
function dsTimerPaint(id,secs){
  var btn=document.getElementById('ds-t-'+id); if(!btn)return;
  var s=dsTimerLabel(id,secs);
  btn.classList.toggle('ds-run', s.cls==='ds-run');
  btn.textContent=s.txt;
}
// beepDone had gone missing the same way tgStartTimer had — referenced by
// dsStartTimer's completion branch above, guarded by the same typeof check,
// so a finished hold (Squat Hold, etc.) has been silently not chiming.
// Reuses the same ivlBeep tone as the rest-timer fix for consistency.
function beepDone(){
  try{ ivlBeep(880,150); setTimeout(function(){ivlBeep(880,150);},220); }catch(e){}
  try{ if(navigator.vibrate) navigator.vibrate([200,80,200]); }catch(e){}
}
function dsStartTimer(id,secs){
  var t=ds_timers[id];
  if(t && t.done){ delete ds_timers[id]; t=null; } // restart after a completed hold
  if(t && t.interval){
    // Currently running → pause, keep remaining time
    clearInterval(t.interval); t.interval=null;
    dsTimerPaint(id,secs);
    return;
  }
  if(!t){ t=ds_timers[id]={interval:null,left:secs,done:false}; }
  // Currently paused or fresh → start/resume counting down from t.left
  t.interval=setInterval(function(){
    t.left--;
    if(t.left<=0){
      clearInterval(t.interval); t.interval=null; t.done=true;
      dsTimerPaint(id,secs);
      dsToast('Hold complete');
      beepDone();
      return;
    }
    dsTimerPaint(id,secs);
  },1000);
  dsTimerPaint(id,secs);
}

function dsAllItems(){ var sk=dsSessionKey(activeDate); var items=dsSessOf(sk).moves.concat(DS_MORNING.moves,DS_PRE.moves,DS_MOBILITY.moves,DS_PULLUP.moves); items=items.concat(dsCustomMoves(sk)); items=items.concat(dsUserCustomMoves(sk)); return items; }
/* Items that count toward the daily done/total bar: the session and custom set only. Optional extras log normally but don't inflate the target. */
function dsVisibleItems(){ var sk=dsSessionKey(activeDate); var items=dsSessOf(sk).moves.slice(); items=items.concat(dsCustomMoves(sk)); var seen={},out=[]; items.forEach(function(m){ if(!seen[m.id]){seen[m.id]=1;out.push(m);} }); return out; }
function dsRawItem(id){
  var a=dsAllItems();
  for(var i=0;i<a.length;i++){ if(a[i].id===id)return a[i]; }
  // Fallback: the exercise wasn't in today's contextual list (e.g. session-key mismatch
  // from the day picker). Search every known session/day so we never hand back null
  // for a genuinely valid id and crash downstream (dsActiveVariant, dsViewOf, etc.)
  var fallback=null;
  DS_ORDER.forEach(function(dk){
    if(fallback)return;
    var sess=DS_SESSIONS[dk]; if(sess&&sess.moves){ sess.moves.some(function(m){ if(m.id===id){fallback=m;return true;} return false; }); }
  });
  [DS_MORNING,DS_PRE,DS_MOBILITY,DS_PULLUP].forEach(function(sect){ if(fallback||!sect||!sect.moves)return; sect.moves.some(function(m){ if(m.id===id){fallback=m;return true;} return false; }); });
  // Reserve moves (cut from the plan but reachable via search / one-day picks) were missing here,
  // so Log set on e.g. High-Anchor Band Fly got null and threw silently (v407).
  if(!fallback){ DS_RESERVE_MOVES.some(function(m){ if(m&&m.id===id){fallback=m;return true;} return false; }); }
  return fallback;
}


// ── IN-APP PLAN EDITOR ──────────────────────────────────────────────────
// Edits the active plan (imported, or the built-in one as a starting point)
// without touching JSON. Saves through the same validate -> store -> Sheet path.
var PE=null, PE_DAY='mon', PE_OPEN_MOVE=-1, PE_ADD_Q='';
var PE_DAYS=['mon','tue','wed','thu','fri','sat','sun'];
var PE_DAYNAME={mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
function peEsc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function peStartObj(){
  var raw=dsCustomPlanRaw();
  if(raw){ try{ return JSON.parse(raw); }catch(e){ftCaught(e,'peStartObj');} }
  // No import yet: start from the built-in week so there is something to edit.
  var out={replace:true, mv:{}};
  PE_DAYS.forEach(function(d){ var S=DS_SESSIONS[d]; if(!S) return;
    out[d]={title:S.title, sub:S.sub||'', accent:S.accent||'var(--accent)', moves:(S.moves||[]).map(function(m){
      var o={id:m.id,name:m.name,rx:m.rx||'',log:m.log||'done'};
      ['slot','target','equip','cal','cue','sets','secs','perMin','defMin'].forEach(function(k){ if(m[k]!=null) o[k]=m[k]; });
      if(DS_MV[m.id]) out.mv[m.id]=DS_MV[m.id];
      return o; })};
  });
  return out;
}
function dsPlanEditorOpen(){
  PE=peStartObj(); if(!PE.mv) PE.mv={}; PE_DAY='mon'; PE_OPEN_MOVE=-1; PE_ADD_Q='';
  var ov=document.getElementById('ds-pe-overlay');
  if(!ov){
    ov=document.createElement('div'); ov.id='ds-pe-overlay';
    ov.style.cssText='display:none;position:fixed;inset:0;background:#1a1a1c;z-index:9999;flex-direction:column;overflow-y:auto;-webkit-overflow-scrolling:touch';
    document.body.appendChild(ov);
  }
  ov.style.display='flex'; peRender(); ov.scrollTop=0;
}
function dsPlanEditorClose(force){
  if(!force && !confirm('Close without saving your plan changes?')) return;
  var ov=document.getElementById('ds-pe-overlay'); if(ov) ov.style.display='none'; PE=null;
}
function peSess(){ return PE[PE_DAY]; }
function peIsRest(){ var s=peSess(); return !s || !Array.isArray(s.moves) || !s.moves.length; }
function peSetDay(d){ PE_DAY=d; PE_OPEN_MOVE=-1; peRender(); }
function peDayField(k,v){ var s=peSess(); if(!s) return; s[k]=v; }
function peToggleRest(){
  if(peIsRest()){ PE[PE_DAY]={title:'Workout', sub:'', accent:'var(--accent)', moves:[]}; PE_OPEN_MOVE=-1; peRender(); peFocusAdd(); return; }
  if(!confirm('Make '+PE_DAYNAME[PE_DAY]+' a rest day? Its exercises will be removed from the plan.')) return;
  (peSess().moves||[]).forEach(function(m){ delete PE.mv[m.id]; });
  delete PE[PE_DAY]; PE.replace=true; PE_OPEN_MOVE=-1; peRender();
}
function peSetDayType(v){ var s=peSess(); if(!s) return; if(v) s.dayType=v; else delete s.dayType; }
function peMove(i){ return peSess().moves[i]; }
function peField(i,k,v){
  var m=peMove(i); if(!m) return;
  if(['sets','secs','perMin','defMin','cal'].indexOf(k)>=0){ v=parseFloat(v); if(isNaN(v)) { delete m[k]; return; } }
  if(v===''&&k!=='name'&&k!=='rx'){ delete m[k]; return; }
  m[k]=v;
  if(k==='log'){ peRender(); }
  if(k==='name'){ var h=document.getElementById('pe-mh-'+i); if(h) h.textContent=v||'(unnamed)'; }
}
function peMuscle(i,mus){
  var m=peMove(i); var w=PE.mv[m.id]||{};
  var cur=w[mus]||0, nxt=cur===0?1:(cur===1?0.5:0);
  if(nxt) w[mus]=nxt; else delete w[mus];
  if(Object.keys(w).length) PE.mv[m.id]=w; else delete PE.mv[m.id];
  peRender();
}
function peReorder(i,dir){
  var a=peSess().moves, j=i+dir; if(j<0||j>=a.length) return;
  var t=a[i]; a[i]=a[j]; a[j]=t; PE_OPEN_MOVE=(PE_OPEN_MOVE===i)?j:(PE_OPEN_MOVE===j?i:PE_OPEN_MOVE); peRender();
}
function peDelete(i){
  var m=peMove(i); if(!confirm('Remove "'+(m.name||'this exercise')+'" from '+PE_DAYNAME[PE_DAY]+'?')) return;
  peSess().moves.splice(i,1); delete PE.mv[m.id]; PE_OPEN_MOVE=-1; peRender();
}
function peOpen(i){ PE_OPEN_MOVE=(PE_OPEN_MOVE===i)?-1:i; peRender(); }
function peNewId(name){
  var slug=String(name||'move').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,20)||'move';
  return PE_DAY+'-'+slug+'-'+Date.now().toString(36).slice(-4)+Math.random().toString(36).slice(2,4);
}
function peAddBlank(){
  var id=peNewId('exercise');
  peSess().moves.push({id:id,name:'New exercise',rx:'3×8–12',log:'setsreps',sets:3,cal:30});
  PE_OPEN_MOVE=peSess().moves.length-1; peRender();
}
function peAddFromLib(libId){
  var src=null; DS_GYM_LIBRARY.forEach(function(m){ if(m.id===libId) src=m; });
  if(!src) return;
  var id=peNewId(src.name);
  var m={id:id,name:src.name,rx:src.rx,log:'setsreps',sets:src.sets||3,cal:src.cal||30};
  ['slot','target','equip','cue'].forEach(function(k){ if(src[k]) m[k]=src[k]; });
  peSess().moves.push(m);
  if(src.mv){ var w={}; for(var k in src.mv) w[k]=src.mv[k]; PE.mv[id]=w; }
  toast('Added '+src.name); peRender();
}
function peFocusAdd(){ setTimeout(function(){ var el=document.getElementById('pe-add-q'); if(el) el.scrollIntoView({block:'center'}); },50); }
function peAddSearch(v){ PE_ADD_Q=v; var box=document.getElementById('pe-add-list'); if(box) box.innerHTML=peLibListHtml(); }
function peLibListHtml(){
  var q=PE_ADD_Q.toLowerCase().trim();
  var list=DS_GYM_LIBRARY.filter(function(m){ return !q || (m.name+' '+m.target+' '+m.slot+' '+m.equip).toLowerCase().indexOf(q)>=0; });
  if(!list.length) return '<div style="color:#8b8b9c;font-size:12px;padding:8px 0">No matches \u2014 use "+ Blank Exercise" instead.</div>';
  return list.map(function(m){
    return '<div class="row" style="cursor:pointer" onclick="peAddFromLib(\''+m.id+'\')"><div style="flex:1;min-width:0"><div class="row-name">'+peEsc(m.name)+'</div><div class="row-sub">'+peEsc(m.target)+' \u00b7 '+peEsc(m.equip)+'</div></div><div style="color:#6fcf97;font-size:18px">+</div></div>';
  }).join('');
}
function peInp(i,k,val,ph,type){
  return '<input '+(type?'type="'+type+'" inputmode="decimal" ':'')+'value="'+peEsc(val)+'" placeholder="'+peEsc(ph||'')+'" oninput="peField('+i+',\''+k+'\',this.value)" style="margin-bottom:6px;font-size:13px"/>';
}
function peMoveHtml(m,i,n){
  var open=PE_OPEN_MOVE===i, w=PE.mv[m.id]||{};
  var mus=Object.keys(w).map(function(k){ return k+(w[k]<1?' ½':''); }).join(', ');
  var h='<div class="card" style="margin-bottom:8px;padding:10px 12px">'
    +'<div style="display:flex;align-items:center;gap:8px">'
    +'<div style="flex:1;min-width:0;cursor:pointer" onclick="peOpen('+i+')"><div class="row-name" id="pe-mh-'+i+'">'+peEsc(m.name||'(unnamed)')+'</div>'
    +'<div class="row-sub">'+peEsc(m.rx||'')+(mus?' \u00b7 '+peEsc(mus):' \u00b7 <span style="color:#fbbf24">no muscles set</span>')+'</div></div>'
    +'<button class="bs" style="padding:6px 9px" onclick="peReorder('+i+',-1)"'+(i===0?' disabled':'')+'>\u2191</button>'
    +'<button class="bs" style="padding:6px 9px" onclick="peReorder('+i+',1)"'+(i===n-1?' disabled':'')+'>\u2193</button>'
    +'<button class="bs" style="padding:6px 9px" onclick="peOpen('+i+')">'+(open?'\u25B2':'\u270E')+'</button></div>';
  if(open){
    h+='<div style="margin-top:10px">'
      +'<div class="rlbl" style="margin-top:0">Name</div>'+peInp(i,'name',m.name,'e.g. Leg Press')
      +'<div class="rlbl">Prescription shown</div>'+peInp(i,'rx',m.rx,'e.g. 3×8–12')
      +'<div class="rlbl">How it\u2019s logged</div>'
      +'<select onchange="peField('+i+',\'log\',this.value)" style="width:100%;margin-bottom:6px;background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px">'
      +[['setsreps','Sets × reps × weight'],['time','Timed hold / interval'],['cardio','Cardio minutes'],['done','Just check it off']].map(function(o){ return '<option value="'+o[0]+'"'+(m.log===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('')+'</select>';
    if(m.log==='setsreps') h+='<div class="rlbl">Sets</div>'+peInp(i,'sets',m.sets,'3','number');
    if(m.log==='time') h+='<div class="rlbl">Seconds per set</div>'+peInp(i,'secs',m.secs,'40','number');
    if(m.log==='cardio') h+='<div class="g2"><div><div class="rlbl">kcal / min</div>'+peInp(i,'perMin',m.perMin,'8','number')+'</div><div><div class="rlbl">Default minutes</div>'+peInp(i,'defMin',m.defMin,'20','number')+'</div></div>';
    h+='<div class="g2"><div><div class="rlbl">Muscle group label</div>'+peInp(i,'slot',m.slot,'Horizontal Push')+'</div><div><div class="rlbl">Target</div>'+peInp(i,'target',m.target,'Chest')+'</div></div>'
      +'<div class="g2"><div><div class="rlbl">Equipment</div>'+peInp(i,'equip',m.equip,'Dumbbells')+'</div><div><div class="rlbl">Est. calories</div>'+peInp(i,'cal',m.cal,'30','number')+'</div></div>'
      +'<div class="rlbl">Coaching cue</div><textarea oninput="peField('+i+',\'cue\',this.value)" rows="3" style="width:100%;margin-bottom:6px;font-size:13px;background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;box-sizing:border-box">'+peEsc(m.cue||'')+'</textarea>'
      +'<div class="rlbl">Muscles worked <span style="color:#8b8b9c">(tap: off \u2192 main \u2192 ½ secondary)</span></div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px">'
      +DS_MV_ORDER.map(function(mu){ var v=w[mu]||0;
        var st=v===1?'background:#6fcf97;color:#1a1a1c;border-color:#6fcf97':(v?'background:#6fcf9733;color:#6fcf97;border-color:#6fcf97':'background:transparent;color:#888;border-color:#38383a');
        return '<button onclick="peMuscle('+i+',\''+mu+'\')" style="padding:6px 10px;border-radius:14px;border:1px solid;font-size:11px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;'+st+'">'+mu+(v&&v<1?' ½':'')+'</button>'; }).join('')
      +'</div><button class="bs bfull" style="color:#f87171;border-color:#f8717155" onclick="peDelete('+i+')">\u2715 Remove exercise</button></div>';
  }
  return h+'</div>';
}
function peRender(){
  var ov=document.getElementById('ds-pe-overlay'); if(!ov||!PE) return;
  var sy=ov.scrollTop;
  var h='<div style="position:sticky;top:0;background:#1a1a1c;border-bottom:1px solid #2c2c2e;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;z-index:2;gap:8px">'
    +'<button class="bs" onclick="dsPlanEditorClose()">\u2715 Cancel</button>'
    +'<div style="font-size:15px;font-weight:800;color:#f0f0f0">\uD83D\uDDD3\uFE0F Edit Plan</div>'
    +'<button class="bp" onclick="peSave()">Save</button></div>'
    +'<div style="padding:14px 16px 60px;max-width:560px;margin:0 auto;width:100%;box-sizing:border-box">'
    +'<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:12px">'
    +PE_DAYS.map(function(d){ var on=d===PE_DAY, rest=!PE[d]||!(PE[d].moves||[]).length;
      return '<button onclick="peSetDay(\''+d+'\')" style="flex-shrink:0;padding:8px 12px;border-radius:14px;font-size:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;border:1px solid '+(on?'#6fcf97':'#38383a')+';background:'+(on?'#6fcf9722':'transparent')+';color:'+(on?'#6fcf97':(rest?'#555':'#ccc'))+'">'+PE_DAYNAME[d].slice(0,3)+(rest?' \u00b7 rest':'')+'</button>'; }).join('')
    +'</div>';
  if(peIsRest()){
    h+='<div class="card" style="text-align:center;color:#aaa;font-size:13px">'+PE_DAYNAME[PE_DAY]+' is a rest day.<br><br><button class="bp" onclick="peToggleRest()">+ Make it a training day</button></div>';
  } else {
    var s=peSess(), n=s.moves.length;
    h+='<div class="card" style="margin-bottom:12px"><div class="rlbl" style="margin-top:0">Session title</div>'
      +'<input value="'+peEsc(s.title)+'" oninput="peDayField(\'title\',this.value)" placeholder="e.g. Upper Push" style="margin-bottom:6px"/>'
      +'<div class="rlbl">Subtitle</div><input value="'+peEsc(s.sub)+'" oninput="peDayField(\'sub\',this.value)" placeholder="e.g. Chest · Shoulders · Triceps" style="margin-bottom:6px"/>'
      +'<div class="rlbl">Calorie day type</div><select onchange="peSetDayType(this.value)" style="width:100%;background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px">'
      +[['','Auto (training day)'],['active','Lift / training day'],['recovery','Active recovery'],['ride','Long cardio day'],['rest','Rest day']].map(function(o){ return '<option value="'+o[0]+'"'+((s.dayType||'')===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('')+'</select>'
      +'<button class="bs bfull" style="margin-top:10px" onclick="peToggleRest()">Make this a rest day</button></div>'
      +'<div class="te-section-hdr">Exercises ('+n+')</div>'
      +(n?s.moves.map(function(m,i){ return peMoveHtml(m,i,n); }).join(''):'<div style="color:#8b8b9c;font-size:12px;margin-bottom:10px">No exercises yet \u2014 add some below.</div>')
      +'<div class="te-section-hdr">Add Exercise</div><div class="card">'
      +'<button class="bs bfull" onclick="peAddBlank()" style="margin-bottom:10px">+ Blank Exercise</button>'
      +'<input id="pe-add-q" value="'+peEsc(PE_ADD_Q)+'" oninput="peAddSearch(this.value)" placeholder="Search gym ideas (e.g. chest, cable, squat)" style="margin-bottom:6px"/>'
      +'<div id="pe-add-list" style="max-height:320px;overflow-y:auto">'+peLibListHtml()+'</div></div>';
  }
  h+='<div class="te-section-hdr">Plan Options</div><div class="card" style="font-size:12px;color:#aaa;line-height:1.6">'
    +'<label style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span>Days not in this plan are rest days</span>'
    +'<input type="checkbox" '+(PE.replace===true?'checked ':'')+'onchange="PE.replace=this.checked" style="width:20px;height:20px;accent-color:#6fcf97"/></label>'
    +'<div style="color:#8b8b9c;font-size:11px;margin-top:4px">Off = empty days fall back to the app\u2019s built-in sessions.</div>'
    +'<button class="bs bfull" style="margin-top:10px" onclick="peExport()">\u2B07 Download this plan as JSON (backup)</button></div></div>';
  ov.innerHTML=h;
  ov.scrollTop=sy;
}
function peClean(){
  var o=JSON.parse(JSON.stringify(PE));
  PE_DAYS.forEach(function(d){ if(o[d] && (!Array.isArray(o[d].moves) || !o[d].moves.length)) delete o[d]; });
  // Drop muscle maps for exercises no longer in the plan.
  var ids={}; PE_DAYS.forEach(function(d){ if(o[d]) o[d].moves.forEach(function(m){ ids[m.id]=1; }); });
  for(var k in o.mv) if(!ids[k]) delete o.mv[k];
  return o;
}
function peExport(){
  try{
    var blob=new Blob([JSON.stringify(peClean(),null,2)],{type:'application/json'});
    var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='my-plan.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }catch(e){ toast('Could not export'); }
}
function peSave(){
  var o=peClean();
  var err=dsValidateCustomPlan(o);
  if(err){ alert('Can\u2019t save yet:\n\n'+err); return; }
  var noMus=[]; PE_DAYS.forEach(function(d){ if(o[d]) o[d].moves.forEach(function(m){ if(m.log==='setsreps' && !o.mv[m.id]) noMus.push(m.name); }); });
  if(noMus.length && !confirm(noMus.length+' exercise'+(noMus.length>1?'s have':' has')+' no muscles set, so '+(noMus.length>1?'they':'it')+' won\u2019t count on the Volume tab:\n\n'+noMus.slice(0,8).join('\n')+(noMus.length>8?'\n\u2026':'')+'\n\nSave anyway?')) return;
  try{ store.set('ds_custom_plan', JSON.stringify(o)); }catch(e){ ftCaught(e,'peSave'); alert('Could not save on this device.'); return; }
  dsPlanEditorClose(true);
  dsPlanStampAndPush(SHEETS_DEPLOYMENT ? 'Plan saved \u2014 syncing to Sheet\u2026' : 'Plan saved on this device \u2014 reloading\u2026');
}

// ── GYM EXERCISE LIBRARY ────────────────────────────────────────────────
// Commercial-gym ideas for the Custom Exercise Set builder. Shown first whenever
// an imported plan is active (someone training at a gym), and always searchable.
// A plan file may also carry its own "library": [ {move}, ... ] (same shape as
// plan moves, optional "mv":{Muscle:w}) which is listed ahead of these.
// ids are "lib-" prefixed so they never collide with plan ids.
function _gl(id,name,slot,target,equip,rx,sets,mv,cue){ return {id:'lib-'+id,name:name,slot:slot,target:target,equip:equip,rx:rx,cal:30,log:'setsreps',sets:sets,cue:cue,mv:mv}; }
var DS_GYM_LIBRARY=[
  _gl('smith-squat','Smith Machine Squat','Squat','Quads · Glutes','Smith machine','3×8–10',3,{Quads:1,Glutes:0.5},'Feet slightly forward of the bar so you sit straight down. Control the descent, drive through mid-foot.'),
  _gl('hack-squat','Hack Squat','Squat','Quads','Hack squat machine','3×8–12',3,{Quads:1,Glutes:0.5},'Back flat on the pad, go as deep as you can keep your hips down. Quad-dominant and easy on the low back.'),
  _gl('goblet-squat','Goblet Squat','Squat','Quads · Glutes','Dumbbell','3×10–12',3,{Quads:1,Glutes:0.5,Core:0.5},'Hold the bell at the chest, elbows inside the knees at the bottom. Great warm-up or finisher.'),
  _gl('bss','Bulgarian Split Squat','Lunge','Quads · Glutes','Dumbbells + bench','3×8–10/leg',3,{Quads:1,Glutes:1},'Rear foot laces-down on the bench. Slight forward lean biases glutes; upright biases quads.'),
  _gl('walk-lunge','Walking Lunge','Lunge','Quads · Glutes','Dumbbells','3×10/leg',3,{Quads:1,Glutes:1},'Long stride, back knee kisses the floor, push through the front heel.'),
  _gl('leg-ext','Leg Extension','Knee Extension','Quads','Leg extension machine','3×12–15',3,{Quads:1},'Pause 1 sec at the top, lower for 3. Adjust the pad so the knee lines up with the machine pivot.'),
  _gl('lying-curl','Lying Leg Curl','Knee Flexion','Hamstrings','Leg curl machine','3×10–12',3,{Hamstrings:1},'Hips pinned to the pad. Full stretch at the bottom, squeeze at the top.'),
  _gl('seated-curl','Seated Leg Curl','Knee Flexion','Hamstrings','Seated curl machine','3×10–12',3,{Hamstrings:1},'Lean the torso forward slightly for a deeper hamstring stretch — the best-researched curl variant for growth.'),
  _gl('db-rdl','Dumbbell Romanian Deadlift','Hinge','Hamstrings · Glutes','Dumbbells','3×8–10',3,{Hamstrings:1,Glutes:0.5,Back:0.5},'Soft knees, hips back, bells track down the thighs. Stop when the hips stop moving back.'),
  _gl('trap-dl','Trap Bar Deadlift','Hinge','Glutes · Quads · Back','Trap bar','3×5–6',3,{Glutes:1,Quads:0.5,Hamstrings:0.5,Back:0.5},'Handles at the sides keep the load centered — friendlier on the low back than a straight bar.'),
  _gl('hip-thrust','Barbell Hip Thrust','Hip Extension','Glutes','Barbell + bench (or machine)','3×8–12',3,{Glutes:1,Hamstrings:0.5},'Upper back on the bench, chin tucked, ribs down. Full lockout with a 1-sec squeeze.'),
  _gl('back-ext','45° Back Extension','Hinge','Glutes · Hamstrings · Low Back','Back extension bench','3×12–15',3,{Glutes:1,Hamstrings:0.5},'Round slightly and squeeze glutes to bias glutes; flat back to bias spinal erectors.'),
  _gl('cable-kickback','Cable Glute Kickback','Hip Extension','Glutes','Cable + ankle strap','3×12–15/leg',3,{Glutes:1},'Slight forward lean, kick back and slightly out. No low-back arch.'),
  _gl('abductor','Hip Abduction Machine','Hip Abduction','Glute Med','Abduction machine','3×15–20',3,{Glutes:0.5},'Lean forward a touch to hit upper glutes. Controlled — no slamming the stack.'),
  _gl('standing-calf','Standing Calf Raise','Calves','Calves','Calf machine / Smith','4×10–15',4,{Calves:1},'Full stretch at the bottom with a 2-sec pause, then all the way up on the big toe.'),
  _gl('seated-calf','Seated Calf Raise','Calves','Calves (soleus)','Seated calf machine','3×12–20',3,{Calves:1},'Bent knee shifts work to the soleus. Deep stretch every rep.'),
  _gl('db-bench','Dumbbell Bench Press','Horizontal Push','Chest · Triceps','Dumbbells + bench','3×8–10',3,{Chest:1,Triceps:0.5,Shoulders:0.5},'Deeper stretch than a barbell and easier on the shoulders. Elbows ~45°.'),
  _gl('incline-db','Incline Dumbbell Press','Incline Push','Upper Chest','Dumbbells + incline bench','3×8–10',3,{Chest:1,Shoulders:0.5,Triceps:0.5},'Bench at 30°. Press up and slightly in.'),
  _gl('machine-chest','Machine Chest Press','Horizontal Push','Chest','Chest press machine','3×10–12',3,{Chest:1,Triceps:0.5},'Handles at mid-chest height. Easy to push close to failure safely without a spotter.'),
  _gl('cable-fly','Cable Fly (Mid or Low-to-High)','Chest Fly','Chest','Cable crossover','3×12–15',3,{Chest:1},'Soft elbows locked in place, hug a tree. Big stretch, controlled squeeze.'),
  _gl('pec-deck','Pec Deck','Chest Fly','Chest','Pec deck machine','3×12–15',3,{Chest:1},'Shoulders down and back; stop when hands meet.'),
  _gl('dips','Assisted / Weighted Dips','Vertical Push','Chest · Triceps','Dip station / assisted machine','3×8–12',3,{Chest:1,Triceps:1},'Slight forward lean for chest. Stop at a comfortable depth if the shoulders complain.'),
  _gl('db-ohp','Seated Dumbbell Shoulder Press','Vertical Push','Shoulders · Triceps','Dumbbells + upright bench','3×8–10',3,{Shoulders:1,Triceps:0.5},'Elbows slightly forward of the body, press to just short of lockout.'),
  _gl('machine-ohp','Machine Shoulder Press','Vertical Push','Shoulders','Shoulder press machine','3×10–12',3,{Shoulders:1,Triceps:0.5},'Stable, easy to take close to failure.'),
  _gl('cable-lateral','Cable Lateral Raise','Lateral Raise','Side Delts','Cable + D-handle','3×12–15/arm',3,{Shoulders:1},'Cable behind the body for tension at the bottom. Lead with the elbow.'),
  _gl('machine-lateral','Machine Lateral Raise','Lateral Raise','Side Delts','Lateral raise machine','3×12–15',3,{Shoulders:1},'Pads on the outside of the elbows, raise to shoulder height.'),
  _gl('rev-pec','Reverse Pec Deck','Rear Delt','Rear Delts','Pec deck (reverse)','3×15–20',3,{'Rear Delts':1,Back:0.5},'Arms nearly straight, sweep wide and back. Light and strict.'),
  _gl('face-pull','Cable Face Pull','Rear Delt','Rear Delts · Rotator Cuff','Cable + rope','3×15–20',3,{'Rear Delts':1,Back:0.5},'Pull to the forehead, thumbs back, finish in a double-biceps pose. Shoulder-health staple.'),
  _gl('pulldown','Lat Pulldown','Vertical Pull','Lats · Biceps','Lat pulldown','3×8–12',3,{Back:1,Biceps:0.5},'Slight lean back, pull elbows down to the ribs. Full stretch overhead each rep.'),
  _gl('assist-pullup','Assisted Pull-Up','Vertical Pull','Lats · Biceps','Assisted pull-up machine','3×6–10',3,{Back:1,Biceps:0.5},'Reduce assistance over time — the long-term goal is bodyweight reps.'),
  _gl('sa-pulldown','Single-Arm Cable Pulldown','Vertical Pull','Lats','Cable + D-handle','3×10–12/arm',3,{Back:1,Biceps:0.5},'Kneel or sit, pull the elbow toward the hip for a strong lat contraction.'),
  _gl('db-row','One-Arm Dumbbell Row','Horizontal Pull','Lats · Mid Back','Dumbbell + bench','3×8–12/arm',3,{Back:1,Biceps:0.5,'Rear Delts':0.5},'Row toward the hip, not the chest. Let the shoulder blade stretch forward at the bottom.'),
  _gl('csr','Chest-Supported T-Bar / Machine Row','Horizontal Pull','Mid Back','T-bar or row machine','3×8–12',3,{Back:1,'Rear Delts':0.5,Biceps:0.5},'Chest on the pad removes low-back load so you can push the back hard.'),
  _gl('straight-arm','Straight-Arm Cable Pulldown','Lat Isolation','Lats','Cable + rope or bar','3×12–15',3,{Back:1},'Hinge slightly, arms long, sweep the hands to the thighs.'),
  _gl('shrug','Dumbbell Shrug','Traps','Upper Traps','Dumbbells','3×12–15',3,{Back:0.5},'Straight up toward the ears, 1-sec hold. No rolling.'),
  _gl('cable-curl','Cable Curl','Elbow Flexion','Biceps','Cable + bar','3×10–12',3,{Biceps:1,Forearms:0.5},'Elbows pinned at the sides; constant tension top to bottom.'),
  _gl('incline-curl','Incline Dumbbell Curl','Elbow Flexion','Biceps (long head)','Dumbbells + incline bench','3×10–12',3,{Biceps:1},'Arms hang behind the body for a big stretch. Slow negatives.'),
  _gl('preacher','Preacher Curl (Machine or EZ-Bar)','Elbow Flexion','Biceps','Preacher bench','3×10–12',3,{Biceps:1},'Lower all the way down under control — the bottom half does the most work.'),
  _gl('hammer','Hammer Curl','Elbow Flexion','Brachialis · Forearms','Dumbbells','3×10–12',3,{Biceps:1,Forearms:1},'Neutral grip, no swinging.'),
  _gl('pushdown','Cable Triceps Pushdown','Elbow Extension','Triceps','Cable + rope or bar','3×10–15',3,{Triceps:1},'Elbows fixed at the sides, spread the rope at the bottom.'),
  _gl('oh-ext','Overhead Cable Triceps Extension','Elbow Extension','Triceps (long head)','Cable + rope','3×10–12',3,{Triceps:1},'Face away from the stack, elbows by the ears. The stretch is the point.'),
  _gl('skull','EZ-Bar Skull Crusher','Elbow Extension','Triceps','EZ bar + bench','3×8–12',3,{Triceps:1},'Lower behind the head, not to the forehead, for more long-head stretch.'),
  _gl('cable-crunch','Kneeling Cable Crunch','Core Flexion','Abs','Cable + rope','3×12–15',3,{Core:1},'Hips stay still; curl the ribs toward the pelvis.'),
  _gl('hanging-kr','Hanging Knee / Leg Raise','Core Flexion','Abs · Hip Flexors','Pull-up bar or captain\'s chair','3×10–15',3,{Core:1},'Tilt the pelvis up at the top; no swinging.'),
  _gl('pallof','Cable Pallof Press','Anti-Rotation','Core · Obliques','Cable + D-handle','3×10/side',3,{Core:1},'Press out and hold 2 sec. Resist the pull — nothing should rotate.'),
  _gl('ab-wheel','Ab Wheel Rollout','Anti-Extension','Core','Ab wheel','3×8–12',3,{Core:1},'Ribs down, glutes tight. Roll only as far as you can without the low back sagging.'),
  _gl('farmer','Farmer\u2019s Carry','Carry','Grip · Core · Traps','Heavy dumbbells','3×40 m',3,{Forearms:1,Core:0.5,Back:0.5},'Tall posture, short quick steps. Great conditioning finisher.')
];
DS_GYM_LIBRARY.forEach(function(m){ m.lib=true; });
function dsPlanLibrary(){
  var raw=dsCustomPlanRaw(); if(!raw) return [];
  try{ var o=JSON.parse(raw); if(!Array.isArray(o.library)) return [];
    return o.library.filter(function(m){ return m&&m.id&&m.name; }).map(function(m){
      var c={}; for(var k in m) c[k]=m[k];
      if(!c.log) c.log='setsreps'; if(c.log==='setsreps'&&!(c.sets>0)) c.sets=3; if(!c.rx) c.rx=(c.sets||3)+' sets';
      c.lib=true; return c; });
  }catch(e){ ftCaught(e,'dsPlanLibrary'); return []; }
}
// Register library muscle maps so custom-set picks count on the Volume tab.
function dsRegisterLibraryMV(list){
  list.forEach(function(m){ if(m.mv && !DS_MV[m.id]) DS_MV[m.id]=m.mv; });
}

// ── CUSTOM SET (user-built, day-assigned) ───────────────────────────────
function dsMasterPool(){
  var pool=[]; var seen={};
  var groups=[];
  DS_ORDER.forEach(function(d){ groups.push(DS_SESSIONS[d].moves); });
  if(DS_RESERVE_MOVES.length) groups.push(DS_RESERVE_MOVES);
  if(!dsExtrasHidden()) groups.push(DS_MORNING.moves,DS_PRE.moves,DS_MOBILITY.moves,DS_PULLUP.moves);
  var libs=dsPlanLibrary().concat(DS_GYM_LIBRARY);
  dsRegisterLibraryMV(libs);
  // v348: gym ideas always lead the picker (plan-supplied library first, then the built-in gym list).
  groups.unshift(libs);
  groups.forEach(function(arr){
    arr.forEach(function(m){ if(m && m.id && !seen[m.id]){ seen[m.id]=1; pool.push(m); } });
  });
  return pool;
}
function dsMasterLookup(id){ var p=dsMasterPool(); for(var i=0;i<p.length;i++){ if(p[i].id===id) return p[i]; } return null; }
var DS_CUSTOM={}; try{ DS_CUSTOM=JSON.parse(store.get("ds_custom")||"{}"); }catch(e){ ftCaught(e,'startup'); DS_CUSTOM={}; }
function dsCustomSave(){ try{ store.set("ds_custom", JSON.stringify(DS_CUSTOM)); }catch(e){ftCaught(e,'dsCustomSave');} try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsCustomSave');} }
var DS_USERMOVES={}; try{ DS_USERMOVES=JSON.parse(store.get("ds_usermoves")||"{}"); }catch(e){ ftCaught(e,'startup'); DS_USERMOVES={}; }
function dsUserMovesSave(){ try{ store.set("ds_usermoves", JSON.stringify(DS_USERMOVES)); }catch(e){ftCaught(e,'dsUserMovesSave');} dsQueueConfigPush(); }
function dsAddUserMove(dayKey,def){
  var id="user_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  var item={id:id,name:def.name,target:def.target||"",equip:def.equip||"",rx:def.rx||"",cal:def.cal||20,log:"setsreps",sets:def.sets||3,userMove:true};
  DS_USERMOVES[dayKey]=DS_USERMOVES[dayKey]||[];
  DS_USERMOVES[dayKey].push(item);
  dsUserMovesSave();
  return id;
}
function dsDeleteUserMove(dayKey,id){
  if(!DS_USERMOVES[dayKey])return;
  DS_USERMOVES[dayKey]=DS_USERMOVES[dayKey].filter(function(m){return m.id!==id;});
  if(!DS_USERMOVES[dayKey].length) delete DS_USERMOVES[dayKey];
  dsUserMovesSave();
  try{ dsUnlog(id); }catch(e){ftCaught(e,'dsDeleteUserMove');}
  renderAll();
}
function dsCustomMoves(dayKey){
  if(dsLayoutOn(dayKey)) return [];
  if(dsOneDayOn() && dayKey===dsSessionKey(activeDate)) return [];
  var ids=DS_CUSTOM[dayKey]||[];
  return ids.map(function(id){ return dsMasterLookup(id); }).filter(Boolean);
}
function dsUserCustomMoves(dayKey){ return (DS_USERMOVES[dayKey]||[]).slice(); }
var DS_USERADD_OPEN=false;
function dsUserAddToggle(){ DS_USERADD_OPEN=!DS_USERADD_OPEN; dsRender(); }
function dsUserAddSubmit(){
  var n=(document.getElementById('ua-name')||{}).value||''; n=n.trim();
  if(!n){ var el=document.getElementById('ua-name'); if(el)el.focus(); return; }
  var target=(document.getElementById('ua-target')||{}).value||'';
  var equip=(document.getElementById('ua-equip')||{}).value||'';
  var sets=parseInt((document.getElementById('ua-sets')||{}).value,10)||3;
  var reps=(document.getElementById('ua-reps')||{}).value||'';
  var cal=parseInt((document.getElementById('ua-cal')||{}).value,10)||20;
  var sk=dsSessionKey(activeDate);
  dsAddUserMove(sk,{name:n,target:target,equip:equip,rx:(reps?(sets+'\u00d7'+reps):(sets+' sets')),cal:cal,sets:sets});
  DS_USERADD_OPEN=false;
  renderAll();
}

// ── CUSTOM SET BUILDER ───────────────────────────────────────────────────
var DS_CUSTOM_DAYS={}; // working selection of days while builder is open: {mon:true, wed:true, ...}
var DS_CUSTOM_PICK=[]; // working ordered list of move ids while builder is open

var DS_CUSTOM_MODE='persist';
function dsCustomSetMode(m){
  DS_CUSTOM_MODE=m;
  var t=m==='today';
  var q=function(id){ return document.getElementById(id); };
  if(q('ds-custom-title')) q('ds-custom-title').textContent=t?'\u26a1 Today\u2019s Workout':'\ud83c\udfcb\ufe0f Custom Set';
  if(q('ds-custom-days-card')) q('ds-custom-days-card').style.display=(t||m==='layout')?'none':'';
  if(q('ds-custom-today-tools')) q('ds-custom-today-tools').style.display=t?'':'none';
  if(q('ds-oneday-preset')) q('ds-oneday-preset').style.display=(t&&!dsGuestMode())?'':'none';
}
function dsOneDayOpen(){
  DS_CUSTOM_PICK=(DS_ONEDAY && DS_ONEDAY.date===todayKey() && DS_ONEDAY.ids)?DS_ONEDAY.ids.slice():[];
  DS_CUSTOM_PICK_ORIGINAL=null; DS_CUSTOM_DAYS={};
  dsCustomSetMode('today');
  document.getElementById("ds-custom-search").value="";
  dsCustomRenderSelected();
  dsCustomRenderLibrary();
  document.getElementById("ds-custom-overlay").style.display="flex";
  document.getElementById("ds-custom-overlay").scrollTop=0;
}
function dsCustomOpen(){
  dsCustomSetMode('persist');
  var sk=dsSessionKey(activeDate);
  DS_CUSTOM_PICK=(DS_CUSTOM[sk]||[]).slice();
  DS_CUSTOM_PICK_ORIGINAL=DS_CUSTOM_PICK.slice();
  DS_CUSTOM_DAYS={};
  if(DS_CUSTOM_PICK.length){
    // Pre-check every day that currently holds this exact same set, not just the day we opened from.
    DS_ORDER.forEach(function(d){
      if(DS_CUSTOM[d] && arraysEqualDS(DS_CUSTOM[d], DS_CUSTOM_PICK)) DS_CUSTOM_DAYS[d]=true;
    });
  }
  document.getElementById("ds-custom-search").value="";
  dsCustomRenderDayPicker();
  dsCustomRenderSelected();
  dsCustomRenderLibrary();
  document.getElementById("ds-custom-overlay").style.display="flex";
  document.getElementById("ds-custom-overlay").scrollTop=0;
}
// v348: one-tap entry from the Today tab. Opens the same picker with this day already
// ticked, so closing it saves straight onto the day you're looking at.
function dsAddFromLibrary(){
  if(dsOneDayOn()){ dsOneDayOpen(); return; }
  var sk=dsSessionKey(activeDate);
  dsCustomOpen();
  if(!DS_CUSTOM_PICK.length){ DS_CUSTOM_DAYS={}; DS_CUSTOM_DAYS[sk]=true; dsCustomRenderDayPicker(); }
  else if(!DS_CUSTOM_DAYS[sk]){ DS_CUSTOM_DAYS[sk]=true; dsCustomRenderDayPicker(); }
  var t=document.getElementById('ds-custom-title'); if(t) t.textContent='➕ Add to '+DS_DAYLABEL[sk];
  var ov=document.getElementById('ds-custom-overlay'), lib=document.getElementById('ds-custom-library');
  if(ov&&lib&&DS_CUSTOM_PICK.length){ setTimeout(function(){ try{ ov.scrollTop=Math.max(0,lib.getBoundingClientRect().top+ov.scrollTop-90); }catch(e){} },30); }
}
function dsCustomClose(){
  if(DS_CUSTOM_MODE==='layout'){ dsLayoutCommitPick(); dsCustomSetMode('persist'); document.getElementById("ds-custom-overlay").style.display="none"; dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsCustomClose');} return; }
  if(DS_CUSTOM_MODE==='today'){ dsOneDaySave(DS_CUSTOM_PICK); DS_CUSTOM_MODE='persist'; dsCustomSetMode('persist'); document.getElementById("ds-custom-overlay").style.display="none"; dsRender(); try{ renderAll(); }catch(e){ftCaught(e,'dsCustomClose');} return; }
  dsCustomCommit();
  document.getElementById("ds-custom-overlay").style.display="none";
  dsRender();
}

// FRUIT_TIPS lives in data-food.js
function fruitTipOfDay(){
  var doy=Math.floor((Date.now()-new Date(new Date().getFullYear(),0,0))/864e5);
  return FRUIT_TIPS[doy % FRUIT_TIPS.length];
}
function renderFruitGuide(targetId){
  var el=document.getElementById(targetId||"meals-fruit-guide"); if(!el) return;
  var t=fruitTipOfDay();
  el.innerHTML='<div class="card-title" style="margin-bottom:8px">'+t.emoji+' Fruit Tip of the Day</div>'+
    '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-bottom:10px"><strong style="color:#f0f0f0">'+t.name+':</strong> '+t.tip+'</div>'+
    '<details><summary style="font-size:11px;color:#6fcf97;cursor:pointer;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">See all fruit picks</summary>'+
    '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">'+
    FRUIT_TIPS.map(function(f){return '<div style="font-size:11px;color:#9a9d8c;line-height:1.4">'+f.emoji+' <strong style="color:#ccc">'+f.name+':</strong> '+f.tip+'</div>';}).join("")+
    '</div></details>';
}
// VEG_TIPS lives in data-food.js
function vegTipOfDay(){
  var doy=Math.floor((Date.now()-new Date(new Date().getFullYear(),0,0))/864e5);
  return VEG_TIPS[doy % VEG_TIPS.length];
}
function renderVegGuide(targetId){
  var el=document.getElementById(targetId||"meals-veg-guide"); if(!el) return;
  var t=vegTipOfDay();
  el.innerHTML='<div class="card-title" style="margin-bottom:8px">'+t.emoji+' Vegetable Tip of the Day</div>'+
    '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-bottom:10px"><strong style="color:#f0f0f0">'+t.name+':</strong> '+t.tip+'</div>'+
    '<details><summary style="font-size:11px;color:#6fcf97;cursor:pointer;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">See all vegetable picks</summary>'+
    '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">'+
    VEG_TIPS.map(function(f){return '<div style="font-size:11px;color:#9a9d8c;line-height:1.4">'+f.emoji+' <strong style="color:#ccc">'+f.name+':</strong> '+f.tip+'</div>';}).join("")+
    '</div></details>';
}
// NUT_TIPS lives in data-food.js
function nutTipOfDay(){
  var doy=Math.floor((Date.now()-new Date(new Date().getFullYear(),0,0))/864e5);
  return NUT_TIPS[doy % NUT_TIPS.length];
}
function renderNutGuide(targetId){
  var el=document.getElementById(targetId||"meals-nut-guide"); if(!el) return;
  var t=nutTipOfDay();
  el.innerHTML='<div class="card-title" style="margin-bottom:8px">'+t.emoji+' Nut Tip of the Day</div>'+
    '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-bottom:10px"><strong style="color:#f0f0f0">'+t.name+':</strong> '+t.tip+'</div>'+
    '<details><summary style="font-size:11px;color:#6fcf97;cursor:pointer;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">See all nut picks</summary>'+
    '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">'+
    NUT_TIPS.map(function(f){return '<div style="font-size:11px;color:#9a9d8c;line-height:1.4">'+f.emoji+' <strong style="color:#ccc">'+f.name+':</strong> '+f.tip+'</div>';}).join("")+
    '</div></details>';
}
// MYTH_TIPS lives in data-food.js
// kind "fitness" = training and body-composition myths (Learn tab); anything else = nutrition myths (Food tab).
function mythsOfKind(kind){
  return MYTH_TIPS.filter(function(m){ return (m.kind==="fitness")===(kind==="fitness"); });
}
function mythTipOfDay(kind){
  var list=mythsOfKind(kind);
  var doy=Math.floor((Date.now()-new Date(new Date().getFullYear(),0,0))/864e5);
  return list[doy % list.length];
}
function renderMythGuide(targetId,kind){
  var fit=(kind==="fitness");
  var el=document.getElementById(targetId||(fit?"meals-fitness-myth-guide":"meals-myth-guide")); if(!el) return;
  var t=mythTipOfDay(kind);
  el.innerHTML='<div class="card-title" style="margin-bottom:8px">'+t.emoji+' '+(fit?"Fitness":"Nutrition")+' Myth of the Day</div>'+
    '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-bottom:10px"><strong style="color:#f0f0f0">'+t.name+':</strong> '+t.tip+'</div>'+
    '<details><summary style="font-size:11px;color:#6fcf97;cursor:pointer;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">See all '+(fit?"fitness":"nutrition")+' myths</summary>'+
    '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">'+
    mythsOfKind(kind).map(function(f){return '<div style="font-size:11px;color:#9a9d8c;line-height:1.4">'+f.emoji+' <strong style="color:#ccc">'+f.name+':</strong> '+f.tip+'</div>';}).join("")+
    '</div></details>';
}
// Info tab sections: collapsed by default, open/closed state remembered per section.
function infoSecInit(){
  var st={}; try{ st=JSON.parse(store.get("info_sec_open")||"{}")||{}; }catch(e){ ftCaught(e,'infoSecInit'); st={}; }
  document.querySelectorAll('#panel-meals details.info-sec, #panel-food details.info-sec').forEach(function(d){
    var k=d.getAttribute('data-sec');
    if(!d._infoBound){
      d.open=(k in st)?!!st[k]:d.hasAttribute('data-default-open');
      d.addEventListener('toggle',function(){
        var cur={}; try{ cur=JSON.parse(store.get("info_sec_open")||"{}")||{}; }catch(e){ ftCaught(e,'infoSecInit'); cur={}; }
        cur[k]=d.open; try{ store.set("info_sec_open",JSON.stringify(cur)); }catch(e){ftCaught(e,'infoSecInit');}
      });
      d._infoBound=true;
    }
  });
}
// WOW_POINTS lives in data-food.js
function renderWowGuide(targetId){
  var el=document.getElementById(targetId||"meals-wow-guide"); if(!el) return;
  function rows(a,c){ return a.map(function(x){return '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:6px"><strong style="color:'+c+'">'+x.n+':</strong> '+x.t+'</div>';}).join(""); }
  el.innerHTML =
    '<div class="card" style="border-left:4px solid #6fcf97">'+
      '<div class="card-title">Word of Wisdom <span style="font-size:11px;color:#888;font-weight:400">— D&amp;C 89</span></div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:4px">A health code from the Church of Jesus Christ of Latter-day Saints. Every meal idea, drink suggestion, and grocery item in this app is built to fit it.</div>'+
    '</div>'+
    '<div class="card" style="margin-top:10px;border-left:4px solid #f87171"><div class="card-title">What to avoid</div>'+rows(WOW_POINTS.avoid,"#f87171")+'</div>'+
    '<div class="card" style="margin-top:10px;border-left:4px solid #4ade80"><div class="card-title">What to embrace</div>'+rows(WOW_POINTS.embrace,"#4ade80")+'</div>'+
    '<div class="card" style="margin-top:10px;border-left:4px solid #fbbf24"><div class="card-title">How this fits your plan</div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:6px">Your ~170g protein target does not require heavy meat. Spreading it across eggs, Greek yogurt, cottage cheese, milk, beans, lentils, tofu, tuna, and tilapia, with chicken or lean beef at one or two meals, keeps you inside the guidance. Use the <b>meat-light</b> filter under Meal Ideas to see options with no poultry, beef, pork, or deli meat.</div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:6px">The scripture also mentions eating meat more in winter or in times of cold. Some members follow that more closely than others, so how you apply it in colder months is up to you.</div>'+
    '</div>'+
    '<div class="card" style="margin-top:10px;border-left:4px solid #6fcf97"><div class="card-title">Drinks that fit</div>'+
      '<div style="margin-top:6px;display:flex;flex-direction:column;gap:5px">'+WOW_POINTS.drinks.map(function(d){return '<div style="font-size:12px;color:#9a9d8c;line-height:1.4">• '+d+'</div>';}).join("")+'</div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:8px">The Church names coffee and tea specifically and does not list other caffeine sources, so whether to use caffeine from elsewhere (and before training) is a personal decision. See the Caffeine card under Supplements.</div>'+
    '</div>'+
    '<div class="card" style="margin-top:10px;border-left:4px solid #a78bfa"><div class="card-title">The promised blessings</div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:6px">D&amp;C 89:18–21 promises health, strength, wisdom, hidden treasures of knowledge, the ability to run and not be weary, and to walk and not faint. That lines up neatly with your run-walk progression and daily step goal.</div>'+
    '</div>';
}

// GROCERY_LIST lives in data-food.js
function grState(){ try{ return JSON.parse(store.get("ft_grocery_checked")||"{}")||{}; }catch(e){ ftCaught(e,'grState'); return {}; } }
function grCustom(){ try{ return JSON.parse(store.get("ft_grocery_custom")||"[]")||[]; }catch(e){ ftCaught(e,'grCustom'); return []; } }
function grKey(n){ return encodeURIComponent(n).replace(/'/g,"%27"); }
function grToggle(k){
  var st=grState(); if(st[k]) delete st[k]; else st[k]=1;
  try{ store.set("ft_grocery_checked", JSON.stringify(st)); }catch(e){ftCaught(e,'grToggle');}
  renderGrocery();
}
function grClear(){ try{ store.set("ft_grocery_checked","{}"); }catch(e){ftCaught(e,'grClear');} renderGrocery(); }
function grAdd(){
  var inp=document.getElementById("gr-add-input"); if(!inp) return;
  var v=(inp.value||"").trim().replace(/[<>&]/g,""); if(!v) return;
  var c=grCustom(); if(c.indexOf(v)<0) c.push(v);
  try{ store.set("ft_grocery_custom", JSON.stringify(c)); }catch(e){ftCaught(e,'grAdd');}
  renderGrocery();
}
function grRemoveCustom(k){
  var n=decodeURIComponent(k), c=grCustom().filter(function(x){return x!==n;});
  try{ store.set("ft_grocery_custom", JSON.stringify(c)); }catch(e){ftCaught(e,'grRemoveCustom');}
  var st=grState(); delete st[k]; try{ store.set("ft_grocery_checked", JSON.stringify(st)); }catch(e){ftCaught(e,'grRemoveCustom');}
  renderGrocery();
}
function grCopy(){
  var st=grState(), out=[];
  GROCERY_LIST.forEach(function(g){
    var need=g.items.filter(function(n){return !st[grKey(n)];});
    if(need.length) out.push(g.cat.replace(/&amp;/g,"&")+"\n"+need.map(function(n){return "- "+n.replace(/&amp;/g,"&");}).join("\n"));
  });
  var cu=grCustom().filter(function(n){return !st[grKey(n)];});
  if(cu.length) out.push("Added\n"+cu.map(function(n){return "- "+n;}).join("\n"));
  var txt=out.join("\n\n");
  try{ navigator.clipboard.writeText(txt); }catch(e){}
  var b=document.getElementById("gr-copy-btn"); if(b){ b.textContent="Copied"; setTimeout(function(){ b.textContent="Copy unchecked"; },1500); }
}
function renderGrocery(targetId){
  var el=document.getElementById(targetId||"meals-grocery"); if(!el) return;
  var st=grState(), total=0, done=0;
  function row(n,k,custom){
    total++; var on=!!st[k]; if(on) done++;
    return '<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid #ffffff0d">'+
      '<button onclick="grToggle(\''+k+'\')" aria-label="Toggle" style="width:22px;height:22px;flex-shrink:0;border-radius:6px;border:1.5px solid '+(on?"#4ade80":"#555")+';background:'+(on?"#4ade8033":"transparent")+';color:#4ade80;font-size:14px;line-height:1;cursor:pointer">'+(on?"✓":"")+'</button>'+
      '<span style="flex:1;font-size:13px;color:'+(on?"#666":"#d8d8d0")+';'+(on?"text-decoration:line-through;":"")+'">'+n+'</span>'+
      (custom?'<button onclick="grRemoveCustom(\''+k+'\')" aria-label="Remove" style="background:transparent;border:none;color:#888;font-size:16px;cursor:pointer">×</button>':'')+
    '</div>';
  }
  var body=GROCERY_LIST.map(function(g){
    return '<div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9d8c;margin:14px 0 2px">'+g.cat+'</div>'+
      g.items.map(function(n){ return row(n,grKey(n),false); }).join("");
  }).join("");
  var cu=grCustom();
  if(cu.length) body += '<div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9d8c;margin:14px 0 2px">Added by you</div>'+cu.map(function(n){ return row(n,grKey(n),true); }).join("");
  el.innerHTML =
    '<div class="card">'+
      '<div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-bottom:10px">Weekly staples for a family of five that fit the Word of Wisdom and your meal ideas. Check items off as you shop; your checks stay on this device.</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px">'+
        '<span class="tag" style="background:#4ade8016;color:#4ade80;border:1px solid #4ade8040">'+done+' / '+total+' checked</span>'+
        '<button class="bs" id="gr-copy-btn" onclick="grCopy()">Copy unchecked</button>'+
        '<button class="bs" onclick="grClear()">Clear checks</button>'+
      '</div>'+
      body+
      '<div style="display:flex;gap:8px;margin-top:14px"><input id="gr-add-input" placeholder="Add an item" style="flex:1" onkeydown="if(event.key===\'Enter\')grAdd()"/><button class="bs" onclick="grAdd()">Add</button></div>'+
    '</div>';
}
// ── RECIPE LIBRARY (v440) ───────────────────────────────────────────────
// From the COARD "Insulin-Reducing Cookbook" binder. Shared with every user
// (not owner-only). Macros are the binder's own estimates per serving; carbs
// given as a range are stored as the midpoint for logging. Fiber isn't listed
// in the binder; v461 adds estimates (r.fiber). Chia/yogurt recipes (r.net)
// list net carbs, so their logged carbs are net + fiber. v461 also adds
// "Fiber add" / fat / starch items to David's portions (r.me) so base days
// land ~1,930–2,260 kcal and 37–53 g fiber, and swaps turkey/salmon/shrimp
// out of family meals in the rotation.
var RL_CATS=[["breakfast","Breakfast"],["sweet","Sweet Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snacks & Treats"],["prep","Make-Ahead & Prep"]];
// RL_TIPS, RL_DATA live in data-food.js
var MP_TOPUPS=[{"id":"t1","name":"Almonds","note":"1 oz (28 g)","cal":162,"protein":6,"carbs":6,"fat":14,"fiber":4},{"id":"t2","name":"Peanut butter + celery","note":"1 Tbsp (16 g) PB, 2 celery sticks","cal":107,"protein":5,"carbs":6,"fat":8,"fiber":2},{"id":"t3","name":"Avocado","note":"1/3 avocado (50 g), salt and lemon","cal":80,"protein":1,"carbs":4,"fat":7,"fiber":3},{"id":"t4","name":"Cheese + cucumber","note":"1 oz (28 g) cheese, a cucumber","cal":128,"protein":7,"carbs":4,"fat":9,"fiber":0},{"id":"t5","name":"Berries & cream","note":"1/2 cup berries + 2 Tbsp heavy cream, whipped","cal":145,"protein":1,"carbs":12,"fat":11,"fiber":2}];
// v569: 4-week rotation (was 2). Built so no recipe repeats inside a week or on back-to-back days, repeats are spaced at
// least a week apart (10+ days for dinners), weekend lunches are family-size recipes, breakfast-for-dinner shows up at most
// once per two weeks and never on an egg-breakfast day, and each day lands near 2,080 kcal / 185+ g protein / 37+ g fiber
// before trims. Cycle starts Mon 2026-12-21 (MP_ANCHOR).
var MP_ROTATION=[[["rb3","l2","ns1","d13"],["nb2","l4","rs3","rd8"],["rs4","rl3","rn2","d10"],["rs1","m40","m32","m2"],["b2","rl1","m18","d11"],["rb7","nl1","rn3","rd6"],["rb5","rl4","rn6","d3"]],[["rs6","l1","m29","rd1"],["rs2","nl2","rs3","nd1"],["rs7","m22","rn1","d8"],["rb4","rl3","m30","rd4"],["rb6","rl10","rn2","rd9"],["nb1","rl11","s1","d4"],["rb3","rl4","rn6","w8"]],[["rb5","rl8","m46","d12"],["m36","l3","m31","m27"],["rs5","m41","rs3","rd5"],["rb1","rl5","m15","rd8"],["rs1","m1d","m14","rd7"],["rs6","w3","m16","m26"],["rb4","rl6","rn2","d7"]],[["rb6","rl11","rn1","m8"],["rb2","m1e","m45","m5"],["w9","rl7","w11","m24"],["b1","rl2","rn3","rd2"],["rs7","rl9","w12","nd2"],["m39","l5","s4","m12"],["rs6","rl6","ns2","m9"]]];
// Dinners that are breakfast-for-dinner; the rotation holds one per two weeks.
var MP_BFD={d13:1,d6:1};
// item text -> [rank, cal, protein, carbs, fat, fiber]  (removing the item)
var MP_TRIMS={
"Healthy-fat add: 1/3 avocado (50 g)":[1,80,1,4,7,3],
"Healthy-fat add: 1/2 oz (14 g) almonds":[1,81,3,3,7,2],
"1/3 avocado (50 g)":[1,80,1,4,7,3],
"1/4 avocado (35 g)":[1,56,1,3,5,2],
"1/4 avocado (30 g)":[1,48,1,3,4,2],
"1 Tbsp (10 g) chopped walnuts":[1,65,2,1,7,1],
"1 Tbsp (10 g) walnuts":[1,65,2,1,7,1],
"1/2 oz (14 g) almonds":[1,81,3,3,7,2],
"1 Tbsp (16 g) peanut butter":[1,94,4,3,8,1],
"Crunch: 1 Tbsp (10 g) pumpkin seeds + 1 tsp (3 g) coconut":[1,77,3,1,7,1],
"1 oz (28 g) cheese":[1,114,7,0,9,0],
"3/4 oz (21 g) cheese":[1,85,5,0,7,0],
"3/4 oz (21 g) cheddar":[1,85,5,0,7,0],
"3/4 oz (20 g) feta":[1,53,3,1,4,0],
"1 Tbsp (14 g) ground flax":[2,75,3,4,6,4],
"Small starch: 1/3 cup (27 g) rolled oats, cooked or overnight":[2,103,4,18,2,3],
"Small starch: 1/2 small sweet potato (100 g)":[2,86,2,20,0,3],
"Optional small starch: 1 oz (28 g) dry whole-wheat spaghetti":[2,99,4,21,1,3],
"Small starch: 1/4 cup (45 g) black beans":[2,59,4,11,0,4],
"3/4 cup (170 g) 2% Greek yogurt on the side":[3,124,17,7,3,0],
"1/2 cup (113 g) 2% cottage cheese on the side":[3,92,13,5,2,0],
"1/2 cup (113 g) 2% cottage cheese":[3,92,13,5,2,0],
"1/2 scoop (15 g) whey (optional)":[3,60,12,2,1,0],
"Fiber add: 1/2 cup (80 g) chickpeas":[4,131,7,22,2,6],
"Fiber add: 1/2 cup (90 g) white beans":[4,125,9,23,0,6],
"Fiber add: 1/2 cup (90 g) black beans":[4,119,8,21,0,8],
"Fiber add: 1/2 cup (75 g) shelled edamame":[4,91,8,7,4,4]
};
// Pick trims to bring a day's plan down to its calorie target without dropping
// protein under the goal or fiber under fibMin. list: [{slot,meal}] ; returns {"slot|idx":true}
function mpAutoTrims(list,goal,pGoal,fibMin){
  var s=mpSum(list), gap=s.cal-goal, p=s.protein, fib=s.fiber, cands=[], out={};
  if(gap<=60) return out;
  list.forEach(function(x){ (x.meal.items||[]).forEach(function(it,i){ var t=MP_TRIMS[it]; if(t) cands.push({k:x.slot+"|"+i,t:t}); }); });
  cands.sort(function(a,b){ return a.t[0]-b.t[0] || b.t[1]-a.t[1]; });
  cands.forEach(function(c){
    if(gap<=40) return;
    if(c.t[2]>5 && p-c.t[2]<pGoal) return;
    if(c.t[5]>2 && fib-c.t[5]<fibMin) return;
    out[c.k]=true; gap-=c.t[1]; p-=c.t[2]; fib-=c.t[5];
  });
  return out;
}
var MP_MERGED={"b3":"rs5","b4":"rb2","s2":"rs3","s3":"rn2","d1":"rd1","d2":"rd2"};
var RL_CAT=null, RL_Q="";
function rlSetCat(c){ RL_CAT=(RL_CAT===c)?null:c; rlRender(); }
function rlSearch(v){ RL_Q=(v||"").toLowerCase(); rlRender(true); }
function rlLog(id,mine){
  var r=RL_DATA.filter(function(x){return x.id===id;})[0]; if(!r) return;
  var slot=r.slot||{breakfast:"Breakfast",sweet:"Breakfast",lunch:"Lunch",dinner:"Dinner",snack:"Snack",prep:"Snack"}[r.cat]||"Snack";
  var day=getDay(), src=(mine&&r.me)?r.me:r;
  // v461: book carbs on the chia/yogurt recipes are net carbs; log total (net + fiber).
  var carbs=src.carbs+((src===r&&r.net)?(r.fiber||0):0);
  day.foods.push({name:r.name,cal:src.cal,protein:src.protein,carbs:carbs,fat:src.fat,fiber:src.fiber||0,
    id:Date.now().toString()+Math.floor(Math.random()*1000), mealTag:slot, rlId:r.id, mpId:(mine&&r.me)?r.id:undefined});
  saveDay(day); renderAll(); toast("Logged "+r.name);
}
function rlCard(r){
  var esc=function(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");};
  return '<details class="card" style="margin-bottom:8px"><summary style="cursor:pointer;list-style:none">'+
    '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">'+
      '<div><div class="card-title" style="margin-bottom:2px">'+esc(r.name)+'</div>'+
      '<div style="font-size:11px;color:#9a9d8c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+r.cal+' cal · '+r.protein+'P · '+r.fat+'F · '+r.cr+(r.net?' net C':'C')+(r.fiber!=null&&r.src!=='plan'?' · ~'+r.fiber+' fiber':'')+(r.per?' · '+esc(r.per):'')+'</div></div>'+
      '<span style="color:#888;font-size:12px;flex-shrink:0">▸</span></div></summary>'+
    '<div style="margin-top:10px;font-size:12px;line-height:1.55;color:#ccc">'+
      '<div style="color:#9a9d8c;font-style:italic;margin-bottom:8px">'+esc(r.why)+'</div>'+
      (RL_SERVES[r.id]?'<div class="rv-serves">\ud83c\udf7d Makes: <b>'+esc(RL_SERVES[r.id])+'</b></div>':'')+
      '<div style="font-weight:700;margin-bottom:2px">Ingredients'+(r.famIng?' · weekday, you and Adri (2)':'')+'</div><ul style="margin:0 0 8px 18px;padding:0">'+r.ing.map(function(i){return '<li>'+esc(i)+'</li>';}).join("")+'</ul>'+
      (r.famIng?'<div style="font-weight:700;margin-bottom:2px">Ingredients · weekend, whole family (5)</div><ul style="margin:0 0 8px 18px;padding:0">'+r.famIng.map(function(i){return '<li>'+esc(i)+'</li>';}).join("")+'</ul>':'')+
      '<div style="font-weight:700;margin-bottom:2px">Directions</div><ol style="margin:0 0 8px 18px;padding:0">'+r.steps.map(function(s){return '<li>'+esc(s)+'</li>';}).join("")+'</ol>'+
      (r.ip?'<div style="font-weight:700;margin-bottom:2px">'+esc(r.ipTitle||'Instant Pot version')+'</div><ol style="margin:0 0 8px 18px;padding:0">'+r.ip.map(function(s){return '<li>'+esc(s)+'</li>';}).join("")+'</ol>':'')+
      (r.serve?'<div style="margin-bottom:6px"><b>Serve with:</b> '+esc(r.serve)+'</div>':'')+
      (r.family?'<div style="margin-bottom:6px;color:#6fcf97"><b>Family:</b> '+esc(r.family)+'</div>':'')+
      (r.picky?'<div style="margin-bottom:6px;color:#9a9d8c"><b>Picky plate:</b> '+esc(r.picky)+'</div>':'')+
      (r.me?'<div class="owner-only" style="margin:8px 0;padding:8px 10px;border:1px solid #6fcf9733;border-radius:8px;background:#6fcf970a">'+
        '<div style="font-weight:700;color:#6fcf97;margin-bottom:2px">Your portion</div>'+
        '<div style="font-size:11px;color:#9a9d8c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-bottom:4px">'+r.me.cal+' cal · '+r.me.protein+'P · '+r.me.carbs+'C · '+r.me.fat+'F · '+r.me.fiber+' fiber</div>'+
        '<ul style="margin:0 0 6px 18px;padding:0">'+r.me.items.map(function(i){return '<li>'+esc(i)+'</li>';}).join("")+'</ul>'+
        '<button class="bs" onclick="rlLog(\''+r.id+'\',1)">Log my portion</button></div>':'')+
      (r.src==='plan'?'':'<button class="bs" onclick="rlLog(\''+r.id+'\')">Log book serving</button>')+
    '</div></details>';
}
function rlRender(keepFocus){
  var el=document.getElementById("meals-recipes"); if(!el) return;
  var list=RL_DATA.filter(function(r){
    if(RL_CAT && r.cat!==RL_CAT) return false;
    if(RL_Q && (r.name+" "+r.ing.join(" ")).toLowerCase().indexOf(RL_Q)<0) return false;
    return true;
  });
  var chips=RL_CATS.map(function(c){ var on=RL_CAT===c[0];
    return '<span class="tag" style="cursor:pointer;background:'+(on?"#4ade8022":"#88888816")+';color:'+(on?"#4ade80":"#aaa")+';border:1px solid '+(on?"#4ade8055":"#88888830")+'" onclick="rlSetCat(\''+c[0]+'\')">'+c[1]+(on?" ✓":"")+'</span>'; }).join(" ");
  var body=RL_CATS.map(function(c){
    var rs=list.filter(function(r){return r.cat===c[0];}); if(!rs.length) return "";
    return '<div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a9d8c;margin:14px 0 4px">'+c[1].replace(/&/g,"&amp;")+'</div>'+
      '<div style="font-size:11px;color:#888;margin-bottom:8px;line-height:1.4">'+RL_TIPS[c[0]]+'</div>'+rs.map(rlCard).join("");
  }).join("");
  if(!list.length) body='<div style="text-align:center;color:#8b8b9c;font-size:12px;padding:24px 0">No recipes match.</div>';
  var top=document.getElementById("rl-top");
  if(keepFocus && top){ document.getElementById("rl-body").innerHTML=body; return; }
  el.innerHTML='<div id="rl-top">'+
    '<div class="card" style="margin-bottom:10px">'+
      '<div class="card-title" style="margin-bottom:6px">The plate method</div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5">Use a 9-inch plate: <b style="color:#ccc">half non-starchy vegetables, a quarter protein, a quarter carbs</b>. Eat vegetables and protein first and any carbs last, never on an empty stomach. Drink water or zero-calorie drinks. Fruit: berries and avocado; skip juice and smoothies. Sweeteners: stevia, monk fruit or allulose only. They can cause bloating in some people.</div>'+
      '<div style="font-size:11px;color:#888;line-height:1.4;margin-top:6px">From the COARD Insulin-Reducing Cookbook, plus our family meals and former Meal Ideas reworked to its rules (marked \u201cDavid\u2019s portion\u201d). Book macros are the book\'s estimates per serving; fiber is our estimate (the book doesn\'t list it). Many recipes use full-fat dairy and butter; keep saturated fat in check, and follow a care team\'s advice if it differs.</div>'+
    '</div>'+
    '<input type="search" placeholder="Search recipes or ingredients" value="'+RL_Q.replace(/"/g,"&quot;")+'" oninput="rlSearch(this.value)" style="width:100%;box-sizing:border-box;margin-bottom:8px">'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">'+chips+'</div></div>'+
    '<div id="rl-body">'+body+'</div>';
}
// v457: Food tab — today's meal plan on top, then the 4-week plan, Recipe Library and grocery list.
function renderFoodTab(){
  infoSecInit();
  try{ mpRenderToday(); }catch(e){ftCaught(e,'renderFoodTab');}
  try{ mpRenderPlan(); }catch(e){ftCaught(e,'renderFoodTab');}
  try{ rlRender(); }catch(e){ftCaught(e,'renderFoodTab');}
  try{ renderFruitGuide("meals-fruit-guide"); renderVegGuide("meals-veg-guide"); renderNutGuide("meals-nut-guide"); renderMythGuide("meals-myth-guide"); }catch(e){ftCaught(e,'renderFoodTab');}
  try{ renderGrocery("meals-grocery"); }catch(e){ftCaught(e,'renderFoodTab');}
}
function renderMealsTab(){
  infoSecInit();
  renderFruitGuide("meals-fruit-guide");
  renderVegGuide("meals-veg-guide");
  renderNutGuide("meals-nut-guide");
  renderMythGuide("meals-myth-guide");
  renderMythGuide("meals-fitness-myth-guide","fitness");
  renderGrocery("meals-grocery");
  try{ rlRender(); }catch(e){ftCaught(e,'renderMealsTab');}
  try{ mpRenderPlan(); }catch(e){ftCaught(e,'renderMealsTab');}
}
// ── 4-WEEK FAMILY MEAL PLAN ─────────────────────────────────────────────
// Rotation anchored to Mon 2026-12-21 = Week 1, Monday (4-week cycle). Breakfast and dinner
// are family meals (family batch + picky-plate notes); lunch and snack are
// David's. Macros are David's portion, computed from per-ingredient USDA-style
// values. v506: each day is fitted to calGoalForKey() by mpAutoTrims (skips add-ons, keeps protein at goal);
// on days still under target the Top-ups fill the gap.
// v454: the rotation (now 4 weeks) draws from the merged Recipe Library (cookbook rules).
// Each library recipe with a David portion (r.me) and a slot is a plannable meal.
var MP_DATA=(function(){
  var meals=RL_DATA.filter(function(r){return r.me&&r.slot;}).map(function(r){
    return {id:r.id,slot:r.slot,name:r.name,cal:r.me.cal,protein:r.me.protein,carbs:r.me.carbs,fat:r.me.fat,fiber:r.me.fiber,
      mine:r.me.items.join('; ')+'.',items:r.me.items,family:r.family||'',picky:r.picky||'',shop:r.me.shop,tags:[]};
  });
  return {meals:meals,topups:MP_TOPUPS,rotation:MP_ROTATION};
})();
var MP_ANCHOR = "2026-12-21";
var MP_SLOTS = ["Breakfast","Lunch","Snack","Dinner"];
var MP_DOW = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
var MP_BY = {}; MP_DATA.meals.forEach(function(m){ MP_BY[m.id]=m; });
// Old planner ids merged into a cookbook recipe still resolve (saved swaps, past logs).
Object.keys(MP_MERGED).forEach(function(o){ if(MP_BY[MP_MERGED[o]]) MP_BY[o]=MP_BY[MP_MERGED[o]]; });
var mpViewWeek = null, mpViewDay = null;
function mpParse(k){ var p=k.split("-"); return new Date(+p[0],+p[1]-1,+p[2]); }
function mpWeekOff(){ var n=parseInt(store.get("ft_mp_weekoff4")); return (n>=0&&n<4)?n:0; }
function mpPos(dateKey){
  var days=Math.round((mpParse(dateKey)-mpParse(MP_ANCHOR))/86400000);
  var dow=((days%7)+7)%7, wk=Math.floor(days/7);
  return {week:((((wk+mpWeekOff())%4)+4)%4), day:dow};
}
function mpSwaps(){ try{ return JSON.parse(store.get("ft_mp_swaps")||"{}")||{}; }catch(e){ ftCaught(e,'mpSwaps'); return {}; } }
function mpMealsAt(week,day,dateKey){
  var ids=MP_DATA.rotation[week][day], sw=dateKey?mpSwaps():{};
  return ids.map(function(id,i){
    var slot=MP_SLOTS[i], s=dateKey&&sw[dateKey+"|"+slot];
    return {slot:slot, meal:MP_BY[(s&&MP_BY[s])?s:id], swapped:!!(s&&MP_BY[s]&&s!==id)};
  });
}
function mpSum(list){
  return list.reduce(function(a,x){ var m=x.meal||x; ["cal","protein","carbs","fat","fiber"].forEach(function(k){a[k]+=m[k]||0;}); return a; },{cal:0,protein:0,carbs:0,fat:0,fiber:0});
}
// v506: plate trims. Auto picks come from mpAutoTrims; a tap on an item overrides it for that date.
function mpTrimOv(){ try{ return JSON.parse(store.get("ft_mp_trims")||"{}")||{}; }catch(e){ ftCaught(e,'mpTrimOv'); return {}; } }
function mpTrimsFor(list,goal,dateKey){
  var auto=mpAutoTrims(list,goal,GOALS.protein||185,30), ov=(dateKey&&mpTrimOv()[dateKey])||{}, out={};
  list.forEach(function(x){ (x.meal.items||[]).forEach(function(it,i){ var k=x.slot+"|"+i;
    if(!MP_TRIMS[it]) return; var on=(k in ov)?ov[k]:!!auto[k]; if(on) out[k]=true; }); });
  return out;
}
function mpToggleTrim(dateKey,k,on){
  var ov=mpTrimOv(); ov[dateKey]=ov[dateKey]||{}; ov[dateKey][k]=on;
  try{ store.set("ft_mp_trims",JSON.stringify(ov)); }catch(e){ftCaught(e,'mpToggleTrim');}
  try{ mpRenderToday(); }catch(e){ftCaught(e,'mpToggleTrim');}
}
// The meal's macros with the trimmed items taken out.
function mpTrimmedMeal(m,slot,trims){
  var o={cal:m.cal,protein:m.protein,carbs:m.carbs,fat:m.fat,fiber:m.fiber,cut:[]};
  (m.items||[]).forEach(function(it,i){ var t=MP_TRIMS[it]; if(t&&trims[slot+"|"+i]){
    o.cal-=t[1]; o.protein-=t[2]; o.carbs-=t[3]; o.fat-=t[4]; o.fiber-=t[5]; o.cut.push(i); } });
  return o;
}
function mpPlateHtml(m,slot,trims,dateKey){
  var items=m.items||[]; if(!items.length) return m.mine?'<div class="mp-myplate"><b>Your plate:</b> '+m.mine+'</div>':'';
  return '<div class="mp-myplate"><b>Your plate:</b> '+items.map(function(it,i){
    var t=MP_TRIMS[it], k=slot+"|"+i, off=!!trims[k];
    if(!t||!dateKey) return off?'<s style="opacity:.55">'+it+'</s>':it;
    return '<span class="mp-trim'+(off?' off':'')+'" onclick="mpToggleTrim(\''+dateKey+'\',\''+k+'\','+(!off)+')">'+it+
      ' <em>'+(off?'skipped · tap to add back':'tap to skip −'+t[1])+'</em></span>';
  }).join('; ')+'.</div>';
}
function mpIsLogged(day,m,slot){
  return (day.foods||[]).some(function(f){ return f.mpId===m.id || (f.name===m.name && (!f.mealTag||f.mealTag===slot)); });
}
function mpLog(id,slot){
  var m=MP_BY[id]||MP_DATA.topups.filter(function(t){return t.id===id;})[0]; if(!m) return;
  var day=getDay(), adj=m, nm=m.name;
  if(MP_BY[id]){ try{ var key=activeDate, pos=mpPos(key), list=mpMealsAt(pos.week,pos.day,key);
    adj=mpTrimmedMeal(m,slot,mpTrimsFor(list,calGoalForKey(key),key)); if(adj.cut.length) nm=m.name+' (trimmed)'; }catch(e){ftCaught(e,'mpLog'); adj=m;} }
  day.foods.push({name:nm,cal:adj.cal,protein:adj.protein,carbs:adj.carbs,fat:adj.fat,fiber:adj.fiber,
    id:Date.now().toString()+Math.floor(Math.random()*1000), mealTag:slot, mpId:m.id});
  saveDay(day); renderAll();
}
function mpSwap(dateKey,slot,id){
  var sw=mpSwaps(), pos=mpPos(dateKey), def=MP_DATA.rotation[pos.week][pos.day][MP_SLOTS.indexOf(slot)];
  if(!id||id===def) delete sw[dateKey+"|"+slot]; else sw[dateKey+"|"+slot]=id;
  try{ store.set("ft_mp_swaps",JSON.stringify(sw)); }catch(e){ftCaught(e,'mpSwap');}
  renderAll(); mpRenderPlan();
}
function mpTopups(gap){
  var out=[], left=gap;
  MP_DATA.topups.forEach(function(t){ if(left>=t.cal*0.7){ out.push(t); left-=t.cal; } });
  return out;
}
function mpStatLine(s,goal){
  return '<span style="color:#d8d8d0">'+s.cal+'</span>'+(goal?'<span style="color:#888"> / '+goal+'</span>':'')+' kcal · '+
    '<span style="color:#6fcf97">'+s.protein+'g P</span> · '+s.carbs+'g C · '+s.fat+'g F · <span style="color:#4ade80">'+s.fiber+'g fiber</span>';
}
function mpRenderToday(){
  var el=document.getElementById("mp-today-card"); if(!el) return;
  var key=activeDate, pos=mpPos(key), list=mpMealsAt(pos.week,pos.day,key), day=getDay(key);
  var goal=calGoalForKey(key), trims=mpTrimsFor(list,goal,key), nTrim=Object.keys(trims).length;
  var adjList=list.map(function(x){ return {slot:x.slot,meal:mpTrimmedMeal(x.meal,x.slot,trims)}; });
  var s=mpSum(adjList), gap=goal-s.cal;
  var rows=list.map(function(x,xi){
    var m=x.meal, am=adjList[xi].meal, done=mpIsLogged(day,m,x.slot);
    var opts=MP_DATA.meals.filter(function(o){return o.slot===x.slot;}).map(function(o){
      return '<option value="'+o.id+'"'+(o.id===m.id?' selected':'')+'>'+o.name+(MP_BFD[o.id]?' (breakfast-for-dinner)':'')+'</option>'; }).join("");
    return '<div style="padding:9px 0;border-bottom:1px solid #ffffff0d">'+
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">'+
        '<div style="min-width:0"><div style="font-size:11px;color:#9a9d8c;text-transform:uppercase;letter-spacing:.06em">'+x.slot+(x.swapped?' · swapped':'')+'</div>'+
        '<div style="font-size:14px;color:#e8e8e0;font-weight:600">'+m.name+'</div>'+
        '<div style="font-size:11px;color:#888">'+am.cal+' kcal · '+am.protein+'g P · '+am.fiber+'g fiber'+(am.cut.length?' <span style="color:#6fcf97">· trimmed '+(m.cal-am.cal)+'</span>':'')+'</div>'+
        mpPlateHtml(m,x.slot,trims,key)+'</div>'+
        (done?'<span class="tag" style="background:#4ade8022;color:#4ade80;border:1px solid #4ade8055;flex-shrink:0">✓ Logged</span>'
             :'<button class="bs" style="flex-shrink:0" onclick="mpLog(\''+m.id+'\',\''+x.slot+'\')">Log</button>')+
      '</div>'+
      '<details style="margin-top:4px"><summary style="font-size:11px;color:#8b8b9c;cursor:pointer">Family plates, recipe &amp; swap</summary>'+
        (m.family?'<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:4px"><b style="color:#d8d8d0">Family:</b> '+m.family+'</div>':'')+
        (m.picky?'<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:4px"><b style="color:#d8d8d0">Picky plate:</b> '+m.picky+'</div>':'')+
        mpRecipeBlock(m.id,pos.day>=5)+
        '<select style="margin-top:6px;width:100%" onchange="mpSwap(\''+key+'\',\''+x.slot+'\',this.value)">'+opts+'</select>'+
      '</details></div>';
  }).join("");
  var tu="";
  if(gap>120){
    tu='<div style="margin-top:10px;font-size:12px;color:#fbbf24">Plan is '+gap+' kcal under today\'s target. Top-ups:</div>'+
      mpTopups(gap).map(function(t){ return '<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:12px;color:#9a9d8c">'+
        '<span><b style="color:#d8d8d0">'+t.name+'</b> · '+t.note+' · '+t.cal+' kcal, '+t.protein+'g P</span>'+
        '<button class="bs" onclick="mpLog(\''+t.id+'\',\'Snack\')">Log</button></div>'; }).join("");
  } else if(gap<-120){
    tu='<div style="margin-top:10px;font-size:12px;color:#fbbf24">Plan is '+(-gap)+' kcal over today\'s target'+(nTrim?' even with the trims above':'')+'. Tap more add-ons to skip them, or eat a smaller dinner portion.</div>';
  }
  if(nTrim) tu='<div style="margin-top:8px;font-size:11px;color:#6fcf97">Trimmed '+nTrim+' add-on'+(nTrim>1?'s':'')+' to fit your target with protein still at goal. Tap any add-on to skip it or add it back.</div>'+tu;
  el.innerHTML='<div class="card-title" style="margin-bottom:2px">📋 Today\'s Meal Plan</div>'+
    '<div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-bottom:4px">Week '+(pos.week+1)+' · '+MP_DOW[pos.day]+' · '+calGoalLabelForKey(key)+'</div>'+
    rows+
    '<div style="font-size:12px;margin-top:8px;color:#9a9d8c">Plan total: '+mpStatLine(s,goal)+'</div>'+tu;
  try{ mpRenderTomorrow(); }catch(e){ftCaught(e,'mpRenderToday');}
}
// v459: tomorrow's breakfast and lunch (plus a dinner heads-up) so they can be prepped tonight.
function mpRenderTomorrow(){
  var el=document.getElementById("mp-tomorrow-card"); if(!el) return;
  var d=mpParse(activeDate); d.setDate(d.getDate()+1);
  var key=localDateKey(d), pos=mpPos(key), list=mpMealsAt(pos.week,pos.day,key);
  var rows=list.filter(function(x){return x.slot==="Breakfast"||x.slot==="Lunch";}).map(function(x){
    var m=x.meal;
    var opts=MP_DATA.meals.filter(function(o){return o.slot===x.slot;}).map(function(o){
      return '<option value="'+o.id+'"'+(o.id===m.id?' selected':'')+'>'+o.name+(MP_BFD[o.id]?' (breakfast-for-dinner)':'')+'</option>'; }).join("");
    return '<div style="padding:9px 0;border-bottom:1px solid #ffffff0d">'+
      '<div style="font-size:11px;color:#9a9d8c;text-transform:uppercase;letter-spacing:.06em">'+x.slot+(x.swapped?' · swapped':'')+'</div>'+
      '<div style="font-size:14px;color:#e8e8e0;font-weight:600">'+m.name+'</div>'+
      '<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:2px"><b style="color:#d8d8d0">Your plate:</b> '+m.mine+'</div>'+
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">'+mpRecipeBlock(m.id,pos.day>=5)+
      '<select style="margin-top:6px;flex:1;min-width:150px" onchange="mpSwap(\''+key+'\',\''+x.slot+'\',this.value)">'+opts+'</select></div>'+
    '</div>';
  }).join("");
  var din=list.filter(function(x){return x.slot==="Dinner";})[0];
  el.innerHTML='<div class="card-title" style="margin-bottom:2px">🌙 Prep for Tomorrow</div>'+
    '<div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-bottom:4px">'+MP_DOW[pos.day]+' · Week '+(pos.week+1)+'</div>'+rows+
    (din?'<div style="font-size:12px;color:#9a9d8c;margin-top:8px">Dinner tomorrow: <b style="color:#d8d8d0">'+din.meal.name+'</b> — thaw or marinate tonight if needed.</div>':'');
}
function mpSetView(w,d){ if(w!=null) mpViewWeek=w; if(d!=null) mpViewDay=d; mpRenderPlan(); }
function mpToggleWeekOff(){ try{ store.set("ft_mp_weekoff4", String((mpWeekOff()+1)%4)); }catch(e){ftCaught(e,'mpToggleWeekOff');} mpViewWeek=null; renderAll(); mpRenderPlan(); }
function mpAddGroceries(w){
  var c=grCustom(), base={}; GROCERY_LIST.forEach(function(g){ g.items.forEach(function(n){ base[n.replace(/&amp;/g,"&").toLowerCase()]=1; }); });
  var added=0;
  MP_DATA.rotation[w].forEach(function(ids){ ids.forEach(function(id){ MP_BY[id].shop.forEach(function(n){
    if(c.indexOf(n)<0 && !base[n.toLowerCase()]){ c.push(n); added++; } }); }); });
  try{ store.set("ft_grocery_custom",JSON.stringify(c)); }catch(e){ftCaught(e,'mpAddGroceries');}
  renderGrocery("meals-grocery");
  var b=document.getElementById("mp-gr-btn"); if(b){ b.textContent=added?("Added "+added+" items"):"Already on list"; setTimeout(function(){ b.textContent="Add Week "+(w+1)+" to grocery list"; },1800); }
}
// v458: a recipe opens in its own full-screen view. The meal cards re-render often, which
// collapsed an inline "How to make it"; the overlay lives outside them so it stays open.
// v508: weekend=true opens lunch recipes with the whole-family amounts first.
function mpRecipeBlock(id,weekend){
  var r=RL_DATA.filter(function(x){return x.id===id;})[0]; if(!r||!r.steps) return '';
  return '<button class="bs" style="margin-top:6px" onclick="rvOpen(\''+id+'\','+(weekend?1:0)+')">📖 Open recipe</button>';
}
function rvOpen(id,weekend){
  var r=RL_DATA.filter(function(x){return x.id===id;})[0]; if(!r) return;
  var esc=function(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;");};
  var ov=document.getElementById('rv-overlay');
  if(!ov){ ov=document.createElement('div'); ov.id='rv-overlay'; document.body.appendChild(ov); }
  var owner=document.body.classList.contains('is-owner');
  var h='<div class="rv-sheet"><div class="rv-top"><button class="rv-close" onclick="rvClose()" aria-label="Close">✕</button></div>'+
    '<div class="rv-title">'+esc(r.name)+'</div>'+
    (r.why?'<div class="rv-why">'+esc(r.why)+'</div>':'')+
    ((owner&&r.me)?'<div class="rv-box"><div class="rv-h" style="color:#6fcf97">Your portion · '+r.me.cal+' kcal · '+r.me.protein+'g P · '+r.me.carbs+'g C · '+r.me.fat+'g F</div><ul>'+r.me.items.map(function(i){return '<li>'+esc(i)+'</li>';}).join('')+'</ul></div>':'')+
    ((RL_SERVES[r.id]&&!r.famIng)?'<div class="rv-serves">\ud83c\udf7d Makes: <b>'+esc(RL_SERVES[r.id])+'</b></div>':'')+
    (function(){
      var li=function(arr){ return '<ul>'+arr.map(function(i){return '<li>'+esc(i)+'</li>';}).join('')+'</ul>'; };
      if(r.famIng){
        var two='<div class="rv-h">Weekday: you and Adri (2)</div>'+li(r.ing), fam='<div class="rv-h">Weekend: whole family (5)</div>'+li(r.famIng);
        return weekend?fam+two:two+fam;
      }
      return '<div class="rv-h">Ingredients'+(/^(Family|About 16)/.test(RL_SERVES[r.id]||'')?' (family batch)':'')+'</div>'+li(r.ing);
    })()+
    '<div class="rv-h">Directions</div><ol class="rv-steps">'+r.steps.map(function(i){return '<li>'+esc(i)+'</li>';}).join('')+'</ol>'+
    (r.ip?'<div class="rv-h">'+esc(r.ipTitle||'Instant Pot version')+'</div><ol class="rv-steps">'+r.ip.map(function(i){return '<li>'+esc(i)+'</li>';}).join('')+'</ol>':'')+
    (r.serve?'<div class="rv-note"><b>Serve with:</b> '+esc(r.serve)+'</div>':'')+
    (r.family?'<div class="rv-note"><b>Family:</b> '+esc(r.family)+'</div>':'')+
    (r.picky?'<div class="rv-note"><b>Picky plate:</b> '+esc(r.picky)+'</div>':'')+
    ((owner&&r.me)?'<button class="bs" style="margin-top:12px;width:100%" onclick="rlLog(\''+r.id+'\',1);rvClose()">Log my portion</button>':'')+
    '</div>';
  ov.innerHTML=h; ov.classList.add('on'); ov.scrollTop=0;
  try{ history.pushState({rv:1},''); }catch(e){ftCaught(e,'rvOpen');}
}
function rvClose(){ var ov=document.getElementById('rv-overlay'); if(ov) ov.classList.remove('on'); }
window.addEventListener('popstate',function(){ var ov=document.getElementById('rv-overlay'); if(ov&&ov.classList.contains('on')) ov.classList.remove('on'); });
function mpRenderPlan(){
  var el=document.getElementById("meals-plan"); if(!el) return;
  var now=mpPos(todayKey());
  if(mpViewWeek==null) mpViewWeek=now.week;
  if(mpViewDay==null) mpViewDay=now.day;
  var w=mpViewWeek, d=mpViewDay, list=mpMealsAt(w,d,null), vKey=null;
  // v506: the next date that lands on this rotation day sets the calorie target for trims.
  for(var i=0;i<28&&!vKey;i++){ var dd=mpParse(todayKey()); dd.setDate(dd.getDate()+i); var kk=localDateKey(dd), pp=mpPos(kk); if(pp.week===w&&pp.day===d) vKey=kk; }
  var vGoal=vKey?calGoalForKey(vKey):0, trims=vGoal?mpTrimsFor(list,vGoal,null):{};
  var s=mpSum(list.map(function(x){ return {meal:mpTrimmedMeal(x.meal,x.slot,trims)}; }));
  function chip(lbl,on,fn){ return '<span class="tag" style="cursor:pointer;background:'+(on?"#4ade8022":"#88888816")+';color:'+(on?"#4ade80":"#aaa")+';border:1px solid '+(on?"#4ade8055":"#88888830")+'" onclick="'+fn+'">'+lbl+'</span>'; }
  var wk=[0,1,2,3].map(function(i){ return chip("Week "+(i+1)+(i===now.week?" · now":""),i===w,"mpSetView("+i+",null)"); }).join(" ");
  var dy=MP_DOW.map(function(n,i){ return chip(n.slice(0,3)+(w===now.week&&i===now.day?" •":""),i===d,"mpSetView(null,"+i+")"); }).join(" ");
  var cards=list.map(function(x){ var m=x.meal, am=mpTrimmedMeal(m,x.slot,trims);
    return '<div class="card" style="margin-top:10px">'+
      '<div style="font-size:11px;color:#9a9d8c;text-transform:uppercase;letter-spacing:.06em">'+x.slot+'</div>'+
      '<div class="card-title" style="margin:2px 0 4px">'+m.name+'</div>'+
      '<div style="font-size:11px;color:#888;margin-bottom:6px">'+am.cal+' kcal · '+am.protein+'g P · '+am.carbs+'g C · '+am.fat+'g F · '+am.fiber+'g fiber'+(am.cut.length?' <span style="color:#6fcf97">· trimmed '+(m.cal-am.cal)+'</span>':'')+'</div>'+
      mpPlateHtml(m,x.slot,trims,null)+
      (m.family?'<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:4px"><b style="color:#d8d8d0">Family:</b> '+m.family+'</div>':'')+
      (m.picky?'<div style="font-size:12px;color:#9a9d8c;line-height:1.5;margin-top:4px"><b style="color:#d8d8d0">Picky plate:</b> '+m.picky+'</div>':'')+
      mpRecipeBlock(m.id,d>=5)+
    '</div>'; }).join("");
  el.innerHTML='<div class="card">'+
      '<div style="font-size:11px;color:#888;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-bottom:10px">Four-week rotation from the Recipe Library. Breakfast and dinner feed the family; weekday lunch is for you and Adri, weekend lunch for the whole family; snacks are yours. Numbers are your portion. Log meals from the Log tab.</div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">'+wk+'</div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap">'+dy+'</div>'+
      '<div style="font-size:12px;color:#9a9d8c;margin-top:10px">Day total: '+mpStatLine(s,vGoal)+'</div>'+
      '<div style="font-size:11px;color:#888;line-height:1.5;margin-top:6px">Every meal follows the cookbook: protein first, half the plate non-starchy vegetables, starch small or optional, no added sugar. Most meals are the cookbook\'s own recipes, with one breakfast-for-dinner every two weeks. Each day is fitted to your calorie target by skipping add-ons (nuts, avocado, small starch, extra sides) while keeping protein at goal; crossed-out items are skipped. On Today\'s Meal Plan, tap an add-on to skip it or add it back. Weigh portions against the gram amounts.</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+
        '<button class="bs" id="mp-gr-btn" onclick="mpAddGroceries('+w+')">Add Week '+(w+1)+' to grocery list</button>'+
        '<button class="bs" onclick="mpToggleWeekOff()">Shift which week is current</button>'+
      '</div>'+
      '<div style="font-size:11px;color:#888;line-height:1.5;margin-top:8px">Sunday prep: batch-cook 2–3 lb chicken and a pot of brown rice for weekday lunches.</div>'+
    '</div>'+cards;
}


var DS_CUSTOM_PICK_ORIGINAL=null;
function dsCustomCommit(){
  // Any day that previously held this exact working set but got unchecked: clear it.
  DS_ORDER.forEach(function(d){
    var wasHome = DS_CUSTOM_PICK_ORIGINAL && DS_CUSTOM_PICK_ORIGINAL.length && DS_CUSTOM[d] && arraysEqualDS(DS_CUSTOM[d], DS_CUSTOM_PICK_ORIGINAL);
    if(wasHome && !DS_CUSTOM_DAYS[d]) delete DS_CUSTOM[d];
  });
  // Assign the current pick to every checked day; clear a checked day if the pick is now empty.
  DS_ORDER.forEach(function(d){
    if(DS_CUSTOM_DAYS[d]){
      if(DS_CUSTOM_PICK.length) DS_CUSTOM[d]=DS_CUSTOM_PICK.slice();
      else delete DS_CUSTOM[d];
    }
  });
  dsCustomSave();
}
function arraysEqualDS(a,b){ if(a.length!==b.length) return false; for(var i=0;i<a.length;i++){ if(a[i]!==b[i]) return false; } return true; }
function dsCustomRenderDayPicker(){
  var el=document.getElementById("ds-custom-daypicker"); if(!el) return;
  el.innerHTML=DS_ORDER.map(function(d){
    var on=!!DS_CUSTOM_DAYS[d];
    return '<button class="bs" style="padding:8px 14px;'+(on?'background:#6fcf9722;border-color:#6fcf97;color:#6fcf97':'')+'" onclick="dsCustomToggleDay(\''+d+'\')">'+DS_DAYLABEL[d]+'</button>';
  }).join("");
}
function dsCustomToggleDay(d){
  if(DS_CUSTOM_DAYS[d]) delete DS_CUSTOM_DAYS[d]; else DS_CUSTOM_DAYS[d]=true;
  dsCustomRenderDayPicker();
}
function dsCustomRenderSelected(){
  var el=document.getElementById("ds-custom-selected"), cnt=document.getElementById("ds-custom-count");
  if(cnt) cnt.textContent=DS_CUSTOM_PICK.length?("("+DS_CUSTOM_PICK.length+")"):"";
  if(!DS_CUSTOM_PICK.length){ el.innerHTML='<div style="text-align:center;color:#8b8b9c;font-size:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;padding:14px 0">No exercises picked yet — add from the library below.</div>'; return; }
  el.innerHTML=DS_CUSTOM_PICK.map(function(id,i){
    var m=dsPickResolve(id); if(!m) return "";
    return '<div class="row"><div style="flex:1;min-width:0"><div class="row-name">'+m.name+'</div><div class="row-sub">'+(m.target||"")+(m.equip?(" · "+m.equip):"")+'</div></div>'+
      '<div style="display:flex;gap:6px;flex-shrink:0">'+
      (i>0?'<button class="bs" onclick="dsCustomMove('+i+',-1)" style="padding:6px 10px">↑</button>':'')+
      (i<DS_CUSTOM_PICK.length-1?'<button class="bs" onclick="dsCustomMove('+i+',1)" style="padding:6px 10px">↓</button>':'')+
      '<button class="bd" onclick="dsCustomRemove(\''+id+'\')" style="padding:6px 10px">✕</button></div></div>';
  }).join("");
}
function dsCustomMove(i,dir){
  var j=i+dir; if(j<0||j>=DS_CUSTOM_PICK.length) return;
  var tmp=DS_CUSTOM_PICK[i]; DS_CUSTOM_PICK[i]=DS_CUSTOM_PICK[j]; DS_CUSTOM_PICK[j]=tmp;
  dsCustomRenderSelected();
}
function dsCustomRemove(id){
  DS_CUSTOM_PICK=DS_CUSTOM_PICK.filter(function(x){return x!==id;});
  dsCustomRenderSelected(); dsCustomRenderLibrary();
}
function dsCustomAdd(id){
  var base=String(id).split('#')[0];
  DS_CUSTOM_PICK=DS_CUSTOM_PICK.filter(function(x){ return String(x).split('#')[0]!==base; });
  DS_CUSTOM_PICK.push(id);
  dsCustomRenderSelected(); dsCustomRenderLibrary();
}
function dsCustomRenderLibrary(){
  var el=document.getElementById("ds-custom-library"); if(!el) return;
  var q=(document.getElementById("ds-custom-search").value||"").toLowerCase().trim();
  var pool=dsMasterPool();
  if(DS_CUSTOM_MODE==='layout') pool=pool.filter(function(m){ return !m.lib; });
  // v513: in a Day Layout section, list only moves that belong to that section (Warm-Up / Main / Core).
  var _secNote='';
  if(DS_CUSTOM_MODE==='layout' && DS_LAYOUT_SEC && !DS_LAYOUT_SHOWALL){
    var _want={w:'warmup',m:'main',c:'core'}[DS_LAYOUT_SEC];
    var _n0=pool.length;
    pool=pool.filter(function(m){ var b=dsSectionBucket(m); if(b==='main'&&/^prep\b/i.test(m.slot||'')) b='warmup'; return b===_want; }); // Prep moves (bird dog, clamshell, hinge drill) count as warm-up here
    _secNote='<div style="font-size:11px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin:4px 0 6px">Showing '+({w:'warm-up',m:'main',c:'core'}[DS_LAYOUT_SEC])+' moves only · <span style="color:#6fcf97;cursor:pointer;text-decoration:underline" onclick="DS_LAYOUT_SHOWALL=true;dsCustomRenderLibrary()">show all '+_n0+'</span></div>';
  }
  if(q) pool=pool.filter(function(m){ return (m.name+" "+(m.target||"")+" "+(m.slot||"")).toLowerCase().indexOf(q)!==-1; });
  if(q && DS_CUSTOM_MODE==='today'){
    var _vr=[];
    dsMasterPool().forEach(function(m){ (m.variants||[]).forEach(function(v,i){ if(String(v.name).toLowerCase().indexOf(q)!==-1) _vr.push({id:m.id+'#'+(i+1),name:v.name,target:m.target,equip:v.equip||m.equip,lib:0,_of:m.name}); }); });
    pool=pool.concat(_vr);
  }
  if(!pool.length){ el.innerHTML=_secNote+'<div style="text-align:center;color:#8b8b9c;font-size:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;padding:14px 0">No matches.</div>'; return; }
  var _lastGrp=null;
  el.innerHTML=_secNote+pool.map(function(m){
    var picked=DS_CUSTOM_PICK.indexOf(m.id)!==-1;
    var grp=m.lib?'Gym Exercise Ideas':'From Your Plan & Extras', hdr='';
    if(!q && grp!==_lastGrp){ _lastGrp=grp; hdr='<div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6fcf97;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin:12px 0 4px">'+grp+'</div>'; }
    return hdr+'<div class="row" style="cursor:pointer" onclick="'+(picked?'dsCustomRemove':'dsCustomAdd')+'(\''+m.id+'\')">'+
      '<div style="flex:1;min-width:0"><div class="row-name">'+m.name+'</div><div class="row-sub">'+(m._of?('Variant of '+m._of+' · '):'')+(m.target||"")+(m.equip?(" · "+m.equip):"")+'</div></div>'+
      '<div style="flex-shrink:0;font-size:18px;color:'+(picked?"#6fcf97":"#555")+'">'+(picked?"✓":"+")+'</div></div>';
  }).join("");
}
function dsComputeActualSecs(item, st){
  if(item.log==="time"){ return (st.sets?st.sets.length:1) * (item.secs||30); }
  if(item.log==="setsreps" && st.sets && st.sets.length){
    var repsPerSet = parseInt(st.sets[st.sets.length-1].reps,10) || 8;
    if(st.sets.length>=2 && st.sets[0].ts && st.sets[st.sets.length-1].ts){
      var MAX_GAP_SECS = 120; // cap any single inter-set gap at 2 min — realistic rest interval, protects against distraction/interruption gaps inflating "actual" time
      var gapSum = 0;
      for(var i=1;i<st.sets.length;i++){
        var a=st.sets[i-1].ts, b=st.sets[i].ts;
        if(a && b){ gapSum += Math.min((b-a)/1000, MAX_GAP_SECS); }
        else { gapSum += DS_REST_SECS; }
      }
      return Math.round(gapSum + repsPerSet*DS_SEC_PER_REP);
    }
    return Math.round(st.sets.length*repsPerSet*DS_SEC_PER_REP + Math.max(0,st.sets.length-1)*DS_REST_SECS);
  }
  return null;
}
function dsPatternAt(item,idx){
  if(!idx)return item.pat||null;
  var v=item.variants&&item.variants[idx-1];
  return (v&&v.pat)||item.pat||null;
}
var DS_DAY_RESOLVED={};
function dsResolveDayVariants(dk,moves){
  DS_DAY_RESOLVED={};
  if(!DS_VAR_ROTATE)return;
  var used={};
  (moves||[]).forEach(function(item){
    if(!item||!item.variants||dsManualIdx(item)!=null||item.lockVar!=null)return; // manual picks + locked slots are untouched
    var n=item.variants.length;
    var idx=dsVariantAutoIndex(item,dk);
    var pat=dsPatternAt(item,idx);
    if(pat&&used[pat]){
      var found=-1;
      for(var step=1;step<=n;step++){
        var cand=(idx+step)%(n+1);
        var cpat=dsPatternAt(item,cand);
        if(!cpat||!used[cpat]){ found=cand; break; }
      }
      if(found!==-1)idx=found; // else: every option collides, keep original rather than break the week's programming
    }
    DS_DAY_RESOLVED[item.id]=idx;
    var finalPat=dsPatternAt(item,idx);
    if(finalPat)used[finalPat]=true;
  });
}
// Locked slots (lockVar): the plan's chosen variant is the default and never
// auto-rotates. Manual swaps for locked slots live under 'L:<id>' so older swap
// picks (made before the lock existed) don't silently override the new default.
function dsSwapKey(item){ return (item&&item.lockVar!=null)?('L:'+item.id):(item?item.id:''); }
function dsManualIdx(item){ if(!item)return null; var v=DS_SWAPS[dsSwapKey(item)]; return (v==null)?null:v; }
// Curated weekly rotation for chest slots: only these options rotate (by name;
// first entry = even weeks). Slots not listed keep their lock / normal rotation.
var DS_CHEST_ROTATE_POOL={
  'mon-pushup':['High-to-Low Band Press'], // v429: push-ups paused for elbows
  'mon-pressaround':['Low-Anchor Band Fly (rest-pause)','Standing Band Fly (stretch-biased)','Single-Arm Band Press-Around'],
  'mon-inclinepress':['Standing Band Chest Press (pyramid)','Incline Close-Grip Press'],
  'mon-standbandpress':['Low-to-High Band Fly'] // v429: push-ups paused for elbows
};
function dsPoolIdx(item){
  var pool=DS_CHEST_ROTATE_POOL[item.id]; if(!pool||!pool.length) return null;
  var names=[item.name].concat((item.variants||[]).map(function(v){return v.name;}));
  var idx=pool.map(function(n){return names.indexOf(n);}).filter(function(i){return i>=0;});
  if(!idx.length) return null;
  var w=dsWeekIndex(activeDate); return idx[((w%idx.length)+idx.length)%idx.length];
}
function dsEffectiveVarIdx(item){
  if(!item||!item.variants||!item.variants.length)return 0;
  var m=dsManualIdx(item); if(m!=null)return m;
  if(DS_VAR_ROTATE){ var pi=dsPoolIdx(item); if(pi!=null) return pi; }
  if(item.lockVar!=null)return item.lockVar;
  if(DS_VAR_ROTATE) return (DS_DAY_RESOLVED[item.id]!=null)?DS_DAY_RESOLVED[item.id]:dsVariantAutoIndex(item);
  return 0;
}
function dsActiveVariant(item){
  if(!item||!item.variants)return null;
  var idx=dsEffectiveVarIdx(item);
  if(idx==null||idx===0)return null;
  return item.variants[idx-1]||null;
}
function dsViewOf(item){ if(!item)return item; var v=dsActiveVariant(item); if(!v)return item;
  return {id:item.id,name:v.name,tempo:(v.tempo||item.tempo),slot:item.slot,target:item.target,equip:v.equip||item.equip,rx:v.rx||item.rx,cal:(v.cal!=null?v.cal:item.cal),cue:v.cue||item.cue,demo:(v.demo!==undefined?v.demo:item.demo),log:item.log,sets:item.sets,secs:(v.secs!=null?v.secs:item.secs),perMin:(v.perMin!=null?v.perMin:item.perMin),defMin:(v.defMin!=null?v.defMin:item.defMin),variants:item.variants}; }

function dsComplete(id){ var item=dsRawItem(id);
  if(item && item.log==='setsreps'){ var st=dsItemState(id);
    // Local manualDone is the fast path (set the instant you tap Done on this device).
    // But it only gets seeded from synced data the first time dsItemState() sees this id
    // today — and dsItemState() is called on every render just to populate the card's
    // input fields, so that seed check fires (and misses) before you've ever marked it
    // done. Falling back to the live synced exercise means a completion logged on another
    // device shows up here on the next sync, not just on this device's first render of the day.
    if(st.manualDone) return true;
    var ex=dsSyncedExercise(id);
    return !!(ex && !ex.partial); }
  // "done"/"time" items (single-tap completions like a walk, ride, or mobility flow) have
  // no local echo state to fall back on, so they need the robust lookup directly. A naive
  // "e.id==='sess_'+id" check only ever matches an entry logged on THIS device — anything
  // that arrives via sync from another device comes back from the Sheet round-trip as
  // "sheet_n_<name>" (see rowToDay), so it silently never matched here. dsSyncedExercise
  // already handles both id shapes (exact sess_ id, or sheet_ id matched by name).
  var ex2=dsSyncedExercise(id);
  return !!(ex2 && !ex2.partial); }
function dsEncodeSets(ex,sets){
  if(!sets||!sets.length)return;
  var reps=sets.map(function(x){return x.reps!=null?x.reps:'';});
  var loads=sets.map(function(x){return (x.load||'').trim();});
  var rirs=sets.map(function(x){return x.rir!=null?x.rir:'';});
  ex.reps=reps.join('/');
  if(sets.some(function(x){return x.myo&&x.myo.length;})) ex.myo=true; // v535: myo clusters log a total, not straight-set reps
  var uniqLoads=loads.filter(function(v,i){return loads.indexOf(v)===i;});
  ex.load=(uniqLoads.length<=1?(uniqLoads[0]||''):loads.join('|'));
  if(rirs.some(function(v){return v!=='';})) ex.rir=rirs.join('/');
  // Unilateral sets carry repsL/repsR; ex.reps above is their combined sum (progress logic reads it).
  // Keep the real per-side numbers so the export can print them instead of a doubled total.
  if(sets.some(function(x){return x.repsL!=null&&x.repsR!=null;})){
    ex.repsL=sets.map(function(x){return x.repsL!=null?x.repsL:'';}).join('/');
    ex.repsR=sets.map(function(x){return x.repsR!=null?x.repsR:'';}).join('/');
  }
}
function dsSyncPartialLog(item){ if(!item)return; var day=getDay(), sid="sess_"+item.id, st=dsItemState(item.id);
  day.exercises=day.exercises.filter(function(e){return e.id!==sid;});
  if(!st.sets||!st.sets.length){ saveDay(day); return; }
  var target=item.sets||3; var frac=Math.min(st.sets.length/target,1);
  var ex={name:item.name,calories:calAdj((item.cal||0)*frac),type:"session",id:sid,sets:st.sets.length,partial:true};
  dsEncodeSets(ex,st.sets);
  var actualSecs=dsComputeActualSecs(item, st); if(actualSecs!=null) ex.actualSecs=actualSecs;
  if(st.sets[0].ts) ex.startTs=st.sets[0].ts;
  if(st.sets[st.sets.length-1].ts) ex.endTs=st.sets[st.sets.length-1].ts;
  dsAddEx(day,ex); saveDay(day); }
function dsLogComplete(item){ if(!item)return; var day=getDay(), sid="sess_"+item.id, st=dsItemState(item.id);
  day.exercises=day.exercises.filter(function(e){return e.id!==sid;});
  var ex={name:item.name,calories:(item.log==="cardio"&&st._cal!=null?st._cal:calAdj(item.cal)),type:"session",id:sid,done:true};
  if(st.sets&&st.sets.length){ ex.sets=st.sets.length; dsEncodeSets(ex,st.sets); }
  else if(st.mins){ ex.reps=st.mins+" min"; }
  var actualSecs=dsComputeActualSecs(item, st); if(actualSecs!=null) ex.actualSecs=actualSecs;
  else if(item.log==="cardio" && st.mins){ ex.actualSecs=st.mins*60; }
  // Start/end timestamp for the export: real per-set clock times when they exist (strength
  // work), otherwise derive a start by walking actualSecs back from the moment it was marked done.
  if(st.sets&&st.sets.length&&st.sets[0].ts){ ex.startTs=st.sets[0].ts; ex.endTs=st.sets[st.sets.length-1].ts||Date.now(); }
  else { ex.endTs=Date.now(); ex.startTs=ex.actualSecs!=null?(ex.endTs-ex.actualSecs*1000):ex.endTs; }
  dsAddEx(day,ex); saveDay(day);
}
function dsUnlog(id){ var day=getDay(), sid="sess_"+id;
  var gone=day.exercises.filter(function(e){return e.id===sid;})[0];
  if(gone){
    dsSetTomb(day,gone);
  }
  day.exercises=day.exercises.filter(function(e){return e.id!==sid;}); saveDay(day); }

function dsLastTime(id){ var sid="sess_"+id; var local=null;
  var keys=Object.keys(appData).filter(function(k){return k<activeDate&&appData[k]&&appData[k].exercises&&appData[k].exercises.some(function(e){return e.id===sid;});}).sort();
  if(keys.length){ var lk=keys[keys.length-1], arr=appData[lk].exercises;
    for(var i=arr.length-1;i>=0;i--){ if(arr[i].id===sid){ local={date:lk,reps:dsCleanField(arr[i].reps),load:dsCleanField(arr[i].load),rir:arr[i].rir,repsL:arr[i].repsL,repsR:arr[i].repsR,myo:arr[i].myo,sets:arr[i].sets}; break; } } }
  var cloud=(typeof DS_CLOUD_LAST!=="undefined")?DS_CLOUD_LAST[id]:null;
  if(cloud && cloud.date<activeDate && (!local || cloud.date>local.date)){
    return {reps:cloud.reps,load:cloud.load,rir:(cloud.rir!==""&&cloud.rir!=null?cloud.rir:null)};
  }
  return local ? {reps:local.reps,load:local.load,rir:local.rir} : null;
}
// ── PROGRESSIVE OVERLOAD SUGGESTIONS ─────────────────────────────────────
// v537: per-set table (mockup style). Read-only view of the same data the stepper + Log set
// button already write; the logging flow itself is unchanged.
function dsSetTableHtml(item,lt,st,target){
  var uni=lt&&lt.repsL!=null&&lt.repsR!=null&&lt.repsL!==''&&lt.repsR!=='';
  var sp=function(v){ return (v==null||v==='')?[]:String(v).split('/'); };
  var pL=uni?sp(lt.repsL):[], pR=uni?sp(lt.repsR):[], pA=lt?sp(lt.reps):[];
  var n=Math.max(target,st.sets.length), rows='';
  // v557 (Dec 10 2026): Target column. Early sets = rep range, stop 1–2 reps short; last set =
  // to failure on isolation moves, 1 rep short on compounds (hips/low back stay safe).
  var rr=null; try{ rr=dsRepRange(item.id); }catch(e){ftCaught(e,'dsSetTableHtml');}
  var comp=false; try{ comp=dsIsCompound(item); }catch(e){ftCaught(e,'dsSetTableHtml');}
  var ease=false; try{ ease=String(item.id).indexOf('gym-')===0&&dsGymIntro(); }catch(e){ftCaught(e,'dsSetTableHtml');}
  var tgt=function(i){ if(!rr) return '\u2013'; if(ease&&i===target-1) return '<span class="ds-sttgt-last">3 short</span>'; if(i===target-1) return comp?'<span class="ds-sttgt-last">1 short</span>':'<span class="ds-sttgt-last fail">Fail</span>'; return (rr.lo===rr.hi?String(rr.lo):rr.lo+'\u2013'+rr.hi); };
  for(var i=0;i<n;i++){
    var prev=uni?((pL[i]||'\u2013')+' / '+(pR[i]||'\u2013')):(pA[i]||'\u2013');
    var s=st.sets[i], done=!!s, cur=done?((s.repsL!=null&&s.repsR!=null)?(s.repsL+' / '+s.repsR):s.reps):'';
    rows+='<div class="ds-strow'+(done?' done':'')+(i===st.sets.length?' next':'')+'"><span>'+(i+1)+'</span><span class="ds-stprev">'+prev+'</span><span class="ds-sttgt">'+tgt(i)+'</span><span class="ds-stcur">'+(done?cur:(i===st.sets.length?'up next':''))+'</span><span class="ds-stchk">'+(done?'\u2713':'')+'</span></div>';
  }
  var planned=0; st.sets.forEach(function(x){ planned+=(+x.reps||0); });
  return '<div class="ds-settable"><div class="ds-strow ds-sthead"><span>Set</span><span>Last '+(function(){try{return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(activeDate+'T12:00:00').getDay()];}catch(e){return '';}})()+'</span><span>Target</span><span>Reps</span><span>Done</span></div>'+(rr?'<div class="ds-sttip">'+(ease?'Stop about 3 reps short on every set':'Stop 1\u20132 reps short until the last set')+'</div>':'')+((lt&&lt.load)?'<div class="ds-stload">Last time: <b>'+lt.load+'</b></div>':'')+rows
    +'<div class="ds-stfoot"><span>'+Math.min(st.sets.length,target)+' of '+target+' sets complete</span>'+(planned?'<span class="ds-sttot">'+planned+' reps logged</span>':'')+'</div></div>';
}
function dsParseLastRir(lt){
  if(!lt||lt.rir==null||lt.rir==='') return null;
  var parts=(''+lt.rir).split('/').map(function(x){return x==='4+'?4:parseFloat(x);}).filter(function(x){return !isNaN(x);});
  if(!parts.length) return null;
  return parts.reduce(function(a,b){return a+b;},0)/parts.length; // average RIR across sets
}
// v535: reps per set. Unilateral sessions store L+R combined in .reps, so use the weaker side.
function dsSetReps(lt){
  if(!lt) return [];
  var sp=function(s){ return (''+(s==null?'':s)).split('/').map(function(x){return parseFloat(x);}); };
  if(lt.repsL!=null&&lt.repsR!=null&&lt.repsL!==''&&lt.repsR!==''){
    var L=sp(lt.repsL), R=sp(lt.repsR);
    return L.map(function(l,i){ var r=R[i]; return isNaN(l)?r:(isNaN(r)?l:Math.min(l,r)); }).filter(function(x){return !isNaN(x);});
  }
  return sp(lt.reps).filter(function(x){return !isNaN(x);});
}
function dsParseLastReps(lt){
  if(lt&&lt.repsL!=null&&lt.repsR!=null&&lt.repsL!==''&&lt.repsR!==''){ var u=dsSetReps(lt); if(u.length) return u.reduce(function(a,b){return a+b;},0)/u.length; }
  if(!lt||lt.reps==null||lt.reps==='') return null;
  var parts=(''+lt.reps).split('/').map(function(x){return parseFloat(x);}).filter(function(x){return !isNaN(x);});
  if(!parts.length) return null;
  return parts.reduce(function(a,b){return a+b;},0)/parts.length;
}
function dsHistoryN(id,n){
  var sid="sess_"+id;
  var keys=Object.keys(appData).filter(function(k){return k<activeDate&&appData[k]&&appData[k].exercises&&appData[k].exercises.some(function(e){return e.id===sid;});}).sort();
  keys=keys.slice(-n); // most recent n, ascending chronological order
  return keys.map(function(k){
    var arr=appData[k].exercises;
    for(var i=arr.length-1;i>=0;i--){ if(arr[i].id===sid) return {date:k,reps:arr[i].reps,load:arr[i].load,rir:arr[i].rir,repsL:arr[i].repsL,repsR:arr[i].repsR,myo:arr[i].myo,sets:arr[i].sets,partial:arr[i].partial}; }
    return null;
  }).filter(Boolean);
}
// ── WEEKLY VOLUME PER MUSCLE GROUP ───────────────────────────────────────
// Approximate weekly volume landmarks (working sets/week): [MEV, MAV-high].
// Broadly consistent with commonly-published RP ranges (MEV ~8-12, MRV ~20-25 for
// large muscle groups) for the standard groups below — Chest, Back, Shoulders,
// Biceps, Triceps, Quads, Hamstrings, Glutes, Calves. Adductors and Shins were
// removed from tracking entirely: RP doesn't publish landmarks for either, so
// there was no real MEV/MAV to check volume against — the old entries were
// unsourced guesses dressed up as data. The exercises themselves (tibialis
// raises, adductor work) are still in the program; they just no longer count
// toward a muscle-group volume total that doesn't exist.
// Per RP's own framework, these numbers are meant to be a starting point that gets
// recalibrated against your actual recovery over time — not a fixed ground truth,
// so don't read the "in range" color-coding as more certain than it is.
var MUSCLE_LANDMARKS={
  Chest:[8,20],Back:[10,22],Shoulders:[8,20],'Rear Delts':[8,20],Traps:[6,16],
  Biceps:[6,20],Triceps:[6,20],Forearms:[4,16],
  Quads:[8,20],Hamstrings:[6,18],Glutes:[6,18],Calves:[8,20],
  Core:[6,20]
};
function dsMuscleVolBandRowsHtml(v){
  return DS_MV_ORDER.map(function(m){
    var land=MUSCLE_LANDMARKS[m]||[8,20];
    var LO=land[0], HI=land[1], MAX=HI+6; // headroom scaled per muscle, band placed at this muscle's own MEV\u2013MAV
    var val=Math.round((v[m]||0)*10)/10;
    var pct=Math.min(val/MAX,1)*100;
    var cls=val===0?'ds-mv-low':(val<LO?'ds-mv-mid':(val>HI?'ds-mv-high':'ds-mv-good'));
    var open=(DS_MV_BREAKDOWN_OPEN===m);
    var row='<div class="ds-mvrow" style="cursor:pointer" onclick="dsToggleMvBreakdown(\''+m.replace(/'/g,"\\'")+'\')"><span class="ds-mvname">'+m+'</span>'+
      '<div class="ds-mvbar"><div class="ds-mvband" style="left:'+(LO/MAX*100)+'%;width:'+((HI-LO)/MAX*100)+'%"></div>'+
      '<div class="ds-mvfill '+cls+'" style="width:'+pct+'%"></div></div>'+
      '<span class="ds-mvval">'+(val%1===0?val.toFixed(0):val.toFixed(1))+'</span></div>';
    if(open) row+=dsMvBreakdownHtml(m);
    return row;
  }).join('');
}
// A muscle can read below MEV simply because the sets that cover it are
// scheduled later in the week and have not been performed yet. Telling someone
// to "add 2-3 sets" in that case makes them double up on volume that is already
// on the calendar, so look ahead before giving that advice.
function dsScheduledAheadFor(muscle,days){
  days=days||7;
  var out={sets:0, days:[], moves:[]};
  var now=new Date();
  for(var i=1;i<=days;i++){
    var dt=new Date(now); dt.setDate(now.getDate()+i);
    var dk=localDateKey(dt);
    var sk=dsRealSessionKey(dk);
    var S=DS_SESSIONS[sk]; if(!S||!S.moves) continue;
    var dayHit=false;
    S.moves.forEach(function(m){
      var mv=DS_MV[m.id]; if(!mv||!(mv[muscle]>0)) return;
      var sets=(m.sets||0)*mv[muscle];
      if(sets<=0) return;
      out.sets+=sets; dayHit=true;
      if(out.moves.indexOf(m.name)<0) out.moves.push(m.name);
    });
    if(dayHit && out.days.indexOf(sk)<0) out.days.push(sk);
  }
  return out;
}
function dsWeeklyMuscleVolume(mode){
  // mode: 'rolling' (default, trailing 7 days) or 'calendar' (Mon-Sun this week)
  var keys = (mode==='calendar') ? dsMVDateKeysCalendarWeek() : dsMVDateKeysRolling();
  return dsMVWeek(keys);
}
function dsProteinMealRowsHtml(pm){
  var total=DS_MEAL_WINDOWS.reduce(function(s,w){return s+(pm[w.label]||0);},0);
  return DS_MEAL_WINDOWS.map(function(w){
    var v=pm[w.label]||0;
    var pct=total? (v/total*100) : 0;
    var flag = total>0 && pct>50;
    var color = flag?'#fbbf24':'#6fcf97';
    return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'
      +'<div style="width:78px;font-size:11px;color:#ccc;flex:0 0 auto">'+w.label+'</div>'
      +'<div style="flex:1;height:8px;background:#ffffff10;border-radius:4px;overflow:hidden"><div style="width:'+Math.min(pct,100)+'%;height:100%;background:'+color+'"></div></div>'
      +'<div style="width:56px;text-align:right;font-size:11px;color:'+color+';font-weight:700;flex:0 0 auto">'+v.toFixed(0)+'g</div>'
      +'</div>';
  }).join('')
  + (total>0 ? (function(){
      var maxW=DS_MEAL_WINDOWS.reduce(function(a,w){return (pm[w.label]||0)>(pm[a.label]||0)?w:a;},DS_MEAL_WINDOWS[0]);
      var maxPct = pm[maxW.label]/total*100;
      if(maxPct>50) return '<div style="font-size:11px;color:#fbbf24;margin-top:6px">'+Math.round(maxPct)+'% of today\u2019s protein is in '+maxW.label+' \u2014 spreading into 3\u20134 doses improves the muscle-protein-synthesis response vs back-loading it into one meal</div>';
      return '<div style="font-size:11px;color:#6fcf97;margin-top:6px">Protein looks reasonably spread across meals today</div>';
    })() : '<div style="font-size:11px;color:#888;margin-top:6px">No food logged yet today</div>');
}
function dsRenderProteinMeal(){
  var host=document.getElementById('dash-protein-meal');
  if(!host) return;
  var proteinByMeal=dsProteinByMealToday(activeDate);
  var pmOpen=!!window.__dsPmOpen; var pmOld=host.querySelector('details.ds-mvwrap'); if(pmOld) pmOpen=pmOld.open;
  host.innerHTML =
    '<div class="card">'
    +'<details class="ds-mvwrap"'+(pmOpen?' open':'')+' ontoggle="window.__dsPmOpen=this.open"><summary class="ds-mvsum" style="font-size:12px;font-weight:700;color:#ddd;cursor:pointer">Protein by Meal \u2014 Today <span class="ds-mvhint" style="font-size:11px;color:#888;font-weight:400">inferred from log time</span></summary>'
    +'<div style="font-size:11px;color:#888;margin:8px 0 10px">Spreading protein into 3\u20134 doses of ~0.3\u20130.4g/kg improves MPS response vs back-loading it into 1\u20132 meals</div>'
    +dsProteinMealRowsHtml(proteinByMeal)
    +'</details>'
    +'</div>';
}
function dsRenderMuscleVolume(){
  var host=document.getElementById('volume-tab-host');
  var naHost=document.getElementById('volume-needs-attention');
  if(!host) return; // only rendered when the Volume tab exists/is visited
  var rollingVol=dsWeeklyMuscleVolume('rolling');

  // Needs Attention: muscles below MEV (red/'low'/'none') in the rolling 7-day view — most actionable list, shown first
  if(naHost){
    var order=DS_MV_ORDER;
    var flagged=order.map(function(m){
      var v=rollingVol[m]||0; var land=MUSCLE_LANDMARKS[m]||[8,20];
      return {m:m,v:v,land:land,status:v===0?'none':(v<land[0]?'low':'ok')};
    }).filter(function(r){return r.status!=='ok';});
    // Split the flagged list: sets already on the calendar vs nothing scheduled.
    flagged.forEach(function(r){
      var ahead=dsScheduledAheadFor(r.m,7);
      r.ahead=ahead;
      r.covered=(r.v+ahead.sets)>=r.land[0];
    });
    var missing=flagged.filter(function(r){return !r.covered;});
    var scheduled=flagged.filter(function(r){return r.covered;});
    if(!flagged.length){
      naHost.innerHTML='<div class="card" style="border:1px solid #6fcf9740"><div style="font-size:12px;font-weight:700;color:#6fcf97">\u2713 Every muscle is at or above its minimum this week</div></div>';
    } else {
      var h='';
      if(missing.length){
        h+='<div class="card" style="border:1px solid #f8717140">'
          +'<div style="font-size:12px;font-weight:700;color:#f87171;margin-bottom:6px">\u26A0\uFE0F Needs Attention \u2014 below MEV even after what\u2019s scheduled</div>'
          +missing.map(function(r){
            var tot=r.v+r.ahead.sets, gap=Math.max(0,r.land[0]-tot);
            return '<div style="font-size:11px;color:#ccc;margin-top:4px"><b>'+r.m+'</b> '+r.v.toFixed(1)+'/'+r.land[0]
              +(r.ahead.sets>0
                ? ' \u2192 '+tot.toFixed(1)+' once '+r.ahead.days.map(function(d){return d.charAt(0).toUpperCase()+d.slice(1,3);}).join(' + ')+' '+(r.ahead.days.length>1?'are':'is')+' done \u00b7 still ~'+Math.ceil(gap)+' sets short'
                  +'<div style="color:#888">'+r.ahead.moves.join(', ')+'</div>'
                : ' \u00b7 nothing scheduled in the next 7 days')
              +'</div>';
          }).join('')
          +'<div style="font-size:11px;color:#888;margin-top:6px">Add the missing direct sets (or a set to what\u2019s already scheduled) before adding volume anywhere else</div>'
          +'</div>';
      }
      if(scheduled.length){
        h+='<div class="card" style="border:1px solid #fbbf2440">'
          +'<div style="font-size:12px;font-weight:700;color:#fbbf24;margin-bottom:6px">\u23F1 Below MEV \u2014 but already on the calendar</div>'
          +scheduled.map(function(r){
            var a=r.ahead;
            var dayTxt=a.days.map(function(d){return DS_DAYLABEL[d]||d;}).join(' + ');
            return '<div style="font-size:11px;color:#ccc;margin-bottom:5px">'
              +'<b>'+r.m+'</b> '+r.v.toFixed(1)+'/'+r.land[0]
              +' <span style="color:#888">\u2192 '+(r.v+a.sets).toFixed(1)+' once '+dayTxt+' '+(a.days.length>1?'are':'is')+' done</span>'
              +'<div style="font-size:11px;color:#8b8b9c;margin-top:1px">'+a.moves.join(', ')+'</div></div>';
          }).join('')
          +'<div style="font-size:11px;color:#888;margin-top:4px">No action needed \u2014 do not add sets on top of these, just run the sessions as programmed.</div>'
          +'</div>';
      }
      naHost.innerHTML=h;
    }
  }

  var activeVol = rollingVol;
  var activeLabel = 'Rolling 7 days \u00b7 updates daily';

  host.innerHTML =
    '<div class="card">'
    +'<div style="font-size:12px;font-weight:700;color:#ddd;margin-bottom:2px">Weekly Volume by Muscle</div>'
    +'<div style="font-size:11px;color:#888;margin-bottom:10px">'+activeLabel+' \u00b7 band = each muscle\u2019s estimated MEV\u2013MAV (starting estimates \u2014 adjust to your recovery) \u00b7 red = below \u00b7 teal = in range \u00b7 amber = above</div>'
    +dsMuscleVolBandRowsHtml(activeVol)
    +'</div>';
}
/* ── Stick-figure setup diagrams (side view). Keyed by exercise/variant NAME. ── */
var DS_PIC_THUMB=false;  // v319: exercise-library thumbnails — no titles, tags or notes, cropped tight
/* v464: auto-upgrade for the older figures — any two-panel figure drawn without the new-style fields gets the
   moving limb coloured orange, a hand/elbow marker, a drawn door + anchor where the band leaves the body,
   and the motion arrow between panels, so every exercise reads the same way. */
var DS_PIC_NAME='';
var DS_ARROW_VERBS=['Press','Row','Pull','Curl','Raise','Fly','Squat','Lunge','Extend','Thrust','Bridge','Hinge','Crunch','Rotate','Shrug','Squeeze','Lift','Push','Step','Sweep','Lower','Kick','Reach','Open'];
function dsAutoNew(P,notes){
  if(P.length!==2||P.some(function(p){ return p.work; })) return;
  var a=P[0], b=P[1], off=b.cx-a.cx;
  function same(x,y){ if(!x&&!y) return true; if(!x||!y||x.length!==y.length) return false;
    for(var i=0;i<x.length;i++){ if(Math.abs(x[i][0]-(y[i][0]-off))>2||Math.abs(x[i][1]-y[i][1])>2) return false; } return true; }
  var keys=['arm','arm2','legs','legs2'];
  var mv=keys.filter(function(k){ return (a[k]||b[k])&&!same(a[k],b[k]); });
  var am=mv.filter(function(k){ return /arm/.test(k); }); if(am.length) mv=am;
  if(!mv.length) mv=keys.filter(function(k){ return a[k]&&b[k]; }).slice(0,1);
  P.forEach(function(p){
    var w=[]; mv.forEach(function(k){ if(p[k]){ w.push(p[k]); p[k]=null; } }); p.work=w;
    var w0=w[0];
    if(w0&&/arm/.test(mv[0])){ p.hand=w0[w0.length-1]; if(w0.length>=3) p.elbow=w0[1]; }
    var dx=p.cx-95;
    [p.band,p.band2].forEach(function(bd){
      if(!bd||p.anchor) return;
      [bd[0],bd[bd.length-1]].forEach(function(e){
        if(p.anchor) return; var rx=e[0]-dx;
        if(rx<=16||rx>=174){
          var L=rx<=16; p.props=(p.props||[]).concat([{t:'rect',x:(L?2:180)+dx,y:30,w:8,h:222,rx:2}]);
          p.anchor=[(L?14:176)+dx,Math.min(e[1],246)-2];
        }
      });
    });
  });
  var txt=(notes||[]).join(' ')+' '+(a.title||'')+' '+(b.title||''), lab='Move', nm=String(DS_PIC_NAME||'');
  var byName=[[/Push-?up/i,'Lower'],[/Curl/i,'Curl'],[/Triceps|Extension/i,'Extend'],[/Pallof|Press/i,'Press'],[/Row/i,'Row'],[/Calf|Lateral Raise/i,'Raise'],
    [/Rear Delt|Fly/i,'Fly'],[/Thrust|Bridge/i,'Bridge'],[/Lunge|Split/i,'Step'],[/Squat/i,'Squat'],[/Crunch|Sit-Up/i,'Crunch'],[/Rotation|Pronation/i,'Rotate'],[/Shrug/i,'Shrug'],[/Pull-Apart/i,'Pull'],[/Adductor/i,'Lift']];
  for(var j=0;j<byName.length;j++){ if(byName[j][0].test(nm)){ txt=byName[j][1]+' '+txt; break; } }
  for(var i=0;i<DS_ARROW_VERBS.length;i++){ if(new RegExp('\\b'+DS_ARROW_VERBS[i],'i').test(txt)){ lab=DS_ARROW_VERBS[i]; break; } }
  if(!a.arrow){ a.arrow=true; a.arrowLabel=a.arrowLabel||lab; }
}
function dsPic(panels,notes){
  var _th=DS_PIC_THUMB; if(_th) notes=[];
  dsAutoNew(panels,notes);
  var H=286+notes.length*18;
  var s=_th?'<svg viewBox="0 26 380 232" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" style="display:block">'
    :'<svg viewBox="0 0 380 '+H+'" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" style="display:block;max-width:420px">';
  var _ng=panels.some(function(p){ return p.noGround; });
  if(!_ng) s+='<line x1="8" y1="252" x2="372" y2="252" stroke="#3a3a5a" stroke-width="2"/>';
  s+='<line x1="190" y1="34" x2="190" y2="252" stroke="#3a3a5a" stroke-width="2" stroke-dasharray="3 5"/>';
  function path(pts){ return pts.map(function(p,i){ return (i?'L':'M')+p[0]+' '+p[1]; }).join(' '); }
  panels.forEach(function(p){
    if(!_th) s+='<text x="'+p.cx+'" y="22" text-anchor="middle" fill="#f0f0f0" style="font:600 13px system-ui,sans-serif">'+p.title+'</text>';
    /* v369 new-style figures: props (bench, ball, door) are drawn first, then the body; the working arm is
       coloured (p.work), the band's anchor is marked (p.anchor), and labels sit beside the part they describe. */
    (p.props||[]).forEach(function(o){
      if(o.t==='rect') s+='<rect x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" rx="'+(o.rx==null?3:o.rx)+'" fill="rgba(138,138,168,0.14)" stroke="#8a8aa8" stroke-width="2"/>';
      else if(o.t==='circ') s+='<circle cx="'+o.x+'" cy="'+o.y+'" r="'+o.r+'" fill="rgba(138,138,168,0.14)" stroke="#8a8aa8" stroke-width="2"/>';
    });
    (p.lines||[]).forEach(function(l){ s+='<line x1="'+l[0]+'" y1="'+l[1]+'" x2="'+l[2]+'" y2="'+l[3]+'" stroke="#8a8aa8" stroke-width="4" stroke-linecap="round"/>'; });
    var body='fill="none" stroke="#e8e8f0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
    s+='<circle cx="'+p.head[0]+'" cy="'+p.head[1]+'" r="13" '+body+'/>';
    s+='<path d="'+path(p.torso)+'" '+body+'/>';
    if(p.legs) s+='<path d="'+path(p.legs)+'" '+body+'/>';
    if(p.legs2) s+='<path d="'+path(p.legs2)+'" '+body+'/>';
    if(p.arm) s+='<path d="'+path(p.arm)+'" '+body+'/>';
    if(p.arm2) s+='<path d="'+path(p.arm2)+'" '+body+'/>';
    (p.work||[]).forEach(function(w){ s+='<path d="'+path(w)+'" fill="none" stroke="#ff8a5b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'; });
    (p.circles||[]).forEach(function(c){ s+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+c[2]+'" fill="none" stroke="#8a8aa8" stroke-width="4"/>'; });
    if(p.band) s+='<path d="'+path(p.band)+'" fill="none" stroke="#2dd4a7" stroke-width="'+(p.bw||3)+'" stroke-linecap="round" stroke-linejoin="round"/>';
    if(p.band2) s+='<path d="'+path(p.band2)+'" fill="none" stroke="#2dd4a7" stroke-width="'+(p.bw||3)+'" stroke-linecap="round" stroke-linejoin="round"/>';
    if(p.anchor) s+='<rect x="'+(p.anchor[0]-9)+'" y="'+p.anchor[1]+'" width="18" height="5" rx="2" fill="#2dd4a7"/>';
    if(p.hand) s+='<circle cx="'+p.hand[0]+'" cy="'+p.hand[1]+'" r="5" fill="#ff8a5b"/>';
    if(p.elbow) s+='<circle cx="'+p.elbow[0]+'" cy="'+p.elbow[1]+'" r="3.5" fill="#232325" stroke="#ff8a5b" stroke-width="2"/>';
    if(!_th){
      /* v377 auto label placement: nudge any tag/label that would sit on the body, band, props or another label */
      var _ob=[];
      function _seg(a,b){ var n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3)); for(var i=0;i<=n;i++) _ob.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]); }
      function _pl(pts){ if(pts) for(var i=1;i<pts.length;i++) _seg(pts[i-1],pts[i]); }
      function _ci(cx,cy,r){ var n=Math.max(8,Math.ceil(2*Math.PI*r/3)); for(var i=0;i<n;i++) _ob.push([cx+r*Math.cos(2*Math.PI*i/n),cy+r*Math.sin(2*Math.PI*i/n)]); }
      _ci(p.head[0],p.head[1],13); _pl(p.torso); _pl(p.legs); _pl(p.legs2); _pl(p.arm); _pl(p.arm2); _pl(p.band); _pl(p.band2);
      (p.work||[]).forEach(_pl); (p.lines||[]).forEach(function(l){ _seg([l[0],l[1]],[l[2],l[3]]); });
      (p.circles||[]).forEach(function(c){ _ci(c[0],c[1],c[2]); });
      (p.props||[]).forEach(function(o){ if(o.t==='circ') _ci(o.x,o.y,o.r); else { _seg([o.x,o.y],[o.x+o.w,o.y]); _seg([o.x,o.y+o.h],[o.x+o.w,o.y+o.h]); _seg([o.x,o.y],[o.x,o.y+o.h]); _seg([o.x+o.w,o.y],[o.x+o.w,o.y+o.h]); } });
      if(p.hand) _ci(p.hand[0],p.hand[1],5);
      if(p.anchor) _seg([p.anchor[0]-9,p.anchor[1]+2],[p.anchor[0]+9,p.anchor[1]+2]);
      if(panels[0]&&panels[0].arrow) _seg([170,84],[210,104]);
      var _lo=p.cx-93, _hi=p.cx+91, _placed=[];
      function _box(x,y,len,anc){ var w=len*5.8; var x0=anc==='middle'?x-w/2:(anc==='end'?x-w:x); return [x0-2,y-10,x0+w+2,y+3]; }
      function _hit(b){ for(var i=0;i<_ob.length;i++){ var q=_ob[i]; if(q[0]>b[0]-3&&q[0]<b[2]+3&&q[1]>b[1]-3&&q[1]<b[3]+3) return true; } for(var j=0;j<_placed.length;j++){ var o=_placed[j]; if(b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]) return true; } return false; }
      function _place(t,anc){
        var len=String(t[2]).length, w=len*5.8, best=null;
        var dys=[0,-14,14,-28,28,-42,42,-56,56,-70,70];
        var xs=[t[0]]; if(anc!=='end'&&anc!=='middle'){ xs.push(_lo+2,_hi-w); }
        for(var xi=0;xi<xs.length&&!best;xi++) for(var di=0;di<dys.length&&!best;di++){
          var x=xs[xi], y=t[1]+dys[di]; var b=_box(x,y,len,anc);
          if(b[0]<_lo-2||b[2]>_hi+2||b[1]<30||b[3]>272) continue;
          if(!_hit(b)) best=[x,y,b];
        }
        if(!best){ var b0=_box(t[0],t[1],len,anc); best=[t[0],t[1],b0]; }
        _placed.push(best[2]); return [best[0],best[1]];
      }
      (p.tags||[]).forEach(function(t){ var q=_place(t,''); s+='<text x="'+q[0]+'" y="'+q[1]+'" fill="#2dd4a7" style="font:500 11px system-ui,sans-serif">'+t[2]+'</text>'; });
      (p.labels||[]).forEach(function(t){ var q=_place(t,t[3]||''); s+='<text x="'+q[0]+'" y="'+q[1]+'" fill="#a8a8ad"'+(t[3]?' text-anchor="'+t[3]+'"':'')+' style="font:500 11px system-ui,sans-serif">'+t[2]+'</text>'; });
    }
  });
  if(!_th && panels[0] && panels[0].arrow){
    s+='<defs><marker id="dsarr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M2 1L8 5L2 9" fill="none" stroke="#a8a8ad" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>'
      +'<line x1="174" y1="100" x2="206" y2="100" stroke="#a8a8ad" stroke-width="1.6" marker-end="url(#dsarr)"/>'
      +'<text x="190" y="90" text-anchor="middle" fill="#a8a8ad" style="font:500 11px system-ui,sans-serif">'+(panels[0].arrowLabel||'Curl')+'</text>';
  }
  notes.forEach(function(n,i){ s+='<text x="8" y="'+(292+i*18)+'" fill="#a8a8ad" style="font:500 12px system-ui,sans-serif">'+n+'</text>'; });
  return s+'</svg>';
}
// DS_SETUPPICS lives in data-figures.js
/* v369 new-style biceps figures: orange working arm, drawn props, labels beside the part, band + anchor in teal. */
function dsBayesianPic(){
  var st={head:[95,60],torso:[[95,76],[95,146]],legs:[[95,146],[98,200],[95,246],[112,246]],
    props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[12,246],elbow:[78,140],tags:[[8,268,'Low door anchor']]};
  return dsPic2(
    dsMk(st,{title:'Bottom (full stretch)',arrow:true,work:[[[95,86],[78,140],[60,186]]],hand:[60,188],band:[[12,248],[60,192]],
      labels:[[8,126,'Elbow'],[8,140,'stays back']]}),
    dsMk(st,{title:'Top (squeeze)',work:[[[95,86],[78,140],[112,104]]],hand:[112,104],band:[[12,248],[112,106]],bw:4,
      labels:[[8,126,'Elbow'],[8,140,'stays back'],[126,100,'Squeeze']]}),
    ['Face away from the door, band taut, upper arm never moves','Curl up, squeeze 1 sec, lower over 3 sec']);
}
DS_SETUPPICS['Bayesian Curl']=DS_SETUPPICS['Bayesian Curl (low anchor)'];   // alias, so the exercise library lists it once

function dsBallPreacherPic(){
  var D=-10;
  function m(p){ return [p[0]+D,p[1]]; }
  function ms(a){ return a.map(m); }
  var bp={head:m([124,152]),torso:ms([[66,200],[126,178],[125,166]]),legs:ms([[66,200],[62,246],[18,246]]),
    props:[{t:'rect',x:184+D,y:110,w:5,h:142,rx:1},{t:'circ',x:144+D,y:217,r:35}],anchor:m([183,247]),elbow:m([158,180])};
  var ball=[144+D,221,'Ball','middle'];
  return dsPic2(
    dsMk(bp,{title:'Bottom (full stretch)',arrow:true,work:[ms([[126,178],[158,180],[178,205]])],hand:m([178,207]),band:ms([[178,211],[183,247]]),
      labels:[ball,[172,128,'Door','end'],[4,112,'Arm rests'],[4,126,'on the ball']]}),
    dsMk(bp,{title:'Top (squeeze)',work:[ms([[126,178],[158,180],[150,150]])],hand:m([150,150]),band:ms([[150,154],[176,160],[183,190],[183,247]]),bw:4,
      labels:[ball,[4,112,'Elbow stays'],[4,126,'on the ball'],[122,132,'Squeeze']]}),
    ['Ball against a closed door, upper arms resting on it','Curl up, squeeze 1 sec, lower over 3 sec']);
}
/* ── Batch 2: frame-coordinate diagrams (panel B is the same frame shifted 190px right) ── */
function dsSh(p,o){
  var q={}; for(var k in p) q[k]=p[k];
  function pt(a){ return [a[0]+o,a[1]]; }
  ['torso','legs','legs2','arm','arm2','band','band2'].forEach(function(k){ if(p[k]) q[k]=p[k].map(pt); });
  if(p.head) q.head=pt(p.head);
  if(p.circles) q.circles=p.circles.map(function(c){ return [c[0]+o,c[1],c[2]]; });
  if(p.lines) q.lines=p.lines.map(function(l){ return [l[0]+o,l[1],l[2]+o,l[3]]; });
  if(p.tags) q.tags=p.tags.map(function(t){ return [t[0]+o,t[1],t[2]]; });
  if(p.work) q.work=p.work.map(function(w){ return w.map(pt); });
  if(p.props) q.props=p.props.map(function(r){ var c={}; for(var k in r) c[k]=r[k]; c.x=r.x+o; return c; });
  if(p.labels) q.labels=p.labels.map(function(t){ return [t[0]+o,t[1],t[2],t[3]]; });
  if(p.anchor) q.anchor=pt(p.anchor);
  if(p.hand) q.hand=pt(p.hand);
  if(p.elbow) q.elbow=pt(p.elbow);
  q.cx=95+o; return q;
}
function dsPic2(a,b,notes){ a.cx=95; return dsPic([a,dsSh(b,190)],notes); }
var DS_STD={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[95,192],[95,246],[112,246]]};
var DS_HNG={head:[146,98],torso:[[129,109],[75,140]],legs:[[75,140],[88,194],[95,246],[112,246]]};
function dsMk(base,over){ var o={}; for(var k in base) o[k]=base[k]; for(var j in over) o[j]=over[j]; return o; }
// v344: forearm pronation/supination (band) — seated side view on the left of each panel, end-on hand view on the right.
// End-on view = looking down the forearm toward the fingers: the long line is the palm, the small circle is the thumb.
function dsElbowRotPic(kind){
  var fig={head:[40,90],torso:[[40,106],[40,190]],legs:[[40,190],[92,190],[96,244],[112,244]],
    arm:[[40,118],[54,162],[104,183]],lines:[[10,197,70,197],[14,197,14,252],[66,197,66,252]],band:[[112,246],[104,185]]};
  function hand(palmY,thumbX,thumbY,vertical){
    var L=vertical?[[150,114,150,166]]:[[130,palmY,170,palmY]];
    return {lines:L,circles:[[150,140,22],[thumbX,thumbY,5]]};
  }
  function panel(title,h,tags){
    var o=dsMk(fig,{title:title,lines:fig.lines.concat(h.lines),circles:h.circles,tags:tags});
    return o;
  }
  if(kind==='iso'){
    return dsPic2(
      panel('Start (thumb up)',hand(0,150,112,true),[[120,194,'Thumb up']]),
      panel('Hold here',hand(0,150,112,true),[[120,194,'Press into'],[120,208,'the band']]),
      ['Elbow on your thigh, rotate to mid-range and hold','30–45 sec · 3–5 rounds · mild effort only']);
  }
  return dsPic2(
    panel('Start (palm up)',hand(122,172,140,false),[[120,194,'Thumb out'],[120,208,'Palm up']]),
    panel('End (palm down)',hand(158,128,140,false),[[120,194,'Thumb in'],[120,208,'Palm down']]),
    ['Forearm on your knee, band under your foot and in your fist','Rotate palm up to down · 3–4 sec back · switch band side']);
}
DS_SETUPPICS['Elbow — Band Pronation/Supination']=function(){ return dsElbowRotPic(); };
DS_SETUPPICS['Elbow — Forearm Pronation/Supination (band)']=function(){ return dsElbowRotPic(); };
DS_SETUPPICS['Isometric Pronation Hold']=function(){ return dsElbowRotPic('iso'); };
// v345: Single-Leg Band Extension \u2014 band on one ankle, other foot planted; panel B is the same frame shifted right.
DS_SETUPPICS['Single-Leg Band Extension']=function(){ return dsPic2(
  {title:'Start (knee bent)',head:[72,90],torso:[[72,106],[72,190]],legs:[[72,190],[122,190],[108,236],[126,236]],legs2:[[72,190],[122,190],[128,246],[146,246]],arm:[[72,118],[84,160],[92,196]],lines:[[40,197,112,197],[46,197,46,252],[106,197,106,252]],band:[[8,250],[110,238]],tags:[[8,268,'Low anchor'],[134,214,'Other foot'],[134,228,'planted']]},
  {title:'Top (leg level)',head:[72,90],torso:[[72,106],[72,190]],legs:[[72,190],[122,190],[168,190],[176,190]],legs2:[[72,190],[122,190],[128,246],[146,246]],arm:[[72,118],[84,160],[92,196]],lines:[[40,197,112,197],[46,197,46,252],[106,197,106,252]],band:[[8,250],[168,192]],bw:4,tags:[[8,268,'Low anchor'],[102,172,'Squeeze 1 sec']]},
  ['Loop around ONE ankle, thigh stays planted','1 sec up \u00b7 1 sec squeeze \u00b7 3 sec down \u00b7 weaker leg first']); };
// Band External Rotation — front view, working arm on the left, door anchor on the right at
// elbow height. Band runs across the belly: hand starts across the body, finishes rotated out.
/* v571: Right Arm Tendon Rehab figures (shown inside the rehab card). */
DS_SETUPPICS['Rehab \u2014 Prone External Rotation']=function(){
  var st={head:[30,206],torso:[[46,218],[138,218]],legs:[[138,218],[182,218]],props:[{t:'rect',x:14,y:228,w:44,h:5,rx:2}],tags:[[8,262,'Face down on the floor']]};
  return dsPic2(
    dsMk(st,{title:'Start (fist on floor)',arrow:true,arrowLabel:'Lift',work:[[[84,218],[84,218],[52,224]]],hand:[52,225],elbow:[84,218],labels:[[70,190,'Elbow stays down']]}),
    dsMk(st,{title:'Hold (fist lifted)',work:[[[84,218],[84,218],[56,188]]],hand:[56,186],bw:4,elbow:[84,218],labels:[[70,170,'Press elbow into floor']]}),
    ['Elbow at 90° in line with the shoulder, blade back and down','Lift the fist, hold, lower slowly · no weight']); };
DS_SETUPPICS['Rehab \u2014 Bayesian Biceps Isometric']=function(){
  var st={head:[95,60],torso:[[95,76],[95,146]],legs:[[95,146],[98,200],[95,246],[112,246]],
    props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[12,246],elbow:[78,140],tags:[[8,268,'Low door anchor']]};
  return dsPic2(
    dsMk(st,{title:'Start (arm behind, stretched)',arrow:true,arrowLabel:'Lift',work:[[[95,86],[78,140],[60,186]]],hand:[60,188],band:[[12,248],[60,192]],labels:[[8,126,'Elbow'],[8,140,'stays back']]}),
    dsMk(st,{title:'Hold (wrist level)',work:[[[95,86],[78,140],[118,140]]],hand:[118,140],band:[[12,248],[118,142]],bw:4,labels:[[8,126,'Elbow'],[8,140,'stays back'],[130,118,'Squeeze']]}),
    ['Face away from the door, band taut, upper arm stays back','Hold 30 s, squeeze, don\u2019t move \u00b7 then lower slowly']); };
DS_SETUPPICS['Rehab \u2014 Standing Biceps Eccentric']=function(){
  var st={head:[95,60],torso:[[95,76],[95,146]],legs:[[95,146],[98,200],[95,246],[112,246]],tags:[[8,268,'Abs and glutes tight']]};
  return dsPic2(
    dsMk(st,{title:'Top (left hand helps)',arrow:true,arrowLabel:'Lower',work:[[[95,86],[95,140],[122,106]]],arm2:[[95,88],[102,134],[126,116]],hand:[122,106],elbow:[95,140],band:[[100,248],[122,108]],circles:[[126,100,6]]}),
    dsMk(st,{title:'Bottom (full stretch)',work:[[[95,86],[95,140],[100,190]]],hand:[100,192],elbow:[95,140],band:[[100,248],[100,194]],bw:4,circles:[[100,198,6]],labels:[[112,150,'Lower over'],[112,164,'3\u20135 sec']]}),
    ['Right arm lowers, left hand only helps it up','Moderate load · about 5 slow lowers']); };
DS_SETUPPICS['Band External Rotation']=function(){
  var fr={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[84,192],[82,246],[70,246]],legs2:[[95,138],[106,192],[108,246],[120,246]],
    lines:[[184,96,184,156]],circles:[[184,126,4]]};
  return dsPic2(
  dsMk(fr,{title:'Start (hand across belly)',arm:[[95,88],[86,126],[124,126]],band:[[124,126],[180,126]],
    tags:[[4,150,'Elbow pinned'],[4,166,'to your side'],[112,112,'Door anchor']]}),
  dsMk(fr,{title:'Finish (rotated out)',arm:[[95,88],[86,126],[48,126]],band:[[48,126],[180,126]],bw:4,
    tags:[[4,150,'Elbow stays put'],[4,166,'Squeeze 1 sec'],[112,112,'Door anchor']]}),
  ['Elbow pinned with a towel roll, door anchor at elbow height','Rotate out 2 sec, back 3 sec · light band']); };
DS_SETUPPICS['Band-Assisted Sit-Up']=function(){
  var lg={legs:[[108,238],[132,192],[154,238],[168,238]],lines:[[184,200,184,252]],circles:[[184,232,4]]};
  return dsPic2(
  dsMk(lg,{title:'Down (lying back)',head:[28,234],torso:[[44,238],[108,238]],arm:[[50,236],[88,220],[124,206]],band:[[124,206],[180,232]],
    tags:[[4,84,'Feet under a couch'],[4,100,'Band taut at the bottom']]}),
  dsMk(lg,{title:'Up (sitting tall)',head:[96,150],torso:[[108,238],[100,172]],arm:[[100,182],[128,194],[150,204]],band:[[150,204],[180,232]],bw:4,
    tags:[[4,84,'Band helps you up'],[4,100,'3 sec back down']]}),
  ['Feet under a couch, band anchored low past your feet','Roll up slowly, 3 sec down · SI joint: stop at any pinch']); };
DS_SETUPPICS['Banded Upright Row']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Bottom',arm:[[95,88],[100,120],[108,150]],band:[[108,248],[108,152]],tags:[[4,150,'Hands at thighs']]}),
  dsMk(DS_STD,{title:'Top',arm:[[95,88],[126,84],[108,106]],band:[[108,248],[108,108]],bw:4,tags:[[4,150,'Elbows lead']]}),
  ['Stand on the band, pull up with elbows higher than hands','Stop at shoulder height · 1 sec up · 3 sec down']); };
DS_SETUPPICS['Banded Shrug']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Bottom',arm:[[95,88],[99,120],[104,150]],band:[[106,248],[104,152]],tags:[[4,150,'Arms straight']]}),
  dsMk(DS_STD,{title:'Top',torso:[[95,68],[95,138]],arm:[[95,80],[99,118],[104,148]],band:[[106,248],[104,150]],bw:4,tags:[[4,150,'Shrug up']]}),
  ['Stand on the band, lift shoulders straight up, no rolling','1 sec squeeze · 3 sec down · neck long']); };
DS_SETUPPICS['Straight-Arm Ball Pullover']=function(){
  var lie={head:[38,190],torso:[[54,196],[124,196]],legs:[[124,196],[152,168],[158,246],[175,246]],lines:[[16,210,134,210],[26,210,26,252],[124,210,124,252]]};
  return dsPic2(
  dsMk(lie,{title:'Start (over chest)',arm:[[54,196],[54,160],[54,122]],tags:[[64,128,'Ball']]}),
  dsMk(lie,{title:'Stretch (overhead)',arm:[[54,196],[54,158],[10,150]],bw:4,tags:[[16,138,'Ball']]}),
  ['Upper back on the bench, hips up, arms almost straight','Reach back to stretch the lats · 3 sec back']); };
DS_SETUPPICS['Overhead Press']=function(){
  var fr={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[84,192],[82,246],[70,246]],legs2:[[95,138],[106,192],[108,246],[120,246]]};
  return dsPic2(
  dsMk(fr,{title:'Start (at shoulders)',arrow:true,arrowLabel:'Press',work:[[[88,90],[62,114],[70,84]],[[102,90],[128,114],[120,84]]],band:[[76,248],[70,86]],band2:[[114,248],[120,86]],labels:[[8,150,'Handles at'],[8,164,'shoulders']],tags:[[8,268,'Stand on the tube']]}),
  dsMk(fr,{title:'Top (locked out)',work:[[[88,90],[72,62],[70,38]],[[102,90],[118,62],[120,38]]],band:[[76,248],[70,40]],band2:[[114,248],[120,40]],bw:4,labels:[[8,150,'Ribs down']],tags:[[8,268,'Stand on the tube']]}),
  ['Press straight up, ribs down','Slow 3 sec down · squeeze at the top']); };
DS_SETUPPICS['Band Floor Press']=function(){
  var lie={head:[26,238],torso:[[44,246],[112,246]],legs:[[112,246],[150,204],[174,246]],tags:[[78,150,'Tube under'],[78,164,'your upper back']]};
  return dsPic2(
  dsMk(lie,{title:'Bottom (elbows down)',arrow:true,arrowLabel:'Press',work:[[[50,243],[70,246],[74,194]]],hand:[74,194],elbow:[70,246],band:[[62,250],[74,196]],labels:[[40,270,'Elbows touch the floor']]}),
  dsMk(lie,{title:'Top (lockout)',work:[[[50,243],[52,176]]],hand:[52,176],band:[[62,250],[52,178]],bw:4,labels:[[66,184,'Lock out']]}),
  ['Elbows about 45° from your ribs','Press up, then 3 sec back down']); };
DS_SETUPPICS['Standing Band Chest Press']=function(){
  var stag={head:[102,60],torso:[[100,76],[95,138]],legs:[[95,138],[112,192],[118,246],[135,246]]};
  return dsPic2(
  dsMk(stag,{title:'Start (at chest)',arm:[[100,88],[88,110],[112,100]],band:[[8,98],[112,100]],tags:[[4,196,'Anchor at chest']]}),
  dsMk(stag,{title:'Top (arms straight)',arm:[[100,88],[130,94],[160,98]],band:[[8,98],[160,98]],bw:4,tags:[[4,196,'Staggered stance']]}),
  ['Anchor behind you at chest height, staggered stance','Press straight out · 1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['Standing Band Chest Press (pyramid)']=function(){
  var stag={head:[102,60],torso:[[100,76],[95,138]],legs:[[95,138],[112,192],[118,246],[135,246]]};
  return dsPic2(
  dsMk(stag,{title:'Start (stretch)',arm:[[100,88],[88,110],[112,100]],band:[[8,98],[112,100]],tags:[[4,196,'Anchor at chest']]}),
  dsMk(stag,{title:'Top (arms straight)',arm:[[100,88],[130,94],[160,98]],band:[[8,98],[160,98]],bw:4,tags:[[4,196,'Staggered stance']]}),
  ['Anchor behind you at chest height, elbows about 45°','Pyramid 15 · 10–12 · 8–10 · 3 sec down, 1 sec squeeze']); };
DS_SETUPPICS['Banded Chest Press (anchor)']=DS_SETUPPICS['Standing Band Chest Press'];
/* v433 new-style figures for the push-up replacements: door on the left, anchor marked, orange working arm. */
var DS_SPLIT={head:[104,60],torso:[[102,76],[96,140]],legs:[[96,140],[78,194],[64,246],[80,246]],legs2:[[96,140],[120,194],[126,246],[142,246]]};
DS_SETUPPICS['High-to-Low Band Press']=function(){
  var door=[{t:'rect',x:2,y:34,w:8,h:218,rx:2}];
  return dsPic2(
    dsMk(DS_SPLIT,{title:'Start (stretch)',arrow:true,arrowLabel:'Press',props:door,anchor:[12,38],
      work:[[[102,88],[74,114],[118,100]]],elbow:[74,114],hand:[118,100],band:[[12,42],[118,100]],
      labels:[[8,60,'Top of door'],[118,120,'Elbow back'],[118,134,'~45°']]}),
    dsMk(DS_SPLIT,{title:'Finish (low, together)',props:door,anchor:[12,38],
      work:[[[102,88],[122,112],[142,136]]],elbow:[122,112],hand:[142,136],band:[[12,42],[142,136]],bw:4,
      labels:[[118,64,'Squeeze 1 sec']]}),
    ['Face away from a high anchor, split stance, band taut at the start','Press down toward your belly button · 1 sec squeeze · 3 sec back']); };
DS_SETUPPICS['Low-to-High Band Fly']=function(){
  var door=[{t:'rect',x:2,y:34,w:8,h:218,rx:2}];
  return dsPic2(
    dsMk(DS_SPLIT,{title:'Start (low, stretched)',arrow:true,arrowLabel:'Sweep up',props:door,anchor:[12,242],
      work:[[[102,88],[86,122],[72,150]]],elbow:[86,122],hand:[72,150],band:[[12,244],[72,152]],
      labels:[[18,96,'Arms low'],[18,110,'and back'],[18,226,'Bottom of door']]}),
    dsMk(DS_SPLIT,{title:'Top (eye level)',props:door,anchor:[12,242],
      work:[[[102,88],[124,82],[146,64]]],elbow:[124,82],hand:[146,64],band:[[12,244],[146,66]],bw:4,
      labels:[[18,226,'Bottom of door'],[132,110,'Elbows stay'],[132,124,'slightly bent']]}),
    ['Face away from a low anchor, split stance, elbow bend locked','Sweep up and together · 1–2 sec squeeze · lower slowly']); };
DS_SETUPPICS['Banded Hip Thrust']=function(){
  var bn={lines:[[14,190,72,190],[22,190,22,252],[64,190,64,252]],head:[36,168]};
  return dsPic2(
  dsMk(bn,{title:'Bottom',torso:[[50,182],[108,232]],legs:[[108,232],[146,192],[150,246],[167,246]],tags:[[100,166,'Band across hips']]}),
  dsMk(bn,{title:'Top (squeeze)',torso:[[50,182],[108,190]],legs:[[108,190],[150,192],[150,246],[167,246]],bw:4,tags:[[100,166,'Squeeze glutes']]}),
  ['Upper back on the bench, band across your hips','Heels drive, chin tucked · 1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['Banded Good Morning']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Top (standing)',arm:[[95,88],[106,98],[98,84]],band:[[108,248],[98,82]],tags:[[4,150,'Band on back']]}),
  dsMk(DS_HNG,{title:'Bottom (hips back)',arm:[[129,109],[138,120],[130,112]],band:[[108,248],[130,110]],bw:4,tags:[[4,150,'Hips back']]}),
  ['Stand on the band, loop over your upper back','Hips back, back flat, soft knees · 1 sec up · 3 sec down']); };
DS_SETUPPICS['Romanian Deadlift (Bilateral)']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Top (standing)',arm:[[95,88],[100,120],[108,152]],band:[[110,248],[108,154]],tags:[[4,150,'Band taut']]}),
  dsMk(DS_HNG,{title:'Bottom (hips back)',arm:[[129,109],[132,160],[130,205]],band:[[110,248],[130,207]],bw:4,tags:[[4,150,'Flat back']]}),
  ['Stand on the band, hips back, back flat','Lower until the hamstrings load · 3 sec down']); };
DS_SETUPPICS['Triceps Pushdown']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Top (elbows bent)',arm:[[95,88],[92,118],[114,112]],band:[[112,34],[114,112]],tags:[[4,150,'High anchor']]}),
  dsMk(DS_STD,{title:'Bottom (lockout)',arm:[[95,88],[92,118],[110,150]],band:[[112,34],[110,150]],bw:4,tags:[[4,150,'Elbows pinned']]}),
  ['Anchor high, elbows pinned, only the forearms move','1 sec squeeze · 3 sec up']); };
DS_SETUPPICS['Banded Overhead Triceps Extension']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Bottom (stretched)',head:[110,64],arm:[[95,88],[93,40],[78,68]],band:[[8,232],[78,68]],tags:[[4,196,'Low anchor']]}),
  dsMk(DS_STD,{title:'Top (lockout)',head:[110,64],arm:[[95,88],[94,52],[96,24]],band:[[8,232],[96,26]],bw:4,tags:[[4,196,'Elbows by ears']]}),
  ['Face away from a low anchor, elbows by your ears','Only the forearms move · 1 sec up · 3 sec down']); };
DS_SETUPPICS['Rear Delts / Face Pull']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Start (arms out)',arm:[[95,88],[125,84],[155,80]],band:[[176,80],[155,80]],tags:[[4,150,'Anchor at face']]}),
  dsMk(DS_STD,{title:'Pull (elbows high)',arm:[[95,88],[80,80],[113,72]],band:[[176,80],[113,72]],bw:4,tags:[[4,150,'Elbows high']]}),
  ['Anchor at face height, pull to your face, elbows high','1 sec squeeze · 3 sec back']); };
DS_SETUPPICS['Banded Bulgarian Split Squat']=function(){
  var bn=[[28,202,64,202],[34,202,34,252],[58,202,58,252]];
  return dsPic2(
  {title:'Top',head:[100,60],torso:[[100,76],[100,138]],legs:[[100,138],[118,192],[120,246],[137,246]],legs2:[[100,138],[80,184],[50,199]],arm:[[100,88],[108,120],[114,150]],band:[[124,248],[114,152]],lines:bn,tags:[[4,44,'Rear foot up']]},
  {title:'Bottom',head:[98,104],torso:[[98,120],[95,178]],legs:[[95,178],[130,190],[122,246],[139,246]],legs2:[[95,178],[74,220],[50,199]],arm:[[98,130],[108,152],[114,176]],band:[[124,248],[114,178]],bw:4,lines:bn,tags:[[4,56,'Knee over toes']]},
  ['Rear foot on the bench, band under the front foot','Torso tall, drop straight down · 3 sec down, 1 sec pause']); };
DS_SETUPPICS['Bent-Over Row']=function(){ return dsPic2(
  dsMk(DS_HNG,{title:'Bottom (arms long)',arm:[[129,109],[132,160],[130,205]],band:[[108,248],[130,207]],tags:[[4,150,'Flat back']]}),
  dsMk(DS_HNG,{title:'Top (elbows back)',arm:[[129,109],[104,140],[122,150]],band:[[108,248],[122,152]],bw:4,tags:[[4,150,'Pull to belly']]}),
  ['Stand on the band, hinge flat, pull elbows to your hips','Torso still · 1 sec squeeze · 3 sec down']); };

/* ── Batch 3: more side-view and front-view setup diagrams ── */
var DS_FRONT={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[80,192],[76,246]],legs2:[[95,138],[110,192],[114,246]]};
var DS_SQTOP={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[95,192],[95,246],[112,246]]};
var DS_SQBOT={head:[100,82],torso:[[99,98],[82,178]],legs:[[82,178],[132,196],[95,246],[112,246]]};
DS_SETUPPICS['Banded Push-ups']=function(){
  var top={head:[152,140],torso:[[135,152],[55,192]],legs:[[55,192],[22,246]],arm:[[135,152],[138,200],[138,246]]};
  var bot={head:[152,214],torso:[[135,222],[55,232]],legs:[[55,232],[22,246]],arm:[[135,224],[112,238],[138,246]]};
  return dsPic2(
  dsMk(top,{title:'Top (arms straight)',tags:[[4,120,'Band across']],band:[[138,246],[110,168]]}),
  dsMk(bot,{title:'Bottom (chest low)',tags:[[4,120,'Elbows 45°']],bw:4,band:[[138,246],[110,226]]}),
  ['Band over your upper back, body in one straight line','Chest to the floor, elbows about 45° back']); };
DS_SETUPPICS['Bicep Curl']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Bottom (arms long)',arm:[[95,88],[98,120],[101,150]],band:[[108,248],[101,152]],tags:[[4,150,'Stand on band']]}),
  dsMk(DS_STD,{title:'Top (squeeze)',arm:[[95,88],[92,122],[118,98]],band:[[108,248],[118,100]],bw:4,tags:[[4,150,'Elbows pinned']]}),
  ['Stand on the band, palms forward, elbows pinned','1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['Standing Calf Raise']=function(){
  var tp={head:[95,48],torso:[[95,64],[95,126]],legs:[[95,126],[95,180],[97,232],[114,246]]};
  return dsPic2(
  dsMk(DS_STD,{title:'Bottom (heels down)',tags:[[4,150,'Full stretch']]}),
  dsMk(tp,{title:'Top (on toes)',bw:4,tags:[[4,150,'2-sec squeeze']]}),
  ['Rise high onto the toes and pause 2 sec','Lower slowly to a full stretch']); };
DS_SETUPPICS['Single-Leg Calf Raise']=function(){
  var blk=[[60,240,112,240],[60,240,60,252],[112,240,112,252]];
  var b={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[95,190],[96,244],[114,240]],legs2:[[95,138],[80,186],[62,176]],lines:blk};
  var t={head:[95,48],torso:[[95,64],[95,126]],legs:[[95,126],[95,178],[97,226],[114,240]],legs2:[[95,126],[80,174],[62,164]],lines:blk};
  return dsPic2(
  dsMk(b,{title:'Bottom (heel below)',tags:[[4,150,'Heel off the edge']]}),
  dsMk(t,{title:'Top (on toes)',bw:4,tags:[[4,150,'2-sec squeeze']]}),
  ['One foot on a step edge, drop the heel for a full stretch','Rise high, squeeze 2 sec · switch legs between sets']); };
DS_SETUPPICS['Banded Squat']=function(){ return dsPic2(
  dsMk(DS_SQTOP,{title:'Top (standing)',arm:[[95,88],[125,90],[148,90]],tags:[[4,150,'Mini band at knees']]}),
  dsMk(DS_SQBOT,{title:'Bottom',arm:[[97,108],[130,108],[150,108]],bw:4,tags:[[4,150,'Knees push out']]}),
  ['Mini band above your knees, sit back and down, chest tall','Push the knees out against the band']); };
DS_SETUPPICS['Goblet Squat']=function(){ return dsPic2(
  dsMk(DS_SQTOP,{title:'Top (standing)',arm:[[95,88],[112,108],[104,92]],circles:[[112,90,9]],tags:[[4,150,'Weight at chest']]}),
  dsMk(DS_SQBOT,{title:'Bottom',arm:[[97,108],[120,132],[112,116]],circles:[[122,114,9]],bw:4,tags:[[4,150,'Elbows inside knees']]}),
  ['Weight tight to your chest, sit straight down','Chest tall, drive up through the heels']); };
DS_SETUPPICS['Stability Ball Leg Curl']=function(){
  var arms=[[46,240],[70,246],[92,248]];
  return dsPic2(
  {title:'Start (legs long)',head:[24,242],torso:[[42,240],[100,200]],legs:[[100,200],[172,206]],arm:arms,circles:[[176,228,22]],tags:[[4,190,'Hips high']]},
  {title:'Curled in',head:[24,242],torso:[[42,240],[100,200]],legs:[[100,200],[140,172],[122,206]],arm:arms,circles:[[122,228,22]],bw:4,tags:[[4,190,'Hips stay high']]},
  ['Heels on the ball, hips bridged and kept high','Curl the ball toward your glutes · roll out over 3 sec']); };
DS_SETUPPICS['Elevated Tibialis Raise']=function(){
  var w=[[28,34,28,252]];
  var st={head:[46,60],torso:[[46,76],[46,138]],legs:[[46,138],[64,192],[76,246],[96,246]],lines:w};
  var up={head:[46,60],torso:[[46,76],[46,138]],legs:[[46,138],[64,192],[76,246],[96,232]],lines:w};
  return dsPic2(
  dsMk(st,{title:'Bottom (toes down)',tags:[[104,150,'Heels planted']]}),
  dsMk(up,{title:'Top (toes up)',bw:4,tags:[[104,150,'Pause 1 sec']]}),
  ['Back on a wall, heels planted, pull toes to your shins','Pause 1 sec · lower over 2–3 sec']); };
DS_SETUPPICS['Kneeling Band Crunch']=function(){
  var kn={legs:[[90,170],[104,246],[60,246]]};
  return dsPic2(
  dsMk(kn,{title:'Top (tall)',head:[95,86],torso:[[90,170],[92,102]],arm:[[92,110],[106,100],[100,82]],band:[[112,6],[102,84]],tags:[[4,150,'High anchor']]}),
  dsMk(kn,{title:'Crunched',head:[136,130],torso:[[90,170],[98,132],[122,124]],arm:[[112,124],[126,140],[130,128]],band:[[112,6],[130,130]],bw:4,tags:[[4,150,'Ribs to hips']]}),
  ['Kneel facing away from a high anchor, hands by your head','Curl ribs to hips · hips stay put · return slowly']); };
DS_SETUPPICS['Jump Squat']=function(){
  var air={head:[95,34],torso:[[95,50],[95,112]],legs:[[95,112],[95,166],[95,218],[112,222]],arm:[[95,62],[106,48],[112,32]]};
  var qs={head:[98,74],torso:[[98,90],[84,158]],legs:[[84,158],[126,186],[95,246],[112,246]],arm:[[97,100],[76,120],[64,146]]};
  return dsPic2(
  dsMk(qs,{title:'Load (quarter squat)',tags:[[4,150,'Arms swing back']]}),
  dsMk(air,{title:'Airborne',bw:4,tags:[[4,150,'Land soft']]}),
  ['Quarter squat, arms back, explode up','Land on the toes, knees bending · reset between reps']); };
DS_SETUPPICS['Hollow Body Hold']=function(){
  var arms=[[46,240],[26,242],[8,244]];
  return dsPic2(
  {title:'Start (flat)',head:[30,238],torso:[[46,240],[110,240]],legs:[[110,240],[172,240]],arm:arms,tags:[[40,208,'Low back flat']]},
  {title:'Hold (dish shape)',head:[36,212],torso:[[50,222],[110,244]],legs:[[110,244],[176,222]],arm:[[50,222],[30,214],[10,208]],bw:4,tags:[[64,190,'Ribs down']]},
  ['Press the low back flat, lift shoulders and legs a few inches','Lower the legs if your back lifts off the floor']); };
/* v378 yoga-flow figures: 90/90 (seen from above) and pigeon / reclined figure-4 (side view) */
DS_SETUPPICS['90/90 Hip Switches']=function(){
  var tp={noGround:true,head:[95,56],torso:[[95,72],[95,168]],arm:[[66,92],[124,92]]};
  return dsPic2(
  dsMk(tp,{title:'Right leg in front',legs2:[[95,168],[44,170],[52,122]],work:[[[95,168],[146,198],[94,222]]],labels:[[8,244,'Seen from above · you face down']],tags:[[100,238,'Front shin'],[4,112,'Back shin']]}),
  dsMk(tp,{title:'Switch: left leg in front',legs2:[[95,168],[146,170],[138,122]],work:[[[95,168],[44,198],[96,222]]],labels:[[8,244,'Seen from above · you face down']],tags:[[4,238,'Front shin'],[112,112,'Back shin']]}),
  ['Both knees bent to 90° · front shin across, back shin behind','Rotate slowly through center to switch · hands on the floor']); };
DS_SETUPPICS['Pigeon Pose (or Reclined Figure-4)']=function(){
  return dsPic2(
  {title:'Pigeon (front shin folded)',head:[116,112],torso:[[114,128],[110,222]],legs:[[110,222],[40,244]],work:[[[110,222],[172,232],[122,246]]],arm:[[114,146],[140,196],[142,246]],tags:[[4,206,'Back leg long']],labels:[[176,222,'Front shin']]},
  {title:'Easier: reclined figure-4',head:[30,226],torso:[[46,232],[110,232]],legs:[[110,232],[134,192],[156,232]],work:[[[110,232],[176,184],[140,198]]],tags:[[30,196,'Ankle on knee']],labels:[[96,168,'Knee falls out']]},
  ['Pigeon: front shin angled forward, back leg long, hips square','Too much? Lie back and cross an ankle over the knee']); };
(function(){
  var pa=function(){ return dsPic2(
    dsMk(DS_FRONT,{title:'Start (hands close)',arm:[[95,88],[80,90],[68,90]],arm2:[[95,88],[110,90],[122,90]],band:[[68,90],[122,90]],tags:[[4,150,'Arms straight']]}),
    dsMk(DS_FRONT,{title:'Pulled apart',arm:[[95,88],[60,90],[26,90]],arm2:[[95,88],[130,90],[164,90]],band:[[26,90],[164,90]],bw:4,tags:[[4,150,'Squeeze shoulder blades']]}),
    ['Band at chest height, arms straight, pull it apart','Squeeze 1 sec · 3 sec back · no shrug or lean']); };
  DS_SETUPPICS['Band Pull-Apart']=pa;
  DS_SETUPPICS['Chest — Pull-Apart / Fly']=function(){ return dsPic2(
    dsMk(DS_FRONT,{title:'Open (stretch)',arm:[[95,88],[60,90],[26,90]],arm2:[[95,88],[130,90],[164,90]],band:[[26,90],[164,90]],bw:4,tags:[[4,150,'Chest open']]}),
    dsMk(DS_FRONT,{title:'Squeeze (hands together)',arm:[[95,88],[80,94],[92,94]],arm2:[[95,88],[110,94],[98,94]],band:[[92,94],[98,94]],tags:[[4,150,'Squeeze the chest']]}),
    ['Tube at chest height, arms slightly bent, open wide','Squeeze together · 1 sec squeeze · 3 sec back']); };
})();
DS_SETUPPICS['Banded Lateral Walk']=function(){
  var q={head:[95,66],torso:[[95,82],[95,144]],arm:[[95,94],[78,112],[92,132]],arm2:[[95,94],[112,112],[98,132]]};
  return dsPic2(
  dsMk(q,{title:'Start (quarter squat)',legs:[[95,144],[84,194],[80,246]],legs2:[[95,144],[106,194],[110,246]],band:[[84,194],[106,194]],tags:[[4,150,'Band above knees']]}),
  dsMk(q,{title:'Step out',legs:[[95,144],[84,194],[80,246]],legs2:[[95,144],[128,194],[150,246]],band:[[84,194],[128,194]],bw:4,tags:[[4,150,'Stay low']]}),
  ['Mini band above the knees, quarter squat, step sideways','Keep tension on the band · knees do not cave']); };

DS_SETUPPICS['Standing Band Fly (stretch-biased)']=function(){ return dsPic2(
  dsMk(DS_TOP,{title:'Open (stretched)',arm:[[68,162],[44,152],[26,150]],arm2:[[122,162],[146,152],[164,150]],band:[[95,236],[26,150]],band2:[[95,236],[164,150]],anchor:[95,236],bw:4,tags:[[4,268,'Anchor behind you'],[4,46,'Seen from above · you face up']]}),
  dsMk(DS_TOP,{title:'Hug (hands together)',arm:[[68,162],[74,128],[91,102]],arm2:[[122,162],[116,128],[99,102]],band:[[95,236],[91,102]],band2:[[95,236],[99,102]],anchor:[95,236],tags:[[4,268,'Elbows slightly bent'],[4,46,'Seen from above · you face up']]}),
  ['Anchor behind you at chest height, split stance','Slight elbow bend, hug handles together · stay pain-free']); };

/* ── Batch 4 (group 1): push, pull, hinge, leg and arm variants ── */
function dsBlk(x1,x2,y){ return [[x1,y,x2,y],[x1,y,x1,252],[x2,y,x2,252]]; }
DS_SETUPPICS['Deficit Push-up']=function(){
  var blk=dsBlk(126,150,236);
  return dsPic2(
  {title:'Top (arms straight)',head:[152,128],torso:[[135,140],[55,180]],legs:[[55,180],[22,246]],arm:[[135,140],[138,190],[138,234]],lines:blk,tags:[[4,120,'Hands on blocks']]},
  {title:'Bottom (below the hands)',head:[152,238],torso:[[135,242],[55,240]],legs:[[55,240],[22,246]],arm:[[135,242],[112,246],[138,236]],lines:blk,bw:4,tags:[[4,120,'Chest sinks lower']]},
  ['Hands on blocks, straight body, chest passes hand level','Pause 1 sec in the stretch, then press']); };
DS_SETUPPICS['Incline Push-up (counter/desk)']=function(){
  var cn=[{t:'rect',x:130,y:192,w:58,h:60,rx:3}];
  return dsPic2(
  {title:'Top (arms straight)',arrow:true,arrowLabel:'Lower',head:[152,120],torso:[[140,132],[82,189]],legs:[[82,189],[24,246]],props:cn,work:[[[137,136],[150,190]]],hand:[150,190],labels:[[8,126,'Body in one'],[8,140,'straight line'],[134,228,'Sturdy'],[134,242,'edge']]},
  {title:'Bottom (chest to edge)',head:[162,166],torso:[[148,176],[82,211]],legs:[[82,211],[16,246]],props:cn,work:[[[145,180],[122,174],[150,190]]],hand:[150,190],elbow:[122,174],labels:[[8,126,'Chest to'],[8,140,'the edge'],[134,228,'Sturdy'],[134,242,'edge']]},
  ['Elbows about 45° back, not flared wide','Stop 2–3 reps before your form breaks']); };
DS_SETUPPICS['Standard-Grip Incline Press']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Start (at chest)',arm:[[95,88],[92,114],[112,104]],band:[[8,212],[112,104]],tags:[[4,240,'Door anchor, low']]}),
  dsMk(DS_STD,{title:'Top (press up and out)',arm:[[95,88],[128,70],[158,50]],band:[[8,212],[158,52]],bw:4,tags:[[4,240,'Shoulder-width grip']]}),
  ['Anchor low on a door behind you, grip shoulder-width','Press up and out · 1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['Behind-Back Anchor Incline Press']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Start (at chest)',arm:[[95,88],[92,114],[112,104]],band:[[86,96],[112,104]],tags:[[4,150,'Band around your back']]}),
  dsMk(DS_STD,{title:'Top (press up and out)',arm:[[95,88],[128,70],[158,50]],band:[[86,96],[158,52]],bw:4,tags:[[4,150,'Even tension']]}),
  ['Band around your upper back, hands close at your chest','Press up and out · 1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['Behind-Back Anchor Press']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Start (at chest)',arm:[[95,88],[92,114],[112,104]],band:[[86,96],[112,104]],tags:[[4,150,'Band around your back']]}),
  dsMk(DS_STD,{title:'Top (arms straight)',arm:[[95,88],[130,94],[160,98]],band:[[86,96],[160,98]],bw:4,tags:[[4,150,'Thumbs looped through']]}),
  ['Band around your upper back, thumbs through the handles','Press straight out · 1 sec squeeze · 3 sec down']); };
/* v383 pulldown family and row: kneeling, facing a door on the left, orange working arm, one shared rig.
   dsKneelPic draws a kneeling figure; start/end give the elbow and hand of the working arm in each panel. */
function dsKneelPic(o){
  var s=o.shift||0, S=[98+s,104], ay=o.ay||11;
  var base={head:[95+s,86],torso:[[100+s,170],[98+s,102]],legs:[[100+s,170],[92+s,246],[154+s,246]],
    props:[{t:'rect',x:2,y:(o.door?o.door[0]:0),w:8,h:(o.door?o.door[1]:62),rx:2}],anchor:[14,ay-5],tags:[[14,268,o.tag||'High door anchor']]};
  return dsPic2(
    dsMk(base,{title:o.t1,arrow:true,arrowLabel:o.arrow||'Pull',work:[[S,o.start.e,o.start.h]],hand:o.start.h,elbow:o.start.e,band:[[14,ay],o.start.h],labels:(o.l1||[]).concat([[36+s,238,'Kneeling']])}),
    dsMk(base,{title:o.t2,work:[[S,o.end.e,o.end.h]],hand:o.end.h,elbow:o.end.e,band:[[14,ay],o.end.h],bw:4,labels:o.l2||[]}),
    o.notes);
}
function dsPulldownPic(o){
  o.start=o.start||{e:[72,66],h:[48,36]}; o.end=o.end||{e:[110,138],h:[80,114]};
  o.t1=o.t1||'Start (arms overhead)'; o.t2=o.t2||'Bottom (elbows down)';
  o.l2=o.l2||[[118,160,'Elbows to ribs']];
  return dsKneelPic(o);
}
DS_SETUPPICS['Underhand Pulldown']=function(){ return dsPulldownPic({notes:['Kneel facing a high door anchor, palms facing you','Elbows to your ribs · 1 sec squeeze · 3 sec up']}); };
DS_SETUPPICS['Overhand Pulldown']=function(){ return dsPulldownPic({notes:['Kneel facing a high door anchor, palms facing away','Elbows to your ribs · 1 sec squeeze · 3 sec up']}); };
DS_SETUPPICS['Kneeling Wide-Grip Pulldown']=function(){ return dsPulldownPic({l1:[[56,92,'Wide grip']],notes:['Kneel facing a high door anchor, hands wider than shoulders','Elbows down and back · 1 sec squeeze · 3 sec up']}); };
DS_SETUPPICS['Deep-Stretch Pulldown']=function(){ return dsPulldownPic({shift:26,t1:'Start (deep stretch)',start:{e:[90,68],h:[46,38]},end:{e:[136,138],h:[106,114]},l1:[[58,150,'Kneel farther back']],notes:['Kneel farther back, let the arms reach long overhead','Pull elbows to your ribs · feel the stretch each rep']}); };
DS_SETUPPICS['Kneeling Door-Anchored Row']=function(){ return dsKneelPic({ay:124,door:[112,140],tag:'Chest-height anchor',arrow:'Row',
  t1:'Start (arms long)',t2:'Pulled (elbows back)',start:{e:[74,116],h:[50,124]},end:{e:[124,128],h:[102,126]},
  l2:[[96,176,'Elbows back']],notes:['Kneel tall facing the door, step back until the band is taut','Squeeze the shoulder blades first · elbows to your ribs · slow return']}); };
DS_SETUPPICS['Straight-Arm Band Pullover']=function(){
  var hg={head:[44,98],torso:[[61,109],[115,140]],legs:[[115,140],[102,194],[95,246],[78,246]],
    props:[{t:'rect',x:2,y:0,w:8,h:62,rx:2}],anchor:[14,6],tags:[[14,268,'High door anchor']]};
  return dsPic2(
    dsMk(hg,{title:'Start (arms overhead)',arrow:true,arrowLabel:'Sweep',work:[[[61,110],[48,76],[36,44]]],hand:[36,44],band:[[14,11],[36,44]]}),
    dsMk(hg,{title:'Bottom (hands to thighs)',work:[[[61,110],[86,134],[108,158]]],hand:[108,158],band:[[14,11],[108,158]],bw:4,labels:[[120,184,'Elbows fixed']]}),
    ['Hinge forward about 45°, elbows in a slight fixed bend','Sweep hands to your thighs with the lats · control the way back']); };
DS_SETUPPICS['Single-Arm Lat Pulldown']=function(){ return dsPulldownPic({t1:'Start (long reach)',l1:[[56,92,'Reach up & across']],l2:[[118,160,'Elbow to your hip']],notes:['Kneel facing a high anchor, one handle, reach up and slightly across','Elbow down to your hip · 1 sec pause · 3 sec up · then switch sides']}); };
DS_SETUPPICS['Band Triceps Kickback']=function(){
  var hg={head:[44,98],torso:[[61,109],[115,140]],legs:[[115,140],[102,194],[95,246],[78,246]],
    props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[12,246],tags:[[8,268,'Low anchor in front']]};
  return dsPic2(
    dsMk(hg,{title:'Start (elbow bent)',arrow:true,arrowLabel:'Extend',work:[[[61,110],[90,128],[80,162]]],hand:[80,162],elbow:[90,128],band:[[12,248],[80,164]],labels:[[118,112,'Upper arm pinned']]}),
    dsMk(hg,{title:'Lockout (arm straight)',work:[[[61,110],[90,128],[122,148]]],hand:[122,148],elbow:[90,128],band:[[12,248],[122,150]],bw:4,labels:[[132,132,'Squeeze 1 sec']]}),
    ['Anchor low in front, hinge forward, upper arm pinned to your side','Only the elbow moves · straighten back · 1 sec squeeze · slow return']); };
DS_SETUPPICS['Door-Anchored Overhead Press']=function(){
  var fr={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[84,192],[82,246],[70,246]],legs2:[[95,138],[106,192],[108,246],[120,246]],
    props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[12,246],tags:[[8,268,'Low door anchor']]};
  return dsPic2(
    dsMk(fr,{title:'Start (at shoulders)',arrow:true,arrowLabel:'Press',work:[[[98,90],[116,112],[124,86]]],hand:[124,86],elbow:[116,112],band:[[12,248],[124,88]]}),
    dsMk(fr,{title:'Top (locked out)',work:[[[98,90],[116,60],[118,36]]],hand:[118,36],elbow:[116,60],band:[[12,248],[118,38]],bw:4,labels:[[132,150,'Ribs down']]}),
    ['Face away from a low anchor, band taut at your shoulders','Press straight up, ribs down · 3 sec back down']); };
DS_SETUPPICS['Standing Underfoot Press']=DS_SETUPPICS['Overhead Press'];       // same stand-on-the-tube setup
/* v384 Thursday figures in the two-panel style: drawn props (door, bench), orange working arm, labels beside the part. */
function dsDoorLow(){ return {props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[12,246],tags:[[8,268,'Low door anchor']]}; }
DS_SETUPPICS['Incline Close-Grip Press']=function(){
  var b=dsMk({head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[112,192],[118,246],[135,246]]},dsDoorLow());
  return dsPic2(
    dsMk(b,{title:'Start (at chest)',arrow:true,arrowLabel:'Press',work:[[[98,90],[112,112],[126,96]]],hand:[126,96],elbow:[112,112],band:[[12,248],[126,98]],labels:[[130,130,'Elbows tucked']]}),
    dsMk(b,{title:'Top (up and out)',work:[[[98,90],[128,72],[156,52]]],hand:[156,52],elbow:[128,72],band:[[12,248],[156,54]],bw:4,labels:[[130,130,'Squeeze up top']]}),
    ['Anchor low behind you, hands close, elbows tucked','Press up and out · 1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['Feet-Elevated Push-up']=function(){
  var bn={props:[{t:'rect',x:6,y:190,w:52,h:62,rx:3}],lines:[],tags:[[6,268,'Piano bench']]};
  var b=dsMk({},bn);
  return dsPic2(
    dsMk(b,{title:'Top (arms straight)',arrow:true,arrowLabel:'Lower',head:[152,150],torso:[[135,160],[82,172]],legs:[[82,172],[30,188]],work:[[[135,160],[138,204],[138,246]]],hand:[138,246],labels:[[62,140,'Feet on the bench']]}),
    dsMk(b,{title:'Bottom (chest low)',head:[152,218],torso:[[135,222],[82,206]],legs:[[82,206],[30,188]],work:[[[135,224],[112,238],[138,246]]],hand:[138,246],elbow:[112,238],bw:4,labels:[[62,172,'Elbows about 45°']]}),
    ['Feet on the piano bench, straight line heels to head','Chest passes your hands · pause 1 sec, then press']); };
(function(){
  /* front view: both band strands run down to the foot (or feet) holding the tube */
  function lr(title1,feet){
    var fr=(feet===1)?{head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[80,192],[76,246]],legs2:[[95,138],[110,192],[114,246]],tags:[[8,268,'One foot on the band']]}
                     :{head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[80,192],[76,246]],legs2:[[95,138],[110,192],[114,246]],tags:[[8,268,'Stand on the band']]};
    var lf=(feet===1)?[78,248]:[76,248], rf=(feet===1)?[78,248]:[114,248];
    return dsPic2(
      dsMk(fr,{title:'Bottom',arrow:true,arrowLabel:'Raise',work:[[[88,90],[84,122],[82,150]],[[102,90],[106,122],[108,150]]],hand:[82,152],elbow:null,band:[[82,152],lf],band2:[[108,152],rf],labels:[]}),
      dsMk(fr,{title:'Top (shoulder height)',work:[[[88,90],[66,88],[44,86]],[[102,90],[124,88],[146,86]]],hand:[44,88],band:[[44,88],lf],band2:[[146,88],rf],bw:4,labels:[[60,200,'Elbows lead']]}),
      [feet===1?'Stand on the band with one foot, handles at your sides':'Stand on the band, raise out to the sides, elbows lead','Stop at shoulder height, soft elbows · 3 sec down']);
  }
  DS_SETUPPICS['Lateral Raise']=function(){ return lr('',2); };
  DS_SETUPPICS['One-Foot Band Lateral Raise']=function(){ return lr('',1); };
})();
function dsHammerPic(){
  var st={head:[95,60],torso:[[95,76],[95,146]],legs:[[95,146],[98,200],[95,246],[112,246]],
    props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[12,246],elbow:[78,140],tags:[[8,268,'Low door anchor']]};
  return dsPic2(
    dsMk(st,{title:'Bottom (full stretch)',arrow:true,work:[[[95,86],[78,140],[60,186]]],hand:[60,188],band:[[12,248],[60,192]],labels:[[8,126,'Elbow'],[8,140,'stays back']]}),
    dsMk(st,{title:'Top (thumbs up)',work:[[[95,86],[78,140],[112,104]]],hand:[112,104],band:[[12,248],[112,106]],bw:4,labels:[[8,126,'Elbow'],[8,140,'stays back'],[126,100,'Squeeze']]}),
    ['Face away from the door, band taut, palms facing in','Curl with thumbs up · squeeze 1 sec · 3 sec down']);
}
DS_SETUPPICS['Hammer Curl']=function(){ return dsHammerPic(); };
DS_SETUPPICS['Banded Incline Skull Crusher']=function(){
  var b={head:[20,184],torso:[[34,186],[112,186]],legs:[[112,186],[148,200],[152,246],[169,246]],
    props:[{t:'rect',x:18,y:192,w:106,h:12,rx:3},{t:'rect',x:2,y:150,w:8,h:102,rx:2}],lines:[[26,204,26,252],[116,204,116,252]],anchor:[12,246],tags:[[8,268,'Low door anchor']]};
  return dsPic2(
    dsMk(b,{title:'Bottom (stretched)',arrow:true,arrowLabel:'Extend',work:[[[54,186],[42,138],[16,160]]],hand:[16,162],elbow:[42,138],band:[[12,248],[16,164]],labels:[[60,150,'Arms angled back']]}),
    dsMk(b,{title:'Top (lockout)',work:[[[54,186],[42,138],[30,92]]],hand:[30,94],elbow:[42,138],band:[[12,248],[30,96]],bw:4,labels:[[60,150,'Elbows stay put']]}),
    ['Head toward a low anchor, upper arms tilted back','Only the elbows bend · 2–3 sec down · stop at any pull']); };
DS_SETUPPICS['Band-Resisted Sit-Up (behind head)']=function(){
  var lg={legs:[[118,238],[140,192],[162,238],[176,238]],props:[{t:'rect',x:2,y:196,w:8,h:56,rx:2},{t:'rect',x:150,y:196,w:34,h:56,rx:3}],anchor:[12,232],tags:[[8,268,'Low door anchor']]};
  return dsPic2(
    dsMk(lg,{title:'Down (lying back)',arrow:true,arrowLabel:'Sit up',head:[46,234],torso:[[62,238],[118,238]],work:[[[68,236],[78,216],[52,224]]],hand:[52,224],band:[[12,234],[52,224]],labels:[[150,184,'Feet under']]}),
    dsMk(lg,{title:'Up (sitting tall)',head:[108,150],torso:[[118,238],[110,172]],work:[[[110,182],[128,166],[106,152]]],hand:[106,152],band:[[12,234],[106,152]],bw:4,labels:[[150,184,'Feet under']]}),
    ['Anchor low behind your head, feet under a couch','Curl up tall · band pulls you back · 3 sec down']); };
/* seated wrist work: forearm on the knee, hand past the edge, band under the foot */
function dsWristPic(o){
  var sd={head:[48,92],torso:[[48,108],[48,184]],legs:[[48,184],[120,184],[124,246],[142,246]],
    props:[{t:'rect',x:30,y:188,w:96,h:8,rx:3}],tags:[[8,268,'Band under your foot']]};
  var up=o.up, dn=o.down;
  return dsPic2(
    dsMk(sd,{title:o.t1,arrow:true,arrowLabel:o.arrow,work:[[[50,118],[72,170],[124,172],dn]],hand:dn,band:[[dn[0],dn[1]],[134,246]],labels:o.l1||[]}),
    dsMk(sd,{title:o.t2,work:[[[50,118],[72,170],[124,172],up]],hand:up,band:[[up[0],up[1]],[134,246]],bw:4,labels:o.l2||[]}),
    o.notes);
}
DS_SETUPPICS['Elbow — Band Wrist Curl']=function(){ return dsWristPic({t1:'Down (wrist open)',t2:'Up (curled)',arrow:'Curl',down:[150,200],up:[150,152],notes:['Sit with the forearm on your knee, palm up, band under your foot','Curl up · 1 sec squeeze · 3 sec down · working hand only']}); };
DS_SETUPPICS['Isometric Wrist Flexion Hold']=function(){ return dsWristPic({t1:'Set (palm up)',t2:'Hold (still)',arrow:'Hold',down:[150,172],up:[150,160],l2:[[96,150,'No movement']],notes:['Forearm on your knee, palm up, light band under your foot','Curl to mid-range and hold still · 20–30 sec']}); };
DS_SETUPPICS['Forearm — Band Wrist Extension']=function(){ return dsWristPic({t1:'Down (palm down)',t2:'Up (wrist extended)',arrow:'Lift',down:[150,200],up:[150,152],notes:['Forearm on your knee, palm DOWN, light band under your foot','Lift the back of the hand · 3 sec down']}); };
DS_SETUPPICS['Leg Raise']=function(){
  var lie={head:[30,236],torso:[[46,240],[112,240]]};
  return dsPic2(
    dsMk(lie,{title:'Down (hovering)',arrow:true,arrowLabel:'Raise',legs:[[112,240],[186,226]],work:[[[58,240],[78,246],[104,244]]],hand:[104,244],labels:[[70,200,'Low back flat']]}),
    dsMk(lie,{title:'Up (vertical)',legs:[[112,240],[112,146]],work:[[[58,240],[78,246],[104,244]]],hand:[104,244],bw:4,labels:[[120,180,'Lower over 3 sec']]}),
    ['On your back, hands under your glutes, legs straight','Raise to vertical · lower slowly without the back lifting']); };
DS_SETUPPICS['Banded Wall Walks (wall slides)']=function(){
  var wl={head:[95,72],torso:[[95,88],[95,150]],legs:[[95,150],[95,200],[95,246],[112,246]],props:[{t:'rect',x:150,y:30,w:8,h:222,rx:2}],tags:[[8,268,'Band around forearms']]};
  return dsPic2(
    dsMk(wl,{title:'Start (forearms on wall)',arrow:true,arrowLabel:'Slide up',work:[[[98,104],[138,112],[144,80]]],hand:[144,80],elbow:[138,112],labels:[[110,160,'Ribs down']]}),
    dsMk(wl,{title:'Top (arms overhead)',work:[[[98,104],[136,70],[146,44]]],hand:[146,44],elbow:[136,70],bw:4,labels:[[60,160,'Press in']]}),
    ['Band around your forearms, forearms flat on the wall','Slide up and walk the hands out · slow back down']); };
(function(){
  function arm(t1,t2,a,b,notes,arrowLabel){
    var fr={head:[95,66],torso:[[95,82],[95,146]],legs:[[95,146],[95,200],[95,246],[112,246]]};
    return dsPic2(
      dsMk(fr,{title:t1,arrow:true,arrowLabel:arrowLabel||'Sweep',work:[[[98,98],a[0],a[1]]],hand:a[1],labels:[[110,160,'Ribs down']]}),
      dsMk(fr,{title:t2,work:[[[98,98],b[0],b[1]]],hand:b[1],bw:4,labels:[[110,160,'Ribs down']]}),
      notes);
  }
  DS_SETUPPICS['Banded Shoulder Pass-Through']=function(){ return arm('Front (overhead)','Behind (back)',[[100,64],[100,38]],[[82,126],[76,158]],['Wide grip on the band, arms straight the whole time','Over the head and behind you · slow and smooth']); };
  DS_SETUPPICS['PVC/Broomstick Pass-Through']=DS_SETUPPICS['Banded Shoulder Pass-Through'];
  DS_SETUPPICS['Shoulder CARs']=function(){ return arm('Up (overhead)','Back (behind)',[[100,64],[100,38]],[[82,126],[76,158]],['Biggest slow circle the shoulder can make, ribs down','3 each way, each arm']); };
  DS_SETUPPICS['March or Jog in Place — General Warm-up']=function(){
    var up=function(a,b){ return {head:[95,60],torso:[[95,76],[95,138]],legs:a,legs2:b}; };
    var L1=up([[95,138],[95,192],[95,246],[112,246]],[[95,138],[126,164],[110,196]]);
    var L2=up([[95,138],[126,164],[110,196]],[[95,138],[95,192],[95,246],[112,246]]);
    return dsPic2(
      dsMk(L1,{title:'Left knee up',arrow:true,arrowLabel:'Switch',work:[[[98,88],[116,110],[104,128]]],hand:[104,128],labels:[[120,170,'Knee to hip']]}),
      dsMk(L2,{title:'Right knee up',work:[[[98,88],[80,110],[90,128]]],hand:[90,128],labels:[[120,170,'Knee to hip']]}),
      ['Tall posture, arms swinging, light on the feet','60–90 sec · start easy, build the pace']); };
})();
DS_SETUPPICS['Banded Straight-Arm Pulldown']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Start (arms up)',arm:[[95,88],[125,58],[150,30]],band:[[176,6],[150,32]],tags:[[4,150,'High anchor']]}),
  dsMk(DS_STD,{title:'Bottom (at thighs)',arm:[[95,88],[100,120],[104,150]],band:[[176,6],[104,152]],bw:4,tags:[[4,150,'Elbows soft']]}),
  ['Anchor overhead, sweep straight arms down to your thighs','Soft elbows, ribs down · control the way up']); };
DS_SETUPPICS['Chest-Supported Row (ball)']=function(){
  var b={head:[142,170],torso:[[66,196],[122,178]],legs:[[66,196],[28,244]],circles:[[128,206,30]]};
  return dsPic2(
  dsMk(b,{title:'Bottom (arms long)',arm:[[120,182],[130,214],[132,240]],band:[[142,250],[132,242]],tags:[[4,150,'Chest on the ball']]}),
  dsMk(b,{title:'Top (elbows back)',arm:[[120,182],[100,206],[122,216]],band:[[142,250],[122,218]],bw:4,tags:[[4,150,'Squeeze the back']]}),
  ['Chest on the ball, band under the ball or your feet','Pull elbows to your hips · chest stays on the ball']); };
DS_SETUPPICS['Single Arm Row']=function(){
  var bn=[[56,190,132,190],[62,190,62,252],[126,190,126,252]];
  var b={head:[126,152],torso:[[56,150],[110,146]],legs:[[56,150],[44,200],[30,246],[46,246]],legs2:[[56,150],[64,190],[36,186]],arm2:[[110,148],[118,170],[120,190]],lines:bn};
  return dsPic2(
  dsMk(b,{title:'Bottom (arm long)',arm:[[110,148],[110,190],[110,222]],band:[[38,250],[110,224]],tags:[[4,120,'Hand and knee on bench']]}),
  dsMk(b,{title:'Top (elbow back)',arm:[[110,148],[92,170],[80,160]],band:[[38,250],[80,162]],bw:4,tags:[[4,120,'Pull to the hip']]}),
  ['Hand and knee on the bench, band under the planted foot','Pull to your hip · torso still · do each side']); };
DS_SETUPPICS['Single-Leg RDL']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Top (standing)',arm:[[95,88],[100,120],[104,150]],circles:[[105,158,8]],tags:[[4,150,'DB opposite hand']]}),
  {title:'Bottom (hinge)',head:[156,118],torso:[[140,122],[80,140]],legs:[[80,140],[88,194],[95,246],[112,246]],legs2:[[80,140],[36,132],[10,130]],arm:[[140,124],[142,170],[142,198]],circles:[[142,206,8]],bw:4,tags:[[4,190,'Hips stay square']]},
  ['Dumbbell opposite the working leg, hinge, free leg back','Hips square · 3 sec down · drive hips forward']); };
DS_SETUPPICS['Single-Leg Ball Curl']=function(){
  var arms=[[46,240],[70,246],[92,248]];
  return dsPic2(
  {title:'Start (leg long)',head:[24,242],torso:[[42,240],[100,200]],legs:[[100,200],[172,206]],legs2:[[100,200],[104,150],[104,120]],arm:arms,circles:[[176,228,22]],tags:[[4,190,'Other leg up']]},
  {title:'Curled in',head:[24,242],torso:[[42,240],[100,200]],legs:[[100,200],[140,172],[122,206]],legs2:[[100,200],[104,150],[104,120]],arm:arms,circles:[[122,228,22]],bw:4,tags:[[4,190,'Hips level']]},
  ['One heel on the ball, other leg up, hips level and high','Curl toward your glutes · roll out over 3 sec']); };
DS_SETUPPICS['Standing Band Hamstring Curl']=function(){
  var wl=[[176,34,176,252]];
  var b={head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[95,192],[95,246],[112,246]],arm:[[95,88],[140,100],[170,96]],lines:wl};
  return dsPic2(
  dsMk(b,{title:'Start (leg long)',legs2:[[95,138],[92,192],[88,240]],band:[[172,250],[88,240]],tags:[[4,150,'Low anchor']]}),
  dsMk(b,{title:'Curled (heel to glute)',legs2:[[95,138],[98,186],[58,196]],band:[[172,250],[58,198]],bw:4,tags:[[4,150,'Knee stays down']]}),
  ['Band low on one ankle, hold a wall, stand tall','Curl heel to glute · slow return · switch legs']); };
DS_SETUPPICS['Banded Reverse Lunge']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Top (standing)',arm:[[95,88],[100,120],[108,150]],band:[[110,248],[108,152]],tags:[[4,150,'Stand on the band']]}),
  {title:'Bottom (back knee down)',head:[112,86],torso:[[111,102],[104,166]],legs:[[104,166],[132,190],[122,246],[140,246]],legs2:[[104,166],[74,238],[46,226]],arm:[[111,112],[114,140],[116,170]],band:[[126,248],[116,172]],bw:4,tags:[[4,150,'Drive the front heel']]},
  ['Stand on the band, step back and drop the back knee','Torso tall, front heel drives · alternate legs']); };
DS_SETUPPICS['Front-Elevated Split Squat (glute-biased)']=function(){
  var blk=dsBlk(112,152,226);
  return dsPic2(
  {title:'Top',head:[106,62],torso:[[104,78],[100,146]],legs:[[100,146],[124,190],[126,226],[142,226]],legs2:[[100,146],[80,196],[44,246]],arm:[[104,88],[106,118],[108,146]],lines:blk,tags:[[4,44,'Front foot on a block']]},
  {title:'Bottom (lean forward)',head:[128,96],torso:[[116,110],[96,178]],legs:[[96,178],[138,194],[126,226],[142,226]],legs2:[[96,178],[70,232],[44,240]],arm:[[116,120],[120,150],[120,178]],lines:blk,bw:4,tags:[[4,44,'Deep front hip']]},
  ['Front foot on a block, back foot far back, lean a little','Sink until the front glute stretches · drive up']); };
DS_SETUPPICS['Floor Glute Bridge']=function(){
  var f={head:[30,238],legs2:null};
  return dsPic2(
  {title:'Bottom (on the floor)',head:[30,238],torso:[[46,242],[108,240]],legs:[[108,240],[146,196],[150,246],[167,246]],band:[[100,232],[116,232]],tags:[[60,214,'Band across hips']]},
  {title:'Top (squeeze)',head:[30,238],torso:[[46,242],[108,194]],legs:[[108,194],[146,196],[150,246],[167,246]],band:[[100,186],[116,186]],bw:4,tags:[[60,180,'Squeeze glutes']]},
  ['Shoulders on the floor, band across your hips','Drive through the heels · 1 sec squeeze · 3 sec down']); };
DS_SETUPPICS['DB Hammer Curl']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Bottom (arms long)',arm:[[95,88],[98,120],[101,150]],circles:[[102,158,8]],tags:[[4,150,'Thumbs up']]}),
  dsMk(DS_STD,{title:'Top (squeeze)',arm:[[95,88],[92,122],[118,98]],circles:[[123,94,8]],bw:4,tags:[[4,150,'Elbows pinned']]}),
  ['Dumbbells at your sides, palms in, elbows pinned','Curl together or alternate · 1 sec squeeze · 3 sec down']); };
(function(){
  var kn={legs:[[80,170],[92,246],[50,246]],head:[96,84],torso:[[80,170],[92,100]]};
  DS_SETUPPICS['Preacher Curl']=function(){ return dsPic2(
    dsMk(kn,{title:'Bottom (arm long)',arm:[[92,108],[128,164],[148,206]],lines:[[88,128,140,180]],band:[[170,250],[148,208]],tags:[[4,150,'Arm on the pad']]}),
    dsMk(kn,{title:'Top (squeeze)',arm:[[92,108],[128,164],[104,124]],lines:[[88,128,140,180]],band:[[170,250],[104,126]],bw:4,tags:[[4,150,'Upper arm stays put']]}),
    ['Upper arm on the angled pad, band anchored low in front','Lower all the way down under control']); };
  DS_SETUPPICS['Ball Preacher Curl']=function(){ return dsBallPreacherPic(); };
})();
DS_SETUPPICS['Banded Spanish Squat']=function(){
  /* v435: per the Clench Fitness setup — anchor JUST BELOW KNEE height, band folded through it
     (one loop per leg) on the upper calves; you FACE the anchor, sit down with vertical shins,
     and drive to full lockout where the band stretches most. */
  var door={t:'rect',x:168,y:110,w:5,h:142,rx:1};
  return dsPic2(
    {title:'Top (lock out · squeeze)',props:[door],head:[66,60],torso:[[66,76],[64,140]],legs:[[64,140],[72,194],[70,246],[90,246]],
      work:[[[64,140],[72,194]]],band:[[72,200],[168,206]],anchor:[168,206],bw:4,labels:[[164,104,'Door','end'],[164,196,'Anchor ~knee height','end'],[80,226,'Band on upper calves']]},
    {title:'Bottom (shins vertical)',props:[door],head:[40,110],torso:[[52,190],[42,128]],legs:[[52,190],[96,194],[96,246],[116,246]],
      work:[[[52,190],[96,194]]],band:[[98,200],[168,206]],anchor:[168,206],labels:[[164,104,'Door','end'],[104,226,'Shins vertical'],[4,110,'Sit back, chest tall']]},
    ['Anchor just below knee height · band folded, one loop per leg on the upper calves','Baby-step back for tension · sit straight down · full lockout, big squeeze']); };
// v559: Split Squat with the back foot on the FLOOR (the old animated demo showed a raised back foot).
DS_SETUPPICS['Split Squat (back foot on floor)']=function(){ return dsPic2(
  {title:'Top (long stance)',head:[100,60],torso:[[100,76],[100,140]],legs:[[100,140],[112,194],[112,246],[130,246]],legs2:[[100,140],[76,192],[50,238],[40,247]],
    arm:[[100,88],[108,116],[110,140]],tags:[[4,44,'Back foot on the floor'],[4,268,'Back heel up']]},
  {title:'Bottom (back knee low)',head:[94,102],torso:[[94,118],[92,178]],legs:[[92,178],[134,190],[128,246],[146,246]],legs2:[[92,178],[64,232],[38,246],[28,247]],
    arm:[[94,128],[102,152],[104,178]],bw:4,tags:[[4,44,'Front shin near vertical'],[4,268,'Torso tall']]},
  ['Long stance, both feet stay planted the whole set','Drop straight down · back knee nearly touches · drive up through the front foot']); };
// v559: Reverse Wrist Curl is palm DOWN (the old animated demo was a lone forearm).
DS_SETUPPICS['Reverse Wrist Curl']=function(){ return dsWristPic({t1:'Down (palm down)',t2:'Up (wrist extended)',arrow:'Lift',down:[150,200],up:[150,152],l1:[[96,150,'Palm down']],notes:['Forearm on your thigh, palm DOWN, band under your foot','Lift the back of the hand · 1 sec squeeze · 3 sec down · working hand only']}); };
DS_SETUPPICS['DB Overhead Triceps Extension']=function(){ return dsPic2(
  dsMk(DS_STD,{title:'Bottom (stretched)',head:[110,64],arm:[[95,88],[93,40],[76,66]],circles:[[76,74,8]],tags:[[4,150,'Elbows by your ears']]}),
  dsMk(DS_STD,{title:'Top (lockout)',head:[110,64],arm:[[95,88],[94,52],[96,26]],circles:[[96,18,8]],bw:4,tags:[[4,150,'Ribs down']]}),
  ['Dumbbell overhead, upper arms vertical by your ears','Only the elbows bend · stop if the inner elbow pulls']); };
DS_SETUPPICS['DB Kickbacks']=function(){ return dsPic2(
  dsMk(DS_HNG,{title:'Bottom (elbow bent)',arm:[[128,110],[92,114],[94,152]],circles:[[94,160,7]],tags:[[4,150,'Upper arm parallel']]}),
  dsMk(DS_HNG,{title:'Top (lockout)',arm:[[128,110],[92,114],[54,116]],circles:[[46,116,7]],bw:4,tags:[[4,150,'Squeeze 1 sec']]}),
  ['Hinge flat, upper arm locked parallel to the floor','Extend to lockout · squeeze 1 sec · slow return']); };

/* ── Batch 4 (groups 2 and 3): front-view and top-down diagrams ── */
DS_SETUPPICS['Low-Anchor Stretch Fly']=function(){ return dsPic2(
  dsMk(DS_FRONT,{title:'Start (low and wide)',arm:[[95,88],[66,118],[44,146]],arm2:[[95,88],[124,118],[146,146]],band:[[95,248],[44,146]],band2:[[95,248],[146,146]],bw:4,tags:[[4,196,'Low anchor behind you']]}),
  dsMk(DS_FRONT,{title:'Top (hands meet high)',arm:[[95,88],[74,86],[93,78]],arm2:[[95,88],[116,86],[97,78]],band:[[95,248],[93,78]],band2:[[95,248],[97,78]],tags:[[4,196,'Sweep bottom to top']]}),
  ['Anchor low, face away, step forward for a deep stretch','Sweep hands up and together · slow return']); };
DS_SETUPPICS['Cross-Body Rear Delt Fly']=function(){ return dsPic2(
  dsMk(DS_TOP,{title:'Start (reach across)',arm:[[68,162],[60,184],[76,200]],work:[[[122,162],[106,138],[70,124]]],hand:[70,124],band:[[8,116],[70,124]],bw:3,tags:[[4,100,'Chest-height anchor'],[4,46,'Seen from above · you face up']]}),
  dsMk(DS_TOP,{title:'Finish (out and back)',arm:[[68,162],[60,184],[76,200]],work:[[[122,162],[150,166],[176,170]]],hand:[176,170],band:[[8,116],[176,170]],bw:4,tags:[[4,100,'Elbow leads · no shrugging'],[4,46,'Seen from above · you face up']]}),
  ['Anchor at chest height on the far side, reach the working arm across','Sweep out and back, elbow leading · switch sides']); };
DS_SETUPPICS['Standing Cross-Body Cable Fly (light band)']=function(){ return dsPic2(
  dsMk(DS_FRONT,{title:'Start (low, outside)',arm:[[95,88],[82,110],[92,130]],arm2:[[95,88],[112,116],[122,146]],circles:[[123,154,7]],tags:[[4,196,'Light dumbbell']]}),
  dsMk(DS_FRONT,{title:'Finish (across the body)',arm:[[95,88],[82,110],[92,130]],arm2:[[95,88],[104,104],[74,84]],circles:[[70,84,7]],bw:4,tags:[[4,196,'Squeeze at the top']]}),
  ['Light dumbbell at your hip, sweep up and across','Squeeze the chest hard · control the way down']); };
DS_SETUPPICS['Behind-Back Lateral Raise']=function(){ return dsPic2(
  dsMk(DS_FRONT,{title:'Start (hand behind hip)',arm:[[95,88],[88,120],[84,150]],arm2:[[95,88],[104,122],[92,150]],band:[[10,246],[92,150]],bw:4,tags:[[4,268,'Low anchor on the other side'],[4,196,'Band behind your back']]}),
  dsMk(DS_FRONT,{title:'Top (shoulder height)',arm:[[95,88],[88,120],[84,150]],arm2:[[95,88],[124,88],[150,84]],band:[[10,246],[150,84]],bw:4,tags:[[4,268,'Elbow leads'],[4,196,'Don’t let it snap back']]}),
  ['Low anchor on your free side, band behind your back to the working hand','Raise to shoulder height, elbow leading · slow lower · switch sides']); };
DS_SETUPPICS['Bent-Over Reach-Across Rear Delt Fly']=function(){ return dsPic2(
  dsMk(DS_HNG,{title:'Start (arm pulled across)',work:[[[129,109],[128,154],[116,198]]],hand:[116,198],band:[[176,248],[116,198]],anchor:[176,248],tags:[[4,44,'Hinged forward, flat back'],[4,268,'Low anchor']]}),
  dsMk(DS_HNG,{title:'Finish (out and back)',work:[[[129,109],[110,106],[90,106]]],hand:[90,106],band:[[176,248],[90,106]],anchor:[176,248],bw:4,tags:[[4,44,'Elbow leads · no shrugging'],[4,268,'Low anchor']]}),
  ['Hinge forward, let the band pull your arm across under your chest','Fly out and back to shoulder height · slow return · switch sides']); };
DS_SETUPPICS['Front-Angled Lateral Raise']=function(){ return dsPic2(
  dsMk(DS_FRONT,{title:'Bottom (band pulls forward)',arm:[[95,88],[84,120],[80,150]],arm2:[[95,88],[106,120],[110,150]],band:[[95,248],[80,150]],band2:[[95,248],[110,150]],tags:[[4,268,'Anchor in front']]}),
  dsMk(DS_FRONT,{title:'Top (shoulder height)',arm:[[95,88],[66,86],[40,82]],arm2:[[95,88],[124,86],[150,82]],band:[[95,248],[40,82]],band2:[[95,248],[150,82]],bw:4,tags:[[4,196,'Elbows lead']]}),
  ['Stand on the band so it pulls from in front','Raise to shoulder height, elbows leading']); };

/* top-down views: figure faces up the page, anchor on the left */
var DS_TOP={noGround:true,head:[95,160],torso:[[68,162],[122,162]]};
function dsPallofPic(tag,notes){ return dsPic2(
  dsMk(DS_TOP,{title:'Start (hands at chest)',arm:[[68,162],[80,140],[96,127]],arm2:[[122,162],[112,140],[98,127]],band:[[8,127],[97,127]],tags:[[4,112,'Anchor'],[4,226,tag]]}),
  dsMk(DS_TOP,{title:'Press out (resist)',arm:[[68,162],[82,112],[92,70]],arm2:[[122,162],[112,112],[100,70]],band:[[8,127],[96,70]],bw:4,tags:[[4,208,'Resist the twist'],[4,226,tag]]}),
  notes); }
DS_SETUPPICS['Banded Pallof Press']=function(){ return dsPallofPic('Seen from above · you face up',['Anchor at chest height, handle at your chest','Press straight out, hold 2 sec — do not let it twist you']); };
DS_SETUPPICS['Kneeling Pallof Press']=function(){ return dsPallofPic('Tall kneeling',['Tall-kneeling, pure anti-rotation · gentler on the SI joint','Press straight out and hold 2 sec']); };
function dsPallofRot(notes){ return dsPic2(
  dsMk(DS_TOP,{title:'Start (facing forward)',arm:[[68,162],[80,140],[96,127]],arm2:[[122,162],[112,140],[98,127]],band:[[8,127],[97,127]],tags:[[4,112,'Anchor to one side'],[4,226,'Seen from above · you face up']]}),
  {noGround:true,title:'Rotate toward anchor',head:[95,160],torso:[[68,174],[122,150]],arm:[[68,174],[66,150],[72,132]],arm2:[[122,150],[100,142],[76,132]],band:[[8,127],[74,132]],bw:4,tags:[[4,112,'Slow and controlled'],[4,226,'Seen from above · you face up']]},
  notes); }
DS_SETUPPICS['Standing Pallof Rotation']=function(){ return dsPallofRot(['Handle at your chest, rotate slowly to the anchor and back','Hips square · turn from the ribs · no ballistic force']); };
DS_SETUPPICS['Slow Standing Pallof Rotation']=function(){ return dsPallofRot(['Handle at your chest, rotate slowly to the anchor and back','Far less rotation load on the SI joint · small range']); };
DS_SETUPPICS['Single-Arm Band Press-Around']=function(){
  var b={noGround:true,head:[95,160],torso:[[68,162],[122,162]],arm2:[[68,162],[62,180],[66,196]]};
  return dsPic2(
  dsMk(b,{title:'Start (hand at chest)',arm:[[122,162],[118,142],[104,130]],band:[[20,232],[104,130]],tags:[[4,112,'Anchor behind you'],[4,246,'Seen from above · you face up']]}),
  dsMk(b,{title:'Sweep across the body',arm:[[122,162],[96,128],[56,98]],band:[[20,232],[56,98]],bw:4,tags:[[4,112,'Squeeze at the end'],[4,246,'Seen from above · you face up']]}),
  ['Anchor behind you at chest height, handle at your chest','Press and sweep across in a wide arc · squeeze · each side']); };
DS_SETUPPICS['Side-Lying Adductor Raise']=function(){
  var b={head:[30,232],torso:[[46,238],[110,238]],legs2:[[110,234],[136,190],[150,240]]};
  return dsPic2(
  dsMk(b,{title:'Start (leg down)',legs:[[110,238],[176,240]],tags:[[4,176,'Top foot in front'],[4,192,'of bottom knee']]}),
  dsMk(b,{title:'Top (leg lifted)',legs:[[110,238],[176,214]],bw:4,tags:[[4,176,'Pelvis stays'],[4,192,'stacked']]}),
  ['Lift the straight bottom leg from the inner thigh','Do not let the pelvis roll back · switch legs']); };
(function(){
  var rc={head:[52,138],torso:[[110,200],[64,150]],legs:[[110,200],[146,190],[150,246],[166,246]],circles:[[92,192,32]]};
  DS_SETUPPICS['Stability Ball Incline Curl (long head)']=function(){ return dsPic2(
    dsMk(rc,{title:'Bottom (deep stretch)',arm:[[66,152],[60,190],[62,222]],band:[[4,250],[62,224]],tags:[[4,100,'Arms behind the torso']]}),
    dsMk(rc,{title:'Top (squeeze)',arm:[[66,152],[62,192],[86,166]],band:[[4,250],[86,168]],bw:4,tags:[[4,100,'Elbows stay back']]}),
    ['Lie back over the ball, arms hanging, light band at first','Curl from the deep stretch · stop if soreness lasts 24 h']); };
  DS_SETUPPICS['DB Incline Curl on Ball']=function(){ return dsPic2(
    dsMk(rc,{title:'Bottom (deep stretch)',arm:[[66,152],[60,190],[62,222]],circles:[[92,192,32],[62,230,8]],tags:[[4,100,'Arms behind the torso']]}),
    dsMk(rc,{title:'Top (squeeze)',arm:[[66,152],[62,192],[86,166]],circles:[[92,192,32],[90,162,8]],bw:4,tags:[[4,100,'Slow negatives']]}),
    ['Lean back over the ball, dumbbells hanging, palms up','Curl from the stretch · wrist pops: turn hands inward']); };
})();
DS_SETUPPICS['Rotational Slam']=function(){
  var hg={head:[146,98],torso:[[129,109],[75,140]],legs:[[75,140],[88,194],[95,246],[112,246]]};
  return dsPic2(
  dsMk(DS_STD,{title:'Load (ball at shoulder)',arm:[[95,88],[108,72],[112,56]],circles:[[114,46,12]],tags:[[4,150,'Hips lead the turn']]}),
  dsMk(hg,{title:'Slam (through the floor)',arm:[[129,109],[150,170],[156,222]],circles:[[158,236,12]],bw:4,tags:[[4,190,'Diagonal to the far side']]}),
  ['Ball to one shoulder, drive it diagonally across','Hips lead · catch the bounce · alternate sides']); };

function dsSuggestNext(item,lt){
  if(!lt) return null;
  if(dsRepRange(item.id)){ var _d=dsProgDecision(item.id); return _d?_d.note:null; }
  var hist=dsHistoryN(item.id,3); // ascending: oldest..newest, up to 3 sessions
  var hasLoad=dsWantsLoad(item) && lt.load;
  var _band=dsIsElasticBand(item)&&item.log==='setsreps';
  var _ladder='step back 6\u201312 in, then stack the next tube (up to all five), then a loop band on the Clench handles: Clench 75 \u2192 green 75\u2013150 (keep the 3-1-1 tempo)';
  if(hist.length>=2){
    var rirs=hist.map(dsParseLastRir).filter(function(x){return x!=null;});
    if(rirs.length>=2){
      var allEasy=rirs.every(function(r){return r>=3;});
      var allHard=rirs.every(function(r){return r<=1;});
      if(allEasy){
        return '\u26A1 Trending easy the last '+rirs.length+' sessions \u2014 '+(_band?'progress: '+_ladder:(hasLoad?'time to move up a band or add weight':'add reps or slow the tempo'));
      }
      if(allHard){
        return '\u25BC Grinding at the edge for '+rirs.length+' sessions straight \u2014 hold this load, consider a lighter week';
      }
      var first=rirs[0], last=rirs[rirs.length-1];
      if(last<first-0.75){
        return '\u2192 Getting harder each session \u2014 hold steady here, don\u2019t add load yet';
      }
      if(last>first+0.75){
        return '\u2713 Getting easier each session \u2014 good sign, try progressing next time';
      }
      // mixed/flat trend — fall through to single-session read below
    }
  }
  var avgRir=dsParseLastRir(lt), avgReps=dsParseLastReps(lt);
  if(avgRir!=null){
    if(avgRir>=2.5){
      return _band?'\u26A1 Last set felt easy \u2014 confirm 3-1-1 tempo, then '+_ladder:(hasLoad?'\u26A1 Last set felt easy \u2014 move up a band or add weight':'\u26A1 Last set felt easy \u2014 add 1\u20132 reps or slow the tempo');
    } else if(avgRir>=1.5){
      return '\u2713 Solid effort last time \u2014 try +1\u20132 reps at the same load';
    } else if(avgRir>=0.5){
      return '\u2192 You were close to failure \u2014 hold this load, focus on clean reps';
    } else {
      return '\u25BC Maxed out last time \u2014 keep the load light this session, prioritize form';
    }
  }
  if(avgReps!=null && avgReps>=15){
    return hasLoad?'\u26A1 High rep count last time \u2014 consider moving up a band':'\u26A1 High rep count last time \u2014 try adding a slow tempo for more challenge';
  }
  return null;
}
// Parse a numeric weight out of a load string like "35" or "35 lb" or "band 2".
// Returns null if the load isn't a plain number (band names, bodyweight, etc. are left alone).
function dsParseNumericLoad(loadStr){
  if(loadStr==null) return null;
  var s=String(loadStr).trim();
  var m=s.match(/^(\d+(?:\.\d+)?)/);
  if(!m) return null;
  // bail on band-style labels that happen to start with a digit range like "2-3"
  if(/[a-zA-Z]/.test(s.replace(m[1],''))===false || /lb|kg|#/.test(s)) return parseFloat(m[1]);
  // plain number with no unit/letters at all (most common case in this app)
  if(/^\d+(?:\.\d+)?$/.test(s)) return parseFloat(m[1]);
  return null;
}
// During deload, suggest a load ~30% lighter than the most recent logged numeric weight
// for this exercise. 30% sits within the commonly-cited 20-30% volume/load reduction
// range for a deload week, so this one's reasonably well-grounded, unlike some of the
// other constants in this file. Returns a display string (e.g. "24.5") or null if no
// usable history or the exercise isn't load-based (bands/bodyweight names aren't touched).
function dsDeloadSuggestedLoad(id){
  if(!dsDeloadActive()) return null;
  var hist=dsHistoryN(id,1);
  if(!hist.length) return null;
  var last=dsParseNumericLoad(hist[hist.length-1].load);
  if(last==null) return null;
  var suggested=Math.round((last*0.7)*2)/2; // round to nearest 0.5
  return String(suggested);
}
function dsMMSS(s){var m=Math.floor(s/60),x=s%60;return m+':'+String(x).padStart(2,'0');}
function dsDots(id,target){var st=dsItemState(id);var done=st.sets.length;var n=Math.max(target,done);var h='';for(var i=0;i<n;i++){h+='<span class="ds-dot '+(i<done?'on':'')+'"></span>';}return h;}

var DS_SEARCH='';
var DS_CHIP_MODE=false;
var DS_MUSCLE_CHIPS=[
  {label:'Hamstrings',q:'hamstrings?'},
  {label:'Quads',q:'quads?'},
  {label:'Glutes',q:'glutes?'},
  {label:'Chest',q:'chest'},
  {label:'Back \u00b7 Lats',q:'lats?'},
  {label:'Shoulders',q:'shoulders?'},
  {label:'Rear Delts',q:'rear delts?'},
  {label:'Biceps',q:'biceps?'},
  {label:'Triceps',q:'triceps?'},
  {label:'Core',q:'core'},
  {label:'Forearms',q:'forearms?'},
  {label:'Calves',q:'calves'},
  {label:'Shins',q:'shins?'},
  {label:'Adductors',q:'adductors?'}
];
function dsChipLabelFor(q){
  for(var i=0;i<DS_MUSCLE_CHIPS.length;i++){ if(DS_MUSCLE_CHIPS[i].q===q) return DS_MUSCLE_CHIPS[i].label; }
  return 'matching';
}
function dsSetMuscleFilter(q){
  DS_SEARCH=q; DS_CHIP_MODE=!!q;
  var inp=document.getElementById('ds-search'); if(inp)inp.value=q;
  var cl=document.getElementById('ds-search-clear'); if(cl)cl.style.display=q?'block':'none';
  dsRenderMuscleChips(); dsRender();
}
function dsRenderMuscleChips(){
  // v289: muscle filter is a dropdown instead of 14 wrapping chips — same filter
  // behavior (dsSetMuscleFilter / chip-mode word-boundary matching), far less space.
  var host=document.getElementById('ds-muscle-chips'); if(!host)return;
  var active=DS_CHIP_MODE?(DS_SEARCH||'').trim().toLowerCase():'';
  host.innerHTML='<div class="ds-mf'+(active?' on':'')+'"><label for="ds-mf-sel">Muscle</label>'
    +'<select id="ds-mf-sel" onchange="dsSetMuscleFilter(this.value)">'
    +'<option value="">All muscles</option>'
    +DS_MUSCLE_CHIPS.map(function(c){ return '<option value="'+c.q+'"'+(active===c.q?' selected':'')+'>'+c.label+'</option>'; }).join('')
    +'</select></div>';
}
var DS_SEARCH_HITS=0;
function dsMainFieldsMatch(item,q){
  var re; try{ re=new RegExp(dsSearchPattern(q),'i'); }catch(e){ ftCaught(e,'dsMainFieldsMatch'); return false; }
  var fields=[item.name,item.target,item.slot,item.equip,item.cue];
  for(var i=0;i<fields.length;i++){ if(fields[i]&&re.test(String(fields[i])))return true; }
  return false;
}
function dsSetSearch(v){ DS_SEARCH=v||''; DS_CHIP_MODE=false; var cl=document.getElementById('ds-search-clear'); if(cl)cl.style.display=DS_SEARCH?'block':'none'; dsRenderMuscleChips(); dsRender(); }
function dsClearSearch(){ DS_SEARCH=''; DS_CHIP_MODE=false; var inp=document.getElementById('ds-search'); if(inp)inp.value=''; var cl=document.getElementById('ds-search-clear'); if(cl)cl.style.display='none'; dsRenderMuscleChips(); dsRender(); }
function dsEsc(s){ return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
// v408: forgiving search — plural "s" optional per word ("sit ups" finds "Sit-Up"), and
// spaces/hyphens optional everywhere ("situp" finds "Sit-Up", "pushup" finds "Push-up").
function dsSearchPattern(q){
  var toks=String(q).trim().split(/[\s-]+/).filter(Boolean);
  return toks.map(function(t){
    var suf='';
    if(t.length>=4 && /ies$/i.test(t)){ t=t.slice(0,-3); suf='(?:y|ies)'; }
    else if((t.length>=4 || (t.length===3 && toks.length>1)) && /[^s]s$/i.test(t)){ t=t.slice(0,-1); suf='s?'; }
    return t.split('').map(dsEsc).join('[-\\s]?')+suf;
  }).join('[-\\s]*');
}
function dsHi(text,q){ if(!q||!text)return text; try{ var re=new RegExp('('+dsSearchPattern(q)+')','ig'); return String(text).replace(re,'<mark class="ds-hit">$1</mark>'); }catch(e){ ftCaught(e,'dsHi'); return text; } }
function dsItemMatchesSearch(rawItem,q){
  if(!q)return true;
  var item=dsViewOf(rawItem);
  if(DS_CHIP_MODE){
    // Muscle-group chips: match on whole word boundaries, so e.g. the Lats chip
    // won't hit "flat back" or "bilateral", and the Shoulders chip won't pull in
    // Rear-Delts-only or Chest-only items.
    var cre; try{ cre=new RegExp('\\b'+q+'\\b','i'); }catch(e){ ftCaught(e,'dsItemMatchesSearch'); return false; }
    if(item.target && cre.test(String(item.target))) return true;
    // Fallback: the target field is a headline, not a full muscle list. Compound
    // presses and pulls train secondary movers that never show up there, so also
    // check DS_MV, which is the actual muscle attribution used for volume.
    try{
      var mvid=(rawItem&&rawItem.id)||item.id;
      var mv=DS_MV&&DS_MV[mvid];
      if(mv){ for(var mk in mv){ if(mv[mk]>0 && cre.test(mk)) return true; } }
    }catch(e){ftCaught(e,'dsItemMatchesSearch');}
    return false;
  }
  var re; try{ re=new RegExp(dsSearchPattern(q),'i'); }catch(e){ ftCaught(e,'dsItemMatchesSearch'); return false; }
  var fields=[item.name,item.target,item.slot,item.equip,item.cue];
  for(var i=0;i<fields.length;i++){ if(fields[i]&&re.test(String(fields[i])))return true; }
  if(rawItem.variants&&rawItem.variants.length){
    for(var j=0;j<rawItem.variants.length;j++){
      var v=rawItem.variants[j];
      if((v.name&&re.test(v.name))||(v.cue&&re.test(v.cue))||(v.equip&&re.test(v.equip)))return true;
    }
  }
  return false;
}

// v295: Compound-lift badge — multi-joint movements (presses, rows, pulldowns,
// squats, lunges, hinges, thrusts) get a "Compound" tag so they stand out from
// isolation work. Name/slot based so it covers plan variants and custom moves too.
var DS_COMPOUND_RE=/\b(press|push-?ups?|rows?|pulldowns?|pull-?ups?|chin-?ups?|squats?|lunges?|split squat|deadlifts?|rdl|hinge|hip thrusts?|glute bridge|step-?ups?|dips?|good mornings?|swings?|thrusters?)\b/i;
var DS_ISOLATION_RE=/\b(fly|flye|raises?|curls?|extensions?|kickbacks?|pushdowns?|pull-?aparts?|face pulls?|skull|crusher|crunch|plank|hold|cars|circles|rehab|walk|ride|jog|rope|pallof|calf|tib)\b/i;
function dsIsCompound(item){
  if(!item) return false;
  var slot=item.slot||'';
  if(/warm|rehab|core|flow|mobility|cardio|yoga|prehab/i.test(slot)) return false;
  var n=item.name||'';
  if(DS_ISOLATION_RE.test(n)) return false;
  return DS_COMPOUND_RE.test(n) || /hinge|squat|vertical pull|horizontal pull|horizontal push|vertical push/i.test(slot);
}
// v533 (Dec 3 2026): clearly marked "How to hold" line on every upper-day card.
var DS_GRIPS={
  'Incline Close-Grip Press':'Neutral (palms facing each other, thumbs up), hands narrower than shoulders, elbows tucked',
  'Kneeling Door-Anchored Row':'Neutral (palms facing each other, thumbs up), arms reaching straight to the door',
  'Standing Band Chest Press':'Neutral (palms facing each other) or overhand (palms down), elbows about 45\u00b0',
  'Single-Arm Lat Pulldown':'One handle, neutral (palm facing your head, thumb back), reach up and slightly across',
  'Standing Band Fly (stretch-biased)':'Neutral (palms face each other, roughly forward at the wide stretch), elbows softly bent and locked',
  'Low-to-High Band Fly':'Palms up and forward, hands low by your hips, elbows softly bent and locked',
  'Bayesian Curl':'Underhand (palms forward), arms hanging behind you, elbows pinned',
  'Banded Overhead Triceps Extension':'Neutral (palms facing each other), handles behind your head, elbows by your ears',
  'Lateral Raise':'Neutral (palms facing your thighs), slight elbow bend, lead with the elbows',
  'Rear Delts / Face Pull':'Overhand, thumbs pointing back toward you at the finish, elbows high',
  'Hammer Curl':'Neutral (thumbs up) the whole rep \u2014 wrists never roll',
  'Triceps Pushdown':'Overhand (palms down), elbows pinned to your ribs',
  'Kneeling Band Crunch':'Handles at your temples, hands stay fixed to your head',
  'Band-Assisted Crunch':'Handles held at your chest, let the band help you up',
  'Forearm Finisher \u2014 Wrist Curl':'Underhand (palm up), forearm on your thigh',
  'Reverse Wrist Curl':'Overhand (palm down), forearm on your thigh'
};
function dsRenderItem(rawItem,idx,accent){
  var item=dsViewOf(rawItem);
  var st=dsItemState(item.id); var done=dsComplete(item.id);
  var _q=(DS_SEARCH||'').trim();
  var cls='ds-move'+(st._open?' ds-open':'')+(done?' ds-done':'');
  var idxLabel=done?'\u2713':(idx==null?'\u2022':idx);
  var _isAnchor=dsIsAnchorSet(item.id); var _isComp=dsIsCompound(item);
  var h='<div class="'+cls+(_isAnchor?' ds-anchor-card':'')+(_isComp?' ds-compound':'')+'" id="ds-move-'+item.id+'"'+(accent?' style="border-left:4px solid '+accent+'"':'')+'><div class="ds-mhead" onclick="dsToggleCard(\''+item.id+'\')">';
  h+='<div class="ds-midx">'+idxLabel+'</div><div class="ds-minfo"><div class="ds-mname">'+dsHi(item.name,_q)+(_isAnchor?' <span class="ds-anchor-tag">\ud83c\udfaf Anchor Set</span>':'')+(dsReadyToProgress(item.id)?' <span class="ds-ready-tag" style="display:inline-block;font-size:10px;font-weight:700;color:#0b1220;background:#6fcf97;border-radius:999px;padding:1px 7px;margin-left:4px;vertical-align:middle">\u25B2 Ready to progress</span>':'')+(dsNeedsPush(item.id)?' <span class="ds-push-tag">\ud83d\udd25 Push closer to failure</span>':'')+'</div>';
  var _target=item.target||'';
  var _equip=item.equip||'';
  var _rx=item.rx||'';
  h+='<div class="ds-mtags">'+(_isComp?'<span class="ds-comp-tag">\u25C6 Compound</span>':'')+(_target?'<span>'+dsHi(_target,_q)+'</span>':'')+'</div></div>';
  h+='<div style="text-align:right">'+(_rx?'<div class="ds-mrx">'+_rx+'</div>':'')+'<div class="ds-chev">\u25BC</div></div>'+((DS_ITEM_CTX&&DS_EDIT_MODE&&!_q)?'<button type="button" aria-label="Remove from '+DS_DAYLABEL[DS_ITEM_CTX.sk]+'" onclick="event.stopPropagation();dsRemoveFromDay(\''+rawItem.id+'\')" style="flex-shrink:0;margin-left:8px;width:36px;height:36px;border-radius:10px;border:1px solid #f8717166;background:#f8717112;color:#f87171;font-size:16px;cursor:pointer">\u2715</button>':'')+'</div>';
  h+='<div class="ds-mbody">';
  var _hb=h; h='';
  var _hasPic=false;
  if(DS_SETUPPICS[item.name]){ DS_PIC_NAME=item.name; h+='<div class="ds-setuppic">'+DS_SETUPPICS[item.name]()+'</div>'; _hasPic=true; }
  else if(typeof YG_FLOWMAP!=='undefined'&&YG_FLOWMAP[item.id]){ var _yf=ygFigHtml(YG_FLOWMAP[item.id]); if(_yf){ h+='<div class="ds-setuppic">'+_yf+'</div>'; _hasPic=true; } }
  var demoKey=item.demo||(DS_DEMOMAP[item.id]||null);
  if(!_hasPic&&demoKey&&DS_DEMOS[demoKey])h+='<div class="ds-demo">'+DS_DEMOS[demoKey]()+'<div class="ds-demo-cap">'+(DS_DEMOCAP[demoKey]||'looped demo of the motion')+'</div></div>';
  var _fig=h; h='';
  if(DS_GRIPS[item.name])h+='<div class="ds-grip" style="font-size:15px;line-height:1.45;color:#fff;margin:2px 0 6px;padding:8px 10px;border:2px solid #38bdf8;border-radius:8px;background:rgba(56,189,248,.14)"><b style="color:#38bdf8;margin-right:6px">\u270B HOW TO HOLD</b> '+DS_GRIPS[item.name]+'</div>';
  if(_equip)h+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Equipment</b> '+dsHi(_equip,_q)+'</div>';
  if(item.gym){ try{ h+=dsGymSwapHtml(item._gymSlot||rawItem._gymSlot,item.id); }catch(e){ ftCaught(e,'dsGymSwapHtml'); } }
  if(item.cue)h+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Cue</b> '+dsHi(item.cue,_q)+'</div>';
  h+=dsLoadTipHtml(item.name,true)||dsLoadTipHtml(rawItem.name,true);
  if(/^wed-flow-/.test(item.id)){ try{ var _fi=dsFlowActiveIds(), _fp=_fi.indexOf(item.id); if(_fp>0){ var _pr=dsRawItem(_fi[_fp-1]); if(_pr) h+='<div class="ds-mtrans">Coming from: '+String(_pr.name).split(/ \u2014 | \(/)[0]+'</div>'; } }catch(e){ftCaught(e,'dsRenderItem');} }
  if(item.log==='setsreps'){ var _tp=dsTempoParse(item.tempo); h+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Tempo</b> '+dsTempoText(_tp)+''+(dsIsElasticBand(item)?' '+'<details class="ds-mtempo-d"><summary>How to progress</summary><span class="ds-mtempo-l">'+(item.tempo?'':'Band taut at the start; if it snaps you back, the rep doesn\u2019t count. ')+'Progress after 2 sessions at the same band with every set at the top of the range (last set within 2) at 1+ RIR: step back 6\u201312 in \u2192 stack a 10 lb tube \u2192 next band. Under 8 controlled reps at this tempo = don\u2019t size up yet; 20+ = size up.</span></details></div>':'</div>'); }
  if(_isAnchor)h+='<div class="ds-anchor">\ud83c\udfaf This week\u2019s anchor set \u2014 take it to TRUE failure (0 RIR, real form breakdown) to recalibrate what failure actually feels like. Everything else this week stays at your normal 1\u20133 RIR.</div>';
  if(rawItem.ramp&&dsEffectiveVarIdx(rawItem)===0)h+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Ramp-up</b> '+rawItem.ramp+'</div>';
  var varIdx=dsEffectiveVarIdx(rawItem);
  var _av=(varIdx>0&&rawItem.variants)?rawItem.variants[varIdx-1]:null;
  var setupTxt=(_av&&(_av.setup||DS_VARIANT_SETUPS[item.id+"::"+varIdx]))||(varIdx>0?null:(rawItem.setup||DS_SETUPS[item.id]));
  if(setupTxt)h+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Setup</b> '+setupTxt+'</div>';
  if(rawItem.mistakes&&rawItem.mistakes.length){
    var _mkey=item.id, _mopen=!!st._mistakesOpen;
    h+='<div class="ds-mistakes" onclick="dsToggleMistakes(\''+_mkey+'\')"><div class="ds-mistakes-h">\u26A0 Common Mistakes '+(_mopen?'\u25B4':'\u25BE')+'</div>'
      +(_mopen?'<ul class="ds-mistakes-list">'+rawItem.mistakes.map(function(x){return '<li>'+x+'</li>';}).join("")+'</ul>':'')
      +'</div>';
  }
  var _box=h; h='';
  if(DS_PR[item.id]){ h+='<button class="ds-prbtn" onclick="dsPRStart(\''+item.id+'\')">\u25B6 Guided PAILs/RAILs</button><div class="ds-prpanel" id="ds-prpanel-'+item.id+'"><div class="ds-prphase" id="ds-prphase-'+item.id+'"></div><div class="ds-prtime" id="ds-prtime-'+item.id+'"></div><div class="ds-prcue" id="ds-prcue-'+item.id+'"></div><button class="ds-prstop" onclick="dsPRStop(\''+item.id+'\')">stop</button></div>'; }
  if(DS_CARD_SWAP&&rawItem.variants&&rawItem.variants.length){
    var _matchedOnlyViaVariant=_q&&!DS_CHIP_MODE&&!dsMainFieldsMatch(item,_q);
    var _chipBrowsing=_q&&DS_CHIP_MODE; // muscle-group chip: show every variant, not just the currently active one
    var _forceOpen=st._swapOpen||_matchedOnlyViaVariant||_chipBrowsing;
    h+='<div class="ds-swap" onclick="dsToggleSwap(\''+item.id+'\')">\u21C4 Swap this exercise'+(_matchedOnlyViaVariant?' <span style="color:var(--accent)">\u2014 match below \u2193</span>':(_chipBrowsing?' <span style="color:var(--accent)">\u2014 all '+dsChipLabelFor(_q)+' options \u2193</span>':''))+'</div>';
    if(_forceOpen){
      var sel=dsEffectiveVarIdx(rawItem);
      h+='<div class="ds-variants"><div class="ds-vh">Same slot: '+rawItem.slot+'</div>';
      h+='<div class="ds-vopt '+(sel===0?'ds-sel':'')+'" onclick="dsPickVariant(\''+item.id+'\',0)"><div class="ds-vn">'+dsHi(rawItem.name,_q)+'</div><div class="ds-vc">'+dsHi(rawItem.cue,_q)+'</div></div>';
      rawItem.variants.forEach(function(v,i){h+='<div class="ds-vopt '+(sel===i+1?'ds-sel':'')+'" onclick="dsPickVariant(\''+item.id+'\','+(i+1)+')"><div class="ds-vn">'+dsHi(v.name,_q)+'</div><div class="ds-vc">'+dsHi(v.cue||'',_q)+'</div></div>';});
      h+='</div>';
    }
  }
  if(item.log==='setsreps'){
    var target=item.sets||3; var lt=dsLastTime(item.id);
    if(lt&&lt.reps)_box+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Last time</b> <span>'+((lt.repsL!=null&&lt.repsR!=null)?(lt.repsL+'L / '+lt.repsR+'R'):(lt.reps+' reps'))+((lt.rir!=null)?(' \u00b7 '+dsRirLabel(lt.rir)):'')+(lt.load?(' \u00b7 '+lt.load):'')+'</span></div>';
    var _sugg=dsSuggestNext(item,lt);
    if(_sugg){
      if(dsReadyToProgress(item.id)) _box+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Next</b> '+_sugg+'</div>';
      else _box+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Next</b> '+_sugg+'</div>';
    }
    if(st._autoNote)_box+='<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Note</b> '+st._autoNote+'</div>';
    var _prog=DS_PROG[item.id];
    if(_prog && _prog.day===activeDate && _prog.prevReps!=null && _prog.prevReps!==_prog.reps){
      var _prng=dsRepRange(item.id);
      if(_prog.reps>_prog.prevReps){
        _box+='<div class="ds-progline" style="font-size:11px;color:#c084fc;margin:2px 0 6px;line-height:1.4">\u2191 Target up to '+_prog.reps+' reps (was '+_prog.prevReps+') \u2014 you earned it last session.</div>';
      } else if(_prog.bandUp && rawItem.gym){
        _box+='<div class="ds-progline" style="font-size:11px;color:#c084fc;margin:2px 0 6px;line-height:1.4">\u25B2 Progress day: add the smallest weight jump and restart at '+_prog.reps+' reps.</div>';
      } else if(_prog.bandUp){
        _box+='<div class="ds-progline" style="font-size:11px;color:#c084fc;margin:2px 0 6px;line-height:1.4">'+((dsDecMaxStep(item.id))?'\u25B2 Progress day: you\u2019re at the step limit \u2014 switch to the next band or tube stack, set Step to 0, and restart at '+_prog.reps+' reps.':'\u25B2 Progress day: add one step (+ next to Step) and stand 6\u201312 in further back. Restart at '+_prog.reps+' reps.')+'</div>';
      } else if(_prng){
        // Lower number only because the prescribed range itself changed.
        _box+='<div class="ds-progline" style="font-size:11px;color:#c084fc;margin:2px 0 6px;line-height:1.4">\u21BB This week\u2019s plan: range is '+_prng.lo+'\u2013'+_prng.hi+'. The number is a minimum \u2014 keep going until you have 0\u20132 reps left, and log what you actually did.</div>';
      }
    }
    h+=dsSetTableHtml(item,dsLastSameDay(item.id)||lt,st,target); // v537: Set / Previous / Reps / Done table
    var _deloadFill = dsDeloadActive() && st._load && !st._loadTouched;
    var loadFld = dsWantsLoad(item) ? '<input class="ds-wt'+(_deloadFill?' ds-wt-deload':'')+'" id="ds-load-'+item.id+'" placeholder="'+(rawItem.gym?'weight (lb)':'band / lb')+'" title="'+(_deloadFill?'Suggested \u2014 ~30% below last session for deload week':'')+'" value="'+(st._load||'')+'" oninput="dsRememberLoad(\''+item.id+'\')">'+(dsIsElasticBand(item)?dsBandPickerHTML(item.id)+dsStepCtlHTML(item.id,lt):'') : '';
    if(dsIsUnilateral(item)){
      h+='<div class="ds-logrow"><span class="ds-lbl">L</span><div class="ds-stepper"><button class="ds-stepbtn" onclick="dsBumpSide(\''+item.id+'\',\'L\',-1)">\u2212</button><input type="number" inputmode="numeric" min="0" max="999" class="ds-stepval ds-stepinput" id="ds-repsL-'+item.id+'" value="'+_dsSideVal(st._repsL)+'" oninput="dsRepsInputSide(\''+item.id+'\',\'L\')" onblur="dsRepsBlurSide(\''+item.id+'\',\'L\')"><button class="ds-stepbtn" onclick="dsBumpSide(\''+item.id+'\',\'L\',1)">+</button></div>'
        +'<span class="ds-lbl" style="margin-left:8px">R</span><div class="ds-stepper"><button class="ds-stepbtn" onclick="dsBumpSide(\''+item.id+'\',\'R\',-1)">\u2212</button><input type="number" inputmode="numeric" min="0" max="999" class="ds-stepval ds-stepinput" id="ds-repsR-'+item.id+'" value="'+_dsSideVal(st._repsR)+'" oninput="dsRepsInputSide(\''+item.id+'\',\'R\')" onblur="dsRepsBlurSide(\''+item.id+'\',\'R\')"><button class="ds-stepbtn" onclick="dsBumpSide(\''+item.id+'\',\'R\',1)">+</button></div>'
        +loadFld+'<div class="ds-dots" id="ds-dots-'+item.id+'">'+dsDots(item.id,target)+'</div></div>';
      h+='<div style="font-size:10.5px;margin:-2px 0 6px"><a href="#" onclick="dsToggleLR(\''+item.id+'\');return false;" style="color:#8b8b9c">\u21C4 log both sides together</a> <span style="color:#666">\u00b7 set a side to 0 to skip it</span></div>';
    } else {
      h+='<div class="ds-logrow"><span class="ds-lbl">Reps</span><div class="ds-stepper"><button class="ds-stepbtn" onclick="dsBump(\''+item.id+'\',-1)">\u2212</button><input type="number" inputmode="numeric" min="1" max="999" class="ds-stepval ds-stepinput" id="ds-reps-'+item.id+'" value="'+(st._reps||10)+'" oninput="dsRepsInput(\''+item.id+'\')" onblur="dsRepsBlur(\''+item.id+'\')"><button class="ds-stepbtn" onclick="dsBump(\''+item.id+'\',1)">+</button></div>'+loadFld+'<div class="ds-dots" id="ds-dots-'+item.id+'">'+dsDots(item.id,target)+'</div></div>';
      if(dsCanSplitLR(item)) h+='<div style="font-size:10.5px;margin:-2px 0 6px"><a href="#" onclick="dsToggleLR(\''+item.id+'\');return false;" style="color:#8b8b9c">\u21C4 log left / right separately</a></div>';
    }
    // v449: Effort chips removed from the card (unused, took space). Gym-mode RIR buttons still log RIR.
    // v453: optional one-tap effort tag, shown only once the last target set is logged.
    // Tags the final set only (Easy=3, Hard=1, Limit=0 RIR) so the existing progression logic reads it. Skipping it changes nothing.
    if(st.sets.length && !(rawItem&&rawItem.rehab)){ // v546: visible after any set, tags the latest one
      var _lastR=st.sets[st.sets.length-1].rir;
      h+='<div class="ds-efftag"><span class="ds-efftag-lbl">Set '+st.sets.length+' effort:</span>'+DS_EFFORT_TAGS.map(function(t){
        return '<button class="ds-effbtn'+(_lastR===t.rir?' on':'')+'" title="'+t.tip+'" onclick="dsTagEffort(\''+item.id+'\','+t.rir+')">'+t.label+'</button>';
      }).join('')+'<span class="ds-efftag-opt">optional</span></div>';
      if(_lastR!=null&&_lastR>=2.5) h+='<div class="ds-push-note">\ud83d\udd25 Easy means the set ended early. Do one more set now and keep going until another clean rep is unlikely.</div>';
    }
    h+=dsNoteHtml(item.id); // v564: per-exercise free-text note
    h+='<div class="ds-actionrow" style="display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;margin-top:8px">'
      +'<button class="ds-tp-btn" onclick="event.stopPropagation();dsTempoStart(\''+item.id+'\',\''+(item.tempo||'')+'\')" style="display:inline-block;width:140px;flex:0 0 140px;padding:8px 6px;font-size:12px;margin:0;border-radius:10px;white-space:nowrap;text-align:center">\u25b6 Guided</button>'
      +(dsMyoOK(item)?'<button class="ds-tp-btn" onclick="event.stopPropagation();dsMyoStart(\''+item.id+'\')" style="display:inline-block;width:90px;flex:0 0 90px;padding:8px 6px;font-size:12px;margin:0;border-radius:10px;white-space:nowrap;text-align:center;background:#c49bff">\u26a1 Myo</button>':'')
      +'<button class="ds-btn ds-logsetbtn" style="display:inline-block;width:140px;flex:0 0 140px;padding:8px 6px;font-size:12px;margin-top:0;border-radius:10px;white-space:nowrap;text-align:center" onclick="dsLogSet(\''+item.id+'\','+target+')">Log set ('+st.sets.length+(st.sets.length>=target?'':'/'+target)+')</button>'
      +(st.sets.length?'<button class="ds-undobtn" onclick="dsUndoSet(\''+item.id+'\')" title="Remove last set" style="flex:0 0 auto;border:1px solid #444;background:none;color:#aaa;border-radius:8px;padding:8px 10px;font-size:13px;cursor:pointer">\u21B6</button>':'')
      +'</div>';
  } else if(item.log==='time'){
    if(rawItem.perSide){
      var _half=Math.round(item.secs/2);
      var _idL=item.id+'_L', _idR=item.id+'_R';
      var _tsL=dsTimerLabel(_idL,_half), _tsR=dsTimerLabel(_idR,_half);
      h+='<div class="ds-sidewrap" style="display:flex;gap:8px;margin:6px 0">'
        +'<div style="flex:1;text-align:center"><div style="font-size:11px;color:#888;margin-bottom:4px;font-weight:700">LEFT</div><button class="ds-tbtn '+_tsL.cls+'" id="ds-t-'+_idL+'" style="width:100%" onclick="dsStartTimer(\''+_idL+'\','+_half+')">'+_tsL.txt+'</button></div>'
        +'<div style="flex:1;text-align:center"><div style="font-size:11px;color:#888;margin-bottom:4px;font-weight:700">RIGHT</div><button class="ds-tbtn '+_tsR.cls+'" id="ds-t-'+_idR+'" style="width:100%" onclick="dsStartTimer(\''+_idR+'\','+_half+')">'+_tsR.txt+'</button></div>'
        +'</div>';
      h+='<button class="ds-btn '+(done?'ds-lit':'')+'" onclick="dsMarkDoneSide(\''+item.id+'\','+_half+')">'+(done?'\u2713 Done':'Mark done')+'</button>';
    } else {
      var _ts=dsTimerLabel(item.id,item.secs);
      h+='<div class="ds-timerwrap"><button class="ds-tbtn '+_ts.cls+'" id="ds-t-'+item.id+'" onclick="dsStartTimer(\''+item.id+'\','+item.secs+')">'+_ts.txt+'</button></div>';
      h+='<button class="ds-btn '+(done?'ds-lit':'')+'" onclick="dsMarkDone(\''+item.id+'\')">'+(done?'\u2713 Done':'Mark done')+'</button>';
    }
  } else if(item.log==='cardio'){
    var mins=st.mins||item.defMin;
    h+='<div class="ds-logrow"><span class="ds-lbl">Min</span><div class="ds-stepper"><button class="ds-stepbtn" onclick="dsBumpMin(\''+item.id+'\',-5,'+item.perMin+')">\u2212</button><input type="number" inputmode="numeric" min="1" max="600" class="ds-stepval ds-stepinput" id="ds-min-'+item.id+'" value="'+mins+'" oninput="dsMinInput(\''+item.id+'\','+item.perMin+')" onblur="dsMinBlur(\''+item.id+'\','+item.perMin+')"><button class="ds-stepbtn" onclick="dsBumpMin(\''+item.id+'\',5,'+item.perMin+')">+</button></div><span class="ds-calprev" id="ds-calprev-'+item.id+'">\u2248'+calAdj(mins*item.perMin)+' kcal</span></div>';
    h+='<button class="ds-btn '+(done?'ds-lit':'')+'" onclick="dsLogCardio(\''+item.id+'\','+item.perMin+')">'+(done?'\u2713 Logged':'Log it')+'</button>';
  } else {
    h+='<button class="ds-btn '+(done?'ds-lit':'')+'" onclick="dsMarkDone(\''+item.id+'\')">'+(done?'\u2713 Done':'Mark done')+'</button>';
  }
  h=_hb+_fig+(_box?'<details class="ds-loadtip ds-infobox" style="margin:10px 0;background:rgba(251,146,60,0.10);border-left:3px solid #fb923c;border-radius:6px;padding:8px 10px"><summary class="ds-lt-h" style="font-size:13px;font-weight:700;color:#fdba74;cursor:pointer">💪 How to do it</summary><div style="margin-top:4px">'+_box+'</div></details>':'')+h;
  h+='</div></div>'; return h;
}
// Two taps: level, then site. Collapsed to one line until something is flagged.
function dsPainRow(id){
  var st=dsItemState(id), cur=dsPainGet(id), open=st._painOpen||!!cur;
  var col=cur?(cur.lvl>=3?'#ff6b6b':(cur.lvl===2?'#fbbf24':'#9a9d8c')):'#666';
  var h='<div class="ds-painwrap" style="margin-top:10px;border-top:1px solid #2a2a2a;padding-top:8px">';
  if(!open) return h+'<div onclick="dsPainToggleOpen(\''+id+'\')" style="font-size:11px;color:#8b8b9c;cursor:pointer">\u2295 Flag joint pain</div></div>';
  h+='<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="ds-lbl" style="color:'+col+'">Pain</span>';
  for(var l=1;l<=3;l++){
    var on=cur&&cur.lvl===l;
    h+='<span onclick="dsPainToggleLvl(\''+id+'\','+l+')" style="cursor:pointer;font-size:11px;padding:4px 9px;border-radius:8px;border:1px solid '+(on?col:'#3a3a3a')+';color:'+(on?col:'#888')+';'+(on?'font-weight:700':'')+'">'+DS_PAIN_LVL[l]+'</span>';
  }
  if(cur) h+='<span onclick="dsPainSet(\''+id+'\',0)" style="cursor:pointer;font-size:11px;color:#8b8b9c;margin-left:2px">clear</span>';
  h+='</div>';
  if(cur){
    h+='<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">';
    DS_PAIN_SITES.forEach(function(site){
      var on=cur.site===site;
      h+='<span onclick="dsPainSetSite(\''+id+'\',\''+site+'\')" style="cursor:pointer;font-size:11px;padding:3px 8px;border-radius:7px;border:1px solid '+(on?'var(--accent)':'#333')+';color:'+(on?'var(--accent)':'#777')+'">'+site+'</span>';
    });
    h+='</div>';
    if(cur.lvl>=3) h+='<div style="font-size:11px;color:#ff6b6b;margin-top:6px;line-height:1.4">Sharp pain means stop this movement today, not push through it. Log it and swap the exercise.</div>';
  }
  return h+'</div>';
}
var DS_COLLAPSE={}; try{ DS_COLLAPSE=JSON.parse(store.get("ds_collapse")||"{}"); }catch(e){ ftCaught(e,'startup'); DS_COLLAPSE={}; }
function dsSaveCollapse(){ try{ store.set("ds_collapse", JSON.stringify(DS_COLLAPSE)); }catch(e){ftCaught(e,'dsSaveCollapse');} }
function dsSecKey(label){ return String(label).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,''); }
function dsToggleSection(key,evt){ if(evt)evt.stopPropagation(); DS_COLLAPSE[key]=!DS_COLLAPSE[key]; dsSaveCollapse(); dsRender(); }
function dsRenderSection(label,meta,accent,items,blurb){
  var q=(DS_SEARCH||'').trim().toLowerCase();
  if(q){
    items=items.filter(function(it){return dsItemMatchesSearch(it,q);});
    if(!items.length)return '';
    DS_SEARCH_HITS+=items.length;
  }
  var key=dsSecKey(label);
  var collapsed=q?false:!!DS_COLLAPSE[key];
  var doneCount=0; items.forEach(function(it){ var v=dsViewOf(it); if(dsComplete(v.id))doneCount++; });
  var countLbl=items.length?(doneCount+'/'+items.length+' done'):'';
  var h='<div class="ds-seclabel'+(collapsed?' ds-collapsed':'')+'" onclick="dsToggleSection(\''+key+'\',event)">';
  h+='<div class="ds-t" style="color:'+accent+'">'+label+'</div><div class="ds-ln"></div>';
  h+='<div class="ds-meta">'+(collapsed?countLbl:meta)+'</div>';
  h+='<div class="ds-secchev">'+(collapsed?'\u25B6':'\u25BC')+'</div></div>';
  if(!collapsed){
    if(blurb)h+='<div class="ds-setup" style="margin:-2px 0 12px">'+blurb+'</div>';
    items.forEach(function(it,i){h+=dsRenderItem(it,i+1,accent);});
  }
  return h;
}
// Buckets a move into Warm-Up / Core / Main for the day-view section split (lifting days only).
// Reads the existing `slot`/`target`/`id` fields already on every exercise — no data changes needed.
function dsSectionBucket(it){
  var slot=(it.slot||'').toLowerCase();
  var id=(it.id||'').toLowerCase();
  if(id.indexOf('warmup-')===0 || id.indexOf('wu-')===0 || slot.indexOf('warm-up')>=0) return 'warmup';
  // Deliberately keyed off `slot` only, not `target` — target lists secondary muscles
  // (e.g. a back row that also hits "Core" as a stabilizer) and would wrongly pull
  // real main lifts into the Core group. `slot` reflects the exercise's actual role.
  if(/core|anti-rotation|anti-extension|\brotation\b|oblique/.test(slot)) return 'core';
  return 'main';
}
// Hardcoded hex, not CSS var() — var(--accent)/(--accent3) are scoped to a #tg-app
// element that doesn't exist in this DOM, so they silently resolve to nothing here.
var DS_SEC_ACCENT_WARMUP='#7dd3fc', DS_SEC_ACCENT_CORE='#c4b5fd', DS_SEC_ACCENT_MAIN='#e8ff47';
var DS_REST_SECS = 60;
var DS_SEC_PER_REP = 3.5; // average concentric+eccentric time per controlled rep, used to estimate exercise duration

// Parses a leading minute estimate out of an rx string like "~25 min easy spin",
// "20–30 min", or "~30 min brisk". Ranges are averaged. Returns null if no minute value found.
function dsParseRxMinutes(rx){
  if(!rx) return null;
  var m = String(rx).match(/(\d+(?:\.\d+)?)\s*(?:[–\-]\s*(\d+(?:\.\d+)?))?\s*min/i);
  if(!m) return null;
  var lo = parseFloat(m[1]);
  var hi = m[2] ? parseFloat(m[2]) : lo;
  return (lo+hi)/2;
}

function dsEstimateSeconds(ex){
  if(ex.actualSecs!=null){
    var rawId0 = ex.id && ex.id.indexOf("sess_")===0 ? ex.id.slice(5) : ex.id;
    var item0 = rawId0 ? dsRawItem(rawId0) : null;
    // The 15-min cap guards against stale/corrupted strength-set data (pre-fix
    // gap bug) where a single lift exercise could show an inflated duration.
    // Cardio/yoga sessions (rides, walks, yoga flows) are legitimately >15 min,
    // so give them a much higher ceiling instead of the strength-set cap.
    var isCardioOrYoga = (item0 && item0.log==="cardio") || ex.type==="cardio" || ex.type==="yoga";
    var cap = isCardioOrYoga ? 10800 : 900; // 180 min vs 15 min
    return Math.min(ex.actualSecs, cap);
  }
  var rawId = ex.id && ex.id.indexOf("sess_")===0 ? ex.id.slice(5) : ex.id;
  var item = rawId ? dsRawItem(rawId) : null;
  var minMatch = ex.reps && String(ex.reps).match(/(\d+(?:\.\d+)?)\s*min/i);
  // Also check the display name for a "(NN min)" pattern — covers entries like
  // "Yoga (30 min)" logged before actualSecs was captured for that flow, so
  // older stored entries recover their real duration instead of the flat fallback.
  if(!minMatch) minMatch = ex.name && String(ex.name).match(/\((\d+(?:\.\d+)?)\s*min\)/i);

  if(item && item.log==="time"){
    var sets = ex.sets || 1;
    return sets * (item.secs || 30);
  }
  if(minMatch){
    return Math.round(parseFloat(minMatch[1]) * 60);
  }
  if(item && item.log==="setsreps" && ex.sets){
    var repsPerSet = parseInt(ex.reps, 10) || 8;
    return ex.sets * repsPerSet * DS_SEC_PER_REP + Math.max(0, ex.sets-1) * DS_REST_SECS;
  }
  if(ex.sets){ // custom/dropdown-logged, no matching item definition
    var reps2 = parseInt(ex.reps, 10) || 10;
    return ex.sets * reps2 * DS_SEC_PER_REP + Math.max(0, ex.sets-1) * DS_REST_SECS;
  }
  // "done"-type items (a single complete button, no sets/mins captured) — e.g.
  // Easy Ride, Post-session Walk. Fall back to the prescribed rx duration
  // (e.g. "~25 min") rather than a flat guess, so cardio cards like these
  // count their real prescribed time instead of a token 90 seconds.
  if(item && item.rx){
    var rxMin = dsParseRxMinutes(item.rx);
    if(rxMin!=null) return Math.round(rxMin*60);
  }
  return 90; // flat fallback for anything unparseable (e.g. simple dropdown log with no set/rep detail)
}

function dsDailyTrainingSeconds(key){
  var day = getDay(key);
  return (day.exercises||[]).reduce(function(sum, ex){ return sum + dsEstimateSeconds(ex); }, 0);
}

function dsFormatTrainingTime(totalSecs){
  var mins = Math.round(totalSecs/60);
  if(mins < 60) return mins + " min";
  var h = Math.floor(mins/60), m = mins % 60;
  return h + "h " + m + "m";
}
// Formats an epoch-ms timestamp as a local wall-clock time, e.g. "6:42 AM" — used to show
// each exercise's start/end time in the health/week exports.
function dsFmtClock(ts){
  if(!ts) return '';
  try{ return new Date(ts).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}); }catch(e){ ftCaught(e,'dsFmtClock'); return ''; }
}
function dsFmtTimeRange(ex){
  if(!ex || !ex.startTs) return '';
  var a=dsFmtClock(ex.startTs), b=ex.endTs?dsFmtClock(ex.endTs):'';
  if(!a) return '';
  return (b && b!==a) ? (a+'\u2013'+b) : a;
}

/* ── Google Health manual-log export ──
   Google Health's "Add workout" screen wants: activity type, duration, calories.
   It has no file-import — this builds a copy/paste-ready summary so logging by hand is fast. */
function dsHealthActivityType(ex){
  var t=(ex.type||'').toLowerCase(), n=(ex.name||'').toLowerCase();
  if(t==='yoga'||n.indexOf('yoga')>=0||n.indexOf('flow')>=0||n.indexOf('pose')>=0) return 'Yoga';
  if(t==='cardio'||n.indexOf('ride')>=0||n.indexOf('bike')>=0) return 'Biking';
  if(n.indexOf('walk')>=0||n.indexOf('ruck')>=0) return 'Walking';
  return 'Strength training';
}
/* Detail-line helpers for the export. Sets/reps (true per-side numbers when logged L/R,
   a hold duration for timed work), then load + effort so a pasted summary is reviewable. */
function dsHealthSetsText(ex){
  var n = +ex.sets||0;
  var setWord = n===1 ? "set" : "sets";
  if(ex.repsL && ex.repsR){
    var L=String(ex.repsL), R=String(ex.repsR);
    if(L===R) return n+" "+setWord+" \u00d7 "+L+" per side";
    return n+" "+setWord+" \u00d7 L "+L+" \u00b7 R "+R;
  }
  if(n) return n+" "+setWord+(ex.reps?" \u00d7 "+ex.reps:"");
  if(ex.reps) return String(ex.reps);
  // No sets/reps captured: a timed hold or flow. Show the duration instead of nothing.
  var rawId = ex.id && ex.id.indexOf("sess_")===0 ? ex.id.slice(5) : ex.id;
  var item = rawId ? dsRawItem(rawId) : null;
  if(ex.actualSecs==null && item && item.log==="time" && item.secs){
    var ns = item.sets || 1;
    return (ns>1 ? ns+" \u00d7 " : "")+item.secs+"s"+(item.perSide?" per side":"");
  }
  var secs = dsEstimateSeconds(ex);
  return secs>0 ? dsFormatTrainingTime(secs) : "";
}
function dsHealthLoadRirText(ex){
  var out=[];
  var load = ex.load ? String(ex.load).replace(/\|/g," / ") : "";
  if(load) out.push("load "+load);
  if(ex.rir!=null && String(ex.rir)!=="") out.push("RIR "+ex.rir);
  return out.join(", ");
}
function dsBuildHealthExportText(key){
  key = key || activeDate;
  var day = getDay(key);
  var list = (day.exercises||[]).slice();
  var label = (key===todayKey()) ? "Today" : prettyDate(key);
  var medList = (day.meditation||[]).filter(function(s){return +s.mins>0;});
  var medMins = medList.reduce(function(a,s){return a+(+s.mins||0);},0);
  if(!list.length && !medList.length){
    return label+" ("+key+")\nNo completed exercises logged yet.";
  }
  // Group by activity type for a quick top-line summary (how Google Health's Add Workout screen wants it)
  var groups = {};
  var totalCal = 0;
  list.forEach(function(ex){
    var type = dsHealthActivityType(ex);
    var secs = dsEstimateSeconds(ex);
    var cal = Math.round(ex.calories||0);
    totalCal += cal;
    if(!groups[type]) groups[type] = {secs:0, cal:0};
    groups[type].secs += secs;
    groups[type].cal += cal;
  });
  var lines = [];
  lines.push(label+" \u2014 Workout Summary ("+key+")");
  lines.push("");
  lines.push("QUICK LOG (for Google Health \u2192 Add Workout):");
  Object.keys(groups).forEach(function(type){
    var g = groups[type];
    lines.push("\u2022 "+type+" \u2014 "+dsFormatTrainingTime(g.secs)+" \u2014 "+Math.round(g.cal)+" kcal");
  });
  if(medList.length) lines.push("\u2022 Meditation \u2014 "+medMins+" min");
  if(list.length){
  lines.push("");
  lines.push("Total: "+dsFormatTrainingTime(dsDailyTrainingSeconds(key))+" \u2014 "+Math.round(totalCal)+" kcal");
  lines.push("");
  lines.push("EXERCISE DETAIL:");
  list.forEach(function(ex){
    var bits = [ex.name];
    var sc = dsHealthSetsText(ex); if(sc) bits.push(sc);
    var lr = dsHealthLoadRirText(ex); if(lr) bits.push(lr);
    if(ex.calories) bits.push(Math.round(ex.calories)+" kcal");
    var tr=dsFmtTimeRange(ex); if(tr) bits.push(tr);
    lines.push("\u2022 "+bits.join(" \u2014 "));
  });
  }
  if(medList.length){
    lines.push("");
    lines.push("MEDITATION DETAIL (not in the kcal total):");
    medList.forEach(function(s){
      lines.push("\u2022 "+(s.type||"Silent")+" \u2014 "+s.mins+" min"+(s.clarity?" \u2014 clarity "+s.clarity+"/5":""));
    });
  }
  return lines.join("\n");
}
// ── PER-EXERCISE PROGRESS VIEW ──────────────────────────────────────────
// Merges this device's own local history (richer — carries load/RIR per set and,
// since v9, start/end clock times) with the Progressive Overload sheet's cached
// history (DS_CLOUD_HIST — covers dates logged on other devices this one hasn't
// synced down as full day objects). Local wins on a date collision.
function dsExerciseHistory(id){
  var sid="sess_"+id, out={}, order=[];
  Object.keys(appData).forEach(function(k){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    var d=appData[k]; if(!d||!d.exercises) return;
    d.exercises.forEach(function(e){
      if(e.id!==sid) return;
      if(!out[k]) order.push(k);
      out[k]={date:k,reps:dsCleanField(e.reps),load:dsCleanField(e.load),sets:e.sets,rir:e.rir,startTs:e.startTs,endTs:e.endTs};
    });
  });
  (DS_CLOUD_HIST[id]||[]).forEach(function(r){
    if(out[r.date]) return; // local already has this date, richer data
    if(!out[r.date]) order.push(r.date);
    out[r.date]={date:r.date,reps:r.reps,load:r.load,sets:r.sets,rir:r.rir};
  });
  return order.sort().reverse().slice(0,20).map(function(k){return out[k];});
}
function dsBuildExerciseHistoryText(id){
  var item=dsRawItem(id); var name=(item&&item.name)||id;
  var hist=dsExerciseHistory(id);
  if(!hist.length) return name+"\n\nNo logged history yet for this exercise.";
  var lines=[name+" \u2014 Progress (last "+hist.length+" session"+(hist.length===1?"":"s")+")",""];
  hist.forEach(function(h){
    var bits=[prettyDate(h.date)];
    if(h.sets) bits.push(h.sets+" sets"+(h.reps?" \u00d7 "+h.reps:""));
    else if(h.reps) bits.push(h.reps);
    else bits.push("Done (no set detail logged)");
    if(h.load) bits.push(h.load);
    if(h.rir!=null && h.rir!=='') bits.push("RIR "+h.rir);
    var tr=dsFmtTimeRange(h); if(tr) bits.push(tr);
    lines.push("\u2022 "+bits.join(" \u2014 "));
  });
  return lines.join("\n");
}
function dsShowExerciseHistory(id){
  try{ dsToast('Loading progress\u2026'); }catch(e0){ftCaught(e0,'dsShowExerciseHistory');}
  var modal = document.getElementById('ds-health-export-modal');
  var ta = document.getElementById('ds-health-export-text');
  var title = document.getElementById('ds-health-export-title');
  if(!modal||!ta) return;
  var item=dsRawItem(id); var name=(item&&item.name)||id;
  DS_EXPORT_KIND='history'; DS_EXPORT_HISTORY_ID=id;
  if(title) title.textContent = name+" \u2014 Progress";
  try{
    ta.value = dsBuildExerciseHistoryText(id);
  }catch(e){
    ta.value = name+"\n\nCouldn't load history ("+((e&&e.message)||e)+"). Tap the thumbs-down / let David know if this keeps happening.";
  }
  modal.style.display = 'flex';
  try{ ta.focus(); ta.select(); }catch(e2){}
}
var DS_EXPORT_HISTORY_ID=null;
function dsShowHealthExport(){
  var modal = document.getElementById('ds-health-export-modal');
  var ta = document.getElementById('ds-health-export-text');
  var title = document.getElementById('ds-health-export-title');
  if(!modal||!ta) return;
  DS_EXPORT_KIND='workout';
  title.textContent = (isToday()?"Today's":prettyDate(activeDate)+"'s")+" Workout";
  ta.value = dsBuildHealthExportText(activeDate);
  modal.style.display = 'flex';
  ta.focus(); ta.select();
}
function dsCopyHealthExport(){
  var ta = document.getElementById('ds-health-export-text');
  if(!ta) return;
  ta.select();
  var done=false;
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(ta.value); done=true; } }catch(e){}
  if(!done){ try{ document.execCommand('copy'); done=true; }catch(e){} }
  dsToast(done ? '✓ Copied' : 'Select the text above and copy manually');
}
function dsDownloadHealthExport(){
  var ta = document.getElementById('ds-health-export-text');
  if(!ta) return;
  var fnamePrefix = DS_EXPORT_KIND==='food' ? 'food-' : (DS_EXPORT_KIND==='week' ? 'week-' : (DS_EXPORT_KIND==='history' ? 'history-'+(DS_EXPORT_HISTORY_ID||'ex')+'-' : 'workout-'));
  var fnameKey = DS_EXPORT_KIND==='week' ? localDateKey(_weekStartMon()) : activeDate;
  var blob = new Blob([ta.value], {type:'text/plain'});
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = fnamePrefix+fnameKey+'.txt';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  dsToast('✓ Downloaded '+fnamePrefix+fnameKey+'.txt');
}

/* ── Weekly export — same copy/download pattern as the daily workout export,
   but rolls up Mon\u2013today (or the last 7 logged days) into one text block:
   totals, then a per-day exercise breakdown with sets/reps/load/RIR. */
function dsBuildWeekExportText(){
  var start=_weekStartMon(), now=new Date(), keys=[];
  for(var i=0;i<7;i++){ var d=new Date(start); d.setDate(start.getDate()+i); if(d>now) break; keys.push(localDateKey(d)); }
  var totalCal=0, totalSecs=0, workoutDays=0, medTotal=0;
  var dayBlocks=[];
  keys.forEach(function(k){
    var dd=appData[k]; var list=(dd&&dd.exercises)?dd.exercises.slice():[];
    var strengthList=list.filter(function(e){return e.sets || (e.type==='strength');});
    var medL=(dd&&dd.meditation)?dd.meditation.filter(function(s){return +s.mins>0;}):[];
    if(!list.length && !medL.length) return;
    if(list.length) workoutDays++;
    var dayCal=0;
    list.forEach(function(e){ dayCal+=Math.round(e.calories||0); });
    totalCal+=dayCal;
    totalSecs+=dsDailyTrainingSeconds(k);
    var lines=[prettyDate(k)+" ("+k+")"];
    list.forEach(function(ex){
      var bits=[ex.name];
      var _sc=dsHealthSetsText(ex); if(_sc) bits.push(_sc);
      var _lr=dsHealthLoadRirText(ex); if(_lr) bits.push(_lr);
      if(ex.calories) bits.push(Math.round(ex.calories)+" kcal");
      var tr=dsFmtTimeRange(ex); if(tr) bits.push(tr);
      lines.push("  \u2022 "+bits.join(" \u2014 "));
    });
    if(medL.length){
      var dm=medL.reduce(function(a,s){return a+(+s.mins||0);},0);
      medTotal+=dm;
      lines.push("  \u2022 Meditation \u2014 "+dm+" min"+(medL.length>1?" ("+medL.length+" sessions)":""));
    }
    dayBlocks.push(lines.join("\n"));
  });
  if(!dayBlocks.length){
    return "This week ("+prettyDate(localDateKey(start))+" \u2192 "+prettyDate(localDateKey(now))+")\nNo completed exercises logged yet.";
  }
  var out=[];
  out.push("Weekly Workout Export \u2014 "+prettyDate(localDateKey(start))+" \u2192 "+prettyDate(localDateKey(now)));
  out.push("");
  out.push("TOTALS: "+workoutDays+" day"+(workoutDays===1?"":"s")+" logged \u2014 "+dsFormatTrainingTime(totalSecs)+" \u2014 "+Math.round(totalCal)+" kcal"+(medTotal?" \u2014 meditation "+medTotal+" min":""));
  out.push("");
  out.push(dayBlocks.join("\n\n"));
  return out.join("\n");
}
function dsShowWeekExport(){
  var modal = document.getElementById('ds-health-export-modal');
  var ta = document.getElementById('ds-health-export-text');
  var title = document.getElementById('ds-health-export-title');
  if(!modal||!ta) return;
  DS_EXPORT_KIND='week';
  title.textContent = "This Week's Workouts";
  ta.value = dsBuildWeekExportText();
  modal.style.display = 'flex';
  ta.focus(); ta.select();
}

var DS_EXPORT_KIND='workout';
var DS_FOOD_EXPORT_ORDER=['Breakfast','Lunch','Snack','Dinner'];
function dsBuildFoodExportText(key){
  key = key || activeDate;
  var day = getDay(key);
  var foods = (day.foods||[]).slice();
  var label = (key===todayKey()) ? "Today" : prettyDate(key);
  if(!foods.length){
    return label+" ("+key+")\nNo food logged yet.";
  }
  var groups = {}; DS_FOOD_EXPORT_ORDER.forEach(function(w){ groups[w] = []; });
  var totals = {cal:0, protein:0, carbs:0, fat:0, fiber:0, sodium:0, satfat:0, chol:0};
  foods.forEach(function(f){
    var win;
    if(f.mealTag && groups.hasOwnProperty(f.mealTag)){
      win = f.mealTag;
    } else {
      var ts=parseInt(f.id,10);
      var hourFloat = 12;
      if(!isNaN(ts) && ts>1e12){ var d=new Date(ts); hourFloat=d.getHours()+d.getMinutes()/60; if(hourFloat<5) hourFloat+=24; }
      win = dsMealWindowFor(hourFloat);
    }
    if(!groups[win]) groups[win]=[];
    groups[win].push(f);
    totals.cal += (+f.cal||0); totals.protein += (+f.protein||0);
    totals.carbs += (+f.carbs||0); totals.fat += (+f.fat||0); totals.fiber += (+f.fiber||0); totals.sodium += (+f.sodium||0); totals.satfat += (+f.satfat||0); totals.chol += (+f.chol||0);
  });
  var lines = [];
  lines.push(label+" \u2014 Food Log ("+key+")");
  lines.push("");
  var order = DS_FOOD_EXPORT_ORDER.concat(Object.keys(groups).filter(function(w){return DS_FOOD_EXPORT_ORDER.indexOf(w)<0;}));
  order.forEach(function(win){
    var items = groups[win];
    if(!items || !items.length) return;
    var wCal=0,wP=0,wC=0,wF=0;
    lines.push(win.toUpperCase()+":");
    items.forEach(function(f){
      wCal+=(+f.cal||0); wP+=(+f.protein||0); wC+=(+f.carbs||0); wF+=(+f.fat||0);
      var bits = [Math.round(+f.cal||0)+" kcal", Math.round(+f.protein||0)+"g P", Math.round(+f.carbs||0)+"g C", Math.round(+f.fat||0)+"g F"];
      if(+f.fiber) bits.push(Math.round(+f.fiber)+"g Fb");
      if(+f.sodium) bits.push(Math.round(+f.sodium)+"mg Na");
      if(+f.satfat) bits.push(Math.round(+f.satfat)+"g SatFat");
      if(+f.chol) bits.push(Math.round(+f.chol)+"mg Chol");
      lines.push("\u2022 "+f.name+" \u2014 "+bits.join(" \u00b7 "));
    });
    lines.push("  Subtotal: "+Math.round(wCal)+" kcal \u00b7 "+Math.round(wP)+"g P \u00b7 "+Math.round(wC)+"g C \u00b7 "+Math.round(wF)+"g F");
    lines.push("");
  });
  lines.push("DAILY TOTAL:");
  lines.push(Math.round(totals.cal)+" kcal \u00b7 "+Math.round(totals.protein)+"g protein \u00b7 "+Math.round(totals.carbs)+"g carbs \u00b7 "+Math.round(totals.fat)+"g fat"+(totals.fiber?(" \u00b7 "+Math.round(totals.fiber)+"g fiber"):"")+(totals.sodium?(" \u00b7 "+Math.round(totals.sodium)+"mg sodium"):"")+(totals.satfat?(" \u00b7 "+Math.round(totals.satfat)+"g sat fat"):"")+(totals.chol?(" \u00b7 "+Math.round(totals.chol)+"mg cholesterol"):""));
  return lines.join("\n");
}
function dsShowFoodExport(){
  var modal = document.getElementById('ds-health-export-modal');
  var ta = document.getElementById('ds-health-export-text');
  var title = document.getElementById('ds-health-export-title');
  if(!modal||!ta) return;
  DS_EXPORT_KIND='food';
  title.textContent = (isToday()?"Today's":prettyDate(activeDate)+"'s")+" Food Log";
  ta.value = dsBuildFoodExportText(activeDate);
  modal.style.display = 'flex';
  ta.focus(); ta.select();
}

/* ── Weekly Activity Minutes (rolling 7-day, all logged activity types) ── */
var ACTIVITY_GOAL = parseInt(store.get('ft_activity_goal')) || 300;
function dsWeeklyActivityMinutes(endKey){
  endKey = endKey || utahTodayKey();
  var totalMin = 0;
  var cursor = new Date(keyToDate(endKey));
  for(var i=0;i<7;i++){
    var k = localDateKey(cursor);
    // Lift sessions + yoga sessions + rides/walks — all logged exercises, duration parsed from each entry
    totalMin += dsDailyTrainingSeconds(k)/60;
    cursor.setDate(cursor.getDate()-1);
  }
  return Math.round(totalMin);
}
// True calendar-week total: Monday through Sunday containing refDate, summed
// only through today (doesn't project future days). Resets to 0 every Monday.
function dsCalendarWeekActivityMinutes(refKey){
  refKey = refKey || utahTodayKey();
  var ref = new Date(keyToDate(refKey));
  var dow = ref.getDay(); // 0=Sun,1=Mon,...6=Sat
  var daysSinceMon = (dow===0) ? 6 : (dow-1);
  var monday = new Date(ref);
  monday.setDate(ref.getDate()-daysSinceMon);
  var totalMin = 0;
  var cursor = new Date(monday);
  for(var i=0;i<7;i++){
    if(cursor > ref) break; // don't count future days within the week
    var k = localDateKey(cursor);
    totalMin += dsDailyTrainingSeconds(k)/60;
    cursor.setDate(cursor.getDate()+1);
  }
  return Math.round(totalMin);
}
var DS_TIME_CRUNCH = (function(){ try{ return store.get("ds_tc")==="1"; }catch(e){ ftCaught(e,'startup'); return false; } })();
var DS_TC_KEEP_SLOTS = {"Warm-up":1,"Horizontal Push":1,"Vertical Push":1,"Horizontal Pull":1,"Vertical Pull":1,"Squat":1,"Hinge":1};
var DS_TC_KEEP_IDS = {"tue-bridge":1,"tue-lat":1};  // glute activation kept on crunch days (SI-joint priority)
function dsTcKeep(m){ return !!(DS_TC_KEEP_SLOTS[m.slot] || DS_TC_KEEP_IDS[m.id]); }
function dsToggleTimeCrunch(){ DS_TIME_CRUNCH=!DS_TIME_CRUNCH; try{ store.set("ds_tc", DS_TIME_CRUNCH?"1":"0"); }catch(e){ftCaught(e,'dsToggleTimeCrunch');} dsRender(); }
function dsGuestShowExtras(){ try{ return store.get('ds_guest_extras')==='1'; }catch(e){ ftCaught(e,'dsGuestShowExtras'); return false; } }
function dsSetGuestExtras(on){ try{ store.set('ds_guest_extras', on?'1':'0'); }catch(e){ftCaught(e,'dsSetGuestExtras');} dsRender(); }
function dsExtrasHidden(){ return dsGuestMode() && !dsGuestShowExtras(); }
function dsRenderExtras(){
  if(dsExtrasHidden()){
    return '<div class="card" style="font-size:12px;color:#aaa;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;line-height:1.6">'
      +'The built-in extras (home band, mobility and bodyweight routines) are hidden while a custom plan is active.<br><br>'
      +'To add gym exercises to a day, use <span style="color:#6fcf97;text-decoration:underline;cursor:pointer" onclick="dsCustomOpen()">Custom Exercise Set</span>, '
      +'or edit the plan itself in Settings \u2192 Exercise Plan \u2192 Edit Plan.<br><br>'
      +'<span style="color:#6fcf97;text-decoration:underline;cursor:pointer" onclick="dsSetGuestExtras(true)">Show the built-in extras anyway</span></div>';
  }
  var html=dsRenderSection('Morning Activation',DS_MORNING.meta,DS_MORNING.accent,DS_MORNING.moves,DS_MORNING.blurb);
  html+=dsRenderSection('Pre-Workout',DS_PRE.meta,DS_PRE.accent,DS_PRE.moves,DS_PRE.blurb);
  html+=dsRenderSection('Mobility',DS_MOBILITY.meta,DS_MOBILITY.accent,DS_MOBILITY.moves,DS_MOBILITY.blurb);
  return html;
}
function dsEstMin(moves){ var t=0; moves.forEach(function(m){ if(m.log==="setsreps"){ t+=(m.sets||3)*2; } else if(m.log==="time"){ t+=Math.ceil((m.secs||30)/60)*(m.sets||1)+1; } else if(m.log==="cardio"){ t+=(m.defMin||20); } else { t+=2; } }); return t; }
function dsRenderSearchAll(q){
  var html='',totalHits=0;
  DS_ORDER.forEach(function(d){
    var SSd=dsSessOf(d);
    var hits=SSd.moves.filter(function(it){return dsItemMatchesSearch(it,q);});
    var custom=dsCustomMoves(d).filter(function(it){return dsItemMatchesSearch(it,q);});
    var all=hits.concat(custom);
    if(all.length){ totalHits+=all.length; html+=dsRenderSection(DS_DAYLABEL[d]+' \u2014 '+SSd.title,'',SSd.accent,all,''); }
  });
  var extras=[
    {label:'Morning Activation',accent:DS_MORNING.accent,moves:DS_MORNING.moves},
    {label:'Pre-Workout',accent:DS_PRE.accent,moves:DS_PRE.moves},
    {label:'Mobility',accent:DS_MOBILITY.accent,moves:DS_MOBILITY.moves}
  ];
  if(dsExtrasHidden()) extras=[];
  extras.forEach(function(ex){
    var m=ex.moves.filter(function(it){return dsItemMatchesSearch(it,q);});
    if(m.length){ totalHits+=m.length; html+=dsRenderSection(ex.label,'',ex.accent,m,''); }
  });
  // Exercises cut from the weekly plan still live in DS_RESERVE_MOVES — include them
  // so search finds everything the app knows about.
  try{
    var _seen={};
    DS_ORDER.forEach(function(d){ dsSessOf(d).moves.forEach(function(it){ if(it&&it.id)_seen[it.id]=1; }); });
    extras.forEach(function(ex){ ex.moves.forEach(function(it){ if(it&&it.id)_seen[it.id]=1; }); });
    var _res=(DS_RESERVE_MOVES).filter(function(it){ return it&&it.id&&it.name&&!_seen[it.id]&&dsItemMatchesSearch(it,q); });
    if(_res.length){ totalHits+=_res.length; html+=dsRenderSection('Not in current plan','','var(--muted)',_res,''); }
  }catch(e){ftCaught(e,'dsRenderSearchAll');}
  DS_SEARCH_HITS=totalHits;
  return html;
}

// Protein distribution by meal window (Areta et al. / Schoenfeld — spreading
// protein into 3-4 doses of ~0.3-0.4g/kg rather than back-loading it improves
// the muscle protein synthesis response vs the same total in 1-2 meals).
// Meal window is inferred from each food entry's timestamp id (Date.now()
// based) rather than requiring a manual meal-tag on every food logged.
var DS_MEAL_WINDOWS=[
  {label:'Breakfast', start:5, end:10.5},
  {label:'Lunch', start:10.5, end:14.5},
  {label:'Snack', start:14.5, end:17},
  {label:'Dinner', start:17, end:20.5},
  {label:'Snack', start:20.5, end:29} // wraps past midnight up to 5am
];
function dsMealWindowFor(hourFloat){
  for(var i=0;i<DS_MEAL_WINDOWS.length;i++){
    var w=DS_MEAL_WINDOWS[i];
    if(hourFloat>=w.start && hourFloat<w.end) return w.label;
  }
  return 'Snack'; // late-night / past-midnight fallback
}
function dsProteinByMealToday(dayKey){
  var day=appData[dayKey||activeDate]; var out={}; DS_MEAL_WINDOWS.forEach(function(w){out[w.label]=0;});
  if(!day||!day.foods) return out;
  day.foods.forEach(function(f){
    var win;
    if(f.mealTag && out.hasOwnProperty(f.mealTag)){
      win=f.mealTag; // explicit tag set at logging time — always trusted over any time guess
    } else {
      var ts=parseInt(f.id,10);
      var hourFloat = 12; // default to midday if id isn't a parseable timestamp (e.g. seeded/imported foods)
      if(!isNaN(ts) && ts>1e12){ var d=new Date(ts); hourFloat=d.getHours()+d.getMinutes()/60; if(hourFloat<5) hourFloat+=24; }
      win=dsMealWindowFor(hourFloat);
    }
    out[win]+=(+f.protein||0);
  });
  return out;
}
var DS_MV_ORDER=['Chest','Back','Shoulders','Rear Delts','Biceps','Triceps','Forearms','Quads','Glutes','Hamstrings','Calves','Core'];
// DS_MV lives in data-exercises.js
  DS_MV['sat-growth-row']={'Back':1,'Biceps':0.5,'Rear Delts':0.5,'Forearms':0.5};
  DS_MV['sat-growth-pulldown']={'Back':1,'Biceps':.7,'Forearms':.5};
  DS_MV['sat-growth-ohp']={'Shoulders':1,'Triceps':.5};
  DS_MV['sat-growth-pushup']={'Chest':1,'Triceps':.5,'Shoulders':.5};
  DS_MV['sat-growth-curl']={'Biceps':1,'Forearms':.3};
  DS_MV['sat-growth-tri']={'Triceps':1,'Forearms':.3};

// The custom-plan loader runs earlier in the file, before DS_MV/DS_SETUPS exist,
// so its muscle map and setup text are applied here on a second pass.
(function dsReapplyCustomPlanTables(){
  var raw=dsCustomPlanRaw();
  if(!raw) return;
  try{
    var obj=JSON.parse(raw);
    if(obj.mv) for(var id in obj.mv) DS_MV[id]=obj.mv[id];
    if(obj.setups) for(var sid in obj.setups) DS_SETUPS[sid]=obj.setups[sid];
    if(obj.demos) for(var did in obj.demos){ if(DS_DEMOS[obj.demos[did]]) DS_DEMOMAP[did]=obj.demos[did]; }
  }catch(e){ ftCaught(e,'dsReapplyCustomPlanTables'); console.warn('Custom plan tables could not be applied.'); }
})();
var DS_MV_NAMEIDX=null;
function dsMVNameIdx(){
  if(DS_MV_NAMEIDX) return DS_MV_NAMEIDX;
  DS_MV_NAMEIDX={};
  Object.keys(DS_MV).forEach(function(id){
    try{ var raw=dsRawItem(id); if(raw&&raw.name) DS_MV_NAMEIDX[String(raw.name).toLowerCase().trim()]=id;
      if(raw&&raw.variants){ raw.variants.forEach(function(v){ if(v&&v.name) DS_MV_NAMEIDX[String(v.name).toLowerCase().trim()]=id; }); }
    }catch(e){ftCaught(e,'dsMVNameIdx');}
  });
  return DS_MV_NAMEIDX;
}
function dsMVWeekMondayKey(){
  var d0=new Date(); var dow=d0.getDay(); var offset=(dow===0)?-6:(1-dow);
  var mon=new Date(d0); mon.setDate(mon.getDate()+offset);
  return localDateKey(mon);
}
function dsMVDateKeysRolling(){
  // Trailing 7 days including today — "how am I trending right now"
  var out=[]; var now=new Date();
  for(var d=0;d<7;d++){ var dt=new Date(now); dt.setDate(now.getDate()-d); out.push(localDateKey(dt)); }
  return out;
}
function dsMVDateKeysCalendarWeek(){
  // Monday..Sunday of the current calendar week — "did this week hit its targets"
  // Partial (fewer than 7 days of data) on any day before Sunday, by design.
  var monKey=dsMVWeekMondayKey(); var mon=keyToDate(monKey); var out=[];
  for(var i=0;i<7;i++){ var dt=new Date(mon); dt.setDate(mon.getDate()+i); out.push(localDateKey(dt)); }
  return out;
}
function dsMVWeek(dateKeys){
  var keys=dateKeys||dsMVDateKeysRolling();
  var out={}; DS_MV_ORDER.forEach(function(m){out[m]=0;});
  for(var d=0;d<keys.length;d++){
    var key=keys[d];
    var ui=DS_UI[key]||{};
    var sessCount={};
    try{ var day=appData[key]; if(day&&day.exercises){ day.exercises.forEach(function(e){
      var eid=e.id?String(e.id):"";
      if(eid.indexOf('sess_')===0){ var xid=eid.slice(5); var n1=(e.sets!=null?e.sets:1); if(!sessCount[xid]||n1>sessCount[xid])sessCount[xid]=n1; return; }
      if(eid.indexOf('sheet_')===0){ var mid=dsMVNameIdx()[String(e.name||'').toLowerCase().trim()];
        if(mid){ var n2=(e.sets!=null?e.sets:1); if(!sessCount[mid]||n2>sessCount[mid])sessCount[mid]=n2; return; } }
    }); } }catch(e){ftCaught(e,'dsMVWeek');}
    var cloudDay=DS_CLOUD_VOL[key]||{};
    Object.keys(DS_MV).forEach(function(id){
      var st=ui[id];
      var localN=(st&&st.sets)?st.sets.length:0;
      var syncedN=sessCount[id]||0;
      var cloudN=cloudDay[id]||0;
      // Three sources, max wins: this-device sets, Daily-sheet sync, and the
      // Overload sheet's per-date history (clean ids — survives cache wipes).
      var n=Math.max(localN,syncedN,cloudN);
      if(!n)return;
      var map=DS_MV[id];
      Object.keys(map).forEach(function(mu){ out[mu]+=n*map[mu]; });
    });
  }
  return out;
}
// Same walk as dsMVWeek, same per-(day,id) max-across-sources dedup, but
// returns what actually contributed to ONE muscle instead of just a total —
// so a surprising number can be checked against real logged sessions instead
// of trusted blind. Mirrors the "show what counted" pattern already used for
// the recovery-day check, which is what actually caught real bugs there.
function dsMuscleVolBreakdown(muscle,dateKeys){
  var keys=dateKeys||dsMVDateKeysRolling();
  var out=[];
  for(var d=0;d<keys.length;d++){
    var key=keys[d];
    var ui=DS_UI[key]||{};
    var sessCount={}, sessName={};
    try{ var day=appData[key]; if(day&&day.exercises){ day.exercises.forEach(function(e){
      var eid=e.id?String(e.id):"";
      if(eid.indexOf('sess_')===0){ var xid=eid.slice(5); var n1=(e.sets!=null?e.sets:1); if(!sessCount[xid]||n1>sessCount[xid]){sessCount[xid]=n1; sessName[xid]=e.name;} return; }
      if(eid.indexOf('sheet_')===0){ var mid=dsMVNameIdx()[String(e.name||'').toLowerCase().trim()];
        if(mid){ var n2=(e.sets!=null?e.sets:1); if(!sessCount[mid]||n2>sessCount[mid]){sessCount[mid]=n2; sessName[mid]=e.name;} return; } }
    }); } }catch(e){ftCaught(e,'dsMuscleVolBreakdown');}
    var cloudDay=DS_CLOUD_VOL[key]||{};
    Object.keys(DS_MV).forEach(function(id){
      var map=DS_MV[id]; if(!map[muscle]) return;
      var st=ui[id];
      var localN=(st&&st.sets)?st.sets.length:0;
      var syncedN=sessCount[id]||0;
      var cloudN=cloudDay[id]||0;
      var n=Math.max(localN,syncedN,cloudN);
      if(!n) return;
      var src=(n===localN&&localN>0)?'this device':(n===syncedN&&syncedN>0)?'sheet sync':'overload history';
      var nm=sessName[id]||(dsRawItem(id)&&dsRawItem(id).name)||id;
      out.push({date:key,name:nm,sets:n,weight:map[muscle],contribution:Math.round(n*map[muscle]*10)/10,source:src});
    });
  }
  return out;
}
var DS_MV_BREAKDOWN_OPEN=null; // muscle name currently expanded, or null
function dsToggleMvBreakdown(muscle){
  DS_MV_BREAKDOWN_OPEN=(DS_MV_BREAKDOWN_OPEN===muscle)?null:muscle;
  dsRenderMuscleVolume();
}
function dsMvBreakdownHtml(muscle){
  var rows=dsMuscleVolBreakdown(muscle);
  var barTotal=Math.round(((dsWeeklyMuscleVolume('rolling')[muscle])||0)*10)/10;
  var total=Math.round(rows.reduce(function(s,r){return s+r.contribution;},0)*10)/10;
  var mismatch=Math.abs(total-barTotal)>0.05;
  // Group contributing rows by date so every one of the 7 rolling-window
  // days shows up explicitly — including the ones with nothing logged for
  // this muscle. Without this, a day that legitimately had zero contribution
  // just silently doesn't appear, which reads as "this isn't really checking
  // 7 days" even when it is — the window is right, most days just had no
  // relevant exercise logged.
  var byDate={}; rows.forEach(function(r){ (byDate[r.date]=byDate[r.date]||[]).push(r); });
  var allDays=dsMVDateKeysRolling().sort().reverse(); // newest first
  var h='<div style="padding:8px 0 2px;font-size:11px;color:#8b8b9c">Rolling 7-day window ('+allDays[allDays.length-1]+' through '+allDays[0]+'). '+rows.length+' logged item'+(rows.length===1?'':'s')+' across '+Object.keys(byDate).length+' of those 7 days contribute to '+escH(muscle)+' = '+total+' total. Each item counted once per day (highest of device/sheet/cloud), never added across sources.</div>';
  h+='<div style="padding:4px 0 2px;font-size:11px;color:'+(mismatch?'#ff6b6b':'#6fcf97')+'">'
    +(mismatch?'\u26A0 Bar shows '+barTotal+', items below total '+total+' \u2014 mismatch of '+(Math.round((barTotal-total)*10)/10)+'.':'\u2713 Matches the bar above ('+barTotal+').')
    +'</div>';
  h+='<div style="margin-top:4px;max-height:280px;overflow-y:auto;padding-right:6px">';
  allDays.forEach(function(dk){
    var dayRows=byDate[dk];
    if(!dayRows||!dayRows.length){
      h+='<div style="display:flex;gap:8px;padding:4px 0;border-bottom:1px solid #1f1f1f;font-size:11px">'
        +'<span style="color:#8b8b9c;flex:0 0 44px">'+dk.slice(5)+'</span>'
        +'<span style="color:#8b8b9c;flex:1">\u2014 nothing logged for '+escH(muscle)+'</span></div>';
      return;
    }
    dayRows.forEach(function(r,i){
      h+='<div style="display:flex;gap:8px;padding:4px 0;border-bottom:1px solid #1f1f1f;font-size:11px">'
        +'<span style="color:#8b8b9c;flex:0 0 44px">'+(i===0?r.date.slice(5):'')+'</span>'
        +'<span style="color:#ccc;flex:1;min-width:0;overflow-wrap:break-word">'+escH(r.name)+' \u00d7'+r.sets+'</span>'
        +'<span style="color:#999;flex:0 0 auto;text-align:right;white-space:nowrap">'+r.sets+'\u00d7'+r.weight+' = '+r.contribution+'</span></div>'
        +'<div style="text-align:right;font-size:11px;color:#8b8b9c;margin:-3px 0 4px">'+r.source+'</div>';
    });
  });
  h+='</div>';
  return h;
}

// v481: the four numbers that matter during the cut, on top of the Today tab. Tap a tile to jump to where it's logged.
// v484: Steps tile jumps straight to the steps box (Settings -> Nutrition) with the cursor in it.
// v502: steps log in a small pop-up over the Today tab (no trip to Settings)
function dsGoLogSteps(){
  var o=document.getElementById('ds-steps-pop');
  if(!o){ o=document.createElement('div'); o.id='ds-steps-pop'; document.body.appendChild(o); }
  var cur=+(((appData[activeDate]||{}).wellness||{}).steps)||'';
  o.setAttribute('style','position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px');
  o.onclick=function(e){ if(e.target===o) dsStepsPopClose(); };
  o.innerHTML='<div style="background:#1d1f15;border:1px solid #ffffff22;border-radius:14px;padding:16px;width:100%;max-width:300px">'
    +'<div style="font-size:14px;font-weight:700;color:#f0f0f0;margin-bottom:4px">👟 Steps</div>'
    +'<div style="font-size:11px;color:#8b8b9c;margin-bottom:10px">'+(activeDate===todayKey()?'Today':prettyDate(activeDate))+'</div>'
    +'<input id="ds-steps-pop-in" type="number" inputmode="numeric" placeholder="e.g. 7200" value="'+cur+'" style="width:100%;box-sizing:border-box;font-size:20px;padding:10px;margin-bottom:12px" onkeydown="if(event.key===\'Enter\')dsStepsPopSave()">'
    +'<div style="display:flex;gap:8px"><button onclick="dsStepsPopClose()" style="flex:1;padding:10px;border-radius:10px;border:1px solid #ffffff2a;background:transparent;color:#aaa;cursor:pointer">Cancel</button>'
    +'<button onclick="dsStepsPopSave()" style="flex:1;padding:10px;border-radius:10px;border:none;background:#6fcf97;color:#0a0a12;font-weight:700;cursor:pointer">Save</button></div></div>';
  setTimeout(function(){ var i=document.getElementById('ds-steps-pop-in'); if(i){ try{ i.focus(); i.select(); }catch(e){} } },50);
}
function dsStepsPopClose(){ var o=document.getElementById('ds-steps-pop'); if(o) o.remove(); }
function dsStepsPopSave(){
  var i=document.getElementById('ds-steps-pop-in'); var n=parseInt(String(i&&i.value||'').replace(/[^0-9]/g,''),10);
  if(!(n>=0)){ if(i) i.focus(); return; }
  dsSetStepsFor(activeDate,n); saveAll(); dsStepsPopClose(); renderAll(); try{ dsRenderStepsCard(); }catch(e){ftCaught(e,'dsStepsPopSave');}
  toast('✓ '+n.toLocaleString()+' steps saved');
}
function dsRenderCutStrip(){
  var el=document.getElementById('ds-cutstrip'); if(!el) return;
  if(!ftIsOwner()){ el.innerHTML=''; return; }
  var k=activeDate, d=appData[k]||{};
  var prevK=(function(){var x=new Date(k+'T00:00:00');x.setDate(x.getDate()-7);return localDateKey(x);})();
  var w=weightAvgWindow(7,k), wp=weightAvgWindow(7,prevK), wd=(w&&wp)?w.avg-wp.avg:null;
  var pro=Math.round((d.foods||[]).reduce(function(a,f){return a+(+f.protein||0);},0)), pg=GOALS.protein||0;
  var st=+(d.wellness&&d.wellness.steps)||0, sg=7000;
  var dn=document.getElementById('ds-done'), dsDone=dn?(parseInt(dn.textContent,10)||0):0;
  var trained=(d.exercises||[]).filter(_bpIsLiftEntry).length>0||dsDone>0;
  var tile=function(lbl,val,sub,ok,tab){
    var act=tab==='steps'?'dsGoLogSteps()':'switchTab(\''+tab+'\')';
    return '<button type="button" class="ds-cut-tile'+(ok?' ok':'')+'" onclick="'+act+'"><span class="ds-cut-k">'+lbl+'</span><span class="ds-cut-v">'+val+'</span><span class="ds-cut-s">'+sub+'</span></button>';
  };
  el.innerHTML='<div class="ds-cutstrip">'
    +tile('Weight 7d', w?w.avg.toFixed(1):'\u2014', wd!=null?((wd<=0?'\u2212':'+')+Math.abs(wd).toFixed(1)+' vs last wk'):'log weigh-ins', wd!=null&&wd<0, 'dash')
    +tile('Protein', pro+'<small>/'+pg+'</small>', pro>=pg?'hit':(pg-pro)+'g to go', pg>0&&pro>=pg, 'log')
    +tile('Steps', st?(st/1000).toFixed(1)+'k':'\u2014', st>=sg?'hit':'tap to log', st>=sg, 'steps')
    +tile('Trained', trained?'\u2713':'\u2014', trained?'logged':'not yet', trained, 'today')
    +'</div>';
}
function dsRender(){
  var host=document.getElementById('ds-session'); if(!host)return;
  DS_ITEM_CTX=null;
  bgRefresh();
  dsRenderDayPicker();
  dsRenderMuscleChips();
  var sk=dsSessionKey(activeDate); var SS=dsSessOf(sk);
  var eb=document.getElementById('ds-eyebrow'); if(eb)eb.style.display='none';
  var tt=document.getElementById('ds-title'); if(tt)tt.textContent=DS_EXTRAS_ACTIVE?'Extras':({mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'})[sk]||DS_DAYLABEL[sk];
  var sb=document.getElementById('ds-sub'); if(sb)sb.style.display='none';
  var dl=document.getElementById('ds-deload'); if(dl)dl.style.display='none';
  var _q=(DS_SEARCH||'').trim();
  DS_SEARCH_HITS=0;
  var html;
  if(_q){
    html=dsRenderSearchAll(_q);
  } else if(DS_EXTRAS_ACTIVE){
    html=dsRenderExtras();
  } else {
    var _allMoves=SS.moves;
    dsResolveDayVariants(activeDate,_allMoves);
    var _moves=DS_TIME_CRUNCH?_allMoves.filter(dsTcKeep):_allMoves;
    if(!_moves.length)_moves=_allMoves;  // no compounds to isolate (e.g. core/yoga day) -> show full
    var _estFull=dsEstMin(_allMoves), _estNow=dsEstMin(_moves), _tcOn=DS_TIME_CRUNCH;
    var _tcBtn='<div style="margin:0 0 14px;"><button onclick="dsToggleTimeCrunch()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid '+(_tcOn?'#e8c98a':'#ffffff1a')+';background:'+(_tcOn?'#e8c98a18':'transparent')+';color:'+(_tcOn?'#e8c98a':'#888')+';">'+(_tcOn?'\u26A1 Time Crunch ON \u2014 compounds only \u00b7 ~'+_estNow+' min  (tap for full)':'\u26A1 Time Crunch \u2014 full session ~'+_estFull+' min  (tap to trim)')+'</button></div>';
    var _satHeatBtn='';
    var _od=dsOneDayOn();
    var _utBtn='';
    if(ftIsOwner() && !_od && !dsDayIsCustom(sk)){
      var _utOn=(DS_UT_ON[activeDate]===true), _usOn=(DS_UT_ON[activeDate]==='short');
      _utBtn='<div style="margin:0 0 14px;"><button onclick="dsToggleUpperTotal()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid '+(_utOn?'#a78bfa':'#ffffff1a')+';background:'+(_utOn?'#a78bfa18':'transparent')+';color:'+(_utOn?'#a78bfa':'#888')+';">'+(_utOn?'\ud83d\udcaa Upper Total ON \u2014 every upper muscle today (tap to go back to the plan)':'\ud83d\udcaa Swap today for Upper Total (every upper muscle, one session)')+'</button>'+((!_utOn&&(sk==='tue'||sk==='fri'))?'<div style="font-size:11px;color:#777;margin-top:6px;">Heads-up: this is a lower day \u2014 swapping it skips your leg work this week.</div>':'')+'</div>';
      _utBtn+='<div style="margin:0 0 14px;"><button onclick="dsToggleUpperShort()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid '+(_usOn?'#a78bfa':'#ffffff1a')+';background:'+(_usOn?'#a78bfa18':'transparent')+';color:'+(_usOn?'#a78bfa':'#888')+';">'+(_usOn?'\u23f1 Upper Short ON \u2014 6 moves, ~30 min (tap to go back to the plan)':(sk==='wed'?'\u23f1 Add Upper Short before today\'s yoga (6 moves, ~30 min)':'\u23f1 Swap today for Upper Short (6 moves, ~30 min)'))+'</button></div>';
    }
    if(ftIsOwner() && !_od && !dsDayIsCustom(sk)){
      var _ltOn=!!DS_LT_ON[activeDate];
      _utBtn+='<div style="margin:0 0 14px;"><button onclick="dsToggleLowerTotal()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid '+(_ltOn?'#34d399':'#ffffff1a')+';background:'+(_ltOn?'#34d39918':'transparent')+';color:'+(_ltOn?'#34d399':'#888')+';">'+(_ltOn?'\ud83e\uddb5 Lower Total ON \u2014 lighter all-legs session today (tap to go back to the plan)':'\ud83e\uddb5 Swap today for Lower Total (lighter, every lower muscle)')+'</button></div>';
    }
    var _flowBar=(_od||(SS&&(SS._ut||SS._lt)))?'':dsFlowBarHtml(sk);
    var _flowEdit=(!_od&&!(SS&&(SS._ut||SS._lt))&&dsFlowDay(sk)&&DS_FLOWEDIT_OPEN)?dsRenderFlowEditor():'';
    var _odBtn='';
    if(activeDate===todayKey() && !DS_DAY_OVERRIDE){
      var _bs='padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;';
      if(_od){
        _odBtn='<div style="margin:0 0 14px;padding:12px 14px;border-radius:12px;border:1px solid #fbbf2466;background:#fbbf2410;">'
          +'<div style="font-size:12px;color:#fbbf24;font-weight:700;margin-bottom:8px;">\u26a1 Custom session \u2014 today only</div>'
          +'<div style="display:flex;gap:8px;"><button onclick="dsOneDayOpen()" style="flex:1;'+_bs+'border:1px solid #fbbf24;background:transparent;color:#fbbf24;">Edit exercises</button>'
          +'<button onclick="dsOneDayClear()" style="flex:1;'+_bs+'border:1px solid #ffffff2a;background:transparent;color:#aaa;">Restore regular plan</button></div></div>';
      } else {
        _odBtn='<div style="margin:0 0 14px;"><button onclick="dsOneDayOpen()" style="width:100%;'+_bs+'border:1px solid #fbbf2466;background:#fbbf2410;color:#fbbf24;">\u26a1 Build today\u2019s workout (today only)</button></div>';
      }
    }
    var _editBtn='<div style="margin:0 0 14px;"><button onclick="dsToggleEditMode()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid '+(DS_EDIT_MODE?'#6fcf97':'#ffffff1a')+';background:'+(DS_EDIT_MODE?'#6fcf9718':'transparent')+';color:'+(DS_EDIT_MODE?'#6fcf97':'#888')+';">'+(DS_EDIT_MODE?'\u2713 Done editing':(SS&&SS._layout?'\u270E Edit day \u2014 remove exercises':'\u270E Edit exercises \u2014 remove or add'))+'</button></div>';
    // v481: every "change today" option lives in one collapsed menu so a normal day shows just the plan.
    // The menu opens itself when one of them is switched on, so it's always one tap to undo.
    html=dsGymBarHtml(sk)+((SS&&SS._gym)?_tcBtn:(SS&&SS._layout?_editBtn:(_odBtn+_utBtn+_satHeatBtn+_tcBtn+_editBtn)))+_flowBar+_flowEdit;
    DS_ITEM_CTX={sk:sk};
    var _splitDays=dsSplitDaysMap();
    var _totOn=!!(SS&&(SS._ut||SS._lt||SS._gym));
    if(SS&&SS._layout){
      var _so=SS._secOf||{}, _acc={w:DS_SEC_ACCENT_WARMUP,m:DS_SEC_ACCENT_MAIN,c:DS_SEC_ACCENT_CORE};
      DS_LAYOUT_SECS.forEach(function(p){
        var its=_allMoves.filter(function(m){ return _so[m.id]===p[0]; });
        html+=its.length?dsRenderSection(p[1],'',_acc[p[0]],its,''):('<div class="ds-sec-label" style="margin:14px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:'+_acc[p[0]]+';font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif">'+p[1]+'</div><div style="font-size:12px;color:#8b8b9c;margin:0 0 6px">Nothing added yet.</div>');
        html+='<div style="margin:0 0 16px;"><button onclick="dsLayoutAdd(\''+p[0]+'\')" style="width:100%;padding:9px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;cursor:pointer;border:1px dashed '+_acc[p[0]]+'66;background:transparent;color:'+_acc[p[0]]+';">+ Add to '+p[1]+'</button></div>';
      });
      if(DS_EDIT_MODE&&DS_LAYOUT[sk]) html+='<div style="margin:0 0 14px;text-align:center"><button onclick="dsLayoutReset(\''+sk+'\')" style="border:none;background:transparent;color:#8b8b9c;font-size:11px;text-decoration:underline;cursor:pointer">Reset '+DS_DAYLABEL[sk]+' to the original program</button></div>';
    } else if((_splitDays[sk]||_od||_totOn) && !dsDayIsCustom(sk)){
      var _wu=[],_core=[],_main=[];
      _moves.forEach(function(m){ var b=dsSectionBucket(m); if(b==='warmup')_wu.push(m); else if(b==='core')_core.push(m); else _main.push(m); });
      html+=(_wu.length?dsRenderSection('Warm-Up','',DS_SEC_ACCENT_WARMUP,_wu,''):'')
        +(_main.length?dsRenderSection('Main Work','',DS_SEC_ACCENT_MAIN,_main,''):'')
        +(_core.length?dsRenderSection('Core','',DS_SEC_ACCENT_CORE,_core,''):'');
    } else {
      // Same hardcoded-hex fix as the split sections above — these day accents were
      // var(--blue)/var(--purple)/var(--green), none of which are ever defined, so
      // "The Session" header rendered colorless. Hex equivalents restore the color.
      var _fallbackAccent={wed:'#c9a96e',sat:'#7dd3fc',sun:'#4ade80'}[sk]||DS_SEC_ACCENT_MAIN;
      html+=dsRenderSection('The Session','',_fallbackAccent,_moves,'');
    }
    html+=dsMeditateCardHtml();
    html+=dsBackResetCardHtml();
    html+=dsArmRehabCardHtml();
    var _customMoves=dsCustomMoves(sk);
    if(_customMoves.length){
      html+=dsRenderSection('Custom Set',_customMoves.length+' move'+(_customMoves.length===1?'':'s')+' \u00b7 '+DS_DAYLABEL[sk],'#fbbf24',_customMoves,'Your own picks for '+DS_DAYLABEL[sk]+'. <span style="text-decoration:underline;cursor:pointer" onclick="dsCustomOpen()">Edit set</span>');
    }
    var _userMoves=(DS_USERMOVES[sk]||[]);
    if(_userMoves.length){
      html+=dsRenderSection('Your Custom Exercises',_userMoves.length+' added \u00b7 '+DS_DAYLABEL[sk],'#6fcf97',_userMoves,'');
      html+='<div style="margin:-6px 0 14px;display:flex;flex-wrap:wrap;gap:8px">'+_userMoves.map(function(m){return '<button onclick="dsDeleteUserMove(\''+sk+'\',\''+m.id+'\')" style="border:1px solid #ffffff1a;background:transparent;color:#888;font-size:11px;padding:4px 10px;border-radius:10px;cursor:pointer">Remove &ldquo;'+m.name+'&rdquo;</button>';}).join('')+'</div>';
    }
    DS_ITEM_CTX=null;
    if(DS_EDIT_MODE&&!SS._layout) html+=dsHiddenPanelHtml(sk);
    if(DS_EDIT_MODE&&!SS._layout) html+='<div style="margin:0 0 10px;"><button onclick="dsAddFromLibrary()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid #fbbf2466;background:#fbbf2410;color:#fbbf24;">+ Add from exercise library — '+(_od?'today only':DS_DAYLABEL[sk])+'</button></div>';
    if(SS._layout){ /* v490: blank custom form removed; add from the library per section */ } else if(!DS_USERADD_OPEN){
      html+='<div style="margin:0 0 18px;"><button onclick="dsUserAddToggle()" style="width:100%;padding:11px 14px;border-radius:12px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:12px;letter-spacing:.04em;cursor:pointer;border:1px solid #6fcf9740;background:#6fcf9710;color:#6fcf97;">+ Add Custom Exercise to '+DS_DAYLABEL[sk]+'</button></div>';
    } else {
      html+='<div style="margin:0 0 18px;padding:14px;border:1px solid #6fcf9740;border-radius:12px;background:#6fcf9708;">'
        +'<div style="font-size:12px;color:#6fcf97;font-weight:700;margin-bottom:10px;">Add Custom Exercise \u2014 '+DS_DAYLABEL[sk]+'</div>'
        +'<input type="text" id="ua-name" placeholder="Exercise name" style="width:100%;margin-bottom:8px;background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px;outline:none;box-sizing:border-box">'
        +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">'
        +'<input type="text" id="ua-target" placeholder="Target (e.g. Biceps)" style="background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px;outline:none;box-sizing:border-box">'
        +'<input type="text" id="ua-equip" placeholder="Equipment" style="background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px;outline:none;box-sizing:border-box">'
        +'</div>'
        +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px">'
        +'<input type="number" inputmode="decimal" id="ua-sets" placeholder="Sets" value="3" style="background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px;outline:none;box-sizing:border-box">'
        +'<input type="text" id="ua-reps" placeholder="Reps (e.g. 10-12)" style="background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px;outline:none;box-sizing:border-box">'
        +'<input type="number" inputmode="decimal" id="ua-cal" placeholder="Cal/set" value="20" style="background:#232325;border:1px solid #38383a;border-radius:10px;padding:10px 12px;color:#f0f0f0;font-size:13px;outline:none;box-sizing:border-box">'
        +'</div>'
        +'<div style="display:flex;gap:8px">'
        +'<button onclick="dsUserAddSubmit()" style="flex:1;padding:10px;border-radius:10px;border:none;background:#6fcf97;color:#0a0a12;font-weight:700;font-size:13px;cursor:pointer">Add to '+DS_DAYLABEL[sk]+'</button>'
        +'<button onclick="dsUserAddToggle()" style="padding:10px 16px;border-radius:10px;border:1px solid #ffffff2a;background:transparent;color:#888;font-size:13px;cursor:pointer">Cancel</button>'
        +'</div></div>';
    }
    html+='<div style="margin:18px 0 0;font-size:11px;color:#8b8b9c;">Optional morning, mobility and pull-up work is in the <b>Extra</b> tab above.</div>';
  }
  var _note=document.getElementById('ds-search-note');
  var _hasHit=_q&&DS_SEARCH_HITS>0;
  if(_note){
    if(_q&&_hasHit){
      _note.style.display='block';
      _note.textContent='Searching across all days for \u201c'+_q+'\u201d \u2014 '+DS_SEARCH_HITS+' match'+(DS_SEARCH_HITS===1?'':'es')+'. Tap \u2715 to go back to your normal view.';
    } else if(_q&&!_hasHit){
      _note.style.display='block';
      _note.textContent='No exercises anywhere match \u201c'+_q+'\u201d. Try a shorter word (e.g. \u201ccurl\u201d, \u201cband\u201d, \u201cglute\u201d).';
    } else { _note.style.display='none'; }
  }
  if(_q&&!_hasHit){ html='<div class="ds-nomatch">No matches for \u201c'+_q+'\u201d across any day.</div>'; }
  host.innerHTML=html; dsUpdateStats(); if(DS_BR_RUN) dsBrPaint();
}
function renderToday(){ try{dsRender();}catch(e){ftCaught(e,'renderToday');} }
function dsUpdateStats(){
  var vis=dsVisibleItems(), all=dsAllItems(), total=vis.length, done=0, burned=0;
  // Same fix as dsComplete: a naive "sess_"+id match only ever sees entries logged on
  // THIS device. dsSyncedExercise also matches the "sheet_n_<name>" shape a completion
  // comes back as after round-tripping through the Sheet from another device — without
  // it, the done-count and calorie total both silently exclude anything logged elsewhere.
  vis.forEach(function(it){ if(dsSyncedExercise(it.id)) done++; });
  all.forEach(function(it){ var e=dsSyncedExercise(it.id); if(e) burned+=(+e.calories||0); });
  var dn=document.getElementById('ds-done'); if(dn)dn.textContent=done+' / '+total;
  var bu=document.getElementById('ds-burned'); if(bu)bu.textContent=burned;
  var bar=document.getElementById('ds-bar'); if(bar)bar.style.width=(total?Math.round(done/total*100):0)+'%';
  try{ dsRenderCutStrip(); }catch(e){ftCaught(e,'dsRender');}
}

function dsToggleCard(id){ var st=dsItemState(id); st._open=!st._open; dsSaveUI(); dsRender(); }
// v529: exercises are fixed — no swapping from the card. Whatever version each card showed
// at v528 stays (existing picks in DS_SWAPS are kept, just no longer editable). To change the
// routine, remove a move and use "Add to Main Work". Flip to true to bring the swap list back.
var DS_CARD_SWAP=false;
function dsToggleSwap(id){ var st=dsItemState(id); st._swapOpen=!st._swapOpen; dsSaveUI(); dsRender(); }
function dsToggleMistakes(id){ var st=dsItemState(id); st._mistakesOpen=!st._mistakesOpen; dsSaveUI(); dsRender(); }
function dsPickVariant(id,i){ var _ri=dsRawItem(id); DS_SWAPS[_ri?dsSwapKey(_ri):id]=i; dsSaveSwaps(); var st=dsItemState(id); st._swapOpen=false; dsSaveUI(); dsRender(); }
function dsBump(id,delta){ var st=dsItemState(id); st._reps=Math.max(1,(st._reps||10)+delta); var el=document.getElementById('ds-reps-'+id); if(el)el.value=st._reps; dsSaveUI(); }
// v477: one side may be 0 (skipping an injured side); the other side keeps a min of 1 via logging.
function _dsSideVal(v){ return (v===0||v==='0')?0:(+v||10); }
function dsBumpSide(id,side,delta){ var st=dsItemState(id); var k='_reps'+side; st[k]=Math.max(0,_dsSideVal(st[k])+delta); var el=document.getElementById('ds-reps'+side+'-'+id); if(el)el.value=st[k]; dsSaveUI(); }
function dsRepsInputSide(id,side){ var el=document.getElementById('ds-reps'+side+'-'+id); if(!el)return; var v=parseInt(el.value,10); if(!isNaN(v)&&v>=0){ dsItemState(id)['_reps'+side]=Math.min(999,v); dsSaveUI(); } }
function dsRepsBlurSide(id,side){ var st=dsItemState(id); var el=document.getElementById('ds-reps'+side+'-'+id); if(el)el.value=_dsSideVal(st['_reps'+side]); }

function dsRepsInput(id){ var el=document.getElementById('ds-reps-'+id); if(!el)return; var v=parseInt(el.value,10); if(!isNaN(v)&&v>=1){ dsItemState(id)._reps=Math.min(999,v); dsSaveUI(); } }
function dsRepsBlur(id){ var st=dsItemState(id); var el=document.getElementById('ds-reps-'+id); if(el)el.value=st._reps||10; }
function dsMinInput(id,perMin){ var el=document.getElementById('ds-min-'+id); if(!el)return; var v=parseInt(el.value,10); if(!isNaN(v)&&v>=1){ var st=dsItemState(id); st.mins=Math.min(600,v); dsSaveUI(); var c=document.getElementById('ds-calprev-'+id); if(c)c.textContent='\u2248'+calAdj(st.mins*perMin)+' kcal'; } }
function dsMinBlur(id,perMin){ var raw=dsRawItem(id); var st=dsItemState(id); var el=document.getElementById('ds-min-'+id); if(el)el.value=st.mins||raw.defMin||30; }
function dsWantsLoad(item){ if(item.load===false)return false; if(item.load===true)return true; var e=(item.equip||''); return /tube|band|loop|\blb\b|kettlebell|dumbbell|\bkb\b/i.test(e) && !/^bodyweight/i.test(e.trim()); }
// ── Tempo pacer: audio + vibration cues per rep phase. Spec 'down-pause-up-squeeze' in seconds.
function dsTempoParse(t){ var p=String(t||'3-0-1-1').split('-').map(function(x){return Math.max(0,+x||0);}); while(p.length<4)p.push(0); return {down:p[0],pause:p[1],up:p[2],sq:p[3]}; }
function dsTempoText(tp){ var a=['Work '+(tp.up||1)+'s']; if(tp.sq)a.push('squeeze '+tp.sq+'s'); a.push('slow back '+tp.down+'s'); if(tp.pause)a.push('stretch '+tp.pause+'s'); return a.join(' \u00b7 '); }
var dsTP={on:false,t:null,ctx:null,lock:null};
function dsTPBeep(f,ms,vol){ try{ var C=window.AudioContext||window.webkitAudioContext; if(!C)return; if(!dsTP.ctx)dsTP.ctx=new C(); if(dsTP.ctx.state==='suspended')dsTP.ctx.resume(); var c=dsTP.ctx,o=c.createOscillator(),g=c.createGain(); o.frequency.value=f; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(vol||0.18,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+ms/1000); o.start(); o.stop(c.currentTime+ms/1000); }catch(e){ftCaught(e,'dsTPBeep');} }
function dsTPVib(p){ try{ if(navigator.vibrate)navigator.vibrate(p); }catch(e){} }
function dsIsElasticBand(item){ var e=(item.equip||''); return /tube|band|loop/i.test(e) && !/dumbbell|kettlebell|\bkb\b/i.test(e); }
// v478: any sets/reps exercise can be switched to separate L/R logging (sticky per exercise),
// and single-leg/single-arm variants that inherit a parent rx are detected by name.
function dsLRMap(){ try{ return JSON.parse(store.get('ft_lr_force')||'{}')||{}; }catch(e){ ftCaught(e,'dsLRMap'); return {}; } }
function dsIsUnilateral(item){
  if(!item) return false;
  var f=dsLRMap(); if(item.id && f[item.id]!=null) return !!f[item.id];
  return /\/side|\/leg/i.test(item.rx||'') || /single[- ](arm|leg)|one[- ](arm|leg|foot)\b(?! band lateral)|\bunilateral\b/i.test(item.name||'');
}
// v493: moves that need both arms/legs together never offer split L/R logging.
var DS_BILATERAL_RE=/pass-through|push-?up|pull-?apart|face pull|crunch|leg raise|squat|hip thrust|glute bridge|hinge|deadlift|good morning|wall walk|wall slide|leg extension|leg curl|lateral walk|slam|pulldown|pull-?up|close-grip|y-raise/i;
function dsCanSplitLR(item){
  if(!item) return false;
  if(dsIsUnilateral(item)) return true;
  if(/single[- ](arm|leg)|one[- ](arm|leg)/i.test(item.name||'')) return true;
  return !DS_BILATERAL_RE.test(item.name||'');
}
function dsToggleLR(id){
  var item=dsViewOf(dsRawItem(id)); var on=!dsIsUnilateral(item), f=dsLRMap(); f[id]=on; store.set('ft_lr_force',JSON.stringify(f));
  var st=dsItemState(id);
  if(on){ var r=st._reps||10; if(st._repsL==null) st._repsL=r; if(st._repsR==null) st._repsR=r; }
  else { st._reps=Math.max(_dsSideVal(st._repsL),_dsSideVal(st._repsR))||st._reps||10; }
  try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsToggleLR');}
  dsSaveUI(); dsRender();
}
// v538: step-back counter for band exercises. Each step = moving 6\u201312 in further from the
// anchor at the same band. Saved into the load text ("50 lb \u00b7 step 2") so history,
// "Previous", the same-load progression check and stall detection all see it as a load change.
// v540: the usable step-back distance differs by exercise, so each exercise learns its own
// limit. Until David marks one ("can't finish the full range here"), the ceiling is 4 steps.
// Past the limit the band is stretched so far at the start it can't finish the rep.
var DS_STEP_DEFAULT=4;
var DS_STEP_LIM={}; try{ DS_STEP_LIM=JSON.parse(store.get('ds_step_max')||'{}')||{}; }catch(e){ ftCaught(e,'startup'); DS_STEP_LIM={}; }
function dsStepMax(id){ return DS_STEP_LIM[id]!=null?DS_STEP_LIM[id]:DS_STEP_DEFAULT; }
function dsStepLimitHit(id){
  var st=dsItemState(id), cur=st._step||0;
  DS_STEP_LIM[id]=Math.max(0,cur-1); st._step=DS_STEP_LIM[id];
  try{ store.set('ds_step_max',JSON.stringify(DS_STEP_LIM)); }catch(e){ftCaught(e,'dsStepLimitHit');} dsQueueConfigPush(); dsSaveUI();
  toast('Limit for this exercise set to step '+DS_STEP_LIM[id]+'. Next progress day moves you to the next band.'); dsRender();
}
function dsStepLimitReset(id){ delete DS_STEP_LIM[id]; try{ store.set('ds_step_max',JSON.stringify(DS_STEP_LIM)); }catch(e){ftCaught(e,'dsStepLimitReset');} dsQueueConfigPush(); toast('Step limit cleared'); dsRender(); }
function dsDecMaxStep(id){ try{ var d=dsProgDecision(id); return !!(d&&d.maxStep); }catch(e){ return false; } }
var DS_STEP_RE=/\s*\u00b7\s*step\s*\d+\s*$/i;
function dsStepOf(load){ var m=String(load||'').match(/\u00b7\s*step\s*(\d+)\s*$/i); return m?+m[1]:0; }
function dsStripStep(load){ return String(load||'').replace(DS_STEP_RE,''); }
function dsWithStep(id,load){ var st=dsItemState(id), b=dsStripStep(load).trim(), n=st._step||0; return n>0&&b?(b+' \u00b7 step '+n):b; }
function dsStepCtlHTML(id,lt){
  var st=dsItemState(id);
  if(st._step==null){ // carry over from last session if it was the same band
    var lb=lt?dsStripStep(lt.load).trim().toLowerCase():'', cur=dsStripStep(st._load||'').trim().toLowerCase();
    st._step=(lt&&(!cur||cur===lb))?dsStepOf(lt.load):0;
  }
  return '<span class="ds-stepctl" title="Steps back from your usual spot at this band (each = 6\u201312 in)">Step'
    +'<button onclick="event.stopPropagation();dsBumpStep(\''+id+'\',-1)">\u2212</button><b>'+st._step+'</b>'
    +'<button onclick="event.stopPropagation();dsBumpStep(\''+id+'\',1)"'+(st._step>=dsStepMax(id)?' disabled style="opacity:.35"':'')+'>+</button>'
    +(DS_STEP_LIM[id]!=null?'<small style="color:#8e8e93">limit '+DS_STEP_LIM[id]+' \u00b7 <a href="#" onclick="event.stopPropagation();dsStepLimitReset(\''+id+'\');return false" style="color:#8e8e93">reset</a></small>'
      :(st._step>0?'<a href="#" onclick="event.stopPropagation();dsStepLimitHit(\''+id+'\');return false" style="font-size:12px;color:#fbbf24">can\u2019t finish the full range here</a>':''))+'</span>';
}
function dsBumpStep(id,d){ var st=dsItemState(id); var mx=dsStepMax(id), nx=(st._step||0)+d; if(nx>mx){ toast('Step '+mx+' is the limit here \u2014 past that the band can\u2019t finish the full range. Move to the next band.'); return; } st._step=Math.max(0,nx); dsSaveUI(); dsRender(); }
function dsRememberLoad(id){ var st=dsItemState(id); var el=document.getElementById('ds-load-'+id); if(el){st._load=el.value;st._loadTouched=true;dsSaveUI();} }

// ── Band library: powers the "Band" picker next to the load box on elastic-band exercises.
// Ratings are nominal (at full stretch). Stacked tubes add on paper; real tension depends on stretch and anchor position.
// Every combination of 2+ tubes (10/20/30/40/50), sorted by total then fewest tubes.
// Labels keep the "50+40 tubes (~90)" format so past logs still group in trends.
function dsTubeCombos(){
  var t=[50,40,30,20,10], out=[];
  for(var m=1;m<32;m++){ var c=t.filter(function(_,i){return m&(1<<i);}); if(c.length<2) continue;
    var tot=c.reduce(function(a,b){return a+b;},0);
    out.push({c:c,tot:tot,lab:c.length===5?'All 5 tubes (~150)':c.join('+')+' tubes (~'+tot+')'}); }
  out.sort(function(a,b){return a.tot-b.tot||a.c.length-b.c.length||b.c[0]-a.c[0];});
  return out.map(function(o){return o.lab;});
}
var DS_BAND_LIB=[
  ['Clench loops \u2014 top weight',[['Orange \u00b7 15 lb','Clench orange (5\u201315)'],['Yellow \u00b7 25 lb','Clench yellow (7\u201325)'],['Black \u00b7 75 lb','Clench black (75)'],['Green \u00b7 150 lb','Clench green (75\u2013150)']]],
  ['Clench loops + handles',[['Orange \u00b7 15 lb','Clench orange on handles (5\u201315)'],['Yellow \u00b7 25 lb','Clench yellow on handles (7\u201325)'],['Black \u00b7 75 lb','Clench black on handles (75)'],['Green \u00b7 150 lb','Clench green on handles (75\u2013150)']]],
  ['Clench mini 13in',[['Green \u00b7 20 lb','Clench green mini 13in (2\u201320)'],['Black \u00b7 30 lb','Clench black mini 13in (5\u201330)'],['Purple \u00b7 40 lb','Clench purple mini 13in (10\u201340)']]],
  ['Tubes',['10 lb tube','20 lb tube','30 lb tube','40 lb tube','50 lb tube']],
  ['Stacked tubes',dsTubeCombos()]
];
function dsBandPickerHTML(id){
  var h='<select class="ds-bandpick" aria-label="Pick a band" onchange="dsPickBand(\''+id+'\',this)"><option value="">Band</option>';
  DS_BAND_LIB.forEach(function(g){ h+='<optgroup label="'+g[0]+'">'; g[1].forEach(function(b){ var lab=Array.isArray(b)?b[0]:b, val=Array.isArray(b)?b[1]:b; h+='<option value="'+val+'">'+lab+'</option>'; }); h+='</optgroup>'; });
  return h+'</select>';
}
function dsPickBand(id,sel){ var v=sel.value; if(!v)return; var el=document.getElementById('ds-load-'+id); if(el)el.value=v; dsItemState(id)._step=0; dsRememberLoad(id); sel.selectedIndex=0; }
var DS_AUTOREG_REP_CEIL=20; // above this, stop adding bodyweight/band reps and suggest upping the load instead
function dsAutoregulate(id){
  var st=dsItemState(id);
  if(!st.sets||!st.sets.length) return;
  var lastSet=st.sets[st.sets.length-1];
  var rir=lastSet.rir;
  if(rir==null){ st._autoNote=null; return; }
  var _viewItem=dsViewOf(dsRawItem(id)); var _uni=dsIsUnilateral(_viewItem);
  // For unilateral moves, autoregulate the PER-SIDE rep count (what the L/R steppers
  // actually show and what dsLogSet actually reads), not the combined L+R total.
  // Using the combined total here was the source of the runaway "holding at 54/58" bug.
  var _skipL=_uni&&_dsSideVal(st._repsL)===0, _skipR=_uni&&_dsSideVal(st._repsR)===0;
  var curReps=_uni?(_skipL?(st._repsR||lastSet.repsR||10):(st._repsL||lastSet.repsL||10)):(st._reps||lastSet.reps||10);
  var note='', newReps=curReps, capped=false;
  if(rir<=0.5){ newReps=Math.max(1,curReps-2); note='\u25BC Near max on that set \u2014 dropping to '+newReps+' reps next set'; }
  else if(rir<=1.5){ newReps=Math.max(1,curReps-1); note='\u2192 Tough set \u2014 trimming to '+newReps+' reps next set'; }
  else if(rir>=3.5){ newReps=curReps+2; note='\u26A1 That was easy \u2014 bumping to '+newReps+' reps next set'; }
  else if(rir>=2.5){ newReps=curReps+1; note='\u2713 Good pace \u2014 adding a rep, '+newReps+' next set'; }
  else { note='\u2713 On target \u2014 holding at '+curReps+' reps'; }
  if(newReps>DS_AUTOREG_REP_CEIL){
    if(dsIsElasticBand(_viewItem)){
      note='\u26A1 Past '+DS_AUTOREG_REP_CEIL+'+ reps \u2014 band tension peaks at end-range, so this can still be real work even at high reps. Keep following Effort above the rep count. Add a slower tempo (3\u20134 sec down) or a pause at peak contraction on TOP of the extra reps for more stimulus, not as a stand-in for them.';
    } else {
      newReps=curReps; capped=true;
      note='\u26A1 Maxed out at '+DS_AUTOREG_REP_CEIL+'+ reps \u2014 holding at '+curReps+' reps. Time to add load.';
    }
  }
  if(!capped && st.sets.length>=2){
    var prevRir=st.sets[st.sets.length-2].rir;
    if(prevRir!=null && (prevRir-rir)>=1.5){
      note+=' \u2014 fatigue climbing fast this session, consider wrapping up after this exercise';
    }
  }
  if(_uni){
    st._repsL=_skipL?0:newReps; st._repsR=_skipR?0:newReps; st._autoNote=note;
    var repsLEl=document.getElementById('ds-repsL-'+id); if(repsLEl) repsLEl.value=st._repsL;
    var repsREl=document.getElementById('ds-repsR-'+id); if(repsREl) repsREl.value=st._repsR;
  } else {
    st._reps=newReps; st._autoNote=note;
    var repsEl=document.getElementById('ds-reps-'+id); if(repsEl) repsEl.value=newReps;
  }
}
function dsLogSet(id,target){
  var st=dsItemState(id);
  if(st.manualDone){ st.manualDone=false; }
  var _viewItem=dsViewOf(dsRawItem(id)); var _uni=dsIsUnilateral(_viewItem);
  var le=document.getElementById('ds-load-'+id); var load=dsWithStep(id,(le?le.value:'')||st._load||'');
  var reps, setObj;
  if(_uni){
    var repsL=_dsSideVal(st._repsL), repsR=_dsSideVal(st._repsR);
    if(repsL+repsR<=0){ toast('Log at least one side'); return; }
    reps=repsL+repsR;
    setObj={reps:reps,repsL:repsL,repsR:repsR,load:load,rir:(st._rir!=null?st._rir:null),ts:Date.now()};
  } else {
    reps=st._reps||10;
    setObj={reps:reps,load:load,rir:(st._rir!=null?st._rir:null),ts:Date.now()};
  }
  st.sets.push(setObj);
  dsAutoregulate(id);
  if(st.sets.length>=(target||(_viewItem&&_viewItem.sets)||3)){ st.manualDone=true; dsLogComplete(_viewItem); } else dsSyncPartialLog(_viewItem);
  if(!(dsGP&&dsGP.noRest) && typeof DS_REST_SECS!=="undefined"){ try{ var _rm=dsViewOf(dsRawItem(id)); tgStartTimer(dsGPRestSecs(_rm||{}), (_rm&&_rm.name)||"", "REST"); }catch(e){ftCaught(e,'dsLogSet');} }
  dsSaveUI(); renderAll();
}
var DS_EFFORT_TAGS=[
  {label:'Easy',rir:3,tip:'Clearly could have done several more reps'},
  {label:'Hard',rir:1,tip:'Last reps slowed but stayed clean'},
  {label:'Limit',rir:0,tip:'Another clean rep was unlikely'}];
function dsTagEffort(id,v){
  var st=dsItemState(id); if(!st.sets||!st.sets.length) return;
  var last=st.sets[st.sets.length-1];
  last.rir=(last.rir===v?null:v);
  if(st.manualDone) dsLogComplete(dsViewOf(dsRawItem(id))); else dsSyncPartialLog(dsViewOf(dsRawItem(id)));
  dsSaveUI(); renderAll();
}
function dsUndoSet(id){
  var st=dsItemState(id);
  if(!st.sets||!st.sets.length) return;
  st.sets.pop(); st.manualDone=false;
  if(st.sets.length) dsAutoregulate(id); else st._autoNote=null;
  dsSyncPartialLog(dsViewOf(dsRawItem(id)));
  dsSaveUI(); renderAll();
}
function dsFinishSets(id){
  var st=dsItemState(id);
  if(st.manualDone){ st.manualDone=false; dsSyncPartialLog(dsViewOf(dsRawItem(id))); }
  else { st.manualDone=true; st._autoNote=null; dsLogComplete(dsViewOf(dsRawItem(id))); }
  dsSaveUI(); renderAll();
}
// perSide "time" poses (Pigeon, Dragon, Tree, Warrior III, etc.) run two independent
// timers under ids item.id+'_L' and item.id+'_R', separate from item.id itself. The
// single Mark-done button below them called dsMarkDone(item.id) — which has no idea
// either timer exists — so running both side-timers to completion never fed into what
// got logged; it silently fell back to a flat estimate disconnected from the timers.
// This computes real elapsed time from both sides (however far each got, whether or
// not it finished) and logs that, falling back to the full prescribed time only if
// neither timer was ever started (matches the old no-timer-used behavior).
function dsMarkDoneSide(id, half){
  if(dsComplete(id)){ dsUnlog(id); renderAll(); return; }
  var idL=id+'_L', idR=id+'_R';
  function elapsed(t){ if(!t) return null; if(t.done) return half; return Math.max(0, half-(t.left||0)); }
  var eL=elapsed(ds_timers[idL]), eR=elapsed(ds_timers[idR]);
  var totalSecs = (eL==null&&eR==null) ? (half*2) : ((eL||0)+(eR||0));
  var raw=dsRawItem(id); if(!raw) return;
  var item=dsViewOf(raw);
  var day=getDay(), sid="sess_"+id;
  day.exercises=day.exercises.filter(function(e){return e.id!==sid;});
  var ex={name:item.name,calories:calAdj(item.cal),type:"session",id:sid,done:true,actualSecs:totalSecs};
  ex.endTs=Date.now(); ex.startTs=ex.endTs-ex.actualSecs*1000;
  dsAddEx(day,ex); saveDay(day);
  delete ds_timers[idL]; delete ds_timers[idR];
  renderAll();
}
function dsMarkDone(id){ if(ds_timers[id]){ if(ds_timers[id].interval)clearInterval(ds_timers[id].interval); delete ds_timers[id]; } if(dsComplete(id)){dsUnlog(id);} else {dsLogComplete(dsViewOf(dsRawItem(id)));} renderAll(); }
// ── REST TIMER WIDGET (drives #timer-widget in index.html) ───────────────
// tgStartTimer/pauseTimer/restartTimer/closeTimer had gone missing from this
// file entirely — the widget's HTML/CSS in index.html was fully intact and
// already wired to call these by name, but nothing defined them, so every
// call site (dsLogSet's auto-fire after a set, and the custom-plan Rest
// buttons) was silently a no-op via its own typeof guard. Rebuilt to match
// exactly what that markup expects: #timer-display, #timer-bar (width %),
// #timer-label/#timer-name text, and the .urgent class in the last 5s.
var _twState={secs:0,total:0,interval:null,paused:false,label:'REST',name:''};
function _twRender(){
  var el=document.getElementById('timer-widget'); if(!el) return;
  var disp=document.getElementById('timer-display');
  var bar=document.getElementById('timer-bar');
  var lbl=document.getElementById('timer-label');
  var nm=document.getElementById('timer-name');
  var pauseBtn=document.getElementById('t-pause');
  var m=Math.floor(_twState.secs/60), s=_twState.secs%60;
  if(disp) disp.textContent=m+':'+(s<10?'0':'')+s;
  var pct=_twState.total>0 ? Math.max(0,Math.min(100,(_twState.secs/_twState.total)*100)) : 0;
  if(bar) bar.style.width=pct+'%';
  var urgent=_twState.secs<=5 && _twState.secs>0;
  if(disp) disp.classList.toggle('urgent',urgent);
  if(bar) bar.classList.toggle('urgent',urgent);
  if(lbl) lbl.textContent=_twState.label;
  if(nm) nm.textContent=_twState.name||'';
  if(pauseBtn) pauseBtn.textContent=_twState.paused?'\u25B6':'\u23F8';
}
function tgStartTimer(secs,name,label){
  var el=document.getElementById('timer-widget'); if(!el) return;
  secs=parseInt(secs,10)||60;
  if(_twState.interval){ clearInterval(_twState.interval); _twState.interval=null; }
  _twState.secs=secs; _twState.total=secs; _twState.name=name||''; _twState.label=label||'REST'; _twState.paused=false;
  _twRender();
  el.classList.add('active');
  _twState.interval=setInterval(function(){
    if(_twState.paused) return;
    _twState.secs--;
    if(_twState.secs<=0){
      _twState.secs=0; _twRender();
      clearInterval(_twState.interval); _twState.interval=null;
      try{ ivlBeep(880,150); setTimeout(function(){ivlBeep(880,150);},220); }catch(e){}
      try{ if(navigator.vibrate) navigator.vibrate([200,80,200]); }catch(e){}
      setTimeout(function(){ closeTimer(); },1500);
      return;
    }
    _twRender();
  },1000);
}
function pauseTimer(){ _twState.paused=!_twState.paused; _twRender(); }
function restartTimer(){ _twState.secs=_twState.total; _twState.paused=false; _twRender(); }
function closeTimer(){
  var el=document.getElementById('timer-widget'); if(el) el.classList.remove('active');
  if(_twState.interval){ clearInterval(_twState.interval); _twState.interval=null; }
}
function dsBumpMin(id,delta,perMin){ var raw=dsRawItem(id); var st=dsItemState(id); var cur=st.mins||raw.defMin||30; cur=Math.max(5,cur+delta); st.mins=cur; dsSaveUI();
  var m=document.getElementById('ds-min-'+id); if(m)m.value=cur;
  var c=document.getElementById('ds-calprev-'+id); if(c)c.textContent='\u2248'+calAdj(cur*perMin)+' kcal'; }
function dsLogCardio(id,perMin){ var raw=dsRawItem(id); var st=dsItemState(id);
  if(dsComplete(id)){ dsUnlog(id); st._cal=null; dsSaveUI(); renderAll(); return; }
  var mins=st.mins||raw.defMin||30; st.mins=mins; st._cal=calAdj(mins*perMin);
  dsLogComplete(dsViewOf(raw)); dsSaveUI(); renderAll(); }
function dsResetDay(){ if(!confirm("Clear this day's session log (sets, completions, calories)?"))return;
  DS_UI[activeDate]={}; var day=getDay(); day.exercises=day.exercises.filter(function(e){return !(e.id&&String(e.id).indexOf("sess_")===0);}); saveDay(day);
  dsSaveUI(); renderAll(); }
function dsToast(msg){ var t=document.getElementById('ds-toast'); if(!t)return; t.textContent=msg; t.style.display='block'; clearTimeout(t._h); t._h=setTimeout(function(){t.style.display='none';},2200); }
var ds_pr={};
function dsPRSeq(id){ var p=DS_PR[id]; if(!p)return null;
  return [ {k:"Settle in",s:(p.settleSecs||90),c:p.settle||"Sink to your honest end range. Breathe slow and let the tissue soften."},
           {k:"PAIL \u2014 push into the stretch",s:20,c:p.pail},
           {k:"RAIL \u2014 pull deeper",s:20,c:p.rail},
           {k:"Relax \u2014 own the new range",s:15,c:"Release the contraction and breathe into the new space."} ]; }
function dsPRStart(id){ var seq=dsPRSeq(id); if(!seq)return; var panel=document.getElementById("ds-prpanel-"+id); if(!panel)return; panel.classList.add("on");
  if(ds_pr[id])clearInterval(ds_pr[id]); var st={i:0,left:seq[0].s};
  function paint(){ var a=document.getElementById("ds-prphase-"+id),b=document.getElementById("ds-prtime-"+id),c=document.getElementById("ds-prcue-"+id); if(!a||!b||!c){dsPRStop(id);return;} a.textContent=seq[st.i].k; b.textContent=dsMMSS(st.left); c.textContent=seq[st.i].c; }
  paint();
  ds_pr[id]=setInterval(function(){ st.left--; if(st.left<=0){ st.i++; if(st.i>=seq.length){ dsPRStop(id); var a=document.getElementById("ds-prphase-"+id),b=document.getElementById("ds-prtime-"+id),c=document.getElementById("ds-prcue-"+id); if(a)a.textContent="Done"; if(b)b.textContent="\u2713"; if(c)c.textContent="Nice \u2014 mark it done below."; dsToast("PAILs/RAILs complete"); return; } st.left=seq[st.i].s; dsToast(seq[st.i].k); } paint(); },1000); }
function dsPRStop(id){ if(ds_pr[id]){clearInterval(ds_pr[id]); delete ds_pr[id];} };

/* ═══════ block boundary ═══════ */

var WEIGHT = 231;
/* ── Yoga side-by-side pose diagrams ── */
/* ── Yoga pose diagrams: two-panel stick figures from joint angles + 2-bone IK ──
   Angles: 0=right, 90=up, 180=left, 270=down. Heights are measured up from the floor. */
var YG_GY=262;
function ygD(a){ var r=a*Math.PI/180; return [Math.cos(r),-Math.sin(r)]; }
function ygAdd(p,a,l){ var d=ygD(a); return [p[0]+d[0]*l, p[1]+d[1]*l]; }
function ygIK(root,tgt,l1,l2,bend){
  var dx=tgt[0]-root[0], dy=tgt[1]-root[1], d=Math.sqrt(dx*dx+dy*dy)||0.01;
  var mx=l1+l2-0.02, mn=Math.abs(l1-l2)+0.5;
  if(d>mx){ var k=mx/d; dx*=k; dy*=k; d=mx; } else if(d<mn){ var k2=mn/d; dx*=k2; dy*=k2; d=mn; }
  var a=(l1*l1-l2*l2+d*d)/(2*d), h=Math.sqrt(Math.max(0,l1*l1-a*a)), ux=dx/d, uy=dy/d;
  return [[root[0]+ux*a-bend*uy*h, root[1]+uy*a+bend*ux*h],[root[0]+dx,root[1]+dy]];
}
/* spec: H (hip height), t/t2 (lower/upper spine angle), hd (head offset), arms[], legs[]
   limb: {ik:[x,h],bend:±1,far:1}  or {fk:[a1,a2],far:1};  leg: foot:angle (default 0), arm x is relative to the shoulder, leg x to the hip */
function ygSolve(sp){
  var TL=30, UA=32, FA=30, TH=48, SH=48, FT=13;
  var hip=[0,YG_GY-(sp.H||0)];
  var t=sp.t==null?90:sp.t, t2=sp.t2==null?t:sp.t2;
  var mid=ygAdd(hip,t,TL), sh=ygAdd(mid,t2,TL);
  var head=ygAdd(sh,t2+(sp.hd||0),20);
  var out={hip:hip,mid:mid,sh:sh,head:head,limbs:[]};
  (sp.arms||[]).forEach(function(a){
    var j,e;
    if(a.ik){ var r=ygIK(sh,[sh[0]+a.ik[0],YG_GY-a.ik[1]],UA,FA,a.bend==null?1:a.bend); j=r[0]; e=r[1]; }
    else { j=ygAdd(sh,a.fk[0],UA); e=ygAdd(j,a.fk[1],FA); }
    out.limbs.push({pts:[sh,j,e],far:a.far});
  });
  (sp.legs||[]).forEach(function(l){
    var j,e;
    if(l.ik){ var r=ygIK(hip,[hip[0]+l.ik[0],YG_GY-l.ik[1]],TH,SH,l.bend==null?-1:l.bend); j=r[0]; e=r[1]; }
    else { j=ygAdd(hip,l.fk[0],TH); e=ygAdd(j,l.fk[1],SH); }
    var ft=ygAdd(e,l.foot==null?0:l.foot,l.ft==null?FT:l.ft);
    out.limbs.push({pts:[hip,j,e,ft],far:l.far});
  });
  return out;
}
var YG_TOP=262;
function ygPanel(sp,cx,title,ty){
  if(sp.raw){ var rt=sp.rawTop||150; if(rt<YG_TOP) YG_TOP=rt; return '<text x="'+cx+'" y="'+ty+'" text-anchor="middle" fill="#f0f0f0" style="font:600 13px system-ui,sans-serif">'+title+'</text>'+sp.raw(cx); }
  var f=ygSolve(sp), xs=[f.head[0]-12,f.head[0]+12,f.hip[0],f.sh[0]];
  f.limbs.forEach(function(l){ l.pts.forEach(function(p){ xs.push(p[0]); }); });
  var bb={l:Math.min.apply(null,xs), r:Math.max.apply(null,xs)};
  var dx=cx-(bb.l+bb.r)/2+(sp.dx||0); bb.l+=dx; bb.r+=dx;
  function P(p){ return (p[0]+dx).toFixed(1)+' '+p[1].toFixed(1); }
  function path(pts){ return pts.map(function(p,i){ return (i?'L':'M')+P(p); }).join(' '); }
  var wd=bb.r-bb.l, sc=wd>170?170/wd:1;
  var top=f.head[1]-12; f.limbs.forEach(function(l){ l.pts.forEach(function(p){ if(p[1]<top) top=p[1]; }); }); top=YG_GY-(YG_GY-top)*sc;
  if(top<YG_TOP) YG_TOP=top;
  var s='<text x="'+cx+'" y="'+ty+'" text-anchor="middle" fill="#f0f0f0" style="font:600 13px system-ui,sans-serif">'+title+'</text>';
  if(sc<1) s+='<g transform="translate('+cx+' '+YG_GY+') scale('+sc.toFixed(3)+') translate('+(-cx)+' '+(-YG_GY)+')">';
  if(sp.props) s+=sp.props(bb,dx);
  var bright='fill="none" stroke="#e8e8f0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  var dim='fill="none" stroke="#8a8aa8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  f.limbs.filter(function(l){return l.far;}).forEach(function(l){ s+='<path d="'+path(l.pts)+'" '+dim+'/>'; });
  s+='<path d="'+path([f.hip,f.mid,f.sh])+'" '+bright+'/>';
  f.limbs.filter(function(l){return !l.far;}).forEach(function(l){ s+='<path d="'+path(l.pts)+'" '+bright+'/>'; });
  s+='<circle cx="'+(f.head[0]+dx).toFixed(1)+'" cy="'+f.head[1].toFixed(1)+'" r="12" fill="#232325" stroke="#e8e8f0" stroke-width="5"/>';
  if(sc<1) s+='</g>';
  return s;
}
function ygPic(A,B,ta,tb,notes){
  YG_TOP=YG_GY;
  var pa=ygPanel(A,95,ta,0), pb=ygPanel(B,285,tb,0);
  var vt=Math.max(0,Math.min(YG_TOP-50,YG_GY-70));           // crop empty space above the tallest figure
  pa=pa.replace('y="0"','y="'+(vt+20)+'"'); pb=pb.replace('y="0"','y="'+(vt+20)+'"');
  var H=YG_GY-vt+30+notes.length*18, s='<svg viewBox="0 '+vt+' 380 '+H+'" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" style="display:block;max-width:420px">';
  s+='<line x1="8" y1="'+YG_GY+'" x2="372" y2="'+YG_GY+'" stroke="#3a3a5a" stroke-width="2"/>';
  s+='<line x1="190" y1="'+(vt+30)+'" x2="190" y2="'+YG_GY+'" stroke="#3a3a5a" stroke-width="2" stroke-dasharray="3 5"/>';
  s+=pa+pb;
  notes.forEach(function(n,i){ s+='<text x="8" y="'+(YG_GY+26+i*18)+'" fill="#a8a8ad" style="font:500 12px system-ui,sans-serif">'+n+'</text>'; });
  return s+'</svg>';
}
var YG_PICS={};

/* ---- shared building blocks ---- */
var YG_ST={H:95.5,t:90,legs:[{ik:[0,0]},{ik:[-5,0],far:1}]};            // standing
function ygM(base,o){ var r={}; for(var k in base) r[k]=base[k]; for(var j in o) r[j]=o[j]; return r; }
var YG_TT={H:48,t:14,t2:14,hd:-10,arms:[{ik:[0,0],bend:-1},{ik:[6,0],bend:-1,far:1}],legs:[{fk:[270,180],foot:180},{fk:[270,180],foot:180,far:1}]}; // tabletop
var YG_LIE={H:5,t:180,hd:-20};                                            // lying on back, head left, feet right
var YG_PRO={H:5,t:0,hd:20};                                              // lying on belly, head right

YG_PICS['mountain']=function(){ return ygPic(
  ygM(YG_ST,{arms:[{fk:[268,272]},{fk:[262,268],far:1}]}),
  ygM(YG_ST,{arms:[{fk:[80,84]},{fk:[74,78],far:1}]}),
  'Ground your feet','Reach tall',['Weight even across all four corners of the feet','Ribs stacked over hips, crown lifts']); };

YG_PICS['childs']=function(){
  var leg={H:24,legs:[{fk:[331,180],foot:180},{fk:[331,180],foot:180,far:1}]};
  return ygPic(
  ygM(leg,{t:90,arms:[{ik:[20,34]},{ik:[24,34],far:1}]}),
  ygM(leg,{t:8,t2:-10,hd:-25,arms:[{ik:[70,2]},{ik:[76,2],far:1}]}),
  'Sit back on heels','Fold forward',['Knees wide, big toes touching','Hips sink back, arms reach long']); };

YG_PICS['catcow']=function(){ return ygPic(
  ygM(YG_TT,{t:30,t2:-14,hd:-35}),
  ygM(YG_TT,{t:-16,t2:28,hd:32}),
  'Cat — exhale, round','Cow — inhale, open',['Hands under shoulders, knees under hips','Move with the breath, not the clock']); };

YG_PICS['downdog']=function(){
  var dd={H:78,t:-41,t2:-41,hd:-15,arms:[{ik:[0,0]},{ik:[6,0],far:1}],legs:[{ik:[-64,0],foot:0},{ik:[-64,0],foot:0,far:1}]};
  return ygPic(
  ygM(YG_TT,{}),
  dd,
  'Tabletop, toes tucked','Lift hips high',['Press the floor away, long spine','Heels reach down, knees soft is fine']); };

YG_PICS['cobra']=function(){ return ygPic(
  ygM(YG_PRO,{H:6,arms:[{ik:[-14,0],bend:1},{ik:[-10,0],bend:1,far:1}],legs:[{fk:[180,180],foot:200},{fk:[180,180],foot:200,far:1}]}),
  ygM(YG_PRO,{H:8,t:14,t2:44,hd:14,arms:[{ik:[0,0],bend:1},{ik:[6,0],bend:1,far:1}],legs:[{fk:[180,180],foot:200},{fk:[180,180],foot:200,far:1}]}),
  'Lie face down','Lift the chest',['Hands under shoulders, elbows hug in','Pubic bone stays down, shoulders away from ears']); };

YG_PICS['bridge']=function(){
  var legs=[{ik:[50,0],bend:-1},{ik:[54,0],bend:-1,far:1}];
  return ygPic(
  ygM(YG_LIE,{legs:legs,arms:[{fk:[0,0]},{fk:[0,0],far:1}]}),
  ygM(YG_LIE,{H:48,t:226,t2:226,hd:-66,legs:[{ik:[46,0],bend:-1},{ik:[50,0],bend:-1,far:1}],arms:[{fk:[0,0]},{fk:[0,0],far:1}]}),
  'Feet hip-width','Lift the hips',['Press through the heels, squeeze the glutes','Knees over ankles, ribs down']); };

YG_PICS['corpse']=function(){ return ygPic(
  ygM(YG_LIE,{legs:[{ik:[48,0],bend:-1},{ik:[52,0],bend:-1,far:1}],arms:[{fk:[4,4]},{fk:[8,8],far:1}]}),
  ygM(YG_LIE,{legs:[{ik:[99,0]},{ik:[99,0],far:1}],arms:[{fk:[4,4]},{fk:[8,8],far:1}]}),
  'Settle in, knees bent','Legs long, let go',['Palms up, arms a little away from the body','Let the floor hold your weight']); };

YG_PICS['standing-forward']=function(){
  var s2={H:94,legs:[{ik:[16,0]},{ik:[12,0],far:1}]};
  return ygPic(
  ygM(s2,{t:3,t2:-4,hd:-8,arms:[{fk:[272,268]},{fk:[268,264],far:1}]}),
  ygM(s2,{t:-48,t2:-80,hd:-10,arms:[{ik:[22,2]},{ik:[28,2],far:1}]}),
  'Hinge, flat back','Fold and hang',['Hinge from the hips, not the low back','Soft knees, let the head hang heavy']); };

YG_PICS['seated-forward']=function(){
  var sit={H:6,legs:[{ik:[98,6]},{ik:[98,6],far:1}]};
  return ygPic(
  ygM(sit,{t:90,arms:[{ik:[8,8]},{ik:[12,8],far:1}]}),
  ygM(sit,{t:36,t2:8,hd:-14,arms:[{ik:[38,8]},{ik:[44,8],far:1}]}),
  'Sit tall, legs long','Fold over the legs',['Lengthen forward before you fold','Reach for shins or feet, keep the spine long']); };

/* ---- batch 2 ---- */
var YG_WS='#8a8aa8';
function ygLine(x1,y1,x2,y2,c,w){ return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+(c||'#e8e8f0')+'" stroke-width="'+(w||5)+'" stroke-linecap="round"/>'; }

YG_PICS['low-lunge']=function(){
  var lg=[{ik:[44,0],foot:0},{fk:[217,180],foot:180,far:1}];
  var b={H:29,legs:lg};
  return ygPic(
  ygM(b,{t:74,t2:68,hd:0,arms:[{ik:[24,52]},{ik:[28,52],far:1}]}),
  ygM(b,{t:90,arms:[{fk:[84,86]},{fk:[78,82],far:1}]}),
  'Hands on front knee','Sink, arms up',['Front knee stacked over the ankle','Back knee down, hips sink forward']); };

YG_PICS['supine-twist']=function(){
  function fig(twist){ return function(cx){
    var y=196, s='';
    s+=ygLine(cx-52,y-46,cx-52,y+46,YG_WS,4);                      // arms in a T
    s+=ygLine(cx-64,y,cx-22,y);                                      // torso
    s+='<circle cx="'+(cx-77)+'" cy="'+y+'" r="11" fill="#232325" stroke="#e8e8f0" stroke-width="5"/>';
    if(!twist){ s+=ygLine(cx-22,y-3,cx+70,y-3)+ygLine(cx-22,y+3,cx+70,y+3,YG_WS); }
    else { s+='<path d="M'+(cx-22)+' '+y+' L'+(cx+4)+' '+(y+44)+' L'+(cx-32)+' '+(y+56)+'" fill="none" stroke="#e8e8f0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
           s+='<path d="M'+(cx-22)+' '+y+' L'+(cx+10)+' '+(y+40)+' L'+(cx-26)+' '+(y+58)+'" fill="none" stroke="'+YG_WS+'" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'; }
    s+='<text x="'+cx+'" y="'+(y-66)+'" text-anchor="middle" fill="#6b6b88" style="font:500 10px system-ui,sans-serif">top view</text>';
    return s; }; }
  return ygPic({raw:fig(false),rawTop:134},{raw:fig(true),rawTop:134},'Arms in a T','Knees to one side',['Both shoulders stay heavy on the floor','Look the opposite way, breathe into the twist']); };

YG_PICS['legs-up']=function(){
  var wall=function(bb,dx){ return ygLine(dx+15,YG_GY-118,dx+15,YG_GY,YG_WS,4)+'<text x="'+(dx+22)+'" y="'+(YG_GY-60)+'" fill="#6b6b88" style="font:500 10px system-ui,sans-serif">wall</text>'; };
  return ygPic(
  ygM(YG_LIE,{props:wall,legs:[{ik:[10,50],foot:90,ft:9},{ik:[10,50],foot:90,ft:9,far:1}],arms:[{fk:[4,4]},{fk:[8,8],far:1}]}),
  ygM(YG_LIE,{props:wall,legs:[{ik:[4,99],foot:90,ft:9},{ik:[4,99],foot:90,ft:9,far:1}],arms:[{fk:[4,4]},{fk:[8,8],far:1}]}),
  'Feet on the wall','Legs up the wall',['Scoot until your hips touch the wall','Legs relaxed, palms up, breathe slowly']); };

YG_PICS['happy-baby']=function(){
  return ygPic(
  ygM(YG_LIE,{legs:[{fk:[95,0],foot:90,ft:9},{fk:[98,0],foot:90,ft:9,far:1}],arms:[{fk:[4,4]},{fk:[8,8],far:1}]}),
  ygM(YG_LIE,{legs:[{fk:[165,80],foot:60,ft:9},{fk:[170,84],foot:60,ft:9,far:1}],arms:[{ik:[22,64]},{ik:[26,66],far:1}]}),
  'Knees over hips','Hold the feet',['Soles face the ceiling, ankles over knees','Pull gently down, keep the tailbone heavy']); };

YG_PICS['warrior1']=function(){
  var lg=[{ik:[48,0],foot:0},{ik:[-83,0],foot:0,far:1}];
  var b={H:48,t:90,legs:lg};
  return ygPic(
  ygM(b,{arms:[{ik:[8,56]},{ik:[6,56],far:1}]}),
  ygM(b,{arms:[{fk:[82,86]},{fk:[76,80],far:1}]}),
  'Step back','Bend and reach up',['Front knee stacked over the ankle','Back leg strong, hips face forward']); };

YG_PICS['warrior2']=function(){
  return ygPic(
  {H:76.5,t:90,legs:[{ik:[58,0]},{ik:[-58,0]}],arms:[{fk:[0,0]},{fk:[180,180]}]},
  {H:48,t:90,legs:[{ik:[52,0]},{ik:[-83,0]}],arms:[{fk:[0,0]},{fk:[180,180]}]},
  'Wide stance, arms out','Bend the front knee',['Front knee over the ankle, shin vertical','Arms reach long, shoulders over hips']); };

YG_PICS['triangle']=function(){
  var lg=[{ik:[58,0]},{ik:[-58,0]}];
  return ygPic(
  {H:76.5,t:90,legs:lg,arms:[{fk:[0,0]},{fk:[180,180]}]},
  {H:76.5,t:20,t2:20,hd:50,legs:lg,arms:[{ik:[2,34]},{fk:[110,110]}]},
  'Wide legs, arms out','Reach over the front leg',['Hinge sideways from the hip, not a slump','Arms stack in one line, chest turns open']); };

YG_PICS['warrior3']=function(){
  return ygPic(
  {H:95.5,t:48,t2:48,hd:-10,legs:[{ik:[0,0]},{fk:[236,240],foot:270,ft:10,far:1}],arms:[{fk:[42,42]},{fk:[38,38],far:1}]},
  {H:95.5,t:2,t2:0,hd:-8,legs:[{ik:[0,0]},{fk:[180,180],foot:90,ft:10,far:1}],arms:[{fk:[4,4]},{fk:[0,0],far:1}]},
  'Hinge, lift the leg','Flat as a table',['Standing knee soft, hips level','Reach forward, back leg and torso in one line']); };

YG_PICS['chair']=function(){
  return ygPic(
  {H:95.5,t:90,legs:[{ik:[0,0]},{ik:[-4,0],far:1}],arms:[{fk:[84,88]},{fk:[78,82],far:1}]},
  {H:54,t:62,t2:72,legs:[{ik:[26,0]},{ik:[22,0],far:1}],arms:[{fk:[74,76]},{fk:[70,72],far:1}]},
  'Feet together, arms up','Sit back like a chair',['Weight in the heels, knees over the ankles','Chest lifts, arms reach by the ears']); };

YG_PICS['boat']=function(){
  var b={H:6,t:118,t2:118,hd:0};
  return ygPic(
  ygM(b,{legs:[{fk:[55,0],foot:90,ft:10},{fk:[55,0],foot:90,ft:10,far:1}],arms:[{fk:[0,0]},{fk:[4,4],far:1}]}),
  ygM(b,{legs:[{fk:[42,42],foot:90,ft:10},{fk:[42,42],foot:90,ft:10,far:1}],arms:[{fk:[8,8]},{fk:[12,12],far:1}]}),
  'Shins level','Straighten the legs',['Balance on the sit bones, spine long','Arms reach parallel to the floor']); };

YG_PICS['pyramid']=function(){
  var lg=[{ik:[38,0]},{ik:[-38,0],far:1}];
  var b={H:88,legs:lg};
  return ygPic(
  ygM(b,{t:2,t2:0,hd:0,arms:[{ik:[-6,46]},{ik:[-2,46],far:1}]}),
  ygM(b,{t:-38,t2:-58,hd:-20,arms:[{ik:[4,4]},{ik:[8,4],far:1}]}),
  'Half lift, flat back','Fold over front leg',['Hips square, both legs strong','Lengthen first, then fold from the hips']); };

/* Today-tab yoga flow items -> pose diagram ids */
YG_PICS['sphinx']=function(){ var lg=[{fk:[180,180],foot:200},{fk:[180,180],foot:200,far:1}]; return ygPic(
  ygM(YG_PRO,{legs:lg,arms:[{fk:[0,0]},{fk:[4,4],far:1}]}),
  ygM(YG_PRO,{H:6,t:12,t2:48,hd:8,legs:lg,arms:[{fk:[270,0]},{fk:[268,4],far:1}]}),
  'Lie on your belly','Prop up on forearms',['Elbows directly under the shoulders','Pubic bone down, lengthen the neck']); };

YG_PICS['upward-dog']=function(){ var lg=[{ik:[-92,4],foot:200},{ik:[-92,4],foot:200,far:1}]; return ygPic(
  ygM(YG_PRO,{H:6,legs:lg,arms:[{ik:[-14,0],bend:1},{ik:[-10,0],bend:1,far:1}]}),
  ygM(YG_PRO,{H:16,t:34,t2:64,hd:8,legs:lg,arms:[{ik:[0,0]},{ik:[6,0],far:1}]}),
  'Lie face down','Press up, thighs lifted',['Only hands and tops of the feet touch','Shoulders roll back, chest opens forward']); };

YG_PICS['highplank']=function(){ return ygPic(
  ygM(YG_TT,{}),
  {H:38,t:23.4,t2:23.4,hd:-20,legs:[{ik:[-88,0],foot:0},{ik:[-88,0],foot:0,far:1}],arms:[{ik:[0,0]},{ik:[6,0],far:1}]},
  'Tabletop, toes tucked','Step back to plank',['Wrists under shoulders, long line heel to head','Ribs in, glutes level with the body']); };

YG_PICS['tree']=function(){
  var base={H:95.5,t:90,hd:0};
  return ygPic(
  ygM(base,{legs:[{ik:[0,0]},{ik:[1,66],far:1}],arms:[{ik:[10,138]},{ik:[12,138],far:1}]}),
  ygM(base,{legs:[{ik:[0,0]},{ik:[1,66],far:1}],arms:[{fk:[88,90]},{fk:[92,90],far:1}]}),
  'Foot to inner thigh','Arms up',['Press foot and thigh together, never on the knee','Find a fixed spot to gaze at']); };

YG_PICS['reverse-warrior']=function(){
  var lg=[{ik:[52,0]},{ik:[-83,0]}];
  return ygPic(
  {H:48,t:90,legs:lg,arms:[{fk:[0,0]},{fk:[180,180]}]},
  {H:48,t:106,t2:116,hd:20,legs:lg,arms:[{fk:[112,128]},{ik:[-4,44]}]},
  'Warrior II','Reverse — lean back',['Front knee stays over the ankle','Reach up and back, back hand rests on the leg']); };

YG_PICS['dolphin']=function(){ return ygPic(
  {H:48,t:-16,t2:-16,hd:-10,legs:[{fk:[270,180],foot:180},{fk:[270,180],foot:180,far:1}],arms:[{fk:[270,0]},{fk:[268,4],far:1}]},
  {H:78,t:-50,t2:-50,hd:-15,legs:[{ik:[-56,0],foot:0},{ik:[-56,0],foot:0,far:1}],arms:[{fk:[270,0]},{fk:[268,4],far:1}]},
  'Forearms down','Lift hips up',['Elbows under shoulders, forearms parallel','Press the forearms down, lengthen the spine']); };


YG_PICS['frog']=function(){
  var B='fill="none" stroke="#e8e8f0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  var T='fill="#2dd4a7" style="font:500 11px system-ui,sans-serif"';
  function P(pts,dx){ return '<path d="'+pts.map(function(p,i){ return (i?'L':'M')+(p[0]+dx)+' '+p[1]; }).join(' ')+'" '+B+'/>'; }
  function H(x,y){ return '<circle cx="'+x+'" cy="'+y+'" r="12" fill="#232325" stroke="#e8e8f0" stroke-width="5"/>'; }
  var side={rawTop:150,raw:function(cx){ var d=cx;
    return P([[-80,259],[-50,259],[-48,226]],d)+P([[-48,226],[30,216]],d)+P([[30,216],[32,256],[78,258]],d)+H(d-70,212)
      +'<text x="'+(d-88)+'" y="180" '+T+'>Forearms down</text><text x="'+(d-4)+'" y="200" '+T+'>Hips over knees</text>'; }};
  var top={rawTop:120,raw:function(cx){ var d=cx;
    return P([[-28,142],[-28,176],[28,176],[28,142]],d)+P([[0,176],[0,214]],d)+P([[-72,252],[-72,214],[72,214],[72,252]],d)
      +P([[-72,252],[-84,256]],d)+P([[72,252],[84,256]],d)+H(d,158)
      +'<text x="'+(d-90)+'" y="206" '+T+'>Knee</text><text x="'+(d+62)+'" y="206" '+T+'>Knee</text><text x="'+(d-48)+'" y="244" '+T+'>Shins parallel</text>'; }};
  return ygPic(side,top,'From the side','From above',
    ['Knees wide, ankles in line with knees, feet flexed','Sink hips back only until the groin opens, never sharp','Block under the chest if the floor is far']); };
var YG_FLOWMAP={'wed-flow-hk-frog':'frog','wed-flow-catcow':'catcow','wed-flow-child':'childs','wed-flow-downdog':'downdog','wed-flow-dragon':'low-lunge','wed-flow-warrior1':'warrior1','wed-flow-warrior2':'warrior2','wed-flow-warrior3':'warrior3','wed-flow-trianglepose':'triangle','wed-flow-cobra':'cobra','wed-flow-fold':'standing-forward','wed-flow-twist':'supine-twist','wed-flow-bridge':'bridge','wed-flow-legsup':'legs-up','wed-flow-sav':'corpse','wed-flow-hk-sav':'corpse','wed-flow-hk-happybaby':'happy-baby','wed-flow-cat':'seated-forward','wed-flow-revwarrior':'reverse-warrior'};
function ygFigHtml(poseId){ try{ return (typeof YG_PICS!=='undefined'&&YG_PICS[poseId])?YG_PICS[poseId]():''; }catch(e){ ftCaught(e,'ygFigHtml'); return ''; } }

// YOGA_DEMOS, POSES live in data-yoga.js
// ═══════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════
var filter = "all";
var routine = [];
var sessIdx = 0;
var timerInt = null;
var timerSecs = 0;
var CIRC = 301.6;
var collapsed = {beginner:false, intermediate:false, advanced:false};

// ═══════════════════════════════════════════════════
// CALORIE CALC
// ═══════════════════════════════════════════════════
function cal(cpm, secs) {
  var w = (getLatestWeight()) ||
          (typeof START_WEIGHT!=="undefined" && START_WEIGHT) || WEIGHT || 200;
  return Math.round(cpm * (secs/60) * (w/150));
}

// ═══════════════════════════════════════════════════
// TABS
// ═══════════════════════════════════════════════════
function yogaSwitchTab(id) {
  document.querySelectorAll(".yg-tab-btn").forEach(function(b){ b.classList.remove("active"); });
  document.querySelectorAll(".yg-panel").forEach(function(p){ p.classList.remove("active"); });
  var btn = document.querySelector(".yg-tab-btn[data-ytab=\""+id+"\"]");
  if (btn) btn.classList.add("active");
  var panel = document.getElementById("yg-panel-"+id);
  if (panel) panel.classList.add("active");
  if (id==="routine") renderRoutine();
  if (id==="presets") renderPresets();
  if (id==="poses") renderPoses();
  if (id==="saved") renderSaved();
}
document.querySelectorAll(".yg-tab-btn").forEach(function(btn){
  btn.addEventListener("click", function(){ yogaSwitchTab(btn.dataset.ytab); });
});

// ── Yoga stats bar: minutes this month, sessions this month, current daily streak ──
function ygYogaDays() {
  // Returns sorted array of date keys (ascending) that have at least one type:"yoga" exercise logged
  var days = [];
  Object.keys(appData).forEach(function(k){
    var d = appData[k];
    if (d && d.exercises && d.exercises.some(function(e){ return e.type==="yoga"; })) days.push(k);
  });
  return days.sort();
}
function ygComputeStats() {
  var todayK = todayKey();
  var monthPrefix = todayK.slice(0,7); // "YYYY-MM"
  var totalMin = 0, sessions = 0;
  Object.keys(appData).forEach(function(k){
    if (k.slice(0,7)!==monthPrefix) return;
    var d = appData[k]; if (!d || !d.exercises) return;
    d.exercises.forEach(function(e){
      if (e.type!=="yoga") return;
      sessions++;
      var m = /\((\d+)(?:-(\d+))?\s*min/.exec(e.name||"");
      if (m) totalMin += m[2] ? Math.round((parseInt(m[1],10)+parseInt(m[2],10))/2) : parseInt(m[1],10);
    });
  });
  // Streak: consecutive days up to and including today (or yesterday, if today not logged yet)
  var days = ygYogaDays();
  var daySet = {}; days.forEach(function(k){ daySet[k]=true; });
  var streak = 0;
  var cursor = new Date(keyToDate(todayK));
  if (!daySet[todayK]) cursor.setDate(cursor.getDate()-1); // allow streak to still show if today just hasn't happened yet
  while (true) {
    var k = localDateKey(cursor);
    if (daySet[k]) { streak++; cursor.setDate(cursor.getDate()-1); }
    else break;
  }
  return {totalMin:totalMin, sessions:sessions, streak:streak};
}
function ygRenderStatsBar() {
  var el = document.getElementById("yoga-stats-bar"); if (!el) return;
  var s = ygComputeStats();
  el.innerHTML =
    '<div class="yoga-stat"><div class="yoga-stat-val">'+s.streak+'</div><div class="yoga-stat-lbl">Day streak</div></div>'+
    '<div class="yoga-stat"><div class="yoga-stat-val">'+s.totalMin+'</div><div class="yoga-stat-lbl">Min this month</div></div>'+
    '<div class="yoga-stat"><div class="yoga-stat-val">'+s.sessions+'</div><div class="yoga-stat-lbl">Sessions this month</div></div>';
}
try { ygRenderStatsBar(); } catch(e) {ftCaught(e,'startup');}

// ═══════════════════════════════════════════════════
// FILTERS
// ═══════════════════════════════════════════════════
function setFilter(f, el) {
  filter = f;
  document.querySelectorAll(".fbtn").forEach(function(b){ b.classList.remove("active"); });
  el.classList.add("active");
  renderPoses();
}

// ═══════════════════════════════════════════════════
// RENDER POSES
// ═══════════════════════════════════════════════════
function renderPoses() {
  var q = document.getElementById("pose-search").value.toLowerCase();
  var levels = ["beginner","intermediate","advanced"];
  var html = "";

  levels.forEach(function(level) {
    var poses = POSES.filter(function(p){
      var mSearch = !q || p.n.toLowerCase().indexOf(q)>=0 || p.s.toLowerCase().indexOf(q)>=0 || p.ben.join(" ").toLowerCase().indexOf(q)>=0 || p.c.indexOf(q)>=0;
      var mFilter = filter==="all" || filter===level || filter===p.c;
      return p.l===level && mSearch && mFilter;
    });
    if (!poses.length) return;

    var lcolor = level==="beginner"?"var(--sage)":level==="intermediate"?"var(--gold)":"var(--rose)";
    var isCollapsed = collapsed[level] && !q;

    html += '<div class="diff-section">';
    html += '<div class="diff-header" onclick="toggleSection(\''+level+'\')">';
    html += '<div class="diff-title" style="color:'+lcolor+'">'+level.charAt(0).toUpperCase()+level.slice(1)+'</div>';
    html += '<div class="diff-count">'+poses.length+' poses</div>';
    html += '<div class="diff-toggle'+(isCollapsed?" collapsed":"")+'">&#9660;</div>';
    html += '</div>';
    html += '<div class="diff-poses'+(isCollapsed?" collapsed":"") +'" id="sec-'+level+'">';

    poses.forEach(function(p){
      var inR = routine.some(function(r){ return r.pose.id===p.id; });
      var c = cal(p.cpm, p.dur);
      var tagCls = p.l==="beginner"?"tag-b":p.l==="intermediate"?"tag-i":"tag-a";
      var demoHtml = (YOGA_DEMOS[p.id]) ? YOGA_DEMOS[p.id]() : p.e;
      html += '<div class="pose-card'+(inR?" selected":"") +'" id="card-'+p.id+'">';
      html += '<div class="pose-header" onclick="toggleDetail(\''+p.id+'\')">';
      html += '<div class="pose-emoji">'+demoHtml+'</div>';
      html += '<div class="pose-info">';
      html += '<div class="pose-name">'+p.n+'</div>';
      html += '<span class="pose-sanskrit">'+p.s+'</span>';
      html += '<div class="pose-tags"><span class="tag '+tagCls+'">'+p.l+'</span><span class="tag tag-c">'+p.c+'</span></div>';
      html += '</div>';
      html += '<div class="pose-right">';
      html += '<button class="add-btn'+(inR?" added":"") +'" onclick="event.stopPropagation();toggleRoutine(\''+p.id+'\')">'+(inR?"✓":"+")+'</button>';
      html += '<div class="cal-badge">~'+c+' cal</div>';
      html += '</div></div>';
      // Detail panel
      html += '<div class="pose-detail" id="det-'+p.id+'">';
      var _fg = ygFigHtml(p.id);
      if (_fg) html += '<div class="yg-figs">'+_fg+'</div>'; else html += '<div class="pose-demo-large">'+demoHtml+'</div>';
      html += '<div class="det-sec"><div class="det-lbl">About</div><div class="det-txt">'+p.desc+'</div></div>';
      html += '<div class="det-sec"><div class="det-lbl">How To</div><ol class="steps-list">';
      p.steps.forEach(function(step,i){
        html += '<li><span class="snum">'+(i+1)+'</span><span>'+step+'</span></li>';
      });
      html += '</ol></div>';
      html += '<div class="det-sec"><div class="det-lbl">Coaching Cue</div><div class="det-txt" style="color:var(--gold);font-style:italic">'+p.cue+'</div></div>';
      html += '<div class="det-sec"><div class="det-lbl">Benefits</div><div class="benefits">';
      p.ben.forEach(function(b){ html += '<span class="bchip">'+b+'</span>'; });
      html += '</div></div>';
      html += '<div class="det-sec"><div class="det-lbl">Duration for Routine</div><div class="dur-row">';
      [30,45,60,90,120,180].forEach(function(s){
        var lbl = s<60?s+"s":(s===60?"1m":(s===90?"90s":(s===120?"2m":"3m")));
        html += '<div class="dur-opt'+(p.dur===s?" sel":"") +'" onclick="setDur(\''+p.id+'\','+s+',this)">';
        html += '<div class="dur-val">'+lbl+'</div></div>';
      });
      html += '</div></div></div>';
      html += '</div>'; // pose-card
    });

    html += '</div></div>'; // diff-poses + diff-section
  });

  document.getElementById("poses-container").innerHTML = html;
}

function toggleSection(level) {
  collapsed[level] = !collapsed[level];
  renderPoses();
}

function toggleDetail(id) {
  var el = document.getElementById("det-"+id);
  if (el) el.classList.toggle("open");
}

function setDur(poseId, secs, el) {
  var pose = POSES.find(function(p){ return p.id===poseId; });
  if (!pose) return;
  pose.dur = secs;
  el.closest(".dur-row").querySelectorAll(".dur-opt").forEach(function(d){ d.classList.remove("sel"); });
  el.classList.add("sel");
  var badge = document.querySelector("#card-"+poseId+" .cal-badge");
  if (badge) badge.textContent = "~"+cal(pose.cpm,secs)+" cal";
  var ri = routine.findIndex(function(r){ return r.pose.id===poseId; });
  if (ri>=0) { routine[ri].dur = secs; }
}

// ═══════════════════════════════════════════════════
// ROUTINE
// ═══════════════════════════════════════════════════
function toggleRoutine(poseId) {
  var pose = POSES.find(function(p){ return p.id===poseId; });
  if (!pose) return;
  var idx = routine.findIndex(function(r){ return r.pose.id===poseId; });
  if (idx>=0) { routine.splice(idx,1); } else { routine.push({pose:pose,dur:pose.dur}); }
  updateCount();
  var btn = document.querySelector("#card-"+poseId+" .add-btn");
  var card = document.getElementById("card-"+poseId);
  var inR = routine.some(function(r){ return r.pose.id===poseId; });
  if (btn){ btn.className="add-btn"+(inR?" added":""); btn.textContent=inR?"✓":"+"; }
  if (card){ inR?card.classList.add("selected"):card.classList.remove("selected"); }
}

function updateCount() {
  document.getElementById("rp-count").textContent = routine.length;
}

function clearRoutine() {
  routine = [];
  updateCount();
  renderRoutine();
  renderPoses();
}

function removeFromRoutine(idx) {
  var poseId = routine[idx].pose.id;
  routine.splice(idx,1);
  updateCount();
  renderRoutine();
  var btn = document.querySelector("#card-"+poseId+" .add-btn");
  var card = document.getElementById("card-"+poseId);
  if (btn){ btn.className="add-btn"; btn.textContent="+"; }
  if (card) card.classList.remove("selected");
}

function setRoutineDur(idx, secs) {
  if (!routine[idx]) return;
  routine[idx].dur = secs;
  renderRoutine();
}

function renderRoutine() {
  var empty = document.getElementById("r-empty");
  var content = document.getElementById("r-content");
  if (!routine.length) { empty.style.display="block"; content.style.display="none"; return; }
  empty.style.display="none"; content.style.display="block";

  var totCal=0, totSecs=0;
  routine.forEach(function(r){ totCal+=cal(r.pose.cpm,r.dur); totSecs+=r.dur; });
  var totMins = Math.round(totSecs/60);
  var cpm = totMins>0?(totCal/totMins).toFixed(1):0;

  document.getElementById("tot-cal").textContent=totCal;
  document.getElementById("tot-poses").textContent=routine.length;
  document.getElementById("tot-mins").textContent=totMins;
  document.getElementById("tot-cpm").textContent=cpm;

  document.getElementById("r-list").innerHTML = routine.map(function(r,i){
    var c=cal(r.pose.cpm,r.dur);
    return '<div class="r-item">'+
      '<div class="r-emoji">'+r.pose.e+'</div>'+
      '<div style="flex:1;min-width:0">'+
        '<div class="r-name">'+r.pose.n+'</div>'+
        '<div class="r-durs">'+
          [30,45,60,90,120].map(function(s){
            var lbl=s<60?s+"s":(s===60?"1m":(s===90?"90s":"2m"));
            return '<button class="rdb'+(r.dur===s?" sel":"") +'" onclick="setRoutineDur('+i+','+s+')">'+lbl+'</button>';
          }).join("")+
        '</div>'+
      '</div>'+
      '<div style="text-align:right;flex-shrink:0">'+
        '<div class="r-cal">~'+c+' cal</div>'+
        '<div class="r-meta">'+(r.dur<60?r.dur+"s":(r.dur/60).toFixed(r.dur%60===0?0:1)+"m")+'</div>'+
      '</div>'+
      '<button class="r-del" onclick="removeFromRoutine('+i+')">✕</button>'+
    '</div>';
  }).join("");
}

// ═══════════════════════════════════════════════════
// SESSION
// ═══════════════════════════════════════════════════
function ygStartSession() {
  if (!routine.length) return;
  ygPaused = false;
  sessIdx=0;
  // Create + unlock AudioContext HERE — directly inside the button tap gesture
  // This is the ONLY reliable way to unlock audio on iOS Safari
  try {
    if (!_audioCtx) {
      _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (_audioCtx.state === "suspended") {
      _audioCtx.resume();
    }
    // Play a silent buffer to fully unlock audio on iOS
    var buf = _audioCtx.createBuffer(1, 1, 22050);
    var src = _audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(_audioCtx.destination);
    src.start(0);
  } catch(e) {}
  document.getElementById("sess-ov").classList.add("open");
  ygBreathStart();
  ygLoadPose();
}

// ── Breath-sync ring: 4s inhale, 6s exhale, matches the breathPulse CSS keyframe ──
var ygBreathInt=null;
function ygBreathStart(){
  var ring=document.getElementById("breath-ring"); if(ring)ring.classList.add("on");
  ygBreathTick(); clearInterval(ygBreathInt);
  ygBreathInt=setInterval(ygBreathTick, 100);
}
function ygBreathTick(){
  if(ygPaused)return;
  var lbl=document.getElementById("breath-lbl"); if(!lbl)return;
  var t=(Date.now()/1000)%10;
  var phase=t<4?"Inhale":"Exhale";
  if(lbl.textContent!==phase){ lbl.textContent=phase; lbl.style.opacity=0; setTimeout(function(){lbl.style.opacity=1;},50); }
}
function ygBreathPause(on){
  var ring=document.getElementById("breath-ring"); if(!ring)return;
  if(on) ring.classList.remove("on"); else ring.classList.add("on");
}
function ygBreathStop(){
  clearInterval(ygBreathInt); ygBreathInt=null;
  var ring=document.getElementById("breath-ring"); if(ring)ring.classList.remove("on");
}

var ygInfoOpen=false;
function ygToggleInfo(){
  ygInfoOpen=!ygInfoOpen;
  var panel=document.getElementById("sess-info"), tog=document.getElementById("sess-info-tog");
  if(panel) panel.classList.toggle("open", ygInfoOpen);
  if(tog) tog.textContent=(ygInfoOpen?"▴":"▾")+" Pose details";
}
function ygRenderInfo(p){
  var panel=document.getElementById("sess-info"); if(!panel||!p) return;
  var h="";
  if(p.desc){ h+='<div class="si-sec"><div class="si-lbl">About</div><div class="si-txt">'+p.desc+'</div></div>'; }
  if(p.steps&&p.steps.length){
    h+='<div class="si-sec"><div class="si-lbl">How to</div><ol>';
    p.steps.forEach(function(s){ h+='<li>'+s+'</li>'; });
    h+='</ol></div>';
  }
  if(p.ben&&p.ben.length){
    h+='<div class="si-sec"><div class="si-lbl">Benefits</div><div>';
    p.ben.forEach(function(b){ h+='<span class="si-chip">'+b+'</span>'; });
    h+='</div></div>';
  }
  panel.innerHTML=h||'<div class="si-txt">No extra detail for this pose.</div>';
  panel.classList.toggle("open", ygInfoOpen);
  var tog=document.getElementById("sess-info-tog");
  if(tog) tog.textContent=(ygInfoOpen?"▴":"▾")+" Pose details";
}

function ygLoadPose() {
  var item=routine[sessIdx];
  if (!item) return;
  var p=item.pose;
  document.getElementById("sess-prog").textContent="Pose "+(sessIdx+1)+" of "+routine.length;
  var demoEl=document.getElementById("sess-demo");
  var _sf=ygFigHtml(p.id);
  // v317: when a pose has the side-by-side figure, it replaces the old animated stick figure
  if (demoEl) { demoEl.innerHTML = (!_sf && YOGA_DEMOS[p.id]) ? YOGA_DEMOS[p.id]() : ""; demoEl.style.display=_sf?"none":""; }
  var figEl=document.getElementById("sess-figs"); if (figEl) { figEl.innerHTML=_sf; figEl.style.display=_sf?"block":"none"; }
  var badge=document.getElementById("sess-emoji-badge"); if(badge) badge.textContent=p.e;
  document.getElementById("sess-name").textContent=p.n;
  document.getElementById("sess-sans").textContent=p.s;
  document.getElementById("sess-cue").textContent=p.cue;
  ygRenderInfo(p);
  document.getElementById("sess-nxt").textContent=sessIdx===routine.length-1?"Finish ✓":"Next ›";
  startTimer(item.dur);
}

// ── Audio cues using Web Audio API (no files needed) ──────────────
var _audioCtx = null;
var _audioUnlocked = false;

// Unlock audio on the FIRST user interaction anywhere in the app.
// Previously the AudioContext was only unlocked inside ygStartSession()
// (yoga tab), so rest-timer beeps on the Today tab fired on a suspended
// context and were silently dropped by the browser.
function dsUnlockAudio() {
  try {
    if (!_audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      _audioCtx = new Ctx();
    }
    if (_audioCtx.state === "suspended") _audioCtx.resume();
    var buf = _audioCtx.createBuffer(1, 1, 22050);
    var src = _audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(_audioCtx.destination);
    src.start(0);
    if (_audioCtx.state === "running") _audioUnlocked = true;
  } catch (e) {ftCaught(e,'dsUnlockAudio');}
}
(function () {
  function onFirstTouch() {
    dsUnlockAudio();
    if (_audioUnlocked) {
      document.removeEventListener('pointerdown', onFirstTouch, true);
      document.removeEventListener('touchstart', onFirstTouch, true);
      document.removeEventListener('click', onFirstTouch, true);
    }
  }
  document.addEventListener('pointerdown', onFirstTouch, true);
  document.addEventListener('touchstart', onFirstTouch, true);
  document.addEventListener('click', onFirstTouch, true);
  // Browsers suspend the context when the app is backgrounded — re-arm on return.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && _audioCtx && _audioCtx.state === 'suspended') {
      try { _audioCtx.resume(); } catch (e) {ftCaught(e,'startup');}
    }
  });
})();

function dsTestSound() {
  var el = document.getElementById('ds-sound-status');
  function say(msg, ok) { if (el) { el.textContent = msg; el.style.color = ok ? '#6fcf97' : '#f87171'; } }
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { say('This browser has no Web Audio support.', false); return; }
    dsUnlockAudio();
    var ctx = _audioCtx;
    function fire() {
      [0, 0.15, 0.3].forEach(function (delay) {
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = 880; osc.type = 'sine';
        gain.gain.setValueAtTime(0.4, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.25);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.25);
      });
      say('Played 3 beeps — context: ' + ctx.state + '. If silent, check the device is not on vibrate/silent and that media volume (not ringer) is up.', true);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().then(fire).catch(function () { say('Audio blocked by browser (context suspended).', false); });
    } else { fire(); }
    try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
  } catch (err) {
    say('Error: ' + (err && err.message ? err.message : err), false);
  }
}

function getAudioCtx() {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // iOS requires resume() if context was suspended
  if (_audioCtx.state === "suspended") {
    _audioCtx.resume();
  }
  return _audioCtx;
}

function yogaBeep(freq, dur, vol) {
  try {
    var ctx = getAudioCtx();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = freq;
    osc.type = "sine";
    gain.gain.setValueAtTime(vol || 0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (dur || 0.3));
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + (dur || 0.3));
  } catch(e) {ftCaught(e,'yogaBeep');}
}

function yogaBeepWarning() {
  // 5-second warning: two soft mid beeps
  yogaBeep(660, 0.15, 0.3);
  setTimeout(function(){ yogaBeep(660, 0.15, 0.3); }, 200);
}

function yogaBeepEnd() {
  // Pose ends: three descending tones
  yogaBeep(880, 0.2, 0.5);
  setTimeout(function(){ yogaBeep(660, 0.2, 0.5); }, 250);
  setTimeout(function(){ yogaBeep(440, 0.3, 0.5); }, 500);
}

function yogaBeepStart() {
  // New pose starts: two ascending tones
  yogaBeep(440, 0.15, 0.4);
  setTimeout(function(){ yogaBeep(660, 0.25, 0.5); }, 200);
}

var ygPaused = false;
function ygTogglePause() {
  ygPaused = !ygPaused;
  var btn = document.getElementById("yg-pause-btn");
  if (btn) btn.innerHTML = ygPaused ? "&#9654; Resume" : "&#9646;&#9646; Pause";
  ygBreathPause(ygPaused);
}
function startTimer(secs) {
  clearInterval(timerInt);
  timerSecs=secs;
  var total=secs;
  ygHideUpNext();
  tick(secs,total);
  if (secs<=5) ygShowUpNext(); // short pose — preview immediately, there's no later 5s mark to catch
  timerInt=setInterval(function(){
    if (ygPaused) return;
    timerSecs--;
    tick(timerSecs,total);
    if (timerSecs===5) {
      yogaBeepWarning(); // warn at 5 seconds left
      ygShowUpNext(); // preview the next pose so there's time to get ready
    }
    if (timerSecs<=0){
      clearInterval(timerInt);
      yogaBeepEnd(); // end of pose
      if (sessIdx<routine.length-1) {
        // Show rest countdown for 5 seconds
        var restCount = 5;
        document.getElementById("sess-cue").textContent = "Rest... next pose in " + restCount + "s";
        document.getElementById("t-num").textContent = restCount + "s";
        var restInt = setInterval(function(){
          restCount--;
          document.getElementById("sess-cue").textContent = restCount > 0
            ? "Rest... next pose in " + restCount + "s"
            : "Get ready...";
          document.getElementById("t-num").textContent = restCount > 0 ? restCount + "s" : "Go!";
          if (restCount <= 0) {
            clearInterval(restInt);
            sessIdx++;
            ygLoadPoseWithStartBeep();
          }
        }, 1000);
      }
    }
  },1000);
}

function ygShowUpNext() {
  if (sessIdx>=routine.length-1) return; // last pose, nothing to preview
  var next=routine[sessIdx+1]; if(!next) return;
  var p=next.pose;
  var demoEl=document.getElementById("sess-upnext-demo");
  if (demoEl) demoEl.innerHTML = (YOGA_DEMOS[p.id]) ? YOGA_DEMOS[p.id]() : p.e;
  var nameEl=document.getElementById("sess-upnext-name"); if(nameEl) nameEl.textContent=p.n;
  var strip=document.getElementById("sess-upnext"); if(strip) strip.classList.add("show");
}
function ygHideUpNext() {
  var strip=document.getElementById("sess-upnext"); if(strip) strip.classList.remove("show");
}

function ygLoadPoseWithStartBeep() {
  ygLoadPose();
  setTimeout(function(){ yogaBeepStart(); }, 300); // slight delay so display updates first
}

function tick(rem,total) {
  var m=Math.floor(rem/60), s=rem%60;
  document.getElementById("t-num").textContent=m+":"+(s<10?"0":"")+s;
  var offset=CIRC*(1-(rem/total));
  document.getElementById("t-arc").style.strokeDashoffset=offset;
}

function ygNextPose() {
  clearInterval(timerInt);
  if (sessIdx>=routine.length-1){ ygEndSession(); ygShowDone(); return; }
  // Manual next - no rest period, go immediately with start beep
  sessIdx++;
  ygLoadPoseWithStartBeep();
}

function ygPrevPose() {
  clearInterval(timerInt);
  if (sessIdx<=0) return;
  sessIdx--;
  ygLoadPose();
}

function ygEndSession() {
  clearInterval(timerInt);
  ygBreathStop();
  document.getElementById("sess-ov").classList.remove("open");
}

// Shared cross-log write, used by both a full Finish and an early ✕ exit.
// label lets a partial session read distinctly from a completed one in the
// day's exercise list, rather than both showing up as identical "Yoga (N min)"
// entries with no way to tell which was cut short.
function ygCrossLog(totCal, totMins, label) {
  if (totMins<=0) return false;
  try {
    var d=new Date();
    var dk=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    var ftData = JSON.parse(store.get("ft_data")||"{}");
    if (!ftData[dk]) ftData[dk]={foods:[],exercises:[],weight:null,waterOz:0,wellness:{},supplements:{}};
    if (!ftData[dk].exercises) ftData[dk].exercises=[];
    var already=ftData[dk].exercises.some(function(x){return x.name===label;});
    if (!already) {
      ftData[dk].exercises.push({name:label,calories:calAdj(totCal),type:"yoga",id:Date.now().toString(),actualSecs:totMins*60,startTs:Date.now()-totMins*60000,endTs:Date.now()});
      store.set("ft_data",JSON.stringify(ftData));
      if(typeof appData!=="undefined") appData=ftData;
      renderAll();
      pushToSheets();
    }
    return true;
  } catch(e){ ftCaught(e,'ygCrossLog'); return false; }
}
function ygShowDone() {
  var totCal=0;
  var totMins=0;
  routine.forEach(function(r){ totCal+=cal(r.pose.cpm,r.dur); totMins+=Math.round(r.dur/60); });
  document.getElementById("done-cal").textContent=totCal;
  document.getElementById("done-ov").classList.add("open");
  ygCrossLog(totCal, totMins, "Yoga ("+totMins+" min)");
  try { ygRenderStatsBar(); } catch(e) {ftCaught(e,'ygShowDone');}
}
// Closing with ✕ used to discard the whole session silently — no credit for
// whatever was actually practiced. Now it logs the poses actually completed
// (sessIdx of them) before closing, same as a full Finish, just for less time.
// A label distinct from the full-session one so it doesn't get deduped away
// by ygShowDone's exact-name check if both happen to log the same day.
function ygExitAndLog() {
  var totCal=0, totMins=0;
  for (var i=0; i<sessIdx && i<routine.length; i++){
    var r=routine[i];
    totCal+=cal(r.pose.cpm,r.dur); totMins+=Math.round(r.dur/60);
  }
  if (totMins>0) {
    ygCrossLog(totCal, totMins, "Yoga ("+totMins+" min, partial)");
    try { ygRenderStatsBar(); } catch(e) {ftCaught(e,'ygExitAndLog');}
  }
  ygEndSession();
}

function ygCloseDone() {
  document.getElementById("done-ov").classList.remove("open");
}


// PRESETS lives in data-yoga.js

var loadedPresetId = null;

function renderPresets() {
  var html = "";
  var log = ygPresetLog();
  var today = new Date().toISOString().slice(0,10);
  var ordered = PRESETS.slice().sort(function(a,b){
    var la=log[a.id], lb=log[b.id];
    var ta=la&&la.last?la.last:"", tb=lb&&lb.last?lb.last:"";
    if(ta!==tb) return ta<tb?1:-1; // most recent last-used first
    var ca=la&&la.count||0, cb=lb&&lb.count||0;
    if(ca!==cb) return cb-ca; // then most used
    return 0; // stable, preserves original order otherwise
  });
  ordered.forEach(function(pr) {
    // Calculate total cal and duration
    var totSecs = 0, totCal = 0, poseCount = 0;
    var validPoses = [];
    pr.poses.forEach(function(pp){
      var pose = POSES.find(function(p){ return p.id===pp.id; });
      if (pose) { totSecs+=pp.dur; totCal+=cal(pose.cpm,pp.dur); poseCount++; validPoses.push({pose:pose,dur:pp.dur}); }
    });
    var mins = Math.round(totSecs/60);
    var lvlCls = pr.level==="beginner"?"tag-b":pr.level==="intermediate"?"tag-i":"tag-a";
    var isLoaded = loadedPresetId===pr.id;
    var usage = log[pr.id];
    var usageBadge = "";
    if (usage && usage.last) {
      var daysAgo = Math.round((new Date(today)-new Date(usage.last))/86400000);
      var whenLbl = daysAgo<=0?"Today":daysAgo===1?"Yesterday":daysAgo+"d ago";
      usageBadge = '<span class="tag tag-usage">'+(usage.count>1?usage.count+'x \u00b7 ':'')+whenLbl+'</span>';
    }

    html += '<div class="preset-card" id="pc-'+pr.id+'">';
    html += '<div class="preset-top">';
    html += '<div class="preset-icon">'+pr.icon+'</div>';
    html += '<div class="preset-info">';
    html += '<div class="preset-name">'+pr.name+'</div>';
    html += '<div class="preset-meta">'+pr.duration+' &nbsp;\u00b7&nbsp; '+poseCount+' poses</div>';
    html += '<div class="preset-desc">'+pr.desc+'</div>';
    html += '<div class="preset-tags"><span class="tag '+lvlCls+'">'+pr.level+'</span><span class="tag tag-c">'+pr.focus+'</span>'+usageBadge+'</div>';
    html += '</div></div>';
    html += '<div class="preset-stats">';
    html += '<div class="pstat"><div class="pstat-val">'+poseCount+'</div><div class="pstat-lbl">Poses</div></div>';
    html += '<div class="pstat"><div class="pstat-val">'+mins+'</div><div class="pstat-lbl">Minutes</div></div>';
    html += '<div class="pstat"><div class="pstat-val">~'+totCal+'</div><div class="pstat-lbl">Calories</div></div>';
    html += '</div>';
    html += '<button class="preset-load-btn" data-pid="'+pr.id+'" onclick="loadPreset(this.dataset.pid)">'+
      (isLoaded ? '\u2713 Loaded \u2014 Go to My Routine' : '\u25B6 Load This Routine')+'</button>';
    html += '<div class="loaded-badge" id="lb-'+pr.id+'" style="'+(isLoaded?'display:block':'')+'">\u2713 Currently loaded in My Routine</div>';
    html += '<button class="toggle-poses-btn" data-pid="'+pr.id+'" onclick="togglePresetPoses(this.dataset.pid)">See poses \u25BE</button>';
    html += '<div class="preset-pose-list" id="ppl-'+pr.id+'">';
    validPoses.forEach(function(vp,i){
      var durLbl = vp.dur<60?vp.dur+"s":(vp.dur/60).toFixed(vp.dur%60===0?0:1)+"m";
      html += '<div class="ppl-item">';
      html += '<span class="ppl-num">'+(i+1)+'</span>';
      html += '<span class="ppl-emoji">'+vp.pose.e+'</span>';
      html += '<span class="ppl-name">'+vp.pose.n+'</span>';
      html += '<span class="ppl-dur">'+durLbl+'</span>';
      html += '</div>';
    });
    html += '</div></div>';
  });
  document.getElementById("presets-grid").innerHTML = html;
}

function togglePresetPoses(id) {
  var el = document.getElementById("ppl-"+id);
  if (el) el.classList.toggle("open");
}

// ── Preset usage tracking: powers "Last practiced" / "Most used" badges ──
function ygPresetLog() { try{ return JSON.parse(store.get("yoga_preset_log")||"{}"); }catch(e){ ftCaught(e,'ygPresetLog'); return {}; } }
function ygPresetLogSave(log) { try{ store.set("yoga_preset_log", JSON.stringify(log)); }catch(e){ftCaught(e,'ygPresetLogSave');} }
function ygPresetMarkUsed(presetId) {
  var log = ygPresetLog();
  var entry = log[presetId] || {count:0, last:null};
  entry.count = (entry.count||0)+1;
  entry.last = new Date().toISOString().slice(0,10);
  log[presetId] = entry;
  ygPresetLogSave(log);
}

function loadPreset(presetId) {
  if (loadedPresetId === presetId) {
    // Already loaded — navigate to routine tab
    yogaSwitchTab("routine");
    return;
  }
  var pr = PRESETS.find(function(p){ return p.id===presetId; });
  if (!pr) return;

  var newRoutine = [];
  pr.poses.forEach(function(pp){
    var pose = POSES.find(function(p){ return p.id===pp.id; });
    if (pose) newRoutine.push({pose:pose, dur:pp.dur});
  });

  routine = newRoutine;
  loadedPresetId = presetId;
  ygPresetMarkUsed(presetId);
  updateCount();
  renderPresets();
  renderPoses(); // update + buttons

  // Brief confirmation then switch to routine
  setTimeout(function(){
    yogaSwitchTab("routine");
    renderRoutine();
  }, 400);
}


// ═══════════════════════════════════════════════════
// SAVED ROUTINES
// ═══════════════════════════════════════════════════
function getSaved() {
  try { return JSON.parse(store.get("yoga_saved") || "[]"); } catch(e) { ftCaught(e,'getSaved'); return []; }
}
function putSaved(arr) {
  try { store.set("yoga_saved", JSON.stringify(arr)); } catch(e) {ftCaught(e,'putSaved');}
}

function saveRoutine() {
  if (!routine.length) return;
  var name = document.getElementById("routine-name").value.trim();
  if (!name) { name = "My Routine " + new Date().toLocaleDateString("en-US",{month:"short",day:"numeric"}); }
  var saved = getSaved();
  var entry = {
    id: Date.now().toString(),
    name: name,
    date: new Date().toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}),
    poses: routine.map(function(r){ return {id:r.pose.id, dur:r.dur}; })
  };
  saved.unshift(entry);
  putSaved(saved);
  document.getElementById("routine-name").value = "";
  var msg = document.getElementById("save-msg");
  msg.textContent = 'Saved: ' + entry.name;
  setTimeout(function(){ msg.textContent=""; }, 3000);
  renderSaved();
}

function renderSaved() {
  var saved = getSaved();
  var el = document.getElementById("saved-list");
  var emptyEl = document.getElementById("saved-empty");
  if (!saved.length) {
    el.innerHTML = '<div style="text-align:center;padding:40px 0;color:var(--dim);font-size:12px;font-family:var(--font-mono)">No saved routines yet.<br><br>Build a routine and tap Save.</div>';
    return;
  }
  el.innerHTML = saved.map(function(entry) {
    // Resolve poses
    var resolved = [];
    var totSecs=0, totCal=0;
    entry.poses.forEach(function(pp){
      var pose = POSES.find(function(p){ return p.id===pp.id; });
      if (pose){ resolved.push({pose:pose,dur:pp.dur}); totSecs+=pp.dur; totCal+=cal(pose.cpm,pp.dur); }
    });
    var mins = Math.round(totSecs/60);
    var preview = resolved.slice(0,6).map(function(r){ return r.pose.e; }).join(" ") + (resolved.length>6?" ...":"");

    return '<div class="saved-item">' +
      '<div class="saved-item-top">' +
        '<div class="saved-item-name">'+entry.name+'</div>' +
        '<div class="saved-item-date">'+entry.date+'</div>' +
      '</div>' +
      '<div class="saved-poses-preview">'+preview+'</div>' +
      '<div class="saved-item-meta">'+resolved.length+' poses &nbsp;·&nbsp; '+mins+' min &nbsp;·&nbsp; ~'+totCal+' cal</div>' +
      '<div class="saved-item-btns">' +
        '<button class="sib-load" data-id="'+entry.id+'" onclick="loadSaved(this.dataset.id)">▶ Load</button>' +
        '<button class="sib-del" data-id="'+entry.id+'" onclick="deleteSaved(this.dataset.id)">Delete</button>' +
      '</div>' +
    '</div>';
  }).join("");
}

function loadSaved(id) {
  var saved = getSaved();
  var entry = saved.find(function(e){ return e.id===id; });
  if (!entry) return;
  var newRoutine = [];
  entry.poses.forEach(function(pp){
    var pose = POSES.find(function(p){ return p.id===pp.id; });
    if (pose) newRoutine.push({pose:pose,dur:pp.dur});
  });
  routine = newRoutine;
  loadedPresetId = null;
  updateCount();
  renderPoses();
  yogaSwitchTab("routine");
  renderRoutine();
}

function deleteSaved(id) {
  var saved = getSaved().filter(function(e){ return e.id!==id; });
  putSaved(saved);
  renderSaved();
}

// ═══════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════
renderPoses();;

/* ═══════ block boundary ═══════ */

if('serviceWorker' in navigator){
  window.addEventListener('load',function(){
    // updateViaCache:'none' is the key fix here — without it, browsers are allowed
    // to serve service-worker.js itself from ordinary HTTP cache, so a new
    // CACHE_VERSION can go unnoticed indefinitely regardless of anything the app
    // does. This forces every update check to actually hit the network for the
    // worker script (still respects normal conditional GETs/ETags, just not a
    // blind long-lived cache).
    navigator.serviceWorker.register('service-worker.js', {updateViaCache:'none'}).then(function(reg){
      // Ask the browser to check for a newer worker right away, rather than
      // waiting on its own internal throttling (which can be up to 24h).
      reg.update().catch(function(){});
      // ...and again whenever the app is brought back to the foreground, since
      // that's when a stale in-memory session is most likely to be sitting on
      // an old build.
      document.addEventListener('visibilitychange',function(){
        if(document.visibilityState==='visible') reg.update().catch(function(){});
      });
    }).catch(function(){});

    // Once a new worker actually takes control (post skipWaiting/clients.claim),
    // the *already loaded* page is still running old JS in memory until it
    // reloads. This closes that gap. The reloading guard prevents a loop if the
    // controller changes more than once in one page life.
    // v248: index.html is network-first, so a page that was JUST opened is
    // already running the newest build — reloading it only aborted the startup
    // sync and immediately fired a second round of Sheet requests, stacking ~6
    // cold Apps Script executions and timing out after every deploy. Only
    // reload when the page has been open a while (resumed from background on
    // an old build), and never mid-sync.
    var _swReloaded=false, _pageOpenedAt=Date.now();
    navigator.serviceWorker.addEventListener('controllerchange',function(){
      if(_swReloaded) return;
      if(Date.now()-_pageOpenedAt < 60000) return;   // fresh open: already current
      _swReloaded=true;
      var tries=0;
      (function waitIdle(){
        if(window._ftSyncInFlight>0 && tries++<30){ setTimeout(waitIdle,1000); return; }
        window.location.reload();
      })();
    });
  });
};

/* ═══════ block boundary ═══════ */

(function(){
  // Yoga-flow completion store. Marks today's Wednesday flow done in eg_done and
  // pushes the completion map to the Sheet's Workout Log tab. This is all that is
  // still used of the old Training Guide module (removed v479).
  function pad(n){return String(n).padStart(2,"0");}
  function today(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function loadDone(){try{return JSON.parse(localStorage.getItem("eg_done")||"{}")||{};}catch(e){ ftCaught(e,'loadDone');return {};}}
  function saveDone(o){try{localStorage.setItem("eg_done",JSON.stringify(o));}catch(e){ftCaught(e,'saveDone');}}
  var syncTimer = null, revision = 0, chain = Promise.resolve();
  function scheduleSync(){
    revision++;
    store.set("ft_workouts_pending", "1");
    clearTimeout(syncTimer);
    if (sheetsAuthorized()) syncTimer = setTimeout(function(){ window.syncWorkouts().catch(function(){}); },4000);
  }
  window.syncWorkouts = function(){
    var sent = revision, workouts = loadDone(), deployment = SHEETS_DEPLOYMENT;
    var task = chain.then(function(){
      if (deployment !== SHEETS_DEPLOYMENT) throw new Error("Sheets connection changed during sync.");
      return postPayload({workouts:workouts});
    }).then(function(){
      if (sent === revision) store.set("ft_workouts_pending", "");
    });
    chain = task.catch(function(err){ ftCaught(err,"syncWorkouts"); });
    return task;
  };
  window.egIsDone=function(exid){ return !!((loadDone()[today()]||{})[exid]); };
  window.egSetDone=function(exid,on){ var d=loadDone(),t=today(); d[t]=d[t]||{}; if(on)d[t][exid]=true; else delete d[t][exid]; if(!Object.keys(d[t]).length)delete d[t]; saveDone(d); scheduleSync(); };
})();

/* ═══════ block boundary ═══════ */

// ── Quick Timer: standalone countdown, reachable from any tab ──────────────
var QT_CIRC = 2*Math.PI*78;
var qtTotalSecs = 60, qtRemaining = 60, qtPaused = false, qtInterval = null, qtEndTs = null;
var qtMinVal = 1, qtSecVal = 0;

function qtBuildWheel(id, max, current, cb) {
  var el = document.getElementById(id);
  var html = '';
  for (var i = 0; i <= max; i++) html += '<div class="qt-wheel-item" data-val="'+i+'">'+(i<10?'0'+i:i)+'</div>';
  el.innerHTML = html;
  el.onscroll = function(){
    clearTimeout(el._qtSnapTimer);
    el._qtSnapTimer = setTimeout(function(){ qtReadWheel(el, cb); }, 120);
  };
  // scroll to current value after layout settles
  setTimeout(function(){ el.scrollTop = current*50; qtReadWheel(el, cb, true); }, 0);
}
function qtReadWheel(el, cb, skipHighlightOnly) {
  var idx = Math.round(el.scrollTop/50);
  idx = Math.max(0, Math.min(el.children.length-1, idx));
  if (el.scrollTop !== idx*50) el.scrollTo({top:idx*50, behavior:'smooth'});
  Array.from(el.children).forEach(function(c,i){ c.classList.toggle('qt-center', i===idx); });
  cb(idx);
}
function qtOpen() {
  document.getElementById('qt-modal').classList.add('open');
  var hasActiveTimer = !!qtInterval || qtPaused || (qtRemaining>0 && qtRemaining<qtTotalSecs);
  if (hasActiveTimer) {
    qtShowRunningView();
  } else {
    document.getElementById('qt-setup').style.display='block';
    document.getElementById('qt-running').style.display='none';
    document.getElementById('qt-done').style.display='none';
    qtBuildWheel('qt-wheel-min', 60, qtMinVal, function(v){ qtMinVal=v; });
    qtBuildWheel('qt-wheel-sec', 59, qtSecVal, function(v){ qtSecVal=v; });
  }
}
function qtCloseSetup() {
  document.getElementById('qt-modal').classList.remove('open');
}
function qtSetPreset(m,s) {
  qtMinVal=m; qtSecVal=s;
  document.getElementById('qt-wheel-min').scrollTo({top:m*50, behavior:'smooth'});
  document.getElementById('qt-wheel-sec').scrollTo({top:s*50, behavior:'smooth'});
}
var qtWakeLock = null;
function qtReqWake(){ try{ if("wakeLock" in navigator) navigator.wakeLock.request("screen").then(function(w){qtWakeLock=w;}).catch(function(){}); }catch(e){} }
function qtRelWake(){ try{ if(qtWakeLock){ qtWakeLock.release(); qtWakeLock=null; } }catch(e){} }
function qtStart() {
  qtTotalSecs = Math.max(1, qtMinVal*60 + qtSecVal);
  qtRemaining = qtTotalSecs;
  qtPaused = false;
  qtEndTs = Date.now() + qtTotalSecs*1000;
  qtShowRunningView();
  clearInterval(qtInterval);
  qtInterval = setInterval(qtTick, 250);
  qtReqWake();
  try{ qtTick(); }catch(e){ftCaught(e,'qtStart');}
}
function qtShowRunningView() {
  document.getElementById('qt-setup').style.display='none';
  document.getElementById('qt-done').style.display='none';
  document.getElementById('qt-running').style.display='block';
  qtRenderRunning();
}
function qtTick() {
  if (qtPaused || qtEndTs==null) return;
  qtRemaining = Math.max(0, Math.ceil((qtEndTs - Date.now())/1000));
  qtRenderRunning();
  qtUpdateFab();
  if (qtRemaining<=0) { qtFinish(); }
}
function qtRenderRunning() {
  var m=Math.floor(Math.max(0,qtRemaining)/60), s=Math.max(0,qtRemaining)%60;
  var numEl=document.getElementById('qt-running-num'); if(numEl) numEl.textContent=m+':'+(s<10?'0':'')+s;
  var arc=document.getElementById('qt-arc'); if(arc) arc.style.strokeDashoffset = QT_CIRC*(1-(Math.max(0,qtRemaining)/qtTotalSecs));
  var lbl=document.getElementById('qt-running-lbl'); if(lbl) lbl.textContent = qtPaused?'Paused':'Running';
  var pb=document.getElementById('qt-pause-btn'); if(pb) pb.textContent = qtPaused?'Resume':'Pause';
}
function qtUpdateFab() {
  var fabTime=document.getElementById('qt-fab-time'); var fabIcon=document.getElementById('qt-fab-icon'); var fabInline=document.getElementById('qt-fab-inline');
  if(!fabTime||!fabIcon) return;
  if (qtInterval && !qtPaused && qtRemaining>0) {
    var m=Math.floor(qtRemaining/60), s=qtRemaining%60;
    fabTime.textContent = m+':'+(s<10?'0':'')+s;
    fabIcon.textContent='';
    if(fabInline){fabInline.style.color='#cfe84f';}
  } else {
    fabTime.textContent='';
    fabIcon.textContent='⏱';
    if(fabInline){fabInline.style.color='#6fcf97';}
  }
}
function qtTogglePause() {
  qtPaused = !qtPaused;
  if (!qtPaused) { qtEndTs = Date.now() + qtRemaining*1000; }
  qtRenderRunning();
  qtUpdateFab();
}
function qtAdjust(delta) {
  qtRemaining = Math.max(1, qtRemaining+delta);
  if (qtRemaining>qtTotalSecs) qtTotalSecs=qtRemaining;
  qtEndTs = Date.now() + qtRemaining*1000;
  qtRenderRunning();
  qtUpdateFab();
}
function qtReset() {
  clearInterval(qtInterval); qtInterval=null; qtPaused=false; qtRemaining=qtTotalSecs; qtEndTs=null; qtRelWake();
  document.getElementById('qt-running').style.display='none';
  document.getElementById('qt-done').style.display='none';
  document.getElementById('qt-setup').style.display='block';
  qtBuildWheel('qt-wheel-min', 60, qtMinVal, function(v){ qtMinVal=v; });
  qtBuildWheel('qt-wheel-sec', 59, qtSecVal, function(v){ qtSecVal=v; });
  qtUpdateFab();
}
function qtFinish() {
  clearInterval(qtInterval); qtInterval=null; qtPaused=false; qtRemaining=0; qtEndTs=null; qtRelWake();
  qtUpdateFab();
  qtChime();
  document.getElementById('qt-running').style.display='none';
  document.getElementById('qt-done').style.display='block';
  document.getElementById('qt-modal').classList.add('open');
  if (navigator.vibrate) { try{ navigator.vibrate([200,100,200,100,200]); }catch(e){} }
}
function qtCloseDone() {
  document.getElementById('qt-modal').classList.remove('open');
  document.getElementById('qt-done').style.display='none';
  qtRemaining = qtTotalSecs;
}
function qtChime() {
  try {
    var fn = yogaBeep;
    if (fn) {
      fn(880, 0.18, 0.5);
      setTimeout(function(){ fn(880, 0.18, 0.5); }, 280);
      setTimeout(function(){ fn(1100, 0.3, 0.55); }, 560);
    }
  } catch(e) {ftCaught(e,'qtChime');}
}
// Acronym dictionary filter (Info tab)
function acroFilter(q){
  q=(q||"").trim().toLowerCase(); var any=false;
  document.querySelectorAll('#panel-meals .acro-cat').forEach(function(c){
    var vis=0;
    c.querySelectorAll('.acro-row').forEach(function(r){
      var m=!q||r.textContent.toLowerCase().indexOf(q)>-1;
      r.style.display=m?"":"none"; if(m) vis++;
    });
    c.style.display=vis?"":"none"; if(vis) any=true;
  });
  var n=document.getElementById("acro-none"); if(n) n.style.display=any?"none":"";
}

/* ── v313: Muscle Map (Info tab) — tap a muscle to learn what it does + which of YOUR exercises train it ── */
var MM_EXTRA={'fri-add':{'Adductors':1},
  'fri-goodmorning':{'Lower Back':1},'fri-slrdl':{'Lower Back':0.5},'mon-row':{'Lower Back':0.5},
  'tue-squat':{'Abductors':0.5},'fri-bulg':{'Abductors':0.5},
  'thu-facepull':{'Rotator Cuff':1},'wu-shoulder-cars':{'Rotator Cuff':0.5},'warmup-bandshoulder':{'Rotator Cuff':0.5},
  'wu-hip-cars':{'Hip Flexors':0.5},'warmup-hipflow-7':{'Hip Flexors':0.5},'mon-hollow':{'Hip Flexors':0.5}};
// MM_INFO lives in data-exercises.js
var MM_SEL=null;
function mmWeights(m){ var a=(DS_MV[m.id])||null, b=MM_EXTRA[m.id]||null; if(!a&&!b) return null; var w={},k; for(k in a) w[k]=a[k]; for(k in b) w[k]=b[k]; return w; }
function mmInfo(g){ return MM_SUB[g]||MM_INFO[g]||null; }
function mmUsesGroup(group){
  var out=[], names={mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri',sat:'Sat',sun:'Sun'};
  Object.keys(names).forEach(function(d){
    var s=DS_SESSIONS[d]; if(!s||!s.moves) return;
    s.moves.forEach(function(m){ if(!m) return; var w=mmWeights(m); if(w&&w[group]) out.push({day:names[d],name:m.name,w:w[group],sets:m.sets||0}); });
  });
  return out;
}
// Sub-regions: the parent groups' exercises, filtered by keyword. Returns {list, fallback}.
function mmUses(group){
  var S=MM_SUB[group]; if(!S) return {list:mmUsesGroup(group),fallback:false};
  var all=[], seen={};
  S.p.forEach(function(pg){ mmUsesGroup(pg).forEach(function(x){ var k=x.day+'|'+x.name; if(!seen[k]){ seen[k]=1; all.push(x); } }); });
  var f=all.filter(function(x){ return S.kw.test(x.name); });
  return f.length?{list:f,fallback:false}:{list:all,fallback:all.length>0};
}
function mmBody(){
  var r=function(g,shape){ return shape.replace('/>',' class="mm-m'+(MM_SEL===g?' mm-on':'')+'" data-m="'+g+'" onclick="mmPick(\''+g+'\')"/>'); };
  var e=function(cx,cy,rx,ry,rot){ return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"'+(rot?' transform="rotate('+rot+' '+cx+' '+cy+')"':'')+'/>'; };
  var p=function(d){ return '<path d="'+d+'"/>'; };
  var s='<svg viewBox="38 6 324 334" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Muscle map, front and back" style="display:block;width:100%;max-width:760px;margin:0 auto">';
  // silhouettes
  [100,300].forEach(function(cx){
    s+='<g class="mm-sil"><circle cx="'+cx+'" cy="28" r="16"/><rect x="'+(cx-7)+'" y="42" width="14" height="12" rx="4"/>'+
      p('M'+(cx-30)+',56 Q'+cx+',50 '+(cx+30)+',56 L'+(cx+26)+',168 Q'+cx+',176 '+(cx-26)+',168 Z')+
      e(cx-38,104,10,24,8)+e(cx+38,104,10,24,-8)+e(cx-45,150,8,24,10)+e(cx+45,150,8,24,-10)+
      '<circle cx="'+(cx-50)+'" cy="180" r="7"/><circle cx="'+(cx+50)+'" cy="180" r="7"/>'+
      e(cx-12,220,13,42)+e(cx+12,220,13,42)+e(cx-12,284,9,30)+e(cx+12,284,9,30)+
      e(cx-14,318,10,5)+e(cx+14,318,10,5)+'</g>';
  });
  var F=100;
  s+=r('Upper Traps',p('M'+(F-8)+',52 L'+(F+8)+',52 L'+(F+24)+',60 L'+(F-24)+',60 Z'));
  s+=r('Front Delts',e(F-30,70,7,12,15))+r('Front Delts',e(F+30,70,7,12,-15));
  s+=r('Side Delts',e(F-39,72,5,11,8))+r('Side Delts',e(F+39,72,5,11,-8));
  s+=r('Upper Chest',p('M'+(F-1)+',62 L'+(F-22)+',63 Q'+(F-26)+',70 '+(F-25)+',76 L'+(F-1)+',76 Z'));
  s+=r('Upper Chest',p('M'+(F+1)+',62 L'+(F+22)+',63 Q'+(F+26)+',70 '+(F+25)+',76 L'+(F+1)+',76 Z'));
  s+=r('Lower Chest',p('M'+(F-1)+',78 L'+(F-25)+',78 Q'+(F-27)+',88 '+(F-22)+',94 Q'+(F-10)+',99 '+(F-1)+',94 Z'));
  s+=r('Lower Chest',p('M'+(F+1)+',78 L'+(F+25)+',78 Q'+(F+27)+',88 '+(F+22)+',94 Q'+(F+10)+',99 '+(F+1)+',94 Z'));
  s+=r('Biceps',e(F-38,102,6,15,8))+r('Biceps',e(F+38,102,6,15,-8));
  s+=r('Brachialis',e(F-44,118,3,8,8))+r('Brachialis',e(F+44,118,3,8,-8));
  s+=r('Forearms',e(F-45,150,6,19,10))+r('Forearms',e(F+45,150,6,19,-10));
  s+=r('Serratus',p('M'+(F-25)+',96 L'+(F-19)+',100 L'+(F-20)+',112 L'+(F-26)+',108 Z'))+r('Serratus',p('M'+(F+25)+',96 L'+(F+19)+',100 L'+(F+20)+',112 L'+(F+26)+',108 Z'));
  s+=r('Abs','<rect x="'+(F-11)+'" y="100" width="22" height="58" rx="6"/>');
  s+=r('Obliques',p('M'+(F-14)+',114 L'+(F-24)+',114 L'+(F-23)+',158 L'+(F-14)+',160 Z'))+r('Obliques',p('M'+(F+14)+',114 L'+(F+24)+',114 L'+(F+23)+',158 L'+(F+14)+',160 Z'));
  s+=r('Quads',e(F-14,218,10,36))+r('Quads',e(F+14,218,10,36));
  s+=r('Hip Flexors',e(F-15,174,8,4,30))+r('Hip Flexors',e(F+15,174,8,4,-30));
  s+=r('Adductors',e(F-3,200,3,16))+r('Adductors',e(F+3,200,3,16));
  s+=r('Shins',e(F-13,284,5,24))+r('Shins',e(F+13,284,5,24));
  var B=300;
  s+=r('Upper Traps',p('M'+B+',46 L'+(B+24)+',60 L'+(B+10)+',66 L'+(B-10)+',66 L'+(B-24)+',60 Z'));
  s+=r('Mid Traps',p('M'+(B-10)+',68 L'+(B+10)+',68 L'+(B+6)+',84 L'+B+',104 L'+(B-6)+',84 Z'));
  s+=r('Rear Delts',e(B-33,70,11,13))+r('Rear Delts',e(B+33,70,11,13));
  s+=r('Rhomboids',p('M'+(B-8)+',70 L'+(B-18)+',72 L'+(B-16)+',90 L'+(B-8)+',88 Z'))+r('Rhomboids',p('M'+(B+8)+',70 L'+(B+18)+',72 L'+(B+16)+',90 L'+(B+8)+',88 Z'));
  s+=r('Rotator Cuff',e(B-23,84,6,5,-20))+r('Rotator Cuff',e(B+23,84,6,5,20));
  s+=r('Lats',p('M'+(B-8)+',96 L'+(B-26)+',90 Q'+(B-28)+',112 '+(B-14)+',138 L'+(B-5)+',134 Z'));
  s+=r('Lats',p('M'+(B+8)+',96 L'+(B+26)+',90 Q'+(B+28)+',112 '+(B+14)+',138 L'+(B+5)+',134 Z'));
  s+=r('Lower Back','<rect x="'+(B-9)+'" y="136" width="7" height="28" rx="3"/>')+r('Lower Back','<rect x="'+(B+2)+'" y="136" width="7" height="28" rx="3"/>');
  s+=r('Triceps',e(B-39,104,7,17,8))+r('Triceps',e(B+39,104,7,17,-8));
  s+=r('Forearms',e(B-45,150,6,19,10))+r('Forearms',e(B+45,150,6,19,-10));
  s+=r('Glute Med',e(B-18,166,9,6,-15))+r('Glute Med',e(B+18,166,9,6,15));
  s+=r('Glute Max',e(B-12,182,12,12))+r('Glute Max',e(B+12,182,12,12));
  s+=r('Hamstrings',e(B-13,226,9,28))+r('Hamstrings',e(B+13,226,9,28));
  s+=r('Gastrocnemius',e(B-13,272,8,15))+r('Gastrocnemius',e(B+13,272,8,15));
  s+=r('Soleus',e(B-13,294,6,9))+r('Soleus',e(B+13,294,6,9));
  if(MM_SEL&&mmInfo(MM_SEL)) s+='<text x="200" y="20" text-anchor="middle" class="mm-sel-lbl">'+mmInfo(MM_SEL).name.split(' (')[0].toUpperCase()+'</text>';
  s+='<text x="100" y="336" text-anchor="middle" class="mm-lbl">FRONT</text><text x="300" y="336" text-anchor="middle" class="mm-lbl">BACK</text>';
  return s+'</svg>';
}
function mmPick(g){ MM_SEL=(MM_SEL===g?null:g); mmRender(); }
// Map regions shown as chips, grouped front/back. Parents that were split are not listed on their own.
var MM_CHIPS=[['Front',['Upper Chest','Lower Chest','Front Delts','Side Delts','Biceps','Brachialis','Forearms','Serratus','Abs','Obliques','Hip Flexors','Quads','Adductors','Shins']],
  ['Back',['Upper Traps','Mid Traps','Rear Delts','Rotator Cuff','Rhomboids','Lats','Triceps','Lower Back','Glute Med','Glute Max','Hamstrings','Gastrocnemius','Soleus']]];
function mmRender(){
  var root=document.getElementById('mm-root'); if(!root) return;
  var h='<div class="mm-hint">Tap a muscle on the body (or a name below) to see what it does and which of your exercises train it.</div>'+mmBody();
  MM_CHIPS.forEach(function(gp){
    h+='<div class="mm-sub">'+gp[0]+'</div><div class="mm-chips">'+gp[1].filter(mmInfo).map(function(g){ return '<button class="mm-chip'+(MM_SEL===g?' mm-chip-on':'')+'" onclick="mmPick(\''+g+'\')">'+mmInfo(g).name.split(' (')[0]+'</button>'; }).join('')+'</div>';
  });
  var I=MM_SEL&&mmInfo(MM_SEL);
  if(I){
    var U=mmUses(MM_SEL), u=U.list, main=u.filter(function(x){return x.w>=1;}), help=u.filter(function(x){return x.w<1;});
    var sets=0; main.forEach(function(x){ sets+=x.sets; }); help.forEach(function(x){ sets+=x.sets*0.5; });
    var li=function(arr){ return arr.map(function(x){ return '<li><span class="mm-day">'+x.day+'</span>'+x.name+'</li>'; }).join(''); };
    var sub=MM_SUB[MM_SEL];
    h+='<div class="mm-card"><div class="mm-title">'+I.name+'</div>'+
      '<div class="mm-k">What it does</div><div class="mm-t">'+I.does+'</div>'+
      '<div class="mm-k">How to feel it</div><div class="mm-t">'+I.feel+'</div>'+
      '<div class="mm-k">Training note</div><div class="mm-t">'+I.tip+'</div>'+
      '<div class="mm-k">In your current plan</div>'+
      (U.fallback?'<div class="mm-t">None of your exercises bias this part specifically. These train the wider '+sub.p.join(' / ').toLowerCase()+' group it belongs to:</div>':'')+
      (main.length?'<div class="mm-sub">Main target</div><ul class="mm-ul">'+li(main)+'</ul>':'')+
      (help.length?'<div class="mm-sub">Also helps</div><ul class="mm-ul">'+li(help)+'</ul>':'')+
      (u.length?'<div class="mm-sets">≈ '+Math.round(sets)+' effective sets / week'+(sub?' for the '+sub.p.join(' / ').toLowerCase()+' exercises listed':'')+' (assisting sets count as half)</div>':'<div class="mm-t">Not directly trained in your current week.</div>')+
      '</div>';
  }
  root.innerHTML=h;
}
try{ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ try{mmRender();}catch(e){ftCaught(e,'startup');} }); else mmRender(); }catch(e){ftCaught(e,'startup');}

/* ── v316: crash protection · update banner · lock-in guard · weekly review ── */
// 1) Crash protection: if a screen fails to draw, show a reload box instead of a blank page.
function ftCrashBox(host,err,where){
  try{ console.error('['+where+']',err); }catch(e){}
  if(!host) return;
  host.innerHTML='<div class="ft-crash"><div class="ft-crash-t">Something went wrong drawing this screen.</div>'+
    '<div class="ft-crash-s">Your logged data is safe. Try reloading — if it keeps happening, tap Force update.</div>'+
    '<div class="ft-crash-b"><button onclick="location.reload()">Reload</button><button onclick="ftForceUpdate()">Force update</button></div>'+
    '<div class="ft-crash-e">'+String((err&&err.message)||err).replace(/</g,'&lt;').slice(0,160)+' · '+(typeof APP_BUILD!=='undefined'?APP_BUILD:'')+'</div></div>';
}
(function(){
  function wrap(name,hostId){
    var orig=window[name]; if(typeof orig!=='function'||orig._ftWrapped) return;
    var w=function(){ try{ return orig.apply(this,arguments); }catch(e){ ftCrashBox(document.getElementById(hostId),e,name); } };
    w._ftWrapped=true; window[name]=w;
  }
  wrap('dsRender','ds-session');
  wrap('renderDash','dash-averages');
  wrap('renderLog','log-list');
})();
// 2) Update banner: check for a newer deploy and offer a one-tap update.
function ftForceUpdate(){
  var go=function(){ location.replace(location.pathname+'?u='+Date.now()); };
  try{
    var p=[];
    if(window.caches) p.push(caches.keys().then(function(ks){ return Promise.all(ks.map(function(k){ return caches.delete(k); })); }));
    Promise.all(p).then(go,go); setTimeout(go,2500);
  }catch(e){ go(); }
}
var _ftUpdLast=0;
function ftCheckUpdate(){
  try{
    if(Date.now()-_ftUpdLast<60000) return; _ftUpdLast=Date.now();
    var s=document.querySelector('script[src*="app.js?v="]'); if(!s) return;
    var cur=parseInt((s.getAttribute('src').match(/v=(\d+)/)||[])[1],10); if(!cur) return;
    fetch('index.html?nc='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.text():''; }).then(function(t){
      var nv=parseInt((t.match(/app\.js\?v=(\d+)/)||[])[1],10);
      if(nv&&nv>cur&&!document.getElementById('ft-upd')){
        var b=document.createElement('div'); b.id='ft-upd'; b.className='ft-upd';
        b.innerHTML='<span>✨ New version ready</span><button onclick="ftForceUpdate()">Update</button>';
        document.body.appendChild(b);
      }
    }).catch(function(){});
  }catch(e){ftCaught(e,'ftCheckUpdate');}
}
try{
  setTimeout(ftCheckUpdate,4000);
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible') ftCheckUpdate(); });
  if(/[?&]u=\d+/.test(location.search) && window.history && history.replaceState) history.replaceState(null,'',location.pathname);
}catch(e){ftCaught(e,'startup');}
// 3) Lock-in guard: gentle check before editing the program mid-block.
var FT_LOCK_WEEKS=8;
function ftLockStart(){ try{ return store.get('ft_lockin_start')||'2026-10-07'; }catch(e){ ftCaught(e,'ftLockStart'); return '2026-10-07'; } }
function ftLockInfo(){
  var st=keyToDate(ftLockStart()), days=Math.floor((Date.now()-st.getTime())/86400000);
  if(days<0) return null; var wk=Math.floor(days/7)+1; if(wk>FT_LOCK_WEEKS) return null;
  return {week:wk,total:FT_LOCK_WEEKS,start:st};
}
(function(){
  var orig=window.dsCustomOpen; if(typeof orig!=='function') return;
  window.dsCustomOpen=function(){
    try{
      var li=(dsGuestMode())?null:ftLockInfo();
      if(li && !window._ftLockAck){
        var msg='You’re in week '+li.week+' of your '+li.total+'-week lock-in (started '+li.start.toLocaleDateString(undefined,{month:'short',day:'numeric'})+').\n\nChanging exercises now resets the comparison and makes progress harder to see. If something hurts, swap just that one exercise.\n\nOpen the editor anyway?';
        if(!window.confirm(msg)) return;
        window._ftLockAck=true;
      }
    }catch(e){ftCaught(e,'dsCustomOpen');}
    return orig.apply(this,arguments);
  };
})();
// 4) Weekly review card on the Dashboard.
function ftWeeklyReview(){
  var el=document.getElementById('dash-weekly-review'); if(!el) return;
  try{
    var keys=dsMVDateKeysCalendarWeek(), tk=todayKey(), done=0, planned=0, proHit=0, proDays=0, proSum=0;
    var dayIdx={0:'sun',1:'mon',2:'tue',3:'wed',4:'thu',5:'fri',6:'sat'};
    keys.forEach(function(k){
      if(k>tk) return;
      var d=appData[k]||{}, sk=dayIdx[keyToDate(k).getDay()];
      if(sk==='mon'||sk==='tue'||sk==='thu'||sk==='fri') planned++;
      if(d.exercises&&d.exercises.some(function(e){ if(!e||!e.id) return false; var id=String(e.id); if(id.indexOf('sess_')!==0&&id.indexOf('sheet_')!==0) return false; if(e.type==='cardio'||e.type==='yoga') return false; return !!(e.sets||e.reps||e.done); })) done++;
      if(d.foods&&d.foods.length){ var p=d.foods.reduce(function(a,f){return a+(+f.protein||0);},0); proDays++; proSum+=p; if(p>=(GOALS.protein-PROTEIN_BAND)) proHit++; }
    });
    var up=0, upNames=[], upKinds={up:0,bandup:0,upvol:0};
    try{ strengthTrendData().forEach(function(x){ var c=x.cmp; if(c&&c.cur&&upKinds.hasOwnProperty(c.kind)&&keys.indexOf(c.cur.date)>=0){ up++; upKinds[c.kind]++; upNames.push({k:c.kind,t:x.name+(c.kind==='bandup'?' (heavier band)':c.kind==='upvol'?' (more volume)':' (more reps)')}); } }); }catch(e){ftCaught(e,'ftWeeklyReview');}
    var _ord={bandup:0,up:1,upvol:2}; upNames=upNames.sort(function(p,q){return _ord[p.k]-_ord[q.k];}).map(function(o){return o.t;});
    var upParts=[]; if(upKinds.up) upParts.push(upKinds.up+' more reps'); if(upKinds.bandup) upParts.push(upKinds.bandup+' heavier band'); if(upKinds.upvol) upParts.push(upKinds.upvol+' more volume');
    var low=[];
    try{ var v=dsMVWeek(keys); Object.keys(MUSCLE_LANDMARKS).forEach(function(m){ if(v[m]!=null&&v[m]<MUSCLE_LANDMARKS[m][0]) low.push(m); }); }catch(e){ftCaught(e,'ftWeeklyReview');}
    var isSun=(new Date().getDay()===0);
    var h='<div class="card-title">'+(isSun?'📋 Week in Review':'📋 This Week So Far')+'</div><div class="ft-wr">';
    h+='<div class="ft-wr-s"><b>'+done+'</b><span>workouts logged'+(planned?(done>planned?' · '+planned+' planned + '+(done-planned)+' extra':' (of '+planned+' lift days so far)'):'')+'</span></div>';
    h+='<div class="ft-wr-s"><b>'+up+'</b><span>lifts improved'+(upParts.length?' · '+upParts.join(' · '):'')+'</span></div>';
    h+='<div class="ft-wr-s"><b>'+(proDays?Math.round(proSum/proDays):'—')+'<small>g</small></b><span>avg protein · goal hit '+proHit+'/'+proDays+' days</span></div></div>';
    if(upNames.length) h+='<div class="ft-wr-n">▲ '+upNames.join(' · ')+'</div>';
    if(isSun&&low.length) h+='<div class="ft-wr-n" style="color:#fbbf24">Below minimum volume this week: '+low.join(', ')+'</div>';
    var li=ftLockInfo(); if(li) h+='<div class="ft-wr-n">🔒 Lock-in week '+li.week+' of '+li.total+' — keep the plan steady.</div>';
    el.innerHTML=h; el.style.display='';
  }catch(e){ ftCaught(e,'ftWeeklyReview'); el.style.display='none'; }
}
(function(){
  var orig=window.renderDash; if(typeof orig!=='function') return;
  var w=function(){ var r=orig.apply(this,arguments); try{ ftWeeklyReview(); }catch(e){ftCaught(e,'w');} return r; };
  w._ftWrapped=orig._ftWrapped; window.renderDash=w;
})();
try{ ftWeeklyReview(); }catch(e){ftCaught(e,'startup');}

// ── LAST-USED PING ──────────────────────────────────────────────────────
// Sends only a random install ID, the app build and a timestamp to the
// developer's tiny "last opened" endpoint. No workout, health or sheet data.
// Does nothing while USAGE_PING_URL is empty. Fire-and-forget; never blocks
// the app and fails silently when offline.
var USAGE_PING_URL = "https://script.google.com/macros/s/AKfycbyQEVBRw2_yuuq-WmdeN1emH4QLItDqCbtYwWtq5OA2E5dAH01n0N4EtKdK73tz1w0qEg/exec";
(function(){
  try{
    if(!USAGE_PING_URL) return;
    var MIN_GAP = 6*60*60*1000; // at most one ping per 6 hours
    function installId(){
      var id=store.get('ft_install_id');
      if(!id){
        id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID().replace(/-/g,'').slice(0,12):Math.random().toString(36).slice(2,14);
        store.set('ft_install_id',id);
      }
      return id;
    }
    function ping(){
      try{
        if(navigator.onLine===false) return;
        var last=+store.get('ft_last_ping')||0, now=Date.now();
        if(now-last<MIN_GAP) return;
        var q='?id='+encodeURIComponent(installId())+'&build='+encodeURIComponent(String(APP_BUILD).split(' ')[0])+'&t='+now;
        fetch(USAGE_PING_URL+q,{method:'GET',mode:'no-cors',keepalive:true}).then(function(){ store.set('ft_last_ping',String(now)); }).catch(function(){});
      }catch(e){ftCaught(e,'ping');}
    }
    // Show this install's ID in Settings so it can be matched to a row in the usage sheet.
    try{ var idEl=document.getElementById('ft-install-id'); if(idEl) idEl.textContent=installId(); }catch(e){ftCaught(e,'startup');}
    try{ ftRenderErrLog(); }catch(e){ftCaught(e,'startup');}
    setTimeout(ping,3000);
    document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible') ping(); });
  }catch(e){ftCaught(e,'startup');}
})();

/* ── v320: Exercise Libraries (Info tab) — thumbnail of the side-by-side setup diagram + name, for
   movements that use the DOOR ANCHOR only. One section for compounds, one for isolation. Built from
   DS_SETUPPICS, so a new anchored diagram shows up here automatically. ── */
var XL_CFG={
  comp:{sec:'exlib',root:'xl-root',groups:['Push','Pull','Squat & lunge','Hinge & hips'],
    pick:function(n){ return !/straight-arm/i.test(n) && dsIsCompound({name:n,slot:''}); },
    group:function(n){
      if(/press|push-?up/i.test(n)) return 'Push';
      if(/\brow|pulldown/i.test(n)) return 'Pull';
      if(/squat|lunge/i.test(n)) return 'Squat & lunge';
      return 'Hinge & hips'; },
    intro:'Compound movements that use the door anchor'},
  iso:{sec:'exlib-iso',root:'xli-root',groups:['Chest','Shoulders & back','Arms','Legs','Core'],
    pick:function(n){ return /straight-arm/i.test(n) || !dsIsCompound({name:n,slot:''}); },
    group:function(n){
      if(/pallof|crunch/i.test(n)) return 'Core';
      if(/rear delt|face pull|lateral raise|straight-arm/i.test(n)) return 'Shoulders & back';
      if(/fly/i.test(n)) return 'Chest';
      if(/leg (curl|extension)|hamstring/i.test(n)) return 'Legs';
      return 'Arms'; },
    intro:'Isolation movements that use the door anchor'}
};
var XL_ST={};   // per-kind state: {list, open, q}
function xlPic(name,thumb){
  DS_PIC_THUMB=!!thumb;
  try{ DS_PIC_NAME=name; return DS_SETUPPICS[name](); }catch(e){ ftCaught(e,'xlPic'); return ''; }
  finally{ DS_PIC_THUMB=false; }
}
function xlEsc(t){ return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function xlUsesAnchor(n){ return /anchor|door/i.test((xlPic(n,false).match(/>([^<]+)</g)||[]).join(' ')); }
function xlBuild(kind){
  var C=XL_CFG[kind], out=[], seen=[];
  Object.keys(DS_SETUPPICS||{}).forEach(function(n){
    var fn=DS_SETUPPICS[n]; if(seen.indexOf(fn)>=0) return;   // alias of a diagram already listed
    var ok=false; try{ ok=C.pick(n) && xlUsesAnchor(n); }catch(e){ftCaught(e,'xlBuild');}
    if(ok){ seen.push(fn); out.push({name:n,group:C.group(n)}); }
  });
  out.sort(function(a,b){ return C.groups.indexOf(a.group)-C.groups.indexOf(b.group) || (a.name<b.name?-1:1); });
  XL_ST[kind]={list:out,open:null,q:''};
}
function xlToggle(kind,i){ var S=XL_ST[kind]; S.open=(S.open===i?null:i); xlRenderGrid(kind); }
function xlSearch(kind,v){ var S=XL_ST[kind]; S.q=(v||'').toLowerCase().trim(); S.open=null; xlRenderGrid(kind); }
function xlRenderGrid(kind){
  var C=XL_CFG[kind], S=XL_ST[kind], g=document.getElementById(C.root+'-grid'); if(!g) return;
  var h='', shown=0;
  C.groups.forEach(function(grp){
    var cards='';
    S.list.forEach(function(it,i){
      if(it.group!==grp) return;
      if(S.q && it.name.toLowerCase().indexOf(S.q)<0) return;
      shown++;
      var open=(S.open===i);
      cards+='<button type="button" class="xl-card'+(open?' xl-on':'')+'" onclick="xlToggle(\''+kind+'\','+i+')" aria-expanded="'+open+'">'+
        '<span class="xl-pic">'+xlPic(it.name,true)+'</span><span class="xl-name">'+xlEsc(it.name)+'</span></button>';
      if(open) cards+='<div class="xl-full">'+xlPic(it.name,false)+'</div>';
    });
    if(cards) h+='<div class="xl-grp">'+grp+'</div><div class="xl-grid">'+cards+'</div>';
  });
  if(!shown) h='<div class="xl-empty">Nothing matches that search.</div>';
  g.innerHTML=h;
}
function xlRender(kind){
  var C=XL_CFG[kind], root=document.getElementById(C.root); if(!root) return;
  xlBuild(kind); var S=XL_ST[kind];
  root.innerHTML='<div class="ig-intro">'+C.intro+' ('+S.list.length+'). Tap one for the full start/finish diagram and setup notes.</div>'+
    '<input type="search" class="xl-search" placeholder="Search exercises" oninput="xlSearch(\''+kind+'\',this.value)" autocomplete="off">'+
    '<div id="'+C.root+'-grid"></div>';
  xlRenderGrid(kind);
}
function xlInit(){
  Object.keys(XL_CFG).forEach(function(kind){
    var d=document.querySelector('details[data-sec="'+XL_CFG[kind].sec+'"]'); if(!d||d._xlBound) return;
    d._xlBound=true;
    var go=function(){ if(d.open && !d._xlDone){ d._xlDone=true; try{ xlRender(kind); }catch(e){ftCaught(e,'go');} } };
    d.addEventListener('toggle',go); go();
  });
}
try{ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ try{xlInit();}catch(e){ftCaught(e,'startup');} }); else xlInit(); }catch(e){ftCaught(e,'startup');}

/* v395 Stretch-load tips: bands are weakest in the stretched position, so each card
   shows how to keep tension there. [setup, every rep, last set]. Keyed by exercise name. */
var DS_LOADTIPS=(function(){
  var curl=['Step back until the band is taut with your arm fully straight','1 sec pause at the bottom, arm straight','Then 5–8 bottom-half partials'];
  var pull=['Kneel far enough back that the band is taut with arms fully overhead','2 sec pause at the top stretch','Then 5–8 top-half partials'];
  var press=['Anchor behind you at chest height — step forward until taut with hands at your chest','1 sec pause at the chest','Then 5–8 partials in the first half of the press'];
  var lat=['Stand on the band so it’s already taut with your hand at your hip','1 sec pause just off the hip','Then 5–8 bottom-half partials'];
  var ohtri=['Anchor low behind you — band taut with elbows fully bent','1 sec pause in the deep bend','Then 5–8 partials in the bent half'];
  var hinge=['Choke up on the band so it’s taut at the bottom of the hinge','1 sec pause at the bottom, hamstrings long','Then 5–8 bottom-half partials (only if pain-free)'];
  var legcurl=['Set the band so it’s taut with your leg straight','1 sec pause with the leg straight','Then 5–8 partials near straight (only if pain-free)'];
  var wrist=['Band taut at the full stretch','1 sec pause at the bottom','Then partials in the lower half'];
  var t={
    'Banded Push-ups':['Bodyweight already loads the bottom — go chest to floor','1 sec pause at the bottom','Then 5–8 bottom-half partials'],
    'Bent-Over Row':['Stand on the band wide (or choke it) so it’s taut with arms hanging','1 sec hang at the bottom, shoulders long','Then 5–8 bottom-half partials'],
    'Overhand Pulldown':pull,'Underhand Pulldown':pull,'Deep-Stretch Pulldown':pull,'Kneeling Wide-Grip Pulldown':pull,
    'Overhead Press':['Stand on more band so it’s taut at shoulder height','1 sec pause at the shoulders','Then partials in the bottom half'],
    'Rear Delts / Face Pull':['Light LOOP band (yellow/orange) through a high anchor, one hand in each side of the loop — the band also resists your hands spreading. Step back until taut with arms long','Pull to your face, then spread hands wide and rotate back (knuckles up, double-biceps pose) · squeeze shoulder blades 1 sec','Then partials in the first half'],
    'Lateral Raise':lat,
    'Bicep Curl':curl,'Bayesian Curl':curl,'Hammer Curl':curl,'Spider Curl':curl,'Ball Preacher Curl':curl,
    'Triceps Pushdown':['Loop band (yellow to start) on a high anchor — choke up until it pulls hard with elbows bent, forearms just above parallel. Tune tension by grip height before jumping bands','Elbows pinned · 1 sec pause at the top · full lockout and squeeze at the bottom','Then partials in the top half'],
    'Standing Band Fly (stretch-biased)':['Anchor just under armpit height so the band clears your arms · step out until taut with arms wide','Slight fixed elbow bend — never press · 1 sec in the stretch · stop ~¾ in if tension fades','Then 5–8 partials in the wide half'],
    'Behind-Back Lateral Raise':['Low anchor on your free side, band behind your back · step away at an angle until taut with your hand just behind your hip','1 sec in the stretch · elbow leads, slightly forward · never let it snap you back','Then 5–8 bottom-half partials · start light, stop if the front of the shoulder pinches'],
    'Bent-Over Reach-Across Rear Delt Fly':['Low anchor on your free side · hinge flat and step away until the band pulls your hand across under your chest','1 sec in the reach · fly out and back, elbow leading, no shrug','Then 5–8 partials in the stretched half · more stretch: step farther or choke up'],
    'Single-Arm Band Fly':['Anchor at chest height OUT TO YOUR SIDE, never behind you · step away until taut, arm wide','Sweep past mid-chest, squeeze 1 sec · fixed elbow bend','Then 5–8 partials in the wide half'],
    'Banded Incline Skull Crusher':ohtri,'Banded Overhead Triceps Extension':ohtri,
    'Incline Close-Grip Press':press,'Standing Band Chest Press':press,
    'High-to-Low Band Press':['Step forward until taut with hands at upper chest, elbows back','1 sec pause in the stretch, elbows back','Then 5–8 partials in the first half of the press'],
    'Low-to-High Band Fly':['Step forward until taut with hands low by your hips','1 sec pause low and wide','Then 5–8 partials in the bottom half'],
    'Chest — Pull-Apart / Fly':['Anchor behind you — step forward until taut with arms wide','1–2 sec pause in the wide stretch','Then 5–8 partials in the wide half'],
    'Banded Squat':['Band tension fades at the bottom — control the descent','2 sec pause at the bottom, or 1.5 reps','Partials only if knees feel good'],
    'Banded Bulgarian Split Squat':['Bodyweight loads the bottom — sink deep','1 sec pause at the bottom','Partials only if knees feel good'],
    'Banded Leg Extension':['Lean back onto your elbows or lie flat — hips open','Set the band so it’s taut with the knee fully bent','1 sec pause at the bottom; partials only if knees feel good'],
    'Banded Hip Thrust':['Move farther from the anchor so it’s taut with hips low','1 sec pause at the bottom','Then bottom-half partials (only if pain-free)'],
    'Lying Band Leg Curl':legcurl,'Seated Band Leg Curl':legcurl,
    'Romanian Deadlift (Bilateral)':hinge,'Banded Good Morning':hinge,
    'Standing Calf Raise':['Full heel drop at the bottom','2 sec pause in the stretch','Then bottom-half partials'],
    'Elbow — Band Wrist Curl':wrist,'Wrist Curls — Underhand + Overhand':wrist,'Forearm — Band Wrist Extension':wrist,'Forearm Curls — Underhand + Overhand':curl
  };
  return t;
})();
function dsLoadTipHtml(name,inner){
  var t=DS_LOADTIPS[name]; if(!t) return '';
  return '<div class="'+(inner?'ds-lt-in':'ds-loadtip')+'">'+(inner?'':'<div class="ds-lt-h">💪 Load the stretch</div>')
    +'<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Setup</b> '+t[0]+'</div>'
    +'<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Each rep</b> '+t[1]+'</div>'
    +'<div class="ds-lt-r" style="font-size:14px;line-height:1.45;color:#f0f0f0;margin-top:3px"><b style="color:#fdba74;margin-right:4px">Last set</b> '+t[2]+'</div></div>';
}

/* v396 Guided pacer: full-screen overlay that runs countdown → paced reps → log effort → rest,
   for every remaining set of the exercise. Replaces the old small pacer bar. */
var dsGP={id:null,on:false,t:null,paused:false,state:'',target:10,rep:0,side:null,lock:null};
function dsGPRestSecs(item){
  var rx=String(item.rx||''), m=rx.match(/(\d+(?:\.\d+)?)\s*min/i), s=rx.match(/(\d+)\s*s(?:ec)?\b/i);
  /* v514: compounds (press/row/pulldown/squat…) get at least 2.5 min so later sets keep their reps;
     isolation keeps the rx rest (60–90 s). */
  var base = m ? Math.round(parseFloat(m[1])*60) : s ? +s[1] : (typeof DS_REST_SECS!=='undefined'?DS_REST_SECS:60);
  /* v552: sets are taken to failure, so isolation gets at least 90 s and curls 2 min. */
  if(dsIsCompound(item)) return Math.max(base,150);
  if(/curl/i.test(String(item.name||'')+' '+String(item.slot||''))&&!/leg curl|wrist|crunch/i.test(String(item.name||''))) return Math.max(base,120);
  return Math.max(base,90);
}
function dsGPTopReps(item){ var m=String(item.rx||'').match(/[×x]\s*(\d+)(?:\s*[–-]\s*(\d+))?/); return m?+(m[2]||m[1]):10; }
/* v400 open-ended sets: every set targets the TOP of the rx rep range (e.g. 3×10–15 → 15),
   and the target is a floor, not a cap — the pacer keeps counting past it until you tap
   Done, so each set lands near failure and real reps get logged (15/13/12 is normal).
   Single-number rx (3×12) uses the last logged reps or that number. */
function dsGPRamp(item,setIdx,total){
  var m=String(item.rx||'').match(/[×x]\s*(\d+)\s*[–-]\s*(\d+)/); if(!m) return null;
  var lo=+m[1], hi=+m[2]; if(hi<=lo) return null;
  return hi;
}
function dsGPCtx(){ var raw=dsRawItem(dsGP.id); var item=dsViewOf(raw); var st=dsItemState(dsGP.id); return {raw:raw,item:item,st:st,uni:dsIsUnilateral(item),total:(item.sets||raw.sets||3)}; }
function dsGPEl(){ var o=document.getElementById('ds-gp'); if(!o){ o=document.createElement('div'); o.id='ds-gp'; document.body.appendChild(o); } return o; }
function dsGPClear(){ if(dsGP.t){clearTimeout(dsGP.t);dsGP.t=null;} }
function dsGPLeft(id){ var raw=dsRawItem(id); if(!raw) return 0; var it=dsViewOf(raw); return (it.sets||raw.sets||3)-dsItemState(id).sets.length; }
function dsGPUse(id){ var raw=dsRawItem(id), it=dsViewOf(raw), st=dsItemState(id); dsGP.id=id; dsGP.spec=it.tempo||raw.tempo||''; var tot=(it.sets||raw.sets||3); dsGP.target=dsGPRamp(it,st.sets.length,tot)||(dsIsUnilateral(it)?st._repsL:st._reps)||dsGPTopReps(it); if(DS_POWER_SET[String(id).replace(/^L:/,'').replace(/::.*$/,'')]&&st.sets.length===0) dsGP.target=8; }
function dsGPNext(){ var q=dsGP.queue, i=q.indexOf(dsGP.id); for(var k=1;k<=q.length;k++){ var id=q[(i+k)%q.length]; if(dsGPLeft(id)>0) return id; } return null; }
function dsTempoStart(id,spec,mates){
  dsTempoStop(); dsGP.on=true; dsGP.paused=false;
  dsGP.queue=[id].concat(String(mates||'').split(',').filter(function(x){return x&&dsRawItem(x);}));
  dsGP.loggedAny=false;
  if(dsGPLeft(id)<=0){ var nx=dsGPNext(); if(nx) id=nx; }
  dsGPUse(id); var c=dsGPCtx();
  dsTPBeep(660,80,0.01);
  try{ if(navigator.wakeLock)navigator.wakeLock.request('screen').then(function(l){dsGP.lock=l;}).catch(function(){}); }catch(e){}
  if(c.st.sets.length>=c.total) { dsGPDone(); return; }
  dsGPSetup();
}
function dsTempoStop(){ dsGP.on=false; dsGPClear(); var o=document.getElementById('ds-gp'); if(o)o.style.display='none'; try{ if(dsGP.lock){dsGP.lock.release();dsGP.lock=null;} }catch(e){} }
/* v553 (Dec 7 2026): power set. The first set of the standing band chest press (upper days) and the
   Spanish squat (lower days) is done fast: lighter band or step closer, 6–8 explosive reps, stop
   when speed drops (not at failure). Label + cue only; set counts unchanged. */
var DS_POWER_SET={'mon-standbandpress':1,'tue-spanish':1};
// v554: warm-up reminder on set 1 of the day's first compound (not logged).
var DS_WARMUP_NOTE={'mon-inclinepress':'\ud83d\udd25 Warm-up first: 10\u201312 easy reps, lighter band or step closer \u00b7 rest 60 s \u00b7 don\u2019t log it','tue-spanish':'\ud83d\udd25 Warm-up first: 8\u201310 slow bodyweight squats, no band \u00b7 rest 60 s \u00b7 don\u2019t log it'};
function dsGPWarmNote(c){ var b=String(dsGP.id||'').replace(/^L:/,'').replace(/::.*$/,''); return (c.st.sets.length===0&&DS_WARMUP_NOTE[b])?'<div class="gp-sub" style="color:#ff9f6b;font-weight:600">'+DS_WARMUP_NOTE[b]+'</div>':''; }
function dsGPIsPower(c){ var b=String(dsGP.id||'').replace(/^L:/,'').replace(/::.*$/,''); return !!DS_POWER_SET[b] && c.st.sets.length===0; }
function dsGPHead(c,extra){ if(dsGPIsPower(c)) extra=(extra||'')+' \u00b7 <b style="color:#f5c26b">\u26a1 Power set</b>'; return '<button class="gp-x" onclick="event.stopPropagation();dsTempoStop()">\u2715</button><div class="gp-name">'+c.item.name+'</div><div class="gp-set">Set '+Math.min(c.st.sets.length+1,c.total)+' of '+c.total+(dsGP.side?' \u00b7 '+dsGP.side+' side':'')+(extra||'')+'</div>'; }
function dsGPAdj(d){ dsGP.target=Math.max(1,Math.min(60,dsGP.target+d)); var n=document.getElementById('gp-tgt'); if(n)n.textContent=dsGP.target; }
function dsGPSetup(){
  var c=dsGPCtx(), o=dsGPEl(); dsGP.state='setup'; dsGP.side=c.uni?'Left':null; o.onclick=null;
  o.innerHTML=dsGPHead(c)+dsGPWarmNote(c)+'<div class="gp-lbl">Reps this set</div><div class="gp-adj"><button onclick="dsGPAdj(-1)">\u2212</button><div class="gp-big" id="gp-tgt">'+dsGP.target+'</div><button onclick="dsGPAdj(1)">+</button></div>'
    +(dsGPIsPower(c)?'<div class="gp-sub" style="color:#f5c26b">Lighter band or step closer \u00b7 6\u20138 reps \u00b7 push out as FAST as you can, 2\u20133 s back \u00b7 stop when speed drops, not at failure</div>':'<div class="gp-sub">'+dsTempoText(dsTempoParse(dsGP.spec))+' \u00b7 rest '+dsGPRestSecs(c.item)+'s</div>')+'<button class="gp-go" onclick="dsGPCount()">\u25b6 Start</button>';
  o.style.display='flex';
}
function dsGPCount(){
  var c=dsGPCtx(), o=dsGPEl(); dsGPClear(); dsGP.state='count'; var left=3; dsTPBeep(660,80,0.01);
  o.innerHTML=dsGPHead(c)+'<div class="gp-phase" style="color:#9fd3c7">GET SET</div><div class="gp-huge" id="gp-n">3</div><div class="gp-sub">'+dsGP.target+' reps'+(dsGP.side?' \u00b7 '+dsGP.side:'')+'</div>';
  o.onclick=null;
  (function tick(){ if(!dsGP.on)return; if(left<=0){ dsGPReps(); return; } document.getElementById('gp-n').textContent=left; dsTPBeep(520,90); left--; dsGP.t=setTimeout(tick,1000); })();
}
// Squats, push-ups, hinges and lunges start at the top, so each rep opens with the slow lowering.
// Everything else (band curls, presses, flies, rows, bridges) starts in the stretch and opens with the work.
function dsGPLowerFirst(name){ return /squat|push-?up|deadlift|\brdl\b|hinge|good morning|lunge|step-?down|\bdip/i.test(String(name||'')) && !/thrust|bridge/i.test(String(name||'')); }
function dsGPReps(){
  var c=dsGPCtx(), o=dsGPEl(), tp=dsTempoParse(dsGP.spec); dsGP.state='reps'; dsGP.rep=0; dsGP.paused=false;
  var _ecc=dsGPLowerFirst(c.item.name||c.raw.name);
  var phases=_ecc
    ? [['LOWER SLOW',tp.down,'#9fd3c7',440],['BOTTOM',tp.pause,'#f5c26b',330],['DRIVE UP',Math.max(1,tp.up),'#7cd67c',880],['SQUEEZE',tp.sq,'#c49bff',1100]]
    : [['WORK',Math.max(1,tp.up),'#7cd67c',880],['SQUEEZE',tp.sq,'#c49bff',1100],['SLOW BACK',tp.down,'#9fd3c7',440],['STRETCH',tp.pause,'#f5c26b',330]];
  phases=phases.filter(function(p){return p[1]>0;});
  o.innerHTML=dsGPHead(c)+'<div class="gp-rep"><span id="gp-rep">1</span><small> / '+dsGP.target+'</small></div><div class="gp-phase" id="gp-ph"></div><div class="gp-huge gp-sec" id="gp-n"></div><div class="gp-sub" id="gp-hint">Tap anywhere to stop the set</div><button class="gp-end" onclick="event.stopPropagation();dsGPEnd()">Stop set</button><button class="gp-end" id="gp-pause" style="opacity:.75" onclick="event.stopPropagation();dsGPTogglePause()">Pause</button>';
  o.onclick=function(){ if(dsGP.paused){ dsGPTogglePause(); return; } dsTPVib([80]); dsGPEnd(); };
  var pi=-1, left=0;
  (function tick(){
    if(!dsGP.on||dsGP.state!=='reps')return;
    if(dsGP.paused){ dsGP.t=setTimeout(tick,250); return; }
    if(left<=0){ pi++; if(pi>=phases.length){ pi=0; } if(pi===0){ dsGP.rep++; if(dsGP.rep>60){ dsGPEnd(); return; } if(dsGP.rep===dsGP.target+1){ dsTPBeep(1200,350); dsTPVib([200,80,200]); var hh=document.getElementById('gp-hint'); if(hh)hh.textContent='\u2705 Target hit \u2014 keep going until a clean rep won\u2019t happen, then tap anywhere'; var eb=document.querySelector('#ds-gp .gp-end'); if(eb)eb.textContent='Stop set'; } document.getElementById('gp-rep').textContent=dsGP.rep; }
      left=phases[pi][1]; var ph=document.getElementById('gp-ph'); ph.textContent=phases[pi][0]; ph.style.color=phases[pi][2]; o.style.setProperty('--gp-c',phases[pi][2]); dsTPBeep(phases[pi][3],180); dsTPVib(pi===0?[120]:[60]); }
    else dsTPBeep(phases[pi][3],40,0.06);
    document.getElementById('gp-n').textContent=left; left--; dsGP.t=setTimeout(tick,1000);
  })();
}
function dsGPTogglePause(){ var o=dsGPEl(); dsGP.paused=!dsGP.paused; var h=document.getElementById('gp-hint'); if(h)h.textContent=dsGP.paused?'\u23f8 Paused \u2014 tap anywhere to resume':'Tap anywhere to stop the set'; var b=document.getElementById('gp-pause'); if(b)b.textContent=dsGP.paused?'Resume':'Pause'; o.classList.toggle('gp-paused',dsGP.paused); }
function dsGPEnd(fixed){
  dsGPClear(); var c=dsGPCtx(), o=dsGPEl(); o.onclick=null; o.classList.remove('gp-paused');
  var done=(fixed!=null)?fixed:Math.max(0,dsGP.rep-1);
  dsGP.done=Math.max(1,done); dsGP.state='end';
  if(c.uni&&dsGP.side==='Left'){ dsGP.doneL=dsGP.done; dsGP.side='Right'; dsGPSwitch(); return; }
  var last=(c.st.sets.length+1>=c.total), tip=(typeof DS_LOADTIPS!=='undefined')&&(DS_LOADTIPS[c.item.name]||DS_LOADTIPS[c.raw.name]);
  o.innerHTML=dsGPHead(c)+'<div class="gp-lbl">Reps done</div><div class="gp-adj"><button onclick="dsGPDoneAdj(-1)">\u2212</button><div class="gp-big" id="gp-done">'+dsGP.done+'</div><button onclick="dsGPDoneAdj(1)">+</button></div>'
    +(tip?'<button class="gp-part'+(last?' gp-part-hot':'')+'" onclick="dsGPPartials()">\u2795 Partials (stretch half)</button>':'')
    +'<div class="gp-lbl" style="margin-top:6px">How hard was it? (logs the set)</div>'
    +'<div class="gp-rir gp-eff">'+DS_EFFORT_TAGS.map(function(t){ return '<button title="'+t.tip+'" onclick="dsGPLog('+t.rir+')">'+t.label+'</button>'; }).join('')+'</div>'
    +'<div class="gp-rir"><button class="gp-skip" onclick="dsGPLog(null)">Log without effort</button></div>';
}
function dsGPSwitch(){ var c=dsGPCtx(), o=dsGPEl(), left=8;
  o.innerHTML=dsGPHead(c)+'<div class="gp-phase" style="color:#f5c26b">SWITCH SIDES</div><div class="gp-huge" id="gp-n">8</div><button class="gp-go" onclick="dsGPCount()">Ready</button>';
  (function tick(){ if(!dsGP.on||dsGP.state!=='end')return; if(left<=0){ dsGPCount(); return; } var n=document.getElementById('gp-n'); if(n)n.textContent=left; left--; dsGP.t=setTimeout(tick,1000); })();
}
function dsGPDoneAdj(d){ dsGP.done=Math.max(0,Math.min(60,dsGP.done+d)); var n=document.getElementById('gp-done'); if(n)n.textContent=dsGP.done; }
function dsGPPartials(){ var c=dsGPCtx(), o=dsGPEl(), n=0; dsGPClear();
  o.innerHTML=dsGPHead(c)+'<div class="gp-phase" style="color:#fb923c">PARTIALS</div><div class="gp-rep"><span id="gp-rep">0</span><small> / 8</small></div><div class="gp-sub">Short reps in the stretched half</div><button class="gp-end" onclick="dsGPEndPartials()">Done</button>';
  (function tick(){ if(!dsGP.on)return; if(n>=8){ dsTPBeep(1200,300); dsGPEndPartials(); return; } n++; var r=document.getElementById('gp-rep'); if(r)r.textContent=n; dsTPBeep(n%2?700:500,120); dsGP.t=setTimeout(tick,1500); })();
}
function dsGPEndPartials(){ dsGPEnd(dsGP.done); var p=document.querySelector('#ds-gp .gp-part'); if(p)p.remove(); }
function dsGPLog(rir){
  var c=dsGPCtx(), st=c.st;
  if(c.uni){ st._repsL=dsGP.doneL||dsGP.done; st._repsR=dsGP.done; } else st._reps=dsGP.done;
  st._rir=(rir==null?null:rir); dsGP.noRest=true; // v546: effort tag from Guided Sets
  try{ dsLogSet(dsGP.id); }finally{ dsGP.noRest=false; }
  st._rir=null; dsSaveUI();
  var c2=dsGPCtx(), prev=dsGP.id; dsGP.target=dsGPRamp(c2.item,c2.st.sets.length,c2.total)||(c2.uni?c2.st._repsL:c2.st._reps)||dsGP.target;
  var nx=dsGPNext(); if(!nx){ dsGPDone(); return; }
  if(nx!==prev){ dsGPUse(nx); dsGPRest(60); } else dsGPRest(dsGPRestSecs(c2.item));
}
function dsGPRest(secs){
  var c=dsGPCtx(), o=dsGPEl(); dsGPClear(); dsGP.state='rest'; dsGP.left=secs; dsGP.side=c.uni?'Left':null;
  o.innerHTML=dsGPHead(c,' next')+'<div class="gp-phase" style="color:#7dd3fc">REST</div><div class="gp-huge" id="gp-n">'+secs+'</div>'
    +(c.st._autoNote?'<div class="gp-sub">'+c.st._autoNote+'</div>':'')
    +'<div class="gp-lbl">Next set reps</div><div class="gp-adj"><button onclick="dsGPAdj(-1)">\u2212</button><div class="gp-big" id="gp-tgt">'+dsGP.target+'</div><button onclick="dsGPAdj(1)">+</button></div>'
    +'<div class="gp-row"><button onclick="dsGP.left+=30">+30s</button><button onclick="dsGP.left=0">Skip rest</button></div>';
  (function tick(){ if(!dsGP.on||dsGP.state!=='rest')return; if(dsGP.left<=0){ dsTPBeep(990,250); dsTPVib([150,80,150]); dsGPCount(); return; } if(dsGP.left<=3)dsTPBeep(600,80); var n=document.getElementById('gp-n'); if(n)n.textContent=dsGP.left; dsGP.left--; dsGP.t=setTimeout(tick,1000); })();
}
function dsGPDone(){ var c=dsGPCtx(), o=dsGPEl(); dsGPClear(); dsGP.state='done'; dsGP.side=null; o.onclick=null;
  var names=(dsGP.queue||[dsGP.id]).map(function(id){ var r=dsRawItem(id); return dsViewOf(r).name+' \u00b7 '+dsItemState(id).sets.length+' sets'; }).join('<br>');
  o.innerHTML='<button class="gp-x" onclick="dsTempoStop()">\u2715</button><div class="gp-phase" style="color:#7cd67c">ALL SETS DONE \u2713</div><div class="gp-sub">'+names+'</div><button class="gp-go" onclick="dsTempoStop()">Close</button>';
  o.style.display='flex'; dsTPBeep(880,150); setTimeout(function(){dsTPBeep(1320,250);},180);
}

/* ── v464: remaining exercises redrawn in the two-panel setup style (orange working limb, drawn props,
   labels beside the part, arrow between panels). Aliases reuse a figure where the setup is the same. ── */
(function(){
  var P=DS_SETUPPICS;
  function wallR(){ return [{t:'rect',x:172,y:30,w:8,h:222,rx:2}]; }
  function wallL(x){ return [{t:'rect',x:x,y:30,w:8,h:222,rx:2}]; }
  P['Chair Squat']=function(){
    var ch={props:[{t:'rect',x:24,y:118,w:6,h:134,rx:2},{t:'rect',x:24,y:178,w:48,h:8,rx:2}],lines:[[68,186,68,252]]};
    return dsPic2(
      dsMk(ch,{title:'Top (standing)',arrow:true,arrowLabel:'Sit back',head:[106,60],torso:[[106,76],[106,138]],
        work:[[[106,138],[108,192],[106,246],[123,246]]],arm:[[106,88],[130,102],[152,102]],labels:[[130,214,'Whole foot']]}),
      dsMk(ch,{title:'Bottom (light touch)',head:[108,96],torso:[[72,172],[100,112]],
        work:[[[72,172],[120,186],[106,246],[123,246]]],arm:[[100,122],[128,126],[152,122]],labels:[[120,150,'Light touch only']]}),
      ['Chair behind you, feet hip-width, toes slightly out','Hips back · 2–3 sec down to a light touch · stand tall']); };
  P['Wall Push-up']=function(){
    var w={props:wallR()};
    return dsPic2(
      dsMk(w,{title:'Start (arms straight)',arrow:true,arrowLabel:'Lower',head:[128,96],torso:[[120,110],[86,178]],legs:[[86,178],[56,246],[44,246]],
        work:[[[120,110],[146,113],[170,116]]],hand:[170,116],labels:[[8,120,'Body in one'],[8,134,'straight line']]}),
      dsMk(w,{title:'In (chest to wall)',head:[148,94],torso:[[140,108],[100,176]],legs:[[100,176],[56,246],[44,246]],
        work:[[[140,108],[152,138],[170,116]]],hand:[170,116],elbow:[152,138],labels:[[8,120,'Feet stay put']]}),
      ['Hands on the wall at chest height, feet back','Lean in, chest to the wall · press away']); };
  P['Knee Push-up']=function(){ return dsPic2(
      {title:'Top (arms straight)',arrow:true,arrowLabel:'Lower',head:[146,166],torso:[[130,176],[70,214]],legs:[[70,214],[40,246],[12,240]],
        work:[[[130,176],[131,211],[132,246]]],hand:[132,246],labels:[[8,140,'Knees to head,'],[8,154,'one straight line']]},
      {title:'Bottom (chest low)',head:[150,224],torso:[[134,230],[84,238]],legs:[[84,238],[40,246],[12,240]],
        work:[[[134,230],[112,238],[132,246]]],hand:[132,246],elbow:[112,238],labels:[[8,170,'Elbows about 45°']]},
      ['Knees down, hands under the shoulders','Chest to the floor · full range beats more reps']); };
  P['High-Anchor Band Fly']=function(){
    var f=dsMk(DS_FRONT,{tags:[[8,268,'High anchor behind you']]});
    return dsPic2(
      dsMk(f,{title:'Open (arms wide)',arrow:true,arrowLabel:'Fly',anchor:[14,30],work:[[[95,88],[62,84],[32,76]],[[95,88],[128,84],[158,76]]],hand:[32,76],band:[[14,34],[32,76]],band2:[[176,34],[158,76]]}),
      dsMk(f,{title:'Hands meet low',anchor:[14,30],work:[[[95,88],[82,116],[92,140]],[[95,88],[108,116],[98,140]]],hand:[95,140],band:[[14,34],[92,140]],band2:[[176,34],[98,140]],bw:4,labels:[[120,170,'Squeeze']]}),
      ['Face away from a high anchor, arms open wide','Sweep down and together · 1–2 sec squeeze · slow return']); };
  P['Seated Under-Seat Press']=function(){
    var s={head:[90,94],torso:[[90,180],[90,110]],legs:[[90,180],[138,182],[140,246],[156,246]],
      props:[{t:'rect',x:50,y:186,w:70,h:8,rx:2}],lines:[[56,194,56,252],[114,194,114,252]],tags:[[8,268,'Band under the seat']]};
    return dsPic2(
      dsMk(s,{title:'Start (at shoulders)',arrow:true,arrowLabel:'Press',work:[[[92,118],[112,138],[110,110]]],hand:[110,110],elbow:[112,138],band:[[88,190],[110,112]]}),
      dsMk(s,{title:'Top (locked out)',work:[[[92,118],[100,84],[96,50]]],hand:[96,50],elbow:[100,84],band:[[88,190],[96,52]],bw:4,labels:[[120,90,'Ribs down']]}),
      ['Sit on the band, handles at shoulder height','Press straight up · 3 sec back to the shoulders']); };
  function wallCurl(notes){
    var w={props:wallL(70),head:[92,60],torso:[[92,76],[92,146]],legs:[[92,146],[96,200],[100,246],[117,246]],elbow:[92,138],tags:[[8,268,'Band under both feet']]};
    return dsPic2(
      dsMk(w,{title:'Bottom (arms long)',arrow:true,arrowLabel:'Curl',work:[[[94,86],[92,138],[100,186]]],hand:[100,186],band:[[100,190],[106,248]],labels:[[4,126,'Back and'],[4,140,'elbows on'],[4,154,'the wall']]}),
      dsMk(w,{title:'Top (squeeze)',work:[[[94,86],[92,138],[118,100]]],hand:[118,100],band:[[118,104],[106,248]],bw:4,labels:[[4,126,'Elbows'],[4,140,'stay put'],[126,96,'Squeeze']]}),
      notes); }
  P['Wall Curl (strict)']=function(){ return wallCurl(['Back and elbows pinned to the wall, band under your feet','Curl up · hold 2 sec at the top · lower under control']); };
  P['Wall-Braced Curl (short head)']=function(){ return wallCurl(['Upper arm braced on the wall so the elbow cannot drift','Curl slowly, pinkies up at the top · stop at any elbow ache']); };
  function clam(){
    var c={head:[24,226],torso:[[40,236],[110,238]],legs:[[110,240],[150,246],[176,242]],arm:[[46,236],[40,216],[30,214]],tags:[[8,268,'Band above knees (optional)']]};
    return dsPic2(
      dsMk(c,{title:'Closed (knees together)',arrow:true,arrowLabel:'Open',work:[[[110,236],[148,238],[176,236]]],band:[[148,240],[150,246]],labels:[[30,180,'Hips stacked']]}),
      dsMk(c,{title:'Open (top knee up)',work:[[[110,236],[150,204],[176,236]]],band:[[150,206],[150,246]],bw:4,labels:[[30,180,'Feet stay together'],[30,194,'pelvis doesn’t roll']]}),
      ['Lie on your side, knees bent, hips stacked','Open the top knee · 1 sec pause · slow close']); }
  P['Side-Lying Clamshell']=clam; P['Clamshells']=clam;
  P['Seated Banded Calf Raise']=function(){
    var s={head:[60,94],torso:[[60,180],[60,110]],arm:[[60,120],[90,150],[116,174]],props:[{t:'rect',x:20,y:186,w:74,h:8,rx:2}],lines:[[26,194,26,252],[88,194,88,252]],tags:[[8,268,'Band over knees, under feet']]};
    return dsPic2(
      dsMk(s,{title:'Bottom (heels down)',arrow:true,arrowLabel:'Raise',work:[[[60,180],[120,182],[126,246],[146,246]]],band:[[120,186],[144,248]]}),
      dsMk(s,{title:'Top (heels up)',work:[[[60,180],[120,168],[128,232],[146,246]]],band:[[120,172],[144,248]],bw:4,labels:[[134,150,'Squeeze']]}),
      ['Seated, band looped over the knees and under the feet','Press through the balls of the feet · full stretch, full squeeze']); };
  P['Unloaded Hip Hinge']=function(){
    var tl=[[95,76],[95,138]], th=[[129,109],[75,140]];
    return dsPic2(
      dsMk(DS_STD,{title:'Top (standing)',arrow:true,arrowLabel:'Hinge',work:[tl],arm:[[95,88],[112,112],[100,134]],labels:[[120,170,'Soft knees']]}),
      {title:'Bottom (hips back)',head:[146,98],torso:th,legs:[[75,140],[88,194],[95,246],[112,246]],work:[th],arm:[[127,112],[98,128],[80,138]],labels:[[8,110,'Hips back'],[120,150,'Flat back']]},
      ['Soft knees, hands on hips, push the hips straight back','Stop at the hamstring stretch · squeeze the glutes to stand']); };
  function birdDog(){
    var q={head:[146,178],torso:[[130,186],[70,186]],arm:[[130,186],[130,246]],legs:[[70,186],[70,246],[30,246]]};
    return dsPic2(
      dsMk(q,{title:'Start (hands and knees)',arrow:true,arrowLabel:'Reach',work:[[[130,188],[130,244]],[[70,188],[70,244],[32,244]]],labels:[[60,140,'Back flat']]}),
      dsMk(q,{title:'Reach (opposite arm + leg)',work:[[[130,186],[156,184],[180,182]],[[70,186],[40,184],[8,184]]],hand:[180,182],labels:[[60,140,'Hips level']]}),
      ['Hands under shoulders, knees under hips, back flat','Reach opposite arm and leg long · 2 sec hold · switch']); }
  P['Bird Dog']=birdDog; P['Bird Dog — slow flow']=birdDog;
  P['Modified Side Plank']=function(){
    var b={head:[144,202],arm:[[130,214],[130,246],[152,246]],legs:[[40,246],[14,240]]};
    return dsPic2(
      dsMk(b,{title:'Down (hip on the floor)',arrow:true,arrowLabel:'Lift',torso:[[130,214],[84,244]],work:[[[40,246],[84,244],[130,214]]],labels:[[8,180,'Elbow under'],[8,194,'the shoulder']]}),
      dsMk(b,{title:'Up (straight line)',torso:[[130,214],[85,230]],work:[[[40,246],[85,230],[130,214]]],labels:[[8,180,'Knees to shoulders'],[8,194,'in one line']]}),
      ['On your forearm and bent knees, facing forward','Lift the hips · stop when they start to sag']); };
  P['Wall Sit']=function(){
    var w={props:wallL(30)};
    return dsPic2(
      dsMk(w,{title:'Start (back on wall)',arrow:true,arrowLabel:'Lower',head:[46,60],torso:[[46,76],[46,140]],arm:[[46,88],[56,120],[60,140]],work:[[[46,140],[74,194],[100,246],[117,246]]],labels:[[110,160,'Feet out']]}),
      dsMk(w,{title:'Hold (thighs level)',head:[46,90],torso:[[46,106],[46,180]],arm:[[46,116],[66,150],[86,174]],work:[[[46,180],[100,180],[100,246],[117,246]]],labels:[[110,160,'Knees over ankles']]}),
      ['Back flat on the wall, feet out in front','Slide down until the knees are comfortable · hold']); };
  P['Standing Terminal Knee Extension']=function(){
    var t={head:[95,60],torso:[[95,76],[95,138]],arm:[[95,88],[110,112],[100,134]],props:wallR(),anchor:[168,188],tags:[[8,268,'Band behind the knee']]};
    return dsPic2(
      dsMk(t,{title:'Start (knee soft)',arrow:true,arrowLabel:'Straighten',work:[[[95,138],[108,192],[95,246],[112,246]]],band:[[108,192],[168,192]],labels:[[118,170,'Door anchor']]}),
      dsMk(t,{title:'Lockout (squeeze)',work:[[[95,138],[96,192],[95,246],[112,246]]],band:[[96,192],[168,192]],bw:4,labels:[[8,110,'Squeeze the quad']]}),
      ['Band behind the knee, anchored in front at knee height','Straighten fully · 2 sec squeeze · slow back']); };
  P['Single-Leg Glute Bridge']=function(){
    var b={head:[24,234],arm:[[40,240],[74,246]]};
    return dsPic2(
      dsMk(b,{title:'Bottom',arrow:true,arrowLabel:'Bridge',torso:[[40,240],[100,240]],legs2:[[100,240],[140,214],[176,200]],work:[[[100,240],[134,204],[146,246],[160,246]]]}),
      dsMk(b,{title:'Top (squeeze)',torso:[[40,240],[100,210]],legs2:[[100,210],[140,190],[176,172]],work:[[[100,210],[140,200],[146,246],[160,246]]],labels:[[8,180,'Hips level']]}),
      ['On your back, one foot planted, other leg straight','Drive through the planted heel · 1 sec squeeze · switch']); };
  P['Fire Hydrants']=function(){
    var r={head:[95,132],torso:[[95,190],[95,148]],arm:[[80,246],[86,158],[104,158],[110,246]],arm2:[[75,190],[115,190]],legs:[[75,190],[75,246]],labels:[[8,268,'Seen from behind']]};
    return dsPic2(
      dsMk(r,{title:'Start (on all fours)',arrow:true,arrowLabel:'Lift',work:[[[115,190],[115,246]]]}),
      dsMk(r,{title:'Knee out to the side',work:[[[115,190],[158,176],[166,198]]],labels:[[8,268,'Seen from behind'],[120,150,'Hips level']]}),
      ['Hands and knees, back flat','Lift the bent knee out to the side · don’t lean away']); };
  P['Leg Swings + 90/90s']=function(){
    var s={props:wallL(30),head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[95,192],[95,246],[112,246]],arm:[[95,88],[60,100],[40,104]]};
    return dsPic2(
      dsMk(s,{title:'Back',arrow:true,arrowLabel:'Swing',work:[[[95,138],[74,190],[60,238]]],labels:[[120,170,'Hand on wall']]}),
      dsMk(s,{title:'Forward',work:[[[95,138],[140,176],[168,206]]],labels:[[120,140,'Easy, relaxed']]}),
      ['Hand on the wall, swing one leg front to back','10 each leg, then 90/90 switches on the floor']); };
  /* same setup as an existing figure */
  var al={'Super Band Push-up':'Banded Push-ups','Band Tempo Push-up':'Banded Push-ups','Banded Push-up':'Banded Push-ups',
    'Wide Row (free)':'Bent-Over Row','Narrow Row':'Bent-Over Row','Single-Arm Band Fly':'Standing Band Fly (stretch-biased)',
    'Bent-Over Cross-Body Lateral Raise':'Bent-Over Reach-Across Rear Delt Fly','Band-Assisted Crunch':'Band-Assisted Sit-Up',
    'Lying Band-Resisted Crunch (behind head)':'Band-Resisted Sit-Up (behind head)','Heel-Elevated Banded Squat':'Banded Squat',
    'Crossbody Hammer Curl':'Hammer Curl','Glute Bridge':'Floor Glute Bridge','Band Shrug':'Banded Shrug',
    'Arm Circles + Shoulder Rolls':'Shoulder CARs','Low-Anchor Band Fly (rest-pause)':'Low-Anchor Stretch Fly',
    'Long-Length Partial Squat':'Banded Squat','Myo-Rep Partial Squat Finisher':'Banded Squat','Banded Front Squat (light)':'Banded Squat',
    'Super Band RDL':'Romanian Deadlift (Bilateral)','Bodyweight Good Morning (light band around upper back)':'Banded Good Morning',
    'Bent-Knee Hollow Hold':'Hollow Body Hold','Forearm Finisher \u2014 Wrist Curl':'Elbow \u2014 Band Wrist Curl','Band Wrist Curl (myo-rep)':'Elbow \u2014 Band Wrist Curl'};
  for(var k in al){ if(!P[k]&&P[al[k]]) P[k]=P[al[k]]; }
})();

/* ── v465: the last exercises still on the old looped demos, now in the two-panel setup style ── */
(function(){
  var P=DS_SETUPPICS;
  function wallL(x){ return [{t:'rect',x:x,y:30,w:8,h:222,rx:2}]; }
  P['Band Adductor Squeeze']=function(){
    var f={head:[95,60],torso:[[95,76],[95,138]],legs2:[[95,138],[110,192],[114,246]],arm:[[95,88],[78,112],[88,134]],arm2:[[95,88],[112,112],[102,134]],
      props:[{t:'rect',x:2,y:150,w:8,h:102,rx:2}],anchor:[14,234],tags:[[8,268,'Low anchor to the side']]};
    return dsPic2(
      dsMk(f,{title:'Start (leg out)',arrow:true,arrowLabel:'Squeeze',work:[[[95,138],[72,192],[52,240]]],band:[[14,238],[52,240]]}),
      dsMk(f,{title:'Squeeze (leg in)',work:[[[95,138],[90,192],[94,240]]],band:[[14,238],[94,240]],bw:4,labels:[[120,170,'Inner thigh']]}),
      ['Band on the near ankle, anchored low to that side','Sweep the leg in against the band · slow release']); };
  P['Seated Centering Breath']=function(){
    var s={noGround:true,head:[95,140],torso:[[95,156],[95,218]],legs:[[95,218],[58,234],[110,244]],legs2:[[95,218],[132,234],[80,244]],
      arm:[[95,166],[72,196],[62,232]],arm2:[[95,166],[118,196],[128,232]]};
    return dsPic2(
      dsMk(s,{title:'Inhale (4 sec)',arrow:true,arrowLabel:'Breathe',work:[[[95,180],[95,214]]],circles:[[95,200,14]],labels:[[120,180,'Belly fills']]}),
      dsMk(s,{title:'Exhale (6 sec)',work:[[[95,180],[95,214]]],circles:[[95,200,8]],labels:[[120,180,'Ribs soften']]}),
      ['Sit tall, hands on the knees, eyes closed or soft','Slow nose breathing · longer out than in']); };
  P['Standing Hip Circles']=function(){
    function f(dx,t,first){ var h=95+dx; return {title:t,arrow:first,arrowLabel:'Circle',head:[95,60],torso:[[95,76],[95+dx*0.4,110]],
      work:[[[95+dx*0.4,110],[h,138]]],legs:[[h,138],[80,192],[76,246]],legs2:[[h,138],[110,192],[114,246]],arm:[[95,88],[h-18,112],[h-10,136]],arm2:[[95,88],[h+18,112],[h+10,136]],labels:first?[[130,100,'Hands on hips']]:[]}; }
    return dsPic2(f(-14,'Hips left',true),f(14,'Hips right'),['Feet hip-width, hands on hips','Draw slow, big circles with the hips · 5 each way']); };
  P['Seated Ankle & Knee Circles']=function(){
    var s={head:[60,94],torso:[[60,180],[60,110]],arm:[[60,120],[78,150],[86,178]],props:[{t:'rect',x:20,y:186,w:74,h:8,rx:2}],lines:[[26,194,26,252],[88,194,88,252]],legs2:[[60,180],[118,182],[122,246],[140,246]]};
    return dsPic2(
      dsMk(s,{title:'Toes pointed',arrow:true,arrowLabel:'Circle',work:[[[60,180],[118,180],[166,196],[180,208]]],labels:[[120,150,'Leg out']]}),
      dsMk(s,{title:'Toes pulled back',work:[[[60,180],[118,180],[166,196],[176,182]]],labels:[[120,150,'Slow circles']]}),
      ['Sit tall, lift one leg, circle the ankle, then the lower leg','5 each way · then switch legs']); };
  P['Standing Quad Pull']=function(){
    var s={props:wallL(30),head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[95,192],[95,246],[112,246]],arm:[[95,88],[60,100],[40,104]]};
    return dsPic2(
      dsMk(s,{title:'Start',arrow:true,arrowLabel:'Pull',work:[[[95,138],[97,192],[100,246]]],labels:[[120,170,'Hand on wall']]}),
      dsMk(s,{title:'Heel to glute',work:[[[95,138],[98,194],[78,150]]],arm2:[[95,88],[82,120],[78,148]],hand:[78,150],labels:[[120,170,'Knees together'],[120,184,'tuck the tail']]}),
      ['Hand on the wall, stand tall','Pull the heel toward the glute · 30 sec each side']); };
  P['Tree Pose']=function(){
    var t={head:[95,60],torso:[[95,76],[95,138]],legs2:[[95,138],[100,192],[100,246],[116,246]]};
    return dsPic2(
      dsMk(t,{title:'Easier: foot on calf',arrow:true,arrowLabel:'Raise',work:[[[95,138],[60,180],[98,206]]],arm:[[95,88],[86,110],[95,104]],arm2:[[95,88],[104,110],[95,104]],labels:[[120,170,'Not on the knee']]}),
      dsMk(t,{title:'Full: foot on thigh',work:[[[95,138],[56,164],[98,172]]],arm:[[95,88],[86,58],[92,34]],arm2:[[95,88],[104,58],[98,34]],labels:[[120,170,'Hips level']]}),
      ['Stand on one leg, foot on the calf or inner thigh','Eyes on one spot · 30 sec each side']); };
  P['Standing Figure-4 Balance']=function(){
    return dsPic2(
      {title:'Ankle over knee',arrow:true,arrowLabel:'Sit back',head:[95,60],torso:[[95,76],[95,138]],legs:[[95,138],[97,192],[95,246],[112,246]],
        work:[[[95,138],[126,166],[100,190]]],arm:[[95,88],[120,100],[140,100]],labels:[[8,120,'Stand tall first']]},
      {title:'Sit back (stretch)',head:[112,74],torso:[[106,88],[80,148]],legs:[[80,148],[112,194],[98,246],[115,246]],
        work:[[[80,148],[134,158],[110,192]]],arm:[[104,98],[132,108],[152,106]],labels:[[8,120,'Hips back'],[140,190,'Outer hip']]},
      ['Cross one ankle over the opposite knee, hold a wall if needed','Sit the hips back until the outer hip stretches · switch']); };
  P['Butterfly Fold']=function(){
    var b={legs:[[70,236],[112,214],[134,244]]};
    return dsPic2(
      dsMk(b,{title:'Tall (soles together)',arrow:true,arrowLabel:'Fold',head:[70,154],torso:[[70,236],[70,170]],work:[[[70,236],[70,170]]],arm:[[70,180],[104,214],[128,240]],labels:[[90,180,'Knees fall out']]}),
      dsMk(b,{title:'Fold forward',head:[124,186],torso:[[70,236],[112,196]],work:[[[70,236],[112,196]]],arm:[[108,200],[124,224],[130,242]],labels:[[8,180,'Long spine']]}),
      ['Soles together, knees out, hold the feet','Hinge forward from the hips · relax the inner thighs']); };
  P['Reclined Figure-4 Stretch']=function(){
    var b={head:[24,234],torso:[[40,240],[100,240]]};
    return dsPic2(
      dsMk(b,{title:'Ankle on knee',arrow:true,arrowLabel:'Pull in',legs:[[100,240],[130,200],[146,246],[160,246]],work:[[[100,240],[154,214],[128,200]]],arm:[[40,240],[70,246]],labels:[[120,170,'Foot flexed']]}),
      dsMk(b,{title:'Pull the leg in',legs:[[100,240],[100,196],[140,190]],work:[[[100,240],[150,214],[104,200]]],arm:[[44,238],[80,212],[110,202]],labels:[[120,170,'Outer hip stretch']]}),
      ['On your back, cross one ankle over the other knee','Pull that thigh toward you · 30–60 sec each side']); };
  function walk(ruck){
    var o=ruck?{props:[{t:'rect',x:66,y:82,w:18,h:40,rx:4}],tags:[[8,268,'Pack high and snug']]}:{};
    function p(t,first,f,b){ return dsMk(o,{title:t,arrow:first,arrowLabel:'Step',head:[95,60],torso:[[95,76],[95,138]],work:[f],legs2:b,arm:[[95,88],[80,112],[76,132]],arm2:[[95,88],[110,112],[118,130]]}); }
    return dsPic2(
      p('Left foot forward',true,[[95,138],[118,190],[132,244]],[[95,138],[80,192],[60,240]]),
      p('Right foot forward',false,[[95,138],[80,192],[60,240]],[[95,138],[118,190],[132,244]]),
      ruck?['Light pack, tall posture, normal stride','Conversation pace · build time before weight']:['Tall posture, relaxed arm swing','Easy conversation pace · recovery, not a workout']); }
  P['Recovery Walk']=function(){ return walk(false); };
  P['Rucked Walk']=function(){ return walk(true); };
  P['Ball Wall Squat']=function(){
    return dsPic2(
      {props:wallL(20).concat([{t:'circ',x:44,y:126,r:15}]),title:'Top (ball at low back)',arrow:true,arrowLabel:'Squat',head:[66,60],torso:[[64,76],[64,140]],
        work:[[[64,140],[80,194],[96,246],[113,246]]],arm:[[64,88],[90,100],[112,100]],labels:[[110,170,'Feet forward']]},
      {props:wallL(20).concat([{t:'circ',x:44,y:164,r:15}]),title:'Bottom (ball rolls down)',head:[66,98],torso:[[64,114],[64,178]],
        work:[[[64,178],[112,184],[100,246],[117,246]]],arm:[[64,124],[90,134],[112,134]],labels:[[110,150,'Chest tall']]},
      ['Ball between your low back and the wall, feet forward','Roll down to a comfortable depth · drive up']); };
  P['7. Band-Assisted Pull-ups']=function(){
    var bar={lines:[[40,60,150,60]],tags:[[8,268,'Band loop under one knee']]};
    return dsPic2(
      dsMk(bar,{title:'Hang (arms long)',arrow:true,arrowLabel:'Pull',head:[95,98],torso:[[95,114],[95,176]],legs:[[95,176],[95,226],[110,246]],
        work:[[[95,116],[66,96],[60,60]],[[95,116],[124,96],[130,60]]],band:[[95,60],[95,226]]}),
      dsMk(bar,{title:'Top (chin over bar)',head:[95,44],torso:[[95,62],[95,124]],legs:[[95,124],[95,174],[110,194]],
        work:[[[95,66],[70,84],[74,60]],[[95,66],[120,84],[116,60]]],band:[[95,60],[95,174]],bw:4,labels:[[130,120,'Elbows down']]}),
      ['Band looped on the bar and under one knee','Pull chest to the bar · 3 sec down to a full hang']); };
  P['Ball Push-Off (plank press-off)']=function(){
    var b={props:[{t:'circ',x:140,y:228,r:22}],legs:[[70,214],[40,246],[12,240]]};
    return dsPic2(
      dsMk(b,{title:'Lean in (wrists loaded)',arrow:true,arrowLabel:'Push',head:[150,170],torso:[[134,180],[70,214]],work:[[[134,180],[138,196],[140,206]]],hand:[140,206],labels:[[8,150,'Hands on the ball']]}),
      dsMk(b,{title:'Press away',head:[134,160],torso:[[118,172],[70,214]],work:[[[118,172],[130,190],[140,206]]],hand:[140,206],labels:[[8,150,'Rock back gently']]}),
      ['Knees down, hands flat on the ball','Rock forward over the wrists, then press away · pain-free range']); };
  var al={'Extended Flow — Hip + Shoulder CARs':'Shoulder CARs','Sleeping Swan':'Pigeon Pose (or Reclined Figure-4)',
    'Upright Walking Lunge (short steps)':'Banded Reverse Lunge','Squat to Calf Raise':'Banded Squat','Standing Clamshell (banded)':'Banded Lateral Walk',
    'Obliques / Rotation':'Standing Pallof Rotation'};
  for(var k in al){ if(!P[k]&&P[al[k]]) P[k]=P[al[k]]; }
  if(typeof YG_FLOWMAP!=='undefined'&&!YG_FLOWMAP['sun-flow']) YG_FLOWMAP['sun-flow']='catcow';
})();

// ── v470: STEPS LOGGING (today's count + bulk paste from Fitbit/phone) ──
function dsSetStepsFor(key,n){ var d=getDay(key); d.wellness=d.wellness||{}; d.wellness.steps=n; appData[key]=d; }
function dsSaveStepsToday(){
  var el=document.getElementById('steps-in'); var n=parseInt(String(el&&el.value||'').replace(/[^0-9]/g,''),10); if(!(n>=0)) return;
  dsSetStepsFor(activeDate,n); saveAll(); renderAll(); dsRenderStepsCard(); toast('\u2713 '+n.toLocaleString()+' steps saved');
}
function dsParseStepsPaste(txt){
  var MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11}, out={};
  var re=/(?:([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})|(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{2,4}))\s*[:\-\u2013\u2014,]?\s*([\d,]+)\s*steps?(\s*\(as of[^)]*\))?/gi, m;
  while((m=re.exec(txt))){
    var y,mo,da;
    if(m[1]){ var k=m[1].toLowerCase().slice(0,3); if(!(k in MON)) continue; y=+m[3]; mo=MON[k]; da=+m[2]; }
    else if(m[4]){ y=+m[4]; mo=+m[5]-1; da=+m[6]; }
    else { y=+m[9]; if(y<100) y+=2000; mo=+m[7]-1; da=+m[8]; }
    var key=localDateKey(new Date(y,mo,da)), n=parseInt(m[10].replace(/,/g,''),10);
    if(n>=0) out[key]={n:n,partial:!!m[11]};
  }
  return out;
}
function dsImportSteps(){
  var ta=document.getElementById('steps-paste'); if(!ta) return;
  var p=dsParseStepsPaste(ta.value), keys=Object.keys(p);
  if(!keys.length){ toast('No "date: N steps" lines found'); return; }
  keys.forEach(function(k){ dsSetStepsFor(k,p[k].n); });
  saveAll(); renderAll(); dsRenderStepsCard(); ta.value='';
  toast('\u2713 Imported steps for '+keys.length+' days');
}
function dsSaveBodyBasics(){
  var h=parseFloat(document.getElementById('ft-height-ft').value)*12+(parseFloat(document.getElementById('ft-height-inch').value)||0);
  var a=parseInt(document.getElementById('ft-age2').value,10);
  if(h>0) store.set('ft_height_in',h); if(a>0){ store.set('ft_age',a); USER_AGE=a; }
  try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsSaveBodyBasics');}
  renderAll(); dsRenderStepsCard(); toast('\u2713 Saved');
}
function dsRenderStepsCard(){
  var el=document.getElementById('steps-card-body'); if(!el) return;
  var hIn=parseFloat(store.get('ft_height_in'))||0, d=appData[activeDate], cur=(d&&d.wellness&&d.wellness.steps)||'';
  var st=dsAvgSteps(14), f=dsFormulaMaint();
  el.innerHTML='<div class="rlbl" style="margin-top:0">Steps for '+(activeDate===todayKey()?'today':prettyDate(activeDate))+'</div>'
    +'<div style="display:flex;gap:8px"><input type="number" inputmode="numeric" id="steps-in" value="'+cur+'" placeholder="e.g. 7200" style="flex:1;margin-bottom:0"/><button class="bp" onclick="dsSaveStepsToday()">Save</button></div>'
    +'<div style="font-size:11px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-top:6px">14-day average: '+(st?st.avg.toLocaleString()+' ('+st.n+' days logged)':'log at least 5 days')+'</div>'
    +'<div class="rlbl">Paste a step list</div>'
    +'<textarea id="steps-paste" rows="3" placeholder="Nov 09, 2026: 4,679 steps \u2022 Nov 08, 2026: 4,037 steps \u2026" style="width:100%;box-sizing:border-box;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;font-size:11px"></textarea>'
    +'<button class="bw" style="width:100%;margin-top:6px" onclick="dsImportSteps()">Import steps</button>'
    +'<div class="rlbl">Height &amp; age (for the maintenance sanity check)</div>'
    +'<div style="display:flex;gap:8px"><input type="number" id="ft-height-ft" placeholder="ft" value="'+(hIn?Math.floor(hIn/12):'')+'" style="flex:1;margin-bottom:0"/><input type="number" id="ft-height-inch" placeholder="in" value="'+(hIn?Math.round(hIn%12):'')+'" style="flex:1;margin-bottom:0"/><input type="number" id="ft-age2" placeholder="age" value="'+(store.get('ft_age')||'')+'" style="flex:1;margin-bottom:0"/><button class="bp" onclick="dsSaveBodyBasics()">Save</button></div>'
    +(f?'<div style="font-size:11px;color:#8b8b9c;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;margin-top:6px">Size/steps maintenance estimate: <b style="color:#ddd">'+f.tdee+' kcal</b> (BMR '+f.bmr+' \u00d7 '+f.pal+' + '+f.trainKcal+' training)</div>':'');
}
(function(){ // seed David's basics once (from chat, Nov 10 2026)
  try{ if((store.get('ft_name')||'')==='David' && !store.get('ft_height_in')){ store.set('ft_height_in',72); if(!store.get('ft_age')) store.set('ft_age',45); } }catch(e){ftCaught(e,'startup');}
})();

(function(){ // v470 one-time: steps David pasted in chat (Oct 12 – Nov 9, 2026)
  try{
    if(store.get('ft_steps_seed470')||(store.get('ft_name')||'')!=='David') return;
    var S={"2026-11-09":4679,"2026-11-08":4037,"2026-11-07":5497,"2026-11-06":3600,"2026-11-05":8186,"2026-11-04":3987,"2026-11-03":5980,"2026-11-02":1043,"2026-11-01":3924,"2026-10-31":4489,"2026-10-30":6214,"2026-10-29":4546,"2026-10-28":6200,"2026-10-27":4918,"2026-10-26":7290,"2026-10-25":5892,"2026-10-24":6332,"2026-10-23":6272,"2026-10-22":4470,"2026-10-21":7987,"2026-10-20":3832,"2026-10-19":5693,"2026-10-18":8001,"2026-10-17":7317,"2026-10-16":6268,"2026-10-15":4727,"2026-10-14":2665,"2026-10-13":7037,"2026-10-12":7790};
    setTimeout(function(){ try{
      Object.keys(S).forEach(function(k){ var d=getDay(k); d.wellness=d.wellness||{}; if(!(+d.wellness.steps>0)) d.wellness.steps=S[k]; appData[k]=d; });
      store.set('ft_steps_seed470','1'); saveAll(); try{pushToSheets();}catch(e){ftCaught(e,'startup');} renderAll();
    }catch(e){ftCaught(e,'startup');} },4500);
  }catch(e){ftCaught(e,'startup');}
})();

// ── v475: FAT-LOSS PROJECTION LINE on the Trends weight chart ──────────
// Expected path from a start date/weight to the goal: ~0.7 lb/wk at the
// start, tapering to ~0.5 lb/wk near goal (deficit shrinks as weight drops).
function dsProjGet(){ try{ var p=JSON.parse(store.get('ft_proj')||'null'); return (p&&p.start&&p.w0>0)?p:null; }catch(e){ ftCaught(e,'dsProjGet'); return null; } }
function dsProjStart(){
  var a=null; try{ a=weightAvgWindow(7); }catch(e){ftCaught(e,'dsProjStart');}
  var w0=a&&a.avg?Math.round(a.avg*10)/10:parseFloat(getLatestWeight()); if(!(w0>0)) return;
  store.set('ft_proj', JSON.stringify({start:todayKey(), w0:w0, fast:0.7, slow:0.5}));
  try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'dsProjStart');}
}
function dsProjAt(p, t){ // t = ms timestamp → projected weight
  var goal=GOAL_WEIGHT||0, days=(t-new Date(p.start+'T00:00:00').getTime())/864e5;
  if(days<=0) return p.w0;
  var w=p.w0, span=Math.max(1,p.w0-goal);
  for(var d=0; d<days; d++){
    if(goal && w<=goal) return goal;
    var frac=goal?Math.max(0,Math.min(1,(w-goal)/span)):1;
    w-=(p.slow+(p.fast-p.slow)*frac)/7*Math.min(1,days-d);
  }
  return goal?Math.max(goal,w):w;
}
function dsProjStatusHtml(p){
  var a=null; try{ a=weightAvgWindow(7); }catch(e){ftCaught(e,'dsProjStatusHtml');} if(!a||!a.avg) return '';
  var exp=dsProjAt(p, new Date(todayKey()+'T00:00:00').getTime()), d=a.avg-exp;
  var col=Math.abs(d)<=1?'#6fcf97':(d>0?'#fb923c':'#6fcf97');
  var txt=Math.abs(d)<=1?'on plan':(d>0?Math.abs(d).toFixed(1)+' lb behind plan':Math.abs(d).toFixed(1)+' lb ahead of plan');
  var eta=''; if(GOAL_WEIGHT){ var t=new Date(p.start+'T00:00:00').getTime(); for(var i=0;i<730;i+=7){ if(dsProjAt(p,t+i*864e5)<=GOAL_WEIGHT+0.05){ var dd=new Date(t+i*864e5); eta=' \u00b7 goal '+GOAL_WEIGHT+' ~'+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][dd.getMonth()]+' '+dd.getFullYear(); break; } } }
  return '<div style="font-size:11px;font-family:\'DM Sans\',system-ui,-apple-system,\'Segoe UI\',sans-serif;color:#8b8b9c;margin:0 0 4px">Plan (dashed): '+exp.toFixed(1)+' today \u00b7 7-day avg '+a.avg.toFixed(1)+' \u00b7 <span style="color:'+col+'">'+txt+'</span>'+eta
    +' \u00b7 <a href="#" onclick="if(confirm(\'Restart the plan line from today\\\'s 7-day average?\'))dsProjStart();renderTrends();return false;" style="color:#a78bfa">restart</a></div>';
}
(function(){ // seed David's projection once (fat-loss plan agreed Nov 10, 2026)
  try{ if((store.get('ft_name')||'')==='David' && !store.get('ft_proj')) store.set('ft_proj', JSON.stringify({start:'2026-11-10', w0:213, fast:0.7, slow:0.5})); }catch(e){ftCaught(e,'startup');}
})();

(function(){ // v476 one-time: David switched to the fat-loss plan (Nov 10, 2026): Lean cut + 185 g protein
  try{
    if(store.get('ft_cut476')||(store.get('ft_name')||'')!=='David') return;
    store.set('ft_cut476','1');
    GOAL_MODE='cut'; store.set('ft_goal_mode','cut');
    GOALS.protein=185; store.set('ft_protein',185);
    setTimeout(function(){ try{ dsQueueConfigPush(); }catch(e){ftCaught(e,'startup');} try{ renderAll(); }catch(e){ftCaught(e,'startup');} },3000);
  }catch(e){ftCaught(e,'startup');}
})();

/* ── v534 Myo-reps mode (isolation, two-arm exercises). One cluster = a hard activation set,
   5-breath rests (~15 s), mini-sets of 3–5 until you can't get 3 or hit 5 mini-sets.
   Then an optional myo-match: 2 min rest, match the cluster's total reps in as few mini-sets as possible.
   Each cluster logs as ONE set (reps = total, myo = [activation, mini…]) and the exercise is
   marked done after the match. Count a cluster as about 2.5 straight sets for volume. ── */
var dsMyo={id:null,parts:[],phase:'',match:0,goal:0};
function dsMyoOK(item){ return !!item && !dsIsCompound(item) && !dsIsUnilateral(item); }
function dsMyoHead(){ var it=dsViewOf(dsRawItem(dsMyo.id));
  return '<button class="gp-x" onclick="event.stopPropagation();dsMyoStop()">✕</button><div class="gp-name">'+it.name+'</div><div class="gp-set">'+(dsMyo.match?'Myo-match':'Myo-rep cluster')+(dsMyo.parts.length?' · '+dsMyo.parts.join(' + ')+' = '+dsMyoTotal():'')+'</div>'; }
function dsMyoTotal(){ return dsMyo.parts.reduce(function(a,b){return a+b;},0); }
function dsMyoStart(id){
  dsTempoStop(); dsGP.on=true; dsMyo={id:id,parts:[],phase:'act',match:0,goal:0};
  try{ if(navigator.wakeLock)navigator.wakeLock.request('screen').then(function(l){dsGP.lock=l;}).catch(function(){}); }catch(e){}
  dsMyoAct();
}
function dsMyoStop(){ dsTempoStop(); }
function dsMyoAct(){ var o=dsGPEl(); dsGPClear(); o.onclick=null; dsMyo.pick=15;
  o.innerHTML=dsMyoHead()+'<div class="gp-phase" style="color:#7cd67c">ACTIVATION</div>'
    +'<div class="gp-sub">Band position where you get about 12–20 reps.<br>Go until you have about 1 rep left.</div>'
    +'<div class="gp-lbl">Reps done</div><div class="gp-adj"><button onclick="dsMyoAdj(-1)">−</button><div class="gp-big" id="gp-myo">15</div><button onclick="dsMyoAdj(1)">+</button></div>'
    +'<button class="gp-go" onclick="dsMyoTake()">Done → breathe</button>';
  o.style.display='flex'; dsTPBeep(660,80,0.01);
}
function dsMyoAdj(d){ dsMyo.pick=Math.max(0,Math.min(60,dsMyo.pick+d)); var n=document.getElementById('gp-myo'); if(n)n.textContent=dsMyo.pick; }
function dsMyoTake(){ dsMyo.parts.push(dsMyo.pick); dsMyoBreathe(); }
function dsMyoBreathe(){ var o=dsGPEl(), left=15; dsGPClear();
  var minis=dsMyo.parts.length-1, tot=dsMyoTotal();
  if(!dsMyo.match && minis>=1 && dsMyo.parts[dsMyo.parts.length-1]<3) return dsMyoEnd();
  if(!dsMyo.match && minis>=5) return dsMyoEnd();
  if(dsMyo.match && tot>=dsMyo.goal) return dsMyoEnd();
  o.innerHTML=dsMyoHead()+'<div class="gp-phase" style="color:#7dd3fc">5 BREATHS</div><div class="gp-huge" id="gp-n">15</div><div class="gp-sub">Stay in position</div>'
    +'<div class="gp-row"><button onclick="dsGPClear();dsMyoMini()">Go now</button>'+(dsMyo.match?'':'<button onclick="dsGPClear();dsMyoEnd()">End cluster</button>')+'</div>';
  (function tick(){ if(!dsGP.on)return; if(left<=0){ dsTPBeep(990,250); dsTPVib([150,80,150]); dsMyoMini(); return; } if(left<=3)dsTPBeep(600,80); var n=document.getElementById('gp-n'); if(n)n.textContent=left; left--; dsGP.t=setTimeout(tick,1000); })();
}
function dsMyoMini(){ var o=dsGPEl(); dsGPClear();
  var need=dsMyo.match?Math.max(1,dsMyo.goal-dsMyoTotal()):0;
  var opts=dsMyo.match?[need,Math.max(1,need-1),Math.max(1,need-2),Math.max(1,need-3)].filter(function(v,i,a){return a.indexOf(v)===i;}):[5,4,3,2];
  o.innerHTML=dsMyoHead()+'<div class="gp-phase" style="color:#7cd67c">'+(dsMyo.match?'GO — '+need+' left':'MINI-SET · 3–5 reps')+'</div>'
    +'<div class="gp-lbl">Tap reps done</div><div class="gp-row">'+opts.map(function(v){return '<button style="font-size:24px;min-width:64px" onclick="dsMyo.pick='+v+';dsMyoTake()">'+v+'</button>';}).join('')+'</div>'
    +(dsMyo.match?'':'<div class="gp-sub">Fewer than 3 ends the cluster</div>');
  dsTPBeep(880,180); dsTPVib([120]);
}
function dsMyoEnd(){ var o=dsGPEl(); dsGPClear();
  var st=dsItemState(dsMyo.id), tot=dsMyoTotal();
  st._reps=tot; st._rir=0; dsGP.noRest=true;
  try{ dsLogSet(dsMyo.id); }finally{ dsGP.noRest=false; }
  var last=st.sets[st.sets.length-1]; if(last){ last.myo=dsMyo.parts.slice(); }
  if(dsMyo.match){ st.manualDone=true; dsLogComplete(dsViewOf(dsRawItem(dsMyo.id))); dsSaveUI(); renderAll();
    o.innerHTML='<button class="gp-x" onclick="dsMyoStop()">✕</button><div class="gp-phase" style="color:#7cd67c">DONE ✓</div><div class="gp-sub">Cluster + match logged · about 5 sets of work</div><button class="gp-go" onclick="dsMyoStop()">Close</button>';
    dsTPBeep(880,150); return; }
  dsSaveUI();
  var parts=dsMyo.parts.join(' + ');
  o.innerHTML='<button class="gp-x" onclick="dsMyoStop()">✕</button><div class="gp-phase" style="color:#7cd67c">CLUSTER ✓</div><div class="gp-huge">'+tot+'</div><div class="gp-sub">'+parts+'</div>'
    +'<button class="gp-go" onclick="dsMyoMatchRest('+tot+')">Myo-match (2 min rest)</button>'
    +'<button class="gp-end" onclick="dsMyoFinish()">Finish exercise</button>';
}
function dsMyoFinish(){ var st=dsItemState(dsMyo.id); st.manualDone=true; dsLogComplete(dsViewOf(dsRawItem(dsMyo.id))); dsSaveUI(); renderAll(); dsMyoStop(); }
function dsMyoMatchRest(goal){ var o=dsGPEl(), left=120; dsGPClear();
  dsMyo.match=1; dsMyo.goal=goal; dsMyo.parts=[];
  o.innerHTML=dsMyoHead()+'<div class="gp-phase" style="color:#7dd3fc">REST</div><div class="gp-huge" id="gp-n">120</div><div class="gp-sub">Then match '+goal+' reps in as few mini-sets as you can</div><div class="gp-row"><button onclick="dsGPClear();dsMyoMini()">Skip rest</button></div>';
  (function tick(){ if(!dsGP.on)return; if(left<=0){ dsTPBeep(990,250); dsTPVib([150,80,150]); dsMyoMini(); return; } if(left<=3)dsTPBeep(600,80); var n=document.getElementById('gp-n'); if(n)n.textContent=left; left--; dsGP.t=setTimeout(tick,1000); })();
}
