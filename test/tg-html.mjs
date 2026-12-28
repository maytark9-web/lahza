const r = await fetch('https://t.me/s/saydkhairy', { headers: { 'User-Agent': 'Mozilla/5.0' } });
const html = await r.text();
const blocks = html.split('tgme_widget_message_wrap').slice(1);
console.log('blocks', blocks.length);
const b = blocks[blocks.length - 1];
const i = b.indexOf('tgme_widget_message_text');
console.log('text idx', i);
if (i > 0) console.log(b.slice(i - 120, i + 500));
else console.log(b.slice(0, 600));
