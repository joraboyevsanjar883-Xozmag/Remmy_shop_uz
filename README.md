# Remmy Shop — Telegram Mini App

Telegram ichida ishlaydigan bolalar kiyimlari do‘koni. Mijozlar katalogni ko‘radi, rang va o‘lchamni tanlaydi, savatga qo‘shadi va buyurtma beradi. Admin panel mahsulotlar, buyurtmalar, mijozlar va sozlamalarni boshqaradi.

## Loyihada

- `index.html` — mijozlar uchun Mini App.
- `admin.html` — do‘kon boshqaruv paneli.
- `config.js` — do‘kon nomi va ochiq Supabase loyiha sozlamalari.
- `supabase/schema.sql` — yangi Supabase loyiha uchun jadvallar, RLS qoidalari va saqlash siyosatlari.
- `supabase/functions/` — Telegram bot webhook’i, buyurtmalar, mijoz profili, admin amallari.

## O‘rnatish

1. Supabase’da alohida loyiha yarating va `supabase/schema.sql` faylini SQL Editor’da ishga tushiring.
2. `config.js` ichiga Project URL va publishable/anon kalitini kiriting. `service_role` yoki `secret` kalitni hech qachon frontendga qo‘ymang.
3. Supabase Function Secrets’da `TELEGRAM_BOT_TOKEN`, `WEBAPP_URL`, `WEBHOOK_SECRET`, `SHOP_NAME` va `ADMIN_CHAT_ID` sozlang. Maxfiy qiymatlarni repozitoriyaga qo‘shmang.
4. Supabase CLI bilan loyihani ulang va funksiyalarni deploy qiling:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase functions deploy create-order --no-verify-jwt
   npx supabase functions deploy my-orders --no-verify-jwt
   npx supabase functions deploy order-status --no-verify-jwt
   npx supabase functions deploy bot-webhook --no-verify-jwt
   npx supabase functions deploy profile --no-verify-jwt
   npx supabase functions deploy broadcast --no-verify-jwt
   ```

   `bot-webhook` JWT tekshiruvi o‘chirilgan bo‘lishi kerak, chunki Telegram secret header’i funksiya ichida tekshiriladi.
5. Telegram’da [@BotFather](https://t.me/BotFather) orqali bot yarating (`/newbot`). Webhook’ni ulash uchun brauzerda shu manzilni oching (`WEBHOOK_SECRET` faqat lotin harflari, raqam, `_` va `-` dan iborat bo‘lsin):

   ```text
   https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://<PROJECT_REF>.supabase.co/functions/v1/bot-webhook&secret_token=<WEBHOOK_SECRET>
   ```

   So‘ng botga (yoki bot qo‘shilgan guruhda) `/id` yozing va chiqqan raqamni `ADMIN_CHAT_ID` qilib saqlang. Pastdagi «Do‘kon» tugmasi ro‘yxatdan o‘tgan mijozga avtomatik qo‘yiladi.
6. Supabase → Authentication → URL Configuration bo‘limida Site URL’ga admin panel manzilini (`…/admin.html`) yozing, aks holda parolni tiklash havolasi ishlamaydi.
7. GitHub Pages’ni `main` branch’ning root papkasidan yoqing. Admin panel `admin.html` manzilida ochiladi.
8. Supabase Auth’da admin foydalanuvchisi yarating va uning user ID’sini `public.admins` jadvaliga faqat SQL Editor orqali qo‘shing.

Baza ilgari o‘rnatilgan bo‘lsa, `schema.sql` o‘rniga `supabase/migrations/` ichidan hali ishlatilmagan fayllarni tartib bilan ishga tushiring (oxirgisi `011_order_item_photo.sql`).

## Mahsulotlarni kiritish

Admin panel → **Mahsulotlar** bo‘limida mahsulot rasmlari, narx va qoldiqni kiriting. Standart o‘lchamlar (kiyim: 0-3 oydan 13-14 yoshgacha, oyoq kiyim: 18–36) tugmani bosish bilan qo‘shiladi. O‘lcham va rang kombinatsiyalarini, masalan `4-5 yosh / pushti`, alohida mahsulot varianti sifatida qo‘shing; har bir variantning alohida narxi, qoldig‘i va rasmi bo‘lishi mumkin. Rasmlar public `products` bucket’da saqlanadi, shuning uchun katalogdagi rasm URL’lari ochiq bo‘ladi. Bucket fayllarini ro‘yxatlash uchun alohida public SELECT siyosati qo‘shilmagan.

## Xavfsizlik eslatmalari

- `config.js` ichidagi Supabase publishable/anon kalit brauzerda ko‘rinadi; bu normal, agar RLS to‘g‘ri sozlangan bo‘lsa.
- Telegram bot tokeni, Supabase `service_role` kaliti va webhook secret faqat Supabase Function Secrets’da saqlanishi kerak.
- `WEBHOOK_SECRET` qiymati Telegram webhook’iga qo‘yilgan `secret_token` bilan bir xil bo‘lishi shart.
- Avval test buyurtmasi bilan buyurtma, ombor qoldig‘i va Telegram xabarlari ishlashini tekshiring.
