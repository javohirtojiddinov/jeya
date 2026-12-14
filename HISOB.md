# JEYA Project · Karkas hisobi

Ushbu modul temir-beton karkasning dastlabki tahlili uchun mo‘ljallangan. Yuklar, grunt, me’yoriy koeffitsiyentlar va material xossalari loyiha bo‘yicha mustaqil tasdiqlanishi lozim. Model haqiqiy obyekt qurilishi uchun yaroqlilik xulosasini bermaydi.

## Hisobga kiritiladigan ma’lumotlar

| Kattalik | «Chinor» qiymati | Ma’nosi |
| --- | ---: | --- |
| E, ν | 30 GPa, 0,2 | Beton elastiklik moduli va Puasson koeffitsiyenti |
| γ | 25 kN/m³ | Karkasning hajmiy og‘irligi |
| G, Q | 6 va 2 kN/m² | Karkasdan boshqa doimiy va vaqtinchalik maydon yuklari |
| ψ | 0,3 | Seysmik og‘irlikda ishtirok etadigan Q ulushi |
| Cs X, Cs Y | 0,08 va 0,08 | Har bir yo‘nalish uchun ekvivalent statik koeffitsiyent |
| k | 1 | Qavatlar bo‘yicha taqsimotda balandlik darajasi |
| fcd, fyd | 17 va 350 MPa | Beton va po‘latning hisobiy mustahkamliklari |
| Eng kam As, sof oraliq | 0,2% va 25 mm | Foydalanuvchi belgilagan kesim shartlari |

Bu qiymatlar faqat sun’iy sinovga tegishli. Cs magnituda, hududning seysmik bali yoki bevosita yer tezlanishini ifodalamaydi. Dastur joy nomiga qarab qiymat tanlamaydi. Qavatlar uchun plita, tom, devor, jihozlar va pardoz yuklarini mutaxassis keltirilgan maydon yukiga qo‘shadi. **Statika** oynasidagi bitta rigelga berilgan q bu hisobga qo‘shilmaydi.

## Geometriya va bikrlik

Karkasning umumiy to‘ri bino mahalliy o‘qlarida olinadi. Z yuqoriga, X va Y reja o‘qlari bo‘ylab yo‘naladi. Binoning bosh rejadagi burilish burchagi yuk yo‘nalishlarini geografik koordinatalarga aylantirmaydi. Qavat tagidagi ustun to‘liq qavat balandligida, rigel esa ustun o‘qlari orasida modellashtiriladi. Geometrik hajmlar alohida chizmadan olinadi. Ular tugunlar orasidagi hisob uzunligiga ko‘paytirilgan kesim yuzasidan farq qilishi mumkin.

- Tugundagi noma’lumlar uchta siljish va uchta burilish. Ustun tubi oltala yo‘nalishda mahkamlangan. Rigel va ustunlar tutashuvi bikr, qavatda alohida bikr disk kiritilmagan.
- Element ikki tugunli chiziqli elastik Euler–Bernulli sterjeni. To‘liq beton kesimi asosida bo‘ylama, ikki o‘qdagi egilish hamda to‘g‘ri to‘rtburchakning Sen-Venan buralish bikrligi olinadi. Armatura diametri o‘zgarishi yalpi beton bikrligini o‘zgartirmaydi.
- Mahalliy x boshlanishdan oxirga qaragan. Rigelda z yuqoriga, y esa global Z bilan mahalliy x ning vektor ko‘paytmasi bo‘ylab qaraydi. Ustunda mahalliy y va z mos ravishda bino X va Y yo‘nalishlarida.
- Yuklar va tugunlarning ekvivalent momentlari hisobga olinadi. Chegaraviy shartlardan keyin K u = F tizimi masshtablangan Xoleskiy usuli bilan yechiladi. To‘rtta asosiy yuk uchun bitta matritsa ajratmasi ishlatiladi. Mahalliy uch kuchlari Kₑ uₑ − fₑ dan tiklanadi.
- Hisob 180 ta erkin tugun va 24 ta kombinatsiya bilan cheklangan. Uzilgan karkas, yetishmayotgan tayanch yoki qoniqarsiz muvozanatda dastur xato beradi.

