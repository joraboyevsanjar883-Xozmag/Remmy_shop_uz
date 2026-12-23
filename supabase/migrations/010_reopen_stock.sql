-- =============================================================
-- 010: Bekor qilingan buyurtma qayta ochilsa, qoldiq yana ayriladi
--      + boshlang'ich kategoriyalarning ruscha va inglizcha nomlari
-- Supabase > SQL Editor da Run qiling. Qayta ishga tushirish xavfsiz.
-- =============================================================

create or replace function public.restock_on_cancel()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_row record;
begin
  -- faqat "bekor qilingan" holatiga o'tganda yoki undan chiqqanda qoldiq o'zgaradi
  if (new.status = 'cancelled') = (old.status = 'cancelled') then
    return new;
  end if;

  for v_row in
    select variant_id, product_id, min(name) as name, sum(qty)::int as qty
      from public.order_items
     where order_id = new.id
       and (variant_id is not null or (variant_name is null and product_id is not null))
     group by variant_id, product_id
     order by variant_id, product_id
  loop
    if new.status = 'cancelled' then
      -- bekor qilindi: omborga qaytadi (stock null = cheklanmagan, null bo'lib qoladi)
      if v_row.variant_id is not null then
        update public.product_variants set stock = stock + v_row.qty where id = v_row.variant_id;
      else
        update public.products set stock = stock + v_row.qty where id = v_row.product_id;
      end if;
    else
      -- qayta ochildi: ombordan yana ayriladi, yetmasa holat o'zgarmaydi
      if v_row.variant_id is not null then
        update public.product_variants set stock = stock - v_row.qty
          where id = v_row.variant_id and (stock is null or stock >= v_row.qty);
      else
        update public.products set stock = stock - v_row.qty
          where id = v_row.product_id and (stock is null or stock >= v_row.qty);
      end if;
      if not found then
        raise exception 'OUT_OF_STOCK:%', v_row.name;
      end if;
    end if;
  end loop;
  return new;
end $$;

update public.categories c
   set name_ru = coalesce(c.name_ru, v.ru), name_en = coalesce(c.name_en, v.en)
  from (values
    ('Chaqaloqlar uchun', 'Для малышей', 'Baby clothes'),
    ('Qiz bolalar', 'Для девочек', 'Girls'),
    ('O‘g‘il bolalar', 'Для мальчиков', 'Boys'),
    ('Ustki kiyimlar', 'Верхняя одежда', 'Outerwear'),
    ('Poyabzal', 'Обувь', 'Shoes'),
    ('Aksessuarlar', 'Аксессуары', 'Accessories')
  ) as v(uz, ru, en)
 where c.name = v.uz and (c.name_ru is null or c.name_en is null);
