import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const OUT = path.dirname(fileURLToPath(import.meta.url));
const EXE='/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await chromium.launch({executablePath:EXE,args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
await ctx.addInitScript(()=>{
  for(const k of ['vidora.terms.v1','vidora.onboarding.v1','vidora.updates.v1','vidora.envcheck.v1']) localStorage.setItem(k,'1');
  const now=Date.now();
  localStorage.setItem('vidora.accounts.v1',JSON.stringify([{createdAt:now,email:'kingaamir022@gmail.com',hash:'x',salt:'y',plan:'ultra',planExpiresAt:null}]));
  localStorage.setItem('vidora.session.v1',JSON.stringify({email:'kingaamir022@gmail.com',createdAt:now,expiresAt:now+86400000}));
});
const page=await ctx.newPage(); let errs=0;
page.on('pageerror',e=>{errs++;console.log('PAGEERROR',e.message)});
let checks=0,fails=[];
async function check(label,re,file){
  checks++; const t=await page.evaluate(()=>document.body.innerText);
  const ok=re.test(t); console.log(ok?'PASS':'FAIL',label); if(!ok)fails.push(label);
  if(file){await page.screenshot({path:path.join(OUT,file)}); console.log('shot',file);}
}
await page.goto('http://127.0.0.1:5200/'); await page.waitForTimeout(2500);
await check('mobile home',/New project/,'home.png');
await page.getByRole('button',{name:'Templates',exact:true}).last().click(); await page.waitForTimeout(900);
await check('mobile templates',/Use template/,'templates.png');
await page.getByRole('button',{name:'Me',exact:true}).click(); await page.waitForTimeout(900);
await check('mobile me jazzcash',/03287468640/,'profile.png');
await page.getByRole('button',{name:'Home',exact:true}).click(); await page.waitForTimeout(600);
await page.getByRole('button',{name:/New project/}).click(); await page.waitForTimeout(1500);
await check('mobile editor',/Export/,'editor.png');
await page.getByRole('button',{name:'Effects',exact:true}).click(); await page.waitForTimeout(900);
await check('mobile effects sheet',/Trending|Video effects/,'editor-effects.png');
console.log(`checks ${checks-fails.length}/${checks} pageErrors=${errs}`);
await browser.close();
