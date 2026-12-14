# VII bosqich · Zamin turg‘unligi va ustun tuguni

**Eskiz. Qurilish uchun yaroqsiz.** Bu modul yagona grunt kesimi ustidagi markaziy ustunli to‘g‘ri to‘rtburchak tagliklarni dastlabki tahlil qiladi. Natijalarni obyektga tatbiq qilish uchun muhandislik-geologik izlanishlar, yuklar, amaldagi me’yorlar va konstruktor tekshiruvi talab qilinadi.

## Boshlash

1. Loyiha nomini bosing va **Zamin turg‘unligi** namunasini oching. Mavjud binoda **Muhandislik → Zamin / KR → Turg‘unlik** orqali **Elastik tayanchlar** ni tanlang.
2. Qatlamlar, suv sathi, xizmat bosimi chegarasi, taglik o‘lchami, grunt va kontakt parametrlarini tekshiring. Hisobiy qiymatlar manbasini yozing. «Ha, modelga mos» faqat berilgan farazlar mos kelganda tanlanadi. Bu tanlov ekspert tasdig‘i bermaydi.
3. **Hisoblash** ni bosing. P-1…P-11 tugmalari orqali tayanchni tanlang. **Tugunlar** shu tayanchning kesimi va sterjenlarini ko‘rsatadi. **Taglik armaturasi → Variantlarni solishtirish** har bir yangi taglik o‘lchamida prujinalar, karkas va reaksiyalarni yangidan hisoblaydi. Saralash faqat taglik po‘latini qamraydi. Tanlovdan keyin tugun va karkasni alohida tekshiring.
4. **Qoralamaga** ni, so‘ng muhandislik muharririda **Saqlash** ni bosing. JEYA JSON v8 fayliga faqat model va kirish parametrlari yoziladi. Eski v1–v7 loyihalar elastik rejim yoqilmaguncha o‘z usulini saqlaydi. Taglik armaturasini o‘chirish elastik rejimni ham o‘chiradi.

## Ikki hisob sxemasi

- **Muhandislik → Hisob** va modal spektr hisobida tayanchlar bikr. CQC yoki SRSS spektral maksimumlari ishorali statik birikmalarga qo‘shilmaydi.
- **Zamin / KR → Elastik tayanchlar** rejimida karkasning G, Q, X, Y holatlari, kesim kuchlari, taglik, armatura va tugunlar birgalikda qayta hisoblanadi. X va Y ekvivalent statik gorizontal ta’sirlardir. Ular dinamik grunt modelini ifodalamaydi.
- ZT-01 va ZT-02 ikkala sxemani solishtiradi. ZT-03 va keyingi varaqlarda belgilovchi kombinatsiyalar va hisob tafsilotlari beriladi. TU varaqlarida tugunlar va qo‘shimcha sterjenlar jadvali bor. DXF dagi `TU_MAIN` va `TU_TIE` qatlamlari dastlab yashirilgan. `TU_REVIEW` qatlamida chizilmagan tugunlar belgilangan. Dinamik hisoblar haqida [ZAMIN.md](ZAMIN.md) da o‘qing.

### Prujinalar

B va L mahalliy X va Y bo‘yicha o‘lcham, A = B × L, D taglik ostigacha chuqurlik. Har bir tayanch ostida 3 siljish va 3 burilish prujinasi bor. Qattiq taglik ostida bir tekis taqsimlangan mustaqil prujinalarning integrali quyidagicha.

| Yo‘nalish | Bikrlik | Birlik |
| --- | --- | --- |
| X, Y | kh A | kN/m |
| Z | ks A | kN/m |
| X va Y atrofida | ks A L² / 12 va ks A B² / 12 | kN·m/rad |
| Z atrofida | kh A (B² + L²) / 12 | kN·m/rad |

Vertikal koeffitsiyent oynada **kv**, hisob jadvali va kodda **ks** deb yoziladi. Qo‘lda kiritilgan qiymatlar kN/m³ da. Avtomatik rejimda ks = 1000 / Σ(Iᵢ / Mᵢ), bu yerda Iᵢ qatlamdagi 2V:1H ta’sir integrali (m), Mᵢ siqilish moduli (MPa). Grunt profili oxirida qo‘shimcha bosimning 10 % dan ortig‘i qolsa avtomatik hisob to‘xtaydi. Bu statik yaqinlashuv. Gorizontal koeffitsiyent kh alohida kiritiladi. Ikkalasini geotexnik asoslaydi.

