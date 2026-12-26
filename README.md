# لحظة — منصة فيديو قصير

منصة فيديوهات قصيرة على Cloudflare Pages + Functions، بالعربي RTL، مبنية للموبايل.

## اللي بتعمله

- فيد رأسي ملء الشاشة، سحب فيديو واحد في المرة، بيلف لوحده.
- رفع فيديو من الموبايل مع كلام وهاشتاجات، وصورة مصغرة بتتاخد من الفيديو نفسه.
- إعجاب (وكمان دبل تاتش)، تعليقات، لينك مشاركة لكل فيديو.
- متابعة صانع، وفيد «متابَعين».
- بروفايل فيه الفيديوهات والأرقام.
- فيد «لك» بيرتب على حسب اللي اتفرجت عليه وكمّلته (`public/rank.js`).

## التركيب

```
src/worker.js      الراوتر (Pages advanced mode → dist/_worker.js)
src/api.js         كل /api/*
src/pages.js       تشغيل الفيديو (/media)، الصور (/poster)، صفحة المشاركة (/v/:id)
src/lib.js         KV، الجلسات، تخزين الفيديو على GitHub Releases
public/            الواجهة (HTML/CSS/JS بدون فريمورك)
public/rank.js     خوارزمية ترتيب «لك» (بتشتغل في المتصفح وفي الاختبارات)
build.mjs          بيبني dist/ بـ esbuild
push.mjs           نشر الملفات على GitHub بـ REST API
```

## التخزين

- **الميتاداتا والتفاعل**: Cloudflare KV (namespace `KV`).
- **ملفات الفيديو والصور**: GitHub Releases في نفس الريبو، بيتقدّموا من `/media/:id` و`/poster/:id` مع دعم Range.
  الطبقة كلها في `putAsset` / `dropRelease` في `src/lib.js` — تبديلها لـ R2 بيبقى في مكان واحد.

## متغيرات البيئة (Pages → Settings)

| الاسم | النوع | الوظيفة |
| --- | --- | --- |
| `SESSION_SECRET` | secret | توقيع كوكي الجلسة |
| `GH_TOKEN` | secret | توكن GitHub لرفع الفيديوهات على Releases |
| `GH_REPO` | plain | `maytark9-web/lahza` |

## التشغيل

```
npm install
npm run build      # dist/
npm run deploy     # build + wrangler pages deploy
```

## حدود معروفة

- أقصى حجم للفيديو ٤٠ ميجا، وأقصى طول دقيقتين.
- مفيش موديريشن محتوى في النسخة دي.
- KV مش بيقفل على العدّادات في نفس اللحظة (eventual consistency)؛ مقبول لحجم الاستخدام الحالي.
