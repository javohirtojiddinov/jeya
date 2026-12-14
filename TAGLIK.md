# JEYA Project · Alohida tagliklarni armaturalash

**VI bosqich. Dastlabki konstruktiv hisob. Qurilish uchun yaroqsiz.** Yuk, geologiya va materiallar shartli. Loyihachi obyekt ma’lumotlari, hisob sxemasi, konstruktiv talablar va amaldagi me’yorlar bo‘yicha mustaqil tekshiradi. To‘r chizish imkoni umumiy konstruktiv xavfsizlikni tasdiqlamaydi.

[Oflayn to‘plam](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Taglik.zip) · [Chinor JSON v7](examples/chinor-taglik.json) · [A3 albom](examples/Chinor-Taglik-A3.pdf) · [Karkas](HISOB.md) · [Grunt va spektr](ZAMIN.md)

## Muharrir

1. Arxivni papkaga chiqaring. **JEYA-Taglik.html** faylini oching. Loyiha nomini bosib **Taglik armaturasi** namunasini tanlang. Avvalgi **Zamin va spektr** namunasi ham saqlangan.
2. Mavjud binoda **Muhandislik → Hisob** orqali yuklarni, materiallarni va kombinatsiyalarni tayyorlang. **Zamin / KR → Geologiya** orqali grunt va yer osti suvini, **Poydevor** orqali taglik o‘lchamlarini kiriting.
3. **Taglik armaturasi** bo‘limida **Hisobga kiritish** ni tanlang. Beton tayyorlov, himoya qatlami, sterjen diametri, qadam chegarasi, minimal armatura ulushi, Rbt, ξ va kesilish mezonini tekshiring. **Hisoblash** ni bosing.
4. Tayanchni tanlang. Pastki va yuqori to‘rlar, X va Y kesimlari, har bir kombinatsiyadagi bosimlar, kuch va momentlarni ko‘ring. Ustundagi 1 dan katta talab nisbati shu mezon oshganini ko‘rsatadi. Chiziqcha ma’lumot aniqlanmaganini bildiradi.
5. **Variantlarni solishtirish** joriy o‘lchamdan boshlab B va L ni birgalikda 50 mm qadam bilan ko‘pi bilan 600 mm ga oshiradi. D, t, grunt va yuklar o‘zgarmaydi. Barcha tayanchlarga to‘r chizish mumkin bo‘lgan birinchi o‘lcham uchun Ø10, 12, 14, 16, 18, 20, 22, 25, 28, 32 mm nomzodlar tekshiriladi. Natijalar to‘g‘ri sterjenlar massasi bo‘yicha tartiblanadi. Bino yoki yer chegaralari, butun loyiha qiymati hamda iqtisodiy samaradorlik tekshirilmaydi. **Qo‘llash** tanlangan qiymatni barcha tagliklar uchun qoralamaga oladi.
6. **PT varaqlari** tugmasi birinchi PT varag‘ini ochadi. **Qoralamaga → Saqlash** orqali parametrlarni loyiha tarixiga kiriting. JEYA JSON v7 faqat kirish qiymatlarini saqlaydi. Oldingi nusxa uchun yangi hisobni yoqish ixtiyoriy. Karkas olib tashlansa, unga bog‘liq hisob sozlamalari ham o‘chadi.

## «Chinor» misoli

| Ko‘rsatkich | V bosqich namunasida VI hisob yoqilganda | VI bosqich namunasi |
| --- | ---: | ---: |
| B × L × t, m | 2,00 × 2,00 × 0,50 | 2,30 × 2,30 × 0,50 |
| Eng katta xizmat bosimi, kPa | 163,88 | 129,10 |
| Eng katta taxminiy cho‘kish, mm | 10,81 | 9,20 |
| To‘liq kontakt yo‘qolgan tayanch va kombinatsiya juftlari | 2 | 0 |
| To‘r chizilgan tayanchlar | 8 / 11 | 11 / 11 |

Asl 2 m namunasida P-5 xizmat bosimi kiritilgan 160 kPa dan yuqori. P-3 va P-8 da kamida bittadan ishorali yuk birikmasi to‘liq tutashuv shartini buzadi. VI uchun kattaroq o‘lcham ko‘rgazmali taqqoslash maqsadida olindi. Bu real maydon uchun o‘lcham tavsiyasi emas.

VI namunada har ikki yuzada Ø14 mm sterjenlar va 50 mm himoya qatlami qabul qilingan. Jami 528 ta to‘g‘ri sterjenning geometrik massasi 1 403,69 kg. Karkasdagi dastlabki 25 ta elementning kesim tekshiruvi ochiq qolgan. L shaklidagi konturdan tashqaridagi ikkita ustun hisobga kirmagan.

