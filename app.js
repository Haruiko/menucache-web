import {blankOrder,addShared,changeShared,noteShared,decodeOrder} from './lib/shared-model.js';
import {parseCatalog,preferCatalog} from './lib/catalog.js';
import {groupMenu,matchesMenuGroup} from './lib/variants.js';
import {addSelection,changeQuantity,changeNote,summarize,peso,addedOrderLabel} from './lib/order.js';
import {cartWithPrices,effectivePrice,getPriceOverride,parsePrice,setPriceOverride,serializePrices,deserializePrices} from './lib/prices.js';

const URL_CATALOG='https://raw.githubusercontent.com/Haruiko/menucache-data/main/catalog.json';
const CATALOG_KEY='menucache-web:catalog-v1', PRICE_KEY='menucache-web:prices-v1';
const main=document.getElementById('main'), top=document.getElementById('top'), footer=document.getElementById('footer'), toast=document.getElementById('toast');
let catalog=null,source='Built-in menu',syncing=false,syncFailed=false,selected=null,selectedPhotos={},screen='discover',cart={},generalNote='',restaurantSearch='',menuSearch='',category='All',menuScroll=0,configuration=null,choice=null,quantity=1,draftNote='',priceDish=null,priceReturn='configure',priceStoreAvailable=true,prices={},toastTimer,installPrompt;
try{const saved=localStorage.getItem(PRICE_KEY);if(saved)prices=deserializePrices(saved)}catch{priceStoreAvailable=false}

