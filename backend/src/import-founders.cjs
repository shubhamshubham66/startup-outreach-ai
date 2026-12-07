'use strict';
const fs=require('node:fs'),path=require('node:path'),db=require('./db.cjs'),{upsertRows}=require('./catalog.cjs');
// RFC4180-style quoted fields; supports embedded commas, escaped quotes and newlines.
function parseCsv(raw){
const rows=[];let row=[],cell='',quoted=false;
for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'&&raw[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}
else if(c==='"'){if(cell)throw Error('Unexpected quote');quoted=true}
else if(c===','){row.push(cell);cell=''}
else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell=''}
else cell+=c}
if(quoted)throw Error('Unclosed CSV quoted field');
if(cell||row.length){row.push(cell.replace(/\r$/,''));rows.push(row)}
const nonempty=rows.filter(r=>r.some(x=>x.trim()));if(nonempty.length<2)throw Error('CSV requires headers and at least one founder');
const headers=nonempty.shift().map(h=>h.trim().replace(/^\uFEFF/,''));
const required=['id','name','role','company','company_slug','industry','city','website','summary','topics','source','source_type','source_checked_on'];
for(const h of required)if(!headers.includes(h))throw Error('Missing CSV column: '+h);
if(headers.includes('email'))throw Error('Email import disabled; do not upload guessed founder addresses');
return nonempty.map((values,i)=>{if(values.length!==headers.length)throw Error('CSV row '+(i+2)+' has mismatched columns');
const obj=Object.fromEntries(headers.map((h,j)=>[h,values[j]]));obj.topics=obj.topics.split(';').map(x=>x.trim()).filter(Boolean);obj.email=null;return obj});
}
if(require.main===module){(async()=>{const file=process.argv[2];if(!file)throw Error('Usage: npm run import:founders -- /path/to/approved.csv');
const rows=parseCsv(fs.readFileSync(path.resolve(file),'utf8'));const client=await db.connect();
try{await client.query('BEGIN');const count=await upsertRows(rows,client);await client.query('COMMIT');console.log('Source-backed founder rows imported:',count)}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.end())}
module.exports={parseCsv};
