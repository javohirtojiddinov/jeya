// A small local intent model routes questions. Only explicit values from the
// brief can modify the project. No model output can grant project approval.
(() => {
  'use strict';
  const letters = Object.fromEntries([...'абвгдеёжзийклмнопрстуфхцчшъьэюяўқғҳыщ']
    .map((letter, i) => [letter, 'a b v g d e yo j z i y k l m n o p r s t u f x ts ch sh - - e yu ya o q g h i sh'.split(' ')[i]]));
  const clean = text => String(text || '').slice(0, 64000).toLowerCase()
    .replace(/[а-яёўқғҳ]/g, c => letters[c] === '-' ? '' : letters[c])
    .replace(/['’‘ʼʻ`´ʹ]/g, '').replace(/(\d),(\d)/g, '$1.$2')
    .replace(/m(?:\^2|²|2\b)|kv\.?\s*(?:metr|m\b)|kvadrat metr/g, 'm²')
    .replace(/\d{18,}/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const numeric = value => Number(value.replace(/\s/g, ''));
  const usd = /^(?:usd|dollar|\$)/;
  const unitScale = unit => /^(mlrd|mill?iard|mld)$/.test(unit) ? 1e9
    : /^(mln|mill?ion)$/.test(unit) ? 1e6 : unit === 'ming' ? 1000 : 1;
  const towns = ('Qibray|Ohangaron|Chirchiq|Angren|Olmaliq|Bekobod|Yangiyo‘l|Nurafshon|'
    + 'Zomin|Arnasoy|Baxmal|Sherobod|Xiva|G‘ijduvon|Karmana|Nukus|Qarshi|Termiz|Guliston|'
    + 'Urganch|Qo‘qon|Marg‘ilon|Shahrisabz|Zarafshon|Buxoro|Navoiy|Samarqand|Jizzax|'
    + 'Andijon|Farg‘ona|Namangan|Toshkent|Qashqadaryo|Surxondaryo|Xorazm|Sirdaryo|Qoraqalpog‘iston')
    .split('|').map(name => [name, new RegExp('\\b' + clean(name) + '(?:da|dan|dagi|ning|ga)?\\b')]);
  const types = [
    ['district', /\b(?:shaharcha|mahalla|mavze|mikrorayon|turar joy massivi|yangi shahar\b)/],
    ['industry', /\b(?:zavod|fabrika|sanoat|sex\b|ombor|ishlab chiqarish)/],
    ['public', /\b(?:jamoat|maktab|bogcha|ofis|idora|shifoxona|savdo|mehmonxona|mamuriy|tijorat|universitet|klinika|markaz\b)/],
    ['housing', /\b(?:kop qavat|kop xonadon|kvartira|turar joy majmua|turarjoy majmua|turar joy kompleksi)/],
    ['house', /\b(?:hovli|kottej|yakka tartib|dala hovli|villa)/],
    ['park', /\b(?:park|ekopark|bog\b|bogi|xiyobon|sayilgoh|skver|landshaft)/],
    ['road', /\b(?:avtomobil yoli|yol\b|yoli\b|trassa|magistral|infratuzilma|kocha\b)/]
  ];
  function parse(brief) {
    const t = clean(brief), patch = {};
    const set = (key, value) => {
      if (value != null && Number.isFinite(numeric(value))) patch[key] = numeric(value);
    };
    const town = towns.find(([, pattern]) => pattern.test(t));
    if (town) patch.location = town[0];
    const pair = t.match(/(\d+(?:\.\d+)?)\s*(?:m(?:etr)?)?\s*[x×*х]\s*(\d+(?:\.\d+)?)/);
    if (pair) {
      set('width', pair[1]);
      set('depth', pair[2]);
    } else {
      // The perimeter is unknown when the user supplied area alone.
      const area = t.match(/(\d{1,3}(?: \d{3}){1,4}|\d+(?:\.\d+)?)\s*(ga\b|gektar|sotix|sotih|sotka|m²|ha\b)(?!\s*(?:uchun|narx|qiymat|oshir|kamaytir|ozgartir|=|[:/-]|\d[\d ]{0,17}(?:mln|mlrd|ming|som|uzs)))/);
      const site = t.replace(/\b(?:yolak\w*|yol\w*|trotuar\w*)\s+(?:eni|kengligi|uzunligi)/g, '');
      set('width', site.match(/\b(?:eni|kengligi)\s*[:=-]?\s*(\d+(?:\.\d+)?)/)?.[1]);
      set('depth', site.match(/\b(?:boyi|chuqurligi|uzunligi)\s*[:=-]?\s*(\d+(?:\.\d+)?)/)?.[1]);
      if (area) {
        const m2 = numeric(area[1]) * (area[2] === 'm²' ? 1 : area[2].startsWith('sot') ? 100 : 10000);
        if (!('width' in patch || 'depth' in patch)) {
          patch.width = patch.depth = Math.sqrt(m2);
          patch.areaOnly = true;
        } else if (patch.width && !('depth' in patch)) patch.depth = m2 / patch.width;
        else if (patch.depth && !('width' in patch)) patch.width = m2 / patch.depth;
      }
    }
    set('floors', t.match(/(\d+)\s*-?\s*(?:qavat|etaj)/)?.[1] ??
      t.match(/\bqavat\w*\s*(?:soni\w*)?\s*[:=-]?\s*(\d+)/)?.[1]);
    const type = types.find(([, re]) => re.test(t));
    if (type) patch.type = type[0];
    else if (/\b(?:turar ?joy|uy(?:i|ni|ga)?\b|bino\w*)/.test(t)) {
      patch.type = patch.floors >= 4 || /turar ?joy/.test(t) ? 'housing' : /bino/.test(t) ? 'public' : 'house';
    }
    set('pathWidth', t.match(/\b(?:yol\w*|trotuar\w*)\s*(?:eni\w*|kengligi\w*)?\s*[:=-]?\s*(\d+(?:\.\d+)?)\s*(?:m(?!²)|$|[,;])/)?.[1]
      ?? t.match(/(\d+(?:\.\d+)?)\s*(?:m|metr)(?:li|lik)?\s+(?:yolak|trotuar|yol\b)/)?.[1]);
    set('greenTarget', t.match(/(?:yashil|kokalam|yashillik)\w*[^0-9,;]{0,28}(\d+(?:\.\d+)?)\s*(?:%|foiz)/)?.[1]
      ?? t.match(/(\d+(?:\.\d+)?)\s*(?:%|foiz)\s*(?:yashil|kokalam)/)?.[1]);
    for (const match of t.matchAll(/(\d{1,3}(?: \d{3})+|\d+(?:\.\d+)?)\s*(mlrd|mld|milliard|miliard|mln|million|milion|ming)?\s*(som|uzs)?/g)) {
      const [, number, scale, currency] = match;
      const before = t.slice(Math.max(0, match.index - 35), match.index);
      const after = t.slice(match.index + match[0].length);
      const basis = before.match(/(?:^|[^\d.a-z])(?:1\s*)?(ga|gektar|ha|m²)(?:ga|ning)?\s*(?:uchun|narxi|qiymati)?\s*[:=\-]?\s*$/)?.[1]
        ?? after.match(/^ *(?:\/|har bir)\s*(m²|ga|gektar|ha)/)?.[1];
      const isRate = basis || /\b(?:tarif|stavka|birlik narxi)\w*\s*[:=-]?\s*$/.test(before);
      const isBudget = /\b(?:budjet|byudjet|limit|mablag)\w*\s*[:=-]?\s*$/.test(before);
      if (!scale && !currency && !isBudget && !isRate) continue;
      if (usd.test(after) || before.endsWith('$') || (!scale && !currency &&
        /^(?:ga\b|m²|m\b|metr|gektar|sotix|%|foiz|qavat|etaj|ta\b|dona|x\d|×)/.test(after))) continue;
      const sum = numeric(number) * unitScale(scale || '');
      patch[isRate ? 'rate' : 'budget'] = sum / (basis && basis !== 'm²' ? 10000 : 1);
    }
    return patch;
  }

  // Multinomial Naive Bayes, one vote per token occurrence with Laplace
  // smoothing. Train in memory on Uzbek examples, without recording prompts.
  const samples = {
    compare: ['variantlarni solishtir', 'taqqosla', 'farqi nima', 'qiyoslash', 'uchala variantning farqi'],
    recommend: ['qaysi variant yaxshi', 'tavsiya ber', 'qaysi biri maqul', 'eng yaxshi yechim', 'optimal variant'],
    cost: ['narxi qancha', 'smeta', 'xarajatlar hisobini ber', 'budjetga sigadimi', 'qiymati va narx'],
    check: ['xatolarni tekshir', 'qanday malumot yetishmaydi', 'kamchiliklar', 'nimani yuklash kerak', 'cheklovlar xavflar hujjatlar'],
    summary: ['loyiha haqida', 'daraxtlar soni qancha', 'maydon yuzi necha gektar', 'yashil hudud ulushi', 'asosiy korsatkichlar'],
    sections: ['bolimlar tarkibi', 'loyiha bolimlari', 'qaysi chizmalar', 'ishlar royxati', 'keyingi bosqich']
  };
  const tokens = t => clean(t).match(/[a-z]{2,}/g)?.map(s => s.slice(0, 5)) || [];
  const vocab = new Set();
  const models = Object.entries(samples).map(([key, docs]) => {
    const words = docs.flatMap(tokens), counts = new Map();
    for (const word of words) {
      vocab.add(word);
      counts.set(word, (counts.get(word) || 0) + 1);
    }
    return {key, counts, total: words.length};
  });
  function intent(text) {
    const words = tokens(text).filter(w => vocab.has(w) && w !== 'varia');
    if (!words.length) return 'help';
    const scores = models.map(({key, counts, total}) => [key, words.reduce((score, word) =>
      score + Math.log(((counts.get(word) || 0) + 1) / (total + vocab.size)), 0)]);
    return scores.sort((a, b) => b[1] - a[1])[0][0];
  }

  const limits = {
    width: [5, 10000, 'Eni (m)'], depth: [5, 10000, 'Bo‘yi (m)'], pathWidth: [0.5, 30, 'Yo‘lak eni (m)'],
    floors: [1, 100, 'Qavatlar soni'], greenTarget: [0, 100, 'Yashil hudud (%)'],
    budget: [0, 1e15, 'Budjet (so‘m)'], rate: [0, 1e9, 'Bazaviy narx (so‘m/m²)']
  };
  const invalid = p => Object.keys(limits).filter(key => {
    const [min, max] = limits[key];
    return p[key] !== undefined && (!Number.isFinite(p[key]) || p[key] < min || p[key] > max ||
      (key === 'floors' && !Number.isInteger(p[key])));
  }).map(key => {
    const [min, max, title] = limits[key];
    return title + ' uchun ' + min + ' dan ' + max + ' gacha qiymat kiriting.';
  });
  const fmt = x => new Intl.NumberFormat('uz-UZ', {maximumFractionDigits: 2}).format(x);
  const money = x => fmt(x) + ' so‘m';
  const pct = plan => plan.greenPercent ?? 100 * plan.greenArea / plan.area;
  const label = i => String.fromCharCode(65 + i);
  const wellFormed = plan => plan?.area > 0 && [plan.area, plan.greenArea, plan.builtArea, plan.pathArea,
    plan.waterArea, plan.totalCost].every(v => Number.isFinite(v) && v >= 0)
    && Math.abs(plan.area - plan.greenArea - plan.builtArea - plan.pathArea - plan.waterArea) <= Math.max(0.1, plan.area * 0.001);
  function review(p, plans, index) {
    const issues = [], reasons = [], plan = plans[index];
    const flag = (level, title, detail) => issues.push({level, title, detail});
    for (const msg of invalid(p)) flag('error', 'Parametrni tekshiring', msg);
    if (!wellFormed(plan)) flag('error', 'Hisob mos kelmadi', 'Maydonlar balansi yoki xarajatni qayta tekshiring.');
    if (!p.location?.trim()) flag('warn', 'Manzil kiritilmagan', 'Hududni aniqlash uchun shahar yoki tumanni kiriting.');
    if (!p.boundary?.length) flag('warn', p.areaOnly ? 'Kvadrat shakl faraz qilindi' : 'Chegara o‘lchamlar asosida tuzildi',
      'Haqiqiy kontur uchun KMZ, KML yoki GeoJSON faylini yuklang.');
    if (!p.rate) flag('warn', 'Bazaviy narx yo‘q', 'Xarajatni taqqoslash uchun 1 m² narxini kiriting.');
    else if (!p.budget) flag('info', 'Budjet belgilanmagan', 'Xarajat chegarasini kiritib, mos variantlarni aniqlang.');
    else if (plan?.totalCost > p.budget) flag('warn', 'Budjetdan oshgan', 'Dastlabki hisob limitdan ' + money(plan.totalCost - p.budget) + ' ko‘p.');
    if (plan && pct(plan) < p.greenTarget) flag('warn', 'Yashil hudud yetarli emas',
      'Maqsad ' + fmt(p.greenTarget) + '%. Variantda ' + fmt(pct(plan)) + '%.');
    for (const warn of plan?.warnings || []) flag('warn', 'Model cheklovi', warn);
    for (const file of p.files || []) if (file.warning) flag('warn', file.name, file.warning);
    flag('info', 'Mutaxassis tekshiruvi kerak', 'Topografiya, geologiya, seysmiklik, texnik shartlar va ShNQ/QMQga muvofiqlik tasdiqlanmagan.');

    // First minimize the number of missed targets, then the relative shortfall.
    // Prefer the cheaper concept when feasible and the greener one on a tie.
    const candidates = plans.map((item, i) => {
      const over = p.rate && p.budget ? Math.max(0, item.totalCost / p.budget - 1) : 0;
      const gap = Math.max(0, (p.greenTarget || 0) - pct(item)) / 100;
      return {item, i, missed: Number(over > 0) + Number(gap > 0), loss: over + gap};
    }).filter(c => wellFormed(c.item)).sort((a, b) => a.missed - b.missed || a.loss - b.loss ||
      (p.rate ? a.item.totalCost - b.item.totalCost : 0) || pct(b.item) - pct(a.item));
    const best = candidates[0];
    if (best) {
      if (best.missed) reasons.push('Barcha maqsadlarga mos variant yo‘q. Bu variantda chetlanish eng kam.');
      else if (p.rate) reasons.push('Maqsadlarga mos variantlar orasida xarajati eng past.');
      else reasons.push('Yashil hudud ulushi eng yuqori.');
      if (p.rate) reasons.push('Taxminiy xarajat ' + money(best.item.totalCost) + '.');
      reasons.push('Yashil hudud ' + fmt(pct(best.item)) + '%.');
    } else reasons.push('Hisob tekshirilguncha variant tanlab bo‘lmaydi.');
    const sections = ['GP — Bosh reja'];
    if (p.type !== 'road' && (p.type !== 'park' || plan?.builtArea)) {
      sections.push('AR — Arxitektura', 'KR — Konstruksiya');
      if (p.type !== 'park') sections.push('OV — Isitish va ventilyatsiya', 'SS — Aloqa va avtomatika');
    }
    sections.push('VK / NVK — Suv va oqova', 'EL / ES — Elektr va yoritish', 'Landshaft va sug‘orish');
    if (['road', 'district', 'housing', 'industry'].includes(p.type)) sections.push('Yo‘l va drenaj');
    sections.push('Smeta');
    return {issues, reasons, sections, recommendation: best?.i ?? index};
  }

  function ask(text, p, plans, index) {
    const t = clean(text).slice(0, 2000);
    const choice = t.match(/(?:^|\s)([abc123])[- ]*variant/)?.[1] ?? t.match(/variant\s*([abc123])\b/)?.[1];
    const current = choice ? 'abc123'.indexOf(choice) % 3 : index;
    const plan = plans[current];
    const respond = reply => ({reply});
    if (!plan) return respond('Avval loyiha parametrlarini kiriting.');
    const audit = review(p, plans, current);
    if (/\b(?:tasdiq|normativ|shnq|qmq|xavfsiz|ruxsat|seysmi)/.test(t)) {
      return respond('Konsepsiyani o‘zingiz tasdiqlaysiz. Me’yorlarga moslik va xavfsizlikni vakolatli mutaxassis tekshirishi kerak.');
    }
    const summary = (v, i) => label(i) + ' · ' + v.name + ' — ' + fmt(pct(v)) + '% yashil hudud, '
      + fmt(v.treeCount ?? 0) + ' ta daraxt' + (p.rate ? ', ' + money(v.totalCost) : '') + '.';
    const compare = /solishtir|taqqos|farq|qiyos/.test(t);
    const edit = /\b(?:qil|ozgartir|yangila|kamaytir|oshir|belgila|kirit|tanla|almashtir|otkaz)(?:ing|ng)?\b/.test(t);
    const question = /[?]|\b(?:qancha|necha|agar|qaysi|nima|qanday|bolsa|boladi|mumkin)/.test(t);
    const patch = parse(t);
    // A bare project noun in a question is context, not a type change.
    if (patch.type === p.type || (/^(?:yol|yoli)\s+(?:eni|keng)/.test(t) && patch.pathWidth != null)) delete patch.type;
    if (!compare && (!question || edit) && Object.keys(patch).length) {
      if (p.boundary?.length && (patch.width != null || patch.depth != null)) {
        return respond('Import qilingan chegara saqlandi. O‘lchamni o‘zgartirish uchun avval qo‘lda kiritish rejimiga o‘ting.');
      }
      const errors = invalid(patch);
      if (errors.length) return respond(errors.join(' '));
      const updates = Object.keys(patch).filter(k => limits[k]).map(k => limits[k][2] + ' ' + fmt(patch[k]));
      if (patch.location) updates.push(patch.location);
      if (patch.type) updates.push('obyekt turi');
      return {patch, reply: 'Yangi parametrlar — ' + updates.join(', ') + '.' +
        (patch.areaOnly ? ' Shakl ko‘rsatilmagani uchun kvadrat qabul qilindi.' : '')};
    }
    if (compare) return respond(plans.map(summary).join('\n'));
    const cheapest = /arzon|tejamkor|kamxarajat/.test(t);
    const greenest = /eng (?:kop )?yashil|koproq yashil/.test(t);
    if (cheapest && !p.rate) return respond('Narxlarni solishtirish uchun 1 m² bazaviy narxini kiriting.');
    let selected = choice ? current : audit.recommendation;
    if (cheapest || greenest) selected = plans.reduce((best, item, i) =>
      (cheapest ? item.totalCost < plans[best].totalCost : pct(item) > pct(plans[best])) ? i : best, 0);
    if ((choice || cheapest || greenest || /tavsiya/.test(t)) &&
      /\b(?:tanla|och|otkaz|korsat|almashtir)(?:ing|ng)?\b/.test(t) && plans[selected]) {
      return {index: selected, reply: summary(plans[selected], selected)};
    }
    if (cheapest || greenest || (choice && !question)) return respond(summary(plans[selected], selected));
    const mode = intent(t);
    if (mode === 'compare') return respond(plans.map(summary).join('\n'));
    if (mode === 'recommend') return respond(label(audit.recommendation) + ' varianti. ' + audit.reasons.join(' '));
    if (mode === 'cost') return respond(p.rate ? 'Dastlabki xarajat ' + money(plan.totalCost) + '. ' +
      (p.budget ? (plan.totalCost > p.budget ? 'Limitdan oshadi. ' : 'Limit doirasida. ') : 'Budjet belgilanmagan. ') +
      'Bu hisob bazaviy narx va shartli koeffitsiyentlarga tayanadi.' : 'Avval 1 m² bazaviy narxini kiriting.');
    if (mode === 'check') return respond(audit.issues.map(i => i.detail).join('\n'));
    if (mode === 'sections') return respond('Tavsiya etilgan bo‘limlar — ' + audit.sections.join(', ') + '.');
    if (mode === 'summary') return respond('Maydon ' + fmt(plan.area) + ' m². ' + summary(plan, current));
    return respond('«Variantlarni solishtir», «Kamchiliklar», «Yashil hudud 60%», «Yo‘lak eni 3 m» yoki «B variantni tanla» deb yozing.');
  }
  globalThis.JeyaSupervisor = {parse, review, ask, intent};
})();