Tayanchdan pastga D masofadagi bikr ulanish uchun kichik siljishlar (ux − Dθy, uy + Dθx, uz), burilishlar o‘zgarishsiz. Karkasga Tᵀ diag(k) T qo‘shiladi. G holatida taglik, ustun osti va ko‘mmaning suv bosimi chegirilgan og‘irligidan qazishgacha bo‘lgan samarali bosim × A ayiriladi. Karkasga qaytarilgan reaksiyaga bu yuk takror kiritilmaydi. Prujina siljishi va qatlamlar cho‘kishini bir-biriga qo‘shmang. Qo‘shni tagliklar orasidagi grunt, so‘nish, inersiya va nolinear tutashuv hisoblanmagan.

## Zamin bo‘yicha chegaralar

`Rx, Ry, Rz, mx, my` karkasga ta’sir qiluvchi tayanch reaksiyalari. Taglik ostida N = Rz + G koeffitsiyenti × samarali qo‘shimcha og‘irlik, H = √(Rx² + Ry²), Mx = mx − D Ry, My = my + D Rx. ex = −My/N va ey = Mx/N. Suv bosimining G bilan birga ko‘paytirilishi model farazi. Turli suv sathlari, ko‘tarilish va qulay yuklarning alohida kombinatsiyalari muhandis tomonidan tekshiriladi.

To‘liq tutashuv uchun N musbat, Rz manfiy bo‘lmasligi va 6|ex|/B + 6|ey|/L < 1 bo‘lishi kerak. Tagliklar kesishsa yoki bitta tayanchda xizmat yuki yoki birikma ostida tutashuv buzilsa, butun chiziqli modelni qayta ko‘rish zarur. Taglik va tugun armaturasi chiqarilmaydi. Chiziqcha yoki bo‘sh katak hisoblanmagan qiymatni bildiradi.

