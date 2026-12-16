/* Batingaw secure Cemetery integration — Supabase is the source of truth. */
(function(){
  'use strict';
  const safe = v => String(v ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let adminRows = [];
  async function client(){ return await window.stAugSupabaseReady; }
  async function signedUser(){
    const sb=await client(); const {data:{user},error}=await sb.auth.getUser();
    if(error || !user) throw new Error('Please sign in to continue.');
    return {sb,user};
  }
  async function currentProfile(sb,user){
    const {data,error}=await sb.from('profiles').select('id,full_name,role').eq('id',user.id).single();
    if(error) throw error; return data;
  }
  function filesFromForm(form){
    const inputs=[...form.querySelectorAll('.cem-document')];
    return Promise.all(inputs.filter(el=>el.files?.[0]).map(el=>new Promise((resolve,reject)=>{
      const f=el.files[0]; if(f.size>2*1024*1024){reject(new Error('Each attachment must be 2 MB or smaller.'));return;}
      const r=new FileReader(); r.onload=()=>resolve({label:el.dataset.label||f.name,name:f.name,type:f.type,size:f.size,dataUrl:r.result}); r.onerror=()=>reject(new Error('Could not read an attachment.')); r.readAsDataURL(f);
    })));
  }
  function readProof(input){return new Promise((resolve,reject)=>{const f=input?.files?.[0];if(!f){resolve(null);return;}if(f.size>2*1024*1024){reject(new Error('Payment proof must be 2 MB or smaller.'));return;}const r=new FileReader();r.onload=()=>resolve({name:f.name,type:f.type,size:f.size,dataUrl:r.result});r.onerror=()=>reject(new Error('Could not read payment proof.'));r.readAsDataURL(f);});}
  function toastSafe(msg){ if(typeof window.toast==='function') window.toast(msg); else alert(msg); }

  window.openCemetery=async function(e){
    if(e)e.preventDefault();
    try{await signedUser(); const panel=document.getElementById('cemetery'); if(panel)panel.style.display='block';
      if(typeof window.renderCemeteryRequirements==='function')window.renderCemeteryRequirements();
      await window.renderMyCemeteryRecords();
    }catch(err){alert('Cemetery is private. Please log in first.');location.href='public_login.html';}
  };
  window.renderMyCemeteryRecords=async function(){
    const body=document.getElementById('myCemeteryRecordsBody'); if(!body)return;
    body.textContent='Loading your private cemetery information…';
    try{const {sb,user}=await signedUser();const {data,error}=await sb.from('cemetery_records').select('id,reference,payload,created_at').eq('owner_id',user.id).order('created_at',{ascending:false});if(error)throw error;
      const rows=data||[]; if(!rows.length){body.textContent='You do not have any cemetery records yet.';return;}
      body.innerHTML='<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="text-align:left;padding:8px">Reference</th><th style="text-align:left;padding:8px">Deceased</th><th style="text-align:left;padding:8px">Land Size</th><th style="text-align:left;padding:8px">Balance</th><th style="text-align:left;padding:8px">Status</th><th style="text-align:left;padding:8px">Contract</th></tr></thead><tbody>'+rows.map(r=>{const x=r.payload||{};return `<tr><td style="padding:8px;border-top:1px solid #dce9e1">${safe(r.reference)}</td><td style="padding:8px;border-top:1px solid #dce9e1">${safe(x.deceased)}</td><td style="padding:8px;border-top:1px solid #dce9e1">${safe(x.sqm?x.sqm+' m²':'Not set')}</td><td style="padding:8px;border-top:1px solid #dce9e1">${safe(x.balance!==undefined&&x.balance!==''?'₱ '+x.balance:'Not set')}</td><td style="padding:8px;border-top:1px solid #dce9e1">${safe(x.status||'PENDING')}</td><td style="padding:8px;border-top:1px solid #dce9e1">${safe(x.contract||'—')}</td></tr>`}).join('')+'</tbody></table></div>';
    }catch(err){body.textContent='Unable to load cemetery records: '+(err.message||'Please sign in again.');}
  };
  window.submitCemetery=async function(e){
    e.preventDefault();const form=document.getElementById('cemeteryForm');if(!form.checkValidity()){form.reportValidity();return;}
    const btn=form.querySelector('[type="submit"]');if(btn){btn.disabled=true;btn.textContent='Submitting securely…';}
    try{const {sb,user}=await signedUser();const [documents,proofFile]=await Promise.all([filesFromForm(form),readProof(document.getElementById('cemProof'))]);
      const purpose=document.getElementById('cemPurpose').value;const payload={owner:document.getElementById('cemOwner').value.trim(),deceased:document.getElementById('cemDeceased').value.trim(),status:'PENDING',contract:'',type:purpose==='existing'?'Existing Place':'Purchase',purpose,paymentMethod:document.getElementById('cemPayment').value,amount:purpose==='existing'?'':document.getElementById('cemAmount').value,balance:'',dueDate:purpose==='existing'?document.getElementById('cemDueDate').value:'',transactionReference:document.getElementById('cemReference').value.trim(),documents,proofFile};
      const reference='CEM-'+Date.now().toString().slice(-8);
      const {error}=await sb.from('cemetery_records').insert({owner_id:user.id,reference,payload});if(error)throw error;
      form.reset();if(typeof window.renderCemeteryRequirements==='function')window.renderCemeteryRequirements();await window.renderMyCemeteryRecords();if(typeof window.closeCemetery==='function')window.closeCemetery();toastSafe('Cemetery request submitted securely.');
    }catch(err){alert('Cemetery request was not saved: '+(err.message||'Please try again.'));}
    finally{if(btn){btn.disabled=false;btn.textContent='Submit Cemetery Request';}}
  };

  // Admin Requests page: only the authenticated admin can list/update/delete all cemetery records.
  window.renderCemetery=async function(){
    const body=document.getElementById('cemeteryBody');if(!body)return;body.innerHTML='<tr><td colspan="12">Loading secure records…</td></tr>';
    try{const {sb,user}=await signedUser();const p=await currentProfile(sb,user);if(p.role!=='admin')throw new Error('Admin access required.');
      const {data,error}=await sb.from('cemetery_records').select('id,owner_id,reference,payload,created_at').order('created_at',{ascending:false});if(error)throw error;adminRows=data||[];
      body.innerHTML=adminRows.length?adminRows.map((r,i)=>{const x=r.payload||{};const docs=Array.isArray(x.documents)?x.documents:[];return `<tr><td><b>${safe(r.reference)}</b><div class="muted">${safe(x.name||'Parishioner')}</div></td><td>${safe(x.owner||'')}</td><td>${safe(x.deceased||'')}</td><td>${safe(x.sqm||'')} m²</td><td>${safe(x.type||'')}</td><td>${safe(x.paymentMethod||'')}</td><td>₱ ${safe(x.balance!==undefined&&x.balance!==''?x.balance:(x.amount||'0.00'))}</td><td>${safe(x.transactionReference||r.reference)}</td><td>${x.proofFile?.dataUrl?`<a class="mini" href="${x.proofFile.dataUrl}" target="_blank" rel="noopener">Payment proof</a>`:'—'}${docs.map(d=>`<div><a class="mini" href="${d.dataUrl}" target="_blank" rel="noopener">${safe(d.label||d.name||'Attachment')}</a></div>`).join('')}</td><td><span class="badge">${safe(x.status||'PENDING')}</span></td><td>${safe(x.contract||'—')}</td><td><button class="mini" onclick="openCemModal(${i})">Edit</button> <button class="mini" onclick="deleteCemRecord(${i})">Delete</button></td></tr>`}).join(''):'<tr><td colspan="12" style="padding:28px;text-align:center">No cemetery records yet.</td></tr>';
    }catch(err){body.innerHTML=`<tr><td colspan="12">${safe(err.message||'Unable to load cemetery records.')}</td></tr>`;}
  };
  window.openCemModal=function(i){const r=adminRows[i];if(!r)return;const x=r.payload||{};document.getElementById('cemIndex').value=i;document.getElementById('cemAdminStatus').value=String(x.status||'PENDING').toUpperCase();document.getElementById('cemAdminBalance').value=x.balance??'';document.getElementById('cemAdminSqm').value=x.sqm||'';document.getElementById('cemAdminContract').value=x.contract||'';document.getElementById('cemModal').classList.add('show');};
  window.saveCemUpdate=async function(e){e.preventDefault();try{const {sb,user}=await signedUser();const p=await currentProfile(sb,user);if(p.role!=='admin')throw new Error('Admin access required.');const i=Number(document.getElementById('cemIndex').value),r=adminRows[i];if(!r)return;const payload={...(r.payload||{}),status:document.getElementById('cemAdminStatus').value,balance:document.getElementById('cemAdminBalance').value.trim(),sqm:document.getElementById('cemAdminSqm').value.trim(),contract:document.getElementById('cemAdminContract').value.trim(),updatedAt:new Date().toISOString()};const {error}=await sb.from('cemetery_records').update({payload}).eq('id',r.id);if(error)throw error;window.closeCemModal();await window.renderCemetery();toastSafe('Cemetery record updated.');}catch(err){alert('Update failed: '+(err.message||'Access denied.'));}};
  window.deleteCemRecord=async function(i){const r=adminRows[i];if(!r||!confirm('Permanently delete this cemetery record?'))return;try{const {sb,user}=await signedUser();const p=await currentProfile(sb,user);if(p.role!=='admin')throw new Error('Admin access required.');const {error}=await sb.from('cemetery_records').delete().eq('id',r.id);if(error)throw error;await window.renderCemetery();toastSafe('Cemetery record deleted.');}catch(err){alert('Delete failed: '+(err.message||'Access denied.'));}};
  document.addEventListener('DOMContentLoaded',()=>{if(document.getElementById('cemeteryBody'))window.renderCemetery();});
})();
