// Qidiruv: do'kon (index.html) va admin panel (admin.html) uchun umumiy.
window.RemmySearch = (() => {
  // So'rov so'zlarga bo'linadi: har bir so'z nomda, tavsifda, turkumda yoki turlarda uchrashi kerak (tartibi muhim emas).
  // Apostrof, katta-kichik harf va qo'shimchalar (-ga, -lar, -ni ...) hisobga olinmaydi.
  const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u0305\u0307-\u036f]/g, "").normalize("NFC")
    .replace(/ı/g, "i").replace(/[‘’ʻʼ`´'′]/g, "").replace(/(^|[^\p{L}])h\s*(?:&|and|end|\s)\s*m(?!\p{L})/gu, "$1hm").replace(/\s+/g, " ").trim();
  const words = (s) => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

  // Mijoz yozadigan, lekin tovar nomlarida boshqacha atalgan so'zlar. Birinchisi — asosiy ma'nosi, keyingilari — o'xshash tovarlar.
  // Imlo xatolari ("krassovka", "kalgotki") bu yerga yozilmaydi — ularni closest() topadi.
  const ALIASES = {
    jemper: "sviter kofta", djemper: "sviter kofta", жемпер: "sviter kofta", джемпер: "sviter kofta", pulover: "sviter kofta", пуловер: "sviter kofta",
    longsliv: "лонгслив", hudi: "xudi tolstovka", hoodie: "xudi tolstovka", xudi: "tolstovka", худи: "толстовка",
    platye: "платье", rubashka: "рубашка", bryuki: "брюки", shtan: "shim", ishton: "shim", djinsi: "jinsi",
    noski: "paypoq", tapochka: "тапочки", sapog: "etik", telpak: "shapka", sumka: "ryukzak", portfel: "ryukzak",
    kamzul: "jilet", odeyalo: "adyol", boshkiyim: "shapka panama kepka beret shlyapa balaklava",
    // Brend va qahramon nomlarining eshitilishicha yozilishi
    нм: "hm", эйчэм: "hm", зара: "zara", некст: "next", nekst: "next", найк: "nike", nayk: "nike", адидас: "adidas", пума: "puma", рибок: "reebok", ribok: "reebok",
    конверс: "converse", konvers: "converse", картерс: "carters", karters: "carters", вайкики: "waikiki", vaykiki: "waikiki", lcw: "waikiki", джордж: "george", jorj: "george",
    марвел: "marvel", барби: "barbie", barbi: "barbie", дисней: "disney", spiderman: "spider", spaydermen: "spider", orgimchak: "spider",
  };
  // Butun do'kon bolalar kiyimi, shuning uchun bu so'zlar natijani toraytirmaydi
  const GENERIC = new Set(["bola", "bolalar", "bolajon", "bolakay", "uchun", "kiyim", "va", "bilan", "kerak", "bormi", "для", "и", "с", "детск", "ребенк", "дете", "одежд"]);
  const audienceOf = (w) => (/^(qiz|qizcha|qizaloq|девоч.*|girls?)$/.test(w) ? "girl" : /^(ogil|ugil|мальчи.*|boys?)$/.test(w) ? "boy" : null);

  // So'zning o'zi va qo'shimchasiz ko'rinishlari
  function wordForms(w) {
    const out = new Set([w]);
    if (/[а-я]/.test(w)) {
      const st = w.replace(/(ами|ями|ого|его|ыми|ими|ых|их|ый|ий|ой|ая|яя|ое|ее|ые|ие|ую|юю|ов|ев|ам|ям|ах|ях|[аяыиуюеоь])$/, "");
      if (st.length >= 4) out.add(st);
    } else {
      for (let cur = w, st; ; cur = st) {
        st = cur.replace(/(lar|ga|qa|cha)$/, "");
        if (st === cur || st.length < 3) { st = cur.replace(/(ning|dan|ni|da|i)$/, ""); if (st === cur || st.length < 4) break; }
        out.add(st);
      }
      // ko'ylak → ko'ylagi, paypoq → paypog'i
      for (const x of [...out]) { if (/.{3}[kq]$/.test(x)) out.add(x.slice(0, -1) + "g"); else if (/.{3}g$/.test(x)) out.add(x.slice(0, -1) + "k"); }
    }
    return [...out];
  }

  // "5 yosh", "2-3 yoshli", "6 oylik", "5 лет" → oylardagi oraliq
  const AGE = /(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?\s*(yosh|oy|лет|год|мес)\p{L}*/gu;
  function ageRange(s) {
    const m = [...norm(s).matchAll(AGE)][0]; if (!m) return null;
    const k = /oy|мес/.test(m[3]) ? 1 : 12, n = (x) => parseFloat(x.replace(",", ".")) * k;
    return [n(m[1]), n(m[2] || m[1])];
  }
  const ageFits = (v, q) => (v[0] <= q[0] && v[1] >= q[1]) || (v[0] >= q[0] && v[1] <= q[1]);

  // Raqam (o'lcham) to'liq, so'z esa boshidan mos kelishi kerak
  const wordFits = (w, x) => (/^\d+$/.test(x) ? w === x : w.startsWith(x));

  function editDistance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }

  // Ma'lumot o'zgarsa, yangisi yaratiladi: create({ products, categories, variants })(ro'yxat, so'rov) → mos tovarlar
  function create({ products, categories, variants }) {
    // Do'konda bor so'zmi yoki ma'nodoshimi? Bo'lmasa null
    function token(forms) {
      const keys = Object.keys(ALIASES), w = forms[0];
      const key = keys.find((k) => forms.includes(k)) || (w.length >= 4 && keys.find((k) => k.startsWith(w)));
      const known = products.some((p) => searchDoc(p).words.some((x) => forms.some((f) => wordFits(x, f))));
      return key || known ? { forms, alias: key ? words(ALIASES[key]) : [] } : null;
    }

    // Imlo xatosi: "krassovka" → "krossovka". Birinchi harf mos, farq 1 ta harf (uzun so'zda 2 ta)
    function closest(w) {
      if (w.length < 5 || /\d/.test(w)) return null;
      const vocab = new Set([...Object.keys(ALIASES), ...products.flatMap((p) => searchDoc(p).words)]);
      let best = w.length >= 8 ? 2 : 1, found = null;
      for (const x of vocab) {
        if (x[0] !== w[0] || x.length < w.length - 2) continue;
        for (const f of wordForms(w)) {
          if (f.length < 5) continue;
          // Oxirigacha yozilmagan so'z ham topilsin: lug'atdagi so'zning boshi bilan solishtiramiz
          const d = Math.min(editDistance(f, x), editDistance(f, x.slice(0, f.length)));
          if (d < best || (d === best && !found)) { best = d; found = x; }
        }
      }
      return found && token(wordForms(found));
    }

    function parseQuery(q) {
      const res = { phrase: words(q).join(" "), tokens: [], audience: null, age: null };
      let text = norm(q).replace(/bosh kiyim/g, "boshkiyim");
      text = text.replace(AGE, (m) => { res.age = res.age || ageRange(m); return " "; });
      for (const w of words(text)) {
        const forms = wordForms(w), aud = forms.map(audienceOf).find(Boolean);
        if (aud) { res.audience = aud; continue; }
        if (forms.some((x) => GENERIC.has(x))) continue;
        res.tokens.push(token(forms) || closest(w) || { forms, alias: [] });
      }
      return res;
    }

    const byProduct = new Map();
    for (const v of variants) { const a = byProduct.get(v.product_id); if (a) a.push(v); else byProduct.set(v.product_id, [v]); }
    const variantsOf = (id) => byProduct.get(id) || [];

    // Har bir tovar uchun qidiruv matni bir marta tayyorlanadi
    const searchIndex = new WeakMap();
    function searchDoc(p) {
      let d = searchIndex.get(p);
      if (!d) {
        const c = categories.find((x) => x.id == p.category_id) || {};
        const cat = [c.name, c.name_ru, c.name_en].filter(Boolean);
        const text = [p.name, p.name_ru, p.name_en, p.description, p.description_ru, p.description_en, "R" + String(p.id).padStart(3, "0"), ...cat,
          ...variantsOf(p.id).flatMap((v) => [v.name, v.name_ru, v.name_en])].filter(Boolean);
        d = { phrases: text.map((x) => " " + words(x).join(" ")), words: [...new Set(text.flatMap(words))],
          isSet: /^\S*\s?(toplam|ikkilik|uchlik)/.test(norm(p.name)) || p.name.includes(":"),
          ages: variantsOf(p.id).map((v) => ageRange(v.name)).filter(Boolean), catAudience: cat.flatMap(words).map(audienceOf).find(Boolean) || null };
        d.audiences = new Set(text.flatMap(words).flatMap(wordForms).map(audienceOf).filter(Boolean));
        searchIndex.set(p, d);
      }
      return d;
    }

    // Mos kelmasa -1, aks holda o'rin: kichigi — aniqroq mos
    function searchRank(p, q) {
      const d = searchDoc(p);
      if (q.age && !d.ages.some((a) => ageFits(a, q.age))) return -1;
      if (!q.tokens.length) {
        if (q.audience) return d.audiences.has(q.audience) ? 0 : -1;
        return q.age || d.phrases.some((s) => s.includes(" " + q.phrase)) ? 0 : -1;
      }
      // "Qiz bolaga kurtka": o'g'il bolalar turkumi chiqmaydi, jinsi ko'rsatilmagan turkumlar esa qizlarnikidan keyin turadi
      if (q.audience && d.catAudience && d.catAudience !== q.audience) return -1;
      let rank = q.audience && !d.audiences.has(q.audience) ? 5 : 0;
      if (d.isSet) rank += 10;   // alohida kiyim to'plamdan oldin
      const has = (x) => d.words.some((w) => wordFits(w, x));
      for (const t of q.tokens) {
        if (t.forms.some(has)) {
          // Qisqa so'z: aynan o'zi ("Tu" brendi, "oq") shu harflar bilan boshlanadiganidan ("tufli") oldin
          if (t.forms[0].length <= 3 && !t.forms.some((x) => d.words.includes(x))) rank += 2;
          continue;
        }
        const i = t.alias.findIndex(has);
        if (i < 0 || (i > 0 && d.isSet)) return -1;   // to'plam ichidagi o'xshash buyum — aniq javob emas
        rank += i;
      }
      return rank;
    }

    function searchProducts(list, text) {
      const q = parseQuery(text);
      if (!q.phrase) return list;
      const found = list.map((p) => ({ p, r: searchRank(p, q) })).filter((x) => x.r >= 0);
      // Faqat umumiy so'zlar ("bolalar kiyimi") — hamma tovar mos
      if (!found.length && !q.tokens.length && !q.audience && !q.age) return list;
      return found.sort((a, b) => a.r - b.r).map((x) => x.p);
    }

    return searchProducts;
  }

  // Ism va telefon bo'yicha: so'zlar istalgan tartibda, telefon esa bo'shliq va chiziqchalarsiz solishtiriladi
  function personMatches(q, names, phone) {
    const digits = q.replace(/\D/g, "");
    if (digits.length >= 2 && /^[\d\s()+-]+$/.test(q)) return String(phone || "").replace(/\D/g, "").includes(digits);
    const hay = norm(names.filter(Boolean).join(" ")), ws = words(q);
    return ws.length > 0 && ws.every((w) => hay.includes(w));
  }

  return { create, personMatches };
})();
