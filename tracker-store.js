(function(global){
'use strict';
const KEYS={drafts:'founderreach.drafts.v1',statuses:'founderreach.statuses.v1',activity:'founderreach.activity.v1',profile:'founderreach.profile.v1'};
const validStatuses=['draft','test-prepared','test-sent','archived'];
function read(key,fallback){try{const raw=localStorage.getItem(key);if(!raw)return fallback;const value=JSON.parse(raw);return value===null?fallback:value}catch(_){return fallback}}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true}catch(_){return false}}
function statuses(){const v=read(KEYS.statuses,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}
function activities(){const v=read(KEYS.activity,[]);return Array.isArray(v)?v.filter(x=>x&&typeof x==='object').slice(0,200):[]}
function events(){return activities()}
function log(founderId,type,detail){const a=activities();a.unshift({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,9),founderId:String(founderId||''),type:String(type||''),detail:String(detail||'').slice(0,200),at:new Date().toISOString()});return save(KEYS.activity,a.slice(0,200))}
function getStatus(founderId){const s=statuses()[founderId];return validStatuses.includes(s)?s:'draft'}
function setStatus(founderId,status,detail){if(!validStatuses.includes(status))return false;const map=statuses();const previous=getStatus(founderId);map[founderId]=status;if(!save(KEYS.statuses,map))return false;if(previous!==status)log(founderId,'status',detail||('Status changed to '+status));return true}
function clearHistory(){return save(KEYS.activity,[])}
function drafts(){const d=read(KEYS.drafts,{});return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}
function profile(){const p=read(KEYS.profile,null);return p&&typeof p==='object'&&!Array.isArray(p)?p:null}
global.FounderTracker={KEYS,read,save,log,events,setStatus,getStatus,clearHistory,drafts,profile,validStatuses};
})(window);