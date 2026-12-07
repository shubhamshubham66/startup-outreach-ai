'use strict';
const fs=require('node:fs'),path=require('node:path'),db=require('./db.cjs');
(async()=>{
const dir=path.join(__dirname,'../migrations');
for(const file of fs.readdirSync(dir).filter(f=>/^\d+_.*\.sql$/.test(f)).sort()){
await db.query(fs.readFileSync(path.join(dir,file),'utf8'));
console.log('Migration applied:',file);
}
const seedPath=path.join(__dirname,'../data/real-founders.json');
if(fs.existsSync(seedPath)){const {upsertRows}=require('./catalog.cjs');const rows=JSON.parse(fs.readFileSync(seedPath,'utf8')).records;const n=await upsertRows(rows);console.log('Source-backed founders upserted:',n)}
else console.warn('Founder seed file not found; run npm run seed after database migrations.');
await db.end();
})().catch(async e=>{console.error(e.message);await db.end();process.exit(1)});
