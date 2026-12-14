# JEYA Project

JEYA Project — yer chegarasi va o‘zbekcha topshiriqdan uchta bosh reja variantini tayyorlaydigan oflayn dastur. Tanlangan binoning konturini chizing, har qavatga xonalar, eshik, deraza va zinapoya joylashtiring, tom va poydevorni sozlang. Shu modeldan qavat chizmalari, 3D ko‘rinish va BIM jadvalini oling.

## VII bosqich · Elastik tayanchlar va ustun tugunlari

[JEYA-Turgunlik.zip](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Turgunlik.zip) · [Bitta HTML fayl](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Turgunlik.html) · [23 varaqli A3 albom](examples/Chinor-Turgunlik-A3.pdf) · [JSON v8](examples/chinor-turgunlik.json) · [Hisob usullari va manbalar](TURGUNLIK.md)

1. **JEYA-Turgunlik.html** faylini oching. Yuqoridagi loyiha nomini bosing va **Zamin turg‘unligi** ni tanlang. Mavjud bino uchun **Muhandislik → Zamin / KR → Turg‘unlik** da elastik tayanchlarni yoqing.
2. Grunt, yuk birikmalari va materiallarni tekshiring. Tayanchni tanlang. ZT varaqlarida siljish, cho‘kish, reaksiyalar, vertikal yuk ko‘tarish, sirpanish va chetga nisbatan momentlarni ko‘ring. **Tugunlar** bo‘limi tanlangan ustun kesimini, to‘g‘ri ankerlash imkonini va qo‘shimcha po‘lat miqdorini ko‘rsatadi.
3. **Chizmalar** da 5 ta KR, 7 ta H, 5 ta PT, 4 ta ZT va 2 ta TU varag‘i bor. Bu sonlar «Chinor» misoliga tegishli. ZIP tarkibida oflayn dastur, tahrirlanadigan loyiha, SVG, A3 HTML, CSV, DXF va qo‘llanmalar bor. PDF yuqorida alohida berilgan.

**Qurilish uchun yaroqsiz.** Namuna parametrlari shartli. L shaklli konturdan tashqaridagi ikki element hisobga kirmagan. Elastik tayanchlar statik modelda ishlaydi. Spektr bikr tayanchlarda qoladi. Seysmik zamin qarshiligi, to‘liq ag‘darilish va siljish sirtlari, seysmik tugunlar hamda obyekt geologiyasi alohida muhandislik tekshiruvini talab qiladi.

![Chinor · Ustun bilan taglik tutashuvining kesimi](examples/chinor-turgunlik.png)

## VI bosqich · Taglik armaturasi

[JEYA-Taglik.zip](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Taglik.zip) · [Bitta HTML fayl](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Taglik.html) · [17 varaqli A3 albomi](examples/Chinor-Taglik-A3.pdf) · [JSON v7](examples/chinor-taglik.json) · [Hisob usullari va manbalar](TAGLIK.md)

1. **JEYA-Taglik.html** faylini oching. Loyiha nomini bosib **Taglik armaturasi** ni tanlang. Mavjud binoda **Muhandislik → Zamin / KR → Taglik armaturasi** oynasida **Hisobga kiritish** ni tanlang.
2. Grunt, taglik, yuk birikmalari, beton va armatura qiymatlarini tekshiring. **Hisoblash** ni bosing. P-1 dan P-11 gacha tayanchni tanlab, bosib ezish, kesilish, egilish va X/Y bo‘yicha pastki hamda yuqori to‘rlarni ko‘ring.
3. **Variantlarni solishtirish** orqali taglik o‘lchami va diametrni ko‘rib chiqing. **Qo‘llash** tanlangan variantni qoralamada hisoblaydi. **PT varaqlari** tugmasidan chizmalarni, **ZIP** tugmasidan SVG, DXF, CSV va A3 HTML ni oling. Parametrlar **Qoralamaga → Saqlash** orqali loyiha tarixiga kiradi.

**Qurilish uchun yaroqsiz.** Namunaviy 2,3 × 2,3 m o‘lcham taqqoslash uchun tanlangan. Dastlabki 2 × 2 m namuna avvalgidek ochiladi. Talablarni bajarmagan taglik uchun to‘r chizilmaydi. Karkasning joriy armaturasida 25 ta element kesim tekshiruvidan o‘tmagan. Ushbu modul gruntning chegaraviy qarshiligi va butun binoning xavfsizligini tasdiqlamaydi.

![Chinor · Taglikning pastki va yuqori to‘rlari, X va Y kesimlari](examples/chinor-taglik.svg)

## V bosqich · Zamin va spektr

