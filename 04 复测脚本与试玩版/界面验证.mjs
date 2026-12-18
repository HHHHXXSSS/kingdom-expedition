import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)(process.env.NODE_PATH?process.env.NODE_PATH+'/playwright':'playwright')
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'}),k='kingdom-expedition.v1',out={}
function t(i,v,s){console.log(i,v,s);out[i]=[v?'通过':'失败',s]}
try{
let p=await b.newPage({viewport:{width:390,height:844}})
p.setDefaultTimeout(3500)
await p.route('**/*',r=>{let s=new URL(r.request().url()).pathname,path='build'+(s==='/'?'/index.html':s);if(path.endsWith('.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path,'utf8').replace('this.lastShoot=e;','this.lastShoot=e;window.shots=(window.shots||0)+1;')});return fs.existsSync(path)?r.fulfill({path}):r.abort()})
await p.goto('http://localhost/')
let click=x=>p.click('#'+x),wait=x=>p.waitForTimeout(x),dist=async()=>Number(await p.innerText('#hud-dist')),read=()=>p.evaluate(k=>localStorage[k],k),name=()=>p.inputValue('#name-input')
await click('title-mute');await p.reload();let a=await p.getAttribute('#title-mute','aria-label');t(33,a==='取消静音','刷新后按钮为'+a)
await click('title-mute');await click('btn-start');await wait(1700)
let n=await p.evaluate(()=>window.shots);t(34,n>0,'恢复声音后触发射击音效 '+n+' 次，未人工听音')
await p.keyboard.press('p');await p.waitForSelector('#pause');let d=await dist();await wait(5000);let e=await dist();t(1,e===d,'暂停前后 '+d+' → '+e+' 米')
await p.keyboard.press('Escape');await wait(800);t(2,await p.isHidden('#pause')&&await dist()>d,'Esc 后距离 '+await dist()+' 米')
await p.keyboard.press('p');await p.waitForSelector('#pause')
let merit=async()=>JSON.parse(await read()).growth.merit
let x=await merit();await p.evaluate(()=>{for(let i=0;i<6;i++){Object.defineProperty(document,'hidden',{configurable:true,value:!!(i%2)});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))}})
let y=await merit();t(41,x===y,'模拟切换3轮，军功 '+x+' → '+y)
await click('btn-quit');await wait(400);let z=await merit();await p.reload();t(42,z===y&&await merit()===y,'撤回及刷新后军功 '+z+' → '+await merit())
let field=p.locator('#name-input');await field.fill('一二三四五六七八九十');await field.blur();await p.reload();t(35,await name()==='一二三四五六七八九十',await name());await field.focus();await p.keyboard.press('End');await p.keyboard.insertText('甲');t(36,(await name()).length===10,'追加后 '+await name())
for(let [i,s] of [[37,'{'],[38,'{"v":4,"levels":[]}'],[39,'{"v":5,"levels":{},"gold":999}']]){
await p.evaluate(([k,s])=>{localStorage[k]=s;localStorage[k+'.backup']=JSON.stringify({v:4,levels:{},name:'备份军团',gold:888})},[k,s]);await p.reload();await wait(250)
await p.screenshot({path:'存档验证'+i+'.png'})
if(i<39)t(i,await name()==='备份军团','刷新后名号为'+await name())
else{let msg=await p.textContent('#toast');t(39,msg.includes('较新'),msg);await click('title-mute');t(40,await read()===s,'静音后原文 '+await read())}}
await p.evaluate(()=>localStorage.clear());await p.setViewportSize({width:320,height:568});await p.reload();await wait(450);await p.screenshot({path:'竖屏开始.png'});await click('btn-start');await wait(800);t(43,await dist()>0,'点击开始后推进 '+await dist()+' 米')
await p.setViewportSize({width:844,height:390});await p.keyboard.press('p');await p.waitForSelector('#pause');await wait(350);let rect=await p.locator('#btn-resume').boundingBox();await p.screenshot({path:'横屏暂停.png'});await click('btn-resume');t(44,rect.y>=0&&rect.y+rect.height<=390&&await p.isHidden('#pause'),'按钮纵向范围 '+Math.round(rect.y)+'–'+Math.round(rect.y+rect.height)+' px')
}finally{fs.writeFileSync('界面实测.json',JSON.stringify(out,null,2));await b.close()}
