/* Local review only. The role switch previews navigation, never grants server access. */
(() => {
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const {roles,fields}=KranePortalCatalog, clinical=window.KraneClinical;
const doctor=document.body.classList.contains('role-doctor');
const params=new URLSearchParams(location.search), preview=params.get('cases')==='full';
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const ns=preview?'krane.doctor-preview.v1:'+day()+':':'';
const workflow=ns+'krane.clinical.workflow.v1', opsKey=ns+'krane.operations.v2',settings='krane-admin-settings-demo-v1';
const read=(k,initial={})=>JSON.parse(localStorage.getItem(k)||'null')||initial;
const now=()=>new Date().toISOString(),id=()=>crypto.randomUUID(),values=x=>Object.values(x||{});
const T=(th,en)=>document.documentElement.lang==='th'?th:en;
const label=r=>r&&T(r.th,r.en), option=r=>[r.key,label(r)], stamp=s=>s?new Date(s).toLocaleString(T('th-TH','en-GB'),{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Bangkok'}):'—';
const titles={
 service:['นัดหมายและช่วยเหลือ','Appointments & support','M3 5h18v15H3z M7 3v4m10-4v4M3 10h18M8 15h4'],
 logistics:['จัดการออเดอร์','Order processing','M3 7l9-4 9 4v11l-9 4-9-4z M3 7l9 4 9-4m-9 4v11'],
 privacy:['คำขอข้อมูลส่วนบุคคล','Privacy requests','M12 2l9 4v6q0 6-9 10Q3 18 3 12V6z M8 12l3 3 5-6'],
 finance:['กระทบยอด','Reconciliation','M3 6h18v13H3zM3 10h18M7 15h3'],
 reports:['รายงานธุรกิจ','Business reports','M3 3v18h18M8 16v-4m5 4V6m5 10V9'],
 approvals:['รออนุมัติ','Approvals','M3 4h18v16H3z M7 12l3 3 7-7'],
 governance:['ระบบและประวัติ','Systems & history','M3 4h18v6H3zM3 14h18v6H3z M7 7h2m-2 10h2'],
 quality:['ทบทวนการปรึกษา','Clinical review','M5 4h14v17H5zM9 2h6v4H9zM8 13l3 3 5-6']
};
const staff=Object.keys(roles).filter(k=>k.includes('Doctor')===doctor);
let role=staff.includes(params.get('role'))?params.get('role'):doctor?(location.hash==='#quality'?'Super Doctor':'Doctor'):'Super Admin';
const savedId=params.get('staff');
const account=savedId&&read('krane.review.roles.v1',[]).map(r=>r[1]).find(v=>v.staffId===savedId&&v.active);
const assigned=savedId?(account?.role.split(' + ')||[]):params.get('account')==='doctor-admin'?['Doctor','Admin']:params.get('account')==='doctor-review'?['Doctor','Super Doctor']:[role];
if(!assigned.includes(role))role=assigned.find(k=>staff.includes(k));
if(!role){
 document.querySelector('.cms').replaceChildren(document.createTextNode(T('บัญชีนี้ไม่มีสิทธิ์เข้าหน้านี้','This account cannot view this page.')));
 return;
}
const allowed=page=>assigned.some(k=>k==='Doctor'?doctor&&page!=='quality':staff.includes(k)&&roles[k].pages.includes(page));
const home=()=>roles[role].pages[0];
const route=page=>allowed(page)?page:home();
const state=()=>read(opsKey,{tickets:[],privacy:[],finance:[],events:[],partners:[],servers:[],pages:[],reviews:[]});
const stale=T('ข้อมูลเปลี่ยนแล้ว กรุณาเปิดใหม่','This record changed. Reload before saving.');
const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function change(action,ref,update){
 const s=state();update(s);s.events.unshift({action,ref,role,at:now()});write(opsKey,s);
}
function clinicalChange(action,ref,update){
 const before=localStorage.getItem(workflow),s=JSON.parse(before||'null');
 if(!s)throw Error(stale);
 update(s);s.revision++;(s.portalHistory??=[]).unshift({action,ref,at:now(),role});
 if(before!==localStorage.getItem(workflow))throw Error(stale);
 write(workflow,s);window.dispatchEvent(new Event('krane:clinical-change'));
}
function notify(s,c,text){
 const key=id();s.notifications[key]={id:key,encounterId:c.id,patientId:c.patientId,role:'patient',doctorId:c.doctorId,type:'status',text,at:now(),read:false};
}
const node=(tag,cls='',...kids)=>{const n=document.createElement(tag);n.className=cls;n.append(...kids.filter(k=>k!==undefined&&k!==null));return n;};
const small=t=>node('span','hint',t), text=t=>node('p','',t), strong=t=>node('strong','',t);
const badge=t=>{
 const tone=/^unsuccessful|rejected|mismatch|ไม่สำเร็จ|ปรึกษาไม่สำเร็จ|ยกเลิก|ไม่อนุมัติ/i.test(t)?'error':/in consultation|กำลังปรึกษา/i.test(t)?'live':/pending|รอ|open/i.test(t)?'wait':'normal';
 const el=node('span','badge badge--ok',t);el.dataset.tone=tone;return el;
};
const line=(...x)=>node('div','portal-line',...x), row=(...x)=>node('div','portal-row',...x);
const panel=(title,...x)=>node('section','panel portal-panel',node('h2','panel__title',title),...x);
const empty=()=>small(T('ยังไม่มีรายการ','No records yet'));
function result(message,error=false){
 const el=$('[data-portal-alert]');el.textContent=message;el.classList.toggle('is-error',error);el.hidden=false;
 clearTimeout(result.timer);result.timer=setTimeout(()=>el.hidden=true,4200);
}
function act(fn){
 try{if(fn()===false)return;render();result(T('บันทึกในเบราว์เซอร์แล้ว','Saved in this browser'));}
 catch(e){result(e.message,true);}
}
function button(name,fn,kind='primary'){
 const b=node('button','btn btn--sm btn--'+kind,name);const path=/ดาวน์โหลด|Export/.test(name)?'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4':
  kind==='danger'?'M6 6l12 12M6 18 18 6':
  /แก้ไข|Edit/.test(name)?'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4':
  /เปิด|ส่ง|Review|Open|Send|Submit/.test(name)?'M4 12h16m-6-6 6 6-6 6':'M4 12l5 5L20 6';
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<path d="'+path+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
 b.prepend(icon);b.type='button';b.onclick=()=>act(fn);return b;
}
function field(name,type='text',options=[],initial=''){
 const input=node(type==='select'?'select':type==='textarea'?'textarea':'input',type==='select'?'portal-select':'input');
 if(input.tagName==='INPUT')input.type=type;
 for(const o of options){const [v,t]=Array.isArray(o)?o:[o,o];input.add(new Option(t,v));}
 if(initial!=='')input.value=initial;
 input.required=true;
 if(type==='number'){input.min=0;input.step='0.01';}
 const wrap=node('label','portal-field',small(name),input);
 wrap.get=()=>{if(!input.value.trim()||!input.checkValidity()){input.focus();throw Error(T('ตรวจสอบช่อง ','Check ')+name);}return input.value.trim();};
 wrap.input=input;return wrap;
}
const select=(t,options,initial)=>field(t,'select',options,initial);
function csv(name,rows){
 const safe=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=node('a');a.href=url;a.download=name+'-'+day()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);return false;
}
const status=(key,n)=>label(fields[key].find(x=>x.key===String(n)));
const stage=c=>status('Consultation Status',({draft:1,'screened-out':2,waiting:3,callback:3,booked:4,accepted:5,'in-consult':6,completed:7,cancelled:8,'no-show':8,unsuccessful:8})[c.status])||c.status;
function listCard(title,sub,...items){
 const item=node('article','portal-card',line(strong(title),badge(sub)),...items);item.dataset.portalItem='';return item;
}
function decision(bucket,record,next,reason=''){
 change(next,record.id,s=>{const v=s[bucket].find(t=>t.id===record.id);if(!v||v.status!==record.status)throw Error(stale);Object.assign(v,{status:next,decision:reason,updated:now()});});
}
function support(box,s,w){
 const ticket=field(T('ผู้ติดต่อหรือเลขอ้างอิง','Contact or reference')),via=select(T('ช่องทาง','Channel'),['LINE OA','Email','Partner']),
 kind=select(T('เรื่อง','Topic'),[T('คำถามทั่วไป','Question'),T('ติดตามผู้ที่ขาดนัด','Missed follow-up'),T('บัญชีพาร์ตเนอร์','Partner account'),T('การจัดส่ง','Delivery')]),
 note=field(T('บันทึกการติดต่อ ไม่ระบุข้อมูลสุขภาพ','Contact note, exclude health information'));
 const tickets=panel(T('ติดตามการติดต่อ','Contact log'),line(ticket,via,kind),line(note,button(T('เปิดงาน','Open ticket'),()=>{
  const record={id:id(),ref:ticket.get(),kind:kind.get(),via:via.get(),note:note.get(),status:'open',at:now()};
  change('support.open',record.id,x=>x.tickets.unshift(record));})));
 for(const r of s.tickets)tickets.append(listCard(r.ref,r.status==='open'?T('รอดำเนินการ','Open'):T('ปิดงานแล้ว','Closed'),text([r.via,r.kind,r.note].join(' · ')),small(stamp(r.at)),r.status==='open'?button(T('ปิดงาน','Resolve'),()=>decision('tickets',r,'closed')):null));
 const appointments=panel(T('นัดหมายและสถานะการปรึกษา','Consultation queue'));
 const cases=values(w.cases).sort((a,b)=>Date.parse(a.appointmentAt||a.at)-Date.parse(b.appointmentAt||b.at));
 if(!cases.length)appointments.append(empty());
 for(const c of cases){
  const payment=({paid:T('ชำระแล้ว','Paid'),pending:T('รอชำระ','Unpaid'),acknowledged:T('รับทราบค่าปรึกษาแล้ว','Fee acknowledged')})[c.consultationPayment]||T('ไม่ทราบสถานะชำระ','Payment unconfirmed');
  const waiting=['waiting','accepted','callback'].includes(c.status)&&!c.appointmentAt&&c.at?T('รอ ','Waiting ')+Math.max(0,Math.floor((Date.now()-Date.parse(c.waitingRoomAt||c.at))/60000))+T(' นาที',' min'):'';
  const card=listCard(c.id,stage(c),text([c.name,c.contact?.phone,c.doctorId,c.appointmentAt?stamp(c.appointmentAt):'',payment,waiting].filter(Boolean).join(' · ')));
  const fail=select(T('เหตุผลที่ปรึกษาไม่สำเร็จ','Failure reason'),[['',T('เลือกเหตุผล','Choose a reason')],...fields['Consultation Failure Reason'].map(option)]);
  if(['waiting','callback','accepted','booked'].includes(c.status)){
   const at=field(T('วันและเวลานัดใหม่ (เวลาประเทศไทย)','New appointment (Bangkok)'),'datetime-local');
   card.append(line(at,button(T('ยืนยันเวลานัด','Confirm time'),()=>{
    const date=new Date(at.get()+':00+07:00');if(!(date>Date.now()))throw Error(T('กรุณาเลือกเวลาในอนาคต','Choose a future time'));
    const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
    const key=at.get().slice(0,10),time=fmt.format(date),weekday=new Date(key+'T12:00Z').getUTCDay();
    const schedule=read('krane-doctor-schedule-v1'+(c.doctorId==='DR-01'?'':'.'+c.doctorId),{weekly:{1:'09:00-17:00',2:'09:00-17:00',3:'09:00-17:00',4:'09:00-17:00',5:'09:00-15:00'}});
    const hours=Object.hasOwn(schedule.overrides||{},key)?schedule.overrides[key]:schedule.weekly[weekday];
    const minutes=localStorage.getItem('krane-consult-slot-minutes')==='10'?10:15;
    const asMinutes=t=>Number(t.slice(0,2))*60+Number(t.slice(-2));
    if(!hours||time<hours.slice(0,5)||asMinutes(time)+minutes>asMinutes(hours.slice(-5))||(asMinutes(time)-asMinutes(hours.slice(0,5)))%minutes)throw Error(T('เลือกเวลาในตารางแพทย์','Select an available time within working hours'));
    clinicalChange('appointment.book',c.id,x=>{
     const current=x.cases[c.id];if(current.revision!==c.revision)throw Error(stale);
     const all=values(x.appointments);
     if(all.some(a=>a.encounterId!==c.id&&a.doctorId===c.doctorId&&a.status==='booked'&&Math.abs(Date.parse(a.at)-date)<minutes*60000))throw Error(T('เวลานี้ถูกจองแล้ว','Time already taken'));
     const apt=all.find(a=>a.encounterId===c.id&&a.status==='booked')||{id:id(),encounterId:c.id,patientId:c.patientId,doctorId:c.doctorId};
     x.appointments[apt.id]={...apt,at:date.toISOString(),status:'booked'};
     Object.assign(current,{status:'booked',appointmentAt:date.toISOString(),revision:c.revision+1,updatedAt:now()});notify(x,c,'ยืนยันเวลานัด '+stamp(date));
    });
   })),line(fail,button(T('บันทึกผลไม่สำเร็จ','Mark unsuccessful'),()=>{
    const reason=fail.get();if(['8.1','8.2'].includes(reason)&&(!c.appointmentAt||Date.parse(c.appointmentAt)>Date.now()))throw Error(T('ยังไม่ถึงเวลานัด','Appointment has not started'));
    clinicalChange('consultation.failed',c.id,x=>{
     const current=x.cases[c.id];if(current.revision!==c.revision)throw Error(stale);
     const status=reason==='8.1'?'no-show':'cancelled';
     Object.assign(current,{status,reason:fail.input.selectedOptions[0].textContent,failureCode:reason,revision:c.revision+1,updatedAt:now()});
     values(x.appointments).filter(a=>a.encounterId===c.id&&a.status==='booked').forEach(a=>a.status=status);notify(x,c,'ปรึกษาไม่สำเร็จ · '+current.reason);
    });
   },'danger')));
  }else if(c.failureCode)card.append(small(status('Consultation Failure Reason',c.failureCode)));
  appointments.append(card);
 }
 box.append(appointments,tickets);
}
function logistics(box,s,w){
 const orders=panel(T('ออเดอร์จากการปรึกษา','Consultation orders'),small(T('แสดงเฉพาะรายการที่สร้างจากแผนการรักษาในเบราว์เซอร์นี้','Orders from treatment plans in this browser only')));
 const items=values(w.orders).reverse();
 if(!items.length)orders.append(empty());
 for(const o of items){
  const c=w.cases[o.encounterId];if(!c)continue;
  const paid=o.status==='paid'||c.orderStatus==='paid';
  const step=Math.max(Number(o.portalStep)||1,paid?4:1),title=status('Order Status',step);
  const card=listCard(o.id,title,small([stamp(o.at),o.branch, o.source||status('Order Source',(c.partner||c.channel==='partner')?'2':'1')].filter(Boolean).join(' · ')));
  const update=(action,patch)=>clinicalChange(action,o.id,x=>{
   const v=x.orders[o.id];if(JSON.stringify(v)!==JSON.stringify(o))throw Error(stale);
   Object.assign(v,patch,{updatedAt:now()});notify(x,c,patch.message||status('Order Status',patch.portalStep||step));
  });
  if(step<9&&!o.branch){
   const branch=field(T('สาขาที่รับผิดชอบ','Responsible branch'));
   const source=select(T('ช่องทางออเดอร์','Order source'),fields['Order Source'].map(option),(c.partner||c.channel==='partner')?'2':'1');
   card.append(line(source,branch,button(T('เลือกสาขา','Select branch'),()=>update('branch',{branch:branch.get(),source:status('Order Source',source.get()),portalStep:Math.max(step,2)}))));
  }else if(step===2)card.append(button(status('Order Status',3),()=>update('order.confirm',{portalStep:3})));
  else if(step===3)card.append(small(T('รอผู้ป่วยชำระเงิน','Waiting for patient payment')));
  else if(step===4&&!o.pharmacist){
   const name=field(T('ชื่อเภสัชกรตามผลตอบรับจากสาขา','Pharmacist on branch acknowledgement'));
   card.append(line(name,button(T('บันทึกการตอบรับจากเภสัชกร','Record pharmacy acceptance'),()=>update('pharmacy.accepted',{pharmacist:name.get(),acceptedAt:now(),message:T('เภสัชกรรับใบสั่งยาแล้ว','Prescription accepted')}))));
  }else if(step>=4&&step<8){
   card.append(button(status('Order Status',step+1),()=>update('order.'+(step+1),{portalStep:step+1,deliveryStatus:['','','','','Order received','Preparing','Rider pickup','Dispatched','Delivered'][step+1]})));
  }
  if(o.pharmacist)card.append(small(T('เภสัชกร ','Pharmacist ')+o.pharmacist+' · '+stamp(o.acceptedAt)),button(T('ดาวน์โหลดบันทึกการจัดส่ง','Export dispatch record'),()=>csv('dispatch', [['Order','Branch','Pharmacist','Accepted','Status'],[o.id,o.branch,o.pharmacist,o.acceptedAt,title]]),'secondary'));
  if(paid&&step!==9){
   const reason=select(T('เหตุผลที่ CN','Credit note reason'),[['',T('เลือกเหตุผล','Choose reason')],...fields['Order Status'].filter(v=>v.key.includes('.')).map(option)]);
   card.append(line(reason,button(T('บันทึก CN จำลอง','Record demo credit note'),()=>update('order.cn',{portalStep:9,creditReason:reason.get(),message:status('Order Status',9)}),'danger')));
  }
  if(o.creditReason)card.append(text(status('Order Status',o.creditReason)));
  orders.append(card);
 }
 box.append(orders);
}
function privacy(box,s){
 const ref=field(T('เลขอ้างอิงผู้ใช้','Account reference')),type=select(T('ประเภทคำขอ','Request type'),[['export',T('ส่งออกข้อมูล','Data export')],['correct',T('แก้ไขข้อมูล','Correction')],['delete',T('ลบข้อมูล','Deletion')]]);
 const p=panel(T('คำขอ PDPA','PDPA requests'),small(T('เก็บเฉพาะเลขอ้างอิงและผลอนุมัติ ไม่มีการลบหรือส่งออกข้อมูลจริง','Records a decision only. No data is erased or released.')));
 if(role==='Admin')p.append(line(ref,type,button(T('ส่งให้ Super Admin','Send for approval'),()=>{
  const item={id:id(),ref:ref.get(),kind:type.get(),status:'pending',at:now()};
  change('privacy.request',item.id,d=>d.privacy.unshift(item));
 })));
 if(!s.privacy.length)p.append(empty());
 for(const r of s.privacy){
  const card=listCard(r.ref+' · '+Array.from(type.input.options).find(v=>v.value===r.kind)?.text,r.status,small(stamp(r.at)),r.decision?text(r.decision):null);
  if(role==='Super Admin'&&r.status==='pending'){
   const why=field(T('เหตุผล','Decision note'));
   card.append(line(why,button(T('อนุมัติ','Approve'),()=>decision('privacy',r,'approved',why.get())),button(T('ปฏิเสธ','Reject'),()=>decision('privacy',r,'rejected',why.get()),'danger')));
  }
  p.append(card);
 }
 box.append(p);
}
function finance(box,s){
 const provider=select(T('คู่ค้า','Provider'),['KBank','Lalamove','Grab']),ref=field(T('เลขที่รายการ','Transaction reference')),expected=field(T('ยอดระบบ (บาท)','Expected (THB)'),'number'),actual=field(T('ยอดคู่ค้า (บาท)','Reported (THB)'),'number');
 const p=panel(T('ตรวจยอดชำระและค่าขนส่ง','Payments and delivery charges'),line(provider,ref,expected,actual,button(T('ตรวจสอบยอด','Compare'),()=>{
  const record={id:id(),provider:provider.get(),ref:ref.get(),expected:+expected.get(),actual:+actual.get(),at:now()};
  record.status=record.actual===record.expected?'matched':'mismatch';
  change('finance.compare',record.id,d=>{if(d.finance.some(r=>r.ref===record.ref&&r.provider===record.provider))throw Error(T('รายการนี้มีอยู่แล้ว','Reference already recorded'));d.finance.unshift(record);});
 })));
 for(const r of s.finance){
  const card=listCard(r.provider+' · '+r.ref,r.status,text([r.expected.toFixed(2),r.actual.toFixed(2),'Δ '+(r.actual-r.expected).toFixed(2)].join(' / ')),small(stamp(r.at)),r.decision?text(r.decision):null);
  if(r.status==='mismatch'){const note=field(T('ผลตรวจสอบส่วนต่าง','Resolution'));card.append(line(note,button(T('ปิดส่วนต่าง','Resolve'),()=>decision('finance',r,'resolved',note.get()))));}
  p.append(card);
 }
 box.append(p);
}
function reports(box,s,w){
 const orders=values(w.orders),cases=values(w.cases),paid=orders.filter(o=>o.status==='paid'&&!o.creditReason);
 const totals=[[T('การปรึกษา','Consultations'),cases.length],[T('ปรึกษาสำเร็จ','Completed'),cases.filter(c=>c.status==='completed').length],[T('ออเดอร์','Orders'),orders.length],[T('ยอดรับที่มีข้อมูล (บาท)','Recorded sales (THB)'),paid.reduce((n,o)=>n+(Number(o.paidAmount)||0),0)],[T('ยังไม่มียอดรับ','Missing amounts'),paid.filter(o=>o.paidAmount==null).length],[T('ยอดไม่ตรง','Unreconciled'),s.finance.filter(r=>r.status==='mismatch').length]];
 const p=panel(T('ภาพรวมในเบราว์เซอร์นี้','Local activity'),node('div','portal-grid',...totals.map(([name,n])=>node('div','portal-card',small(name),node('b','portal-number',n.toLocaleString())))),button(T('ดาวน์โหลดรายงาน CSV','Export CSV'),()=>csv('krane-report',[['Metric','Value'],...totals])));
 box.append(p);
}

const destinations=[['hero',T('หัวเรื่องหน้าแรก','Home headline')],['weight','re:body'],['hair','re:hair'],['ed','re:flow']];
const blockTitle=k=>destinations.find(v=>v[0]===k)?.[1]||k;
function blocks(page,s){
 page.querySelector('[data-page-editor]')?.remove();
 const edit=node('details','portal-review',node('summary','',T('แก้ไขหน้าแรก แบนเนอร์ และหน้าโปรแกรม','Edit homepage, banners and program pages')));
 const dest=select(T('ตำแหน่ง','Destination'),destinations),lang=select(T('ภาษา','Language'),[['th','ไทย'],['en','English']]);
 const copy=field(T('หัวเรื่องหรือข้อความโปรแกรม','Headline or program text'),'textarea');
 copy.input.maxLength=220;
 const art=field(T('รูปภาพไม่เกิน 300 KB (ถ้ามี)','Optional image up to 300 KB'),'file');
 art.input.accept='image/jpeg,image/png,image/webp';art.input.required=false;
 const image=node('img','portal-image'),statusLine=small(''),clear=button(T('นำรูปออก','Remove image'),()=>{art.input.value='';setImage('');return false;},'secondary');
 let data='',revision='',loading=false;
 function setImage(v){data=v;image.hidden=clear.hidden=!v;if(v)image.src=v;else image.removeAttribute('src');}
 function load(){
  const r=state().pages.find(x=>x.dest===dest.get()&&x.lang===lang.get());
  revision=r?.id;art.input.value='';copy.input.value=r?.copy||'';setImage(r?.image||'');
  statusLine.textContent=r?.status||T('ยังไม่มีฉบับร่าง','No draft');
 }
 dest.input.onchange=lang.input.onchange=load;load();
 art.input.onchange=async()=>{
  const file=art.input.files[0];if(!file)return;
  if(file.size>300000||!['image/jpeg','image/png','image/webp'].includes(file.type)){art.input.value='';result(T('ตรวจชนิดและขนาดรูปภาพ','Check image size and type'),true);return;}
  loading=true;
  try{
   const encoded=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(file);});
   const test=new Image();test.src=encoded;await test.decode();if(art.input.files[0]===file)setImage(encoded);
  }catch{art.input.value='';result(T('เปิดรูปไม่ได้','Invalid image'),true);}finally{loading=false;}
 };
 function save(status){
  if(loading)return false;
  const v={id:id(),dest:dest.get(),lang:lang.get(),copy:copy.get(),image:data,status,at:now()};
  change('content.'+status,v.id,x=>{
   const old=x.pages.find(r=>r.dest===v.dest&&r.lang===v.lang);
   if(old?.id!==revision)throw Error(stale);
   x.pages=x.pages.filter(r=>r!==old||r.status==='approved');x.pages.unshift(v);
  });
  return true;
 }
 const card=node('div','portal-card',line(dest,lang),copy,art,image,line(clear,statusLine),line(button(T('บันทึกร่าง','Save draft'),()=>save('draft'),'secondary'),button(T('ส่งอนุมัติ','Submit for approval'),()=>save('pending'))));
 edit.append(small(T('ดูผลหลังอนุมัติได้ในชุดทดสอบแยกเท่านั้น','Approved changes appear only in the separate review build')),card);
 const panel=node('div','panel portal-panel',edit);panel.dataset.pageEditor='';
 page.querySelector('.page-head').after(panel);
}
function pageApprovals(box,s){
 const section=panel(T('หน้าแรกและโปรแกรม','Homepage and programs'));
 for(const r of s.pages.filter(v=>v.status==='pending')){
  const card=listCard(blockTitle(r.dest),r.lang,text(r.copy));
  if(r.image){const img=node('img','portal-image');img.src=r.image;card.append(img);}
  const decide=status=>change('content.'+status,r.id,x=>{
   const v=x.pages.find(t=>t.id===r.id);if(!v||v.status!=='pending')throw Error(stale);
   if(status==='approved')x.pages=x.pages.filter(t=>t===v||t.dest!==v.dest||t.lang!==v.lang);
   v.status=status;v.reviewedAt=now();
  });
  card.append(line(button(T('อนุมัติ','Approve'),()=>decide('approved')),button(T('ปฏิเสธ','Reject'),()=>decide('rejected'),'danger')));
  section.append(card);
 }
 if(!section.querySelector('article'))section.append(empty());
 box.append(section);
}


function approvals(box,s){
 pageApprovals(box,s);
 const prefs=read(settings),p=panel(T('โปรโมชัน','Promotions'));
 for(const c of prefs.coupons||[]){
  const card=listCard(c.code,c.approval||'pending',text([c.value+(c.type==='percent'?'%':' THB'),c.scope,c.vertical,c.start+' – '+c.end,(c.uses||0)+' / '+c.maxUses].join(' · ')));
  if(!c.approval||c.approval==='pending'){
   const decideCoupon=approval=>{
    const obj=read(settings),v=obj.coupons.find(x=>x.code===c.code);if(!v||(v.approval&&v.approval!=='pending'))throw Error(stale);
    change('coupon.'+approval,c.code,()=>{});v.approval=approval;v.reviewedAt=now();write(settings,obj);window.dispatchEvent(new Event('krane:coupons'));
   };
   card.append(line(button(T('อนุมัติ','Approve'),()=>decideCoupon('approved')),button(T('ปฏิเสธ','Reject'),()=>decideCoupon('rejected'),'danger')));
  }
  p.append(card);
 }
 if(!prefs.coupons?.length)p.append(empty());
 const articles=panel(T('บทความที่รออนุมัติ','Articles awaiting review'));
 const pending=KraneArticleStore.records().filter(r=>r.status==='Pending approval');
 for(const a of pending)articles.append(listCard(a.draft.title,a.status,button(T('เปิดบทความ','Review article'),()=>{go('content');$$('[data-editorial-rows] tr').find(r=>r.firstChild.textContent===a.draft.title)?.querySelector('button')?.click();return false;})));
 if(!pending.length)articles.append(empty());
 box.append(p,articles);
}
function governance(box,s,w){
 for(const [bucket,labelText,category] of [['servers',T('เซิร์ฟเวอร์การปรึกษา','Conference servers'),'Server Status'],['partners',T('ราคาตามช่องทาง','Partner pricing'),'Price Group']]){
  const name=field(bucket==='servers'?T('ชื่อเซิร์ฟเวอร์','Server name'):T('รหัสช่องทางจากลิงก์','Partner link ID')),setting=select(category,fields[category].map(option));
  const p=panel(labelText,line(name,setting,button(T('บันทึก','Save'),()=>{
   const ref=name.get(),key=setting.get();
   change(bucket+'.save',ref,d=>{const prev=d[bucket].find(v=>v.ref===ref);if(prev)prev.key=key;else d[bucket].push({ref,key});});
  })));
  for(const v of s[bucket])p.append(row(strong(v.ref),badge(status(category,v.key)),button(T('แก้ไข','Edit'),()=>{name.input.value=v.ref;setting.input.value=v.key;setting.input.focus();return false;},'secondary')));
  box.append(p);
 }
 const p=panel(T('ประวัติการดำเนินการ','Action history'));
 const logs=[...s.events,...(w.portalHistory||[])].sort((a,b)=>b.at.localeCompare(a.at));
 if(!logs.length)p.append(empty());
 for(const e of logs)p.append(row(strong(e.action),small(e.ref),small(e.role+' · '+stamp(e.at))));
 box.append(p);
 const glossary=panel(T('สถานะและตัวเลือก','Status reference'));
 for(const [name,group] of Object.entries(fields)){
  const detail=node('details','portal-review',node('summary','',name+' · '+group.length));
  for(const v of group)detail.append(row(strong(v.key+' · '+v.th),small(v.en)));
  glossary.append(detail);
 }
 box.append(glossary);
}
function quality(box,s){
 const p=panel(T('ตรวจคุณภาพเคส','Case review'));
 const cases=clinical.cases().sort((a,b)=>Number(s.reviews.some(v=>v.ref===b.id&&v.status==='flagged'))-Number(s.reviews.some(v=>v.ref===a.id&&v.status==='flagged')));
 for(const c of cases){
  const review=s.reviews.find(r=>r.ref===c.id),decisionNote=field(T('ข้อเสนอแนะถึงแพทย์','Feedback to clinician'),'textarea',[],review?.note);
  const card=listCard(c.id+' · '+c.name,stage(c),small(c.doctorId||'DR-01'));
  const detail=node('details','portal-review',node('summary','',T('ดูข้อมูลการปรึกษา','Review record')));
  const plan=read(workflow).plans?.[c.id]||clinical.records('plan').find(v=>v.encounterId===c.id);
  detail.append(text(c.concern||c.category),text(plan?.summary||T('ยังไม่มีสรุปการรักษา','No summary yet')));
  for(const a of c.answers||[])detail.append(text([a.question||a.label,a.answer||a.value].flat().filter(Boolean).join(' · ')));
  const save=status=>{const note=decisionNote.get();change('review.'+status,c.id,d=>{d.reviews=d.reviews.filter(v=>v.ref!==c.id);d.reviews.unshift({ref:c.id,note,status,at:now(),doctorId:c.doctorId||'DR-01'});});};
  detail.append(decisionNote,line(button(T('ส่งให้ติดตาม','Flag for follow-up'),()=>save('flagged')),button(T('ทบทวนเสร็จ','Complete review'),()=>save('reviewed'),'secondary')));
  if(review)card.append(small(review.status+' · '+stamp(review.at)));
  card.append(detail);p.append(card);
 }
 box.append(p);
}


function setupChannels(){
 const table=$('#config .table'),target=table.closest('.panel'),heading=target.querySelector('.panel__head');
 const name=field(T('ชื่อช่องทาง','Channel name')),ref=field(T('รหัสช่องทาง','Channel ID'));
 const group=select(T('กลุ่มราคา','Price group'),fields['Price Group'].map(option));
 const checkbox=(name,enabled=false)=>{
  const input=node('input');input.type='checkbox';input.checked=enabled;
  return {input,label:node('label','',input,' '+name)};
 };
 const auto=checkbox(T('จับคู่อัตโนมัติ','Auto-match'),true),choose=checkbox(T('เลือกแพทย์','Choose doctor')),nurse=checkbox(T('คัดกรองก่อนตรวจ','Pre-screen'));
 const list=node('div','portal-panel'),form=node('div','portal-card');
 form.hidden=true;form.dataset.channelEditor='';
 const error=node('div','account-error');error.setAttribute('role','alert');
 let current=null;
 const setForm=r=>{
  current=r;name.input.value=r?.name||'';ref.input.value=r?.ref||'';group.input.value=r?.price||'1';
  group.input.dispatchEvent(new Event('cms-sync'));
  auto.input.checked=r?.auto??true;choose.input.checked=!!r?.choose;nurse.input.checked=!!r?.nurse;
  error.textContent='';form.hidden=false;name.input.focus();return false;
 };
 function draw(){
  list.replaceChildren();
  for(const r of state().channels||[]){
   const desc=[r.auto?auto.label.textContent:'',r.choose?choose.label.textContent:'',r.nurse?nurse.label.textContent:''].filter(Boolean).join(' · ');
   const edit=button(T('แก้ไข','Edit'),()=>setForm(r),'secondary');
   const remove=button(T('ลบช่องทาง','Remove channel'),()=>{
    if(!confirm(T('ลบช่องทางตัวอย่าง ','Remove demo channel ')+r.name+'?'))return false;
    change('channel.remove',r.ref,s=>{
     if(s.channels?.find(v=>v.id===r.id)?.at!==r.at)throw Error(stale);
     s.channels=s.channels.filter(v=>v.id!==r.id);
    });form.hidden=true;draw();
   },'danger');
   list.append(listCard(r.name+' · '+r.ref,status('Price Group',r.price),text(desc),line(edit,remove)));
  }
  heading.querySelector('.badge').textContent=(table.tBodies[0].rows.length+list.childElementCount)+T(' ช่องทาง',' channels');
 }
 const save=button(T('บันทึกช่องทาง','Save channel'),()=>{
  const record={id:current?.id||id(),name:name.get(),ref:ref.get().toLowerCase(),price:group.get(),auto:auto.input.checked,choose:choose.input.checked,nurse:nurse.input.checked,at:now()};
  if(!record.auto&&!record.choose){error.textContent=T('เลือกวิธีหาแพทย์อย่างน้อยหนึ่งวิธี','Choose at least one matching method');return false;}
  change('channel.save',record.ref,s=>{
   s.channels??=[];
   const old=s.channels.find(v=>v.id===record.id);
   if(old?.at!==current?.at)throw Error(stale);
   if(['krane','direct','mtl','grab'].includes(record.ref)||s.channels.some(v=>v.ref===record.ref&&v.id!==record.id))throw Error(T('รหัสช่องทางซ้ำ','Channel ID already exists'));
   if(old)Object.assign(old,record);else s.channels.push(record);
  });
  form.hidden=true;draw();
 });
 save.dataset.channelSave='';
 const add=button(T('เพิ่มช่องทาง','Add channel'),()=>setForm(null));add.dataset.channelAdd='';
 form.append(line(name,ref,group),line(auto.label,choose.label,nurse.label),error,line(save,button(T('ยกเลิก','Cancel'),()=>{form.hidden=true;return false;},'secondary')));
 const panel=node('section','panel portal-panel',row(node('h2','panel__title',T('ช่องทางเพิ่มเติม','Additional channels')),add),form,list);
 target.after(panel);draw();
}


function setupQuestions(){
 const trigger=$('[data-question-edit]'),hint=$('#quiz-build-note');
 hint.textContent=T('แก้ไขคำถามเสริมในชุดทดสอบเท่านั้น คงคำถามหลักและการคัดกรองเดิม','Supplemental questions in the review build only. Core screening stays unchanged.');
 trigger.textContent=T('จัดการคำถามเสริม','Manage extra questions');
 const body=node('div','portal-card');body.hidden=true;hint.after(body);
 const programs=[['general',label(fields['Health Program'][0])],['weight','re:body'],['hair','re:hair'],['sexual','re:flow'],['skin',T('ผิว','Skin')],['sleep',T('การนอน','Sleep')],['hormone',T('ฮอร์โมน','Hormone')]];
 const target=select(T('แบบสอบถาม','Questionnaire'),programs),lang=select(T('ภาษา','Language'),[['th','ไทย'],['en','English']]);
 const title=field(T('คำถาม','Question')),choices=field(T('ตัวเลือก บรรทัดละหนึ่งข้อ','Options, one per line'),'textarea');
 const type=select(T('วิธีตอบ','Answer type'),[['single',T('เลือกหนึ่งข้อ','Single choice')],['multi',T('เลือกหลายข้อ','Multiple choice')],['dropdown',T('รายการเลือก','Dropdown')],['text',T('พิมพ์คำตอบ','Free text')],['date',T('วันที่','Date')]]);
 const preview=node('div','portal-panel'),list=node('div','portal-panel');
 let current=null;
 const optionList=()=>[...new Set(choices.input.value.split('\n').map(v=>v.trim()).filter(Boolean))];
 function draw(){
  preview.replaceChildren(strong(title.input.value));
  choices.hidden=['text','date'].includes(type.get());
  if(choices.hidden){preview.append(field(title.input.value,type.get()));return;}
  if(type.get()==='dropdown'){preview.append(select(title.input.value,optionList()));return;}
  const group=id();
  for(const v of optionList()){
   const input=node('input');input.type=type.get()==='multi'?'checkbox':'radio';input.name=group;
   preview.append(node('label','',input,' '+v));
  }
 }
 function reset(){
  current=null;title.input.value=choices.input.value='';type.input.value='single';draw();
  list.replaceChildren();
  const items=(state().questions||[]).filter(r=>r.program===target.get()&&r.lang===lang.get());
  for(const v of items){
   const edit=button(T('แก้ไข','Edit'),()=>{current=v;title.input.value=v.title;choices.input.value=v.options.join('\n');type.input.value=v.type;draw();title.input.focus();return false;},'secondary');
   const toggle=button(v.active?T('ปิดใช้งาน','Disable'):T('เปิดในชุดทดสอบ','Enable in review'),()=>{
    change('question.toggle',v.id,x=>{const r=x.questions.find(t=>t.id===v.id);if(r?.updated!==v.updated)throw Error(stale);r.active=!r.active;r.updated=now();});reset();
   },v.active?'danger':'primary');
   list.append(listCard(v.title,v.active?T('เปิด','Enabled'):T('ร่าง','Draft'),text(v.options.join(' / ')),line(edit,toggle)));
  }
  if(!items.length)list.append(empty());
 }
 const save=button(T('บันทึกร่าง','Save draft'),()=>{
  const v={id:current?.id||id(),program:target.get(),lang:lang.get(),title:title.get(),type:type.get(),options:choices.hidden?[]:optionList(),active:false,updated:now()};
  if(!choices.hidden&&v.options.length<2)throw Error(T('ต้องมีอย่างน้อย 2 ตัวเลือก','At least two options required'));
  change('question.save',v.id,x=>{
   x.questions??=[];const prev=x.questions.find(t=>t.id===v.id);
   if(prev?.updated!==current?.updated)throw Error(stale);
   if(prev)Object.assign(prev,v);else x.questions.push(v);
  });reset();
 });
 target.input.onchange=lang.input.onchange=reset;
 for(const el of [title,choices,type])el.input.oninput=draw;
 body.append(line(target,lang),line(title,type),choices,strong(T('ตัวอย่าง','Preview')),preview,line(save,button(T('เริ่มใหม่','Clear'),()=>{reset();return false;},'secondary')),list);
 trigger.setAttribute('aria-expanded','false');
 trigger.onclick=()=>{body.hidden=!body.hidden;trigger.setAttribute('aria-expanded',String(!body.hidden));if(!body.hidden)reset();};
 const link=$('[data-question-link]');link.hidden=role!=='Super Admin';
 link.onclick=()=>{go('config');if(body.hidden)trigger.click();trigger.scrollIntoView({block:'center'});};
}


const handlers={service:support,logistics,privacy,finance,reports,approvals,governance,quality};
const notice=node('div','portal-notice');notice.hidden=true;notice.dataset.portalAlert='';notice.setAttribute('role','status');document.body.append(notice);

const rail=$('.cms-rail'),brand=rail.querySelector('.cms-rail__brand');
const roleNames={Doctor:['แพทย์','Doctor'],Admin:['แอดมิน','Admin'],'Super Doctor':['แพทย์ผู้ทบทวน','Super Doctor'],'Super Admin':['ผู้ดูแลระบบ','Super Admin']};
const roleName=k=>roleNames[k]?T(...roleNames[k]):k;
const picker=select(T('บทบาท','Role'),assigned.map(k=>[k,roleName(k)]),role);
picker.classList.add('portal-picker');picker.input.dataset.staffRole='';
picker.hidden=assigned.length===1;brand.after(picker);
function destination(other,key){
 const url=new URL(other.includes('Doctor')?'cms-doctor.html':'cms-admin.html',location.href);
 url.search=location.search;
 url.searchParams.set('role',other);
 url.hash=key;
 return url.href;
}
picker.input.onchange=()=>location.assign(destination(picker.get(),roles[picker.get()].pages[0]));
const descriptors={
 dashboard:['หน้าหลัก','Dashboard','M3 10l9-7 9 7v11H3zM9 21v-8h6v8'],
 queue:['ผู้เข้ารับการปรึกษา','Consultations','M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M17 4q6 4 0 7M18 15q4 1 4 6'],
 doctors:['แพทย์','Doctors','M6 3v7a6 6 0 0 0 12 0V3M4 3h4m8 0h4M12 16q1 7 8 3'],
 followups:['ติดตามผล','Follow-ups','M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4 0v5l3 2'],
 availability:['ตั้งเวลาทำงาน','Working hours','M12 2a10 10 0 1 0 .01 0M12 6v6l4 2'],
 schedule:['ตารางตรวจ','Schedule',titles.service[2]],
 'audit-log':['บันทึกตรวจสอบทางคลินิก','Clinical audit log','M5 4h14v17H5zM9 2h6v4H9zM9 11h6m-6 5h6'],
 'doctor-profile':['โปรไฟล์ของฉัน','My profile','M12 3a4 4 0 1 0 .01 0M4 21a8 7 0 0 1 16 0'],
 cases:['ภาพรวมงาน','Operations','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
 fulfilment:['ติดตามการจัดส่ง','Fulfilment','M2 5h12v12H2zM14 9h4l4 5v3h-8M6 17a2 2 0 1 0 .01 0M18 17a2 2 0 1 0 .01 0'],
 ...titles
};
const groups=[
 ['main','หลัก','Main',['dashboard']],
 ['care','งานปรึกษา','Consultations',['queue','doctors','followups']],
 ['practice','งานของฉัน','My practice',['availability','schedule','audit-log','doctor-profile']],
 ['quality','ทบทวนคุณภาพ','Quality',['quality']],
 ['admin','งานแอดมิน','Operations',['cases','service','logistics','fulfilment','privacy']],
 ['manage','จัดการระบบ','Management',['users','content','pricing','coupons','config','approvals','governance']],
 ['report','รายงานและบัญชี','Reports & finance',['finance','reports']]
];
const oldLinks=new Map($$('.cms-rail__link[data-page]').map(a=>[a.dataset.page,a]));
const sections=[];
function groupState(item,expanded){
 item.header.setAttribute('aria-expanded',String(expanded));
 item.links.hidden=!expanded;
}
function buildGroups(){
 for(const n of $$('.cms-rail__group'))n.remove();
 let previous=picker;
 for(const [key,th,en,ids] of groups){
  const links=node('div','staff-links'),header=node('button','staff-group');
  header.type='button';links.id='staff-links-'+key;header.setAttribute('aria-controls',links.id);
  for(const page of ids){
   const owner=assigned.find(k=>k==='Doctor'?groups.slice(0,3).some(g=>g[3].includes(page)):roles[k].pages.includes(page));
   if(!owner)continue;
   let a=oldLinks.get(page);
   if(!a){
    a=node('a','cms-rail__link');a.dataset.crossPage=page;
    a.href=destination(owner,page);
   }
   links.append(a);
  }
  if(!links.childElementCount)continue;
  previous.after(header,links);previous=links;
  const item={key,th,en,links,header};sections.push(item);
  const storageKey='krane.nav.'+assigned.join('.')+'.'+key;
  groupState(item,sessionStorage.getItem(storageKey)!=='closed');
  header.onclick=()=>{groupState(item,links.hidden);sessionStorage.setItem(storageKey,links.hidden?'closed':'open');};
 }
}
buildGroups();

const pages=$$('[data-portal-page]');
const search=$('.cms-top__search input');
function filter(){
 const term=search.value.trim().toLowerCase();
 $$('.page.is-active [data-portal-item]').forEach(n=>n.hidden=!n.textContent.toLowerCase().includes(term));
}
search.addEventListener('input',filter);
function nav(){
 document.body.dataset.previewRole=role;
 picker.querySelector('.hint').textContent=T('บทบาท','Role');
 const name=$('[data-role-label]');if(name){name.hidden=assigned.length>1;name.textContent=roleName(role);}
 for(const item of sections)item.header.textContent=T(item.th,item.en);
 $$('.cms-rail__link').forEach(a=>{
  const page=a.dataset.page||a.dataset.crossPage;
  a.hidden=!a.dataset.crossPage&&!allowed(page);
  if(a.dataset.crossPage||a.hasAttribute('data-portal-link')){
   const [th,en,path]=descriptors[page];
   const icon=node('span','ic');
   icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
   a.replaceChildren(icon,T(th,en));
  }
  if(!a.dataset.crossPage)a.href='#'+page;
 });
 if(!doctor){
  $('[data-question-link]').textContent=T('จัดการแบบสอบถาม','Intake quiz');
  $('[data-user-name]').textContent=role;
  $('#content button[value="Published"]').hidden=role!=='Super Admin';

 }
}
function render(){
 const page=$('.page.is-active');if(!page)return;
 const key=page.id;
 if(!allowed(key))return;
 if(doctor&&key==='audit-log'){
  page.querySelector('[data-quality-notes]')?.remove();
  const p=panel(T('ข้อเสนอแนะจาก Super Doctor','Super Doctor feedback'));
  p.dataset.qualityNotes='';
  const reviews=state().reviews.filter(r=>r.doctorId===clinical.doctorId());
  for(const r of reviews)p.append(listCard(r.ref,r.status,text(r.note),small(stamp(r.at))));
  if(!reviews.length)p.append(empty());page.querySelector('.page-head').after(p);
 }
 if(key==='content')blocks(page,state());
 if(!handlers[key])return;
 page.replaceChildren(node('div','page-head',node('div','',node('h1','page-head__t',T(...titles[key])),node('p','page-head__s',role+' · '+T('ข้อมูลจำลองในเบราว์เซอร์','Browser preview')))));
 try{handlers[key](page,state(),read(workflow));filter();}
 catch(e){page.append(text(T('โหลดไม่ได้ กรุณาตรวจสอบข้อมูลในเบราว์เซอร์','Could not load local records')));console.error(e);}
}
function open(key){
 const parent=sections.find(item=>[...item.links.children].some(a=>a.dataset.page===key));
 if(parent)groupState(parent,true);
 if(assigned.includes('Super Doctor')&&assigned.includes('Doctor')){
  role=key==='quality'?'Super Doctor':'Doctor';
  picker.input.value=role;picker.input.dispatchEvent(new Event('cms-sync'));
  document.body.dataset.previewRole=role;
 }

 if(handlers[key])search.value='';
 $$('.cms-rail__link').forEach(a=>{if(a.dataset.page===key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 render();
}
window.KranePortal={route,open,get role(){return role;}};
nav();
const originalLanguage=document.documentElement.lang;
addEventListener('load',()=>{if(document.documentElement.lang!==originalLanguage){nav();render();}});
const initial=location.hash.slice(1)||home();
if(!allowed(initial)||!document.getElementById(initial))window.go(home());
else if(handlers[initial])window.go(initial);
else open(initial);
document.addEventListener('click',e=>{
 if(e.target.closest('.cms-rail__link[data-page]'))e.preventDefault();
 if(e.target.closest('.lang__opt'))setTimeout(()=>{nav();render();},60);
});
addEventListener('storage',e=>{
 if(![opsKey,workflow,settings].includes(e.key))return;
 if($('.page.is-active [data-page-editor] details[open],.page.is-active [data-portal-item] :focus,.page.is-active .portal-field :focus')){
  result(T('ข้อมูลมีการเปลี่ยนแปลง กรุณาตรวจอีกครั้ง','Records changed. Check before saving.'));return;
 }
 render();
});
if(!doctor){
 setupChannels();
 setupQuestions();
 if(role==='Admin'){
  $$('#cases [data-service]').forEach(el=>el.removeAttribute('data-service'));
  const tracking=$('[data-golden-open-tracking]');if(tracking)tracking.hidden=true;
 }
 $('[data-export-orders]').onclick=()=>csv('orders',[['Order','Owner','Stage','Payment'],...$$('#cases tr[data-order-id]').map(r=>['orderId','owner','stage','payment'].map(k=>r.dataset[k]))]);
 $('#cases .page-head__s').textContent=T('รายการตัวอย่างและปัญหาที่ต้องติดตาม','Sample orders and exceptions');
 const hint=node('p','hint portal-help');$('[data-user-role-input]').closest('.field').after(hint);
 function explain(){
  const v=$('[data-user-role-input]').value;
  hint.textContent=v.includes(' + ')?v+' · '+T('รวมเมนูทั้งสองบทบาท','Both roles share the sidebar'):roles[v]?v+' · Phase '+roles[v].phase+' · '+roles[v].pages.map(k=>titles[k]?T(...titles[k]):k).join(' / '):T('บัญชีนอกพอร์ทัลเจ้าหน้าที่','Non-staff account');
 }
 $('[data-user-role-input]').addEventListener('change',explain);
 document.addEventListener('click',e=>{if(e.target.closest('[data-user-open]'))explain();});
 $('#content [data-editorial-form]').addEventListener('submit',e=>{
  if(role!=='Super Admin'&&e.submitter?.value==='Published'){e.preventDefault();e.stopImmediatePropagation();result(T('รอ Super Admin อนุมัติ','Super Admin approval required'),true);}
 },true);
}
})();
