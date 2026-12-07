const { chromium } = require('playwright');
const {randomInt} = require('node:crypto');
const base = 'https://mehdi-bada-ampli.github.io/swedbank-mobile-demo/';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const key = process.env.AMPLITUDE_API_KEY;
if (!key) throw Error('Configure AMPLITUDE_API_KEY as an Actions secret.');
const proxyUrl = process.env.SWEDEN_PROXY_URL;
const proxy = proxyUrl ? new URL(proxyUrl) : null;

async function visit(browser, index) {
  const context = await browser.newContext({locale:'en-SE', timezoneId:'Europe/Stockholm',
    viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    await context.addInitScript(({base,key}) => {
      if (location.origin === new URL(base).origin) localStorage.setItem('demo-analytics-project',key);
    }, {base,key});
    const p = await context.newPage();
    let replayUploads=0;
    p.on('response', r => {
      const host=new URL(r.url()).hostname;
      if (host==='api-sr.amplitude.com'
        && r.request().method()==='POST' && r.ok()) replayUploads++;
    });
    const click = async action => {
      await pause(randomInt(200,650));
      await p.locator('[data-action="'+action+'"]').click({timeout:12000});
    };
    await p.goto(base+'?utm_source=workshop&utm_medium=synthetic&utm_campaign=se_demo_bots',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.bankSDK?.analytics && window.bankSDK?.replay,null,{timeout:45000});
    const intent=['account_signup','send_money','move_mortgage'][index%3];
    const complete=index%5<3;
    if(index%2===0){
      await p.locator('[data-nav="chat"]').click();
      await p.selectOption('#version',index%4===0?'v1':'v2');
      await click('ask-'+intent);await p.locator('[data-action="handoff"]').waitFor();
      await click('handoff');
    }else{
      await p.locator('[data-nav="'+({account_signup:'sign',send_money:'pay',move_mortgage:'mort'}[intent])+'"]').click();
    }
    await p.waitForFunction(()=>!['home','chat'].includes(document.body.dataset.page));
    if(intent==='account_signup'){
      if(index%4!==2) await click('startSignup');
      await p.locator('#salary').fill(String(randomInt(300,1000)*1000));
      if(complete){await click('details');await click('createAccount');}
      else await click('saveSignup');
    }else if(intent==='send_money'){
      if(index%4!==2) await click('startPay');
      await click('loginNow');await click('chooseRecipient');
      if(complete){await click('chooseAmount');await click('send');}
    }else{
      await click(complete?'ready':'missing');await click('startLoan');
      await p.locator('#salary').fill('620000');await click('checkDoc');
      await click(complete?'submitLoan':'exitLoan');
    }
    await p.evaluate(()=>amplitude.flush().promise);
    await pause(9000);
    const replayId=await p.evaluate(()=>amplitude.getDeviceId()+'/'+amplitude.getSessionId());
    console.log(JSON.stringify({visit:index+1,intent,complete,replayUploads,replayId}));
    return replayUploads;
  } finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,
    proxy:proxy?{server:proxy.origin,username:decodeURIComponent(proxy.username),password:decodeURIComponent(proxy.password)}:undefined,
    args:process.env.LOCAL_DEMO_TEST?['--ignore-certificate-errors','--no-sandbox']:[]});
  try{
    const geo=await browser.newPage();
    await geo.goto('https://ipinfo.io/country?run='+Date.now());
    const country=(await geo.locator('body').innerText()).trim();
    if(country!=='SE')throw Error('Swedish browser egress required. Observed '+country.slice(0,30));
    await geo.close();
    const total=Number(process.env.VISITS||50);
    const start=randomInt(0,30);
    const visits=Array.from({length:total},(_,i)=>start+i);
    for(let i=visits.length-1;i>0;i--){const j=randomInt(i+1);[visits[i],visits[j]]=[visits[j],visits[i]];}
    let next=0,uploads=0,failures=0;
    await Promise.all(Array.from({length:Math.min(5,total)},async()=>{
      while(next<total){const i=next++;try{const accepted=await visit(browser,visits[i]);uploads+=accepted;}
        catch(e){failures++;console.error('Visit failed',i+1,String(e.message).split('\n')[0]);}}
    }));
    console.log({total,failures,replayUploadResponses:uploads});
    if(failures||!uploads)process.exitCode=1;
  }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
