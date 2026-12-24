import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {parseCatalog} from '../lib/catalog.js';

// Minimal DOM harness exercises the actual UI event handlers without needing a browser binary.
class Element {
  constructor(tag,content=''){this.tagName=tag;this.children=[];this.attributes={};this.listeners={};this.style={};this.content=content;this.value='';this.hidden=false}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(k,v){this.attributes[k]=String(v)}
  getAttribute(k){return this.attributes[k]}
  addEventListener(k,fn){this.listeners[k]=fn}
  get textContent(){return this.content+this.children.map(n=>n.textContent).join('')}
  set textContent(v){this.content=String(v);this.children=[]}
  click(){assert.ok(!this.disabled);return this.listeners.click?.({currentTarget:this,target:this})}
  change(v){this.value=v;this.listeners.input?.({currentTarget:this,target:this})}
}
const elements=Object.fromEntries(['main','top','footer','toast'].map(i=>[i,new Element('div')]));
const stored=new Map();
globalThis.Node=Element;
globalThis.document={createElement:t=>new Element(t),createTextNode:t=>new Element('#text',t),getElementById:id=>elements[id]};
globalThis.window={scrollY:0,scrollTo(){},addEventListener(){},matchMedia:()=>({matches:false})};
Object.defineProperty(globalThis,'navigator',{value:{standalone:false},configurable:true});
globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
globalThis.alert=message=>{throw Error(message)};globalThis.confirm=()=>true;
const raw=readFileSync(new URL('../catalog-fallback.json',import.meta.url),'utf8');
let offline=false;
globalThis.fetch=async url=>{if(offline&&url.startsWith('https:'))throw Error('offline');return {ok:true,text:async()=>raw}};
const settle=()=>new Promise(r=>setTimeout(r,20));
const descendants=n=>[n,...n.children.flatMap(descendants)];
const find=(pred,root=elements.main)=>{const v=descendants(root).find(pred);assert.ok(v,'Element not found');return v};
const click=(label,root=elements.main)=>find(n=>n.tagName==='button'&&(n.textContent===label||n.getAttribute('aria-label')===label),root).click();
const field=label=>find(n=>n.getAttribute('aria-label')===label);
const has=(value,root=elements.main)=>assert.ok(root.textContent.includes(value),root.textContent);
test('actual web application handlers: menu, order, personal price, server view and offline refresh',async()=>{
  await import('../app.js');await settle();
  has('Online menu');has('Botejyu');has('Communal by Variables');
  find(n=>n.tagName==='button'&&n.textContent.includes('Communal by Variables')).click();
  field('Search dishes').change('Latte');
  click('Add Latte');click('Increase quantity');
  find(n=>n.tagName==='textarea').change('Hot please');
  click('Edit price');field('Price in pesos').value='180';click('Save price');click('Add 2 to order · ₱360',elements.footer);
  has('Added · 2 × Latte',elements.toast);click('Review my order',elements.footer);has('₱360',elements.footer);
  find(n=>n.tagName==='label'&&n.textContent.includes('General requests')).children[1].change('Extra water');
  click('Show to server',elements.footer);has('Request: Hot please');has('Extra water');has('2×');
  click('Back to my order',elements.footer);click('‹  Menu',elements.top);click('‹  Restaurants',elements.top);
  offline=true;click('Refresh menus');await settle();has('Update unavailable');has('Communal by Variables');
  assert.ok(stored.get('menucache-web:prices-v1').includes('180'));assert.ok(stored.get('menucache-web:catalog-v1'));
  find(n=>n.tagName==='button'&&n.textContent.includes('Botejyu')).click();field('Search dishes').change('Original Sauce');click('Add Original Sauce & Mayo Takoyaki');
  find(n=>n.tagName==='button'&&n.textContent.startsWith('6 pcs')).click();click('Add 1 to order',elements.footer);click('Review my order',elements.footer);has('Total unavailable',elements.footer);
});
test('fallback catalog retains both restaurants and all published photos',()=>{const d=parseCatalog(raw);assert.deepEqual(d.restaurants.map(r=>r.menu.length),[221,45]);assert.equal(Object.keys(d.photos).length,137)});

import {initialOrder,addShared,changeShared,noteShared,decodeOrder,blankOrder} from '../lib/shared-model.js';
test('shared model applies concurrent operations to latest order, tracks authors, preserves notes and unknown prices',()=>{
 const d={id:'test-dish',name:'Test dish',price:123.45};
 const a='owner',b='partner',one='a'.repeat(32),two='b'.repeat(32),three='c'.repeat(32);
 let order=initialOrder({},'Water',a,()=>one);
 order=addShared(order,d,1,'No salt',a,one);
 order=addShared(order,d,2,'No salt',b,two);
 order=addShared(order,d,1,'No salt',a,three);
 order=changeShared(order,two,1);
 order=noteShared(order,one,'No onions');
 assert.equal(order.lines[one].quantity,2); assert.equal(order.lines[two].quantity,3);
 assert.equal(order.lines[one].addedBy,a);assert.equal(order.lines[two].addedBy,b);
 assert.equal(order.lines[one].note,'No onions');assert.equal(order.generalNote,'Water');
 order=addShared(order,{...d,id:'unknown',price:null},1,'',b,three);
 const cart=decodeOrder(order,[d]);assert.equal(cart[three].dish.price,null);assert.equal(cart[two].dish.price,123.45);
 order=changeShared(order,two,-99);assert.ok(!order.lines[two]);assert.deepEqual(blankOrder(),{version:1,generalNote:''});
});