[JEYA-Zamin.zip ni yuklab oling](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Zamin.zip) · [Hisob usullari, manbalar va cheklovlar](ZAMIN.md) · [Chinor · JSON v6](examples/chinor-zamin.json)

1. ZIP faylini papkaga oching. **JEYA-Zamin.html** faylida yuqoridagi loyiha nomini bosib **Zamin va spektr** ni tanlang. Mavjud binoda **Muhandislik → Zamin / KR** ni oching.
2. **Geologiya** da grunt qatlamlari va yer osti suvini, **Poydevor** da taglik o‘lchamlari va xizmat yukini tekshiring. «Chinor» da P-5 burchagida 163,88 kPa bosim kiritilgan 160 kPa chegaradan oshadi.
3. **Spektr** da T va Sa jadvalini kiriting yoki CSV yuklang. X va Y bo‘yicha SRSS yoki CQC natijalarini ko‘ring. **Me’yorlar** da LexUZ asosidagi 10 ta ShNQ, 6 ta arxiv QMQ va vazirlik katalogidagi 139 ta qo‘shimcha kodni qidiring. Katalog tahrirlari hisob uchun tasdiqlanmagan.
4. **Hisoblash → Chizmalar** orqali A3, SVG, DXF, CSV yoki ZIP oling. Parametrlarni **Qoralamaga → Saqlash** orqali saqlang. «Chinor» papkasidagi A3 PDF albomida beshta konstruktiv chizma va yettita hisob varag‘i bor.

**Dastlabki hisob va ishchi chizma loyihasi. Qurilish uchun yaroqsiz.** Geologiya va spektr namunaviy. Hisob mahkamlangan tayanchlar bilan bajariladi. Alohida tagliklarga G + λQ xizmat yuki beriladi. Bu variant AR poydevorini almashtirmaydi. Spektral cho‘qqilar armatura va poydevor hisobiga kiritilmaydi. Zaminning chegaraviy qarshiligi, teshib o‘tish, taglik armaturasi hamda me’yorlarga muvofiqlik alohida tekshirilishi kerak.

![Chinor · Alohida tagliklar va kesim](examples/chinor-zamin.png)

## IV bosqich · Karkas hisobi

Model ustun va rigellar uchun chiziqli elastik tahlil, yuk kombinatsiyalari, ekvivalent statik seysmik kuchlar, tebranish davrlari va bo‘ylama armaturaning dastlabki tanlovini bajaradi. **Qurilish uchun yaroqsiz.** Namuna hududga, gruntga yoki O‘zbekiston me’yorlariga moslab tasdiqlanmagan.

[Oflayn dastur va «Chinor» hisobini yuklab oling](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Structural.zip) · [Hisob usuli va cheklovlar](HISOB.md) · [Tahrirlanadigan namuna](examples/chinor-structural.json)

### Karkas hisobini sinab ko‘rish

1. Arxivni oching. **JEYA-Structural.html** faylini ishga tushiring. Yuqoridagi loyiha nomi orqali **Karkas namunasi → Hisob** ni tanlang. Mavjud loyiha uchun **Muhandislik → Hisob** ni bosing.
2. Parametrlarni tekshiring. Maydon yuki G ga plita, pardoz va boshqa doimiy yuklarni kiriting. Karkasning o‘z og‘irligi avtomatik qo‘shiladi. Q vaqtinchalik yukni bildiradi. Har bir sathga bir xil qiymatlar qo‘llanadi.
3. X va Y bo‘yicha seysmik koeffitsiyentlar, material xossalari va kombinatsiyalarni tahrirlang. **Hisoblash** ni bosing. Parametr o‘zgarsa, natijalar yangidan hisoblanguncha eksport va chizmaga o‘tkazish yopiladi.
4. **Karkas** da siljishlarni, **Seysmika** da qavatlararo siljishlar va tebranish davrlarini, **Tayanchlar** da reaksiyalarni ko‘ring. **Ichki kuchlar** da GQ kombinatsiyasi uchun 1-qavatdagi R-6 rigelini tanlang. **Armatura** da chizilgan va hisobdan olingan variantni solishtiring.
5. **A3 hisobot** chop etiladigan HTML faylini, **CSV** esa barcha kombinatsiyalardagi tayanch reaksiyalari va element uchlaridagi kuchlarni saqlaydi. Namunadagi olti varaqli PDF arxivning **Chinor** jildida.
6. **Qoralamaga** faqat parametrlarni qaytaradi. **Chizmaga qo‘llash** tanlansa, tasdiqdan so‘ng ustun va rigel guruhlarining har biri uchun umumiy mos diametr kiritiladi. Muhandislik muharririda **Saqlash** ni bosing. **Eksport → JEYA · JSON** orqali nusxa oling.

