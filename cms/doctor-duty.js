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
    function offer(c,{followup=false}={}) { if(!c||!c.id||active||pending||excluded.has(c.id)||!shiftStarted||state!=='available')return false;pending={...c,followup,deadline:now()+30000};last='offered';return true; }
    function tick() { if(pending&&now()>=pending.deadline){excluded.add(pending.id);pending=null;last='expired';return true;}return false;}
    function accept(){tick();if(!pending)return null;const c=pending;pending=null;active=c;state='occupied';pauseAt=null;last='accepted';return c;}
    function finish(){if(!active&&state!=='occupied')return false;if(active)excluded.add(active.id);active=null;state=stopAfter?'offline':'available';stopAfter=false;last='finished';return true;}
    function externalActive(c){if(!active){active=c||{id:'existing'};state='occupied';pending=null;pauseAt=null;}}
    function fail(){if(active)excluded.add(active.id);active=null;state=stopAfter?'offline':'available';stopAfter=false;last='failed';}
    return {snapshot,start,pause,resume,stop,configure,beginShift,offer,tick,accept,finish,externalActive,fail,seconds:()=>pending?sec(pending.deadline-now()):0,pauseSeconds:()=>pauseAt===null?0:Math.floor((now()-pauseAt)/1000)};
  }
  const CLINIC_TZ='Asia/Bangkok';
  const dayParts=(date=new Date())=>Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:CLINIC_TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}).formatToParts(date).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  const dayKey=date=>{const p=dayParts(date);return p.year+'-'+p.month+'-'+p.day;};
  const numericTime=x=>{const t=/^(\d{2}):(\d{2})$/.exec(x||'');return t?Number(t[1])*60+Number(t[2]):NaN;};
  const parseDate=x=>{const t=Date.parse(x||'');return Number.isFinite(t)?new Date(t):null;};
  const finished=c=>['completed','cancelled','no-show','reassigned','unsuccessful'].includes(c.status);
  function shiftInfo(schedule,date=new Date()){
    const p=dayParts(date), key=dayKey(date), day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday);
    const hours=schedule?.overrides&&Object.prototype.hasOwnProperty.call(schedule.overrides,key)?schedule.overrides[key]:schedule?.weekly?.[day];
    const times=typeof hours==='string'?hours.split('-'):[];const start=numericTime(times[0]),end=numericTime(times[1]),mins=Number(p.hour)*60+Number(p.minute);
    const valid=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
    return {valid,from:times[0]||'',to:times[1]||'',start,end,mins,canStart:valid&&mins>=start-15&&mins<end,started:valid&&mins>=start&&mins<end,ended:valid&&mins>=end};
  }
  function todayCases(cases,now=new Date()){
    const today=dayKey(now);
    const relevant=cases.filter(c=>{
      const appt=parseDate(c.appointmentAt), updated=parseDate(c.updatedAt||c.at);
      if(c.status==='in-consult'||c.status==='accepted')return true;
      if(appt)return dayKey(appt)===today;
      if(finished(c))return !!updated&&dayKey(updated)===today;
      return ['waiting','callback',undefined].includes(c.status);
    });
    const sortTime=c=>{const d=parseDate(c.appointmentAt||c.updatedAt||c.at);return c.status==='in-consult'?-3e13:c.status==='accepted'?-2e13:!c.appointmentAt&&!finished(c)?-1e13+(Date.parse(c.at)||0):d?d.getTime():Number.MAX_SAFE_INTEGER;};
    return relevant.sort((a,b)=>sortTime(a)-sortTime(b)||String(a.id).localeCompare(String(b.id)));
  }
  function isElapsed(c,now=new Date()){const at=parseDate(c.appointmentAt);return c.status==='booked'&&!!at&&at.getTime()<now.getTime();}
  function priorCase(c,now=new Date()){return finished(c)||isElapsed(c,now);}
  if(typeof module!=='undefined'&&module.exports)module.exports={createDuty,shiftInfo,todayCases,priorCase,isElapsed};
  if(typeof document==='undefined')return;
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const page=$('#dashboard');if(!page)return;
  const th=()=>!!$('.lang__opt[data-lng="th"].is-active');
  const t=(en,thai)=>th()?thai:en;
  const duty=createDuty(), api=()=>window.KraneClinical;
  const reviewMode=new URLSearchParams(location.search).get('review')==='1';
  const fullCases=new URLSearchParams(location.search).get('cases')==='full';
  const clinicTime=()=>new Date();
  function currentShift(){try{return shiftInfo(api()?.schedule(api().doctorId()),clinicTime());}catch{return shiftInfo(null,clinicTime());}}
  function updateShift(){if(reviewMode)return;const f=currentShift(),s=duty.snapshot();if(s.state==='offline')duty.configure(f.canStart,f.started);else if(!s.shiftStarted&&f.started)duty.beginShift();if(s.state!=='offline'&&f.ended&&!s.stopAfter)duty.stop();}
  function screenName(c){const name=c?.name||t('Patient','ผู้ป่วย');return c?.id==='CONS-2041'?name.replace(/\s*\((Demo|เดโม)\)\s*$/i,''):name;}

  const panel=document.createElement('section');panel.className='panel doctor-duty';panel.dataset.dutyReview='';panel.dataset.reviewMode=reviewMode?'true':'false';
  panel.innerHTML='<div class="doctor-duty__main"><div><div class="doctor-duty__eyebrow" data-duty-label></div><div class="doctor-duty__title"><span class="doctor-duty__dot"></span><strong data-duty-state></strong></div><div class="hint" data-duty-shift></div><div class="hint doctor-duty__context" data-duty-context></div></div><div class="doctor-duty__actions"><button class="btn btn--primary" type="button" data-duty-start></button><button class="btn btn--secondary" type="button" data-duty-schedule hidden></button><button class="btn btn--primary" type="button" data-duty-resume-case hidden></button><button class="btn btn--secondary" type="button" data-duty-pause hidden></button><button class="btn btn--ghost" type="button" data-duty-stop hidden></button></div></div><div class="doctor-duty__notice" data-duty-notice role="status" hidden></div><div class="doctor-duty__demo" hidden><span data-duty-demo-label></span><label><span class="sr-only" data-duty-scenario-label></span><select class="select" data-duty-scenario><option value="in">During shift</option><option value="early">15 min before shift</option><option value="out">Outside shift</option></select></label><button class="btn btn--ghost btn--sm" type="button" data-duty-start-shift hidden></button><button class="btn btn--ghost btn--sm" type="button" data-duty-offer></button><button class="btn btn--ghost btn--sm" type="button" data-duty-followup></button></div>';
  page.querySelector('.page-head').insertAdjacentElement('afterend',panel);
  $('[data-duty-schedule]',panel).addEventListener('click',()=>window.go('availability'));
  if(reviewMode)$('.doctor-duty__demo',panel).hidden=false;
  const previous=page.querySelector('[data-status-switch]');if(previous)previous.hidden=true;
  const offer=document.createElement('dialog');offer.className='doctor-duty-offer';offer.id='doctor-duty-offer';offer.setAttribute('aria-labelledby','duty-offer-title');
  offer.innerHTML='<div class="doctor-duty-offer__ring" role="timer" aria-live="off"><b data-duty-seconds>30</b><small data-duty-sec-label></small></div><div class="doctor-duty__eyebrow" data-duty-offer-label></div><h2 id="duty-offer-title"></h2><span class="badge badge--ok" data-duty-category></span><dl><div><dt data-duty-time-label></dt><dd data-duty-time></dd></div><div><dt data-duty-type-label></dt><dd data-duty-type></dd></div></dl><button class="btn btn--primary" type="button" data-duty-accept></button><p class="hint" data-duty-offer-note></p>';
  document.body.append(offer);
  const confirm=document.createElement('dialog');confirm.className='doctor-duty-offer doctor-duty-confirm';confirm.setAttribute('aria-labelledby','duty-confirm-title');
  confirm.innerHTML='<h2 id="duty-confirm-title"></h2><p class="hint" data-duty-confirm-text></p><div class="doctor-duty__actions"><button class="btn btn--secondary" type="button" data-duty-cancel-stop></button><button class="btn btn--primary" type="button" data-duty-confirm-stop></button></div>';
  document.body.append(confirm);
  const statusLabel=state=>({offline:t('Offline','ออฟไลน์'),available:!duty.snapshot().shiftStarted?t('Checked in','เช็กอินแล้ว'):t('Available','พร้อมรับเคส'),break:t('On break','พักรับเคส'),occupied:t('In consultation','กำลังปรึกษา')})[state];
  const casePool=()=>{try{return api().cases().filter(c=>(c.doctorId||'DR-01')===api().doctorId()&&c.consent!==false);}catch{return [];}};
  function findCase(followup=false){
    const s=duty.snapshot();const cases=casePool();return cases.filter(c=>!s.excluded.includes(c.id)&&(followup? c.status==='booked'&&c.appointmentAt&&Date.parse(c.appointmentAt)>=Date.now()-5*60000&&Date.parse(c.appointmentAt)<=Date.now()+5*60000 : ['waiting','callback'].includes(c.status||'waiting')&&!c.appointmentAt)).sort((a,b)=>(Date.parse(a.appointmentAt||a.at)||0)-(Date.parse(b.appointmentAt||b.at)||0))[0];
  }
  function put(s,v,r=panel){const el=$(s,r);if(el&&el.textContent!==String(v??''))el.textContent=v??'';}
  function syncCore(){
    const s=duty.snapshot(), pill=$('[data-status-pill]'), pillText=$('[data-status-pill-text]');
    if(pill){pill.classList.toggle('is-off',s.state==='offline');pill.classList.toggle('oncall--busy',['break','occupied'].includes(s.state));pill.dataset.serviceStatus=s.state;}
    if(pillText)pillText.textContent=statusLabel(s.state);
    const self=$('[data-self-status]');if(self){self.dataset.presence=s.state;self.textContent=statusLabel(s.state);self.className='badge '+(s.state==='available'?'badge--done':s.state==='offline'?'badge--mute':'badge--warn');const row=self.closest('tr');if(row)row.dataset.dfStatus=s.state==='available'?'available':s.state==='offline'?'offline':'occupied';}
    const notice=$('[data-occupied-note]');if(notice)notice.hidden=true;
  }
  function render(){
    updateShift();duty.tick();const s=duty.snapshot();panel.dataset.state=s.state;
    put('[data-duty-label]',t('Service status','สถานะการลงตรวจ'));put('[data-duty-state]',statusLabel(s.state));
    const f=currentShift();const shift=reviewMode?t('Duty · 11:00–17:00','เวรวันนี้ · 11:00–17:00'):f.valid?t('Today’s shift · ','เวรวันนี้ · ')+f.from+'–'+f.to:t('No shift scheduled today','ไม่มีเวรวันนี้');
    put('[data-duty-shift]',shift);
    let context='';
    if(s.state==='offline')context=s.shiftEnabled?t('Start duty to receive new cases.','เริ่มลงตรวจเพื่อรับเคสใหม่'):f.valid&&!f.ended?t('Check in up to 15 minutes before shift.','เช็กอินได้ก่อนเวลาเวร 15 นาที'):f.valid?t('Your shift has ended.','หมดเวลาเวรแล้ว'):t('Add working hours to receive cases.','เพิ่มเวลาทำงานเพื่อรับเคส');
    else if(s.state==='available')context=s.shiftStarted?t('New cases will appear here automatically.','เคสใหม่จะแสดงอัตโนมัติ'):t('Cases will arrive when the shift starts.','รับเคสได้เมื่อถึงเวลาเวร');
    else if(s.state==='occupied')context=casePool().some(c=>c.status==='accepted'&&c.id!==s.active?.id)
      ?t('1 waiting · queue full','มีผู้ป่วยรอคิว 1 คน · คิวเต็ม')
      :t('One patient can wait until the current consultation ends.','รับผู้ป่วยเข้าคิวถัดไปได้ 1 คน');
    else if(s.state==='break')context=t('New walk-in cases are paused. Scheduled appointments are still visible.','ระบบพักรับเคสใหม่ นัดหมายเดิมยังแสดงตามปกติ');
    put('[data-duty-context]',context);
    put('[data-allowance-label]',t('Refills allowed','จำนวนครั้งที่อนุญาตให้เติมยา'),document);
    const greeting=page.querySelector('.page-head__t');if(greeting){const name=t('Dr. Narin','คุณหมอนรินทร์');greeting.textContent=t('Hello, ','สวัสดี ')+name;}

    put('[data-duty-start]',s.shiftStarted?t('Start duty','เริ่มลงตรวจ'):t('Check in','เช็กอิน'));put('[data-duty-pause]',s.state==='break'?t('Resume accepting','กลับมารับเคส'):t('Pause new cases','พักรับเคส'));put('[data-duty-stop]',s.stopAfter?t('Ends after this consultation','หยุดหลังจบเคส'):t('End duty','หยุดลงตรวจ'));
    let el=$('[data-duty-start]',panel);el.hidden=s.state!=='offline'||!s.shiftEnabled;el.disabled=!s.shiftEnabled;
    el=$('[data-duty-schedule]',panel);el.hidden=s.state!=='offline'||s.shiftEnabled;el.textContent=t('Working hours','ตั้งเวลาทำงาน');
    el=$('[data-duty-resume-case]',panel);el.hidden=!s.active;el.textContent=t('Resume consultation','กลับเข้าห้องปรึกษา');
    el=$('[data-duty-pause]',panel);el.hidden=!['available','break'].includes(s.state);el=$('[data-duty-stop]',panel);el.hidden=s.state==='offline';el.disabled=s.stopAfter;
    put('[data-duty-demo-label]',t('Prototype controls','ตัวควบคุมเดโม'));put('[data-duty-scenario-label]',t('Shift scenario','จำลองช่วงเวลา'));
    const scenario=$('[data-duty-scenario]',panel);scenario.disabled=s.state!=='offline';const opts=scenario.options;opts[0].textContent=t('During shift','ในเวลาเวร');opts[1].textContent=t('15 min before shift','ก่อนเวร 15 นาที');opts[2].textContent=t('Outside shift','นอกเวร');
    el=$('[data-duty-start-shift]',panel);el.hidden=s.shiftStarted||!s.shiftEnabled;el.disabled=s.state==='offline';el.textContent=t('Advance to shift start','จำลองถึงเวลาเวร');
    el=$('[data-duty-offer]',panel);el.textContent=t('Simulate incoming case','จำลองเคสใหม่');el.disabled=s.state!=='available'||!s.shiftStarted||!!s.pending||!!s.active||!findCase();
    el=$('[data-duty-followup]',panel);el.textContent=t('Simulate follow-up due','จำลองนัดติดตามถึงเวลา');el.disabled=!['available','break'].includes(s.state)||!s.shiftStarted||!!s.pending||!!s.active||!findCase(true);
    const note=$('[data-duty-notice]',panel);let message='';
    if(s.state==='break'){let n=duty.pauseSeconds();message=t('Break: ','พักรับเคส: ')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+(n>=900?t(' · Break exceeds 15 minutes.',' · พักเกิน 15 นาทีแล้ว'):t(' · Scheduled follow-ups remain available.',' · นัดติดตามยังเข้าได้'));}
    else if(s.stopAfter)message=t('Duty will end after this consultation.','จะหยุดลงตรวจหลังจบเคสนี้');
    else if(s.last==='expired')message=t('The time to accept this case has expired.','หมดเวลารับเคสนี้แล้ว');
    else if(s.last==='failed')message=t('Unable to open the consultation. Please check the patient queue.','เปิดห้องปรึกษาไม่สำเร็จ กรุณาตรวจสอบคิวผู้ป่วย');
    note.hidden=!message;if(note.textContent!==message)note.textContent=message;
    if(s.pending){
      if(!offer.open)offer.showModal();
      put('[data-duty-seconds]',String(duty.seconds()),offer);put('[data-duty-sec-label]',t('sec','วินาที'),offer);offer.style.setProperty('--duty-progress',duty.seconds()/30*100+'%');
      put('[data-duty-offer-label]',t('New case for you','เคสใหม่ของคุณ'),offer);put('#duty-offer-title',screenName(s.pending),offer);put('[data-duty-category]',categoryLabel(s.pending.category),offer);
      put('[data-duty-time-label]',t('Consultation','เวลาปรึกษา'),offer);put('[data-duty-time]',(s.pending.appointmentAt?new Date(s.pending.appointmentAt).toLocaleTimeString(th()?'th-TH':'en-GB',{timeZone:CLINIC_TZ,hour:'2-digit',minute:'2-digit'})+' · ':'')+t('15 min','15 นาที'),offer);put('[data-duty-type-label]',t('Type','ประเภท'),offer);put('[data-duty-type]',s.pending.followup?t('Follow-up','นัดติดตาม'):t('First consultation','ครั้งแรก'),offer);put('[data-duty-accept]',t('Start consultation','เริ่มให้คำปรึกษา'),offer);put('[data-duty-offer-note]',t('Accept within 30 seconds to start this consultation.','รับเคสภายใน 30 วินาทีเพื่อเริ่มการปรึกษา'),offer);
    }else if(offer.open)offer.close();
    syncCore();
  }
  function makeOffer(followup){const c=findCase(followup);if(c&&duty.offer(c,{followup}))render();}
  function onStart(){updateShift();if(duty.start()){render();setTimeout(autoOffer,700);}}
  $('[data-duty-start]',panel).addEventListener('click',onStart);
  $('[data-duty-resume-case]',panel).addEventListener('click',()=>{const active=duty.snapshot().active;if(!active)return;try{const clinical=api();clinical.select(active.id);const current=clinical.current();if(current.id!==active.id||current.status!=='in-consult')throw Error('Invalid active case');document.dispatchEvent(new CustomEvent('krane:open-clinical-case',{detail:current}));window.go('consult');}catch(e){console.warn(e.message);}});
  function autoOffer(){const s=duty.snapshot();if(!page.classList.contains('is-active')||document.body.classList.contains('is-signed-out')||!s.shiftStarted||s.pending||s.active||s.stopAfter||!['available','break'].includes(s.state)||confirm.open||detail.open)return;if(findCase(true))makeOffer(true);else if(s.state==='available'&&findCase())makeOffer(false);}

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
  function syncConsultCopy(){
    const section=$('#consult.is-active');if(!section)return;
    const current=(()=>{try{return api().current();}catch{return null;}})();
    if(current?.id==='CONS-2041'){
      const h=$('[data-selected-consult-title]',section);if(h)h.textContent=t('Consultation · ','การปรึกษา · ')+screenName(current);
      const room=$('[data-room-name]',section);if(room)room.textContent=screenName(current);
    }
    put('.consult-rx .panel__title',t('Select medication','เลือกยาให้ผู้ป่วย'),section);
    put('.consult-rx .panel__head .hint',t('Search medication, confirm directions and share the draft in chat.','ค้นหายา ตรวจวิธีใช้ แล้วส่งร่างแผนการรักษาทางแชต'),section);
    put('.consult-rx [data-drug-open] span',t('Find medication','ค้นหารายการยา'),section);
    put('[data-rx-card-send]',t('Share prescription draft','ส่งร่างใบสั่งยาทางแชต'),section);
    put('.consult-rx > p.hint',t('Draft only. No prescription or order has been issued.','เป็นฉบับร่าง ยังไม่ออกใบสั่งยาหรือสร้างคำสั่งซื้อ'),section);
    put('label[for="patient-summary"]',t('Patient-facing summary','สรุปให้ผู้ป่วยอ่าน'),section);
    const input=$('[data-patient-summary]',section);if(input)input.placeholder=t('Recommendations and follow-up instructions','คำแนะนำและสิ่งที่ต้องติดตาม');
    // The video is not a live connection. Use an honest connection state rather than a simulated security claim.
    const secure=$('.room__meta--secure',section);if(secure)secure.hidden=true;
    put('.room__demo',t('Not connected · no recording','ยังไม่ได้เชื่อมต่อ · ไม่มีการบันทึก'),section);
  }
  function syncRoute(){
    const active=$('.page.is-active')?.id||'';
    if(active!==previousPage){previousPage=active;if(active==='consult')duty.externalActive(api()?.current());if(active==='consult-done')duty.finish();}
    if(duty.snapshot().active){try{if(api().current().id===duty.snapshot().active.id&&api().current().status==='completed')duty.finish();}catch{}}
  }
  const detail=document.createElement('dialog');detail.className='doctor-duty-offer doctor-duty-detail';detail.setAttribute('aria-labelledby','duty-detail-title');
  detail.innerHTML='<div class="doctor-duty__eyebrow" data-duty-detail-kicker></div><h2 id="duty-detail-title"></h2><dl><div><dt data-duty-detail-time-label></dt><dd data-duty-detail-time></dd></div><div><dt data-duty-detail-info-label></dt><dd data-duty-detail-info></dd></div><div><dt data-agenda-kind-label></dt><dd data-agenda-kind></dd></div><div><dt data-agenda-channel-label></dt><dd data-agenda-channel></dd></div><div><dt data-agenda-progress-label></dt><dd data-agenda-progress></dd></div><div><dt data-duty-detail-status-label></dt><dd data-duty-detail-status></dd></div></dl><button class="btn btn--primary" type="button" data-duty-close-detail></button>';document.body.append(detail);
  $('[data-duty-close-detail]',detail).addEventListener('click',()=>detail.close());
  // Use current browser-local cases rather than the legacy hidden fixture cards.
  // The agenda is read-only; the existing queue retains all clinical actions.
  const agenda=document.createElement('section');agenda.className='panel doctor-duty-agenda-panel';
  agenda.innerHTML='<div class="panel__head"><div><h2 class="panel__title" data-agenda-title></h2><button type="button" data-agenda-follow class="agenda-follow" hidden></button></div><button class="btn btn--ghost btn--sm" data-agenda-queue type="button"></button></div><div class="doctor-duty-agenda" role="group"><button class="btn btn--ghost btn--sm" data-agenda-filter="all" type="button"></button><button class="btn btn--ghost btn--sm" data-agenda-filter="upcoming" type="button"></button><button class="btn btn--ghost btn--sm" data-agenda-filter="past" type="button"></button></div><div class="doctor-duty-agenda-list" data-agenda-list></div>';
  panel.insertAdjacentElement('afterend',agenda);
  const summary=document.createElement('section');summary.className='doctor-duty-metrics';summary.setAttribute('aria-label',t('Today','วันนี้'));
  summary.innerHTML='<button type="button" class="panel doctor-duty-metric" data-metric="waiting"><span data-metric-amount></span><span data-metric-label></span><small data-metric-note></small></button><button type="button" class="panel doctor-duty-metric" data-metric="booked"><span data-metric-amount></span><span data-metric-label></span><small data-metric-note></small></button><button type="button" class="panel doctor-duty-metric" data-metric="done"><span data-metric-amount></span><span data-metric-label></span><small data-metric-note></small></button>';
  agenda.insertAdjacentElement('beforebegin',summary);
  summary.addEventListener('click',e=>{const b=e.target.closest('[data-metric]');if(!b)return;filter=b.dataset.metric;agendaSignature='';renderAgenda();agenda.scrollIntoView({block:'nearest',behavior:'smooth'});});

  const categoryLabel=key=>({'hair-skin':t('Hair & skin','ผมและผิว'),hair:t('Hair loss','ผมร่วง'),'hair-loss':t('Hair loss','ผมร่วง'),'sexual-health':t('Sexual health','สุขภาพเพศชาย'),sexual:t('Sexual health','สุขภาพเพศชาย'),skin:t('Skin','ผิวหนัง'),hormone:t('Hormone','ฮอร์โมน'),sleep:t('Sleep','การนอนหลับ'),weight:t('Weight management','ควบคุมน้ำหนัก'),ed:t('Sexual health','สุขภาพเพศชาย'),general:t('General consultation','ปรึกษาสุขภาพทั่วไป')})[key]||t('Consultation','การปรึกษา');
  const statusText=key=>({waiting:t('Waiting','รอตรวจ'),accepted:t('Accepted','รับเคสแล้ว'),booked:t('Booked','นัดหมายแล้ว'),callback:t('Callback','รอติดต่อกลับ'),'in-consult':t('In consultation','กำลังปรึกษา'),completed:t('Completed','เสร็จสิ้น'),cancelled:t('Cancelled','ยกเลิก'),'no-show':t('No-show','ไม่ได้เข้าพบ'),unsuccessful:t('Unsuccessful','ไม่สำเร็จ'),reassigned:t('Reassigned','ส่งต่อ')})[key]||key||t('Waiting','รอตรวจ');
  const caseTime=c=>c.appointmentAt?new Date(c.appointmentAt).toLocaleTimeString(th()?'th-TH':'en-GB',{timeZone:CLINIC_TZ,hour:'2-digit',minute:'2-digit'}):c.status==='in-consult'?t('Now','ตอนนี้'):finished(c)?(parseDate(c.updatedAt||c.at)?.toLocaleTimeString(th()?'th-TH':'en-GB',{timeZone:CLINIC_TZ,hour:'2-digit',minute:'2-digit'})||t('Earlier','ก่อนหน้า')):t('Queue','รอคิว');
  const isPast=c=>priorCase(c,clinicTime());
  const caseStatus=c=>isElapsed(c,clinicTime())?t('Appointment overdue','เลยเวลานัด'):statusText(c.status);
  const badgeState=c=>isElapsed(c,clinicTime())?'overdue':(c.status||'waiting');
  const statusIcons={
    waiting:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    callback:'<path d="M3 8h12a6 6 0 0 1 0 12h-4M3 8l4-4M3 8l4 4"/>',
    booked:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 11h16"/>',
    accepted:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    'in-consult':'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    completed:'<path d="m5 12 4 4L19 6"/>',
    overdue:'<path d="M12 3 2 20h20L12 3zM12 9v4M12 16h.01"/>',
    'no-show':'<circle cx="12" cy="12" r="9"/><path d="M8 8l8 8M16 8l-8 8"/>',
    cancelled:'<path d="M6 6l12 12M18 6 6 18"/>',
    reassigned:'<path d="M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4"/>'
  };
  function paintBadge(b,c){
    const state=badgeState(c),label=caseStatus(c);
    if(b.dataset.dutyStatus===state&&b.dataset.dutyLabel===label&&b.querySelector('svg'))return;
    b.dataset.dutyStatus=state;b.dataset.dutyLabel=label;
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','13');icon.setAttribute('height','13');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.9');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');icon.innerHTML=statusIcons[state]||statusIcons.waiting;
    const span=document.createElement('span');span.textContent=label;b.replaceChildren(icon,span);
  }
  // Paint the status as soon as cards are drawn, including after a search.
  document.addEventListener('krane:case-badge',event=>paintBadge(event.target,event.detail));
  function syncQueueBadges(){
    if(!$('#queue.is-active'))return;let cases;try{cases=new Map(api().cases().map(c=>[c.id,c]));}catch{return;}
    $$('[data-workflow-case]',$('#queue')).forEach(row=>{const c=cases.get(row.dataset.workflowCase),b=row.querySelector('.badge');if(!c||!b)return;paintBadge(b,c);});
  }

  const agendaSearch=$('.cms-top__search input');
  agendaSearch?.addEventListener('input',()=>{
    if(page.classList.contains('is-active'))renderAgenda();
    else if($('#queue.is-active')){
      const field=$('[data-workflow="queue"] input');
      if(field){field.value=agendaSearch.value;field.dispatchEvent(new Event('input'));}
    }
  });
  let filter=fullCases?'all':'upcoming', agendaSignature='';

  const stats=document.createElement('details');
  stats.className='doctor-month';
  stats.innerHTML='<summary><span data-month-title></span><span data-doctor-stars></span></summary><div><label><span data-month-label></span><input class="input" type="month"></label><div class="month-totals"></div></div>';
  const period=$('input',stats);
  period.value=dayKey(clinicTime()).slice(0,7);
  summary.after(stats);
  function isFollow(c){return String(c.consultationType)==='2'||c.parentEncounterId||c.followUp===true||c.requestId;}
  function updateSummary(own,today,reviews){
    const selected=period.value||dayKey(clinicTime()).slice(0,7);
    const sameMonth=value=>{const d=parseDate(value);return d&&dayKey(d).slice(0,7)===selected;};
    const mine=own.filter(c=>sameMonth(c.appointmentAt||c.at));
    const scores=reviews.filter(r=>r.doctorId===api().doctorId()&&sameMonth(r.at)&&Number(r.doctor)>0&&Number(r.doctor)<=5);
    const score=scores.length?(scores.reduce((n,r)=>n+Number(r.doctor),0)/scores.length).toFixed(1)+' / 5 ('+scores.length+')':t('No ratings','ยังไม่มีคะแนน');
    put('[data-doctor-stars]',t('Rating · ','คะแนน · ')+score,stats);
    put('[data-month-title]',t('My month','สรุปรายเดือน')+' · '+selected,stats);
    put('[data-month-label]',t('Month','เลือกเดือน'),stats);
    const total=$('.month-totals',stats);total.replaceChildren();
    for(const [name,count] of [[t('My cases','เคสของฉัน'),mine.length],[t('Scheduled','นัดล่วงหน้า'),mine.filter(v=>v.appointmentAt).length],[t('Completed','ปรึกษาเสร็จ'),mine.filter(v=>v.status==='completed').length],[t('Follow-ups','ติดตามผล'),mine.filter(isFollow).length]]){
     const cell=document.createElement('div'),amount=document.createElement('strong');amount.textContent=count;cell.append(name,amount);total.append(cell);
    }
    const due=today.filter(c=>isFollow(c)&&!finished(c)).length;
    put('[data-agenda-follow]',due?t('Follow-ups today','ติดตามวันนี้')+' ('+due+')':'',agenda);
    $('[data-agenda-follow]',agenda).hidden=!due;
  }
  function caseProgress(c){
    const payment=({paid:t('Fee paid','ชำระค่าปรึกษาแล้ว'),pending:t('Unpaid','รอชำระค่าปรึกษา'),acknowledged:t('Fee acknowledged','รับทราบค่าปรึกษาแล้ว'),covered:t('Covered','ใช้สิทธิ์')})[c.consultationPayment]||t('Fee unconfirmed','ยังไม่ทราบสถานะชำระ');
    const entered=parseDate(c.waitingRoomAt||c.patientJoinedAt);
    const start=entered||parseDate(c.at);
    const wait=start?Math.max(0,Math.floor((Date.now()-start.getTime())/60000)):null;
    let room='';
    if(!finished(c)&&c.status!=='in-consult'){
     room=entered?t('In waiting room','เข้าห้องรอแล้ว'):c.waitingRoomAt===null?t('Not in waiting room','ยังไม่เข้าห้องรอ'):t('Room unconfirmed','ยังไม่ทราบสถานะเข้าห้อง');
     if(wait!==null&&(entered||(!c.appointmentAt&&['waiting','accepted','callback'].includes(c.status))))room+=' · '+t('Waiting ','รอ ')+wait+t(' min',' นาที');
    }
    return [room,payment].filter(Boolean).join(' · ');
  }


  period.onchange=()=>{agendaSignature='';renderAgenda();};
  $('[data-agenda-follow]',agenda).onclick=()=>{filter='follow';agendaSignature='';renderAgenda();};
  const scheduleInfo=c=>{
    const follow=isFollow(c);
    const program=({'hair-skin':'re:hair',hair:'re:hair','hair-loss':'re:hair',weight:'re:body','sexual-health':'re:flow',ed:'re:flow'})[c.category]||categoryLabel(c.category);
    const booking=String(c.bookingType)==='2'||c.appointmentAt?t('Scheduled','นัดล่วงหน้า'):t('Instant','นัดทันที');
    const kind=follow?t('Follow-up','ติดตามผล'):t('New case','เคสใหม่');
    const reason=window.KranePortalCatalog?.fields['Consultation Failure Reason'].find(v=>v.key===c.failureCode);
    const channel=c.consultationChannel||t('Video & chat','วิดีโอและแชต');
    return {program,booking,kind,channel,reason:reason?(th()?reason.th:reason.en):''};
  };
  function showDetail(c){
    const info=scheduleInfo(c);
    put('[data-agenda-kind-label]',t('Consultation','การปรึกษา'),detail);
    put('[data-agenda-kind]',info.kind+' · '+info.booking,detail);
    put('[data-agenda-channel-label]',t('Channel','ช่องทาง'),detail);
    put('[data-agenda-channel]',info.channel,detail);put('[data-agenda-progress-label]',t('Room / fee','ห้อง / ค่าปรึกษา'),detail);put('[data-agenda-progress]',caseProgress(c),detail);
    put('[data-duty-detail-kicker]',t('Patient summary · read only','ข้อมูลผู้ป่วย · ดูอย่างเดียว'),detail);put('#duty-detail-title',screenName(c),detail);
    put('[data-duty-detail-time-label]',t('Time','เวลา'),detail);put('[data-duty-detail-time]',caseTime(c),detail);
    put('[data-duty-detail-info-label]',t('Program / case','โปรแกรม / เคส'),detail);put('[data-duty-detail-info]',info.program+' · '+c.id,detail);
    put('[data-duty-detail-status-label]',t('Status','สถานะ'),detail);put('[data-duty-detail-status]',[caseStatus(c),info.reason].filter(Boolean).join(' · '),detail);put('[data-duty-close-detail]',t('Close','ปิด'),detail);detail.showModal();
  }
  function renderAgenda(){
    let cases=[];try{cases=api().cases().filter(c=>(c.doctorId||'DR-01')===api().doctorId());}catch{}
    const own=cases,ratings=api()?.records('review')||[];
    cases=todayCases(cases,clinicTime());
    const term=agendaSearch?.value.trim().toLowerCase()||'';
    const sig=JSON.stringify([own,ratings,period.value,term,filter,th(),Math.floor(Date.now()/60000)]);if(sig===agendaSignature)return;agendaSignature=sig;updateSummary(own,cases,ratings);
    if(agendaSearch){
      agendaSearch.placeholder=t('Search patients or case ID','ค้นหาผู้ป่วยหรือเลขเคส');
      agendaSearch.setAttribute('aria-label',agendaSearch.placeholder);
    }
    put('[data-agenda-title]',t('Today’s agenda','งานวันนี้'),agenda);put('[data-agenda-queue]',t('View all','ดูทั้งหมด'),agenda);
    const counts={waiting:cases.filter(c=>['waiting','callback','accepted'].includes(c.status||'waiting')).length,booked:cases.filter(c=>c.status==='booked'&&!isElapsed(c,clinicTime())).length,done:cases.filter(c=>c.status==='completed').length};
    const labels={waiting:[t('Waiting','รอตรวจ'),t('Ready for review','พร้อมให้คำปรึกษา')],booked:[t('Appointments','นัดหมายวันนี้'),t('Upcoming appointments','นัดที่ยังไม่ถึงเวลา')],done:[t('Completed','ปรึกษาเสร็จแล้ว'),t('Completed today','ภายในวันนี้')]};
    Object.keys(counts).forEach(k=>{const card=$('[data-metric="'+k+'"]',summary);put('[data-metric-amount]',String(counts[k]),card);put('[data-metric-label]',labels[k][0],card);put('[data-metric-note]',labels[k][1],card);});

    const tabLabels={all:t('All','ทั้งหมด'),upcoming:t('Upcoming','กำลังจะมาถึง'),past:t('Past','ที่ผ่านมา')};
    const matches=(c,key)=>key==='follow'?isFollow(c)&&!finished(c):key==='all'||(key==='waiting'?['waiting','callback','accepted'].includes(c.status||'waiting'):key==='booked'?c.status==='booked'&&!isElapsed(c,clinicTime()):key==='done'?c.status==='completed':(key==='past')===isPast(c));
    $$('[data-agenda-filter]',agenda).forEach(b=>{let key=b.dataset.agendaFilter;b.textContent=tabLabels[key]+' ('+cases.filter(c=>matches(c,key)).length+')';b.setAttribute('aria-pressed',String(key===filter));});
    $$('[data-metric]',summary).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.metric===filter)));
    const list=$('[data-agenda-list]',agenda);list.replaceChildren();
    cases.filter(c=>matches(c,filter)&&[c.name,c.id,c.patientId,...Object.values(scheduleInfo(c))].join(' ').toLowerCase().includes(term)).forEach(c=>{const row=document.createElement('button');row.type='button';row.className='doctor-case-row';row.innerHTML='<span class="doctor-case-row__time"></span><span class="avatar"></span><span class="doctor-case-row__patient"><b></b><small></small></span><span class="badge"></span>';row.querySelector('.doctor-case-row__time').textContent=caseTime(c);row.querySelector('.avatar').textContent=(c.name||'?')[0];row.querySelector('b').textContent=screenName(c);
      const info=scheduleInfo(c);
      if(c.status==='accepted'){
       const next=document.createElement('small');next.className='agenda-next';next.textContent=t('Next','คิวถัดไป');row.querySelector('.doctor-case-row__time').append(next);
      }
      const ref=document.createElement('span');ref.className='agenda-ref';ref.textContent=c.id;
      row.querySelector('b').after(ref);
      row.querySelector('.doctor-case-row__patient small').textContent=[info.program,info.kind,info.booking,info.channel,info.reason].filter(Boolean).join(' · ');
      const progress=document.createElement('small');progress.className='agenda-progress';progress.textContent=caseProgress(c);row.querySelector('.doctor-case-row__patient').append(progress);
      const badge=row.querySelector('.badge');paintBadge(badge,c);row.addEventListener('click',()=>showDetail(c));list.append(row);});
    if(!list.children.length){const empty=document.createElement('p');empty.className='hint';empty.textContent=term?t('No matching cases','ไม่พบเคสที่ตรงกับคำค้น'):filter==='upcoming'?t('No upcoming consultations today','ไม่มีเคสที่ต้องปรึกษาต่อในวันนี้'):filter==='past'?t('No past consultations today','ยังไม่มีเคสที่ผ่านมาในวันนี้'):filter==='waiting'?t('No patients waiting','ไม่มีผู้ป่วยรอตรวจ'):filter==='booked'?t('No upcoming appointments','ไม่มีนัดหมายที่ยังไม่ถึงเวลา'):filter==='done'?t('No completed consultations today','ยังไม่มีเคสปรึกษาเสร็จในวันนี้'):t('No consultations today','ไม่มีรายการปรึกษาวันนี้');list.append(empty);}
  }
  agenda.addEventListener('click',e=>{const b=e.target.closest('[data-agenda-filter]');if(b){filter=b.dataset.agendaFilter;renderAgenda();}});
  $('[data-agenda-queue]',agenda).addEventListener('click',()=>window.go('queue'));
  document.addEventListener('click',e=>{if(e.target.closest('.lang__opt'))setTimeout(renderAgenda,80);});
  window.addEventListener('krane:clinical-change',renderAgenda);
  renderAgenda();
  document.addEventListener('click',e=>{if(e.target.closest('.lang__opt'))setTimeout(render,60);});
  window.addEventListener('krane:clinical-change',()=>{syncRoute();render();});
  try{const ongoing=casePool().find(c=>c.status==='in-consult');if(ongoing)duty.externalActive(ongoing);}catch{}
  syncRoute();render();document.body.classList.add('doctor-duty-ready');setInterval(()=>{syncRoute();render();autoOffer();renderAgenda();syncQueueBadges();syncConsultCopy();},1000);
})();
