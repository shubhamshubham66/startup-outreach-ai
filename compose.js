(()=>{
'use strict';
const PROFILE_KEY='founderreach.profile.v1',DRAFT_KEY='founderreach.drafts.v1';
const founders=Array.isArray(window.FOUNDER_SAMPLE)?window.FOUNDER_SAMPLE:[];
const $=id=>document.getElementById(id);
const safeParse=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(key)||'null');return v===null?fallback:v}catch(_){return fallback}};
const profile=safeParse(PROFILE_KEY,null);
const saved=safeParse(DRAFT_KEY,{});
const drafts=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
const params=new URLSearchParams(location.search);
const selected=params.get('founder');
const selector=$('founderSelect'),subject=$('subject'),body=$('emailBody');
let active=founders.find(x=>x.id===selected)||founders[0]||null;
let dirty=false;
const trim=x=>String(x||'').trim(),strip=x=>trim(x).replace(/[\r\n]+/g,' ').slice(0,300);
const list=x=>strip(x).split(/[,;]+/).map(s=>s.trim()).filter(Boolean);
function notify(message,error=false){$('editorMessage').textContent=message;$('editorMessage').classList.toggle('error',error)}
function status(saved){$('draftStatus').textContent=saved?'Saved draft':'Unsaved draft';$('draftStatus').classList.toggle('saved',saved)}
function fieldsFromProfile(){
if(!profile||typeof profile!=='object')return null;
return {name:strip(profile.fullName),education:strip(profile.education),role:strip(profile.role),skills:list(profile.skills),interests:list(profile.interests),bio:strip(profile.bio)};
}
function commonTopics(p,f){
if(!p)return [];
const tokens=[...p.skills,...p.interests].map(x=>x.toLowerCase());
return f.focus.filter(topic=>tokens.some(word=>word===topic.toLowerCase()||word.includes(topic.toLowerCase())||topic.toLowerCase().includes(word)));
}
function factLines(p,f){
const facts=['Founder: '+f.name+' ('+f.role+')','Company: '+f.company,'Company description: '+f.summary,'Source: '+f.source];
if(p){if(p.education)facts.push('Your education: '+p.education);if(p.role)facts.push('Your target role: '+p.role);if(p.skills.length)facts.push('Your declared skills: '+p.skills.join(', '));if(p.bio)facts.push('Your provided experience: '+p.bio)}
return facts;
}
function generate(){
const p=fieldsFromProfile(),f=active;
if(!f)return {subject:'',body:''};
const shared=commonTopics(p,f),topic=shared[0]||null;
const s='Exploring '+(p?.role||'engineering')+' opportunities at '+f.company;
const lines=['Hi '+f.name.split(' ')[0]+',',''];
if(p?.name){lines.push("I'm "+p.name+(p.education?', with a background at '+p.education:'')+'.');}
else lines.push("I'm interested in learning about opportunities with your team.");
if(p?.role)lines.push("I'm exploring "+p.role+" opportunities.");
if(p?.skills.length){lines.push('My experience and interests include '+p.skills.slice(0,3).join(', ')+'.');}
const focus=f.summary.replace(/\.+$/,'');
lines.push('I came across '+f.company+' and its work on '+focus.charAt(0).toLowerCase()+focus.slice(1)+'.');
if(topic)lines.push('The overlap with my interest in '+topic+' caught my attention.');
lines.push('Would you be open to a brief conversation about the team and any suitable opportunities?','', 'Thank you for your time,',p?.name||'[Your name]');
return {subject:s,body:lines.join('\n')};
}
function tags(f){const c=$('focusTags');c.replaceChildren();f.focus.forEach(t=>{const x=document.createElement('span');x.textContent=t;c.append(x)})}
function showFacts(f){const p=fieldsFromProfile(),ul=$('factList');ul.replaceChildren();factLines(p,f).forEach(t=>{const li=document.createElement('li');li.textContent=t;ul.append(li)});
$('yourName').textContent=p?.name||'No saved profile';$('yourSummary').textContent=p?(p.role||'Role not entered')+(p.skills.length?' · '+p.skills.slice(0,4).join(', '):''):'Add your profile for personalization. Drafts will avoid invented details.';
}
function renderDraftList(){
const holder=$('draftList');holder.replaceChildren();
const entries=founders.filter(f=>drafts[f.id]&&typeof drafts[f.id].subject==='string');
if(!entries.length){const msg=document.createElement('p');msg.className='draft-empty';msg.textContent='No saved drafts yet.';holder.append(msg);return}
for(const f of entries){const wrap=document.createElement('div');wrap.className='draft-item';const left=document.createElement('div');const strong=document.createElement('strong');strong.textContent=f.name+' · '+f.company;const small=document.createElement('small');small.textContent='Saved '+new Date(drafts[f.id].updatedAt).toLocaleString();left.append(strong,small);const btn=document.createElement('button');btn.type='button';btn.textContent='Open';btn.addEventListener('click',()=>changeFounder(f.id));wrap.append(left,btn);holder.append(wrap)}
}
function updateWordCount(){$('wordCount').textContent=(body.value.trim().match(/\S+/g)||[]).length+' words'}
function load(f){
active=f;selector.value=f.id;
const url=new URL(window.location.href);url.searchParams.set('founder',f.id);history.replaceState(null,'',url);
$('founderName').textContent=f.name;$('founderRole').textContent=f.role+' · '+f.company;$('companySummary').textContent=f.summary;$('sourceLink').href=f.source;tags(f);showFacts(f);
const existing=drafts[f.id],base=existing&&typeof existing.body==='string'?existing:generate();
subject.value=base.subject||'';body.value=base.body||'';dirty=false;status(Boolean(existing));updateWordCount();renderDraftList();notify(existing?'Saved draft loaded. Review before using.':'Fresh draft generated from declared and curated facts. Review before using.');
}
function changeFounder(id){
const f=founders.find(x=>x.id===id);if(!f)return;
if(dirty&&!confirm('You have unsaved edits. Switch founder and discard those edits?')){selector.value=active.id;return}
load(f);
}
for(const f of founders){const o=document.createElement('option');o.value=f.id;o.textContent=f.name+' · '+f.company;selector.append(o)}
selector.addEventListener('change',()=>changeFounder(selector.value));
for(const el of [subject,body])el.addEventListener('input',()=>{dirty=true;status(false);updateWordCount()});
$('generateButton').addEventListener('click',()=>{if(dirty&&!confirm('Replace your current edits with a new fact-based draft?'))return;const fresh=generate();subject.value=fresh.subject;body.value=fresh.body;dirty=true;status(false);updateWordCount();notify('Regenerated from profile and founder facts. Not saved yet.')});
$('saveButton').addEventListener('click',()=>{
if(!active)return;
const s=subject.value.trim(),b=body.value.trim();if(!s||!b){notify('Enter a subject and message before saving.',true);return}
const previous=drafts[active.id];drafts[active.id]={founderId:active.id,subject:s,body:b,updatedAt:new Date().toISOString(),createdAt:previous?.createdAt||new Date().toISOString()};
try{localStorage.setItem(DRAFT_KEY,JSON.stringify(drafts));if(window.FounderTracker)window.FounderTracker.log(active.id,'draft-saved','Draft saved or updated in composer');dirty=false;status(true);renderDraftList();notify('Draft saved locally and added to tracker. No email has been sent.')}catch(_){notify('Unable to save draft: browser storage blocked or full.',true)}
});
$('resetButton').addEventListener('click',()=>{if(!active)return;if(!confirm('Delete the saved draft for this founder and reset the editor?'))return;delete drafts[active.id];try{localStorage.setItem(DRAFT_KEY,JSON.stringify(drafts))}catch(_){notify('Could not update saved drafts.',true);return}if(window.FounderTracker){window.FounderTracker.log(active.id,'draft-deleted','Saved draft discarded from composer');window.FounderTracker.setStatus(active.id,'draft','Status reset after draft discard')}load(active);notify('Draft discarded. A new default draft is displayed but not saved.')});
$('copyButton').addEventListener('click',async()=>{const combined='Subject: '+subject.value.trim()+'\n\n'+body.value.trim();if(!subject.value.trim()||!body.value.trim()){notify('There is nothing complete to copy.',true);return}try{await navigator.clipboard.writeText(combined);notify('Copied to clipboard. No email sent.')}catch(_){notify('Copy unavailable; select and copy the text manually.',true)}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
if(!active){notify('No founder data available.',true);selector.disabled=true;return}
load(active);
})();