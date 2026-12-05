(()=>{'use strict';
const rows=Array.isArray(window.FOUNDER_SAMPLE)?window.FOUNDER_SAMPLE:[];
const $=id=>document.getElementById(id);
const els={search:$('searchInput'),industry:$('industryFilter'),location:$('locationFilter'),saved:$('savedOnly'),sort:$('sortFilter'),grid:$('founderGrid'),empty:$('emptyState'),count:$('resultCount'),hint:$('matchHint'),modal:$('founderDialog')};
let profile=null,saved=new Set();
try{const p=JSON.parse(localStorage.getItem('founderreach.profile.v1')||'null');if(p&&typeof p==='object')profile=p}catch(_){}
try{const s=JSON.parse(localStorage.getItem('founderreach.saved.v1')||'[]');if(Array.isArray(s))saved=new Set(s.filter(v=>typeof v==='string'))}catch(_){}
const norm=s=>String(s||'').trim().toLowerCase();
const terms=s=>norm(s).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
const profileSkills=profile?terms(profile.skills):[],profileInterests=profile?terms(profile.interests):[],profileLocation=profile?norm(profile.location):'';
const hasProfile=Boolean(profile&&(profileSkills.length||profileInterests.length||profileLocation));
$('totalFounders').textContent=String(rows.length);
if(profile){$('profileTitle').textContent=profile.fullName||'Saved profile';$('profileSummary').textContent=(profile.role||'Role not set')+(profileSkills.length?' · '+profileSkills.slice(0,3).join(', '):'')+(profileLocation?' · '+profile.location:'')}else{$('profileTitle').textContent='No saved profile'}
els.hint.textContent=hasProfile?'Keyword relevance based on your saved profile':'Add your profile to enable relevance estimates';
function matches(term,focus){return focus.some(f=>norm(f)===term||norm(f).includes(term)||term.includes(norm(f)))}
function rank(item){
  if(!hasProfile)return {score:0,reasons:['Add skills and interests to see personalized matching.']};
  let score=0;const reasons=[];
  for(const skill of profileSkills){if(matches(skill,item.focus)){score+=3;reasons.push('Skill overlap: '+skill)}}
  for(const interest of profileInterests){if(matches(interest,[...item.focus,item.industry])){score+=4;reasons.push('Interest overlap: '+interest)}}
  if(profileLocation.includes(norm(item.location))){score+=2;reasons.push('Preferred city: '+item.location)}
  if(reasons.length===0)reasons.push('No direct keyword overlap; explore the company focus.');
  return {score,reasons:[...new Set(reasons)].slice(0,3)}
}
const ranked=rows.map(item=>({...item,match:rank(item)}));
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function save(){try{localStorage.setItem('founderreach.saved.v1',JSON.stringify([...saved]))}catch(_){alert('Browser storage unavailable. Bookmark was not persisted.')}}
function openDetail(item){$('dialogTitle').textContent=item.name;$('dialogRole').textContent=item.role+' · '+item.company;$('dialogMeta').textContent=item.industry+' · '+item.location+' (India ecosystem)';$('dialogSummary').textContent=item.summary;$('dialogReason').textContent=item.match.reasons.join(' · ');const tags=$('dialogTags');tags.replaceChildren();item.focus.forEach(x=>tags.append(node('span','',x)));$('dialogSource').href=item.source;$('dialogWebsite').href=item.website;$('dialogCompose').href='compose.html?founder='+encodeURIComponent(item.id);if(typeof els.modal.showModal==='function')els.modal.showModal();else els.modal.setAttribute('open','')}
function card(item){
const article=node('article','discovery-card'),top=node('div','card-top'),avatar=node('div','card-avatar',item.name.split(' ').map(s=>s[0]).slice(0,2).join('')),head=node('div','card-head'),name=node('h3','',item.name),role=node('p','',item.role);
head.append(name,role);const bookmark=node('button','save-button'+(saved.has(item.id)?' saved':''),saved.has(item.id)?'♥':'♡');bookmark.type='button';bookmark.setAttribute('aria-label',(saved.has(item.id)?'Remove saved founder ':'Save founder ')+item.name);bookmark.setAttribute('aria-pressed',String(saved.has(item.id)));bookmark.addEventListener('click',()=>{if(saved.has(item.id))saved.delete(item.id);else saved.add(item.id);save();render()});top.append(avatar,head,bookmark);article.append(top);
const co=node('p','company-line',item.company+' · ');co.append(node('span','',item.industry+' · '+item.location));article.append(co,node('p','card-desc',item.summary));const tags=node('div','tag-list');item.focus.slice(0,3).forEach(t=>tags.append(node('span','',t)));article.append(tags);
article.append(node('div','reason','✦ '+item.match.reasons[0]));
const bottom=node('div','card-bottom'),score=node('span','score');if(hasProfile){score.append(node('strong','',String(item.match.score)),document.createTextNode(' keyword points'))}else score.textContent='Profile not set';const details=node('button','details-button','View profile →');details.type='button';details.addEventListener('click',()=>openDetail(item));bottom.append(score,details);const compose=node('a','details-button','Compose email ↗');compose.href='compose.html?founder='+encodeURIComponent(item.id);compose.setAttribute('aria-label','Compose email for '+item.name);bottom.append(compose);article.append(bottom);return article
}
function render(){const q=norm(els.search.value),ind=els.industry.value,loc=els.location.value,only=els.saved.checked;
let filtered=ranked.filter(x=>(!q||[x.name,x.role,x.company,x.industry,x.location,x.summary,...x.focus].some(z=>norm(z).includes(q)))&&(!ind||x.industry===ind)&&(!loc||x.location===loc)&&(!only||saved.has(x.id)));
const sort=els.sort.value;filtered.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='company'?a.company.localeCompare(b.company)||a.name.localeCompare(b.name):b.match.score-a.match.score||a.company.localeCompare(b.company)||a.name.localeCompare(b.name));
els.grid.replaceChildren(...filtered.map(card));els.count.textContent='Showing '+filtered.length+' of '+rows.length+' founders';els.empty.hidden=filtered.length!==0;
}
function reset(){els.search.value='';els.industry.value='';els.location.value='';els.saved.checked=false;els.sort.value='relevance';render();els.search.focus()}
for(const id of ['searchInput','industryFilter','locationFilter','savedOnly','sortFilter']){$(id).addEventListener(id==='searchInput'?'input':'change',render)}
$('resetFilters').addEventListener('click',reset);$('emptyReset').addEventListener('click',reset);
$('closeDialog').addEventListener('click',()=>els.modal.close?els.modal.close():els.modal.removeAttribute('open'));
els.modal.addEventListener('click',event=>{if(event.target===els.modal&&els.modal.close)els.modal.close()});
render();
})();