![Chinor · Yuk kombinatsiyalari bo‘yicha mavjud bo‘ylama armaturaning kesimdagi talab nisbati](examples/chinor-structural.png)

Namuna 33 ta tugun, 11 ta mahkamlangan tayanch, 22 ta ustun va 30 ta rigeldan iborat. Dastlabki to‘rtta Ø16 sterjen bilan **25 ta element** berilgan yuklar bo‘yicha kesim tekshiruvidan o‘tmaydi. To‘liq hisobning boshqa mezonlari, jumladan qiya kesim, buralish, ustuvorlik, ankerlash va seysmik detallashtirish alohida tekshiriladi. Hisob varag‘idagi nisbatlarni loyiha xavfsizligining umumiy bahosi sifatida ishlatmang.

## III bosqich · Karkas va muhandislik tarmoqlari

[Avvalgi bosqich arxivida](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Engineering.zip) arxitektura va tarmoq namunalari, DXF, IFC4, GLB hamda beshta A3 varaq bor. Ushbu funksiyalar V bosqich dasturida ham saqlangan.

![Chinor · Ikki qavatli karkas va birinchi qavatdagi tarmoqlar](examples/chinor-engineering.png)

### Muhandislik muharriri

Tanlangan binoda **Muhandislik** tugmasini bosing. Tor ekranda tugma **KR** deb ko‘rsatiladi. **Reja**, **Qavat** va **3D** rejimlarida bino, karkas, armatura va tarmoqlar qatlamlarini alohida yoqish mumkin. Mavjud loyihaga misol qo‘shmasdan ishlash uchun loyiha nomidan **Karkas namunasi** ni oching yoki [chinor-engineering.json](examples/chinor-engineering.json) faylini yuklang.

