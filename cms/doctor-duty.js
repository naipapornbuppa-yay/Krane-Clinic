/* Krane doctor duty review, prototype only.
   Uses the existing clinical demo API/consultation pages; no network requests.
   Matching, timeouts and admin alerts are demonstrations, not server events. */
(function () {
  'use strict';
  const sec = n => Math.max(0, Math.ceil(n / 1000));
  function createDuty(now = () => Date.now()) {
    let state = 'offline', shiftEnabled = true, shiftStarted = true, pauseAt = null;
    let pending = null, active = null, stopAfter = false, last = '', excluded = new Set();
    const snapshot = () => ({state, shiftEnabled, shiftStarted, pauseAt, pending, active, stopAfter, last, excluded:[...excluded]});
    function start() { if(state!=='offline'|| !shiftEnabled)return false; state='available';last='checked-in';return true; }
    function pause() { if(state!=='available'||active)return false; if(pending){excluded.add(pending.id);pending=null;last='expired';} state='break';pauseAt=now();return true; }
    function resume() { if(state!=='break')return false;state='available';pauseAt=null;last='resumed';return true; }
    function stop() { if(state==='offline')return false;if(active){stopAfter=true;last='stop-after';return true;} if(pending)excluded.add(pending.id);pending=null;state='offline';pauseAt=null;last='stopped';return true; }
    function configure(enabled,started) { if(state!=='offline')return false;shiftEnabled=enabled;shiftStarted=started;return true; }
    function beginShift(){shiftStarted=true;}
    function offer(c,{followup=false}={}) { if(!c||!c.id||active||pending||excluded.has(c.id)||!shiftStarted||!(state==='available'||(followup&&state==='break')))return false;pending={...c,followup,deadline:now()+30000};last='offered';return true; }
    function tick() { if(pending&&now()>=pending.deadline){excluded.add(pending.id);pending=null;last='expired';return true;}return false;}
    function accept(){tick();if(!pending)return null;const c=pending;pending=null;active=c;state='occupied';pauseAt=null;last='accepted';return c;}
    function finish(){if(!active&&state!=='occupied')return false;if(active)excluded.add(active.id);active=null;state=stopAfter?'offline':'available';stopAfter=false;last='finished';return true;}
    function externalActive(c){if(!active){active=c||{id:'existing'};state='occupied';pending=null;pauseAt=null;}}
    function fail(){if(active)excluded.add(active.id);active=null;state=stopAfter?'offline':'available';stopAfter=false;last='failed';}
    return {snapshot,start,pause,resume,stop,configure,beginShift,offer,tick,accept,finish,externalActive,fail,seconds:()=>pending?sec(pending.deadline-now()):0,pauseSeconds:()=>pauseAt===null?0:Math.floor((now()-pauseAt)/1000)};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={createDuty};
  if(typeof document==='undefined')return;
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const page=$('#dashboard');if(!page)return;
  const th=()=>!!$('.lang__opt[data-lng="th"].is-active');
  const t=(en,thai)=>th()?thai:en;
  const duty=createDuty(), api=()=>window.KraneClinical;
  const panel=document.createElement('section');panel.className='panel doctor-duty';panel.dataset.dutyReview='';
  panel.innerHTML='<div class="doctor-duty__main"><div><div class="doctor-duty__eyebrow" data-duty-label></div><div class="doctor-duty__title"><span class="doctor-duty__dot"></span><strong data-duty-state></strong></div><div class="hint" data-duty-shift></div></div><div class="doctor-duty__actions"><button class="btn btn--primary" type="button" data-duty-start></button><button class="btn btn--secondary" type="button" data-duty-pause hidden></button><button class="btn btn--ghost" type="button" data-duty-stop hidden></button></div></div><div class="doctor-duty__notice" data-duty-notice role="status" hidden></div><div class="doctor-duty__demo"><span data-duty-demo-label></span><label><span class="sr-only" data-duty-scenario-label></span><select class="select" data-duty-scenario><option value="in">During shift</option><option value="early">15 min before shift</option><option value="out">Outside shift</option></select></label><button class="btn btn--ghost btn--sm" type="button" data-duty-start-shift hidden></button><button class="btn btn--ghost btn--sm" type="button" data-duty-offer></button><button class="btn btn--ghost btn--sm" type="button" data-duty-followup></button></div>';
  page.querySelector('.page-head').insertAdjacentElement('afterend',panel);
  const previous=page.querySelector('[data-status-switch]');if(previous)previous.hidden=true;
  const offer=document.createElement('dialog');offer.className='doctor-duty-offer';offer.id='doctor-duty-offer';offer.setAttribute('aria-labelledby','duty-offer-title');
  offer.innerHTML='<div class="doctor-duty-offer__ring" role="timer" aria-live="off"><b data-duty-seconds>30</b><small data-duty-sec-label></small></div><div class="doctor-duty__eyebrow" data-duty-offer-label></div><h2 id="duty-offer-title"></h2><span class="badge badge--ok" data-duty-category></span><dl><div><dt data-duty-time-label></dt><dd data-duty-time></dd></div><div><dt data-duty-type-label></dt><dd data-duty-type></dd></div></dl><button class="btn btn--primary" type="button" data-duty-accept></button><p class="hint" data-duty-offer-note></p>';
  document.body.append(offer);
  const confirm=document.createElement('dialog');confirm.className='doctor-duty-offer doctor-duty-confirm';confirm.setAttribute('aria-labelledby','duty-confirm-title');
  confirm.innerHTML='<h2 id="duty-confirm-title"></h2><p class="hint" data-duty-confirm-text></p><div class="doctor-duty__actions"><button class="btn btn--secondary" type="button" data-duty-cancel-stop></button><button class="btn btn--primary" type="button" data-duty-confirm-stop></button></div>';
  document.body.append(confirm);
  const statusLabel=state=>({offline:t('Offline','ออฟไลน์'),available:t('Available','ออนไลน์ · พร้อมรับเคส'),break:t('On break','พักรับเคส'),occupied:t('In consultation','กำลังปรึกษา')})[state];
  const casePool=()=>{try{return api().cases().filter(c=>(c.doctorId||'DR-01')===api().doctorId()&&c.consent!==false);}catch{return [];}};
  function findCase(followup=false){
    const s=duty.snapshot();const cases=casePool();return cases.find(c=>!s.excluded.includes(c.id)&&(followup? c.status==='booked'&&(!c.appointmentAt||Date.parse(c.appointmentAt)<=Date.now()+5*60000) : ['waiting','callback'].includes(c.status)));
  }
  function put(s,v,r=panel){const el=$(s,r);if(el&&el.textContent!==String(v??''))el.textContent=v??'';}
  function syncCore(){
    const s=duty.snapshot(), pill=$('[data-status-pill]'), pillText=$('[data-status-pill-text]');
    if(pill){pill.classList.toggle('is-off',s.state==='offline');pill.classList.toggle('oncall--busy',['break','occupied'].includes(s.state));}
    if(pillText)pillText.textContent=statusLabel(s.state);
    const self=$('[data-self-status]');if(self){self.textContent=statusLabel(s.state);self.className='badge '+(s.state==='available'?'badge--done':s.state==='offline'?'badge--mute':'badge--warn');const row=self.closest('tr');if(row)row.dataset.dfStatus=s.state==='available'?'available':s.state==='offline'?'offline':'occupied';}
    const notice=$('[data-occupied-note]');if(notice)notice.hidden=true;
  }
  function render(){
    duty.tick();const s=duty.snapshot();panel.dataset.state=s.state;
    put('[data-duty-label]',t('Service status','สถานะการลงตรวจ'));put('[data-duty-state]',statusLabel(s.state));
    put('[data-duty-shift]',s.shiftEnabled?(s.shiftStarted?t('Demo shift · 11:00–17:00','เวรตัวอย่าง · 11:00–17:00'):t('Check-in opens 15 minutes before shift','เช็คอินได้ 15 นาทีก่อนเวลาเวร')):t('No scheduled shift · set working hours','ไม่มีเวร · กรุณาเพิ่มตารางเวร'));
    put('[data-duty-start]',t('Start duty','เริ่มลงตรวจ'));put('[data-duty-pause]',s.state==='break'?t('Resume accepting','กลับมารับเคส'):t('Pause new cases','พักรับเคส'));put('[data-duty-stop]',s.stopAfter?t('Ends after this consultation','หยุดหลังจบเคส'):t('End duty','หยุดลงตรวจ'));
    let el=$('[data-duty-start]',panel);el.hidden=s.state!=='offline';el.disabled=!s.shiftEnabled;
    el=$('[data-duty-pause]',panel);el.hidden=!['available','break'].includes(s.state);el=$('[data-duty-stop]',panel);el.hidden=s.state==='offline';el.disabled=s.stopAfter;
    put('[data-duty-demo-label]',t('Prototype controls','ตัวควบคุมเดโม'));put('[data-duty-scenario-label]',t('Shift scenario','จำลองช่วงเวลา'));
    const scenario=$('[data-duty-scenario]',panel);scenario.disabled=s.state!=='offline';const opts=scenario.options;opts[0].textContent=t('During shift','ในเวลาเวร');opts[1].textContent=t('15 min before shift','ก่อนเวร 15 นาที');opts[2].textContent=t('Outside shift','นอกเวร');
    el=$('[data-duty-start-shift]',panel);el.hidden=s.shiftStarted||!s.shiftEnabled;el.disabled=s.state==='offline';el.textContent=t('Advance to shift start','จำลองถึงเวลาเวร');
    el=$('[data-duty-offer]',panel);el.textContent=t('Simulate incoming case','จำลองเคสใหม่');el.disabled=s.state!=='available'||!s.shiftStarted||!!s.pending||!!s.active||!findCase();
    el=$('[data-duty-followup]',panel);el.textContent=t('Simulate follow-up due','จำลองนัดติดตามถึงเวลา');el.disabled=!['available','break'].includes(s.state)||!s.shiftStarted||!!s.pending||!!s.active||!findCase(true);
    const note=$('[data-duty-notice]',panel);let message='';
    if(s.state==='break'){let n=duty.pauseSeconds();message=t('Break: ','พักรับเคส: ')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+(n>=900?t(' · Admin alert (demo)',' · แจ้งแอดมิน (เดโม)'):t(' · Scheduled follow-ups still arrive.',' · นัดติดตามยังเข้าได้'));}
    else if(s.stopAfter)message=t('Duty will end after this consultation.','จะหยุดลงตรวจหลังจบเคสนี้');
    else if(s.last==='expired')message=t('Offer expired after 30 seconds. Reassignment is simulated; the next case can arrive.','หมดเวลารับเคส 30 วินาที · จำลองการส่งต่อไปยังแพทย์ท่านอื่น');
    else if(s.last==='failed')message=t('Could not start this demo case. No real assignment was made.','เปิดเคสตัวอย่างไม่สำเร็จ ไม่มีการส่งต่อจริง');
    note.hidden=!message;note.textContent=message;
    if(s.pending){
      if(!offer.open)offer.showModal();
      put('[data-duty-seconds]',String(duty.seconds()),offer);put('[data-duty-sec-label]',t('sec','วินาที'),offer);offer.style.setProperty('--duty-progress',duty.seconds()/30*100+'%');
      put('[data-duty-offer-label]',t('New case for you','เคสใหม่ของคุณ'),offer);put('#duty-offer-title',s.pending.name||t('Demo patient','ผู้ป่วยตัวอย่าง'),offer);put('[data-duty-category]',categoryLabel(s.pending.category),offer);
      put('[data-duty-time-label]',t('Consultation','เวลาปรึกษา'),offer);put('[data-duty-time]',(s.pending.appointmentAt?new Date(s.pending.appointmentAt).toLocaleTimeString(th()?'th-TH':'en-GB',{hour:'2-digit',minute:'2-digit'})+' · ':'')+t('15 min','15 นาที'),offer);put('[data-duty-type-label]',t('Type','ประเภท'),offer);put('[data-duty-type]',s.pending.followup?t('Follow-up','นัดติดตาม'):t('First consultation','ครั้งแรก'),offer);put('[data-duty-accept]',t('Start consultation','เริ่มให้คำปรึกษา'),offer);put('[data-duty-offer-note]',t('If you do not accept within 30 seconds, matching can offer the case to another doctor. Prototype only.','หากไม่กดรับภายใน 30 วินาที ระบบจะส่งต่อเคสให้แพทย์ท่านอื่น (เดโม)'),offer);
    }else if(offer.open)offer.close();
    syncCore();
  }
  function makeOffer(followup){const c=findCase(followup);if(c&&duty.offer(c,{followup}))render();}
  function onStart(){if(duty.start()){render();if(duty.snapshot().shiftStarted)setTimeout(()=>makeOffer(false),700);}}
  $('[data-duty-start]',panel).addEventListener('click',onStart);
  $('[data-duty-pause]',panel).addEventListener('click',()=>{duty.snapshot().state==='break'?duty.resume():duty.pause();render();});
  $('[data-duty-stop]',panel).addEventListener('click',()=>{put('#duty-confirm-title',t('End your duty?','หยุดลงตรวจก่อนจบเวร?'),confirm);put('[data-duty-confirm-text]',t('New cases will stop. If you are consulting, finish the current case first.','ระบบจะหยุดรับเคสใหม่ หากมีเคสอยู่ จะให้จบเคสก่อนออฟไลน์'),confirm);put('[data-duty-cancel-stop]',t('Keep working','ลงตรวจต่อ'),confirm);put('[data-duty-confirm-stop]',t('End duty','หยุดลงตรวจ'),confirm);confirm.showModal();});
  $('[data-duty-cancel-stop]',confirm).addEventListener('click',()=>confirm.close());
  $('[data-duty-confirm-stop]',confirm).addEventListener('click',()=>{confirm.close();duty.stop();render();});
  $('[data-duty-scenario]',panel).addEventListener('change',e=>{duty.configure(e.target.value!=='out',e.target.value==='in');render();});
  $('[data-duty-start-shift]',panel).addEventListener('click',()=>{duty.beginShift();render();makeOffer(false);});
  $('[data-duty-offer]',panel).addEventListener('click',()=>makeOffer(false));
  $('[data-duty-followup]',panel).addEventListener('click',()=>makeOffer(true));
  offer.addEventListener('cancel',e=>e.preventDefault());
  $('[data-duty-accept]',offer).addEventListener('click',()=>{
    const c=duty.accept();if(!c){render();return;}
    try{
      const clinical=api();clinical.select(c.id);const selected=clinical.current();if(selected.id!==c.id)throw Error('Different case');
      if(['waiting','booked','callback'].includes(selected.status))clinical.transition('accepted');
      if(clinical.current().status==='accepted')clinical.transition('in-consult');
      if(clinical.current().status!=='in-consult')throw Error('Not in consultation');
      document.dispatchEvent(new CustomEvent('krane:open-clinical-case',{detail:clinical.current()}));
      window.go('consult');
      document.dispatchEvent(new Event('krane:duty-accepted'));
    }catch(e){duty.fail();console.warn('Doctor duty demo:',e.message);}
    render();
  });
  // Preserve the existing clinical routes and closeout; only mirror their status.
  let previousPage='';
  function syncRoute(){
    const active=$('.page.is-active')?.id||'';
    if(active!==previousPage){previousPage=active;if(active==='consult')duty.externalActive(api()?.current());if(active==='consult-done')duty.finish();}
    if(duty.snapshot().active){try{if(api().current().id===duty.snapshot().active.id&&api().current().status==='completed')duty.finish();}catch{}}
  }
  const detail=document.createElement('dialog');detail.className='doctor-duty-offer doctor-duty-detail';detail.setAttribute('aria-labelledby','duty-detail-title');
  detail.innerHTML='<div class="doctor-duty__eyebrow" data-duty-detail-kicker></div><h2 id="duty-detail-title"></h2><dl><div><dt data-duty-detail-time-label></dt><dd data-duty-detail-time></dd></div><div><dt data-duty-detail-info-label></dt><dd data-duty-detail-info></dd></div><div><dt data-duty-detail-status-label></dt><dd data-duty-detail-status></dd></div></dl><button class="btn btn--primary" type="button" data-duty-close-detail></button>';document.body.append(detail);
  $('[data-duty-close-detail]',detail).addEventListener('click',()=>detail.close());
  // Use current browser-local cases rather than the legacy hidden fixture cards.
  // The agenda is read-only; the existing queue retains all clinical actions.
  const agenda=document.createElement('section');agenda.className='panel doctor-duty-agenda-panel';
  agenda.innerHTML='<div class="panel__head"><div><h2 class="panel__title" data-agenda-title></h2><div class="hint" data-agenda-hint></div></div><button class="btn btn--ghost btn--sm" data-agenda-queue type="button"></button></div><div class="doctor-duty-agenda" role="group"><button class="btn btn--ghost btn--sm" data-agenda-filter="all" type="button"></button><button class="btn btn--ghost btn--sm" data-agenda-filter="upcoming" type="button"></button><button class="btn btn--ghost btn--sm" data-agenda-filter="past" type="button"></button></div><div class="doctor-duty-agenda-list" data-agenda-list></div>';
  panel.insertAdjacentElement('afterend',agenda);
  const categoryLabel=key=>({'hair-skin':t('Hair & skin','ผมและผิว'),hair:t('Hair loss','ผมร่วง'),weight:t('Weight management','ควบคุมน้ำหนัก'),ed:t('Sexual health','สุขภาพเพศชาย'),general:t('General consultation','ปรึกษาสุขภาพทั่วไป')})[key]||key||t('Consultation','การปรึกษา');
  const statusText=key=>({waiting:t('Waiting','รอตรวจ'),accepted:t('Accepted','รับเคสแล้ว'),booked:t('Booked','นัดหมายแล้ว'),callback:t('Callback','รอติดต่อกลับ'),'in-consult':t('In consultation','กำลังปรึกษา'),completed:t('Completed','เสร็จสิ้น'),cancelled:t('Cancelled','ยกเลิก'),'no-show':t('No-show','ไม่ได้เข้าพบ'),reassigned:t('Reassigned','ส่งต่อ')})[key]||key||t('Waiting','รอตรวจ');
  const caseTime=c=>c.appointmentAt?new Date(c.appointmentAt).toLocaleTimeString(th()?'th-TH':'en-GB',{hour:'2-digit',minute:'2-digit'}):t('Now','ตอนนี้');
  const isPast=c=>['completed','cancelled','no-show','reassigned'].includes(c.status);
  let filter='upcoming', agendaSignature='';
  function showDetail(c){
    put('[data-duty-detail-kicker]',t('Patient summary · read only','ข้อมูลผู้ป่วย · ดูอย่างเดียว'),detail);put('#duty-detail-title',c.name||t('Demo patient','ผู้ป่วยตัวอย่าง'),detail);
    put('[data-duty-detail-time-label]',t('Time','เวลา'),detail);put('[data-duty-detail-time]',caseTime(c),detail);
    put('[data-duty-detail-info-label]',t('Program / case','โปรแกรม / เคส'),detail);put('[data-duty-detail-info]',categoryLabel(c.category)+' · '+c.id,detail);
    put('[data-duty-detail-status-label]',t('Status','สถานะ'),detail);put('[data-duty-detail-status]',statusText(c.status),detail);put('[data-duty-close-detail]',t('Close','ปิด'),detail);detail.showModal();
  }
  function renderAgenda(){
    let cases=[];try{cases=api().cases().filter(c=>(c.doctorId||'DR-01')===api().doctorId());}catch{}
    cases.sort((a,b)=>(a.appointmentAt||'').localeCompare(b.appointmentAt||''));
    const sig=JSON.stringify([cases,filter,th()]);if(sig===agendaSignature)return;agendaSignature=sig;
    put('[data-agenda-title]',t('Today’s agenda','งานวันนี้'),agenda);put('[data-agenda-hint]',t('One active case at a time · select a row for read-only details','ปรึกษาครั้งละหนึ่งเคส · กดแถวเพื่อดูข้อมูล'),agenda);put('[data-agenda-queue]',t('Full queue','ดูคิวทั้งหมด'),agenda);
    const tabLabels={all:t('All','ทั้งหมด'),upcoming:t('Upcoming','กำลังจะมาถึง'),past:t('Past','ที่ผ่านมา')};
    $$('[data-agenda-filter]',agenda).forEach(b=>{let key=b.dataset.agendaFilter;b.textContent=tabLabels[key]+' '+cases.filter(c=>key==='all'||(key==='past')===isPast(c)).length;b.setAttribute('aria-pressed',String(key===filter));});
    const list=$('[data-agenda-list]',agenda);list.replaceChildren();
    cases.filter(c=>filter==='all'||(filter==='past')===isPast(c)).forEach(c=>{const row=document.createElement('button');row.type='button';row.className='doctor-case-row';row.innerHTML='<span class="doctor-case-row__time"></span><span class="avatar"></span><span class="doctor-case-row__patient"><b></b><small></small></span><span class="badge"></span>';row.querySelector('.doctor-case-row__time').textContent=caseTime(c);row.querySelector('.avatar').textContent=(c.name||'?')[0];row.querySelector('b').textContent=c.name||t('Demo patient','ผู้ป่วยตัวอย่าง');row.querySelector('small').textContent=categoryLabel(c.category)+' · '+(c.appointmentAt?t('Follow-up / appointment','นัดหมาย'):t('First consultation','ครั้งแรก'));const badge=row.querySelector('.badge');badge.classList.add(isPast(c)?'badge--mute':c.status==='in-consult'?'badge--go':'badge--warn');badge.textContent=statusText(c.status);row.addEventListener('click',()=>showDetail(c));list.append(row);});
    if(!list.children.length){const empty=document.createElement('p');empty.className='hint';empty.textContent=t('No cases in this view','ไม่มีเคสในรายการนี้');list.append(empty);}
  }
  agenda.addEventListener('click',e=>{const b=e.target.closest('[data-agenda-filter]');if(b){filter=b.dataset.agendaFilter;renderAgenda();}});
  $('[data-agenda-queue]',agenda).addEventListener('click',()=>window.go('queue'));
  document.addEventListener('click',e=>{if(e.target.closest('.lang__opt'))setTimeout(renderAgenda,80);});
  window.addEventListener('krane:clinical-change',renderAgenda);
  renderAgenda();
  document.addEventListener('click',e=>{if(e.target.closest('.lang__opt'))setTimeout(render,60);});
  window.addEventListener('krane:clinical-change',()=>{syncRoute();render();});
  try{const ongoing=casePool().find(c=>c.status==='in-consult');if(ongoing)duty.externalActive(ongoing);}catch{}
  syncRoute();render();setInterval(()=>{syncRoute();render();},250);
})();
