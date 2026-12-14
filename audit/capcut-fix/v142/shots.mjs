import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const EXE='/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await chromium.launch({executablePath:EXE,args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:1920,height:1080}});
await ctx.addInitScript(()=>{
  for(const k of ['vidora.terms.v1','vidora.onboarding.v1','vidora.updates.v1','vidora.envcheck.v1']) localStorage.setItem(k,'1');
  const now=Date.now();
  localStorage.setItem('vidora.accounts.v1',JSON.stringify([{createdAt:now,email:'kingaamir022@gmail.com',hash:'x',salt:'y',plan:'ultra',planExpiresAt:null}]));
  localStorage.setItem('vidora.session.v1',JSON.stringify({email:'kingaamir022@gmail.com',createdAt:now,expiresAt:now+86400000}));
});
const page=await ctx.newPage(); let errs=0;
page.on('pageerror',e=>{errs++;console.log('PAGEERROR',e.message)});
await page.goto('http://127.0.0.1:5200/'); await page.waitForTimeout(2000);
await page.getByTestId('sidebar-owner-entry').click(); await page.waitForTimeout(1200);
const mods=[['Dashboard','dashboard.png',/Total users|Revenue/],['Users','users.png',/kingaamir022/],['Payments','payments.png',/Approval queue/],['Templates','templates.png',/Owner templates|Overrides/],['Plans & Pricing','plans.png',/PKR/],['App Settings','settings.png',/Maintenance/],['Security','security.png',/TOTP|2-step/],['Reports','reports.png',/Daily|Monthly/]];
let checks=0,fails=[];
for(const [label,file,re] of mods){
  await page.getByTestId('owner-panel').getByRole('button',{name:label,exact:false}).first().click({timeout:10000}).catch(e=>console.log('click fail',label,e.message));
  await page.waitForTimeout(700);
  const t=await page.evaluate(()=>document.body.innerText);
  checks++; const ok=re.test(t); console.log(ok?'PASS':'FAIL',label); if(!ok)fails.push(label);
  await page.screenshot({path:path.join(OUT,file)}); console.log('shot',file);
}
console.log(`checks ${checks-fails.length}/${checks} pageErrors=${errs}`);
await browser.close();
