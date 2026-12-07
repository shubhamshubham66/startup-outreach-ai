'use strict';
const db=require('./db.cjs');
const validUrl=s=>typeof s==='string'&&/^https:\/\/[^\s]+$/i.test(s)&&s.length<=600;
function normalize(row){
if(!row||typeof row!=='object')throw Error('Invalid founder');
const str=(k,max=180)=>typeof row[k]==='string'?row[k].trim().slice(0,max):'';
const id=str('id',110),company_slug=str('company_slug',90),name=str('name'),company=str('company'),industry=str('industry'),city=str('city'),role=str('role'),website=str('website',600),source=str('source',600),summary=str('summary',1500);
const source_type=str('source_type',30),checked=str('source_checked_on',10);
const topics=Array.isArray(row.topics)?row.topics.filter(x=>typeof x==='string'&&x.trim()).slice(0,12).map(x=>x.trim().slice(0,80)):[];
if(!/^[a-z0-9-]{2,110}$/.test(id)||!/^[a-z0-9-]{2,90}$/.test(company_slug)||![name,company,industry,role,summary].every(Boolean)||!validUrl(website)||!validUrl(source)||!['company','investor','accelerator','other'].includes(source_type)||!/^\d{4}-\d{2}-\d{2}$/.test(checked)||Number.isNaN(Date.parse(checked))||!topics.length)throw Error('Invalid catalog row: '+id);
if(row.email!==null&&row.email!==undefined&&row.email!=='')throw Error('Do not import founder emails without a dedicated documented verification process');
return {id,company_slug,name,company,industry,city,role,website,source,summary,topics,source_type,checked};
}
async function upsertRows(rows,client=db){
if(!Array.isArray(rows)||!rows.length||rows.length>2000)throw Error('Import requires 1–2000 rows');
const normalized=rows.map(normalize);const ids=new Set();for(const x of normalized){if(ids.has(x.id))throw Error('Duplicate ID: '+x.id);ids.add(x.id)}
let count=0;
for(const r of normalized){
await client.query(`INSERT INTO startups(slug,name,industry,city,website,summary,topics)
VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(slug) DO UPDATE SET name=$2,industry=$3,city=$4,website=$5,summary=$6,topics=$7,updated_at=now()`,
[r.company_slug,r.company,r.industry,r.city,r.website,r.summary,r.topics]);
await client.query(`INSERT INTO founders(id,startup_slug,name,role,source_url,source_type,source_checked_on,email,contact_status,is_demo)
VALUES($1,$2,$3,$4,$5,$6,$7,NULL,'not_available',false)
ON CONFLICT(id) DO UPDATE SET startup_slug=$2,name=$3,role=$4,source_url=$5,source_type=$6,source_checked_on=$7,updated_at=now()`,
[r.id,r.company_slug,r.name,r.role,r.source,r.source_type,r.checked]);
await client.query(`INSERT INTO founder_sources(founder_id,source_url,checked_on,source_type) VALUES($1,$2,$3,$4)
ON CONFLICT(founder_id,source_url) DO UPDATE SET checked_on=$3,source_type=$4`,[r.id,r.source,r.checked,r.source_type]);count++;
}
return count;
}
async function listFounders({q='',industry='',city='',limit=50,offset=0}={}){
const params=[q,industry,city,limit,offset];
const sql=`SELECT f.id,f.name,f.role,f.source_url AS source,f.source_type,
f.source_checked_on,f.contact_status,f.email,f.is_demo,
s.name AS company,s.slug AS company_slug,s.industry,s.city,s.website,s.summary,s.topics
FROM founders f JOIN startups s ON s.slug=f.startup_slug
WHERE f.is_demo=false AND ($1='' OR f.name ILIKE '%'||$1||'%' OR s.name ILIKE '%'||$1||'%' OR s.industry ILIKE '%'||$1||'%' OR EXISTS(SELECT 1 FROM unnest(s.topics) t WHERE t ILIKE '%'||$1||'%'))
AND ($2='' OR s.industry=$2) AND ($3='' OR s.city=$3)
ORDER BY s.name,f.name LIMIT $4 OFFSET $5`;
const [rows,total]=await Promise.all([db.query(sql,params),db.query(`SELECT count(*)::int AS count FROM founders f JOIN startups s ON s.slug=f.startup_slug WHERE f.is_demo=false AND ($1='' OR f.name ILIKE '%'||$1||'%' OR s.name ILIKE '%'||$1||'%' OR s.industry ILIKE '%'||$1||'%' OR EXISTS(SELECT 1 FROM unnest(s.topics) t WHERE t ILIKE '%'||$1||'%')) AND ($2='' OR s.industry=$2) AND ($3='' OR s.city=$3)`,params.slice(0,3))]);return {founders:rows.rows,total:total.rows[0].count};
}
module.exports={normalize,upsertRows,listFounders};
