'use strict';
const {authenticate}=require('./_lib/auth.cjs');
const {json,safeOrigin,validateDraft}=require('./_lib/security.cjs');
const STATUS=new Set(['draft','test-prepared','test-sent','archived']);
const FOUNDER=/^[a-z0-9-]{3,80}$/;
const FIELDS=['fullName','education','role','experience','location','skills','interests','bio'];
module.exports=async(req,res)=>{
if(!['GET','POST'].includes(req.method))return json(res,405,{error:'Method not allowed'});
if(req.method==='POST'&&!safeOrigin(req))return json(res,403,{error:'Invalid request origin'});
try{
const a=await authenticate(req);if(a.error)return json(res,a.status,{error:a.error});
const {db,user}=a;
if(req.method==='GET'){
const [p,d,s,e]=await Promise.all([
db.from('fr_profiles').select('data').eq('user_id',user.id).maybeSingle(),
db.from('fr_drafts').select('founder_id,subject,body,created_at,updated_at').eq('user_id',user.id).limit(100),
db.from('fr_statuses').select('founder_id,status').eq('user_id',user.id).limit(100),
db.from('fr_events').select('founder_id,type,detail,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(100)]);
if([p,d,s,e].some(x=>x.error))return json(res,500,{error:'Database read failed. Verify migration.'});
return json(res,200,{profile:p.data?.data||null,drafts:d.data||[],statuses:s.data||[],events:e.data||[],verifiedEmail:user.email||null});
}
const action=req.body?.action,founder=String(req.body?.founderId||'');
if(action==='profile'){
const value=req.body?.data;
if(!value||typeof value!=='object'||Array.isArray(value))return json(res,400,{error:'Invalid profile'});
const cleaned={};for(const f of FIELDS)cleaned[f]=typeof value[f]==='string'?value[f].slice(0,f==='bio'?1500:500):'';
if(JSON.stringify(cleaned).length>5000)return json(res,413,{error:'Profile too large'});
const {error}=await db.from('fr_profiles').upsert({user_id:user.id,data:cleaned,updated_at:new Date().toISOString()});
if(error)return json(res,500,{error:'Could not save profile'});
return json(res,200,{ok:true});
}
if(!FOUNDER.test(founder))return json(res,400,{error:'Invalid founder ID'});
if(action==='draft'){
const value={...req.body?.data,founderId:founder};
if(!validateDraft(value))return json(res,400,{error:'Invalid subject or body'});
const now=new Date().toISOString();
const {error}=await db.from('fr_drafts').upsert({user_id:user.id,founder_id:founder,subject:value.subject.trim(),body:value.body.trim(),updated_at:now},{onConflict:'user_id,founder_id'});
if(error)return json(res,500,{error:'Could not save draft'});
await db.from('fr_events').insert({user_id:user.id,founder_id:founder,type:'draft-saved',detail:'Saved draft in cloud'});
return json(res,200,{ok:true});
}
if(action==='delete-draft'){
const {error}=await db.from('fr_drafts').delete().eq('user_id',user.id).eq('founder_id',founder);
if(error)return json(res,500,{error:'Could not delete draft'});
await db.from('fr_events').insert({user_id:user.id,founder_id:founder,type:'draft-deleted',detail:'Deleted draft from cloud'});
return json(res,200,{ok:true});
}
if(action==='status'){
const value=req.body?.status;
if(!STATUS.has(value))return json(res,400,{error:'Invalid status'});
const {error}=await db.from('fr_statuses').upsert({user_id:user.id,founder_id:founder,status:value,updated_at:new Date().toISOString()},{onConflict:'user_id,founder_id'});
if(error)return json(res,500,{error:'Could not update status'});
await db.from('fr_events').insert({user_id:user.id,founder_id:founder,type:'status',detail:'Set status to '+value});
return json(res,200,{ok:true});
}
return json(res,400,{error:'Unknown operation'});
}catch(_){return json(res,500,{error:'Unexpected server error'})}
};