const colors=['#818CF8','#56D6B0','#FF9A8B','#F7CC74'];
const total=document.querySelector('#total'), results=document.querySelector('#results'), qrImage=document.querySelector('#qr'), qrCopy=document.querySelector('#qr-copy'), download=document.querySelector('#download'), copy=document.querySelector('#copy'), logout=document.querySelector('#logout');
async function load(){let r=await fetch('/api/results');if(!r.ok){location='/dashboard';return}let d=await r.json();total.textContent=d.total;results.innerHTML=d.total?d.choices.map((x,i)=>`<article><div><span>${x.label}</span><b>${x.count} · ${x.percentage}%</b></div><div class="bar"><i style="width:${x.percentage}%;background:${colors[i]}"></i></div></article>`).join(''):'<p class="empty">Waiting for the first perspective…</p>'}
async function qr(){let r=await fetch('/api/qr');if(!r.ok)return;let d=await r.json();if(!d.configured)return;qrImage.src=d.dataUrl;qrImage.hidden=false;qrCopy.textContent=d.url;document.querySelector('.qr-actions').hidden=false;download.href=d.dataUrl;copy.onclick=()=>navigator.clipboard.writeText(d.url)}
document.querySelector('#reset-votes').onclick=async event=>{
  if(!confirm('Clear all recorded votes? This cannot be undone.'))return;
  const button=event.currentTarget, message=document.querySelector('#reset-message'); button.disabled=true; message.textContent='';
  try{const r=await fetch('/api/reset-votes',{method:'POST',headers:{'x-poll-action':'reset-votes'}});const data=await r.json();if(r.status===401){location='/dashboard';return}message.textContent=data.message;if(r.ok)await load();}
  catch{message.textContent='Could not clear vote data. Please try again.'}finally{button.disabled=false}
};
logout.onclick=async()=>{await fetch('/api/logout',{method:'POST'});location='/dashboard'};load();qr();setInterval(load,3000);
