/* Per-order preview. Only KR-10293 is connected to the existing patient demo. */
(()=>{
 const demo=window.KraneGoldenDemo,key='krane.portal.dispatch.v1';
 const $=s=>document.querySelector(s);
 const all=[...document.querySelectorAll('#cases [data-order-id]')];
 const golden=all.find(el=>el.dataset.orderId===demo.fixture.order.id);
 const steps=['Paid','Pharmacy accepted','Preparing','Rider pickup','Out for delivery','Delivered'];
 const txt=(a,b)=>document.documentElement.lang==='th'?a:b;
 const saved=()=>JSON.parse(localStorage.getItem(key)||'{}');
 const summary=document.createElement('div');summary.className='panel portal-panel';
 summary.dataset.goldenOrderSummary='';summary.hidden=true;
 const tracker=document.createElement('a');tracker.className='btn btn--sm btn--primary';tracker.target='_blank';tracker.rel='noopener';tracker.dataset.goldenOpenTracking='';
 const stage=document.createElement('b');stage.dataset.goldenDelivery='';
 const total=document.createElement('strong');total.dataset.goldenOrderTotal='';summary.append(stage,total,tracker);$('#fulfilment .page-head').after(summary);
 function refresh(){
  const state=demo.readState(),rows=saved();
  for(const row of all){
   const d=row.dataset;
   Object.assign(d,rows[d.orderId]||{});
   if(row===golden){
    d.stage=steps[demo.statuses.indexOf(state.fulfilmentStatus)];
    d.amount='฿'+((state.prescription?.total??demo.fixture.treatment.medicineFee)+demo.fixture.order.deliveryFee).toLocaleString();
    total.textContent=d.amount;stage.textContent=txt('สถานะฝั่งผู้ป่วย','Patient tracking')+' · '+d.stage;
    tracker.textContent=txt('เปิดหน้าติดตามของผู้ป่วย','Open patient tracking');
    tracker.href='../b2c/krane-b2c.html?demoOrder=golden&demoStage=tracking&demoStatus='+encodeURIComponent(state.fulfilmentStatus)+'#tracking';
   }
   if(d.payment==='refunded')d.status='refunded';
   else if(d.stage==='Delivered')d.status='delivered';
   else if(d.payment==='pending')d.status='awaiting-payment';
   else if(d.status!=='attention'||d.contacted)d.status='in-fulfilment';
   const b=row.querySelector('button');b.disabled=false;b.textContent=txt('เปิดออเดอร์','Open order');
   row.cells[2].textContent=d.owner;
   row.cells[3].querySelector('.badge').textContent=d.payment==='refunded'?txt('คืนเงินแล้ว','Refunded'):d.payment==='pending'?txt('รอชำระเงิน','Unpaid'):d.stage;
   if(d.changed)row.cells[4].textContent=new Date(d.changed).toLocaleString();
  }
  const count=type=>all.filter(r=>r.dataset.status===type).length;
  const metrics=[count('attention'),Object.values(JSON.parse(localStorage.getItem('krane.clinical.workflow.v1')||'{}').cases||{}).filter(c=>['waiting','accepted','in-consult','callback','booked'].includes(c.status)).length,count('awaiting-payment'),count('in-fulfilment')];
  document.querySelectorAll('#cases .ops-kpi__value').forEach((n,i)=>{n.removeAttribute('data-count');n.textContent=metrics[i];});
  document.querySelectorAll('#cases .ops-kpi__meta').forEach(n=>n.hidden=true);
  for(const n of document.querySelectorAll('[data-page=cases] .count,#cases .panel__head .badge'))n.textContent=String(metrics[0]);
 }
 window.portalOrderSave=(row,action)=>{
  const d=row.dataset,rows=saved(),next={...rows[d.orderId],changed:new Date().toISOString()};
  const warn=message=>{toast(message);return false;};
  if(action==='contact')next.contacted=new Date().toLocaleString();
  if(action==='refund'){
   if(d.payment!=='paid'||d.stage==='Delivered')return false;
   next.payment='refunded';next.issue=txt('บันทึกการคืนเงินจำลองแล้ว','Demo refund recorded');
  }
  if(action==='update'){
   const v=$('[data-status-select]').value;
   if(d.payment!=='paid'||steps.indexOf(v)<steps.indexOf(d.stage)||steps.indexOf(v)>steps.indexOf(d.stage)+1)return warn(txt('ตรวจการชำระเงินและลำดับสถานะ','Check payment and stage order'));
   next.stage=v;next.owner=$('[data-fulfilment-branch]').value;next.note=$('#admin-patient-note').value.trim();
   next.issue=txt('บันทึกสถานะแล้ว','Status recorded');
  }
  try{rows[d.orderId]=next;localStorage.setItem(key,JSON.stringify(rows));
   if(action==='update'&&row===golden)demo.advanceFulfilment(demo.statuses[steps.indexOf(next.stage)]);
   refresh();return true;
  }catch{return warn(txt('บันทึกไม่ได้','Unable to save'));}
 };
 const sync=()=>{refresh();if($('#fulfilment.is-active'))loadFulfilment(currentFulfilmentTarget);};
 addEventListener('storage',e=>{if([key,'krane-golden-demo-state-v1','krane.clinical.workflow.v1'].includes(e.key))sync();});
 addEventListener('krane-demo-state',refresh);
 document.addEventListener('click',e=>{if(e.target.closest('[data-lng]'))setTimeout(sync,30);});
 addEventListener('load',()=>setTimeout(sync,80));
 refresh();loadFulfilment(golden);
})();
