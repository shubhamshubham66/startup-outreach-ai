(()=>{'use strict';
// Live directory first; reviewed static catalog is the offline fallback.
let founders=[];const $=id=>document.getElementById(id);
const STORAGE='reach.workspace.real.v1',profileKey='founderreach.profile.v1',draftKey='founderreach.drafts.v1',bookmarkKey='founderreach.saved.v1';
const safeParse=(s,f)=>{try{const x=JSON.parse(s);return x===null?f:x}catch{return f}};
const stored=safeParse(localStorage.getItem(STORAGE),null);
const sampleReviews=[
{name:'Anika S.',rating:5,text:'The founder directory is easy to scan, and I like seeing the company focus before writing an introduction.'},
{name:'Rahul M.',rating:4,text:'Draft editing and status tracking feel straightforward. A shortlist view makes it easier to come back later.'},
{name:'Priya K.',rating:5,text:'Clean layout, helpful filters, and no unnecessary steps between discovering a founder and writing a draft.'},
{name:'Dev A.',rating:4,text:'I would love a more detailed company research section, but the current email workflow is simple to understand.'},
{name:'Meera T.',rating:5,text:'Having my profile context beside the editor helps me make the email sound personal instead of generic.'},
{name:'Karan P.',rating:4,text:'The outreach tracker gives a quick overview. More import options would make this stronger.'}
].map((r,i)=>({...r,id:'sample-'+i,demo:true}));
const validState=stored&&stored.version===1&&stored.profile&&stored.drafts&&Array.isArray(stored.bookmarks)&&Array.isArray(stored.activities);
const prior=safeParse(localStorage.getItem('reach.workspace.demo.v1'),null)?.profile;
const blank={fullName:'',email:'',education:'',role:'',location:'Bengaluru',experience:'Student / Fresher',skills:'',interests:'',bio:''};
let state=validState?stored:{version:1,profile:prior&&prior.fullName!=='Demo Student'?{...prior}:blank,drafts:{},bookmarks:[],activities:[]};
if(!Array.isArray(state.reviews))state.reviews=[...sampleReviews];
let activeId='',onlySaved=false,dirty=false,isInitializing=true;
const founderById=id=>founders.find(x=>x.id===id);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const initials=s=>String(s||'').split(' ').filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const profile=()=>state.profile;
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(state));return true}catch{return false}}
function log(description){state.activities.unshift({id:crypto.randomUUID?.()||String(Date.now()),description,at:new Date().toISOString(),demo:false});state.activities=state.activities.slice(0,150);persist()}
function matches(f){const p=profile(),tokens=[...String(p.skills||'').split(','),...String(p.interests||'').split(',')].map(x=>x.trim().toLowerCase()).filter(Boolean);return (Array.isArray(f.topics)?f.topics:[]).filter(topic=>tokens.some(t=>t===topic.toLowerCase()||t.includes(topic.toLowerCase())||topic.toLowerCase().includes(t)))}
function score(f){return matches(f).length*3+(profile().location===f.city?2:0)}
function tab(){const route=location.hash.slice(1).split('?')[0];return ['overview','profile','founders','composer','tracker','about','reviews'].includes(route)?route:'overview'}
function navigate(){const route=tab();if(dirty&&route!=='composer'&&!confirm('Discard your unsaved email edits?')){location.hash='#composer';return}dirty=false;document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+route));document.querySelectorAll('.nav-link').forEach(a=>{const on=a.dataset.route===route;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});$('page-crumb').textContent={overview:'Overview',profile:'My Profile',founders:'Find Founders',composer:'Email Composer',tracker:'Outreach Tracker',about:'About REACH',reviews:'Reviews & Feedback'}[route];if(route==='overview')renderOverview();if(route==='profile')renderProfile();if(route==='founders')renderFounders();if(route==='composer')renderComposer();if(route==='tracker')renderTracker();if(route==='reviews')renderReviews();}
window.addEventListener('hashchange',navigate);
function renderOverview(){const d=Object.entries(state.drafts).filter(([id])=>Boolean(founderById(id))).map(([,x])=>x);$('greeting-name').textContent=profile().fullName?.split(' ')[0]||'there';$('overview-bookmarks').textContent=String(state.bookmarks.filter(id=>founderById(id)).length);$('overview-founders').textContent=String(founders.length);$('founder-counter').textContent=String(founders.length);$('overview-drafts').textContent=String(d.length);$('overview-ready').textContent=String(d.filter(x=>x.status==='ready').length);$('draft-counter').textContent=String(d.length);$('recent-list').innerHTML=founders.slice(0,5).map(f=>'<div class="recent-row"><div class="person"><span class="avatar">'+initials(f.name)+'</span><span><strong>'+escape(f.name)+'</strong><small>'+escape(f.company)+' · '+escape(f.industry)+'</small></span></div><button type="button" class="btn small" data-compose="'+f.id+'">Write draft</button></div>').join('');bindComposeLinks($('recent-list'))}
function fillProfile(){for(const [key,value] of Object.entries(state.profile)){const el=$('p-'+key);if(el)el.value=value}}
function renderProfile(){fillProfile();const fields=['fullName','email','education','role','location','skills','interests','bio'];const filled=fields.filter(k=>String(profile()[k]||'').trim()).length;const pc=Math.round(100*filled/fields.length);$('profile-completion').textContent=pc+'%';$('profile-progress').style.width=pc+'%'}
$('profile-form').addEventListener('submit',e=>{e.preventDefault();if(!e.target.reportValidity())return;const fd=new FormData(e.target);const obj={};for(const key of ['fullName','email','education','role','location','experience','skills','interests','bio'])obj[key]=String(fd.get(key)||'').trim();state.profile=obj;persist();log('Profile updated');$('profile-message').textContent='Saved in your browser. Cloud sync is separate.';renderOverview()});
$('resume-input').addEventListener('change',()=>{const f=$('resume-input').files[0];$('resume-label').textContent=f?(f.size>5*1024*1024?'File is larger than 5 MB.':'Selected: '+f.name+' (not uploaded)'):'No file uploaded'});
function renderFounders(){const q=$('founder-search').value.trim().toLowerCase(),industry=$('industry-filter').value,city=$('city-filter').value,sort=$('sort-filter').value;let arr=founders.filter(f=>(!onlySaved||state.bookmarks.includes(f.id))&&(!industry||f.industry===industry)&&(!city||f.city===city)&&(!q||[f.name,f.company,f.city,f.industry,...f.topics].join(' ').toLowerCase().includes(q)));arr.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='company'?a.company.localeCompare(b.company):score(b)-score(a)||a.name.localeCompare(b.name));$('founder-count').textContent=arr.length+' of '+founders.length+' results';$('saved-only').textContent=onlySaved?'Show all founders':'Show saved only';$('founder-rows').innerHTML=arr.length?arr.map(f=>'<tr><td><div class="person"><span class="avatar">'+initials(f.name)+'</span><span><strong>'+escape(f.name)+'</strong><small>'+escape(f.role)+'</small></span></div></td><td><a class="text-link" href="'+escape(f.website)+'" target="_blank" rel="noopener noreferrer">'+escape(f.company)+' ↗</a><small class="muted" style="display:block">'+escape(f.industry)+'</small></td><td>'+escape(f.city)+'</td><td><span class="pill '+(matches(f).length?'green':'')+'">'+(matches(f).length?escape(matches(f).slice(0,2).join(', ')):'Explore')+'</span></td><td><div class="row-actions"><button class="btn small" type="button" aria-label="'+(state.bookmarks.includes(f.id)?'Unsave ':'Save ')+escape(f.name)+'" data-save="'+f.id+'">'+(state.bookmarks.includes(f.id)?'♥':'♡')+'</button><a class="btn small" href="'+escape(f.source)+'" target="_blank" rel="noopener noreferrer" title="Source checked '+escape(String(f.source_checked_on||'').slice(0,10))+'">Source ↗</a><button class="btn small primary" type="button" data-compose="'+f.id+'">Write draft</button></div></td></tr>').join(''):'<tr><td colspan="5"><div class="empty">No matching founders. Try different search filters.</div></td></tr>';
$('founder-rows').querySelectorAll('[data-save]').forEach(btn=>btn.addEventListener('click',()=>{const id=btn.dataset.save;state.bookmarks=state.bookmarks.includes(id)?state.bookmarks.filter(x=>x!==id):[...state.bookmarks,id];log('Updated founder shortlist');renderFounders()}));bindComposeLinks($('founder-rows'))}
function bindComposeLinks(parent){parent.querySelectorAll('[data-compose]').forEach(btn=>btn.addEventListener('click',()=>{if(dirty&&!confirm('Discard unsaved email edits?'))return;dirty=false;activeId=btn.dataset.compose;location.hash='#composer';renderComposer()}))}
$('founder-search').addEventListener('input',renderFounders);$('industry-filter').addEventListener('change',renderFounders);$('city-filter').addEventListener('change',renderFounders);$('sort-filter').addEventListener('change',renderFounders);$('saved-only').addEventListener('click',()=>{onlySaved=!onlySaved;renderFounders()});
function populateRecipients(){$('recipient-select').replaceChildren();for(const f of founders){const o=document.createElement('option');o.value=f.id;o.textContent=f.name+' · '+f.company;$('recipient-select').append(o)}}
function generated(f){const p=profile(),first=f.name.split(' ')[0],skills=String(p.skills||'').split(',').map(s=>s.trim()).filter(Boolean).slice(0,3);const common=matches(f);const lines=['Hi '+first+',','',"I'm "+(p.fullName||'[Your name]')+(p.education?', from '+p.education:'')+'.',"I'm currently exploring "+(p.role||'engineering')+' opportunities.',''];if(skills.length)lines.push('My skills include '+skills.join(', ')+'.');lines.push('I came across '+f.company+' and was interested in its work in '+f.industry.toLowerCase()+'.');if(common.length)lines.push('My interest in '+common[0]+' seems relevant to this area.');lines.push('Would you be open to a short conversation about your team?','','Thanks,',p.fullName||'[Your name]');return {subject:'Introduction — '+(p.role||'Engineering')+' interest at '+f.company,body:lines.join('\n')}}
function words(){$('word-count').textContent=($('body').value.match(/\S+/g)||[]).length+' words'}
function renderComposer(){const f=founderById(activeId)||founders[0];if(!f){$('composer-message').textContent='Founder directory unavailable.';return}$('recipient-select').value=f.id;$('recipient-avatar').textContent=initials(f.name);$('recipient-name').textContent=f.name;$('recipient-company').textContent=f.role+' · '+f.company;$('recipient-description').textContent=f.summary;$('recipient-source').href=f.source;$('recipient-checked').textContent='Checked '+String(f.source_checked_on||'').slice(0,10);$('recipient-tags').replaceChildren(...f.topics.map(topic=>{const el=document.createElement('span');el.className='chip';el.textContent=topic;return el}));$('composer-profile-context').textContent=[profile().role,profile().education,String(profile().skills||'').split(',').slice(0,3).join(', ')].filter(Boolean).join(' · ');const draft=state.drafts[f.id]||generated(f);$('subject').value=draft.subject;$('body').value=draft.body;dirty=false;words();$('composer-message').textContent=state.drafts[f.id]?'Saved draft loaded.':'Fresh draft generated from your profile.'}
$('recipient-select').addEventListener('change',e=>{if(dirty&&!confirm('Discard unsaved edits?')){e.target.value=activeId;return}activeId=e.target.value;renderComposer()});
['subject','body'].forEach(id=>$(id).addEventListener('input',()=>{dirty=true;words()}));
$('regenerate').addEventListener('click',()=>{if(dirty&&!confirm('Replace editor text with a fresh draft?'))return;const d=generated(founderById(activeId));$('subject').value=d.subject;$('body').value=d.body;dirty=true;words();$('composer-message').textContent='Draft regenerated. Save to keep your changes.'});
$('save-draft').addEventListener('click',()=>{const subject=$('subject').value.trim(),body=$('body').value.trim();if(!subject||!body){$('composer-message').textContent='Subject and message are required.';return}const prev=state.drafts[activeId];state.drafts[activeId]={founderId:activeId,subject,body,status:prev?.status||'draft',updatedAt:new Date().toISOString(),demo:false};dirty=false;log('Saved draft: '+founderById(activeId).name);$('composer-message').textContent='Draft saved locally. No email sent.';renderOverview()});
$('copy-draft').addEventListener('click',async()=>{try{await navigator.clipboard.writeText('Subject: '+$('subject').value+'\n\n'+$('body').value);$('composer-message').textContent='Copied to clipboard.'}catch{$('composer-message').textContent='Clipboard unavailable; select and copy manually.'}});
function renderTracker(){const items=Object.entries(state.drafts).map(([id,d])=>({...d,id,founder:founderById(id)})).filter(d=>d.founder);$('tracker-total').textContent=items.length;for(const status of ['draft','ready','archived'])$('tracker-'+status).textContent=items.filter(x=>x.status===status).length;const val=$('tracker-filter').value;const arr=items.filter(x=>val==='all'||val===x.status);$('draft-rows').innerHTML=arr.length?arr.map(d=>'<tr><td><strong>'+escape(d.founder.name)+'</strong><small class="muted" style="display:block">'+escape(d.founder.company)+'</small></td><td>'+escape(d.subject)+'</td><td><span class="pill '+(d.status==='ready'?'green':d.status==='archived'?'':'blue')+'">'+(d.status==='ready'?'Ready':d.status==='archived'?'Archived':'Draft')+'</span></td><td><div class="row-actions"><button type="button" class="btn small" data-edit="'+d.id+'">Edit</button><button type="button" class="btn small" data-status="'+d.id+'">Update</button><button type="button" class="btn small" data-selftest="'+d.id+'" title="Send only to your own verified account email">Self-test</button></div></td></tr>').join(''):'<tr><td colspan="4" class="empty">No drafts for this status.</td></tr>';$('activity-list').innerHTML=state.activities.slice(0,25).map(item=>'<div class="activity"><strong>'+escape(item.description)+'</strong><small>'+new Date(item.at).toLocaleString()+'</small></div>').join('');
$('draft-rows').querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>{activeId=btn.dataset.edit;location.hash='#composer';renderComposer()}));
$('draft-rows').querySelectorAll('[data-selftest]').forEach(btn=>btn.addEventListener('click',()=>sendSelfTest(btn.dataset.selftest,btn)));
$('draft-rows').querySelectorAll('[data-status]').forEach(btn=>btn.addEventListener('click',()=>{const d=state.drafts[btn.dataset.status];d.status=d.status==='draft'?'ready':d.status==='ready'?'archived':'draft';d.updatedAt=new Date().toISOString();log('Updated draft status: '+founderById(btn.dataset.status).name);renderTracker()}))}
async function sendSelfTest(id,button){
const base=String(window.FOUNDERREACH_API_BASE||'').replace(/\/$/,'');
const token=sessionStorage.getItem('founderreach.auth.token.v1');
if(!token){alert('Sign in at Cloud Account, sync your draft, then try again.');location.href='auth.html';return}
if(!/^https:\/\//.test(base)){alert('Set Vercel API_BASE_URL to your Render service first.');return}
const draft=state.drafts[id];if(!draft)return;
if(!confirm('Send a REAL test email ONLY to the email verified on your REACH account? Your draft must already be synced to PostgreSQL. This will not contact the founder.'))return;
button.disabled=true;
try{const res=await fetch(base+'/api/test-email',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({founderId:id})});
const value=await res.json().catch(()=>({}));if(!res.ok)throw Error(value.error||'Request failed');
log('Self-only test accepted for '+founderById(id).name+' (delivery not verified)');
alert('Email provider accepted a test addressed only to '+value.recipient+'. Check your inbox; delivery is not guaranteed.');renderTracker();
}catch(e){alert('Self-test not accepted: '+e.message+' — If not synced, visit Cloud Account → Upload real founder drafts.')}
finally{button.disabled=false}
}
$('tracker-filter').addEventListener('change',renderTracker);
// Imported legacy local drafts remain available when user originally completed Step 4.
const legacy=safeParse(localStorage.getItem(draftKey),{});if(!validState&&legacy&&typeof legacy==='object'){for(const [id,d] of Object.entries(legacy)){if(founderById(id)&&d&&typeof d.body==='string'&&typeof d.subject==='string'&&!state.drafts[id])state.drafts[id]={...d,status:'draft'}}}

