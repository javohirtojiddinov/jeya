# JEYA Project · Zamin, spektr va konstruktiv chizmalar

**V bosqich.** Muhandis binodagi karkasni, alohida taglik variantini va gorizontal elastik spektrni bitta oynada tahlil qiladi. [Karkas hisobi](HISOB.md) shu modelning yuklari, kesimlari va bikrligini beradi. [Chinor namunasi](examples/chinor-zamin.json) faqat dastur va usullarni tekshirish uchun tuzilgan. **Ushbu natijalar qurilish uchun yaroqsiz.**

## Ishlash tartibi

1. [Arxivni ochib](https://github.com/javohirtojiddinov/jeya/raw/refs/heads/feature/jeya-project/downloads/JEYA-Zamin.zip) **JEYA-Zamin.html** faylini ishga tushiring. Loyiha nomidan **Zamin va spektr** ni tanlang. Mavjud bino uchun **Muhandislik → Zamin / KR** ni oching. Karkas o‘qlarini tekshiring. **Hisob** bo‘limida yuklar va materiallarni kiriting.
2. **Geologiya** bo‘limida maydon, hisobot manbasi, yer osti suvi chuqurligi hamda 1–12 ta qatlamni kiriting. **Poydevor** da tayanchni reja yoki jadvaldan tanlang. Hamma tayanch uchun taglik o‘lchamlari umumiy. Suv sathi va poydevor chuqurligi bir xil shartli yer sathidan pastga o‘lchanadi.
3. **Spektr** bo‘limida jadval manbasini yozing yoki UTF-8 CSV, TSV, TXT faylini yuklang. Fayl hajmi 64 000 baytgacha. Birinchi ustun davr T (s), ikkinchisi Sa (g). **Chinor/Spektr-namuna.csv** fayli orqali importni sinang. O‘nli vergul ishlatilsa, ustunlarni nuqtali vergul yoki bo‘sh joy bilan ajrating. Mintaqa va gruntning seysmik toifasini loyiha ma’lumotidan alohida tanlang.
4. **Me’yorlar** oynasida kod, mavzu yoki yo‘nalish bo‘yicha qidiring. Masalan, QMQ 2.01.03-19 avvalgi raqami bo‘yicha yangi hujjatni toping. **Arxiv** filtrida bekor qilish hujjatini tekshiring. **O‘qildi** belgisi faqat loyiha qaydi sifatida saqlanadi.
5. **Hisoblash** tugmasini bosing. Har bir varaqda **Nazorat** yozuvlarini tekshiring. Noto‘g‘ri qiymatlarni tuzating. Tahrirdan so‘ng avvalgi natijalar tozalanadi. Hisob qaytadan bajarilmaguncha natijalar eksporti yopiladi.
6. **Chizmalar** da varaqlarni tanlang. **Qoralamaga** va **Saqlash** orqali sozlamalarni modelga yozing. CAD ichida avval **CAD ga o‘tkazish** ni bosing. **Eksport → JEYA JSON** orqali tahrirlanadigan nusxa saqlanadi. JSON v6 dagi siteStudy tarkibiga kirish ma’lumotlari va o‘qilgan hujjat belgilari kiradi. Model ochilganda hisob natijalari qaytadan yaratiladi.

## Chizmalar va eksport

![Chinor · Poydevorlar rejasi, kesimi va P-5 bo‘yicha ogohlantirish](examples/chinor-zamin.png)

«Chinor» uchun 11 ta taglik, 22 ta ustun va 30 ta rigel bor. L shaklidagi konturga sig‘magan ikki ustun hisobdan tashqarida. G + Q uchun P-5 da eng katta burchak bosimi 163,88 kPa bo‘lib, namunadagi 160 kPa chegaradan yuqori. Eng katta taxminiy cho‘kish 10,81 mm. Karkasning joriy armaturasi bilan 25 ta element IV bosqichdagi kesim tekshiruvidan o‘tmagan. Dastur ushbu muammolarni varaqlarda saqlaydi.

| Namuna varaqlari | Mazmuni |
| --- | --- |
| KR-01 | Tagliklar rejasi va kesimi, o‘qlar, o‘lchamlar, sathlar, beton hajmi va tekshirish belgilari |
| KR-02, KR-03 | Har qavat uchun ustun va rigellarning joylashuvi va belgilari |
| KR-04, KR-05 | Joriy ustun va rigel kesimlari, bo‘ylama sterjenlar, xomutlar, beton va po‘lat jadvali |
| H-01, H-02 | Geologik kesim, suv sathi, taglik kuchlari, kontakt bosimi va cho‘kish |
| H-03, H-04, H-05 | Spektr, qavat kuchlari va siljishlari, shakllar, kiritilgan nuqtalar va Wᵢ |
| H-06, H-07 | LexUZ bo‘yicha ro‘yxat, o‘qilganlik belgisi va loyiha bo‘yicha ogohlantirishlar |

Boshqa binoda qavatlar va jadval qatorlari soniga qarab varaqlar avtomatik ko‘payadi. **SVG** tanlangan varaqni saqlaydi. **A3 albom** vektorli HTML hujjat beradi. Hoshiyasiz A3 gorizontal, 100% masshtab, kolontitullarsiz chop eting. **ZIP** barcha SVG, HTML, CSV va DXF fayllarini bir joyga yig‘adi. Tarqatma arxivdagi PDF va JSON «Chinor» uchun oldindan tayyorlangan.

**DXF** faylidagi 3D chiziqlar bino mahalliy koordinatalarida metrda berilgan. Rejaning Y yo‘nalishi CAD uchun akslantiriladi. KR_GRID o‘qlarni, KR_PAD va KR_STEM taglik va poydevor ustunlarini, KR_REVIEW qayta ko‘riladigan tagliklarni ajratadi. Qavatga mos COLUMN va BEAM qatlamlari karkasni ko‘rsatadi. BAR va TIE qatlamlarini yoqsangiz sterjen va xomutlarning o‘q chiziqlari ko‘rinadi. XDATA yozuvlari manba element bilan bog‘laydi. Ushbu DXF alohida konstruktiv variant. Umumiy AR, IFC va GLB eksportida avvalgi arxitektura poydevori qoladi.

**CSV** faylida qatlamlar, hisob parametrlari, to‘rt burchakdagi bosimlar, qatlamdan cho‘kish hissasi, spektral nuqtalar, tebranish shakllari, tayanch reaksiyalari, adabiyotlar va izohlar mavjud. Ajratkich nuqtali vergul. O‘nli kasrlar vergul bilan yoziladi.

Armatura chizmasi modelda saqlangan diametrlardan foydalanadi. Yangi diametrni tanlash uchun **Hisob → Armatura** bo‘limida natijani tekshirib, tasdiqlang va **Zamin / KR** ni qayta oching. Ankerlash, bukish radiusi, ilgaklar, ulash uzunliklari, poydevor armaturasi va seysmik tugun detallari alohida ishlab chiqiladi. Miqdorlarni buyurtma yoki ishlab chiqarish uchun ishlatmang.

## O‘zbekiston me’yorlari bo‘yicha ma’lumotnoma

JEYA tarkibidagi tanlangan hujjatlar 2026-12-14 kuni LexUZ manbalari bilan solishtirildi. Raqam, mavzu yoki kalit so‘z bo‘yicha lotin va kirill yozuvida oflayn qidiring. Hujjat raqami oxiridagi yil va buyruqning kuchga kirish sanasi farq qilishi mumkin. Loyiha uchun so‘nggi tahrirni, qo‘llanish doirasini va istisnolarini rasmiy manbada qayta tekshiring. O‘qilganlik belgisi muhandislik ekspertizasini almashtirmaydi.

| LexUZ hujjati | Mavzu | Hisob raqami | Kuchga kirgan sana | Tanlangan bandlar | Almashtirilgan hujjatlar |
|---|---|---|---|---|---|
| [ShNQ 1.02.09-21](https://lex.uz/uz/docs/-7206078) | Qurilish uchun muhandislik-geologiya izlanishlari | 311 | 2024-11-05 | 8, 14-bandlar | ShNQ 1.02.09-15 |
| [ShNQ 2.02.01-24](https://lex.uz/uz/docs/-7480344) | Bino va inshootlarning zaminlari | 341 | 2025-04-09 | 67, 92–94-bandlar | ShNQ 2.02.01-19 |
| [ShNQ 2.01.07-21](https://lex.uz/uz/docs/-7744437) | Yuklamalar va ta’sirlar | 302 | 2025-10-01 | 13, 21–22-bandlar | QMQ 2.01.07-96 |
| [ShNQ 2.01.03-26](https://lex.uz/uz/docs/-8540314) | Seysmik hududlarda qurilish | 417 | 2026-10-16 | 28–29, 37–40, 45–47-bandlar | QMQ 2.01.03-19 |
| [ShNQ 2.03.01-24](https://lex.uz/uz/docs/-7058054) | Beton va temir-beton konstruksiyalar | 263 | 2024-07-22 | 375–378, 494-bandlar | QMQ 2.03.01-96 |
| [ShNQ 1.03.03-23](https://lex.uz/uz/docs/-6905975) | Qurilish obyektlarini loyihalashtirish | 247 | 2024-04-29 | 10, 12–14-bandlar | ShNQ 1.03.01-16, QMQ 1.03.03-97 |
| [ShNQ 2.03.11-24](https://lex.uz/uz/docs/-7413179) | Bino va inshootlarning qurilish konstruksiyalarini korroziyadan himoya qilish | 336 | 2025-02-28 | 7, 10-bandlar | QMQ 2.03.11-96 |
| [ShNQ 2.02.03-21](https://lex.uz/uz/docs/-7082660) | Qoziqli poydevorlar | 271 | 2024-08-26 | 8–10-bandlar | QMQ 2.02.03-12 |
| [ShNQ 2.01.06-25](https://lex.uz/uz/docs/-7780243) | Seysmik hududlarda baland binolarni loyihalash | 375 | 2025-10-15 | 2, 23–25-bandlar | — |
| [ShNQ 1.04.01-23](https://lex.uz/uz/docs/-6998488) | Bino va inshootlarning texnik holatini o‘rganish va monitoring qilish tartibi | 260 | 2024-06-21 | 20-bob, 8-§ | ShNQ 1.04.01-22, ShNQ 2.01.15-05 |

Arxivdagi oltita QMQning kuchi tegishli yangi buyruqning 2-bandiga ko‘ra bekor qilingan. Asosiy ro‘yxatda eski raqamni kiritsangiz, uning o‘rniga qabul qilingan hujjat topiladi. «Arxiv» filtrida QMQning o‘zi va uni bekor qilgan buyruqqa havola ko‘rsatiladi.

**Katalog** bo‘limida [Qurilish va uy-joy kommunal xo‘jaligi vazirligi ro‘yxatidan](https://gov.uz/oz/mc/pages/shaharsozlik-normalari-va-qoidalari) 139 ta qo‘shimcha kod uchun qisqa qidiruv mavzulari berildi. Ulardan 105 tasi ShNQ va 34 tasi QMQ. Katalogdagi tahrirlarning huquqiy holati tasdiqlanmagan. Ular hisobga, belgilash ro‘yxatiga va H-06 varag‘iga kirmaydi. Rasmiy ro‘yxat ochilganda zarur bo‘lsa kodni sahifada qidiring. Amal qilish muddatini, o‘zgartirish va bekor qilish hujjatlarini LexUZ orqali solishtiring. Bu tanlangan indeks to‘liq yoki avtomatik yangilanadigan huquqiy baza emas.

### Seysmik hisob chegaralari

[ShNQ 2.01.03-26](https://lex.uz/uz/docs/-8540314) hisobiy seysmikligi kamida 6 ball bo‘lgan hududlar uchun. Transport va gidrotexnika inshootlari, atom elektr stansiyalari uning doirasidan chiqarilgan. Maxsus holatlarda qo‘shimcha tadqiqot talab etiladi.

- 28–29-bandlar bo‘yicha 40 m dan baland binolar, yangi konstruktiv yechimlar hamda ommaviy qurilishga mo‘ljallangan 40 m gacha bo‘lgan obyektlar uchun dinamik hisob zarur. Dastur faqat model balandligi bo‘yicha eslatma beradi.
- 37–39-bandlar va 9-jadvalda Wᵢ o‘lchamsiz koeffitsiyent. U davr (s), 3-jadvaldagi mintaqa indeksi (I–IV) va grunt toifasiga bog‘liq. JEYA oraliq qiymatlarni chiziqli interpolatsiya qiladi. I–II toifalar uchun 0,32 va III toifa uchun 0,40 minimumni qo‘llaydi. 39-banddagi istisno faqat yuk ko‘tarish qobiliyatini keyin dinamik usulda tekshirish sharti bilan bog‘liq. Dastur bu istisnoni qo‘llamaydi.
- Elastik tezlanish spektri Sa (g) alohida kiritiladi. Wᵢ ni Sa o‘rnida qo‘llamang. 40-banddagi zamin va poydevor moslashuvchanligi mahkamlangan tayanchli modelda hisobga olinmagan.
- 45-band bo‘yicha T₁ > 0,4 s bo‘lganda odatda kamida uchta tebranish shakli olinadi. 46–47-bandlardagi CHH-1 uchun maxsus yuk birikmasi va reduksiya koeffitsiyenti alohida tekshiriladi.

Qatlamlar, suv sathi va gruntning hisobiy xossalarini maydon izlanishlaridan oling. Armatura himoya qatlami haqidagi qaydlar 376 va 378-bandlarning ayrim quyi chegaralarini qamrab oladi. Yozuv chiqmagani me’yorga muvofiqlikni tasdiqlamaydi.

## Geologiya va alohida tagliklar

Har bir mahkamlangan tayanchga markazlangan to‘g‘ri to‘rtburchak taglik moslanadi. Ushbu variant arxitektura modelidagi lenta yoki yaxlit poydevordan alohida saqlanadi. Tekis yerning shartli sathi va karkasning mahkamlangan tugunlari 0,000 m da deb olinadi. Barcha tayanchlarga bitta grunt kesimi va bir xil taglik o‘lchamlari beriladi. Tabiiy sharoit o‘zgaruvchan bo‘lsa, bu farazni alohida tekshiring.

- B va L taglikning X va Y bo‘yicha o‘lchamlari, D yer yuzasidan taglik ostigacha chuqurlik, t taglik qalinligi. Qiymatlar metrda kiritiladi. Taglik yuzi A = BL. Taglik ustidagi poydevor ustuni chizmadagi ustun bilan bir xil Aᶜ kesimga ega.
- Grunt qatlamlari yuqoridan pastga tartiblanadi. Har bir qatlam uchun qalinlik, tabiiy hamda suvga to‘yingan hajmiy og‘irlik γ va γsat (kN/m³), yon deformatsiyasi cheklangan siqilish moduli M (MPa) va mutaxassis bergan ruxsat etilgan yalpi samarali kontakt bosimi (kPa) kerak. D qatlam chegarasiga tushsa pastki qatlam tanlanadi. Kiritilgan kontakt chegarasi ShNQ bo‘yicha hisoblangan R ni avtomatik bermaydi.
- σ(h) — h chuqurlikkacha qatlamlar og‘irligidan tabiiy to‘liq vertikal bosim. Suv sathidan yuqorida γ, pastida γsat ishlatiladi. Suv chuqurligi w uchun taglikdagi gidrostatik bosim u = 9,81·max(D − w, 0) kPa. Dastlabki samarali bosim σ′₀ = σ(D) − u. Yer osti suvi faqat gidrostatik muvozanatda deb olinadi. Suv oqimi, kapillyar zona va suv sathining vaqt bo‘yicha o‘zgarishi alohida baholanadi.
- Tayanchning xizmat yuki reaksiyalari (Rx, Ry, Rz, Rmx, Rmy, Rmz) karkasning G + λQ holatidan olinadi. λ ni foydalanuvchi belgilaydi. Spektral javoblarning ishorasiz cho‘qqilari qo‘shilmaydi. Qayta to‘ldirilgan grunt og‘irligi tabiiy kesimdagi kabi deb qabul qilinadi. γc — IV bosqichdagi beton hajmiy og‘irligi. Taglik ostiga keltirilgan samarali vertikal kuch N = Rz + γc[At + Aᶜ(D − t)] + (A − Aᶜ)σ(D − t) − uA.
- Reaksiyalar taglik ostiga keltirilganda Mx = Rmx − D·Ry va My = Rmy + D·Rx. Yuqoriga yo‘nalgan zamin reaksiyasi uchun ex = −My/N, ey = Mx/N. Taglik ostidagi chiziqli bosim epyurasida to‘rtta burchak uchun q = (N/A)(1 ± 6ex/B ± 6ey/L). Eng katta qiymat kiritilgan kontakt chegarasi bilan solishtiriladi.
- Tagliklar ustma-ust tushsa, karkas tayanchi cho‘zilsa, N ≤ 0 yoki burchakda bosim nolga yetsa, tegishli taglik bosimi va cho‘kishi berilmaydi. Bunday holatlarni muhandis alohida hisoblaydi. Birorta taglikning qiymati aniqlanmasa, tegishli umumiy maksimum ham chiqarilmaydi.
- Taxminiy cho‘kish uchun qnet = N/A − σ′₀ olinadi. Taglikdan pastga z chuqurlikda kuchlanish orttirmasi Δσ(z) = qnet·BL / [(B + z)(L + z)] bo‘yicha baholanadi. Bu FHWA 2V:1H yaqinlashuvidir. Har qatlamdagi Δσ(z)/M qiymati kiritilgan kesim doirasida chuqurlik bo‘yicha integrallanadi. Δσ kPa, M MPa va z m da ishlatilsa, natija mm da chiqadi. Qatlam hissalari qo‘shiladi. Qatlam oxirida boshlang‘ich orttirmaning 10 foizidan ko‘pi qolsa yoki qnet manfiy bo‘lsa, dastur cho‘kish qiymatini bermaydi. 10 foiz chegarasi ushbu dasturdagi hisobni cheklash sharti bo‘lib, me’yoriy mezon sifatida qo‘llanmaydi.

Bu taxminiy usul zaminning chegaraviy yuk ko‘tarishini, qisman tutashuvni, qo‘shni tagliklar ta’sirini, suv o‘zgarishidan qo‘shimcha cho‘kishni, seysmik barqarorlikni, sirpanish va ag‘darilishni, teshib o‘tish va egilishni yoki taglik armaturasini tekshirmaydi. Qatlamlarning haqiqiy xossalari, zamin–inshoot o‘zaro ta’siri va tegishli me’yorlar bo‘yicha to‘liq hisob talab etiladi.

### Manbalar

- [ShNQ 2.02.01-24, 94–116-bandlar va 118–120-bandlar](https://lex.uz/uz/docs/-7480344). Grunt qarshiligi, nomarkaziy yuk va cho‘kish bo‘yicha amaldagi tartibni loyiha uchun alohida tekshirish kerak. Dasturdagi M va 2V:1H taxmini ushbu bandlardagi deformatsiya modullari va kuchlanish taqsimoti hisobini almashtirmaydi.
- [FHWA, Soils and Foundations, 75–76-betlar](https://www.fhwa.dot.gov/engineering/geotech/pubs/nhi06088.pdf#page=75) — qatlam og‘irligi, g‘ovak suvi va samarali bosim.
- [FHWA, Shallow Foundations, 5-17-tenglama](https://www.fhwa.dot.gov/engineering/geotech/pubs/010943.pdf#page=84) — chuqurlik bo‘yicha qo‘shimcha kuchlanish taqsimoti. [Taglik va qayta to‘ldirilgan grunt og‘irliklari](https://www.fhwa.dot.gov/engineering/geotech/pubs/010943.pdf#page=119).
- [North Carolina DEQ, hisob misoli, 10–11-qadamlar](https://www.deq.nc.gov/coal-ash/coalashexcavationplansnov2014/colon-mine-site/colon-calculations/download#page=16) — yon deformatsiyasi cheklangan siqilish moduli bilan qatlamning cho‘kishini hisoblash.

## Elastik javob spektri

«Chinor» spektri dastur sinovi uchun sun’iy tuzilgan. U yer uchastkasining seysmik bahosini yoki ShNQ bo‘yicha tayyor koeffitsiyentlarni ifodalamaydi. Muhandis berilgan so‘nish nisbatiga mos elastik psevdotezlanish spektrini kiritadi. X va Y yo‘nalishida bir xil jadval qo‘llanadi. T soniyada, Sa esa erkin tushish tezlanishi g ga nisbatan beriladi. Hisobda g = 9,80665 m/s².

- Jadvalda 2–256 ta nuqta bo‘lishi kerak. Davrlar qat’iy o‘sadi. T va Sa nuqtalari orasida chiziqli interpolyatsiya ishlaydi. Talab qilingan tebranish davri jadvaldan tashqarida bo‘lsa, hisob to‘xtaydi.
- Dastur so‘ralgan 1–48 ta shakldan modelda mavjudlarini oladi. Karkas tagi mahkamlangan. Dinamik massa erkin tugunlarning gorizontal X va Y siljishlarida jamlangan. Vertikal va burilish inersiyasi kiritilmagan. IV bosqichning statik tahlili avvalgidek alohida ishlaydi.
- Massaga normallangan shakl uchun φᵢᵀ M φᵢ = 1. a yo‘nalishdagi qatnashuv koeffitsiyenti Γᵢₐ = φᵢᵀ M rₐ, samarali massa esa Γᵢₐ². i-shakldagi ishorali yuk pᵢₐ = M φᵢ Γᵢₐ Sa(Tᵢ) g. Dastur K uᵢₐ = pᵢₐ ni yechib, siljishlar va tayanch reaksiyalarini tiklaydi. Shu yo‘nalishdagi taglik kuchi Vᵢₐ = Γᵢₐ² Sa(Tᵢ) g. Har shakl uchun taglik kuchi ishorali reaksiyalar yig‘indisiga qarshi tekshiriladi.
- SRSS bo‘yicha R = √ΣRᵢ². CQC bo‘yicha R = √ΣᵢΣⱼρᵢⱼRᵢRⱼ. Barcha shakllarning so‘nish nisbati ξ bir xil deb olinadi. r = min(Tᵢ,Tⱼ)/max(Tᵢ,Tⱼ) uchun ρᵢⱼ = 8ξ²r^(3/2) / ((1+r)((1−r)² + 4ξ²r)). ξ faqat CQC korrelyatsiyasiga ta’sir qiladi. Sa jadvali avtomatik tuzatilmaydi. Davrlar yaqinlashsa SRSS tanlanganda ogohlantirish beriladi.
- Qavatlararo siljish uchun ustun uchlaridagi siljishlar farqi, qavat kesuvchi kuchi uchun mazkur va yuqoridagi sathlarning ishorali kuchlari avval har bir tebranish shaklida hisoblanadi. Keyin shakllar birlashtiriladi. Qavat sathida mos ustunlar bo‘yicha eng katta siljish va nisbiy siljish olinadi. Jami taglik kuchi alohida tayanchlardagi musbat maksimumlarni qo‘shish orqali topilmaydi.
- Shakllarda qatnashgan massa har yo‘nalish uchun alohida tekshiriladi. Namuna chegarasi 90%. Bu sozlanadigan diagnostika mezoni. Shakllar sonini tanlash, QMQ yoki ShNQ bo‘yicha talablarni aniqlash, zamin bilan birgalikdagi ish, tasodifiy ekssentrisitet, reduksiya va hisobiy kombinatsiyalarni mutaxassis tekshiradi.
- Spektral natijalar alohida yo‘nalishlar uchun amplituda baholaridir. Ularning ishorasi va bir vaqtda yuz berishi noma’lum. Ushbu qiymatlar armatura yoki poydevor hisobiga ishorali statik yuk o‘rnida o‘tkazilmaydi.

### «Chinor» sinov qiymatlari

12 ta shakl va 5% so‘nishli CQC uchun X bo‘yicha samarali massa 98,5484%, Y bo‘yicha 99,4098%. Taglikdagi kuch X bo‘yicha 483,8906 kN va Y bo‘yicha 481,6738 kN. Shakllar soni 6 ga tushirilsa Y bo‘yicha massa 89,8363% bo‘ladi va dastur 90% chegarasiga yetilmaganini qayd etadi. Sonlar faqat namuna modelini qayta tekshirish uchun.

### Manbalar

- [OpenSees, modal qatnashuv va samarali massa](https://opensees.github.io/OpenSeesDocumentation/user/manual/analysis/modalProperties.html)
- [OpenSees, javob spektridan modal siljish](https://opensees.github.io/OpenSeesDocumentation/user/manual/analysis/responseSpectrumAnalysis.html)
- [NASA-HDBK-7005, teng so‘nishda CQC korrelyatsiyasi, 5.32-tenglama](https://snebulos.mit.edu/projects/reference/NASA-Generic/NASA-HDBK-7005.pdf#page=110)
- [FEMA P-1051, shakllar javoblarini birlashtirish, PDF 114-bet](https://www.fema.gov/sites/default/files/2020-07/fema_nehrp-seismic-provisions-examples_p-1051_7-2016.pdf#page=114)
- [ShNQ 2.01.03-26, mahalliy talablarni alohida tekshirish uchun 38–47-bandlar](https://lex.uz/uz/docs/-8540314)

## Qayta tekshirish

Node.js 24 bilan loyiha ildizida `node --test "test/*.test.cjs"` ni ishga tushiring. NumPy va SciPy o‘rnatilgan muhitda `python checks/space.py` hamda `python checks/site.py` ni bajaring. Ikkinchi tekshiruv mustaqil bikrlik matritsasi va tebranish shakllarini ishlatadi. CQC uchun ossillyatorlar kovariatsiyasi, taglik burchaklari uchun bosim muvozanati, cho‘kish uchun sonli integrallash qo‘llanadi. Uch spektr holati va ikki xil grunt kesimida 11 tadan tayanch solishtiriladi. Bunday sinovlar dasturdagi hisobni tekshiradi. Haqiqiy maydon ma’lumotlarini va konstruktiv yechimni loyiha muhandisi tekshiradi.
