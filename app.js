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
const summary=()=>summarize(cartWithPrices(cart,prices,selected?.id||''));
const priceOf=d=>effectivePrice(prices,selected?.id||'',d);
const override=d=>getPriceOverride(prices,selected?.id||'',d.id);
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
  if(selected&&selected.id!==r.id&&summary().count&&!confirm('Start a new order? Your current order will be cleared.'))return;
  if(!selected||selected.id!==r.id){cart={};generalNote=''}
  if(!selected||selected.id!==r.id||!summary().count){selected=r;selectedPhotos=catalog.photos}
  category='All';menuSearch='';menuScroll=0;go('menu');
}
function configure(g){menuScroll=window.scrollY;configuration=g;choice=g.options.length===1?g.options[0]:null;quantity=1;draftNote='';go('configure')}
function add(){if(!choice)return;cart=addSelection(cart,choice,quantity,draftNote);const message='Added · '+addedOrderLabel(choice,quantity);go('menu',true);showToast(message)}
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
  main.append(input('Search dishes',menuSearch,v=>{menuSearch=v;update()}),chips,list);update();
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
  if(choice){main.append(text(priceLabel(choice),'price'));if(choice.description&&configuration.options.length===1)main.append(text(choice.description));main.append(button(override(choice)?'Edit your price':choice.price===null?'Add price':'Edit price',()=>openPrice(choice,'configure'),'link-button'))}
  main.append(section(spread(el('span',{class:'label'},'Quantity'),qtyControl(quantity,()=>{quantity=Math.max(1,quantity-1);render()},()=>{quantity=Math.min(99,quantity+1);render()})),noteField('Special requests (optional)',draftNote,v=>draftNote=v,'Extra sauce, no onions, hot or iced, etc.'),text('Requests and prices are subject to confirmation by your server.','small')));
  setFooter(button('Add '+quantity+' to order'+(choice&&priceOf(choice)!==null?' · '+peso(priceOf(choice)*quantity):''),add,'button',{disabled:!choice}));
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
  main.append(el('h2',{},'Your order'),text(selected.name+' · '+selected.location));
  if(!summary().count){main.append(text('Your order is empty.'),button('Browse menu',()=>go('menu'),'button'));return}
  for(const [id,it] of Object.entries(cart)){
    const d=it.dish;
    const update=delta=>{cart=changeQuantity(cart,d,delta,id);render()};
    main.append(el('div',{class:'card order-card'},row(image(d),stack(el('h3',{},d.name),text(priceLabel(d),'price'))),spread(button(override(d)?'Edit your price':'Edit price',()=>openPrice(d,'order'),'link-button'),row(button('−',()=>update(-1),'circle minus',{'aria-label':'Decrease '+d.name}),el('strong',{},it.quantity),button('+',()=>update(1),'circle',{'aria-label':'Increase '+d.name,disabled:it.quantity>=99}))),noteField('Special requests',it.note,v=>cart=changeNote(cart,id,v),'Optional request'),button('Remove item',()=>{cart=changeQuantity(cart,d,-it.quantity,id);render()},'link-button')));
  }
  main.append(noteField('General requests',generalNote,v=>generalNote=v,'e.g. Extra plates or water'),text('Confirm dine-in prices and availability with the server.','small'),button('Clear order',()=>{if(confirm('Clear all dishes and requests?')){cart={};generalNote='';go('menu')}},'link-button'));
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
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(screen==='discover')render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
start();
