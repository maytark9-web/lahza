import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const ACC='1deda2e28b5b877db23da901316967cb', PROJ='lahza';
const TOKEN=(await readFile('/home/sandbox/.vault/cloudflare-api-token-677521/password','utf8')).trim();
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.mp4':'video/mp4','.webp':'image/webp','.txt':'text/plain'};
async function walk(d,b=d,o=[]){for(const e of await readdir(d)){const p=join(d,e);const s=await stat(p);if(s.isDirectory())await walk(p,b,o);else o.push(relative(b,p));}return o;}
const files=await walk('dist');
const manifest={};const parts=[];
for(const f of files){
  const buf=await readFile(join('dist',f));
  const h=createHash('sha256').update(buf).digest('hex').slice(0,32);
  manifest['/'+f.split('\\').join('/')]=h;
  const ext=f.slice(f.lastIndexOf('.'));
  parts.push({h,buf,mime:MIME[ext]||'application/octet-stream'});
}
const fd=new FormData();
fd.append('manifest',JSON.stringify(manifest));
for(const p of parts) fd.append(p.h,new Blob([p.buf],{type:p.mime}),p.h);
const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/pages/projects/${PROJ}/deployments`,{method:'POST',headers:{Authorization:`Bearer ${TOKEN}`},body:fd});
const j=await r.json();
console.log(JSON.stringify(j.success?{url:j.result.url,alias:j.result.aliases?.[0],files:files.length}:j.errors));
