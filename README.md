# JEYA Project

Yer chegarasi va o‘zbekcha topshiriqdan uchta dastlabki bosh reja tayyorlash, ularni ko‘rib chiqish va tanlangan eskizni eksport qilish uchun oflayn dastur.

**II bosqich · CAD / BIM muharriri.** Parametrik binolar, qavatlar, o‘lchamli chizmalar va BIM elementlarini bitta modeldan olish mumkin. Natijalar eskiz darajasida. Qurilish uchun ishchi hujjatlar, konstruktiv hisob va mutaxassis tekshiruvi zarur.

## Ishga tushirish

1. Repozitoriy arxivini yuklab, papkaga to‘liq oching.
2. **index.html** faylini Chrome yoki Edge brauzerida oching. Server, internet va API kaliti talab qilinmaydi.
3. Namuna loyihasini ko‘ring. Yangi loyiha uchun chapdagi **+** tugmasini bosing.
4. Topshiriq yozing va **Matndan parametrlarni olish** tugmasini bosing. Masalan, «Toshkentda 30 × 40 m, 2 qavatli uy. Budjet 1,5 mlrd so‘m». O‘lchamlarni tekshiring, kerak bo‘lsa GIS chegarasini yuklang.
5. **3 ta variant yaratish** orqali natijalarni oling. **Variantlar** bo‘limida maydonlar va xarajatni solishtiring. **Nazorat** orqali cheklovlarni o‘qing.
6. Tanlangan eskizni tasdiqlang. Keyingi bosqichda muhandislik qidiruvlari, ruxsatlar va kelishuvlar ro‘yxati ochiladi. Tahrir, eski nusxani tiklash yoki boshqa variantni tanlash tasdiqni bekor qiladi.

Loyiha nomi orqali saqlangan loyihalar, soat belgisi orqali oxirgi 40 ta holat ochiladi. 3D oynada tortish kamerani aylantiradi. Shift bilan tortish ko‘rinishni suradi. Chizg‘ich yer tekisligidagi masofani ko‘rsatadi.

## CAD / BIM bilan tanishish

1. **Fayl yuklash** orqali [Chinor hovlisi](examples/chinor.json) faylini yakka holda oching va **3 ta variant yaratish** tugmasini bosing. Shartli 30 × 40 m uchastka uchun B varianti ochiladi.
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

Har bir variantda 60 tagacha bino tahriri va muharrirda 60 qadamlik bekor qilish tarixi saqlanadi. Reja konturi to‘g‘ri to‘rtburchak shaklidagi binolarga mo‘ljallangan. Binoning eni va bo‘yi 0,1–10 000 m, qavatlar soni 1–100, bir qavat balandligi 2–12 m. Bular muharrir chegaralari. Qavatlar va tashqi devorlar bir xil takrorlanadi.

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
| GP va AR · A3 SVG | Bosh reja hamda tanlangan binoning tipik qavat rejasi, fasadi, kesimi va balandlik belgilari. AR uchun bino tomonlari 0,4 m dan katta bo‘lishi kerak. |
| DXF | Mahalliy metrlarda qatlamlar, bino belgilari, XDATA va DIMENSION o‘lchamlari. Qayta import faqat hudud chegarasini oladi. |
| IFC4 | Yer, bino, qavat, shartli tashqi devorlar va plitalar. Har qavatda to‘rtta IfcWall va bitta IfcSlab. Qobiq sig‘masa, IfcBuildingElementProxy ishlatiladi. |
| BIM · CSV | Har elementning qavati, turi, belgisi, IFC GlobalId, o‘lchamlari va hajmi. Soddalashtirilgan obyektning tashqi hajmi material sarfini bildirmaydi. |
| GLB | Soddalashtirilgan 3D ko‘rinish. Bino tugunlarida IFC identifikatori va parametrlar saqlanadi. |
| Hisobot, CSV, PNG va JPG | A3 HTML hisobot, taxminiy xarajat jadvali va joriy ko‘rinish. PDF uchun **Chop etish / PDF** ni tanlang. Masshtabni saqlash uchun A3 gorizontal, 100%, hoshiyasiz chop eting. |
| GeoJSON, JEYA JSON | Geografik eksport WGS 84 koordinatalari mavjud bo‘lganda ochiladi. JEYA JSON barcha variantlardagi bino tahrirlarini saqlaydi. |

