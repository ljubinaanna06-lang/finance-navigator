const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const external=[];page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**/*',r=>r.abort());
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href);
 const check=async()=>{const rows=await page.evaluate(()=>compute());assert.equal(rows.length,12);const p=await page.evaluate(()=>Object.fromEntries(ids.map(id=>[id,num(id)])));let cash=p.opening,prev=0;for(let i=0;i<12;i++){const revenue=p.revenue*(1+p.growth/100)**i;const expense=revenue*(p.variable+p.tax)/100+p.fixed;const receipts=revenue*p.paid/100+prev*(1-p.paid/100);cash+=receipts-expense;for(const [key,v] of Object.entries({revenue,profit:revenue-expense,receipts,flow:receipts-expense,cash}))assert.ok(Math.abs(rows[i][key]-v)<0.0001,key);prev=revenue;}return rows;};
 const font=await page.evaluate(async()=>{const a=await document.fonts.load('400 16px "Manrope Variable"','Финансы');const b=await document.fonts.load('800 16px "Manrope Variable"','Finance');return {a:a.length,b:b.length,loaded:[...a,...b].every(f=>f.status==='loaded'),family:getComputedStyle(document.body).fontFamily};});assert.ok(font.a&&font.b&&font.loaded&&font.family.includes('Manrope Variable'));console.log('PASS local Manrope Cyrillic and Latin font loading');
 const base=await check();assert.equal(base[0].profit,210000);assert.equal(base[0].cash,410000);
 for(const scenario of ['growth','stress','base']){await page.selectOption('#scenario',scenario);await check();}
 console.log('PASS three scenarios and independent monthly calculations');
 await page.fill('#simFixed','100000');await page.fill('#simVariable','1');await page.fill('#simPaid','5');await page.click('#applySim');
 const result=await page.evaluate(()=>({rows:latest,base:compute()}));assert.ok(Math.abs(result.rows.reduce((s,r)=>s+r.profit,0)-result.base.reduce((s,r)=>s+r.profit,0)-1200000-result.base.reduce((s,r)=>s+r.revenue,0)/100)<0.0001);
 assert.ok(result.rows[11].cash>result.base[11].cash);await page.click('#returnBase');
 console.log('PASS simulator and return');
 await page.fill('#revenue','');assert.equal(await page.locator('#mRevenue').textContent(),'—');assert.ok(await page.locator('#export').isDisabled());
 await page.fill('#revenue','0');assert.equal(await page.locator('#mMargin').textContent(),'н/д');
 await page.fill('#reserve','-1');assert.ok(await page.locator('#export').isDisabled());
 await page.click('#reset');await check();
 await page.fill('#growth','5');await page.reload();assert.equal(await page.inputValue('#growth'),'5');
 await page.evaluate(()=>localStorage.setItem('finance-navigator-inputs',JSON.stringify({revenue:-1,growth:3,variable:40,fixed:600000,tax:6,paid:80,opening:500000,reserve:600000})));await page.reload();await check();assert.equal(await page.evaluate(()=>num('revenue')),1500000);
 console.log('PASS invalid input, zero revenue, reset and storage validation');
 for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);}
 await page.click('#reset');
 for(const [id,value] of [['growth','-100'],['variable','100'],['tax','100'],['paid','0']])await page.fill('#'+id,value);
 const boundary=await check();assert.equal(boundary[1].revenue,0);assert.equal(boundary[0].receipts,0);assert.equal(boundary[1].receipts,1500000);
 await page.click('#reset');await page.fill('#revenue','1e308');await page.fill('#growth','100');assert.ok(await page.locator('#export').isDisabled());
 await page.click('#reset');await page.fill('#growth','5');
 const isolated=await browser.newPage();await isolated.goto(page.url());assert.equal(await isolated.inputValue('#growth'),'3');await isolated.close();
 await page.click('#reset');const expected=await page.evaluate(()=>latest);
 const download=page.waitForEvent('download');await page.click('#export');const file=await download;assert.equal(file.suggestedFilename(),'finance-navigator-plan.csv');
 const csv=require('node:fs').readFileSync(await file.path(),'utf8').replace(/^\uFEFF/,'').split(/\r?\n/);
 assert.equal(csv.length,13);assert.ok(csv[0].includes('Чистая прибыль'));
 const keys=['month','revenue','variable','fixed','tax','profit','receipts','flow','cash'];
 csv.slice(1).forEach((line,i)=>line.split(';').forEach((v,j)=>assert.ok(Math.abs(Number(v.replace(',','.'))-expected[i][keys[j]])<=0.00501)));
 assert.deepEqual(external,[]);console.log('PASS boundary calculations, overflow, isolated browser and CSV values; no external requests');
 assert.deepEqual(errors,[]);console.log('PASS responsive widths, CSV download and no JavaScript errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
