const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER}), page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
page.on('pageerror',e=>console.log('PAGE ERROR:',e));
page.on('console',e=>{if(e.type()==='error'||e.type()==='warning')console.log(e.type(),e.text());});
await page.goto(pathToFileURL(process.env.STUDIO_FILE||process.cwd()+'/perspective-studio.html').href);
for(const [width,height] of [[1440,900],[1280,720],[1024,768],[850,620],[1920,1080]]){
await page.setViewportSize({width,height});await page.waitForTimeout(500);
console.log(width,height,await page.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,...['cv','ruler','plot','toolbar','panel'].map(id=>{const e=document.getElementById(id);return [e.clientWidth,e.clientHeight,e.scrollWidth,e.scrollHeight]})]));
await page.screenshot({path:'/tmp/studio-'+width+'.png'});
}
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
