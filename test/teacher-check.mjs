import { readFile } from 'node:fs/promises';
const TOK = (await readFile('/home/sandbox/.vault/cloudflare-api-token-d1-kv-pages-edit-97cd2c/password', 'utf8')).trim();
const ACC = '1deda2e28b5b877db23da901316967cb';
const DB = '4a5be084-ac25-472d-8857-0ca9ffa2c984';
const q = async (sql, params = []) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j.result[0];
};
const users = (await q("SELECT id,handle,name,bm,phone,teacher,length(av) AS avlen,length(pass) AS plen FROM users WHERE handle='islamroshdy3'")).results;
const ids = (await q("SELECT ident,kind,uid FROM identifiers WHERE uid=(SELECT id FROM users WHERE handle='islamroshdy3')")).results;
const clash = (await q("SELECT handle FROM users WHERE phone='01140926549'")).results;
console.log(JSON.stringify({ users, ids, clash }, null, 1));