function el(tag,attrs={},...children){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v==null||v===false)continue;
    if(k==='class')n.className=v;
    else if(k==='on')for(const [type,fn] of Object.entries(v))n.addEventListener(type,fn);
    else if(k==='style')Object.assign(n.style,v);
    else if(k==='value')n.value=v;
    else if(k==='disabled')n.disabled=!!v;
    else n.setAttribute(k,v===true?'':String(v));
  }
  for(const child of children.flat(Infinity)){if(child==null||child===false)continue;n.append(child instanceof Node?child:document.createTextNode(String(child)))}
  return n;
}
const button=(label,fn,cls='button',attrs={})=>el('button',{type:'button',class:cls,on:{click:fn},...attrs},label);
const text=(value,cls='muted')=>el('p',{class:cls},value);
const stack=(...nodes)=>el('div',{class:'stack grow'},nodes);
const row=(...nodes)=>el('div',{class:'row'},nodes);
const spread=(...nodes)=>el('div',{class:'row spread'},nodes);
const section=(...nodes)=>el('div',{class:'section'},nodes);
const sourceLink=(url,label)=>el('a',{href:url,target:'_blank',rel:'noopener noreferrer'},label);
const summary=()=>summarize(shared?cart:cartWithPrices(cart,prices,selected?.id||''));
const priceOf=d=>shared?d.price:effectivePrice(prices,selected?.id||'',d);
const override=d=>shared?undefined:getPriceOverride(prices,selected?.id||'',d.id);
function priceLabel(d){return priceOf(d)===null?'Price not listed':(override(d)?'Your price ':'Est. ')+peso(priceOf(d))}
function groupLabel(g){
  const vals=g.options.map(priceOf),known=vals.filter(x=>x!==null),personal=g.options.some(override);
  if(!known.length)return 'Price not listed';
  const min=Math.min(...known),max=Math.max(...known),p=personal?'':'est. ';
  if(known.length!==vals.length)return (personal?'Known ':'Known est. ')+peso(min)+(max!==min?'–'+peso(max):'')+' · other prices unlisted';
  return (min===max?(personal?'':'Est. '):'From '+p)+peso(min)+(personal&&g.options.length>1?' · includes your prices':'');
}
function image(d,cls=''){
  const box=el('div',{class:'visual '+cls,style:{backgroundColor:selected.color},'aria-hidden':'true'},selected.name[0]);
  const photo=d&&selectedPhotos[d.id];if(photo){const img=el('img',{src:photo.url,alt:'',loading:'lazy',referrerpolicy:'no-referrer',on:{error:e=>e.currentTarget.remove()}});box.append(img)}
  return box;
}
function groupImage(g){const ordinary=g.options.filter(d=>!(d.categories??[d.category]).includes('Party trays'));const options=ordinary.length?ordinary:g.options;return image(options.find(d=>selectedPhotos[d.id]))}
function qtyControl(value,minus,plus){return el('div',{class:'quantity'},button('−',minus,'circle minus',{'aria-label':'Decrease quantity',disabled:value<=1}),el('strong',{'aria-label':'Quantity'},value),button('+',plus,'circle',{'aria-label':'Increase quantity',disabled:value>=99}))}
function input(label,value,fn,attrs={}){return el('input',{class:'input',type:'search','aria-label':label,placeholder:label,value,on:{input:e=>fn(e.target.value)},...attrs})}
function noteField(label,value,fn,placeholder){return el('label',{class:'stack'},el('span',{class:'label'},label),el('textarea',{class:'input',value,placeholder,maxlength:300,on:{input:e=>fn(e.target.value)}}))}
function showToast(message){clearTimeout(toastTimer);toast.textContent=message;toast.hidden=false;toastTimer=setTimeout(()=>toast.hidden=true,2600)}
function hideToast(){toast.hidden=true;clearTimeout(toastTimer)}
function go(next,restore=false){hideToast();screen=next;render();window.scrollTo(0,restore?menuScroll:0)}
function back(){if(screen==='menu')go('discover');else if(screen==='server')go('order');else if(screen==='price')go(priceReturn);else go('menu',true)}
function openRestaurant(r){
  if(connecting){showToast('Wait for the shared order setup to finish.');return}
  if(shared&&selected.id!==r.id){alert('Leave or end the shared order before switching restaurants.');return}
  if(shared){go('menu');return}
  if(selected&&selected.id!==r.id&&summary().count&&!confirm('Start a new order? Your current order will be cleared.'))return;
  if(!selected||selected.id!==r.id){cart={};generalNote=''}
  if(!selected||selected.id!==r.id||!summary().count){selected=r;selectedPhotos=catalog.photos}
  category='All';menuSearch='';menuScroll=0;go('menu');
}
function configure(g){menuScroll=window.scrollY;configuration=g;choice=g.options.length===1?g.options[0]:null;quantity=1;draftNote='';go('configure')}
async function add(){if(!choice||connecting)return;
  if(shared){const d=choice,q=quantity,n=draftNote,uid=shared.uid,id=sharedSdk.lineId();if(await mutate(o=>addShared(o,d,q,n,uid,id))){go('menu',true);showToast('Added · '+addedOrderLabel(d,q))}return}cart=addSelection(cart,choice,quantity,draftNote);const message='Added · '+addedOrderLabel(choice,quantity);go('menu',true);showToast(message)}
