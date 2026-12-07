(()=>{
'use strict';
const $=id=>document.getElementById(id),BASE=String(window.FOUNDERREACH_API_BASE||'').replace(/\/$/,'');
const TOKEN_KEY='founderreach.auth.token.v1';
let token=sessionStorage.getItem(TOKEN_KEY)||'';
const status=s=>{$('cloudStatus').textContent=s};
const read=(key,fallback)=>{try{const x=JSON.parse(localStorage.getItem(key)||'null');return x||fallback}catch{return fallback}};
async function request(path,method='GET',data,authorized=false){
if(!/^https:\/\//.test(BASE))throw Error('Backend URL not configured in Vercel API_BASE_URL');
let res;try{res=await fetch(BASE+path,{signal:AbortSignal.timeout(75000),method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(authorized?{'Authorization':'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});}catch(e){throw Error(e.name==='TimeoutError'?'Server took too long to respond. Please retry.':'Cannot connect to the server. Check your connection and try again.')}
const json=await res.json().catch(()=>({}));if(!res.ok)throw Error(json.error||(res.status===404?'Signup service is not deployed on the backend yet. Please try again after the backend update.':'Request failed (HTTP '+res.status+'). Please try again.'));return json;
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
const REAL_STORE='reach.workspace.real.v1';
async function realIds(){const res=await fetch('real-founders.json');if(!res.ok)throw Error('Source catalog unavailable');const obj=await res.json();return new Set(obj.records.map(x=>x.id))}
$('syncButton').addEventListener('click',async()=>{
if(!confirm('Upload your real founder drafts and profile from this browser to PostgreSQL? Existing matching server drafts will be overwritten.'))return;
try{
const ids=await realIds();const state=read(REAL_STORE,{profile:null,drafts:{},activities:[]});
if(state.profile)await request('/api/data','POST',{action:'profile',data:state.profile},true);
let count=0;
for(const [founderId,d] of Object.entries(state.drafts||{})){
if(!ids.has(founderId)||!d?.subject||!d?.body)continue;
await request('/api/data','POST',{action:'draft',founderId,data:{subject:d.subject,body:d.body}},true);
await request('/api/data','POST',{action:'status',founderId,status:d.status==='ready'?'test-prepared':d.status==='archived'?'archived':'draft'},true);
count++;
}
status('Synced '+count+' real founder drafts and profile to PostgreSQL. No emails sent.');
}catch(e){status('Upload incomplete: '+e.message)}
});
$('downloadButton').addEventListener('click',async()=>{
if(!confirm('Merge cloud profile/drafts into this browser? Matching local drafts may be overwritten.'))return;
try{
const ids=await realIds();const d=await request('/api/data','GET',undefined,true);
const state=read(REAL_STORE,{version:1,profile:{},drafts:{},bookmarks:[],activities:[]});
if(d.profile)state.profile={...state.profile,...d.profile};
for(const item of d.drafts||[]){if(!ids.has(item.founder_id))continue;
const st=(d.statuses||[]).find(x=>x.founder_id===item.founder_id)?.status;
state.drafts[item.founder_id]={founderId:item.founder_id,subject:item.subject,body:item.body,status:st==='test-prepared'||st==='test-sent'?'ready':st==='archived'?'archived':'draft',updatedAt:item.updated_at};
}
localStorage.setItem(REAL_STORE,JSON.stringify(state));
status('Downloaded '+(d.drafts||[]).filter(x=>ids.has(x.founder_id)).length+' real founder drafts. Open workspace to view.');
}catch(e){status('Download failed: '+e.message)}
});

const mode=new URLSearchParams(location.search).get('mode');
if(mode==='signup'){
$('authPanel').hidden=true;$('signedPanel').hidden=true;$('signupPanel').hidden=false;
let email='',ticket='';
const step=n=>{for(const [i,id] of ['signupStart','signupVerify','signupComplete'].entries())$(id).hidden=i!==n};
function bind(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button[type="submit"]');const label=b.textContent;b.disabled=true;b.textContent=id==='signupStart'?'Sending OTP…':'Please wait…';status(id==='signupStart'?'Connecting to server and sending verification email. This may take a moment.':'Processing your request…');try{await fn()}catch(err){status(err.message)}finally{b.disabled=false;b.textContent=label}})}
bind('signupStart',async()=>{email=$('signupEmail').value.trim();await request('/api/auth/signup/start','POST',{email,fullName:$('signupName').value.trim()});step(1);status('OTP sent. Check your email.');$('signupCode').focus()});
bind('signupVerify',async()=>{const x=await request('/api/auth/signup/verify','POST',{email,code:$('signupCode').value});ticket=x.ticket;step(2);status('Email verified. Create your password.')});
bind('signupComplete',async()=>{const password=$('signupPassword').value,confirmPassword=$('signupConfirm').value;if(password!==confirmPassword)throw Error('Passwords do not match');await request('/api/auth/signup/complete','POST',{email,ticket,password,confirmPassword});location.href='auth.html?mode=login&created=1'});
$('signupRestart').addEventListener('click',()=>{ticket='';step(0);status('You can request another OTP after 60 seconds.')});status('Enter your name and email to begin.');
}else if(mode==='login'){$('authPanel').querySelector('h2').textContent='Login to your account';$('registerButton').hidden=true;const a=document.createElement('a');a.href='auth.html?mode=signup';a.className='btn';a.textContent='New here? Sign up';$('loginForm').querySelector('.cloud-actions').append(a);const forgot=document.createElement('a');forgot.href='auth.html?mode=settings';forgot.textContent='Forgot password?';$('loginForm').append(forgot)}
if(mode==='settings'){$('settingsPanel').hidden=false;const pref=$('compactPreference');pref.checked=localStorage.getItem('reach.compact')!=='false';pref.addEventListener('change',()=>{localStorage.setItem('reach.compact',String(pref.checked));$('preferenceStatus').textContent='Preference saved on this browser.'})}
if(mode!=='signup')refresh().then(()=>{if(new URLSearchParams(location.search).get('created')==='1'&&!token)status('Account created successfully. Sign in with your email and password.')});
})();