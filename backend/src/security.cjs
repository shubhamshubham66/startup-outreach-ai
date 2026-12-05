'use strict';const jwt=require('jsonwebtoken'),crypto=require('node:crypto');
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function normalizeEmail(v){return String(v||'').trim().toLowerCase()}
function validEmail(v){return typeof v==='string'&&v.length<=254&&EMAIL.test(v)}
function validFounderId(v){return typeof v==='string'&&/^[a-z0-9-]{3,80}$/.test(v)}
function validDraft(d){return d&&typeof d==='object'&&typeof d.subject==='string'&&d.subject.trim().length>0&&d.subject.length<=180&&typeof d.body==='string'&&d.body.trim().length>0&&d.body.length<=10000}
function sign(user){if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw Error('JWT_SECRET must be at least 32 chars');return jwt.sign({sub:String(user.id)},process.env.JWT_SECRET,{expiresIn:'2h',issuer:'founderreach',audience:'founderreach-frontend'})}
function verify(token){return jwt.verify(token,process.env.JWT_SECRET,{issuer:'founderreach',audience:'founderreach-frontend',algorithms:['HS256']})}
function hashOtp(code){return crypto.createHmac('sha256',process.env.JWT_SECRET).update(String(code)).digest('hex')}
function safeEqual(a,b){const x=Buffer.from(a||'','hex'),y=Buffer.from(b||'','hex');return x.length===y.length&&crypto.timingSafeEqual(x,y)}
module.exports={normalizeEmail,validEmail,validFounderId,validDraft,sign,verify,hashOtp,safeEqual};