## Yuklarni taqsimlash

1. Qavatning yalpi tashqi konturi 80 × 80 katak markazida tekshiriladi. Har bir ichki markazning ulushi eng yaqin rigel o‘qiga beriladi. Masofa teng bo‘lsa ulush teng bo‘linadi. Jami ulush aniq poligon maydoniga keltiriladi. Ichki bo‘shliqlar ayrilmaydi. Bu plitaning konstruktiv hisobini almashtirmaydigan taxminiy taqsimot.
2. Ulushdan olingan kuch shu rigel uzunligiga bir tekis yoyiladi. Karkasning o‘z og‘irligi har bir elementning chizmadagi beton hajmidan olinib, hisob uzunligiga taqsimlanadi. G va Q foydalanuvchi qiymatlari bino bo‘ylab bir xil.
3. Qavatdagi Wᵢ = Gᵢ + ψQᵢ. Rigel og‘irligi va sirt yukidan kelgan ulush ikki uchga teng, ustun og‘irligi yuqori tugunga beriladi. X va Y uchun alohida V = Cs × ΣWᵢ. Har qavat kuchi Fᵢ = V × Wᵢ hᵢᵏ / Σ(Wⱼ hⱼᵏ). hᵢ taglikdan o‘lchanadi. Har qavatda Fᵢ tugun og‘irliklariga mutanosib taqsimlanadi.
4. Har bir kombinatsiya kiritilgan koeffitsiyentlar bilan G, Q, X va Y yechimlarining chiziqli yig‘indisidir. Namunada GQ = 1,35G + 1,5Q. Qolgan sakkizta qatorda G + 0,3Q bilan ±X ± 0,3Y yoki ±0,3X ± Y ishlatiladi. ψ ni tahrirlash kombinatsiyadagi Q koeffitsiyentlarini o‘zgartirmaydi.
5. Δ/h bir o‘qdagi qo‘shni sath tugunlarining gorizontal siljish farqi moduli va qavat balandligi nisbatidir. Alohida X, Y natijalari va kombinatsiya natijalarini farqlang. Yuklarning qo‘llanish sohasi va me’yoriy siljish chegaralari avtomatik tekshirilmaydi.

## Erkin tebranishlar

Tugun massasi W / 9,80665 bo‘yicha kN·s²/m da olinadi. Faqat gorizontal ikki siljish inersiyasi mavjud. Vertikal va burilish erkinliklari bikrlik yechimida saqlanadi. B matritsasi gorizontal erkinliklarga massalarning kvadrat ildizlarini joylashtiradi. Bᵀ K⁻¹ B ning eng katta xos qiymatlari 1/ω² ga teng. T = 2π/ω. Ortogonallik va xos vektorlar qoldig‘i tekshiriladi. Dastlabki oltitagacha shakl uchun davr, chastota va har yo‘nalishdagi samarali massa ulushi chiqadi.

Tebranish davrlari Cs ni belgilamaydi. Javob spektri va SRSS yoki CQC birlashtirish [Zamin va spektr](ZAMIN.md) oynasida alohida bajariladi. Vertikal seysmik ta’sir, tasodifiy ekssentrisitet va vaqt bo‘yicha dinamik tahlil kiritilmagan.

## Ichki kuchlar va armatura

Uchlaridagi natijalar va oraliqdagi to‘qqizta kesim baholanadi. Rigelda Vz = 0 bo‘lgan joy va ikki o‘qli egilish nisbatining ichki maksimumlari ham tekshiriladi. Turli kombinatsiyalardagi alohida maksimal N, My va Mz qiymatlari birgalikdagi talab sifatida ishlatilmaydi.

Bir guruhda hamma elementga mos diametr bo‘lmasa yoki gravitatsiya hamda ±X, ±Y ishorali yuklar yetishmasa, umumiy diametrni chizmaga qo‘llab bo‘lmaydi. Bu boshlang‘ich tekshiruv kombinatsiyalar to‘liqligini kafolatlamaydi. «Chizmaga qo‘llash» diametrni kichraytirishi ham mumkin. Barcha qavatlarga ta’sir qilishini hisobga olib, o‘zgarishni alohida ko‘rib chiqing.

