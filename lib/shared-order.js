import {initialOrder} from './shared-model.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth, signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {getDatabase, ref, get, set, remove, onValue, runTransaction} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js';
const config={
 apiKey:'AIzaSyD2kGSCcb_OraVcS5hLN-KobTXWwEpqJ1E',
 authDomain:'menucache-a2afc.firebaseapp.com',
 databaseURL:'https://menucache-a2afc-default-rtdb.asia-southeast1.firebasedatabase.app',
 projectId:'menucache-a2afc',
 appId:'1:82143006424:web:2592e49f23c3147e0611ad'
};
const app=initializeApp(config), auth=getAuth(app), db=getDatabase(app);
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
let signing;
async function user(){
 await auth.authStateReady();
 if(auth.currentUser)return auth.currentUser.uid;
 if(!signing)signing=signInAnonymously(auth).then(x=>x.user.uid).finally(()=>{signing=null});
 return signing;
}
const roomRef=id=>ref(db,'rooms/'+id);
export async function createRoom(restaurantId, cart, note){
 const uid=await user(), id=randomId();
 await set(roomRef(id),{owner:uid,restaurantId,order:initialOrder(cart,note,uid,randomId)});
 return {id,uid};
}
export async function joinRoom(id){
 if(!validId(id))throw Error('Invalid invite link');
 const uid=await user();
 // Existing members can reconnect without changing the guest slot.
 try{const current=await get(roomRef(id));if(current.exists()&&(current.val().owner===uid||current.val().guest===uid))return {id,uid}}catch{}
 await set(ref(db,'rooms/'+id+'/guest'),uid);
 return {id,uid};
}
export async function getRoom(id){const snap=await get(roomRef(id));if(!snap.exists())throw Error('Shared order ended');return snap.val()}
export function watchRoom(id,onRoom,onError){return onValue(roomRef(id),s=>onRoom(s.exists()?s.val():null),onError)}
export function watchConnection(onChange){return onValue(ref(db,'.info/connected'),s=>onChange(s.val()===true))}
export async function updateOrder(id,change){
 const result=await runTransaction(ref(db,'rooms/'+id+'/order'),current=>current?change(current):undefined,{applyLocally:false});
 if(!result.committed)throw Error('Shared order could not be updated');
 return result.snapshot.val();
}
export async function endRoom(id){await remove(roomRef(id))}
export const lineId=randomId;
