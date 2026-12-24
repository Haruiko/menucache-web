import assert from 'node:assert/strict';
import {test} from 'node:test';
import {inviteUrl,parseInvite,makeQr,decodeQr,paintQr} from '../lib/qr.js';

const base='https://haruiko.github.io/menucache-web/';
const id='a1b2c3d4e5f60123456789abcdef0123';
const url=base+'#join='+id;
test('invite links are exact, shareable, and reject foreign or malformed codes',()=>{
 assert.equal(inviteUrl(id,base+'index.html'),url);
 assert.equal(parseInvite(url,base),id);
 assert.equal(parseInvite(id,base),id);
 assert.equal(parseInvite(base+'index.html#join='+id,base),id);
 for(const s of ['invalid','https://example.com/#join='+id,'https://haruiko.github.io/other/#join='+id,base+'?evil=1#join='+id,base+'#join='+id+'extra'])assert.equal(parseInvite(s,base),null);
 assert.throws(()=>inviteUrl('invalid',base));
});
test('real QR encoder and decoder round-trip a private invite through pixels',()=>{
 const q=makeQr(url),unit=7,width=(q.count+2*q.quiet)*unit;
 const pixels=new Uint8ClampedArray(width*width*4).fill(255);
 for(let r=0;r<q.count;r++)for(let c=0;c<q.count;c++)if(q.dark(r,c)){
  for(let y=(r+q.quiet)*unit;y<(r+q.quiet+1)*unit;y++)for(let x=(c+q.quiet)*unit;x<(c+q.quiet+1)*unit;x++){
   const i=(y*width+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=0;
  }
 }
 assert.equal(decodeQr(pixels,width,width),url);
 assert.equal(parseInvite(decodeQr(pixels,width,width),base),id);
 assert.equal(decodeQr(new Uint8ClampedArray(32*32*4).fill(255),32,32),null);
 const ctx={fillRect(){},fillStyle:''},canvas={getContext:()=>ctx};
 paintQr(canvas,url);assert.equal(canvas.width,canvas.height);assert.ok(canvas.width>200);
});
