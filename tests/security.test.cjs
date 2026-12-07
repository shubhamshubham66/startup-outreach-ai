const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('frontend and backend entrypoints exist',()=>{for(const f of ['index.html','reach.css','reach.js','reach-demo-data.js','auth.html','backend/src/server.cjs','backend/migrations/001_schema.sql'])assert.ok(fs.existsSync(f),f)});
test('seed includes 28 fictional founders, 24 drafts, 12 bookmarks, 35 events',()=>{const context={window:{},Date};vm.runInNewContext(fs.readFileSync('reach-demo-data.js','utf8'),context);const d=context.window.REACH_DEMO_DATA;assert.equal(d.founders.length,28);assert.equal(Object.keys(d.drafts).length,24);assert.equal(d.bookmarks.length,12);assert.equal(d.activities.length,35);assert.ok(d.founders.every(f=>f.demo===true))});
test('landing contains complete accessible workspace sections and uploaded REACH logo',()=>{const page=fs.readFileSync('index.html','utf8');for(const p of ['overview','profile','founders','composer','tracker'])assert.match(page,new RegExp('id="view-'+p+'"'));assert.match(page,/data:image\/webp;base64,UklGR/);assert.doesNotMatch(page,/script defer src="reach-demo-data\.js"/);assert.match(fs.readFileSync('reach.js','utf8'),/real-founders\.json/);assert.match(page,/reach\.js/)});
test('static build uses only public API origin',()=>{const s=fs.readFileSync('scripts/build.cjs','utf8');assert.match(s,/API_BASE_URL/);assert.doesNotMatch(s,/JWT_SECRET|DATABASE_URL|RESEND_API_KEY/)});
test('Vercel is configured for static site only',()=>{const v=JSON.parse(fs.readFileSync('vercel.json','utf8'));assert.equal(v.outputDirectory,'dist');assert.equal(v.functions,undefined)});

test('REACH has navigable About, Reviews and a dark contact footer',()=>{const page=fs.readFileSync('index.html','utf8');for(const route of ['about','reviews']){assert.match(page,new RegExp('id="view-'+route+'"'));assert.match(page,new RegExp('data-route="'+route+'"'))}assert.match(page,/class="site-footer"/);assert.match(page,/github\.com\/shubhamshubham66/);assert.match(page,/mailto:/);assert.match(page,/id="review-form"/)});
test('local review page can save and render user feedback',()=>{const code=fs.readFileSync('reach.js','utf8');assert.match(code,/function renderReviews/);assert.match(code,/review-form/);assert.match(code,/escape\(r\.text\)/);assert.match(code,/reviews:\s*|state\.reviews/)});

test('real founder snapshot is public, sourced, and contains no invented email',()=>{
const data=JSON.parse(fs.readFileSync('real-founders.json','utf8'));assert.equal(data.records.length,31);
assert.equal(new Set(data.records.map(x=>x.company_slug)).size,14);
for(const f of data.records){assert.equal(f.is_demo,false);assert.equal(f.email,null);assert.ok(f.source.startsWith('https://'));assert.ok(f.source_checked_on)}
});
test('frontend loads PostgreSQL API first then reviewed static snapshot',()=>{
const src=fs.readFileSync('reach.js','utf8');
assert.match(src,/\/api\/founders\?limit=100/);assert.match(src,/real-founders\.json/);
assert.match(src,/reach\.workspace\.real\.v1/);assert.match(src,/Source ↗/);assert.match(src,/recipient-source/);
});
test('build copies source-backed static snapshot',()=>{
const code=fs.readFileSync('scripts/build.cjs','utf8');assert.match(code,/assets\.push\('real-founders\.json'\)/);
});