IFC4 modelida 200 mm tashqi devor va har bir qavat tagida 180 mm plita shartli olingan. Ichki xonalar, eshik-deraza o‘rinlari, tom va poydevor hisoblanmaydi. 3D sahnadagi fasad chiziqlari tasvir uchun. Hajmlar faqat model elementlaridan hisoblangan. DXF, IFC4 va GLB mahalliy koordinatalardan foydalanadi. Geodezik bog‘lash uchun nazorat nuqtalari kerak.

## Hisoblash chegaralari

- Bog‘, yakka uy, turar joy majmuasi, jamoat binosi, sanoat, yo‘l va shaharcha uchun uchtadan parametrik sxema ishlatiladi. Murakkab konturda asosiy obyektlar poligon ichiga sig‘adigan to‘rtburchakka joylanadi. Kirish yo‘li va qoldiq maydonni mutaxassis ko‘rishi zarur.
- Maydon balansida qoplamalarning kesishgan qismi bir marta hisoblanadi. Binolar, yo‘llar, maydonchalar va suvdan qolgan yer loyihaviy yashil hudud deb olinadi. Bu joydagi mavjud daraxtlarning o‘lchovi emas. Katta hududdagi daraxtlar soni ko‘rgazmali tarzda 340 ta bilan chegaralangan.
- Dastlabki qiymat hajm, shartli koeffitsiyent va foydalanuvchi belgilagan bazaviy narx ko‘paytmalaridan yig‘iladi. Bazaviy narx 0 bo‘lsa, pul qiymati ko‘rsatilmaydi. **Chinor bog‘i** sun’iy misol bo‘lib, narx va budjet ham namunaviy.
- JEYA Supervisor buyruq turini kichik mahalliy Naive Bayes modeli bilan ajratadi. Parametrlarni qoidalar bilan tekshiradi va variantlarni maqsad, xarajat hamda yashil ulush bo‘yicha saralaydi. Erkin generativ AI, tasdiqlangan ShNQ/QMQ bazasi, konstruktiv hisoblar va mutaxassis imzosi keyingi bosqichlarga kiradi.

## Saqlash

Dastur ma’lumotlarni brauzerning IndexedDB bazasida saqlaydi. Tashqi xizmatga yubormaydi. Bir vaqtning o‘zida bitta oynada ishlang. Brauzer profili, manzil yoki fayl joyi o‘zgarsa mahalliy tarix ochilmasligi mumkin. Ko‘chirishdan oldin **Eksport → JEYA JSON** orqali nusxa oling. JSON v2 fayli yangi loyiha sifatida ochiladi. U model identifikatorini, variantni, parametrlarni, konturni, CAD tahrirlarini va cheklovlarni saqlaydi. Eski v1 nusxalar ham o‘qiladi. Bir model nusxalari IFC identifikatorlarini saqlab qoladi. Tasdiq, tarix, ilovalar va asl fayllar ko‘chmaydi. Asl materiallarni saqlab qo‘ying.

## Ishlab chiquvchilar uchun

Node.js 24 bilan tekshirilgan. Dastur ishlashi uchun npm kerak emas.

```sh
node --test "test/*.test.cjs"
node tools/standalone.cjs
```

Ikkinchi buyruq barcha resurslarni **JEYA-Project.html** ichiga yig‘adi. Ushbu faylni alohida ko‘chirib ishlatish mumkin.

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
```

O‘rnatilgan Chrome uchun JEYA_BROWSER o‘zgaruvchisini chrome qiymatiga, bitta faylli nusxani tekshirish uchun JEYA_SINGLE ni 1 ga sozlang.

**83 ta avtomatik sinov** geometriya, import va eksport, CAD tahrirlari, tasdiq, tarix, IFC identifikatorlari, element hajmlari va cheklovlarni qamrab oladi. DXF uchun ezdxf tekshiruvi alohida bajariladi. II bosqichning brauzer sinovi, haqiqiy obyekt, AutoCAD, Revit va mustaqil IFC tekshiruvchisida qabul sinovlari ochiq qolmoqda.

[Keyingi bosqichlar](ROADMAP.md) · [Lucide belgilarining litsenziyasi](LUCIDE-LICENSE.txt)
