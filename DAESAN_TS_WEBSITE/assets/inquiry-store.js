import {settings,ready} from './firebase-config.js';

// Firebase SDK is loaded only after the owner has finished the setup.
const CDN = 'https://www.gstatic.com/firebasejs/12.7.0/';
let pending;
export async function connect() {
  if (!ready()) throw new Error('not-configured');
  if (!pending) pending = (async () => {
    const [app,auth,db,check] = await Promise.all(
      ['firebase-app.js','firebase-auth.js','firebase-firestore.js','firebase-app-check.js'].map(name => import(CDN+name))
    );
    const instance = app.initializeApp(settings.firebase);
    check.initializeAppCheck(instance,{provider:new check.ReCaptchaEnterpriseProvider(settings.appCheckSiteKey),isTokenAutoRefreshEnabled:true});
    return {authSdk:auth,dbSdk:db,auth:auth.getAuth(instance),db:db.getFirestore(instance)};
  })().catch(e=>{pending=undefined;throw e;});
  return pending;
}
export const productNames = Object.freeze({wiper:'공작기계 와이퍼',silicone:'실리콘 압출',urethane:'우레탄',resin:'TR · TPR · PVC 압출',rubber:'특수고무',other:'기타'});
export const statusNames = Object.freeze({new:'신규',progress:'상담 중',done:'처리 완료'});
export const inquiryTypes=['제품견적','기술문의'];
export function buildInquiry(formData) {
  const get=k=>String(formData.get(k)||'').trim();
  let v={type:get('type'),product:get('product'),company:get('company'),person:get('person'),email:get('email'),phone:get('phone'),details:get('details'),consent:formData.get('consent')==='on',status:'new',note:''};
  if (!inquiryTypes.includes(v.type)||!Object.hasOwn(productNames,v.product)||!v.consent||
      v.company.length<1||v.company.length>120||v.person.length<1||v.person.length>80||
      v.email.length>254|| !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)||
      v.phone.length>40||v.details.length<1||v.details.length>5000) throw new Error('invalid-fields');
  return v;
}
export async function submitInquiry(data,id) {
  const {dbSdk:s,db}=await connect();
  // Stable per-attempt ID prevents duplicates on accidental retry / double click.
  // Rules forbid overwrite by guests. A failed acknowledgement remains unconfirmed.
  await s.setDoc(s.doc(db,'inquiries',id),{...data,createdAt:s.serverTimestamp(),updatedAt:s.serverTimestamp()});
  return id;
}
export async function watchAdmin(callback) {
  const {authSdk:s,auth}=await connect();
  await s.setPersistence(auth,s.browserSessionPersistence);
  return s.onAuthStateChanged(auth,async user=>{
    if(user && user.uid!==settings.adminUid){await s.signOut(auth);callback(null,'not-admin');return;}
    callback(user,null);
  });
}
export async function loginAdmin(email,password) {
  const {authSdk:s,auth}=await connect();
  const result=await s.signInWithEmailAndPassword(auth,email,password);
  if(result.user.uid!==settings.adminUid){await s.signOut(auth);throw new Error('not-admin');}
}
export async function logoutAdmin(){const {authSdk:s,auth}=await connect();await s.signOut(auth);}
export async function readInquiries(){
  const {dbSdk:s,db}=await connect();
  let results=[],last;
  // Page through all rows rather than silently truncating history.
  do{
    let q=s.query(s.collection(db,'inquiries'),s.orderBy('createdAt','desc'),...(last?[s.startAfter(last)]:[]),s.limit(200));
    const snap=await s.getDocsFromServer(q);
    results.push(...snap.docs.map(d=>({id:d.id,...d.data()})));
    last=snap.size===200?snap.docs.at(-1):null;
  }while(last);
  return results;
}
export async function updateInquiry(id,status,note){
  if(!Object.hasOwn(statusNames,status)||note.length>2000)throw new Error('invalid-fields');
  const {dbSdk:s,db}=await connect();
  await s.updateDoc(s.doc(db,'inquiries',id),{status,note,updatedAt:s.serverTimestamp()});
}
export async function deleteInquiry(id){const {dbSdk:s,db}=await connect();await s.deleteDoc(s.doc(db,'inquiries',id));}
