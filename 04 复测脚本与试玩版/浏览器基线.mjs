import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright')
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'}),log=[],k='kingdom-expedition.v1'
try{
for(let [id,width,height,levels] of [['desktop',1366,768],['mobile',390,844],['control',390,844,null],['fault',390,844,'bad']]){
let p=await b.newPage({viewport:{width,height}})
p.setDefaultTimeout(4000)
await p.route('**/*',r=>{let s=new URL(r.request().url()).pathname;let path='build'+(s==='/'?'/index.html':s);return fs.existsSync(path)&&fs.statSync(path).isFile()?r.fulfill({path}):r.abort()})
await p.goto('http://localhost/')
let shot=async n=>p.screenshot({path:({desktop:'桌面暂停',mobile:'窄屏暂停',control:'正常恢复',fault:'异常覆盖'})[id]+n+'.png'})
let row={id,width,height,chrome:b.version(),date:new Date().toISOString()};log.push(row)
if(levels===undefined){
await p.click('#btn-start');await p.waitForTimeout(800);await p.keyboard.press('p');await p.waitForSelector('#pause');row.paused=true;await shot('');await p.click('#btn-resume');await p.waitForSelector('#pause',{state:'hidden'});row.resumed=true
}else{
await p.evaluate(([k,levels])=>{localStorage[k+'.backup']=JSON.stringify({v:4,levels:{},name:'备份军团',gold:888});localStorage[k]=JSON.stringify({v:4,levels})},[k,levels])
await p.reload();await p.waitForTimeout(500);row.loaded=await p.inputValue('#name-input');await shot('');await p.click('#title-mute');row.backup=await p.evaluate(k=>localStorage[k+'.backup'],k);await p.reload();row.after=await p.inputValue('#name-input')
}
console.log(row);await p.close()
}
}finally{fs.writeFileSync('浏览器基线.json',JSON.stringify(log,null,2));await b.close()}