function renderReviews(){
const reviews=state.reviews.filter(r=>r&&typeof r.text==='string'&&Number.isInteger(Number(r.rating))&&Number(r.rating)>=1&&Number(r.rating)<=5);
$('review-count').textContent=reviews.length+' reviews (demo and local)';
$('review-list').innerHTML=reviews.map(r=>'<article class="review-card"><div class="review-meta"><div class="stars" aria-label="'+r.rating+' out of 5 stars">'+('★'.repeat(r.rating))+'<span style="color:#d4dce6">'+('☆'.repeat(5-r.rating))+'</span></div>'+(r.demo?'<span class="review-demo">Sample review</span>':'<span class="pill green">Local review</span>')+'</div><p>'+escape(r.text)+'</p><span class="review-by">'+escape(r.name)+'</span></article>').join('');
}
$('review-form').addEventListener('submit',e=>{
e.preventDefault();const name=$('review-name').value.trim(),text=$('review-text').value.trim(),rating=Number($('review-rating').value);
if(name.length<2||text.length<10||text.length>600||!Number.isInteger(rating)||rating<1||rating>5){$('review-message').textContent='Enter your name and at least 10 characters of feedback.';return}
state.reviews.unshift({id:'local-'+Date.now(),name,rating,text,demo:false});persist();$('review-form').reset();$('review-message').textContent='Review saved in this browser only. It is not published.';renderReviews();log('Submitted a local product review')
});
$('copyright-year').textContent=String(new Date().getFullYear());
async function loadRealDirectory(){
const base=String(window.FOUNDERREACH_API_BASE||'').replace(/\/$/,'');
let rows=null,label='Source-backed snapshot';
if(/^https:\/\//i.test(base)){try{
const response=await fetch(base+'/api/founders?limit=100',{signal:AbortSignal.timeout(8000)});
if(!response.ok)throw Error('API unavailable');
const result=await response.json();if(!Array.isArray(result.founders)||!result.founders.length)throw Error('Empty catalog');
rows=result.founders;label='Live PostgreSQL catalog';
}catch(e){console.warn('Database catalog unavailable; using source snapshot',e.message)}}
if(!rows){try{const response=await fetch('real-founders.json');if(!response.ok)throw Error('No snapshot');const data=await response.json();rows=data.records;label='Reviewed source snapshot'}catch(e){rows=[];label='Directory unavailable';console.error(e)}}
founders=rows.map(f=>({...f,source:f.source||f.source_url,topics:Array.isArray(f.topics)?f.topics:[],city:f.city||'',company:f.company||'',industry:f.industry||'',summary:f.summary||'',source_checked_on:String(f.source_checked_on||'').slice(0,10)})).filter(f=>f.id&&f.name&&f.company&&f.source);
activeId=founders[0]?.id||'';populateRecipients();$('catalog-state').textContent=label;renderOverview();
if(tab()==='founders')renderFounders();if(tab()==='composer')renderComposer();if(tab()==='tracker')renderTracker();
}
persist();isInitializing=false;navigate();loadRealDirectory();
})();