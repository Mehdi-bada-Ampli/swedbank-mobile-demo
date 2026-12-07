'use strict';
const BANK_KEY=localStorage.getItem('demo-analytics-project') || '';
if (!BANK_KEY) {
 const settings=document.createElement('details');
 settings.innerHTML='<summary>Connect Amplitude for this browser</summary><label>Public project ingestion key<input type="password" autocomplete="off" class="amp-mask"></label><button type="button">Connect</button>';
 settings.querySelector('button').onclick=()=>{const key=settings.querySelector('input').value.trim();if(/^[a-f0-9]{32}$/i.test(key)){localStorage.setItem('demo-analytics-project',key);location.reload();}};
 document.querySelector('footer').append(settings);
}
const K='swedbank-mobile-demo-v1';
const MARKETS={Sweden:['se','SEK',400000,800000],Lithuania:['lt','EUR',24000,50000],Estonia:['ee','EUR',27000,55000],Latvia:['lv','EUR',21000,45000]};
const loadState=()=>JSON.parse(localStorage.getItem(K)||'{}');
const storeState=s=>localStorage.setItem(K,JSON.stringify(s));
function campaign(country) {
 const code=MARKETS[country][0], p=new URLSearchParams(location.search);
 const keys=['utm_source','utm_medium','utm_campaign'], values=keys.map(k=>p.get(k));
 if(values.every(v=>v&&/^[a-zA-Z0-9_-]{1,70}$/.test(v)&&v.toLowerCase()!=='none'))return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
 return {utm_source:'direct',utm_medium:'direct',utm_campaign:'direct_unattributed'};
}
let state=loadState();
if(!state.country){state.country='Sweden';state.surface='web';state.firstTouch=campaign(state.country);state.profileId=crypto.randomUUID();storeState(state);}
function setExperience(page){
 const surface=page==='app'?'mobile_web_app':page==='home'?'web':(sessionStorage.getItem('demo-surface')||'web');
 sessionStorage.setItem('demo-surface',surface);
 state.surface=surface;
 document.body.dataset.surface=surface;
}
setExperience(document.body.dataset.page);
let analyticsReady=false;const pending=[];
function sdk(src){return new Promise((ok,bad)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>bad(new Error('SDK load failed'));document.head.appendChild(s);});}
function onceReady(fn){if(analyticsReady)fn();else pending.push(fn);}
function identify(){onceReady(()=>{
 const identify=new amplitude.Identify();
 const props={...state.firstTouch,country:state.country,device_type:innerWidth<740?'mobile':'desktop',...(state.income||{})};
 if(typeof state.ready==='boolean')props.amortisation_statement_on_file=state.ready;
 if(state.logged)props.banking_relationship='recent_customer';
 Object.entries(props).forEach(([k,v])=>identify.set(k,v));amplitude.identify(identify);
});}
function track(name,properties={},top={}){
 const context={...state.firstTouch,country:state.country,surface:state.surface||'web',demo_data:true,...properties};
 onceReady(()=>amplitude.track({event_type:name,event_properties:context,...top}));
}
function enterIdentity(){state.logged=true;storeState(state);onceReady(()=>amplitude.setUserId('demo-'+state.profileId));identify();}
function experimentStatus(){const w=window.webExperiment;return Boolean(w&&!w.isStub&&w.isRunning&&typeof w.getVariants==='function');}
async function initialize(){
 await sdk('https://cdn.amplitude.com/script/'+BANK_KEY+'.js');
 await sdk('https://cdn.amplitude.com/script/'+BANK_KEY+'.engagement.js');
 if(!window.amplitude)throw new Error('Analytics unavailable');
 const a=window.amplitude;
 a.add({name:'swedbank-country',type:'enrichment',execute:async e=>{
   e.country=state.country;
   if(e.event_type==='$identify'){e.user_properties=e.user_properties||{};e.user_properties.$set={...(e.user_properties.$set||{}),...state.firstTouch,country:state.country};}
   return e;
 }});
 if(!window.sessionReplay||!window.engagement)throw new Error('Replay or engagement unavailable');
 a.add(window.sessionReplay.plugin({sampleRate:1,privacyConfig:{defaultMaskLevel:'conservative',maskSelector:['.amp-mask','input']}}));
 a.add(window.engagement.plugin());
 await a.init(BANK_KEY,state.logged?'demo-'+state.profileId:undefined,{serverZone:'US',fetchRemoteConfig:true,autocapture:true,defaultTracking:undefined}).promise;
 analyticsReady=true;identify();pending.splice(0).forEach(fn=>fn());
 window.bankSDK={analytics:true,experiment:experimentStatus,replay:!!window.sessionReplay,engagement:!!window.engagement};
}
if (BANK_KEY) initialize().catch(e=>{console.warn('Demo SDK:',e.message);window.bankSDK={analytics:false,experiment:experimentStatus,error:e.message};});
