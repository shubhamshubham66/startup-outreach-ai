(()=>{
'use strict';
const store=window.FounderTracker,founders=Array.isArray(window.FOUNDER_SAMPLE)?window.FOUNDER_SAMPLE:[];
const byId=Object.fromEntries(founders.map(f=>[f.id,f]));
const $=id=>document.getElementById(id);
const search=$('trackerSearch'),filter=$('statusFilter'),list=$('trackerList'),dialog=$('testDialog');
let chosen=null;
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const label={draft:'Draft','test-prepared':'Test prepared','test-sent':'Self-reported test sent',archived:'Archived'};
function el(type,cls,value){const item=document.createElement(type);if(cls)item.className=cls;if(value!==undefined)item.textContent=value;return item}
function timestamp(value){const time=new Date(value);return Number.isNaN(time.getTime())?'Unknown time':time.toLocaleString()}
function notify(text){$('testNotice').textContent=text}
function entries(){
return Object.entries(store.drafts()).filter(([id,d])=>byId[id]&&d&&typeof d.subject==='string'&&typeof d.body==='string').map(([id,d])=>({founder:byId[id],draft:d,id,status:store.getStatus(id)})).sort((a,b)=>Date.parse(b.draft.updatedAt||0)-Date.parse(a.draft.updatedAt||0));
}
function renderSummary(all){$('metricDrafts').textContent=all.length;$('metricPrepared').textContent=all.filter(x=>x.status==='test-prepared').length;$('metricSent').textContent=all.filter(x=>x.status==='test-sent').length;$('metricArchived').textContent=all.filter(x=>x.status==='archived').length}
function testModal(entry){
const p=store.profile(),self=String(p?.email||'').trim();
if(!emailPattern.test(self)){window.alert('Save a valid email address in your Step 2 profile first. The test recipient is locked to your own email.');return}
chosen=entry;
$('testTo').value=self;$('testSubject').value=entry.draft.subject;$('testBody').value=entry.draft.body;notify('Nothing has been sent.');
if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
}
function card(entry){
const f=entry.founder,d=entry.draft,article=el('article','tracker-item'),top=el('div','tracker-item-top'),title=el('div');
title.append(el('h3','',f.name),el('small','',f.role+' · '+f.company+' · Saved '+timestamp(d.updatedAt)));
const pill=el('span','tracker-pill'+(entry.status==='test-prepared'?' prepared':entry.status==='test-sent'?' sent':entry.status==='archived'?' archived':''),label[entry.status]);
top.append(title,pill);article.append(top,el('p','tracker-subject',d.subject),el('p','tracker-preview',d.body.slice(0,170)+(d.body.length>170?'…':'')));
const controls=el('div','tracker-controls');
const edit=el('a','','Edit draft ↗');edit.href='compose.html?founder='+encodeURIComponent(f.id);
const test=el('button','test','Test to myself');test.type='button';test.addEventListener('click',()=>testModal(entry));
const statusLabel=el('label','','Status');const select=el('select');select.setAttribute('aria-label','Tracking status for '+f.name);
for(const value of store.validStatuses){const opt=el('option','',label[value]);opt.value=value;select.append(opt)}
select.value=entry.status;
select.addEventListener('change',()=>{
const value=select.value;
if(value==='test-sent'&&!confirm('This is only a manual self-report. Did you send a test email to your own address in your external email app?')){select.value=entry.status;return}
if(!store.setStatus(f.id,value,'Manually set status to '+label[value])){alert('Could not save status in this browser.');select.value=entry.status;return}
render();
});
const realTest=el('button','cloud-test','Send self-only test (cloud)');realTest.type='button';realTest.dataset.founderId=f.id;controls.append(edit,test,realTest,statusLabel,select);article.append(controls);return article
}
function renderActivities(){const ol=$('activityList');ol.replaceChildren();const events=store.events();if(!events.length){ol.append(el('li','', 'No recorded activity yet.'));return}for(const event of events.slice(0,35)){const item=el('li'),f=byId[event.founderId],text=el('strong','',(f?f.name+' · ':'')+event.detail),when=el('span','',timestamp(event.at));item.append(text,when);ol.append(item)}}
function render(){const all=entries();renderSummary(all);const q=search.value.trim().toLowerCase();const filtered=all.filter(x=>(filter.value==='all'||x.status===filter.value)&&(!q||(x.founder.name+' '+x.founder.company+' '+x.draft.subject).toLowerCase().includes(q)));
list.replaceChildren(...filtered.map(card));$('trackerEmpty').hidden=filtered.length!==0;$('trackerCount').textContent='Showing '+filtered.length+' of '+all.length+' saved drafts';
renderActivities();const p=store.profile(),self=String(p?.email||'').trim();$('selfAddress').textContent=emailPattern.test(self)?self:'No valid profile email saved';
}
search.addEventListener('input',render);filter.addEventListener('change',render);$('clearFilters').addEventListener('click',()=>{search.value='';filter.value='all';render()});
$('clearActivity').addEventListener('click',()=>{if(!confirm('Clear browser-local activity history? Saved drafts and statuses will remain.'))return;if(!store.clearHistory()){alert('Could not clear activity.');return}render()});
$('openMailButton').addEventListener('click',()=>{
if(!chosen)return;
const profile=store.profile(),email=String(profile?.email||'').trim();
if(!emailPattern.test(email)||email!==$('testTo').value){notify('Your profile email changed. Reopen this dialog.');return}
const sub=chosen.draft.subject,body=chosen.draft.body;
const uri='mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body);
if(uri.length>1800){notify('Message is too long for a reliable mailto link. Shorten the draft in the composer, then try again.');return}
if(!store.setStatus(chosen.id,'test-prepared','Opened test-email compose link addressed to own profile email')){notify('Tracking could not be saved; email app was not opened.');return}
store.log(chosen.id,'test-prepared','Email app launch requested; delivery is unverified');
render();notify('Email-app opening requested. You must manually press Send there; delivery is not verified.');
window.location.href=uri;
});
dialog.addEventListener('click',e=>{if(e.target===dialog&&dialog.close)dialog.close()});
render();
})();