![Chinor · PT-01 taglik reja va kesimlari](examples/chinor-taglik.svg)

## Hisob usuli

### Bosim va kuchlar

Bir xil qalinlikdagi, teshiksiz, markazida to‘g‘ri to‘rtburchak ustun joylashgan alohida monolit tagliklar qabul qilinadi. B va L taglikning X va Y o‘lchamlari, D taglik osti chuqurligi, t plita qalinligi. Karkas tagi mahkamlangan. X o‘ngga, Y model rejasida pastga, Z yuqoriga yo‘nalgan. Uzunliklar m, kuchlar kN, momentlar kN·m, bosimlar kPa. Armatura kesimida uzunliklar mm va mustahkamliklar MPa.

**Xizmat holati** uchun [G + λQ](ZAMIN.md) ishlatiladi. Kiritilgan bosim va cho‘kish chegaralari shu holatga tegishli. **Temir-beton** uchun [karkas](HISOB.md)dagi har bir ishorali statik birikmaning reaksiyalari alohida olinadi. CQC va SRSS cho‘qqilari qo‘shilmaydi. Kirish qiymatlari namunaviy. Ikkala yo‘nalishning musbat va manfiy ta’siri hamda gravitatsiya holati bo‘lmasa armatura tanlanmaydi.

- G koeffitsiyenti birikmadagi doimiy yuk ko‘paytiruvchisi. W — V bosqichda hisoblangan beton va qayta to‘ldirilgan grunt og‘irligidan gidrostatik ko‘tarish kuchi ayirmasi. Bu soddalashtirishda uchalasi bir xil koeffitsiyent bilan olingan. Suv va gruntning qulay yoki noqulay ta’sirlari uchun alohida koeffitsiyentlar tekshirilishi zarur.
- A = BL, N = Rz + G·W, Mx = Rmx − D·Ry, My = Rmy + D·Rx. Taglik markazidan hisoblanganda q(x,y) = N/A − 12·My·x/(AB²) + 12·Mx·y/(AL²). Birorta burchakdagi bosim musbat bo‘lmasa, siqilish yo‘qolsa yoki tagliklar kesishsa, to‘r chiqarilmaydi.
- Ustundan tashqi qismda sof yuk p = q − G·[γc·t + σ(D − t) − u]. Bu yerda σ — gruntning ustki to‘liq bosimi, u — gidrostatik bosim. p ayrim joylarda manfiy bo‘lsa, eguvchi moment ishorasi o‘zgarishi hisobga olinadi. Grunt bilan tutashuv q bo‘yicha tekshiriladi.

### Bosib ezish va kesilish

