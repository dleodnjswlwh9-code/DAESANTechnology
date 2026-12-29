import {ready} from './firebase-config.js';
import {connect,buildInquiry,submitInquiry} from './inquiry-store.js';

const form=document.querySelector('#inquiry'), button=document.querySelector('#submit-inquiry'), status=document.querySelector('#form-status'), ref=document.querySelector('#receipt-code'), success=document.querySelector('#inquiry-success');
let busy=false, attemptId=null, attemptData=null;
const tr=s=>window.translateDaesan?.(s)??s;
const msg=(text,kind='info')=>{status.dataset.message=text;status.textContent=tr(text);status.dataset.kind=kind};
const updateButton=(text)=>{button.textContent=tr(text);button.dataset.label=text};
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||!ready()||!form.reportValidity())return;
  let data;
  try{data=buildInquiry(new FormData(form));}catch{msg('입력 항목과 개인정보 동의를 확인해 주세요.','error');return;}
  if(!attemptId||attemptData!==JSON.stringify(data)){
    attemptId=crypto.randomUUID();attemptData=JSON.stringify(data);
  }
  busy=true;button.disabled=true;
  updateButton('접수 중…');msg('문의 내용을 안전하게 전송하고 있습니다.');
  try{
    const id=await submitInquiry(data,attemptId);
    // Only show success after Firestore confirms the server write.
    form.reset();form.hidden=true;success.hidden=false;ref.textContent=id;
    success.focus();attemptId=null;attemptData=null;
  }catch{
    msg('접수 여부를 확인할 수 없습니다. 입력 내용은 유지되며, 대표전화로 확인해 주세요.','error');
  }finally{busy=false;button.disabled=false;updateButton('문의 접수');}
});
document.querySelector('#new-inquiry').addEventListener('click',()=>{
  form.hidden=false;success.hidden=true;msg('');form.querySelector('select').focus();
});
if(ready()){
  msg('문의는 담당자가 확인한 후 기재하신 연락처로 회신합니다.');
  connect().then(()=>{button.disabled=false;})
    .catch(()=>msg('현재 온라인 문의를 연결할 수 없습니다. 대표전화로 문의해 주세요.','error'));
}else{
  msg('현재 온라인 문의 시스템 준비 중입니다. 대표전화로 문의해 주세요.','info');
}