**Yuk ko‘tarish.** [ShNQ 2.02.01-24](https://lex.uz/uz/docs/-7480344) 141, 142, 150-bandlar, 27, 29, 32–35-formulalar, 12-jadval. Faqat X = Y = 0 birikmalari. Foydalanuvchi yassi gorizontal taglik, teng ko‘mma, barqaror drenajlangan bir jinsli zamin, qo‘shimcha sirt yuki va yon bosim yo‘qligini ko‘rsatadi. Ikki o‘q tekshirilgani uchun taglik ostida kamida max(B,L) chuqurlikkacha bir qatlam talab qilinadi. Zaif pastki qatlam alohida tekshiriladi.

- b′ va l′ sifatida B − 2|ex| va L − 2|ey| ikki tartibda olinadi. Har birida to‘liq H ishlatiladi. Kichikroq qarshilik tanlanadi. Bu ikki yo‘nalishli dastlabki baho.
- δ = atan(H/N). H/N < sin φI va to‘liq jadval oralig‘i zarur. φI 5°–35°, δ 0°–25° chegarasidagi mavjud tugunlar orasida ikki chiziqli interpolatsiya qo‘llanadi. Qavsli chegaraviy nuqtalar, 40° qatori va ekstrapolyatsiya ishlatilmaydi.
- η = max(1, l′/b′). ξγ = 1 − 0,25/η, ξq = 1 + 1,5/η, ξc = 1 + 0,3/η. η > 5 bo‘lsa uchala koeffitsiyent 1.
- Nu = b′l′ (Nγ ξγ b′γI + Nq ξq q′ + Nc ξc cI). q′ taglik sathidagi dastlabki samarali bosim. Suv sathi D + max(B,L) dan yuqori bo‘lsa butun ta’sir qatlami uchun γI = min(γ, γsat − 9,81) qabul qilinadi. Bu soddalashtirilgan baho.
- Rd = γc Nu / γn. Changsimon bo‘lmagan qum uchun γc = 1, changsimon qum va barqaror loy uchun 0,9. II, III, IV xavf-xatar toifalari uchun γn mos ravishda 1,2, 1,15, 1,1. N/Rd xizmat yukidagi qmax va kiritilgan ruxsat bosimi nisbatidan alohida hisoblanadi.

**Sirpanish va ag‘darilish.** Sirpanish uchun 151-banddagi nisbatning faqat ishqalanish qismi H γn / (N tan δf γc) olinadi. δf taglik va grunt orasidagi ishqalanish burchagi. Aktiv va passiv bosim, tish, yopishish hamda buralish kiritilmagan. Chetga nisbatan 2|My|/(NB) va 2|Mx|/(NL) natijaviy kuchning joyini baholaydi. 1 qiymati chetga yetishni bildiradi. Tutashuv bundan oldin buzilishi mumkin. Umumiy siljish yuzalari va ag‘darilishga qarshi to‘liq hisob alohida bajariladi. X/Y qatnashgan holatlarda bu nisbatlar faqat diagnostika. 447–451-bandlardagi seysmik zamin qarshiligi, burchakning kamayishi, suyulish va qisman siqilgan zona hisobga olinmagan.

## Ustun va taglik tutashuvi

[ShNQ 2.03.01-24](https://lex.uz/uz/docs/-7058054) 376, 387, 392, 428 va 434-bandlardagi ayrim talablar, 36-jadval va [TAGLIK.md](TAGLIK.md) dagi farazlar qo‘llanadi. Birinchi qavat ustuni va to‘rlar, ustun ostining to‘qqiz kesimi, to‘g‘ri ankerlash, himoya qatlami, xomut va to‘r oralig‘i tekshiriladi. Uzluksiz davriy profilli sterjenning taglik ichidagi dastlabki talabi max((0,7 fyd/fcd + 11)d, 20d, 250 mm). Ustun osti balandligi bu uzunlikka qo‘shilmaydi. TU massasi faqat karkas sterjenlarining quyi davomi va qo‘shimcha xomutlarni qamraydi. Ilgak, bukish, ulash, chok, siklik deformatsiya, kesuvchi kuch uzatilishi va seysmik qamashni konstruktor hisoblaydi.

## «Chinor» hisobini takrorlash

Namuna sun’iy. L shaklli konturga sig‘magan ikki element hisobdan tashqarida. Taglik 2,30 × 2,30 × 0,68 m, D = 1,60 m, ustun 350 × 350 mm, ustun Ø28, rigel Ø25, fcd = 28 MPa. Bu qiymatlar faqat namuna uchun. Boshqa loyihalarning kesimlari o‘zgartirilmaydi.

- 11 tayanch, 9 birikma. X bo‘yicha eng katta siljish bikr modelda 4,355 mm, elastik modelda 12,435 mm. Y bo‘yicha 4,755 va 13,183 mm.
- P-5, GQ birikmasida N = 744,39 kN, Rd = 6463,89 kN, N/Rd ≈ 0,115. Bular obyekt uchun ruxsat etilgan yuk sifatida ishlatilmaydi.
- TU-01 da 560 mm ankerlash talabi va 572 mm mavjud joy ko‘rsatilgan. 11 ta tugun uchun 44 sterjen davomi va 121 xomut chiziladi.

`node --test test/*.test.cjs` sinovlari va `python checks/stability.py` mustaqil hisobini repozitoriy ildizida ishga tushiring. Python uchun NumPy va SciPy kerak. To‘rtta misolda grunt reaksiyalari alohida noma’lumlar sifatida hisoblanib, 396 holat va 44 vertikal yuk ko‘tarish natijasi taqqoslandi. Bitta misolda sakkizta tutashuv buzilishi bor. Sinovlar dasturdagi matematik modelni tekshiradi. Dala o‘lchovi va me’yoriy ekspertiza talab etiladi.

### Qo‘shimcha manbalar

- [FEMA P-2091](https://www.fema.gov/sites/default/files/documents/fema-p-2091-soil-structure-interaction.pdf) zamin va bino o‘zaro ta’sirining modellarini tushuntiradi.
- [OpenSees rigidLink](https://opensees.github.io/OpenSeesDocumentation/user/manual/model/mp_constraint/rigidLink.html) kichik burilishlar uchun bikr bog‘lanish kinematikasini ko‘rsatadi.
- [HISOB.md](HISOB.md) da karkas sxemasi va kesimlarning cheklovlari berilgan.
