'use strict';
const {authenticate}=require('./_lib/auth.cjs');
const {json,safeOrigin}=require('./_lib/security.cjs');
module.exports=async(req,res)=>{
if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
if(!safeOrigin(req))return json(res,403,{error:'Invalid origin'});
try{
const a=await authenticate(req);if(a.error)return json(res,a.status,{error:a.error});
const {db,user}=a;
if(!process.env.RESEND_API_KEY||!process.env.TEST_EMAIL_FROM)return json(res,503,{error:'Email provider not configured'});
if(!user.email||!user.email_confirmed_at)return json(res,403,{error:'Your account email must be verified'});
const founder=String(req.body?.founderId||'');
if(!/^[a-z0-9-]{3,80}$/.test(founder))return json(res,400,{error:'Invalid founder ID'});
// Recipient, subject, and body are intentionally NOT taken from the POST request.
const {data:draft,error}=await db.from('fr_drafts').select('subject,body').eq('user_id',user.id).eq('founder_id',founder).maybeSingle();
if(error)return json(res,500,{error:'Database read failed'});
if(!draft)return json(res,404,{error:'Save a cloud draft before test sending'});
const {data:reservation,error:quotaError}=await db.rpc('fr_reserve_self_test',{p_user:user.id,p_founder:founder,p_email:user.email});
if(quotaError)return json(res,429,{error:'Self-test limit reached (3 attempts per 24 hours)'}); 
const patch=async(outcome,id)=>{await db.from('fr_self_tests').update({outcome,provider_message_id:id||null}).eq('id',reservation).eq('user_id',user.id)};
let response;
try{response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{'Authorization':'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'fr-'+reservation},body:JSON.stringify({from:process.env.TEST_EMAIL_FROM,to:[user.email],subject:'[FounderReach TEST] '+draft.subject.slice(0,150),text:draft.body}),signal:AbortSignal.timeout(8000)})}
catch(_){await patch('failed');return json(res,502,{error:'Email provider could not be reached'})}
const data=await response.json().catch(()=>({}));
if(!response.ok||!data.id){await patch('failed');return json(res,502,{error:'Email provider rejected the test request'})}
await patch('accepted',data.id);
await db.from('fr_statuses').upsert({user_id:user.id,founder_id:founder,status:'test-sent',updated_at:new Date().toISOString()},{onConflict:'user_id,founder_id'});
await db.from('fr_events').insert({user_id:user.id,founder_id:founder,type:'test-accepted',detail:'Self-only test accepted by email provider; delivery not verified'});
return json(res,200,{ok:true,result:'accepted',recipient:user.email,deliveryVerified:false});
}catch(_){return json(res,500,{error:'Unexpected server error'})}
};