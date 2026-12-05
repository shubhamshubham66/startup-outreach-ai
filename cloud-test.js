(()=>{
'use strict';
const BASE=String(window.FOUNDERREACH_API_BASE||'').replace(/\/$/,'');
const tokenKey='founderreach.auth.token.v1';
document.addEventListener('click',async event=>{
const button=event.target.closest('button.cloud-test');if(!button)return;
const founderId=button.dataset.founderId;
if(!/^https:\/\//.test(BASE)){alert('Set Vercel API_BASE_URL to your Render backend URL first.');return}
const token=sessionStorage.getItem(tokenKey);
if(!token){alert('Sign in from auth.html first. Your cloud session stays in this browser tab.');return}
if(!confirm('Send a REAL test email only to your verified login email? You must first sync this draft to PostgreSQL. Max 3 attempts per 24 hours.'))return;
const previous=button.textContent;button.disabled=true;button.textContent='Submitting test…';
try{
const res=await fetch(BASE+'/api/test-email',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({founderId})});
const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||'Request failed');
if(window.FounderTracker){window.FounderTracker.setStatus(founderId,'test-sent','Provider accepted self-only test; delivery unverified');window.FounderTracker.log(founderId,'provider-accepted','Provider accepted self-only test to verified account email')}
alert('Email provider accepted your test for '+data.recipient+'. Actual inbox delivery is not verified.');location.reload();
}catch(e){alert('Test not accepted: '+e.message)}finally{button.disabled=false;button.textContent=previous}
});
})();