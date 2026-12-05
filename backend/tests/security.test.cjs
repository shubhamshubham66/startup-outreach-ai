const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {normalizeEmail,validEmail,validFounderId,validDraft,hashOtp,safeEqual}=require('../src/security.cjs');
process.env.JWT_SECRET='test-only-secret-value-longer-than-32-characters';
test('normalizes and validates email',()=>{assert.equal(normalizeEmail('  ME@Example.com '),'me@example.com');assert.equal(validEmail('me@example.com'),true);assert.equal(validEmail('invalid'),false)});
test('validates source record and draft boundaries',()=>{assert.ok(validFounderId('razorpay-harshil'));assert.ok(!validFounderId('../etc'));assert.ok(validDraft({subject:'Hi',body:'Hello'}));assert.ok(!validDraft({subject:' ',body:'Hello'}))});
test('OTP digests can be compared without plain codes',()=>{assert.ok(safeEqual(hashOtp('123456'),hashOtp('123456')));assert.ok(!safeEqual(hashOtp('123456'),hashOtp('123457')))});
test('test endpoint uses only verified account recipient and saved DB draft',()=>{const s=fs.readFileSync('src/server.cjs','utf8');assert.match(s,/sendProvider\(req\.user\.email/);assert.match(s,/select subject,body from outreach_drafts/);assert.match(s,/pg_advisory_xact_lock/);assert.doesNotMatch(s,/req\.body\.to/);assert.doesNotMatch(s,/req\.body\.email/)});
test('schema includes unique per-founder user drafts and event history',()=>{const s=fs.readFileSync('migrations/001_schema.sql','utf8');assert.match(s,/primary key\(user_id,founder_id\)/);assert.match(s,/self_test_attempts/);assert.match(s,/outreach_events/)});
