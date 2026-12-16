/* Public read-only renderer for admin-managed parish content. */
(async function(){
  const targets=[...document.querySelectorAll('[data-parish-content]')];if(!targets.length)return;
  try{
    const sb=await window.stAugSupabaseReady;
    for(const el of targets){
      const type=el.dataset.parishContent;
      const {data,error}=await sb.from('parish_content').select('id,content_type,title,body,image_url,event_date,created_at').eq('content_type',type).eq('is_published',true).order(type==='event'?'event_date':'created_at',{ascending:type==='event',nullsFirst:false});
      if(error)throw error;
      const rows=data||[];
      if(!rows.length){el.innerHTML='<div class="card"><p class="muted">No published '+(type==='event'?'events':type+'s')+' at this time.</p></div>';continue;}
      el.innerHTML=rows.map(x=>{
        const title=esc(x.title),body=esc(x.body).replace(/\n/g,'<br>');
        const date=x.event_date?new Date(x.event_date):new Date(x.created_at);
        const dateText=date.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
        const image=x.image_url?`<img src="${esc(x.image_url)}" alt="" loading="lazy" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin-bottom:12px">`:'';
        return `<article class="card" style="margin-bottom:14px">${image}<div class="muted" style="font-size:12px;margin-bottom:7px">${dateText}</div><h3 style="margin:0 0 8px">${title}</h3><p class="muted" style="white-space:normal">${body}</p></article>`;
      }).join('');
    }
  }catch(err){targets.forEach(el=>el.innerHTML='<div class="card"><p class="muted">Content is temporarily unavailable. Please refresh later.</p></div>');console.error('Parish content:',err.message);}
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
})();
