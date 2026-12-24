export const blankOrder=()=>({version:1,generalNote:''});
const normalizeNote=n=>String(n??'').slice(0,300);
const cents=d=>d.price===null?-1:Math.round(d.price*100);
const line=(dish,quantity,note,uid)=>({dishId:dish.id,name:dish.name,unitCents:cents(dish),quantity,note:normalizeNote(note).trim(),addedBy:uid});
export function initialOrder(cart,note,uid,random){
 const order={...blankOrder(),generalNote:normalizeNote(note)};
 for(const item of Object.values(cart)){(order.lines??={})[random()]=line(item.dish,item.quantity,item.note,uid)}
 return order;
}
export function addShared(order,dish,quantity,note,uid,id){
 const lines={...order.lines}, n=normalizeNote(note).trim();
 const existing=Object.entries(lines).find(([,v])=>v.dishId===dish.id&&v.addedBy===uid&&v.note===n&&v.unitCents===cents(dish)&&v.quantity+quantity<=99);
 if(existing)lines[existing[0]]={...existing[1],quantity:existing[1].quantity+quantity};
 else {if(Object.keys(lines).length>=100)throw Error('Order limit reached');lines[id]=line(dish,quantity,n,uid)}
 return {...order,lines};
}
export function changeShared(order,id,delta){
 const lines={...order.lines};if(!lines[id])return order;
 const quantity=Math.min(99,lines[id].quantity+delta);
 if(quantity<=0)delete lines[id];else lines[id]={...lines[id],quantity};
 return {...order,lines};
}
export function noteShared(order,id,note){
 if(!order.lines?.[id])return order;
 return {...order,lines:{...order.lines,[id]:{...order.lines[id],note:normalizeNote(note)}}};
}
export function decodeOrder(order,menu){
 const cart={};for(const [id,v] of Object.entries(order?.lines??{})){
   const dish=menu.find(d=>d.id===v.dishId);
   cart[id]={dish:{...dish,id:v.dishId,name:v.name,price:v.unitCents===-1?null:v.unitCents/100},quantity:v.quantity,note:v.note,addedBy:v.addedBy};
 }
 return cart;
}
