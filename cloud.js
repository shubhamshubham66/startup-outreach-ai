import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
const $=id=>document.getElementById(id);let supabase;
const status=(message)=>{$('cloudStatus').textContent=message};
const getToken=async()=>{const {data}=await supabase.auth.getSession();return data.session?.access_token||null};
async function api(path,options={}){
const token=await getToken();if(!token)throw Error('Please sign in first');
const r=await fetch(path,{...options,headers:{...options.headers,Authorization:'Bearer '+token,...(options.body?{'Content-Type':'application/json'}:{})}});const value=await r.json().catch(()=>({}));
if(!r.ok)throw Error(value.error||'Request failed');return value;
}
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k)||'null')||f}catch{return f}};
async function refresh(){
const {data}=await supabase.auth.getUser();const user=data.user;
$('authPanel').hidden=Boolean(user);$('signedPanel').hidden=!user;
if(user){$('signedEmail').textContent=user.email||'(unknown)';status('Authenticated. Cloud sync is available.')}
else status('Signed out. Local app continues to work offline.');
}
async function init(){
try{const r=await fetch('/api/public-config');const config=await r.json();if(!r.ok)throw Error(config.error||'Backend unavailable');
supabase=createClient(config.url,config.anonKey);supabase.auth.onAuthStateChange(()=>{refresh().catch(()=>{})});await refresh();
}catch(e){status('Cloud is not configured: '+e.message);$('loginForm').querySelectorAll('input,button').forEach(x=>x.disabled=true);$('registerButton').disabled=true}}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();try{const {error}=await supabase.auth.signInWithPassword({email:$('authEmail').value.trim(),password:$('authPassword').value});if(error)throw error;status('Signed in.');await refresh()}catch(e){status(e.message)}});
$('registerButton').addEventListener('click',async()=>{try{const {error}=await supabase.auth.signUp({email:$('authEmail').value.trim(),password:$('authPassword').value});if(error)throw error;status('Account created. Check your inbox for verification, then sign in.')}catch(e){status(e.message)}});
$('logoutButton').addEventListener('click',async()=>{await supabase.auth.signOut();await refresh()});
$('syncButton').addEventListener('click',async()=>{
if(!confirm('Upload your local profile and drafts? Any matching founder draft in the cloud will be overwritten.'))return;
try{
const profile=read('founderreach.profile.v1',null);if(profile)await api('/api/data',{method:'POST',body:JSON.stringify({action:'profile',data:profile})});
const drafts=read('founderreach.drafts.v1',{});
let count=0;for(const [founderId,d] of Object.entries(drafts)){if(!d?.subject||!d?.body)continue;await api('/api/data',{method:'POST',body:JSON.stringify({action:'draft',founderId,data:d})});count++}
const statuses=read('founderreach.statuses.v1',{});
for(const [founderId,value] of Object.entries(statuses)){if(!['draft','test-prepared','test-sent','archived'].includes(value))continue;await api('/api/data',{method:'POST',body:JSON.stringify({action:'status',founderId,status:value})})}
status('Cloud sync complete: '+count+' drafts uploaded.');
}catch(e){status('Sync incomplete: '+e.message)}
});
$('downloadButton').addEventListener('click',async()=>{
if(!confirm('Download and merge cloud data into this browser? Matching local drafts will be replaced.'))return;
try{const data=await api('/api/data');if(data.profile)localStorage.setItem('founderreach.profile.v1',JSON.stringify({...read('founderreach.profile.v1',{}),...data.profile}));
const drafts=read('founderreach.drafts.v1',{});for(const d of data.drafts||[])drafts[d.founder_id]={founderId:d.founder_id,subject:d.subject,body:d.body,createdAt:d.created_at,updatedAt:d.updated_at};localStorage.setItem('founderreach.drafts.v1',JSON.stringify(drafts));
const statuses=read('founderreach.statuses.v1',{});for(const s of data.statuses||[])statuses[s.founder_id]=s.status;localStorage.setItem('founderreach.statuses.v1',JSON.stringify(statuses));
status('Downloaded '+(data.drafts?.length||0)+' cloud drafts. Open tracker to view them.');
}catch(e){status('Download failed: '+e.message)}
});
init();