# مواقع المنافذ

تطبيق إدارة عربي RTL للمنافذ للأدمنز فقط، مبني بـ Vite وReact وTypeScript وFirebase/Firestore.

## التشغيل المحلي

```bash
cd app
npm install
npm run dev
```

الوضع التجريبي مفعل افتراضياً عبر `app/.env.local` الفارغ. حساب التجربة:

- الموبايل: `01000000000`
- كلمة المرور: `MisrDemo2026!`

بيانات التجربة محفوظة في `localStorage`.

عند فتح الموقع لأول مرة تظهر دعوة لتثبيته. اضغط «تثبيت» ثم وافق على نافذة المتصفح؛ لا تسمح المتصفحات بالتثبيت الإجباري دون موافقة المستخدم. على iPhone/iPad افتح الموقع في Safari ثم المشاركة ← «إضافة إلى الشاشة الرئيسية». يلزم فتح الموقع عبر HTTPS (أو localhost للتجربة).

## Firebase والإنتاج

أنشئ مشروع Firebase جديداً وفعّل Authentication (البريد/كلمة المرور) وFirestore. املأ إعدادات Firebase في `app/.env.local`، ثم احذف أو فرغ ملف `.env.local` قبل build النشر عند الحاجة.

```bash
cd app
npx tsc -b
npx vitest run
npx oxlint src
npm run build
npx firebase-tools@latest deploy --only hosting,firestore:rules --project <اسم-المشروع-الجديد>
```