- Past va yuqorida X sterjenlar tashqarida. dx = 1000t − himoya − Ø/2, dy = dx − Ø. d = (dx + dy)/2. Hisobiy kontur ustun chetidan d/2 masofada quriladi. Kontur taglikda to‘liq yopilishi shart.
- Kontur tomonlari a va b, perimetri U = 2(a + b). Konturdan tashqaridagi p ning integralidan F, y·p va −x·p integrallaridan Mx va My olinadi. Wx = ab + b²/3 va Wy = ab + a²/3. τ = (|F|/U + |Mx|/Wx + |My|/Wy) / d. U metrda, W m² da, d millimetrda berilsa, τ MPa da chiqadi. Nisbat τ/Rbt.
- [ShNQ 2.03.01-24](https://lex.uz/uz/docs/-7058054) 254–262 va 269–279-bandlar bilan ishlashda 261-band matni va 115-formuladagi moment hadiga qo‘yilgan cheklov muhandis talqinini talab etadi. Bu versiyada ikkala momentning to‘liq hissasi ishlatilgan. Hisob dastlabki taqqoslash uchun. Avtomatik muvofiqlik xulosasi chiqarilmaydi.
- Har bir ustun yonidan taglik chetigacha bir metrli tasma uchun p(s) = a₀ + bs, proyeksiya uzunligi l. Ko‘ndalang yo‘nalishning ikkala cheti tekshiriladi. Q(c) = (l − c)[a₀ + b(l + c)/2]. Birinchi mezon tegishli dx yoki dy masofadagi |Q| ni foydalanuvchi kiritgan kuchlanish chegarasi bilan solishtiradi.
- Og‘ir beton, ko‘ndalang armaturasiz tasma, bo‘ylama siqilish ta’siri nol deb olingan. 213–226-bandlar asosida qiya kesim uchun Rbt·d·max(0,6, min(2,5, 1,5d/c)) bilan solishtiriladi. d/c da uzunliklar bir birlikda. Kesimlar chegaralari, o‘tish nuqtalari, Q va cQ ekstremumlari ko‘riladi. Siqilgan tasma uchun yuzadagi |Q(0)| va 0,3(1−0,01fcd)·fcd·d solishtiriladi.

### Egilish va sterjenlar

Ustun yuzasida M = a₀l²/2 + bl³/3. Tasmaning ichida Q nolga teng bo‘ladigan nuqta mavjud bo‘lsa, o‘sha kesim ham tekshiriladi. Har bir yo‘nalish va yuza bo‘yicha ishorali momentning eng katta talabini bergan birikma saqlanadi.

Bir metr enli to‘g‘ri to‘rtburchak kesimda tortiluvchi beton va siqiluvchi armatura hissasi hisobga olinmaydi. x = As·fyd/(1000·fcd). M qarshilik = As·fyd·(d − x/2) / 10⁶ kN·m/m. x/d foydalanuvchi belgilagan chegaradan oshmasligi lozim. fcd va fyd materiallarning kiritilgan hisobiy qiymatlari. Model beton sinfi bo‘yicha barcha koeffitsiyentlarni mustaqil tanlamaydi.

Sterjenlar sonini aniqlashda zarur As, minimal ulush, aniq qadam, sof oraliq, himoya, mavjud uzunlik va to‘rlar orasidagi joy tekshiriladi. Davriy profilli to‘g‘ri sterjen uchun boshlang‘ich ankerlash bahosi max[(0,7·fyd/fcd + 11)·Ø, 20·Ø, 250 mm]. Taqqoslash ustun chetidan sterjen uchigacha amalga oshiriladi. Beton turi, zo‘riqish zonasi, ulash, yopishish va tugunlar haqiqiy sharoitda tasdiqlanishi kerak. Qalinligi 700 mm va undan katta plitalar ushbu ikki to‘rli hisob doirasidan tashqarida. Asosiy bandlar 163–172, 376, 387, 391–405, 415, 418 va 497. [Formulalar bilan PDF](https://main.tmsiti.uz/media/FILES/shnk/%D0%A8%D0%9D%D2%9A_2.03.01-24.pdf).

### Cheklovlar va eksport

**Gruntning chegaraviy yuk ko‘tarishi, zamin va bino birgalikdagi ishi, sirpanish, ag‘darilish, buralish, darz, seysmik tugunlar va to‘liq ankerlash hisobi bajarilmaydi.** Tanlangan to‘r poydevorning AR yoki IFC variantini o‘zgartirmaydi. Bu yerdagi tekis tasma hisobi plitaning ikki o‘qli sonli tahlilini almashtirmaydi. Po‘lat massasi uchun 7 850 kg/m³ qabul qilingan. Ilgak, ustma-ust ulash, kesish va chiqindi qo‘shilmagan. Miqdorlarni buyurtma uchun ishlatmang.

**PT-01** pastki va yuqori to‘rlarni, **PT-02** tayanch natijalarini, **PT-03 va PT-04** sterjenlar jadvalini, **PT-05** tekshiruv qaydlarini ko‘rsatadi. Boshqa geometriyada varaqlar soni o‘zgaradi. DXF da PT_XB, PT_YB, PT_XT, PT_YT qatlamlarini yoqing. PT_REVIEW qatlamida chiqarilmagan tagliklar qayd etiladi. CSV faylida birikma bo‘yicha barcha qiymatlar bor. Chizma uchun SVG yoki **JEYA_A3.html** dan foydalaning. A3 gorizontal, 100% masshtab, hoshiyasiz chop eting.

## Tekshiruv

Node.js 24 bilan `node --test "test/*.test.cjs"` ni bajaring. `python checks/padrc.py` standart Python kutubxonasi orqali boshlang‘ich reaksiyalardan qayta hisoblaydi. To‘rtta sinov modelida 394 ta kontakt holati va to‘liq tayanch yo‘qolgan 2 ta holat tekshiriladi. Bu usulda integral, qiya kesim ekstremumi va sterjenlar soni boshqa hisob yo‘li bilan solishtiriladi. `node checks/padbrowser.cjs` uchun Playwright kerak. **JEYA_BROWSER** qiymati chrome, oflayn fayl uchun **JEYA_SINGLE** qiymati 1. Muhandislik ekspertizasi va haqiqiy obyekt bo‘yicha qabul sinovlari ochiq qolgan.