### To‘rtta sterjen uchun kesim tekshiruvi

Hisob bir xil diametrdagi to‘rtta burchak sterjenini tekshiradi. Nomzod diametrlar 12, 14, 16, 18, 20, 22, 25, 28 va 32 mm. Har bir kesim uchun eng kichik mos diametr va barcha mos diametrlar ro‘yxati qaytadi. Mos variant topilmasa tanlov bo‘sh qoladi. Chizilgan diametr ham alohida tekshiriladi. Chizmadagi barcha bir turli elementlarga umumiy diametr tanlashda ularning ruxsat etilgan ro‘yxatlari kesishmasi olinadi.

- Geometriya millimetrda, hisobiy mustahkamliklar fcd va fyd MPa da beriladi. Mustahkamliklar allaqachon hisobiy qiymatlar deb olinadi. Dastur material ishonchlilik koeffitsiyentlarini qaytadan qo‘llamaydi. Model oddiy beton uchun fck ≤ 50 MPa deb faraz qiladi. Dastur fck ni mustaqil aniqlamaydi.
- Sterjen markazining chetdan masofasi d′ = c + Øxomut + Ø/2. Jami yuza As = πØ². As/(bh) foydalanuvchi kiritgan eng kam ulushga yetishi kerak. Har ikki yo‘nalishda sterjenlar orasidagi sof masofa musbat va kiritilgan qiymatdan kam bo‘lmasligi kerak.
- N musbat bo‘lsa siqilish, manfiy bo‘lsa cho‘zilish. Kombinatsiya va kesim nuqtasi bir xil bo‘lgan N (kN), My va Mz (kN·m) qiymatlari birga tekshiriladi. Mahalliy My uchun h kesim balandligi, Mz uchun h kesim eni olinadi.
- Neytral o‘q chuqurligi u ≤ h bo‘lganda betonning siqilish bloki qalinligi 0,8u va kuchlanishi fcd. Blokdagi sterjen qismining yuzasi va birinchi momenti ayiriladi. Betonning cho‘zilishdagi ishtiroki olinmaydi. Siqilgan chetdan y masofadagi po‘lat deformatsiyasi 0,0035(1 − y/u), kuchlanishi Esε bo‘lib, ±fyd bilan chegaralanadi. Es = 200 000 MPa. Kuchlar muvozanatidan u topiladi. Momentlar kesim markaziga nisbatan yig‘iladi.
- Chegaraviy o‘q bo‘ylab cho‘zilish kuchi Nt = As·fyd, siqilish kuchi Nc = (bh − As)·fcd + As·min(350 MPa, fyd). Nc da 0,00175 bir tekis siqilish deformatsiyasi qabul qilingan. To‘liq siqilish sohasi uchun u = h dagi (N, M) nuqtasi bilan (Nc, 0) orasida chiziqli interpolyatsiya ishlatiladi.
- N o‘z qiymatida saqlangan holda ikkala o‘q uchun MyRd va MzRd topiladi. O‘q bo‘ylab foydalanish darajasi N ≥ 0 da N/Nc, N < 0 da |N|/Nt. Ikki o‘qli egilish ko‘rsatkichi |My|/MyRd + |Mz|/MzRd. Ikki ko‘rsatkichning kattasi olinadi. Har bir tekshirilgan kesim va kombinatsiyada natija 1 dan oshmasligi kerak. N chegaradan chiqsa moment qarshiligi hisoblanmaydi va diametr rad etiladi. N aynan chegarada bo‘lsa faqat ikkala moment ham nol bo‘lganda bu tekshiruvdan o‘tadi.

Rigelda N o‘zgarmas va q pastga yo‘nalgan tekis yuk bo‘lganda My(x) = My(0) + Vz(0)x − qx²/2, Mz(x) = Mz(0) − Vy(0)x. Har bir diametr va kombinatsiyada tayanchlar orasidagi eng katta ikki o‘qli nisbat uchun oraliq uchlari hamda q > 0 bo‘lsa, oraliqqa tushadigan x = [Vz(0) ± Vy(0)·MyRd/MzRd]/q nuqtalari tekshiriladi. Ustunlarda o‘q bo‘ylab kuch o‘zgaradi, shuning uchun ko‘rsatkichlar tanlangan kesim nuqtalarida tekshiriladi.

