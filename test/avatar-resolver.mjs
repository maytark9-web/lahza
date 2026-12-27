// Runs the shipped resolver straight out of public/app.js (no browser needed).
import { readFile } from 'node:fs/promises';
const src = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const start = src.indexOf('const NAMES_F');
const end = src.indexOf('function avBadge');
const code = src.slice(start, end);
const fn = new Function(code + '\nreturn { defaultSex, face };')();
const cases = {
  'مريم': 'f', 'فاطمة': 'f', 'سارة': 'f', 'نورهان': 'f', 'منى': 'f', 'هدى': 'f', 'ملك': 'f',
  'محمد': 'm', 'أحمد': 'm', 'كريم': 'm', 'يوسف': 'm', 'عبد الرحمن': 'm', 'زياد': 'm',
  'قهوة لافر': 'n', 'sea2078': 'n', 'Test User': 'n', 'طارق': 'm', 'إبراهيم': 'm',
};
let bad = 0;
for (const [name, want] of Object.entries(cases)) {
  const got = fn.defaultSex(name, '');
  const mark = got === want ? 'ok ' : 'BAD';
  if (got !== want) bad++;
  console.log(mark, name, '->', got, '(want', want + ')', fn.face(name, '').match(/av-\w\.jpg/)[0]);
}
// handle-based fallback
const byHandle = fn.defaultSex('', 'mariam_x');
console.log('handle mariam_x ->', byHandle, byHandle === 'f' ? 'ok' : 'BAD');
if (byHandle !== 'f') bad++;
console.log(bad === 0 ? 'PASS: all names resolved as expected' : `FAILS: ${bad}`);
