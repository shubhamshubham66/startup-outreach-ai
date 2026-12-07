'use strict';
const express=require('express'),cors=require('cors'),bcrypt=require('bcryptjs'),db=require('./db.cjs');
const {normalizeEmail,validEmail,validFounderId,validDraft,sign,verify,hashOtp,safeEqual}=require('./security.cjs');
const crypto=require('node:crypto');
const app=express();app.disable('x-powered-by');app.set('trust proxy',1);
const origin=process.env.FRONTEND_ORIGIN;
if(!origin||!/^https:\/\//.test(origin))throw Error('FRONTEND_ORIGIN must be a single https URL');
app.use(cors({origin,methods:['GET','POST','OPTIONS'],allowedHeaders:['Content-Type','Authorization']}));
app.use(express.json({limit:'25kb'}));
app.use((req,res,next)=>{res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');next()});
const rate=new Map();
function throttle(req,res,next){const key=req.ip+':'+req.path;const now=Date.now();const item=rate.get(key);const current=!item||now-item.start>60000?{start:now,count:0}:item;current.count++;rate.set(key,current);if(current.count>12)return res.status(429).json({error:'Too many requests; retry later'});next()}
app.use('/api/auth',throttle);app.use('/api/test-email',throttle);
function fail(res,code,msg){return res.status(code).json({error:msg})}
async function auth(req,res,next){const match=/^Bearer (\S+)$/.exec(req.headers.authorization||'');if(!match)return fail(res,401,'Sign in required');try{const payload=verify(match[1]);const {rows}=await db.query('select id,email,verified from users where id=$1',[payload.sub]);if(!rows[0]||!rows[0].verified)return fail(res,401,'Verified account required');req.user=rows[0];next()}catch{return fail(res,401,'Invalid or expired session')}}
async function sendProvider(to,subject,body,key){
if(process.env.BREVO_API_KEY&&process.env.BREVO_SENDER_EMAIL){
if(!process.env.BREVO_API_KEY.startsWith('xkeysib-'))throw Error('Brevo REST API key required (not an SMTP key)');
const senderEmail=process.env.BREVO_SENDER_EMAIL;
if(!validEmail(senderEmail))throw Error('Brevo sender email invalid');
const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'Content-Type':'application/json','accept':'application/json'},
body:JSON.stringify({sender:{email:senderEmail,name:process.env.BREVO_SENDER_NAME||'REACH'},to:[{email:to}],subject,textContent:body}),signal:AbortSignal.timeout(8000)});
const data=await response.json().catch(()=>({}));if(!response.ok||!data.messageId)throw Error('Brevo rejected email');return data.messageId;
}
if(!process.env.RESEND_API_KEY||!process.env.TEST_EMAIL_FROM)throw Error('Email provider missing');
const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{'Authorization':'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:process.env.TEST_EMAIL_FROM,to:[to],subject,text:body}),signal:AbortSignal.timeout(8000)});
const data=await response.json().catch(()=>({}));if(!response.ok||!data.id)throw Error('Email provider rejected request');return data.id;
}
function emailReady(){return !!((process.env.BREVO_API_KEY?.startsWith('xkeysib-')&&process.env.BREVO_SENDER_EMAIL)||(process.env.RESEND_API_KEY&&process.env.TEST_EMAIL_FROM))}
app.get('/api/founders',async(req,res)=>{
const q=typeof req.query.q==='string'?req.query.q.trim().slice(0,90):'';
const industry=typeof req.query.industry==='string'?req.query.industry.trim().slice(0,80):'';
const city=typeof req.query.city==='string'?req.query.city.trim().slice(0,80):'';
const limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||50));
const offset=Math.min(10000,Math.max(0,Number.parseInt(req.query.offset,10)||0));
try{const result=await catalog.listFounders({q,industry,city,limit,offset});res.json({...result,limit,offset,source:'postgresql',note:'Historical founder/company affiliations, not verified job openings or contact emails.'})}catch{fail(res,503,'Founder catalog unavailable')}
});
app.get('/api/founders/:id',async(req,res)=>{
if(!validFounderId(req.params.id))return fail(res,400,'Invalid ID');
try{const {rows}=await db.query(`SELECT f.id,f.name,f.role,f.source_url AS source,f.source_type,f.source_checked_on,f.contact_status,f.email,s.name AS company,s.slug AS company_slug,s.industry,s.city,s.website,s.summary,s.topics FROM founders f JOIN startups s ON s.slug=f.startup_slug WHERE f.id=$1 AND f.is_demo=false`,[req.params.id]);if(!rows[0])return fail(res,404,'Founder not found');res.json({founder:rows[0]})}catch{fail(res,503,'Founder catalog unavailable')}
});
app.get('/api/startups',async(req,res)=>{
try{const {rows}=await db.query('SELECT slug,name,industry,city,website,summary,topics FROM startups ORDER BY name LIMIT 200');res.json({startups:rows})}catch{fail(res,503,'Startup directory unavailable')}
});
app.get('/api/health',async(req,res)=>{try{await db.query('select 1');res.json({ok:true,database:'connected',emailConfigured:emailReady()})}catch{fail(res,503,'Database unavailable')}});
app.post('/api/auth/signup/start',async(req,res)=>{
const email=normalizeEmail(req.body?.email),name=typeof req.body?.fullName==='string'?req.body.fullName.trim():'';
if(!validEmail(email)||name.length<2||name.length>120)return fail(res,400,'Enter your full name and valid email');
if(!emailReady())return fail(res,503,'Verification mail service not configured');
try{const existing=await db.query('select verified from users where email=$1',[email]);if(existing.rows[0]?.verified)return fail(res,409,'Account already exists. Please sign in.');
const code=String(crypto.randomInt(100000,1000000));
const q=await db.query("insert into signup_challenges(email,full_name,code_hash,expires_at) values($1,$2,$3,now()+interval '10 minutes') on conflict(email) do update set full_name=excluded.full_name,code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,ticket_hash=null,sent_at=now() where signup_challenges.sent_at<now()-interval '60 seconds' returning email",[email,name,hashOtp(email+':'+code)]);
if(!q.rows.length)return fail(res,429,'Wait 60 seconds before requesting another code');
await sendProvider(email,'REACH signup verification','Your verification code is '+code+'. Expires in 10 minutes.','signup-'+crypto.randomUUID());return res.json({ok:true});
}catch{return fail(res,503,'Could not send verification email. Try again later.')}
});
app.post('/api/auth/signup/verify',async(req,res)=>{
const email=normalizeEmail(req.body?.email),code=String(req.body?.code||'');
if(!validEmail(email)||!/^[0-9]{6}$/.test(code))return fail(res,400,'Enter a valid six-digit code');
try{const q=await db.query("update signup_challenges set attempts=attempts+1 where email=$1 and expires_at>now() and attempts<5 and ticket_hash is null returning code_hash",[email]);if(!q.rows.length||!safeEqual(hashOtp(email+':'+code),q.rows[0].code_hash))return fail(res,400,'Code invalid or expired');
const ticket=crypto.randomBytes(32).toString('hex');const result=await db.query("update signup_challenges set ticket_hash=$2,expires_at=now()+interval '10 minutes' where email=$1 and code_hash=$3 and ticket_hash is null and expires_at>now() returning email",[email,hashOtp(ticket),q.rows[0].code_hash]);if(!result.rows.length)return fail(res,400,'Request a new code');return res.json({ticket});
}catch{return fail(res,500,'Verification failed')}
});
app.post('/api/auth/signup/complete',async(req,res)=>{
const email=normalizeEmail(req.body?.email),{ticket,password,confirmPassword}=req.body||{};
if(!validEmail(email)||typeof ticket!=='string'||!/^[a-f0-9]{64}$/.test(ticket)||typeof password!=='string'||password.length<10||Buffer.byteLength(password)>72||password!==confirmPassword)return fail(res,400,'Passwords must match and contain 10–72 bytes');
let client;try{client=await db.connect();await client.query('begin');const q=await client.query('select full_name from signup_challenges where email=$1 and ticket_hash=$2 and expires_at>now() for update',[email,hashOtp(ticket)]);if(!q.rows.length){await client.query('rollback');return fail(res,400,'Verification expired. Start again.')}
const hash=await bcrypt.hash(password,12);const u=await client.query('insert into users(email,password_hash,verified,full_name) values($1,$2,true,$3) on conflict(email) do update set password_hash=excluded.password_hash,verified=true,full_name=excluded.full_name where users.verified=false returning id',[email,hash,q.rows[0].full_name]);if(!u.rows.length){await client.query('rollback');return fail(res,409,'Account already exists. Please sign in.')}
await client.query('delete from email_codes where user_id=$1',[u.rows[0].id]);await client.query('delete from signup_challenges where email=$1',[email]);await client.query('commit');return res.status(201).json({ok:true});
}catch{if(client)await client.query('rollback').catch(()=>{});return fail(res,500,'Account creation failed')}finally{if(client)client.release()}
});
app.post('/api/auth/register',async(req,res)=>{
const email=normalizeEmail(req.body?.email),password=req.body?.password;
if(!validEmail(email)||typeof password!=='string'||password.length<10||password.length>128)return fail(res,400,'Valid email and password (10–128 characters) required');
if(!emailReady())return fail(res,503,'Verification mail service not configured');
try{
const hash=await bcrypt.hash(password,12);
const {rows}=await db.query('insert into users(email,password_hash) values($1,$2) on conflict(email) do nothing returning id',[email,hash]);
if(!rows.length)return res.json({ok:true,message:'If eligible, a verification email will arrive.'});
const code=String(crypto.randomInt(100000,1000000));
await db.query("insert into email_codes(user_id,code_hash,expires_at) values($1,$2,now()+interval '10 minutes') on conflict(user_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,created_at=now()",[rows[0].id,hashOtp(code)]);
await sendProvider(email,'FounderReach verification code','Your FounderReach verification code is '+code+'. It expires in 10 minutes.','verify-'+rows[0].id);
return res.status(201).json({ok:true,message:'Check your email for a 6-digit verification code.'});
}catch{return fail(res,503,'Could not complete registration. Try again later')}
});
app.post('/api/auth/verify',async(req,res)=>{
const email=normalizeEmail(req.body?.email),code=String(req.body?.code||'');
if(!validEmail(email)||!/^[0-9]{6}$/.test(code))return fail(res,400,'Invalid verification request');
try{const q=await db.query('select u.id,e.code_hash,e.expires_at,e.attempts from users u join email_codes e on e.user_id=u.id where u.email=$1',[email]);const row=q.rows[0];
if(!row||row.attempts>=5||new Date(row.expires_at)<=new Date())return fail(res,400,'Code invalid or expired');
await db.query('update email_codes set attempts=attempts+1 where user_id=$1',[row.id]);
if(!safeEqual(hashOtp(code),row.code_hash))return fail(res,400,'Code invalid or expired');
await db.query('update users set verified=true where id=$1',[row.id]);await db.query('delete from email_codes where user_id=$1',[row.id]);return res.json({ok:true});
}catch{return fail(res,500,'Verification failed')}
});
app.post('/api/auth/login',async(req,res)=>{
const email=normalizeEmail(req.body?.email),password=req.body?.password;
if(!validEmail(email)||typeof password!=='string')return fail(res,400,'Invalid credentials');
try{const {rows}=await db.query('select id,email,password_hash,verified from users where email=$1',[email]);const row=rows[0];if(!row||!await bcrypt.compare(password,row.password_hash))return fail(res,401,'Invalid credentials');if(!row.verified)return fail(res,403,'Verify your email first');return res.json({token:sign(row),user:{email:row.email}})}catch{return fail(res,500,'Login unavailable')}
});
app.get('/api/me',auth,(req,res)=>res.json({user:{email:req.user.email}}));
app.get('/api/data',auth,async(req,res)=>{try{const id=req.user.id;const [p,d,s,e]=await Promise.all([
db.query('select data from user_profiles where user_id=$1',[id]),
db.query('select founder_id,subject,body,created_at,updated_at from outreach_drafts where user_id=$1 limit 100',[id]),
db.query('select founder_id,status from outreach_statuses where user_id=$1 limit 100',[id]),
db.query('select founder_id,type,detail,created_at from outreach_events where user_id=$1 order by created_at desc limit 100',[id])
]);res.json({profile:p.rows[0]?.data||null,drafts:d.rows,statuses:s.rows,events:e.rows,verifiedEmail:req.user.email})}catch{fail(res,500,'Could not load cloud data')}});
app.post('/api/data',auth,async(req,res)=>{const uid=req.user.id,action=req.body?.action,founder=req.body?.founderId;
try{
if(action==='profile'){const d=req.body?.data;if(!d||typeof d!=='object'||Array.isArray(d))return fail(res,400,'Invalid profile');const fields=['fullName','education','role','experience','location','skills','interests','bio'];const cleaned={};for(const f of fields)cleaned[f]=typeof d[f]==='string'?d[f].slice(0,f==='bio'?1500:500):'';await db.query('insert into user_profiles(user_id,data) values($1,$2) on conflict(user_id) do update set data=$2,updated_at=now()',[uid,JSON.stringify(cleaned)]);return res.json({ok:true})}
if(!validFounderId(founder))return fail(res,400,'Invalid founder');
if(action==='draft'||action==='status'){const known=await db.query('select 1 from founders where id=$1 and is_demo=false',[founder]);if(!known.rows.length)return fail(res,404,'Founder not found in real catalog')}
if(action==='draft'){const d=req.body?.data;if(!validDraft({...d,founderId:founder}))return fail(res,400,'Invalid draft');await db.query('insert into outreach_drafts(user_id,founder_id,subject,body) values($1,$2,$3,$4) on conflict(user_id,founder_id) do update set subject=$3,body=$4,updated_at=now()',[uid,founder,d.subject.trim(),d.body.trim()]);await db.query('insert into outreach_events(user_id,founder_id,type,detail) values($1,$2,$3,$4)',[uid,founder,'draft-saved','Saved draft']);return res.json({ok:true})}
if(action==='delete-draft'){await db.query('delete from outreach_drafts where user_id=$1 and founder_id=$2',[uid,founder]);return res.json({ok:true})}
if(action==='status'){const status=req.body?.status;if(!['draft','test-prepared','test-sent','archived'].includes(status))return fail(res,400,'Invalid status');await db.query('insert into outreach_statuses(user_id,founder_id,status) values($1,$2,$3) on conflict(user_id,founder_id) do update set status=$3,updated_at=now()',[uid,founder,status]);return res.json({ok:true})}
return fail(res,400,'Unknown action');
}catch{return fail(res,500,'Database operation failed')}
});
app.post('/api/test-email',auth,async(req,res)=>{
const founder=req.body?.founderId;if(!validFounderId(founder))return fail(res,400,'Invalid founder');
try{const found=await db.query('select 1 from founders where id=$1 and is_demo=false',[founder]);if(!found.rows.length)return fail(res,404,'Unknown founder record')}catch{return fail(res,503,'Catalog unavailable')}
if(!emailReady())return fail(res,503,'Email provider not configured');
const client=await db.connect();let reservation,draft;
try{await client.query('begin');
await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[String(req.user.id)]);
const count=await client.query("select count(*)::int as n from self_test_attempts where user_id=$1 and created_at>now()-interval '24 hours'",[req.user.id]);if(count.rows[0].n>=3){await client.query('rollback');return fail(res,429,'Self-test limit reached: 3 per 24h')}
const q=await client.query('select subject,body from outreach_drafts where user_id=$1 and founder_id=$2',[req.user.id,founder]);
if(!q.rows[0]){await client.query('rollback');return fail(res,404,'Sync your saved draft first')}
draft=q.rows[0];
const r=await client.query('insert into self_test_attempts(user_id,founder_id,to_email) values($1,$2,$3) returning id',[req.user.id,founder,req.user.email]);reservation=r.rows[0].id;await client.query('commit');
}catch{await client.query('rollback').catch(()=>{});return fail(res,500,'Could not reserve test attempt')}finally{client.release()}
try{const id=await sendProvider(req.user.email,'[FounderReach TEST] '+draft.subject.slice(0,150),draft.body,'founderreach-'+reservation);
await db.query("update self_test_attempts set status='accepted',provider_id=$1 where id=$2 and user_id=$3",[id,reservation,req.user.id]);
await db.query("insert into outreach_statuses(user_id,founder_id,status) values($1,$2,'test-sent') on conflict(user_id,founder_id) do update set status='test-sent',updated_at=now()",[req.user.id,founder]);
await db.query("insert into outreach_events(user_id,founder_id,type,detail) values($1,$2,'test-accepted','Provider accepted self-only test; delivery not verified')",[req.user.id,founder]);
return res.json({ok:true,result:'accepted',recipient:req.user.email,deliveryVerified:false});
}catch{await db.query("update self_test_attempts set status='failed' where id=$1 and user_id=$2",[reservation,req.user.id]).catch(()=>{});return fail(res,502,'Email provider could not accept test request')}
});
app.use((err,req,res,next)=>{if(err.type==='entity.too.large')return fail(res,413,'Payload too large');fail(res,400,'Invalid request')});
const port=Number(process.env.PORT||10000);
if(require.main===module)app.listen(port,'0.0.0.0',()=>console.log('FounderReach API listening'));
module.exports=app;
