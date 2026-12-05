(()=>{
'use strict';
const $=id=>document.getElementById(id),BASE=String(window.FOUNDERREACH_API_BASE||'').replace(/\/$/,'');
const TOKEN_KEY='founderreach.auth.token.v1';
let token=sessionStorage.getItem(TOKEN_KEY)||'';
const status=s=>{$('cloudStatus').textContent=s};
const read=(key,fallback)=>{try{const x=JSON.parse(localStorage.getItem(key)||'null');return x||fallback}catch{return fallback}};
async function request(path,method='GET',data,authorized=false){
if(!/^https:\/\//.test(BASE))throw Error('Backend URL not configured in Vercel API_BASE_URL');
const res=await fetch(BASE+path,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(authorized?{'Authorization':'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});
const json=await res.json().catch(()=>({}));if(!res.ok)throw Error(json.error||'Request failed');return json;
}
function switchPanel(signed,email){$('authPanel').hidden=signed;$('signedPanel').hidden=!signed;if(signed)$('signedEmail').textContent=email}
async function refresh(){if(!token){switchPanel(false);status('Sign in to sync with PostgreSQL. Local draft workflow is available offline.');return}
try{const x=await request('/api/me','GET',undefined,true);switchPanel(true,x.user.email);status('Connected to Render PostgreSQL backend.')}
catch(e){token='';sessionStorage.removeItem(TOKEN_KEY);switchPanel(false);status('Session expired; please sign in. '+e.message)}
}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();try{const data=await request('/api/auth/login','POST',{email:$('authEmail').value.trim(),password:$('authPassword').value});token=data.token;sessionStorage.setItem(TOKEN_KEY,token);$('authPassword').value='';await refresh()}catch(e){status(e.message)}});
$('registerButton').addEventListener('click',async()=>{try{const data=await request('/api/auth/register','POST',{email:$('authEmail').value.trim(),password:$('authPassword').value});status(data.message||'Check your email for verification code')}catch(e){status(e.message)}});
$('verifyForm').addEventListener('submit',async e=>{e.preventDefault();try{await request('/api/auth/verify','POST',{email:$('authEmail').value.trim(),code:$('verifyCode').value.trim()});status('Email verified. Sign in with your password.')}catch(e){status(e.message)}});
$('logoutButton').addEventListener('click',()=>{token='';sessionStorage.removeItem(TOKEN_KEY);refresh()});
$('syncButton').addEventListener('click',async()=>{if(!confirm('Upload browser-local profile/drafts to PostgreSQL? Matching server drafts will be overwritten.'))return;try{
const profile=read('founderreach.profile.v1',null);if(profile)await request('/api/data','POST',{action:'profile',data:profile},true);
let n=0;const drafts=read('founderreach.drafts.v1',{});
for(const [founderId,data] of Object.entries(drafts)){if(!data.subject||!data.body)continue;await request('/api/data','POST',{action:'draft',founderId,data},true);n++}
const states=read('founderreach.statuses.v1',{});for(const [founderId,value] of Object.entries(states)){if(!['draft','test-prepared','test-sent','archived'].includes(value))continue;await request('/api/data','POST',{action:'status',founderId,status:value},true)}
status('Uploaded '+n+' drafts and profile data.');}catch(e){status('Upload incomplete: '+e.message)}});
$('downloadButton').addEventListener('click',async()=>{if(!confirm('Merge PostgreSQL data into this browser, overwriting matching local drafts?'))return;try{
const d=await request('/api/data','GET',undefined,true);if(d.profile)localStorage.setItem('founderreach.profile.v1',JSON.stringify({...read('founderreach.profile.v1',{}),...d.profile}));
const drafts=read('founderreach.drafts.v1',{});for(const v of d.drafts)drafts[v.founder_id]={founderId:v.founder_id,subject:v.subject,body:v.body,createdAt:v.created_at,updatedAt:v.updated_at};localStorage.setItem('founderreach.drafts.v1',JSON.stringify(drafts));
const states=read('founderreach.statuses.v1',{});for(const v of d.statuses)states[v.founder_id]=v.status;localStorage.setItem('founderreach.statuses.v1',JSON.stringify(states));status('Downloaded '+d.drafts.length+' drafts. Open tracker to view.');}catch(e){status(e.message)}});
refresh();
})();