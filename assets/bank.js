'use strict';
const baseURL=new URL(document.body.dataset.root,location.href);
const routes=window.DEMO_ROUTES, view=document.querySelector('#view');
let page=document.body.dataset.page;
const money=new Intl.NumberFormat('sv-SE');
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
function inputSalary(value=''){return '<label>Årsinkomst före skatt ('+MARKETS[state.country][1]+')<input class="amp-mask" autocomplete="off" type="number" step="1" min="1" max="20000000" id="salary" value="'+esc(value)+'"></label>';}
function salary(){const el=document.querySelector('#salary');const n=el.valueAsNumber;if(!Number.isFinite(n)||n<=0||n>20000000){err('Ange en fiktiv årsinkomst mellan 1 och 20 000 000.');return null;}return n;}
const text={
 account_signup:['Hur blir jag kund?','Du kan läsa om våra konton och sedan ansöka digitalt.','Ha dina inkomstuppgifter redo. Jag kan öppna ansökan åt dig.','Öppna kontoöversikten','Starta min ansökan','sign'],
 move_mortgage:['Vad behöver jag för att flytta bolånet?','Läs om bolån och vilka underlag du behöver.','Du behöver uppgifter om lånet och ett underlag från banken. Vi kan börja med ditt ärende.','Visa bolåneöversikten','Fortsätt till ansökan','mort'],
 send_money:['Hur skickar jag pengar?','Överföringar finns under betalningar.','Välj en mottagare och ange ett belopp. Jag öppnar överföringen.','Visa betalningar','Starta en överföring','pay']
};
function render(){
 let h='',fields='',cur=MARKETS[state.country][1];const income=state.income||{};
 if(['home','app'].includes(page)){
  const mobile=page==='app';if(mobile){state.surface='mobile_web_app';save();}
  h='<section class="balance"><p>Demokonto · Tillgängligt saldo</p><h2>24 850 <small>'+MARKETS[state.country][1]+'</small></h2></section><div class="grid">'+[['pay','Skicka pengar','Betalningar'],['mort','Flytta bolånet','Boende'],['sign','Öppna konto','Bli kund'],['chat','Fråga assistenten','Hjälp']].map(([k,t,label])=>'<a class="card" href="'+url(k)+'" data-to="'+k+'"><p class="eyebrow">'+label+'</p><h3>'+t+' →</h3></a>').join('')+'</div><details class="controls"><summary>Demoinställningar · '+esc(state.country)+'</summary><label>Marknad<select id="market">'+Object.keys(MARKETS).map(c=>'<option '+(c===state.country?'selected':'')+'>'+c+'</option>').join('')+'</select></label><p>En ny demoprofil använder vald marknad och kampanj.</p><label>Ingång<select id="source"><option value="paid">Betald sök</option><option value="social">Betald social</option><option value="organic">Organisk sök</option><option value="direct">Direkt</option></select></label>'+button('Starta ny demoprofil','reset',true)+'</details>';
 }else if(page==='sign'){
  if(!state.signup)newAttempt('signup');
  once('Account Landing Page Viewed',state.signup,'account_signup');
  h=panel('<h2>Privatkonto</h2><p>Samla dina betalningar och följ din ekonomi. Ansökan består av uppgifter och en simulerad identifiering.</p>'+button('Starta ansökan','startSignup')+(state.draft?button('Återuppta sparad ansökan','resume',true):''));
 }else if(page==='profile'){
  h=panel('<h2>Din profil</h2><p>Använd fiktiva uppgifter för att prova flödet.</p><label>Demoprofil<select id="alias"><option>Alex</option><option>Kim</option><option>Robin</option></select></label>'+inputSalary(state.signupSalary||'')+button('Bekräfta årsinkomst','commitIncome',true)+button('Fortsätt till identifiering','details')+button('Spara och avsluta','saveSignup',true));
 }else if(page==='saved'){h=panel('<p>Din demoprofil är sparad på den här enheten.</p>'+button('Återuppta ansökan','resume'));}
 else if(page==='verify'){h=panel('<p>Bekräfta den fiktiva profilen för att öppna kontot.</p>'+button('Bekräfta demoprofil','createAccount'));}
 else if(page==='account'){h=panel('<p>Ditt demokonto är redo. Prova att göra din första överföring.</p>'+button('Till betalningar','pay')+button('Flytta mitt bolån','mort',true));}
 else if(page==='login'){h=panel('<p>Fortsätt med din fiktiva profil. Använd samma demokod på en annan enhet för att koppla resan.</p><label>Demokod<input id="demoCode" class="amp-mask" value="'+esc(state.profileId)+'" maxlength="64" autocomplete="off"></label>'+button('Logga in i demokontot','loginNow')); }
 else if(page==='pay'){h=panel('<p>Gör en simulerad överföring till en sparad mottagare.</p>'+button(state.logged?'Ny överföring':'Logga in och starta','startPay'));}
 else if(page==='recipient'){h=panel('<label>Mottagare<select id="dest"><option>Alex Demo</option><option>Robin Demo</option><option>Eget sparkonto</option></select></label>'+button('Välj mottagare','chooseRecipient'));}
 else if(page==='amount'){h=panel('<label>Belopp ('+cur+')<input class="amp-mask" id="amount" type="number" min="1" max="1000000" value="250"></label>'+button('Granska överföring','chooseAmount'));}
 else if(page==='reviewpay'){h=panel('<p class="amp-mask">'+esc(state.recipient||'Demomottagare')+' · '+money.format(state.amount||0)+' '+cur+'</p>'+button('Bekräfta överföring','send'));}
 else if(page==='receipt'){h=panel('<p>Överföringen är registrerad i demomiljön.</p>'+button('Till min översikt','app'));}
 else if(page==='mort'){h=panel('<p>Fortsätt med en förberedd ansökan eller börja en ny för att se vilka handlingar som krävs.</p>'+button('Återuppta förberedd ansökan','ready')+button('Starta ny ansökan','missing',true)+'<details class="controls"><summary>Utforska bolån</summary>'+[['browse','Bläddra bland bolån'],['search','Sök efter underlag'],['faq','Läs vanliga frågor'],['offer','Visa ränteerbjudande'],['recommend','Öppna rekommendation']].map(([k,n])=>button(n,k,true)).join('')+'<p id="tip" aria-live="polite"></p></details>');}
 else if(page==='options'){h=panel('<label>Bostadstyp<select id="house"><option value="bostadsratt">Bostadsrätt</option><option value="villa">Villa</option><option value="fritidshus">Fritidshus</option><option value="radhus">Radhus</option><option value="lagenhet">Lägenhet</option></select></label>'+button('Påbörja låneansökan','startLoan'));}
 else if(page==='loan'){h=panel('<p>Bekräfta dina uppgifter för att fortsätta.</p><p>Exempel på lånebelopp: 2 500 000 SEK i rapporteringsvaluta.</p>'+inputSalary(state.loanSalary??state.signupSalary??'')+button('Bekräfta och fortsätt','checkDoc')+button('Spara utkast','saveLoan',true)+button('Prova erbjudandekod','offerCode',true));}
 else if(page==='doc'){h=panel('<p class="notice">'+(state.country==='Sweden'?'Vi behöver ditt amorteringsunderlag.':'Vi behöver ett underlag om ditt nuvarande bolån.')+'</p><p>Kontakta din nuvarande bank för att begära handlingen.</p>'+button('Avsluta ansökan','exitLoan'));}
 else if(page==='exit'){h=panel('<p>Begär underlaget från din nuvarande bank innan du fortsätter.</p>'+button('Till startsidan','home'));}
 else if(page==='reviewloan'){h=panel('<p>Uppgifterna och underlaget är redo för granskning.</p>'+button('Skicka in ansökan','submitLoan'));}
 else if(page==='submitted'){h=panel('<p>Din ansökan har tagits emot. Finansieringen är ett senare steg i kundresan.</p>'+button('Visa senare finansiering (demo)','fund'));}
 else if(page==='funded'){h=panel('<p>Den simulerade flytten av bolånet är slutförd.</p>'+button('Till översikten','home'));}
 else if(page==='chat'){
  if(!state.chat){state.chat={version:'v2',id:crypto.randomUUID()};save();}
  const ch=state.chat;h=panel('<label>Assistentversion<select id="version"><option '+(ch.version==='v1'?'selected':'')+'>v1</option><option '+(ch.version==='v2'?'selected':'')+'>v2</option></select></label><p>Välj en fråga för att starta en konversation.</p>'+Object.entries(text).map(([k,v])=>button(v[0],'ask-'+k,true)).join('')+
  (ch.intent?'<div class="chatline"><strong>Assistenten</strong><p>'+text[ch.intent][ch.version==='v1'?1:2]+'</p>'+button(text[ch.intent][ch.version==='v1'?3:4],'handoff')+'</div>'+button('Fråga igen','retry',true)+button('Det hjälpte','feedback',true):''));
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
const moneyExtras={browse:['Mortgage Products Browsed','Jämför lån för olika bostadstyper.'],search:['Mortgage Help Searched','Sökresultat: underlag för ditt bolån.'],faq:['Mortgage Transfer FAQ Read','Din nuvarande bank kan ta fram underlaget.'],offer:['Mortgage Rate Offer Viewed','Ett ränteerbjudande visas när ansökan har granskats.'],recommend:['Mortgage Transfer Recommendation Opened','Förbered uppgifterna om din nuvarande bostad.']};
view.addEventListener('change',e=>{if(e.target.id==='salary'&&page==='profile')confirmIncome();if(e.target.id==='version'){state.chat={version:e.target.value,id:crypto.randomUUID()};save();render();}});
view.addEventListener('click',e=>{
 const target=e.target.closest('[data-action],[data-to]');if(!target)return;e.preventDefault();const a=target.dataset.action||target.dataset.to;
 if(a==='reset'){const c=document.querySelector('#market').value,channel=document.querySelector('#source').value,code=MARKETS[c][0];const choices={paid:['google','cpc',code+'_'+(code==='ee'?'student_account':'private_account')+'_search_q4'],social:[code==='lt'?'facebook':'instagram','paid_social',code+'_'+(code==='lv'?'youth_account_signup':'everyday_banking_prospecting')+'_q4'],organic:['google','organic','organic_unattributed'],direct:['direct','direct','direct_unattributed']};const [utm_source,utm_medium,utm_campaign]=choices[channel];onceReady(()=>amplitude.reset());state={profileId:crypto.randomUUID(),country:c,surface:'mobile_web_app',firstTouch:{utm_source,utm_medium,utm_campaign}};save();identify();nav('sign');return;}
 if(['home','app','sign','pay','mort','chat'].includes(a)){nav(a);return;}
 if(a==='startSignup')startSignup();
 if(a==='commitIncome'&&confirmIncome())err('Årsinkomsten är bekräftad.');
 if(a==='saveSignup'&&confirmIncome()){state.draft=true;save();event('Signup Draft Saved','account_signup');go('saved');}
 if(a==='resume'){state.draft=true;save();event('Signup Resumed','account_signup');go('profile');}
 if(a==='details'&&confirmIncome()){once('Applicant Details Completed',state.signup,'account_signup',state.income);once('Identity Verification Started',state.signup,'account_signup');go('verify');}
 if(a==='createAccount'){enterIdentity();once('Identity Verification Completed',state.signup,'account_signup');once('Account Created',state.signup,'account_signup',state.income);state.draft=false;save();clearHandOff();go('account');}
 if(a==='startPay')startPay();
 if(a==='loginNow'){const code=document.querySelector('#demoCode').value.trim();if(!/^[a-zA-Z0-9-]{5,64}$/.test(code)){err('Använd 5–64 bokstäver, siffror eller bindestreck.');return;}state.profileId=code;enterIdentity();track('Demo Login Completed');if(state.next==='pay'){delete state.next;save();startPay();}else go('app');}
 if(a==='chooseRecipient'){state.recipient=document.querySelector('#dest').value;save();event('Transfer Recipient Selected','send_money',payProps());go('amount');}
 if(a==='chooseAmount'){const n=document.querySelector('#amount').valueAsNumber;if(!(n>0&&n<=1000000)){err('Ange ett belopp mellan 1 och 1 000 000.');return;}state.amount=n;save();event('Transfer Amount Entered','send_money',payProps());once('Transfer Reviewed',state.payId,'send_money',payProps());go('reviewpay');}
 if(a==='send'&&state.payId){once('Complete Transfer',state.payId,'send_money',payProps());state.hasPaid=true;save();clearHandOff();go('receipt');}
 if(a==='ready'||a==='missing')mortgage(a==='ready');
 if(moneyExtras[a]){event(moneyExtras[a][0],'move_mortgage');document.querySelector('#tip').textContent=moneyExtras[a][1];}
 if(a==='startLoan'){state.property=document.querySelector('#house').value;save();once('Mortgage Transfer Application Started',state.loan,'move_mortgage',loanDetails());go('loan');}
 if(a==='saveLoan'||a==='offerCode'){event(a==='saveLoan'?'Mortgage Transfer Draft Saved':'Mortgage Rate Offer Code Entered','move_mortgage',loanDetails());err(a==='saveLoan'?'Utkastet är sparat.':'Demokoden har registrerats.');}
 if(a==='checkDoc'){const n=salary();if(!n)return;const method=!state.signupSalary?'entered_manually':state.signupSalary===n?'prefilled':'updated';state.loanSalary=n;save();event('Mortgage Income Details Confirmed','move_mortgage',{...loanDetails(),...classify(n),income_entry_method:method});event(state.ready?'Amortisation Statement Verified':'Amortisation Statement Prompt Viewed','move_mortgage',loanDetails());if(state.ready)once('Mortgage Transfer Review Opened',state.loan,'move_mortgage',loanDetails());go(state.ready?'reviewloan':'doc');}
 if(a==='exitLoan'){once('Mortgage Transfer Application Abandoned',state.loan,'move_mortgage',loanDetails());clearHandOff();go('exit');}
 if(a==='submitLoan'&&state.ready&&state.loan){once('Mortgage Transfer Application Submitted',state.loan,'move_mortgage',{...loanDetails(),...classify(state.loanSalary)});state.submitted=state.loan;save();clearHandOff();go('submitted');}
 if(a==='fund'&&state.loan===state.submitted&&state.loan){const rev=12500;once('Mortgage Transfer Funded',state.loan,'move_mortgage',{...loanDetails(),simulated_first_year_net_interest_sek:rev,reporting_currency:'SEK'},{revenue:rev,price:rev,quantity:1,revenueType:'simulated_first_year_net_interest',currency:'SEK'});go('funded');}
 if(a.startsWith('ask-'))ask(a.slice(4));
 if(a==='retry'){track('Retry Clicked',chatProps());ask(state.chat.intent,true);}
 if(a==='feedback'){track('Assistant Feedback Submitted',{...chatProps(),feedback:'helpful'});err('Tack för din återkoppling.');}
 if(a==='handoff'){const ch=state.chat;state.handoff={...chatProps(),assistant_handoff_id:crypto.randomUUID()};track('Assistant Action Selected',state.handoff);save();if(ch.intent==='account_signup'){newAttempt('signup');go('sign').then(()=>{if(ch.version==='v2')startSignup();});}else if(ch.intent==='send_money'&&ch.version==='v2')startPay();else go(text[ch.intent][5]);}
});
render();
