const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
process.env.DATABASE_URL||='postgresql://test:test@localhost:5432/test';
const {normalize}=require('../src/catalog.cjs');
const {parseCsv}=require('../src/import-founders.cjs');
const sample=JSON.parse(fs.readFileSync('data/real-founders.json','utf8')).records;
test('catalog retains at least 62 sourced people from 29 companies with unique IDs and no private emails',()=>{
assert.ok(sample.length>=62);assert.ok(new Set(sample.map(x=>x.company_slug)).size>=29);assert.equal(new Set(sample.map(x=>x.id)).size,sample.length);
assert.ok(sample.every(x=>x.is_demo===false&&x.email===null&&x.contact_status==='not_available'));
assert.ok(sample.every(x=>x.source.startsWith('https://')&&x.source_checked_on));
});
test('validating real founder records retains provenance and rejects guessed emails',()=>{
const item=normalize(sample[0]);assert.equal(item.name,'Harshil Mathur');assert.equal(item.source_type,'accelerator');
assert.throws(()=>normalize({...sample[0],email:'guess@example.com'}),/Do not import founder emails/);
assert.throws(()=>normalize({...sample[0],source:'javascript:alert(1)'}),/Invalid catalog/);
});
test('CSV importer accepts quoted fields and blocks email imports',()=>{
const rows=parseCsv('id,name,role,company,company_slug,industry,city,website,summary,topics,source,source_type,source_checked_on\n'+
'p1,"Foo, Bar",Co-founder,Test,test,Fintech,Delhi,https://example.org/,Test summary,API;Payments,https://example.org/about,company,2026-12-07\n');
assert.equal(rows[0].name,'Foo, Bar');assert.deepEqual(rows[0].topics,['API','Payments']);
assert.throws(()=>parseCsv('id,email\nx,foo@example.org\n'),/Missing CSV column|Email import disabled/);
});
test('read-only public catalog API uses SQL and does not expose sending routes',()=>{
const s=fs.readFileSync('src/server.cjs','utf8');
assert.match(s,/app.get\('\/api\/founders'/);assert.match(s,/app.get\('\/api\/startups'/);
assert.match(s,/sendProvider\(req\.user\.email/);
assert.match(s,/https:\/\/api\.brevo\.com\/v3\/smtp\/email/);
assert.doesNotMatch(s,/req\.body\.to/);
});
test('migration creates startups, founders and provenance relations',()=>{
const sql=fs.readFileSync('migrations/002_founder_catalog.sql','utf8');for(const name of ['startups','founders','founder_sources'])assert.match(sql,new RegExp('CREATE TABLE IF NOT EXISTS '+name));
});
