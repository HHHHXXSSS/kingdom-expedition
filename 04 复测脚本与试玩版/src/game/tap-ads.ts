import type { SaveData } from './save';
import { audio } from './audio';

interface Video {
  load(): Promise<void>;
  show(): Promise<void>;
  onClose(fn:(r?:{isEnded:boolean})=>void):void;
  onError(fn:()=>void):void;
}
type Host = {createRewardedVideoAd?: (opts:object)=>Video};
let video: Video | undefined;
let finish: ((result:string)=>void) | undefined;
export const adBusy = () => !!finish;

export function available() {
  if (video) return true;
  try {
    const host = (window as Window & {tap?:Host}).tap;
    const ad = host?.createRewardedVideoAd?.({});
    if (!ad) return false;
    ad.onClose(r=>finish?.(r?.isEnded === true ? '' : '未完整观看，未领取奖励'));
    ad.onError(()=>finish?.('广告暂不可用，请稍后再试'));
    video = ad;
    return true;
  } catch { return false; }
}

export function quota(save:SaveData) {
  const day = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  return save.ads.day === day ? {...save.ads} : {day,draw:0,double:0};
}

export function watch(toast:(msg:string)=>void, grant:()=>void) {
  if (finish) return;
  const ad = video;
  if (!ad) return toast('广告暂不可用');
  const muted = saveMute();
  document.body.inert = true;
  const done = (message:string) => {
    if (finish !== done) return;
    finish = undefined;
    clearTimeout(timer);
    document.body.inert = false;
    muted();
    if (message) toast(message);
    else grant();
  };
  finish = done;
  const timer = window.setTimeout(()=>done('广告响应超时，请重试'),120000);
  void (async()=>{
    try {
      await ad.load();
      if (finish === done) await ad.show();
    } catch { done('广告暂不可用，请稍后再试'); }
  })();
}

function saveMute() {
  audio.duck(0);
  return () => audio.duck(document.getElementById('court')?.hidden ? 0.5 : 1);
}
