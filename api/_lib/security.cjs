'use strict';
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function authorizedToken(req){const value=String(req.headers?.authorization||'');const match=/^Bearer ([A-Za-z0-9._~+\/-]+=*)$/i.exec(value);return match?match[1]:null}
function ensureSameEmail(target,verified){return emailPattern.test(String(verified||''))&&String(target||'').trim().toLowerCase()===String(verified).trim().toLowerCase()}
function validateDraft(value){return Boolean(value&&typeof value==='object'&&typeof value.founderId==='string'&&/^[a-z0-9-]{3,80}$/.test(value.founderId)&&typeof value.subject==='string'&&value.subject.trim().length>0&&value.subject.length<=180&&typeof value.body==='string'&&value.body.trim().length>0&&value.body.length<=10000)}
function safeOrigin(req){const host=String(req.headers?.host||'');const origin=String(req.headers?.origin||'');if(!origin)return true;try{return new URL(origin).host===host&&['https:','http:'].includes(new URL(origin).protocol)}catch{return false}}
function json(res,status,body){res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');return res.status(status).json(body)}
module.exports={authorizedToken,ensureSameEmail,validateDraft,safeOrigin,json};
