'use strict';
const baseURL=new URL(document.body.dataset.root,location.href);
const routes=window.DEMO_ROUTES, view=document.querySelector('#view');
let page=document.body.dataset.page;
const money=new Intl.NumberFormat('en-GB');
const esc=x=>String(x).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const button=(text,action,alt=false)=>'<button type="button" data-action="'+action+'" class="'+(alt?'secondary':'')+'">'+text+'</button>';
const panel=(s)=>'<section class="panel">'+s+'<p id="error" role="status" class="warning"></p></section>';
const url=k=>new URL(routes[k]+(routes[k]?'/':''),baseURL);
const save=()=>storeState(state);
const flow=(intent)=>state.handoff?.assistant_intent===intent?state.handoff:{};
function event(name,intent,props={}){track(name,{...flow(intent),...props});}
function once(name,key,intent,props={},top={}){const id=name+'/'+key;state.sent=state.sent||{};if(state.sent[id])return;state.sent[id]=true;save();track(name,{...flow(intent),...props},top);}
function clearHandOff(){delete state.handoff;save();}
function err(s){document.querySelector('#error').textContent=s;}
function newAttempt(type){state[type]=crypto.randomUUID();save();}
function classify(amount){
 const [,currency,low,high]=MARKETS[state.country];const income_segment=amount<low?'lower':amount<high?'middle':'high';
 let band=income_segment==='lower'?'below '+low/1000+'k':income_segment==='middle'?low/1000+'k–'+(high/1000-1)+'k':high/1000+'k+';
 if(income_segment==='high'&&currency==='SEK')band=amount<1000000?'800k–999k':'1000k+';
 return {annual_income_band:band+' '+currency,income_segment,income_currency:currency};
}
async function go(k,replace=false){
 const target=url(k), res=await fetch(target);
 if(!res.ok){location.assign(target);return;}
 const doc=new DOMParser().parseFromString(await res.text(),'text/html');
 document.title=doc.title;document.querySelector('.heading').innerHTML=doc.querySelector('.heading').innerHTML;
 if(!replace)history.pushState({k},'',target);
 page=k;document.body.dataset.page=k;render();window.scrollTo(0,0);
}
window.addEventListener('popstate',()=>{const p=Object.keys(routes).find(k=>url(k).pathname===location.pathname);if(p)go(p,true);});
function nav(k){clearHandOff();if(k==='sign'&&!state.draft)newAttempt('signup');if(k==='app'){state.surface='mobile_web_app';save();}return go(k);}
document.querySelectorAll('header a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();nav(a.dataset.nav||(a.classList.contains('brand')?'home':'login'));}));
function inputSalary(value=''){return '<label>Annual income before tax ('+MARKETS[state.country][1]+')<input class="amp-mask" autocomplete="off" type="number" step="1" min="1" max="20000000" id="salary" value="'+esc(value)+'"></label>';}
function salary(){const el=document.querySelector('#salary');const n=el.valueAsNumber;if(!Number.isFinite(n)||n<=0||n>20000000){err('Enter a fictional annual income between 1 and 20,000,000.');return null;}return n;}
const text={
 account_signup:['How do I open an account?','Explore our accounts and apply online.','Have your income details ready. I can take you to the application.','Explore accounts','Start my application','sign'],
 move_mortgage:['What do I need to move my mortgage?','Explore mortgages and the documents you need.','Have your loan details and a statement from your lender ready. Let’s open your application.','Explore mortgages','Continue to application','mort'],
 send_money:['How do I send money?','Find transfers under Payments.','Choose a recipient and an amount. I can open a transfer for you.','Explore payments','Start a transfer','pay']
};
const iconPaths={
 transfer:'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
 account:'M14 20H3v-2a5 5 0 0 1 5-5h1a5 5 0 0 1 4 2 M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M18 10v8m-4-4h8',
 chat:'M4 4h16v13H9l-5 4z M8 9h8m-8 4h5',
 wallet:'M3 7h17v13H3z M4 7V5l13-3v5 M15 12h6v4h-6z',
 home:'M2 11l10-8 10 8 M5 10v11h14V10 M10 21v-7h4v7',
 savings:'M3 20h18 M5 16v-4h3v4 M11 16V9h3v7 M17 16V5h3v11'
};
function icon(key){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+iconPaths[key]+'"/></svg>';}
function render(){
 let h='',fields='',cur=MARKETS[state.country][1];const income=state.income||{};
 setExperience(page);
 const appMode = state.surface==='mobile_web_app';
 const identity=document.querySelector('header .identity');
 identity.textContent=appMode?'Demo account ↗':'Open demo app ↗';
 identity.dataset.nav=appMode?'login':'app';
 identity.href=url(identity.dataset.nav);
 document.querySelector('header .brand').dataset.nav=appMode?'app':'home';
 if(page==='home'){
  const link=(key,label)=>'<a data-to="'+key+'" href="'+url(key)+'">'+label+'</a>';
  const services = [
   ['sign','wallet','Current account','Choose a profile, add your details and open a demo account.'],
   ['pay','transfer','Payments and transfers','Choose a recipient and review your payment before sending.'],
   ['chat','chat','Banking assistant','Get help with accounts, transfers and mortgage documents.']
  ];
  h='<section class="public-hero"><div><p class="eyebrow">Personal banking</p><h1>Bring your mortgage home</h1><p>Moving your mortgage starts with a few details about your home and your existing loan.</p><div class="hero-actions">'+link('mort','Move your mortgage →')+link('chat','Ask the assistant')+'</div></div><img src="'+new URL('assets/interior.jpg',baseURL)+'" alt="A sunlit living room with armchairs by the window"></section>'+
    '<section class="public-products"><h2>Everyday banking</h2><div>'+services.map(([key,symbol,title,description])=>link(key,'<span class="service-icon">'+icon(symbol)+'</span><strong>'+title+'</strong><span class="service-copy">'+description+'</span><span class="service-arrow" aria-hidden="true">→</span>')).join('')+'</div></section>';
 }else if(page==='app'){
  const mobile=page==='app';if(mobile){state.surface='mobile_web_app';save();}
  const actions=[['pay','transfer','Transfer'],['sign','account','Open account'],['chat','chat','Assistant']];
  const accounts=[['Everyday account','•• 4821',13850,'wallet'],['Household account','•• 1964',3200,'home'],['Savings account','•• 7508',7800,'savings']];
  h='<div class="overview-grid"><section class="balance"><p>Available balance</p><h2>'+money.format(24850)+' <small>'+cur+'</small></h2><p class="caption">Across your three demo accounts</p>'+
    '<div class="shortcuts">'+actions.map(([key,symbol,label])=>'<a data-to="'+key+'" href="'+url(key)+'"><span>'+icon(symbol)+'</span>'+label+'</a>').join('')+'</div></section>'+
    '<section class="accounts"><h2>Accounts</h2>'+accounts.map(([name,number,amount,symbol])=>'<div class="account-row"><i>'+icon(symbol)+'</i><div><strong>'+name+'</strong><small>'+number+'</small></div><b>'+money.format(amount)+' <small>'+cur+'</small></b></div>').join('')+'</section>'+
    '<a class="mortgage-card" data-to="mort" href="'+url('mort')+'"><img alt="" src="'+new URL('assets/interior.jpg',baseURL)+'"><div><small>Home &amp; mortgage</small><strong>Move your mortgage</strong><span>Explore your options →</span></div></a></div><details class="controls"><summary>Demo settings · '+esc(state.country)+'</summary><label>Market<select id="market">'+Object.keys(MARKETS).map(c=>'<option '+(c===state.country?'selected':'')+'>'+c+'</option>').join('')+'</select></label><p>New demo profiles use the selected market and campaign.</p><label>Acquisition channel<select id="source"><option value="paid">Paid search</option><option value="social">Paid social</option><option value="organic">Organic search</option><option value="direct">Direct</option></select></label>'+button('Start a new demo profile','reset',true)+'</details>';
 }else if(page==='sign'){
  if(!state.signup)newAttempt('signup');
  once('Account Landing Page Viewed',state.signup,'account_signup');
  h=panel('<h2>Current account</h2><p>Enter your demo profile details and complete a simulated identity check to open an account.</p>'+button('Start application','startSignup')+(state.draft?button('Resume saved application','resume',true):''));
 }else if(page==='profile'){
  h=panel('<h2>Your profile</h2><p>Use fictional details to try the application.</p><label>Demo profile<select id="alias"><option>Alex</option><option>Kim</option><option>Robin</option></select></label>'+inputSalary(state.signupSalary||'')+button('Confirm annual income','commitIncome',true)+button('Continue to verification','details')+button('Save and exit','saveSignup',true));
 }else if(page==='saved'){h=panel('<p>Your demo profile is saved on this device.</p>'+button('Resume application','resume'));}
 else if(page==='verify'){h=panel('<p>Confirm the fictional profile to open your account.</p>'+button('Confirm demo profile','createAccount'));}
 else if(page==='account'){h=panel('<p>Your demo account is ready. Try your first transfer.</p>'+button('Go to payments','pay')+button('Move my mortgage','mort',true));}
 else if(page==='login'){h=panel('<p>Continue with your fictional profile. Use the same demo code on another device to connect the two visits.</p><label>Demo code<input id="demoCode" class="amp-mask" value="'+esc(state.profileId)+'" maxlength="64" autocomplete="off"></label>'+button('Open demo account','loginNow')); }
 else if(page==='pay'){h=panel('<p>Send a simulated payment to a saved recipient.</p>'+button(state.logged?'New transfer':'Sign in and start','startPay'));}
 else if(page==='recipient'){h=panel('<label>Recipient<select id="dest"><option>Alex Demo</option><option>Robin Demo</option><option>My savings account</option></select></label>'+button('Choose recipient','chooseRecipient'));}
 else if(page==='amount'){h=panel('<label>Amount ('+cur+')<input class="amp-mask" id="amount" type="number" min="1" max="1000000" value="250"></label>'+button('Review transfer','chooseAmount'));}
 else if(page==='reviewpay'){h=panel('<p class="amp-mask">'+esc(state.recipient||'Demo recipient')+' · '+money.format(state.amount||0)+' '+cur+'</p>'+button('Confirm transfer','send'));}
 else if(page==='receipt'){h=panel('<p>Your demo transfer is complete.</p>'+button('Back to overview','app'));}
 else if(page==='mort'){h=panel('<p>Resume a prepared application or start a new one to check which documents you need.</p>'+button('Resume prepared application','ready')+button('Start a new application','missing',true)+'<details class="controls"><summary>Explore mortgages</summary>'+[['browse','Browse mortgages'],['search','Find a document'],['faq','Read common questions'],['offer','View rate offer'],['recommend','View recommendation']].map(([k,n])=>button(n,k,true)).join('')+'<p id="tip" aria-live="polite"></p></details>');}
 else if(page==='options'){h=panel('<label>Property type<select id="house"><option value="bostadsratt">Cooperative apartment</option><option value="villa">Detached house</option><option value="fritidshus">Holiday home</option><option value="radhus">Terraced house</option><option value="lagenhet">Apartment</option></select></label>'+button('Start mortgage application','startLoan'));}
 else if(page==='loan'){h=panel('<p>Confirm your details to continue.</p><p>Example mortgage balance in reporting currency: SEK 2,500,000.</p>'+inputSalary(state.loanSalary??state.signupSalary??'')+button('Confirm and continue','checkDoc')+button('Save draft','saveLoan',true)+button('Try an offer code','offerCode',true));}
 else if(page==='doc'){h=panel('<p class="notice">'+(state.country==='Sweden'?'We need your amortisation statement.':'We need a statement for your current mortgage.')+'</p><p>Contact your current lender to request the document.</p>'+button('Exit application','exitLoan'));}
 else if(page==='exit'){h=panel('<p>Request the statement from your current lender before continuing.</p>'+button('Back to home','home'));}
 else if(page==='reviewloan'){h=panel('<p>Your details and documents are ready for review.</p>'+button('Submit application','submitLoan'));}
 else if(page==='submitted'){h=panel('<p>Your application has been received. Funding takes place later.</p>'+button('Simulate subsequent funding','fund'));}
 else if(page==='funded'){h=panel('<p>The simulated mortgage transfer is complete.</p>'+button('Back to overview','home'));}
 else if(page==='chat'){
  if(!state.chat){state.chat={version:'v2',id:crypto.randomUUID()};save();}
  const ch=state.chat;h=panel('<label>Assistant version<select id="version"><option '+(ch.version==='v1'?'selected':'')+'>v1</option><option '+(ch.version==='v2'?'selected':'')+'>v2</option></select></label><p>Choose a question to start a conversation.</p>'+Object.entries(text).map(([k,v])=>button(v[0],'ask-'+k,true)).join('')+
  (ch.intent?'<div class="chatline"><strong>Assistant</strong><p>'+text[ch.intent][ch.version==='v1'?1:2]+'</p>'+button(text[ch.intent][ch.version==='v1'?3:4],'handoff')+'</div>'+button('Ask again','retry',true)+button('That helped','feedback',true):''));
 }
 view.innerHTML=h;
}
function confirmIncome(){const n=salary();if(!n)return false;if(n!==state.signupSalary){state.signupSalary=n;state.income=classify(n);event('Annual Income Provided','account_signup',state.income);identify();save();}return true;}
function loanDetails(){return {transfer_reference:state.loan,transfer_offer_id:'OFFER-2041',property_type:state.property||'bostadsratt',mortgage_balance_sek:2500000};}
function payProps(){return {transfer_id:state.payId,transfer_currency:MARKETS[state.country][1],is_first_transfer:!state.hasPaid};}
function chatProps(){return {'[Agent] Agent Version':state.chat.version,conversation_id:state.chat.id,assistant_intent:state.chat.intent};}
function ask(intent,retry=false){const ch=state.chat;if(!retry){ch.id=crypto.randomUUID();ch.intent=intent;track('Banking Assistant Opened',chatProps());}track('[Agent] User Message',chatProps());const started=performance.now();setTimeout(()=>{if(ch.id!==state.chat?.id||page!=='chat')return;track('[Agent] AI Response',{...chatProps(),latency_ms:Math.round(performance.now()-started),input_tokens:63,output_tokens:91,model_version:'scripted-'+ch.version,simulated_cost_usd:0.0045});render();},350);save();}
function startSignup(){if(!state.signup)newAttempt('signup');once('Account Signup Started',state.signup,'account_signup');go('profile');}
function startPay(){if(!state.logged){state.next='pay';save();go('login');return;}newAttempt('payId');event('Start Money Transfer','send_money',payProps());go('recipient');}
function mortgage(ready){newAttempt('loan');state.ready=ready;delete state.loanSalary;save();identify();event(ready?'Mortgage Transfer Draft Resumed':'New Mortgage Transfer Selected','move_mortgage',loanDetails());event('Mortgage Transfer Page Viewed','move_mortgage',loanDetails());event('Mortgage Transfer Options Viewed','move_mortgage',loanDetails());go('options');}
const moneyExtras={browse:['Mortgage Products Browsed','Compare mortgages by property type.'],search:['Mortgage Help Searched','Search result: documents for your mortgage.'],faq:['Mortgage Transfer FAQ Read','Your current lender can provide the statement.'],offer:['Mortgage Rate Offer Viewed','A rate offer appears after your application is reviewed.'],recommend:['Mortgage Transfer Recommendation Opened','Gather the details of your current property.']};
view.addEventListener('change',e=>{if(e.target.id==='salary'&&page==='profile')confirmIncome();if(e.target.id==='version'){state.chat={version:e.target.value,id:crypto.randomUUID()};save();render();}});
view.addEventListener('click',e=>{
 const target=e.target.closest('[data-action],[data-to]');if(!target)return;e.preventDefault();const a=target.dataset.action||target.dataset.to;
 if(a==='reset'){const c=document.querySelector('#market').value,channel=document.querySelector('#source').value,code=MARKETS[c][0];const choices={paid:['google','cpc',code+'_'+(code==='ee'?'student_account':'private_account')+'_search_q4'],social:[code==='lt'?'facebook':'instagram','paid_social',code+'_'+(code==='lv'?'youth_account_signup':'everyday_banking_prospecting')+'_q4'],organic:['google','organic','organic_unattributed'],direct:['direct','direct','direct_unattributed']};const [utm_source,utm_medium,utm_campaign]=choices[channel];onceReady(()=>amplitude.reset());state={profileId:crypto.randomUUID(),country:c,surface:state.surface,firstTouch:{utm_source,utm_medium,utm_campaign}};save();identify();nav('sign');return;}
 if(['home','app','sign','pay','mort','chat'].includes(a)){nav(a);return;}
 if(a==='startSignup')startSignup();
 if(a==='commitIncome'&&confirmIncome())err('Annual income confirmed.');
 if(a==='saveSignup'&&confirmIncome()){state.draft=true;save();event('Signup Draft Saved','account_signup');go('saved');}
 if(a==='resume'){state.draft=true;save();event('Signup Resumed','account_signup');go('profile');}
 if(a==='details'&&confirmIncome()){once('Applicant Details Completed',state.signup,'account_signup',state.income);once('Identity Verification Started',state.signup,'account_signup');go('verify');}
 if(a==='createAccount'){enterIdentity();once('Identity Verification Completed',state.signup,'account_signup');once('Account Created',state.signup,'account_signup',state.income);state.draft=false;save();clearHandOff();go('account');}
 if(a==='startPay')startPay();
 if(a==='loginNow'){const code=document.querySelector('#demoCode').value.trim();if(!/^[a-zA-Z0-9-]{5,64}$/.test(code)){err('Use 5–64 letters, digits or hyphens.');return;}state.profileId=code;enterIdentity();track('Demo Login Completed');if(state.next==='pay'){delete state.next;save();startPay();}else go('app');}
 if(a==='chooseRecipient'){state.recipient=document.querySelector('#dest').value;save();event('Transfer Recipient Selected','send_money',payProps());go('amount');}
 if(a==='chooseAmount'){const n=document.querySelector('#amount').valueAsNumber;if(!(n>0&&n<=1000000)){err('Enter an amount between 1 and 1,000,000.');return;}state.amount=n;save();event('Transfer Amount Entered','send_money',payProps());once('Transfer Reviewed',state.payId,'send_money',payProps());go('reviewpay');}
 if(a==='send'&&state.payId){once('Complete Transfer',state.payId,'send_money',payProps());state.hasPaid=true;save();clearHandOff();go('receipt');}
 if(a==='ready'||a==='missing')mortgage(a==='ready');
 if(moneyExtras[a]){event(moneyExtras[a][0],'move_mortgage');document.querySelector('#tip').textContent=moneyExtras[a][1];}
 if(a==='startLoan'){state.property=document.querySelector('#house').value;save();once('Mortgage Transfer Application Started',state.loan,'move_mortgage',loanDetails());go('loan');}
 if(a==='saveLoan'||a==='offerCode'){event(a==='saveLoan'?'Mortgage Transfer Draft Saved':'Mortgage Rate Offer Code Entered','move_mortgage',loanDetails());err(a==='saveLoan'?'Draft saved.':'Demo code applied.');}
 if(a==='checkDoc'){const n=salary();if(!n)return;const method=!state.signupSalary?'entered_manually':state.signupSalary===n?'prefilled':'updated';state.loanSalary=n;save();event('Mortgage Income Details Confirmed','move_mortgage',{...loanDetails(),...classify(n),income_entry_method:method});event(state.ready?'Amortisation Statement Verified':'Amortisation Statement Prompt Viewed','move_mortgage',loanDetails());if(state.ready)once('Mortgage Transfer Review Opened',state.loan,'move_mortgage',loanDetails());go(state.ready?'reviewloan':'doc');}
 if(a==='exitLoan'){once('Mortgage Transfer Application Abandoned',state.loan,'move_mortgage',loanDetails());clearHandOff();go('exit');}
 if(a==='submitLoan'&&state.ready&&state.loan){once('Mortgage Transfer Application Submitted',state.loan,'move_mortgage',{...loanDetails(),...classify(state.loanSalary)});state.submitted=state.loan;save();clearHandOff();go('submitted');}
 if(a==='fund'&&state.loan===state.submitted&&state.loan){const rev=12500;once('Mortgage Transfer Funded',state.loan,'move_mortgage',{...loanDetails(),simulated_first_year_net_interest_sek:rev,reporting_currency:'SEK'},{revenue:rev,price:rev,quantity:1,revenueType:'simulated_first_year_net_interest',currency:'SEK'});go('funded');}
 if(a.startsWith('ask-'))ask(a.slice(4));
 if(a==='retry'){track('Retry Clicked',chatProps());ask(state.chat.intent,true);}
 if(a==='feedback'){track('Assistant Feedback Submitted',{...chatProps(),feedback:'helpful'});err('Thanks for your feedback.');}
 if(a==='handoff'){const ch=state.chat;state.handoff={...chatProps(),assistant_handoff_id:crypto.randomUUID()};track('Assistant Action Selected',state.handoff);save();if(ch.intent==='account_signup'){newAttempt('signup');go('sign').then(()=>{if(ch.version==='v2')startSignup();});}else if(ch.intent==='send_money'&&ch.version==='v2')startPay();else go(text[ch.intent][5]);}
});
render();
