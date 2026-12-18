import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)(process.env.NODE_PATH?process.env.NODE_PATH+'/playwright':'playwright')
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'}),k='kingdom-expedition.v1',out={}
function t(i,v,s){console.log(i,v,s);out[i]=[v?'通过':'失败',s]}
try{
let p=await b.newPage({viewport:{width:390,height:844}})
p.setDefaultTimeout(3500)
await p.route('**/*',r=>{let s=new URL(r.request().url()).pathname,path='build'+(s==='/'?'/index.html':s);if(path.endsWith('.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path,'utf8').replace('this.lastShoot=e;','this.lastShoot=e;window.shots=(window.shots||0)+1;').replace('startRun(e,s=!1){','startRun(e,s=!1){window.gameQA=this;').replace('f.connect(this.sfxBus),','f.connect(this.sfxBus),i===.08&&o===.038&&(()=>{let a=l.createAnalyser();f.connect(a);setTimeout(()=>{let v=new Float32Array(2048);a.getFloatTimeDomainData(v);window.peak=Math.max(window.peak||0,...v)},35)})(),')});return fs.existsSync(path)?r.fulfill({path}):r.abort()})
await p.goto('http://localhost/')

await p.click('#title-mute');await p.reload();await p.click('#title-mute');await p.click('#btn-start');await p.waitForTimeout(1600)
let peak=await p.evaluate(()=>window.peak);t(34,peak>0,'射击音效增益节点峰值 '+peak+'，未人工听音')
await p.evaluate(()=>{let g=window.gameQA;g.save.growth.front=7;g.save.growth.cleared=28;g.startRun(12,true)})
let values=[]
for(let i=0;i<4;i++){
values.push(await p.evaluate(()=>{let g=window.gameQA;g.distance=g.nextBossAt;g.step(16);let gold=g.save.gold;g.damageTarget(g.boss,g.boss.hp,'#fff');g.step(2200);return g.save.gold-gold}))
await p.click('[data-relic=ruby]')
}
let bank=()=>p.evaluate(()=>window.gameQA.save.gold),x=await bank()
for(let i=0;i<2;i++){await p.keyboard.press('p');await p.waitForSelector('#pause');await p.click('#btn-resume')}
t(32,values[3]===3600&&x===await bank(),'四胜入账 '+values+'，两次开关暂停面板 '+x+' → '+await bank())
}finally{fs.writeFileSync('补充实测.json',JSON.stringify(out,null,2));await b.close()}
