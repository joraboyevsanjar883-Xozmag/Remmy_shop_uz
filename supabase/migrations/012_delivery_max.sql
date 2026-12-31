-- 012: yetkazib berish narxi "40 000 so'mgacha" ko'rinishida.
-- delivery_max > 0 bo'lsa mijozga shunday ko'rinadi va jami summaga qo'shilmaydi (delivery_fee = 0),
-- aniq narxni operator mijoz bilan gaplashganda km ga qarab aytadi.
-- Supabase > SQL Editor da Run qiling. Qayta ishga tushirish xavfsiz.
alter table public.settings add column if not exists delivery_max numeric(14,0) not null default 0;
