import {ready,settings} from './firebase-config.js';
import {watchAdmin,loginAdmin,logoutAdmin,readInquiries,updateInquiry,deleteInquiry,productNames,statusNames} from './inquiry-store.js';

const $=id=>document.getElementById(id), el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const login=$('login-view'), inbox=$('inbox-view'), form=$('login-form'), loginBtn=$('login-button'), dialog=$('detail');
let activeUser=null, records=[], filter='all', selected=null, epoch=0, loading=false;
const msg=(id,value,kind='info')=>{$(id).textContent=value;$(id).dataset.kind=kind;};
const dateOf=v=>v?.toDate?v.toDate():v?new Date(v):null;
const date=(v,withTime=true)=>{let d=dateOf(v);return d&&!isNaN(d)?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',...(withTime?{timeStyle:'short'}:{})}).format(d):'—';};
const nameProduct=v=>productNames[v]||'기타', nameStatus=v=>statusNames[v]||'신규';
function clearData(){records=[];selected=null;filter='all';$('query').value='';$('product-filter').value='all';$('rows').replaceChildren();if(dialog.open)dialog.close();$('detail-fields').replaceChildren();$('detail-body').textContent='';$('detail-title').textContent='문의 상세';$('edit-note').value='';msg('inbox-message','');render();}
function visibleRows(){
  const q=$('query').value.trim().toLocaleLowerCase(),product=$('product-filter').value;
  return records.filter(r=>(filter==='all'||r.status===filter)&&(product==='all'||r.product===product)&&(!q||[r.company,r.person,r.email,r.phone,r.type,r.details,nameProduct(r.product)].some(s=>String(s||'').toLocaleLowerCase().includes(q))));
}
function render(){
  $('total-count').textContent=String(records.length);
  for(const k of ['new','progress','done'])$(k+'-count').textContent=String(records.filter(x=>x.status===k).length);
  for(const b of document.querySelectorAll('.stat')){b.classList.toggle('active',b.dataset.filter===filter);b.setAttribute('aria-pressed',String(b.dataset.filter===filter));}
  const view=visibleRows();$('list-info').textContent=String(view.length)+'건';$('empty').hidden=view.length!==0||loading;
  $('export').disabled=!view.length||loading;
  const frag=document.createDocumentFragment();
  for(const r of view){
    const row=el('tr');row.append(el('td',date(r.createdAt),'date'));
    const who=el('td');who.append(el('strong',r.company||'—'),el('small',r.person||'—'));row.append(who);
    row.append(el('td',r.type),el('td',nameProduct(r.product)));
    const state=el('td');state.append(el('span',nameStatus(r.status),'pill '+(Object.hasOwn(statusNames,r.status)?r.status:'new')));row.append(state);
    const cell=el('td'), button=el('button','상세 보기','view-button');button.type='button';button.addEventListener('click',()=>openDetail(r.id));cell.append(button);row.append(cell);frag.append(row);
  }
  $('rows').replaceChildren(frag);
}
async function refresh(){
  if(!activeUser||loading)return;
  const run=epoch;loading=true;$('refresh').disabled=true;msg('inbox-message','문의 내역을 불러오고 있습니다.');render();
  try{const incoming=await readInquiries();if(run!==epoch||!activeUser)return;records=incoming;msg('inbox-message','최근 업데이트: '+date(new Date()),'ok');}
  catch{if(run===epoch){msg('inbox-message','문의 내역을 불러오지 못했습니다. 연결 및 관리자 권한을 확인해 주세요.','error');}}
  finally{if(run===epoch){loading=false;$('refresh').disabled=false;render();}}
}
function openDetail(id){
  const r=records.find(x=>x.id===id);if(!r||!activeUser)return;selected=r.id;
  $('detail-title').textContent=r.company+' · '+r.person;
  $('detail-fields').replaceChildren();
  for(const [k,v] of [['접수 번호',r.id],['접수일',date(r.createdAt)],['문의 구분',r.type],['제품',nameProduct(r.product)],['회사명',r.company],['담당자명',r.person],['이메일',r.email],['연락처',r.phone||'미입력'],['개인정보 동의',r.consent?'동의':'미동의'],['최근 수정',date(r.updatedAt)]]){
    const item=el('div',undefined,'detail-field');item.append(el('span',k),el('strong',v||'—'));$('detail-fields').append(item);
  }
  $('detail-body').textContent=r.details;$('edit-status').value=r.status;$('edit-note').value=r.note||'';msg('detail-message','');dialog.showModal();
}
async function save(){
  if(!activeUser||!selected)return;const id=selected,run=epoch;
  const status=$('edit-status').value,note=$('edit-note').value.trim();toggleDetail(true);
  try{await updateInquiry(id,status,note);if(run!==epoch)return;const r=records.find(x=>x.id===id);if(r){r.status=status;r.note=note;r.updatedAt=new Date();}render();msg('detail-message','변경 사항을 저장했습니다.','ok');}
  catch{if(run===epoch)msg('detail-message','저장하지 못했습니다. 다시 시도해 주세요.','error');}
  finally{if(run===epoch)toggleDetail(false);}
}
function toggleDetail(v){$('save-inquiry').disabled=v;$('delete-inquiry').disabled=v;$('close-detail').disabled=v;}
async function remove(){
  if(!activeUser||!selected)return;if(!confirm('이 문의와 고객 정보를 영구 삭제할까요? 삭제 후 복원할 수 없습니다.'))return;
  const id=selected,run=epoch;toggleDetail(true);
  try{await deleteInquiry(id);if(run!==epoch)return;records=records.filter(x=>x.id!==id);dialog.close();render();msg('inbox-message','문의 내역을 삭제했습니다.','ok');}
  catch{if(run===epoch)msg('detail-message','삭제하지 못했습니다. 다시 시도해 주세요.','error');}
  finally{if(run===epoch)toggleDetail(false);}
}
function csvCell(value){
  let s=String(value??'');
  // Prevent formula evaluation in spreadsheet apps, including values with leading whitespace/control chars.
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
function downloadCSV(){
  if(!activeUser)return;const list=visibleRows();if(!list.length)return;
  if(!confirm('고객 개인정보가 포함된 현재 조회 결과 '+list.length+'건을 다운로드할까요?'))return;
  const header=['접수번호','접수일(KST)','회사명','담당자명','이메일','연락처','문의구분','제품','문의내용','처리상태','관리자메모','최근수정(KST)'];
  const rows=list.map(r=>[r.id,date(r.createdAt),r.company,r.person,r.email,r.phone,r.type,nameProduct(r.product),r.details,nameStatus(r.status),r.note,date(r.updatedAt)]);
  const data='\ufeff'+[header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');
  const href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=href;a.download='대산TS_문의함_'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
}
document.querySelectorAll('.stat').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;render()}));$('query').addEventListener('input',render);$('product-filter').addEventListener('change',render);
$('refresh').addEventListener('click',refresh);$('export').addEventListener('click',downloadCSV);$('close-detail').addEventListener('click',()=>dialog.close());$('save-inquiry').addEventListener('click',save);$('delete-inquiry').addEventListener('click',remove);dialog.addEventListener('close',()=>{selected=null;toggleDetail(false);$('detail-fields').replaceChildren();$('detail-body').textContent='';$('edit-note').value='';});dialog.addEventListener('cancel',e=>{if($('save-inquiry').disabled)e.preventDefault();});
form.addEventListener('submit',async e=>{
  e.preventDefault();if(!ready()||loginBtn.disabled||!form.reportValidity())return;loginBtn.disabled=true;msg('login-message','로그인 중입니다.');
  try{await loginAdmin(settings.adminEmail,$('password').value);form.reset();}
  catch{msg('login-message','로그인하지 못했습니다. 비밀번호를 확인해 주세요.','error');$('password').value='';}
  finally{loginBtn.disabled=false;}
});
$('logout').addEventListener('click',async()=>{try{await logoutAdmin();}catch{msg('inbox-message','로그아웃하지 못했습니다. 창을 닫기 전 다시 시도해 주세요.','error');}});
if(ready()){
  msg('login-message','비밀번호를 입력해 주세요.');
  watchAdmin((user,error)=>{
    epoch++;activeUser=user;loading=false;clearData();login.hidden=!!user;inbox.hidden=!user;$('logout').hidden=!user;
    if(user){refresh();}
    else if(error)msg('login-message','관리자 권한이 없는 계정입니다.','error');
    else msg('login-message','비밀번호를 입력해 주세요.');
    loginBtn.disabled=false;
  }).catch(()=>msg('login-message','관리자 연결에 실패했습니다. 설정을 확인해 주세요.','error'));
}else{msg('login-message','관리자 시스템이 아직 연결되지 않았습니다. Firebase 설정 완료 후 사용할 수 있습니다.');}
