const fs=require('node:fs'),path=require('node:path');
const out=path.resolve('dist');fs.mkdirSync(out,{recursive:true});
const assets=fs.readdirSync('.').filter(f=>/\.(html|css|js)$/.test(f)&&fs.statSync(f).isFile());
assets.push('real-founders.json');
for(const f of assets)fs.copyFileSync(f,path.join(out,f));
const base=String(process.env.API_BASE_URL||'').replace(/\/$/,'');
if(base&&!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base))throw Error('API_BASE_URL must be an HTTPS origin, no path');
fs.writeFileSync(path.join(out,'app-config.js'),"window.FOUNDERREACH_API_BASE="+JSON.stringify(base)+";\n");
console.log('Static assets prepared:',assets.length,'API origin:',base?'configured':'missing');