Ushbu soddalashtirilgan usulda ikki o‘qli egilish ifodasining darajasi doim 1, siqilishdagi oxirgi qism esa to‘g‘ri kesma deb qabul qilingan. U mahalliy me’yorlar asosida tasdiqlanmagan. Qiya kesim, buralish, ustuvorlik, ikkinchi tartib ta’sirlari, darz, egilish chegarasi, ankerlash, ulash, siquvchi xomutlar, tugunlar va seysmik plastiklik alohida tekshirilishi zarur.

[The Concrete Centre, Concise Eurocode 2, 5.6.3 va 6.1, 32 va 36–37-betlar](https://www.concretecentre.com/TCC/media/TCCMediaLibrary/Events/Online%20course/CCIP_Concise_EC2.pdf#page=46) · [JRC, Walraven, beton bloki, 16-slayd](https://eurocodes.jrc.ec.europa.eu/sites/default/files/2022-06/EN1992_1_Walraven.pdf#page=16) · [JRC, po‘latning elastiklik moduli](https://eurocodes.jrc.ec.europa.eu/sites/default/files/2022-06/Bridge_Design-Eurocodes-Worked_examples-main_only.pdf#page=126)

## Qayta tekshirish

`node --test "test/*.test.cjs"` ichki sinovlarni, `python checks/space.py` esa NumPy va SciPy orqali mustaqil hisobni bajaradi. Python tekshiruvi dastur tayyorlagan tugunlar, o‘qlar va yuklarni qabul qiladi. U bikrlikni global koordinatalarda Gauss integratsiyasi orqali qayta yig‘adi va boshqa yechish usuli bilan tekshiradi. Bu sinov sxema va real bino orasidagi moslikni, tanlangan Cs ni yoki armatura usulining me’yoriy maqomini tasdiqlamaydi.

«Chinor» uchun 132 erkinlik darajasi, 4 yuk holati, 9 kombinatsiya va 6 tebranish shakli tekshirilgan. G = 2 085,7725 kN, Q = 518 kN va W = 2 241,1725 kN. Har ikkala yo‘nalishda V = 179,2938 kN. Birinchi tebranish davri taxminan 0,4083 s. 1-qavat R-6 rigelida GQ ostida chizilgan kesim uchun hal qiluvchi nisbat taxminan 1,957. Bu sun’iy masalaning qayta sinov qiymatlari.

## Usul bo‘yicha manbalar

- [Duke University, H. P. Gavin, fazoviy sterjen bikrlik matritsasi, 12-bet](https://people.duke.edu/~hpgavin/cee421/frame-finite-def.pdf#page=12)
- [TU Delft, Euler–Bernulli elementi va virtual ish](https://teachbooks.tudelft.nl/computational-modelling/structural_linear/euler_bernouilli.html)
- [JRC, yuk kombinatsiyalarini tuzish misoli, 112-bet](https://eurocodes.jrc.ec.europa.eu/sites/default/files/2021-12/handbook3.pdf#page=112)
- [FEMA, ekvivalent seysmik kuch, 85-bet](https://www.fema.gov/sites/default/files/2020-07/fema_earthquake-resistant-design-concepts_p-749.pdf#page=85)
- [FEMA, qavatlar bo‘yicha taqsimot, 8.16-tenglama](https://www.fema.gov/sites/default/files/2020-08/fema55_volii_combined_rev.pdf#page=125)
- [University of Memphis, ko‘p erkinlik darajali tizimlar dinamikasi](https://www.ce.memphis.edu/7119/PDFs/FEAM_Notes/Rev-Topic04-StructuralDynamicsofMDOFSystemsNotes.pdf#page=11)
- [OpenSees, modal qatnashuv va samarali massa](https://opensees.github.io/OpenSeesDocumentation/user/manual/analysis/modalProperties.html)

Manbalar usullarni izohlash uchun berilgan. Loyiha joyiga tegishli amaldagi me’yorlar, muhandislik izlanishlari va vakolatli muhandisning mustaqil tekshiruvi talab etiladi.
