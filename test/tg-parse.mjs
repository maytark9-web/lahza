const r = await fetch('https://t.me/s/saydkhairy', { headers: { 'User-Agent': 'Mozilla/5.0' } });
const html = await r.text();
const blocks = html.split('tgme_widget_message_wrap').slice(1);
for (const b of blocks.slice(-3)) {
  const idm = /data-post="saydkhairy\/(\d+)"/.exec(b);
  const ph = /background-image:url\('([^']+)'\)/.exec(b);
  const tm = /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(b);
  console.log(JSON.stringify({
    id: idm && idm[1],
    img: ph && ph[1].slice(0, 70),
    textMatch: !!tm,
    text: tm ? tm[1].replace(/<[^>]+>/g, '').slice(0, 80) : null,
  }));
}
