// Admin buyurtma statusini o'zgartiradi va mijozga Telegram'da xabar boradi
import { adminDb, asLang, cors, esc, json, requireAdmin, sendMessage, SHOP_NAME, STATUS_LABEL, t } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  if (!(await requireAdmin(req))) return json({ error: "Ruxsat yo'q" }, 403);
  const db = adminDb();

  const { order_id, status } = await req.json().catch(() => ({}));
  if (!STATUS_LABEL[status]) return json({ error: "Noto'g'ri status" }, 400);

  const { data: order, error } = await db
    .from("orders")
    .update({ status })
    .eq("id", order_id)
    .select("id, tg_user_id, status")
    .single();
  if (error?.message.startsWith("OUT_OF_STOCK")) {
    return json({ error: `Buyurtmani qayta ochib bo'lmaydi, omborda yetarli emas: ${error.message.slice("OUT_OF_STOCK:".length)}` }, 409);
  }
  if (error || !order) return json({ error: "Buyurtma topilmadi" }, 404);

  const { data: cust } = await db.from("customers").select("lang").eq("tg_id", order.tg_user_id).maybeSingle();
  const lang = asLang(cust?.lang);
  await sendMessage(
    order.tg_user_id,
    t(lang, "order_status", { shop: esc(SHOP_NAME), id: order.id, status: t(lang, "st_" + status) }),
  );

  return json({ ok: true });
});