1. **Karkas** oynasida X va Y uchun 2–12 tadan o‘q koordinatasini metrda, o‘sish tartibida va bo‘sh joy bilan ajratib kiriting. Masofalar binoning mahalliy chap yuqori burchagidan o‘lchanadi. X o‘ngga, Y pastga ortadi. Barcha qavatlarda to‘r va kesimlar bir xil. Kesim o‘lchamlarini millimetrda kiriting.
2. **Armatura** bo‘limida bo‘ylama sterjen va xomut diametri, eng katta qadam va beton himoya qatlamini millimetrda sozlang. Har bir kesimda to‘rtta bo‘ylama sterjen bor. Xomut uzunligi o‘q bo‘yicha to‘g‘ri to‘rtburchak perimetridan olinadi. Po‘lat massasi uchun 7 850 kg/m³ qabul qilingan. Ankerlash, ilgaklar, bukish uchun tuzatmalar, ulash va chiqindi hisobga olinmagan.
3. **Tarmoqlar** bo‘limida qavatni tanlang. **+** orqali suv, oqova suv, isitish, elektr yoki ventilyatsiya yo‘nalishini yarating. **Rejada chizish** orqali nuqtalarni belgilang va **Tugatish** tugmasini bosing. Yoki X Y Z ni metrda, har bir nuqtani yangi qatorda yozing. Har kesmada bitta koordinata o‘zgaradi. Tik kesma uchun X va Y ni saqlab, qavat tagidan o‘lchanadigan Z ni o‘zgartiring. Kvadrat gabarit millimetrda beriladi. Uzunlik markaziy chiziq bo‘yicha hisoblanadi.
4. **Statika** uchun rigelni tanlang. Jami tekis chiziqli yukni kN/m da kiriting. O‘z og‘irligi avtomatik qo‘shilmaydi. Slayder kesimdagi ko‘ndalang kuch va eguvchi momentni ko‘rsatadi. Model bitta rigelga tegishli. Sof oraliq L, tayanchlar ustun yuzalarida deb olinadi. Har bir reaksiya qL/2, eng katta moment qL²/8. [Nazariy misol, University of Nairobi, 59-bet](https://civil.uonbi.ac.ke/sites/default/files/cae/engineering/civil/Notes%20BQS-BCM-BLE%20110%202012.pdf#page=59).
5. **Nazorat** ro‘yxatidagi yozuvni bosib tegishli qavatni oching. Karkas, tarmoq, eshik, deraza va zinaga oid tekshirilgan kesishuvlar konturga sig‘magan elementlardan alohida ko‘rsatiladi. Barcha konstruksiya, tarmoq o‘tish joylari va foydalanish uchun zarur bo‘shliqlarni mutaxassis tekshirishi lozim.
6. **KR · A3** tanlangan qavat varag‘ini, **CSV** bino bo‘yicha jadvalni chiqaradi. **Saqlash** loyiha versiyasini yaratadi. Agar **CAD / BIM** ichida ishlayotgan bo‘lsangiz, **CAD ga o‘tkazish** ni, keyin **Saqlash** ni bosing. **Eksport → JEYA · JSON** orqali tahrirlanadigan nusxa oling.

### «Chinor» loyihasini tekshirish

Ikki qavatning har birida 11 ta ustun va 15 ta rigel bor. X4 / Y1 nuqtasi L shaklidagi binoning kesib olingan burchagiga tushgani uchun shu yerda ikkala qavatda ham ustun chizilmaydi. **Nazorat** ro‘yxatida ikkita yozuv chiqadi. Ustun va rigellarning model bo‘yicha jami hajmi **21,271 m³**, armaturaning shartli massasi **1 642,57 kg**. Besh tarmoq birinchi qavatda joylashgan. Ularning markaziy chiziqlari jami **62,31 m**.

Miqdorlar sxema geometriyasidan olinadi. **Statika** bitta rigelga tegishli. **Hisob** esa karkasni bino o‘qlari bo‘yicha tahlil qiladi va alohida yuklardan foydalanadi. Oqova nishabi, gidravlika va elektr quvvati hali hisoblanmaydi. Zamin uchun alohida **Zamin / KR** oynasi ishlatiladi.

## Manba kodidan ishga tushirish

1. Repozitoriy arxivini yuklab, papkaga to‘liq oching.
2. **index.html** faylini Chrome yoki Edge brauzerida oching. Server, internet va API kaliti talab qilinmaydi.
3. Birinchi marta **Chinor hovlisi** loyihasining **B** varianti ochiladi. Uni [arxitektura muharririda](#arxitektura-muharriri) ko‘rib chiqing. Yangi loyiha uchun chapdagi **+** tugmasini bosing.
4. Topshiriq yozing va **Matndan parametrlarni olish** tugmasini bosing. Masalan, «Toshkentda 30 × 40 m, 2 qavatli uy. Budjet 1,5 mlrd so‘m». O‘lchamlarni tekshiring, kerak bo‘lsa GIS chegarasini yuklang.
5. **3 ta variant yaratish** orqali natijalarni oling. **Variantlar** bo‘limida maydonlar va xarajatni solishtiring. **Nazorat** orqali cheklovlarni o‘qing.
6. Tanlangan eskizni tasdiqlang. Keyingi bosqichda muhandislik qidiruvlari, ruxsatlar va kelishuvlar ro‘yxati ochiladi. Tahrir, eski nusxani tiklash yoki boshqa variantni tanlash tasdiqni bekor qiladi.

Loyiha nomi orqali saqlangan loyihalar, soat belgisi orqali oxirgi 40 ta holat ochiladi. 3D oynada tortish kamerani aylantiradi. Shift bilan tortish ko‘rinishni suradi. Chizg‘ich yer tekisligidagi masofani ko‘rsatadi.

## Arxitektura muharriri

![Chinor hovlisi · Birinchi qavatning tomsiz 3D ko‘rinishi](examples/chinor-ar.png)

**Chinor hovlisi** — 30 × 40 m shartli uchastkadagi ikki qavatli uy. Oldin boshqa loyihada ishlagan bo‘lsangiz, yuqoridagi loyiha nomini bosing va **Uy namunasi** tugmasini tanlang. Namuna alohida loyiha sifatida ochiladi. Uni [chinor-ar.json](examples/chinor-ar.json) faylidan ham yuklash mumkin.

1. Bosh rejada binoni tanlang va **Arxitektura** tugmasini bosing. Telefonda bu tugma **AR** deb ko‘rsatiladi. Bino tanlanmasa, dastur variantdagi birinchi binoni ochadi. Bo‘sh rejada avval **CAD / BIM** orqali bino qo‘shing.
2. **Reja** rejimida 1-qavatdagi mehmonxonani tanlang. Xona nomini o‘zgartiring va **Qo‘llash** tugmasini bosing. 2-qavatga o‘ting. Bu joyda yotoqxona qoladi, chunki har qavatning ichki rejasi alohida saqlanadi.
3. **Qavat** faqat tanlangan qavatni ko‘rsatadi. **Kesma** tom va yuqoridagi qavatlarni yashiradi. Zinapoyaning yuqori plitadagi o‘rnini tekshiring. **3D** rejimida butun binoni tashqaridan ko‘ring.
4. Bosh rejadan kirgan bo‘lsangiz, **Saqlash** tugmasini bosing. **CAD / BIM → Bino → Arxitektura** orqali kirgan bo‘lsangiz, avval **CAD ga o‘tkazish**, keyin CAD oynasida **Saqlash** tugmasini bosing.
5. **Eksport → AR · A3** orqali bino va qavatni tanlang. Har qavat uchun alohida **SVG** oling yoki **PDF** orqali chop eting.

Yangi shaklga xonalar sig‘masa, avval JSON nusxa oling. **Kontur → Qavatlarni bo‘shatish** barcha qavatlarning ichki rejasini olib tashlaydi. Xatoni **Ctrl+Z** orqali qaytaring. Joriy reja yoki 3D ko‘rinishni saqlash uchun kamera belgisini bosing.

### Bino va qavat parametrlarini o‘zgartirish

Xona, eshik yoki deraza yaratish uchun kerakli asbobni tanlang. Mavjud element ochilsa, ro‘yxat yonidagi **+** belgisini bosing. Qiymatlarni kiritib, **Qo‘shish** tugmasini tanlang. Mavjud element tahririni **Qo‘llash** orqali qabul qiling. Oxirgi amalni **Ctrl+Z** bilan bekor qilish mumkin.

| Element | Qanday tahrirlanadi | Nimalarga e’tibor berish kerak |
| --- | --- | --- |
| Kontur | Tayyor shaklni tanlang yoki **Yangi kontur chizish** orqali 3–32 ta nuqta belgilab, **Konturni yopish** tugmasini bosing. | Qirralar o‘zaro kesishmasin. Kontur barcha qavatlarga tegishli. Yangi shakl ichiga mavjud xonalar va zina sig‘ishi kerak. |
| Xona | Qavatni tanlang. Xona nomi, yuqori chap burchagining X va Y koordinatalari, eni va bo‘yini kiriting. | Xonalar to‘g‘ri to‘rtburchak shaklida. Ular bir-biriga tegishi mumkin, lekin ustma-ust tushmasligi kerak. |
| Eshik va deraza | Tashqi yoki xona devorini tanlang. Masofani devor boshidan soat yo‘nalishida o‘lchang. En, balandlik va deraza tokchasi sathini kiriting. | Eshik poldan boshlanadi. Tutash devorlarda o‘rin qo‘shni devorga ham o‘tadi. Bir devordagi o‘rinlar bir-birini qoplamasin. |
| Zina | Pastki qavatda X, Y, en, bo‘y va pog‘onalar sonini kiriting. | Zina rejaning yuqori tomoniga ko‘tariladi. Yuqori plitada avtomatik ravishda o‘rin ochiladi. Ikkala qavatda ham zina xona devorini kesib o‘tmasligi kerak. |
| Tom | Yassi, bir nishabli yoki ikki nishabli tomni tanlab balandligini belgilang. | Yassi tomda bu qiymat qalinlikni, nishabli tomda eng baland nuqtaning yuqori qavat ustidan ko‘tarilishini bildiradi. |
| Poydevor | Plita, lentasimon yoki poydevorsiz variantni tanlang. Chuqurlikni, lenta uchun enini ham belgilang. | Lenta konturdan ichkariga qarab quriladi. Tor joylarda uning eni sig‘masligi mumkin. |

**Kontur** bo‘limida to‘rtburchak, L, U, T va burchagi kesilgan shakllar bor. Aniq chizma uchun **Kontur nuqtalari** maydoniga har qatorda X va Y qiymatlarini bo‘sh joy bilan ajratib kiriting. Birinchi nuqtani oxirida takrorlamang. Dastur chizilgan shaklni CAD oynasida berilgan en va bo‘yga moslaydi.

Xona va zina koordinatalari metrda, burilishdan oldingi binoni o‘rab turgan to‘rtburchakning yuqori chap burchagidan o‘lchanadi. X o‘ngga, Y pastga ortadi. Bino o‘lchami o‘zgarsa, tashqi kontur unga moslashadi. Ichki elementlar metrdagi qiymatlarini saqlaydi.

**Xona → Pastki qavatdan nusxa** tanlangan qavatning xonalari va eshik-derazalarini pastki qavatdagi ma’lumotlar bilan almashtiradi. Zina alohida tahrirlanadi. Xonani o‘chirsangiz, uning devorlariga biriktirilgan eshik va derazalar ham o‘chadi.

### Namuna hisobini tekshirish

L shaklidagi uyning umumiy o‘lchami 14 × 10 m. Burchagidan 3,5 × 3 m qism chiqarilgan. Qurilish izi 140 − 10,5 = **129,5 m²**, ikkala qavatning tashqi kontur bo‘yicha jami maydoni **259 m²**. Ikki qavatning har biri 3,3 m, tom 1,8 m. Umumiy balandlik **8,4 m**.

**A3 hisobot** har bir xonaning sof maydonini alohida ko‘rsatadi. Masalan, mehmonxonaning tashqi o‘lchami 5,8 × 4,8 m. To‘rt tomondagi 0,1 m devorlarni ayirganda 5,6 × 4,6 = **25,76 m²** qoladi. Pastdan chiqadigan zina o‘rni xona ichida bo‘lsa, u ham shu xona maydonidan ayriladi.

## CAD / BIM bilan tanishish

Quyidagi mashq uchun ichki rejasiz, to‘g‘ri to‘rtburchak shaklidagi avvalgi namuna ishlatiladi.

1. **Fayl yuklash** orqali [chinor.json](examples/chinor.json) faylini yakka holda oching va **3 ta variant yaratish** tugmasini bosing. Shartli 30 × 40 m uchastka uchun B varianti ochiladi.
2. **CAD / BIM → Bino** orqali 14 × 10 m binoni tanlang. Bino markazini siljiting, burchakdan tortib o‘lchamni o‘zgartiring yoki doira orqali burang. X sharqqa, Y janubga ortadi. Nol nuqta hududni qamrovchi to‘rtburchakning yuqori chap burchagida. Musbat burchak soat yo‘nalishida olinadi.
3. Qavatlar sonini 2 dan 3 ga o‘zgartirib **Qo‘llash** tugmasini bosing. Umumiy maydon 280 dan 420 m² ga, balandlik 6,6 dan 9,9 m ga o‘tadi. A va C variantlarining binolari o‘zgarmaydi.
4. **BIM elementlari** bo‘limida qavatni tanlang. Ajratib chizilgan devor yoki plitani bosing. Uning belgisi, o‘lchami, hajmi va IFC GlobalId qiymati jadval bilan bog‘langan. Tasvirdagi qismlar orasidagi bo‘shliq faqat ko‘rish uchun.
5. **Cheklovlar** bo‘limida yer chegarasigacha va binolar orasidagi eng kichik masofa, maksimal balandlik, qurilish izi ulushi va FAR ni belgilang. Manba va bandni kiriting. Cheklovlar uchala variantga umumiy. Bo‘sh chegaralar baholanmaydi. Solishtirish foydalanuvchi topshirig‘iga tegishli. ShNQ/QMQ bo‘yicha ekspertiza talab qilinadi.
6. **AR · A3** orqali joriy qoralama varag‘ini ko‘ring. **Saqlash** yangi versiya yaratadi. **Loyiha tarixi → Farqi** bilan parametr va ko‘rsatkichlarni solishtiring. **Eksport** saqlangan versiyadan fayl tayyorlaydi.

| Amal | Tugma |
| --- | --- |
| Tanlash, surish, bino qo‘shish | V, H, B |
| Nusxalash, olib tashlash | Ctrl+D, Delete |
| Tanlangan binoga yaqinlashish, butun rejani ko‘rish | F, 0 |
| Tanlangan binoni qadamga surish | Yo‘nalish tugmalari, Shift bilan 10 baravar |
| Bekor qilish, qaytarish, saqlash | Ctrl+Z, Ctrl+Y, Ctrl+S |

Har bir variantda 60 tagacha bino tahriri va muharrirda 60 qadamlik bekor qilish tarixi saqlanadi. Binoning eni va bo‘yi 0,1–10 000 m, qavatlar soni 1–100, bir qavat balandligi 2–12 m. Qavatlarning balandligi va tashqi konturi bir xil. Arxitektura muharririda devorlar kontur ichiga sig‘ishi kerak.

Har bir qavatga 100 tagacha xona, jami 200 tagacha eshik va deraza, yuqoriga chiqish uchun bitta 2–100 pog‘onali zina qo‘shish mumkin. Ketma-ket ikki qavatdagi zinalar bir-birining chiqish o‘rnini to‘smasligi kerak. Bular muharrir chegaralari. Zinapoyaning qulayligi, bosh ustidagi bo‘shliq va evakuatsiya yo‘llarini mutaxassis tekshirishi zarur.

Bino chegaradan chiqsa, boshqa bino, suv yoki avtomobil yo‘li bilan kesishsa, o‘zgarish qabul qilinmaydi. Yo‘lak va maydoncha bilan tutashuvni alohida ko‘rib chiqing. Bino ko‘chirilganda yo‘llar va maydonchalar o‘z joyida qoladi. Binolar olib tashlangan uy, turar joy, jamoat, sanoat yoki shaharcha varianti qoralama bo‘lib qoladi.

## Import va eksport

| Manba | Imkoniyat va cheklov |
| --- | --- |
| Matn, TXT | Lotin va kirill yozuvidan obyekt turi, joy, o‘lcham, qavat, yo‘lak, yashil ulush, narx va budjetni ajratish. Faqat maydon kiritilsa, kvadrat taklif qilinadi. |
| KML, KMZ, GeoJSON | WGS 84 dagi bitta oddiy poligon. Koordinatalar mahalliy metrga taxminiy o‘tkaziladi. Geodezik aniqlik uchun tekshiruv zarur. |
| ASCII DXF | Yopiq poliliniya va birliklar. JEYA eksportidagi BOUNDARY qatlami qayta ochiladi. |
| JPG, PNG | O‘lcham, yorqinlik va rang statistikasi. **Chegara chizish** orqali ma’lum kesma uzunligini kiritib, tekis plandagi kontur qo‘lda belgilanadi. |
| PDF | Ayrim ochiq yoki Flate bilan siqilgan matnlar. Skanlar uchun OCR mavjud emas. |
| DWG, SHP, IFC | Faqat sarlavha yoki formatni aniqlash. Geometriya uchun mos DXF yoki GIS poligoni kerak. |

Bir fayl 32 MB gacha. Matnli geometriya chegarasi 6 MB. Loyiha o‘lchamlari 5–10 000 m, kontur 1 500 nuqtagacha. Ichki teshikli va bir nechta poligonli hududlarni oldindan tayyorlang.

| Eksport | Tarkibi |
| --- | --- |
| Zamin / KR | Alohida taglik varianti, mahalliy 3D DXF, har varaq uchun SVG, A3 HTML, hisoblar CSV va ZIP. |
| KR · A3 SVG va CSV | Qavat rejasi, armatura kesimlari, tarmoqlar uzunligi va karkas miqdorlari. Alohida CSV da bino bo‘yicha elementlar va ogohlantirishlar. |
| GP va AR · A3 SVG | Bosh reja hamda tanlangan bino va qavat rejasi, fasadi, kesimi va balandlik belgilari. AR uchun bino tomonlari 0,4 m dan katta bo‘lishi kerak. |
| DXF | Mahalliy metrlarda qatlamlar, bino belgilari, XDATA va DIMENSION o‘lchamlari. Birinchi qavat uchun `AR_01_*` qatlamlari ochiq. Yuqori qavatlarni (`AR_02_*` va hokazo), `AR_ROOF` va `AR_FOUNDATION` qatlamlarini alohida yoqing. Karkas va armatura uchun `KR_01_*`, tarmoqlar uchun `MEP_01_*` qatlamlarini qavatga qarab yoqing. Qayta import faqat hudud chegarasini oladi. |
| IFC4 | Yer, bino, qavatlar, devorlar va plitalar. Parametrik modelda xonalar (IfcSpace), eshik, deraza, ularning o‘rinlari, zina, tom va tanlangan poydevor saqlanadi. Ustun va rigellar IfcColumn, IfcBeam sifatida, tarmoq kesmalari IfcBuildingElementProxy sifatida beriladi. Oddiy binoga qobiq sig‘masa, IfcBuildingElementProxy ishlatiladi. |
| BIM · CSV | Har elementning qavati, turi, belgisi, IFC GlobalId, o‘lchamlari va hajmi. Soddalashtirilgan obyektning tashqi hajmi material sarfini bildirmaydi. |
| GLB | Arxitektura, karkas va tarmoq gabaritlarining 3D geometriyasi. Bino tugunlarida IFC identifikatori va parametrlar saqlanadi. |
| Hisobot, CSV, PNG va JPG | A3 HTML hisobot, taxminiy xarajat jadvali va joriy ko‘rinish. PDF uchun **Chop etish / PDF** ni tanlang. Masshtabni saqlash uchun A3 gorizontal, 100%, hoshiyasiz chop eting. |
| GeoJSON, JEYA JSON | Geografik eksport WGS 84 koordinatalari mavjud bo‘lganda ochiladi. JEYA JSON barcha variantlardagi bino tahrirlarini saqlaydi. |

Modelda tashqi devor 200 mm, har bir xona ichkarisidagi devor 100 mm, qavat tagidagi plita 180 mm deb olingan. Tutash xonalarda har ikki xonaning devori bor. IFC4 dagi xona maydoni tashqi o‘lchamlar bo‘yicha beriladi. BIM jadvalida devor hajmidan eshik va derazalar, plitadan zina o‘rni ayriladi. Tom va zinapoya yaxlit hajm sifatida hisoblanadi. Material sarfi uchun qatlamlar va konstruktiv yechimlar alohida hisoblanishi kerak.

IFC4 va GLB da armatura ma’lumotlari ustun va rigelga bog‘langan. Alohida sterjen va xomutlar chiziqlarini DXF yoki muharrirda ko‘ring. DXF, IFC4 va GLB mahalliy koordinatalardan foydalanadi. Geodezik bog‘lash uchun nazorat nuqtalari kerak.

## Hisoblash chegaralari

- Bog‘, yakka uy, turar joy majmuasi, jamoat binosi, sanoat, yo‘l va shaharcha uchun uchtadan parametrik sxema ishlatiladi. Murakkab konturda asosiy obyektlar poligon ichiga sig‘adigan to‘rtburchakka joylanadi. Kirish yo‘li va qoldiq maydonni mutaxassis ko‘rishi zarur.
- Maydon balansida qoplamalarning kesishgan qismi bir marta hisoblanadi. Binolar, yo‘llar, maydonchalar va suvdan qolgan yer loyihaviy yashil hudud deb olinadi. Bu joydagi mavjud daraxtlarning o‘lchovi emas. Katta hududdagi daraxtlar soni ko‘rgazmali tarzda 340 ta bilan chegaralangan.
- Dastlabki qiymat hajm, shartli koeffitsiyent va foydalanuvchi belgilagan bazaviy narx ko‘paytmalaridan yig‘iladi. Bazaviy narx 0 bo‘lsa, pul qiymati ko‘rsatilmaydi. **Chinor bog‘i** sun’iy misol bo‘lib, narx va budjet ham namunaviy.
- JEYA Supervisor buyruq turini kichik mahalliy Naive Bayes modeli bilan ajratadi. Parametrlarni qoidalar bilan tekshiradi va variantlarni maqsad, xarajat hamda yashil ulush bo‘yicha saralaydi. Erkin generativ AI, tasdiqlangan ShNQ/QMQ bazasi, to‘liq me’yoriy tekshiruv va mutaxassis imzosi keyingi bosqichlarga kiradi.

## Saqlash

Dastur ma’lumotlarni brauzerning IndexedDB bazasida saqlaydi. Tashqi xizmatga yubormaydi. Bir vaqtning o‘zida bitta oynada ishlang. Brauzer profili, manzil yoki fayl joyi o‘zgarsa mahalliy tarix ochilmasligi mumkin. Ko‘chirishdan oldin **Eksport → JEYA JSON** orqali nusxa oling. Taglik armaturasi sozlamalari mavjud bo‘lsa JSON v7, zamin va spektr bilan v6, faqat karkas hisobi bilan v5, faqat muhandislik modeli bilan v4, qolganlari v3 shaklida eksport qilinadi. Hisob natijalari JSON da saqlanmaydi. Hisob oynasi ochilganda ular yangidan olinadi. Har bir JSON nusxa yangi loyiha sifatida ochiladi. U model identifikatorini, variantni, parametrlarni, konturni, CAD tahrirlarini, arxitektura parametrlarini, mavjud karkas va tarmoq sozlamalarini hamda cheklovlarni saqlaydi. v1 dan v7 gacha nusxalar o‘qiladi. Bir model nusxalari IFC identifikatorlarini saqlab qoladi. Tasdiq, tarix, ilovalar va asl fayllar ko‘chmaydi. Asl materiallarni saqlab qo‘ying.

## Ishlab chiquvchilar uchun

Node.js 24 bilan tekshirilgan. Dastur ishlashi uchun npm kerak emas.

```sh
node --test "test/*.test.cjs"
node tools/standalone.cjs
```

Ikkinchi buyruq barcha resurslarni **JEYA-Project.html** ichiga yig‘adi. Ushbu faylni alohida ko‘chirib ishlatish mumkin.

Karkas hisobini NumPy va SciPy yordamida mustaqil tekshirish mumkin. Nazorat dasturi boshqa usul bilan bikrlik matritsasini yig‘adi va «Chinor» natijalarini solishtiradi.

```sh
python -m pip install numpy scipy
python checks/space.py
python checks/site.py
python checks/padrc.py
python checks/stability.py
```

DXF ni mustaqil tekshirish uchun Python va ezdxf kerak.

```sh
python -m pip install ezdxf==1.4.5
python checks/dxf.py
```

Ixtiyoriy brauzer sinovi uchun Playwright va Chromium kerak.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node checks/browser.cjs
node checks/architecture.cjs
node checks/padbrowser.cjs
```

O‘rnatilgan Chrome uchun JEYA_BROWSER o‘zgaruvchisini chrome qiymatiga, bitta faylli nusxani tekshirish uchun JEYA_SINGLE ni 1 ga sozlang.

Avtomatik sinovlar geometriya, import va eksport, CAD tahrirlari, parametrik arxitektura, karkas, armatura, statika, tarmoqlar, kesishuvlar, tasdiq, tarix, IFC identifikatorlari, element hajmlari va cheklovlarni qamrab oladi. DXF uchun ezdxf tekshiruvi alohida bajariladi. Haqiqiy obyekt, AutoCAD, Revit va mustaqil IFC tekshiruvchisida qabul sinovlari ochiq qolmoqda.

[Keyingi bosqichlar](ROADMAP.md) · [Lucide belgilarining litsenziyasi](LUCIDE-LICENSE.txt)
