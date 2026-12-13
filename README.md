# JEYA Project

Yer chegarasi va o‘zbekcha topshiriqdan uchta dastlabki bosh reja tayyorlash, ularni ko‘rib chiqish va tanlangan eskizni eksport qilish uchun oflayn dastur.

**Bosqich I · ishlaydigan MVP.** Bosqich II uchun konseptual DXF, IFC4 va GLB eksporti ham bor. Ishchi chizma, rasmiy smeta, ekspertiza va normativ muvofiqlik hali tayyor emas.

## Ishga tushirish

1. Repozitoriy arxivini yuklab, papkaga to‘liq oching.
2. **index.html** faylini Chrome yoki Edge brauzerida oching. Server, internet va API kaliti talab qilinmaydi.
3. Namuna loyihasini ko‘ring. Yangi loyiha uchun chapdagi **+** tugmasini bosing.
4. Topshiriq yozing va **Matndan parametrlarni olish** tugmasini bosing. Masalan, «Toshkentda 30 × 40 m, 2 qavatli uy. Budjet 1,5 mlrd so‘m». O‘lchamlarni tekshiring, kerak bo‘lsa GIS chegarasini yuklang.
5. **3 ta variant yaratish** orqali natijalarni oling. **Variantlar** bo‘limida maydonlar va xarajatni solishtiring. **Nazorat** orqali cheklovlarni o‘qing.
6. Tanlangan eskizni tasdiqlang. Keyingi bosqichda muhandislik qidiruvlari, ruxsatlar va kelishuvlar ro‘yxati ochiladi. Tahrir, eski nusxani tiklash yoki boshqa variantni tanlash tasdiqni bekor qiladi.

Loyiha nomi orqali saqlangan loyihalar, soat belgisi orqali oxirgi 40 ta holat ochiladi. 3D oynada tortish kamerani aylantiradi. Shift bilan tortish ko‘rinishni suradi. Chizg‘ich yer tekisligidagi masofani ko‘rsatadi.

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

Eksportga A3 SVG, DXF, IFC4, GLB, PNG, JPG, CSV, JEYA JSON va A3 HTML hisobot kiradi. WGS 84 koordinatalari mavjud bo‘lsa, GeoJSON ham ochiladi. PDF olish uchun yuklangan hisobotdagi chop etish tugmasini bosing va PDF sifatida saqlang. DXF, IFC4 va GLB mahalliy koordinatalarda. IFC4 binolarni soddalashtirilgan qavat hajmlari sifatida uzatadi.

## Hisoblash chegaralari

- Bog‘, yakka uy, turar joy majmuasi, jamoat binosi, sanoat, yo‘l va shaharcha uchun uchtadan parametrik sxema ishlatiladi. Murakkab konturda asosiy obyektlar poligon ichiga sig‘adigan to‘rtburchakka joylanadi. Kirish yo‘li va qoldiq maydonni mutaxassis ko‘rishi zarur.
- Maydon balansida qoplamalarning kesishgan qismi bir marta hisoblanadi. Binolar, yo‘llar, maydonchalar va suvdan qolgan yer loyihaviy yashil hudud deb olinadi. Bu joydagi mavjud daraxtlarning o‘lchovi emas. Katta hududdagi daraxtlar soni ko‘rgazmali tarzda 340 ta bilan chegaralangan.
- Dastlabki qiymat hajm, shartli koeffitsiyent va foydalanuvchi belgilagan bazaviy narx ko‘paytmalaridan yig‘iladi. Bazaviy narx 0 bo‘lsa, pul qiymati ko‘rsatilmaydi. **Chinor bog‘i** sun’iy misol bo‘lib, narx va budjet ham namunaviy.
- JEYA Supervisor buyruq turini kichik mahalliy Naive Bayes modeli bilan ajratadi. Parametrlarni qoidalar bilan tekshiradi va variantlarni maqsad, xarajat hamda yashil ulush bo‘yicha saralaydi. Erkin generativ AI, tasdiqlangan ShNQ/QMQ bazasi, konstruktiv hisoblar va mutaxassis imzosi keyingi bosqichlarga kiradi.

## Saqlash

Dastur ma’lumotlarni brauzerning IndexedDB bazasida saqlaydi. Tashqi xizmatga yubormaydi. Bir vaqtning o‘zida bitta oynada ishlang. Brauzer profili, manzil yoki fayl joyi o‘zgarsa mahalliy tarix ochilmasligi mumkin. Ko‘chirishdan oldin **Eksport → JEYA JSON** orqali nusxa oling. Nusxa parametrlari va konturi yangi loyiha sifatida ochiladi. Tasdiq, tarix, ilovalar va asl fayllar ko‘chmaydi. Asl materiallarni saqlab qo‘ying.

## Ishlab chiquvchilar uchun

Node.js 24 bilan tekshirilgan. Dastur ishlashi uchun npm kerak emas.

```sh
node --test "test/*.test.cjs"
node tools/standalone.cjs
```

Ikkinchi buyruq barcha resurslarni **JEYA-Project.html** ichiga yig‘adi. Ushbu faylni alohida ko‘chirib ishlatish mumkin.

Ixtiyoriy brauzer sinovi uchun Playwright va Chromium kerak.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node checks/browser.cjs
```

O‘rnatilgan Chrome uchun JEYA_BROWSER o‘zgaruvchisini chrome qiymatiga, bitta faylli nusxani tekshirish uchun JEYA_SINGLE ni 1 ga sozlang.

**43 ta avtomatik test** geometriya, hisoblar, import, eksport, buyruqlar, tarix, tasdiq va rasmdan chegara olishni tekshiradi. Chrome sinovi sintetik loyiha va fayllar bilan o‘tkazildi. Haqiqiy obyekt, AutoCAD, tashqi IFC tekshiruvchisi va rasmiy geodezik etalon bo‘yicha qabul sinovi hali o‘tkazilmagan.

[Keyingi bosqichlar](ROADMAP.md) · [Lucide belgilarining litsenziyasi](LUCIDE-LICENSE.txt)
