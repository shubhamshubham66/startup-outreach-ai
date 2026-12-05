import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
let clientPromise;
async function getClient(){
if(!clientPromise)clientPromise=(async()=>{const r=await fetch('/api/public-config');const c=await r.json();if(!r.ok)throw Error(c.error||'Backend unavailable');return createClient(c.url,c.anonKey)})();
return clientPromise;
}
document.addEventListener('click',async event=>{
const button=event.target.closest('button.cloud-test');if(!button)return;
const founderId=button.dataset.founderId;
if(!confirm('Send a REAL test email ONLY to your verified Supabase account email? Make sure the draft is cloud-synced. This consumes one of 3 daily test attempts.'))return;
const previous=button.textContent;button.disabled=true;button.textContent='Submitting test…';
try{
const client=await getClient();const {data:{session}}=await client.auth.getSession();
if(!session){alert('Sign in on the Cloud account page first.');return}
const r=await fetch('/api/test-email',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({founderId})});
const payload=await r.json().catch(()=>({}));
if(!r.ok)throw Error(payload.error||'Test send failed');
if(window.FounderTracker){
window.FounderTracker.setStatus(founderId,'test-sent','Self-only provider accepted test request (delivery unverified)');
window.FounderTracker.log(founderId,'provider-accepted','Provider accepted test to verified login email; delivery unverified');
}
alert('Test accepted by email provider for '+payload.recipient+'. Delivery is NOT confirmed. Refresh tracker to see status.');
location.reload();
}catch(err){alert('Test could not be submitted: '+err.message+'\n\nCloud sync: auth.html')}
finally{button.disabled=false;button.textContent=previous}
});