function openPrice(d,from){if(!priceStoreAvailable){alert('Saved prices could not be read. Restart MenuCache before editing.');return}priceDish=d;priceReturn=from;go('price')}
function savePrice(amount){try{const next=setPriceOverride(prices,selected.id,priceDish.id,amount);localStorage.setItem(PRICE_KEY,serializePrices(next));prices=next;go(priceReturn)}catch{alert('Price could not be saved. Check available storage and try again.')}}
function installHelp(){
  if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)return null;
  const details=el('details',{class:'install-help'},el('summary',{},'Install MenuCache'),text('On iPhone: open in Safari, tap Share, choose Add to Home Screen, and enable Open as Web App if shown. On Android: use your browser’s Install app or Add to Home screen option.','small'));
  if(installPrompt)details.append(button('Install app',async()=>{const prompt=installPrompt;installPrompt=null;await prompt.prompt();render()},'button secondary'));
  return details;
}
function refreshTop(){top.replaceChildren(screen==='discover'?el('div',{class:'brand'},'Menu',el('span',{},'Cache')):button('‹  '+({menu:'Restaurants',server:'Edit order',price:'Cancel'}[screen]||'Menu'),back,'link-button back'));
  const {count}=summary();if(count&&['discover','menu','order'].includes(screen)&&screen!=='order')top.append(button('Order · '+count,()=>go('order'),'cart-button',{'aria-label':'View order, '+count+' items'}))
}
function totals(){const {count,total}=summary();return spread(text(count+' '+(count===1?'item':'items')),count?el('strong',{},total===null?'Total unavailable':peso(total)):null)}
function setFooter(...nodes){footer.replaceChildren(...nodes);footer.hidden=!nodes.length}
function renderDiscover(){
  const list=el('div',{class:'search-results'});
  function update(){const hits=(catalog?.restaurants||[]).filter(r=>(r.name+' '+r.cuisine+' '+r.location).toLowerCase().includes(restaurantSearch.trim().toLowerCase()));list.replaceChildren(...hits.map(r=>button(row(el('div',{class:'restaurantMark',style:{backgroundColor:r.color}},r.name[0]),stack(el('h3',{},r.name),text(r.cuisine,'small'),text(r.location,'small')),el('span',{class:'chevron','aria-hidden':'true'},'›')),()=>openRestaurant(r),'restaurant')));if(!hits.length)list.append(text(catalog?'No restaurants found.':'Loading menu…'))}
  const refresh=button('Refresh menus',sync,'button secondary',{disabled:syncing});
  main.append(el('h1',{},'What are you having?'),text('Choose a restaurant and build your order at your own pace.'),input('Search restaurants or cuisine',restaurantSearch,v=>{restaurantSearch=v;update()}),spread(stack(text(syncing?'Checking for menu updates…':syncFailed?(catalog?'Update unavailable · using available menu':'Menu unavailable · try again'):source,'small'),catalog?text('Catalog: '+catalog.updatedAt,'small'):null),refresh),el('div',{class:'notice'},'Published menus and personal prices. Confirm dine-in prices with your server.'));
  if(shared)main.append(sharedPanel());else {main.append(button(connecting?'Connecting…':'Join shared order',promptJoin,'button secondary',{disabled:connecting}));if(sharedError)main.append(text(sharedError,'error'));let saved;try{saved=localStorage.getItem(ROOM_KEY)}catch{}if(saved)main.append(button('Resume shared order',()=>join(saved),'button secondary',{disabled:connecting}))}
  if(!priceStoreAvailable)main.append(el('div',{class:'notice'},'Saved prices could not be loaded. Restart MenuCache before editing prices.'));
  main.append(list);const help=installHelp();if(help)main.append(help);update();
}
function renderMenu(){
  const list=el('div',{class:'search-results'}),chips=el('div',{class:'chips','aria-label':'Menu categories'});
  function update(){const groups=groupMenu(selected.menu).filter(g=>matchesMenuGroup(g,category,menuSearch));list.replaceChildren(...groups.map(g=>{
    const count=Object.values(cart).filter(it=>g.options.some(d=>d.id===it.dish.id)).reduce((n,it)=>n+it.quantity,0);
    const open=()=>configure(g);
    return el('div',{class:'dish'},groupImage(g),button([el('h3',{},g.name),g.options.length>1?text(g.options.length+' options','small'):null,text(groupLabel(g),'price'),count?text(count+' in order','small'):null],open,'dish-name'),button('+',open,'circle',{'aria-label':'Add '+g.name}))}));if(!groups.length)list.append(text('No matching dishes.'))}
  for(const c of ['All',...new Set(selected.menu.flatMap(d=>d.categories??[d.category]))])chips.append(button(c,()=>{category=c;for(const b of chips.children)b.setAttribute('aria-pressed',String(b.textContent===category));update()},'chip',{'aria-pressed':String(category===c)}));
  main.append(el('div',{class:'menu-banner',style:{backgroundColor:selected.color}},el('h2',{},selected.name),text(selected.location),text(selected.cuisine,'small')));
  if(selected.menuSource)main.append(el('div',{class:'notice'},'Menu checked '+selected.menuSource.checkedOn+'. ',sourceLink(selected.menuSource.url,'Menu source'),'. Confirm availability and dine-in prices.'));
  if(selected.priceSource)main.append(el('div',{class:'notice'},'Estimates from '+selected.priceSource.label+'. ',sourceLink(selected.priceSource.url,'Price source')));
  main.append(sharedPanel(),input('Search dishes',menuSearch,v=>{menuSearch=v;update()}),chips,list);update();
  setFooter(totals(),button('Review my order',()=>go('order'),'button',{disabled:!summary().count}));
}
function renderConfigure(){
  if(!configuration)return go('menu');
  main.append(image(choice,'hero'),el('h2',{},configuration.name));
  if(configuration.options.length>1){
    main.append(el('p',{class:'label'},'Choose an option'));
    for(const d of configuration.options){
      main.append(button(row(el('span',{class:'radio','aria-hidden':'true'}),stack(el('strong',{},d.variant?.label||d.name),text(priceLabel(d),'price'),d.description?text(d.description,'small'):null)),()=>{choice=d;render()},'option',{'aria-pressed':String(choice?.id===d.id)}))
    }
  }
  if(choice){main.append(text(priceLabel(choice),'price'));if(choice.description&&configuration.options.length===1)main.append(text(choice.description));if(!shared)main.append(button(override(choice)?'Edit your price':choice.price===null?'Add price':'Edit price',()=>openPrice(choice,'configure'),'link-button'))}
  main.append(section(spread(el('span',{class:'label'},'Quantity'),qtyControl(quantity,()=>{quantity=Math.max(1,quantity-1);render()},()=>{quantity=Math.min(99,quantity+1);render()})),noteField('Special requests (optional)',draftNote,v=>draftNote=v,'Extra sauce, no onions, hot or iced, etc.'),text('Requests and prices are subject to confirmation by your server.','small')));
  setFooter(button('Add '+quantity+' to order'+(choice&&priceOf(choice)!==null?' · '+peso(priceOf(choice)*quantity):''),add,'button',{disabled:!choice||Boolean(shared&&(!connected||pending))}));
}
function renderPrice(){
  main.append(el('h2',{},'Your price'),text(priceDish.name),text('Save the price for this exact dish and branch on this device only.'));
  const field=el('input',{class:'input',type:'text',inputmode:'decimal','aria-label':'Price in pesos',placeholder:'e.g. 250.00',value:priceOf(priceDish)===null?'':String(priceOf(priceDish))});
  const error=el('p',{class:'error',role:'alert'});
  const save=button('Save price',()=>{const price=parsePrice(field.value);if(price===null){error.textContent='Enter a valid peso amount with up to two decimal places.';return}savePrice(price)});
  main.append(el('label',{class:'stack'},el('span',{class:'label'},'Price (₱)'),field),error,save);
  if(override(priceDish))main.append(button('Restore published price',()=>savePrice(null),'button secondary'));
}
function renderOrder(){
  main.append(el('h2',{},shared?'Shared order':'Your order'),text(selected.name+' · '+selected.location),sharedPanel());
  if(!summary().count){main.append(text('Your order is empty.'),button('Browse menu',()=>go('menu'),'button'));return}
  for(const [id,it] of Object.entries(cart)){
    const d=it.dish;
    const update=delta=>{if(shared){mutate(o=>changeShared(o,id,delta));return}cart=changeQuantity(cart,d,delta,id);render()};
    main.append(el('div',{class:'card order-card'},row(image(d),stack(el('h3',{},d.name),text(priceLabel(d),'price'),shared?text(it.addedBy===shared.uid?'Added by you':'Added by partner','small'):null)),spread(shared?text('Quantity','small'):button(override(d)?'Edit your price':'Edit price',()=>openPrice(d,'order'),'link-button'),row(button('−',()=>update(-1),'circle minus',{'aria-label':'Decrease '+d.name}),el('strong',{},it.quantity),button('+',()=>update(1),'circle',{'aria-label':'Increase '+d.name,disabled:it.quantity>=99}))),shared?sharedNote('Special requests',it.note,v=>mutate(o=>noteShared(o,id,v))):noteField('Special requests',it.note,v=>cart=changeNote(cart,id,v),'Optional request'),button('Remove item',()=>{if(shared){mutate(o=>changeShared(o,id,-99));return}cart=changeQuantity(cart,d,-it.quantity,id);render()},'link-button')));
  }
  main.append(shared?sharedNote('General requests',generalNote,v=>mutate(o=>({...o,generalNote:v}))):noteField('General requests',generalNote,v=>generalNote=v,'e.g. Extra plates or water'),text('Confirm dine-in prices and availability with the server.','small'),button('Clear order',()=>{if(confirm('Clear all dishes and requests?')){if(shared){mutate(()=>blankOrder());return}cart={};generalNote='';go('menu')}},'link-button'));
  setFooter(totals(),button('Show to server',()=>go('server')));
}
function renderServer(){
  main.append(text(selected.name+' · '+selected.location,'price'),el('h2',{},'Hello! We’d like to order.'),text('Please confirm the dishes and availability. Thank you!'));
  for(const it of Object.values(cart)){main.append(el('div',{class:'server-item'},row(el('span',{class:'server-qty'},it.quantity+'×'),selectedPhotos[it.dish.id]?image(it.dish,'compact'):null,el('h3',{class:'grow'},it.dish.name)),it.note?text('Request: '+it.note):null))}
  if(generalNote.trim())main.append(el('div',{class:'notice'},el('strong',{},'General requests'),el('p',{},generalNote)));
  main.append(text('No order is sent electronically.','small'));setFooter(button('Back to my order',()=>go('order'),'button secondary'))
}
function render(){refreshTop();main.replaceChildren();setFooter();switch(screen){case 'menu':renderMenu();break;case 'configure':renderConfigure();break;case 'price':renderPrice();break;case 'order':renderOrder();break;case 'server':renderServer();break;default:renderDiscover()}}
async function sync(){
  if(syncing)return;syncing=true;syncFailed=false;if(screen==='discover')render();
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{const res=await fetch(URL_CATALOG,{signal:controller.signal,cache:'no-cache'});if(!res.ok)throw Error('Menu unavailable');
    const incoming=parseCatalog(await res.text());
    if(catalog&&preferCatalog(catalog,incoming)!==incoming)throw Error('Older catalog');
    catalog=incoming;source='Online menu';try{localStorage.setItem(CATALOG_KEY,JSON.stringify(incoming))}catch{source='Online menu · not saved'}
  }catch{syncFailed=true}finally{clearTimeout(timer);syncing=false;if(screen==='discover')render()}
}
async function start(){
  try{const saved=localStorage.getItem(CATALOG_KEY);if(saved){catalog=parseCatalog(saved);source='Saved menu'}}catch{}
  render();
  try{const res=await fetch('./catalog-fallback.json');if(!res.ok)throw Error('Missing fallback');const bundled=parseCatalog(await res.text());if(!catalog||preferCatalog(bundled,catalog)===bundled&&catalog.updatedAt!==bundled.updatedAt){catalog=bundled;source='Built-in menu'}}catch{}
  if(screen==='discover')render();sync();
  const hash=globalThis.location?.hash??'';const invite=hash.match(/^#join=([a-f0-9]{32})$/)?.[1];
  let savedRoom;try{savedRoom=localStorage.getItem(ROOM_KEY)}catch{}
  if(invite||savedRoom){await join(invite||savedRoom,Boolean(invite));if(invite&&globalThis.history)history.replaceState(null,'',location.pathname+location.search)}
}

const ROOM_KEY='menucache-web:shared-room-v1';
let shared=null, sharedSdk=null, connected=false,pending=false, connecting=false, stopRoom=null,stopConnection=null, sharedError='';
async function sdk(){return sharedSdk??=await import('./lib/shared-order.js')}
function remember(id){try{if(id)localStorage.setItem(ROOM_KEY,id);else localStorage.removeItem(ROOM_KEY)}catch{}}
function stopSharing(keep=true){
 closeQr(); stopRoom?.();stopConnection?.();stopRoom=stopConnection=null;shared=null;connected=false;pending=false;remember(null);if(!keep){cart={};generalNote=''}render()
}
function applyRoom(room){if(!shared)return;if(!room){stopSharing();showToast('Shared order ended. Your latest items are kept locally.');return}
 const r=catalog?.restaurants.find(x=>x.id===room.restaurantId);
 if(!r){sharedError='Restaurant is not in the current menu. Refresh menus first.';stopSharing(false);return}
 if(!selected||selected.id!==r.id){selected=r;selectedPhotos=catalog.photos;category='All';menuSearch=''}
 shared.owner=room.owner;shared.guest=room.guest??null;cart=decodeOrder(room.order,selected.menu);generalNote=room.order.generalNote??'';
 // Do not interrupt text entry or a dish configuration. The local cart still receives the update.
 if(screen!=='configure'&&!document.activeElement?.matches?.('input,textarea'))render();
}
async function connect(identity){
 const room=await sharedSdk.getRoom(identity.id);
 if(!catalog?.restaurants.some(x=>x.id===room.restaurantId))throw Error('Restaurant missing');
 shared={...identity,owner:room.owner,guest:room.guest??null};remember(identity.id);
 screen='menu';applyRoom(room);stopRoom=sharedSdk.watchRoom(identity.id,applyRoom,()=>{stopSharing();showToast('Shared order access ended. Latest items kept locally.')});
 stopConnection=sharedSdk.watchConnection(value=>{connected=value;if(!document.activeElement?.matches?.('input,textarea'))render()});
 render()
}
async function createShared(){
 if(connecting||shared||!selected)return;
 if(!confirm('Create a private shared order for '+selected.name+'? Current dishes and requests will sync. Shared orders use published prices.'))return;
 const restaurantId=selected.id,initialCart=cart,initialNote=generalNote;
 connecting=true;sharedError='';render();
 try{const s=await sdk();await connect(await s.createRoom(restaurantId,initialCart,initialNote));showToast('Shared order created. Invite your partner.')}
 catch{sharedError='Could not create shared order. Check internet, Firebase setup and database rules.'}
 finally{connecting=false;render()}
}
async function join(id,explicit=true){
 if(connecting||shared)return;
 if(!/^[a-f0-9]{32}$/.test(id??'')){alert('Invalid invitation link');return}
 connecting=true;sharedError='';render();
 try{const s=await sdk();await connect(await s.joinRoom(id));if(explicit)showToast('Joined shared order')}
 catch{sharedError='Could not join shared order. It may be full, ended, or offline. You can retry.'}
 finally{connecting=false;render()}
}
// Dialogs live outside the main view so live order updates cannot remove the scanner.
let activeQrDialog=null;
const closeQr=()=>activeQrDialog?.close();
function qrDialog(title,description){
 const previous=document.activeElement;
 if(activeQrDialog){activeQrDialog.close();activeQrDialog.remove()}
 const dialog=el('dialog',{class:'qr-dialog','aria-labelledby':'qr-dialog-title'});
 const body=el('div',{class:'qr-body'},spread(el('h2',{id:'qr-dialog-title'},title),button('×',()=>dialog.close(),'qr-close',{'aria-label':'Close'})),text(description));
 dialog.append(body);document.body.append(dialog);activeQrDialog=dialog;
 dialog.addEventListener('close',()=>{if(activeQrDialog===dialog){activeQrDialog=null;previous?.focus?.()}dialog.remove()},{once:true});
 dialog.showModal();return {dialog,body};
}
let qrModule;
async function qrTools(){return qrModule??=await import('./lib/qr.js')}
async function acceptInvite(raw){
 const tools=await qrTools(),id=tools.parseInvite(raw,location.href);
 if(!id){alert('This is not a valid MenuCache invitation.');return false}
 if(summary().count&&!confirm('Joining replaces your current local order. Continue?'))return false;
 closeQr();join(id);return true;
}
function manualJoin(){
 const raw=prompt('Paste the MenuCache invitation link or room code.');
 if(raw)acceptInvite(raw).catch(()=>alert('Scanner unavailable. Reopen MenuCache and try again.'));
}
async function invite(){
 if(!shared)return;
 const {dialog,body}=qrDialog('Invite partner','Ask your partner to open Join shared order and scan this code.');
 const canvas=el('canvas',{class:'invite-qr',role:'img','aria-label':'Private MenuCache invitation QR code'});
 const status=text('Generating private QR code…','small');body.append(canvas,status);
 try{
   const tools=await qrTools();if(!dialog.open||!shared)return;
   const url=tools.inviteUrl(shared.id,location.href);tools.paintQr(canvas,url);
   status.textContent='Only share this code with your partner.';
   body.append(button('Copy invite link',async()=>{
     try{await navigator.clipboard.writeText(url);showToast('Private invitation link copied');status.textContent='Invitation link copied.'}
     catch{prompt('Copy this private invitation link',url)}
   },'button secondary'),button('Done',()=>dialog.close()));
 }catch{status.textContent='Could not generate QR code. Please reopen the invitation.'}
}
function promptJoin(){
 if(connecting||shared)return;
 const {dialog,body}=qrDialog('Join shared order','Point your camera at your partner’s MenuCache QR code.');
 const video=el('video',{class:'qr-video',autoplay:true,playsinline:true,muted:true,'aria-label':'Camera preview'});video.muted=true;
 const preview=el('div',{class:'qr-preview'},video,el('div',{class:'qr-target','aria-hidden':'true'}));
 const status=el('p',{class:'small',role:'status'},'Requesting camera access…');
 const retry=button('Start camera',()=>startCamera(),'button secondary',{disabled:true});
 body.append(preview,status,retry,button('Enter invitation link instead',()=>{stopCamera();manualJoin()},'button secondary'));
 let stream=null,frame=0,epoch=0,checking=false,last=0;
 const scratch=document.createElement('canvas'),ctx=scratch.getContext('2d',{willReadFrequently:true});
 function stopCamera(){
   epoch++;cancelAnimationFrame(frame);frame=0;
   stream?.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;
   retry.disabled=false;
 }
 function hidden(){if(document.hidden){stopCamera();status.textContent='Camera paused. Tap Start camera to scan again.'}}
 document.addEventListener('visibilitychange',hidden);
 const pageHide=()=>dialog.close();
 dialog.addEventListener('close',()=>{stopCamera();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',pageHide)},{once:true});
 window.addEventListener('pagehide',pageHide,{once:true});
 async function startCamera(){
   if(!dialog.open)return;stopCamera();retry.disabled=true;checking=false;last=0;
   const attempt=epoch;status.textContent='Requesting camera access…';
   if(!navigator.mediaDevices?.getUserMedia||!ctx){status.textContent='Camera scanning is unavailable. Use the invitation link instead.';retry.disabled=false;return}
   try{
      // Permission is requested only from the user's Join/Start camera action.
      const granted=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
      if(attempt!==epoch||!dialog.open||document.hidden){granted.getTracks().forEach(track=>track.stop());return}
      stream=granted;video.srcObject=stream;await video.play();
      const tools=await qrTools();if(attempt!==epoch||!dialog.open)return;
      status.textContent='Keep the QR code inside the frame.';
      function tick(now){
        if(attempt!==epoch||!dialog.open)return;
        if(!checking&&now-last>180&&video.readyState>=2&&video.videoWidth&&video.videoHeight){
          last=now;const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
          scratch.width=Math.max(1,Math.round(video.videoWidth*scale));scratch.height=Math.max(1,Math.round(video.videoHeight*scale));
          try{ctx.drawImage(video,0,0,scratch.width,scratch.height);
            const image=ctx.getImageData(0,0,scratch.width,scratch.height);
            const raw=tools.decodeQr(image.data,scratch.width,scratch.height);
            if(raw){
              const id=tools.parseInvite(raw,location.href);
              if(!id){status.textContent='Not a MenuCache invite. Keep scanning.'}
              else{checking=true;stopCamera();status.textContent='QR code found.';acceptInvite(id).then(ok=>{if(!ok&&dialog.open)status.textContent='Tap Start camera to try again.'}).catch(()=>{if(dialog.open)status.textContent='Unable to join. Try again.'});return}
            }
          }catch{status.textContent='Keep the QR code in view.'}
        }
        frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
   }catch(error){if(attempt!==epoch)return;stopCamera();status.textContent=error?.name==='NotAllowedError'?'Camera permission was denied. Allow access or use the invitation link.':'Could not start the camera. Try again or use the invitation link.'}
 }
 startCamera();
}
async function mutate(change){
 if(!shared||!connected||pending){showToast('Wait until the shared order reconnects or finishes syncing.');return false}
 pending=true;const id=shared.id;
 try{const order=await sharedSdk.updateOrder(id,change);if(shared?.id!==id)return false;cart=decodeOrder(order,selected.menu);generalNote=order.generalNote??'';return true}
 catch{showToast('Order not updated. Check connection and try again.');return false}
 finally{pending=false;render()}
}
async function leaveShared(){
 if(!shared)return;if(shared.uid===shared.owner){if(!confirm('End the shared order for both phones? Latest items will remain on your phone.'))return;try{await sharedSdk.endRoom(shared.id);stopSharing()}catch{showToast('Could not end session. Try again.')}}else{if(confirm('Leave this shared order? Latest items will be kept locally.'))stopSharing()}
}
function sharedNote(label,value,save){
 const field=el('textarea',{class:'input',value,maxlength:300,disabled:!connected,'aria-label':label});
 return el('div',{class:'stack'},el('span',{class:'label'},label),field,button('Save '+label.toLowerCase(),()=>save(field.value),'button secondary',{disabled:!connected||pending}))
}
function sharedPanel(){
 const info=el('div',{class:'card stack shared-panel'});
 if(!shared){info.append(button(connecting?'Connecting…':'Create shared order',createShared,'button secondary',{disabled:connecting}));if(sharedError)info.append(text(sharedError,'error'));return info}
 info.append(spread(el('strong',{},'Shared order'),el('span',{class:'live-status'},pending?'Syncing…':connected?'● Live':'○ Offline')),text(shared.guest?'Both phones linked':'Waiting for your partner','small'),text('Shared orders use published estimates. Personal prices remain on your device.','small'));
 if(shared.uid===shared.owner&&!shared.guest)info.append(button('Invite partner',invite,'button secondary'));
 if(screen==='discover')info.append(button('Return to shared menu',()=>go('menu'),'button secondary'));
 info.append(button(shared.uid===shared.owner?'End shared order':'Leave shared order',leaveShared,'link-button',{disabled:pending}));
 return info;
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(screen==='discover')render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
start();
