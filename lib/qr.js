import qrcode from '../vendor/qrcode-generator.js';
import jsQR from '../vendor/jsqr.js';

const roomId=/^[a-f0-9]{32}$/;
export function inviteUrl(id,base){
  if(!roomId.test(id))throw Error('Invalid room');
  const url=new URL('./',base);url.hash='join='+id;return url.href;
}
export function parseInvite(text,base){
  const raw=String(text??'').trim();
  if(roomId.test(raw))return raw;
  try {
    const url=new URL(raw), app=new URL('./',base);
    if(url.origin!==app.origin||(url.pathname!==app.pathname&&url.pathname!==app.pathname+'index.html')||url.username||url.password||url.search)return null;
    return url.hash.match(/^#join=([a-f0-9]{32})$/)?.[1]??null;
  }catch{return null}
}
export function makeQr(value){
  const code=qrcode(0,'M');code.addData(value,'Byte');code.make();
  const count=code.getModuleCount(),quiet=4;
  return {count,quiet,dark:(r,c)=>code.isDark(r,c)};
}
export function paintQr(canvas,value){
  const q=makeQr(value),unit=8,extent=q.count+q.quiet*2;
  canvas.width=canvas.height=extent*unit;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#141a14';
  for(let r=0;r<q.count;r++)for(let c=0;c<q.count;c++)if(q.dark(r,c))ctx.fillRect((c+q.quiet)*unit,(r+q.quiet)*unit,unit,unit);
}
export const decodeQr=(rgba,width,height)=>jsQR(rgba,width,height,{inversionAttempts:'attemptBoth'})?.data??null;
