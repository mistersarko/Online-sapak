# TÜRKMEN KÖMEKÇI — bitewi başlangyç taslama

Bu ZIP bir taslamanyň içinde web sahypasyny, ulanyjy hasabyny, töleg talaplaryny, çek ýüklemesini, administrator panelini we sazlap bolýan bahalary jemleýär.

## Işletmek
1. Kompýuterde Node.js 20 ýa-da täze wersiýasyny guruň: https://nodejs.org
2. ZIP-i çykaryň.
3. `.env.example` faýlyny `.env` diýip atlandyryň.
4. `.env` içindäki `ADMIN_EMAIL`, `ADMIN_PASSWORD` we `SESSION_SECRET` bahalaryny özüňize görä üýtgediň.
5. Windows-da `start.bat` faýlyna iki gezek basyň. macOS/Linux-da terminalda `./start.sh` işlediň. Ýa-da `npm install` we `npm start`.
6. Brauzerde `http://localhost:3000` açyň.
7. Admin hökmünde `.env` içindäki e-poçta/parol bilen giriň.

## Töleg barlagy
- Ulanyjy Premium/Plus saýlaýar, görkezilen belgä töleg geçirýär we çekini ýükleýär.
- Talap administrator panelinde görünýär.
- Administrator çekdäki maglumatlary öz telefonyna gelen SMS/bank habarnamasy bilen deňeşdirýär.
- Diňe deňeşdirip barlandan soň “Tassykla” basylýar. Şonda Premium 30 gün açylýar.
- Töleg ID-si, statusy we taryhy SQLite maglumat bazasynda saklanýar.
- Bahalary Admin panel → Bahalar we belgiler bölüminden üýtgedip bolýar.

## Awtomatiki SMS barlagy barada möhüm çäklendirme
Bu taslama häzirki wagtda **el bilen barlagy doly işleýän görnüşde** berýär. Web sahypasy telefona gelen SMS-leri özbaşdak okap bilmeýär. Awtomatiki tassyklama üçin mobil operatoryň/bankyň resmi API-si ýa-da rugsatly SMS gateway gerek. Şeýle hyzmatyň API resminamasy, hasaby we açarlary bolmazdan hakyky awtomatiki barlagy işletmek mümkin däl. Geljekde resmi integrasiýa adapterini goşmak üçin gurluş giňeldilip bilner. Hiç hili galp “awtomatiki töleg tassyklamasy” görkezilmeýär.

## AI we beýleki modullar
AI häzirki wagtda öçük. API açary berilende serwer tarapdan AI üpjün edijisine birikdirilmeli. Häzirki sahypada AI mugallym, referat, prezentasiýa, test, hat we okuw meýilnamasy bölümleriniň UI ýerleri bar; hakyky mazmun döretmek integrasiýasy entek ýok. PowerPoint/PDF eksporty hem bu başlangyç wersiýada entek goşulmady.

## Önümçilikde internete çykarmakdan öň
- HTTPS bilen hosting gerek.
- `.env` içindäki gizlin açarlary üýtgetmeli; `.env` hiç haçan paýlaşylmaly däl.
- Admin parolyny üýtgetmeli.
- Maglumat bazasyna we çek faýllaryna yzygiderli backup etmeli.
- Hostingde disk faýllarynyň hemişelik saklanýandygyny barlamaly.
- Gizlinlik syýasaty, ulanyş şertleri we ýerli töleg/şahsy maglumat düzgünleri taýýarlanmaly.
- Bank/API integrasiýasy resmi rugsat bilen amala aşyrylmaly.

## Häzirki ýagdaý
Bu — bir ýere jemlenen, lokal işledilýän professional başlangyç taslama. ZIP-i çykaryp bir gezek gurnamak bolýar, emma hemmeler üçin internetde açyk önümçilik hyzmatyna öwürmek üçin hosting we degişli hasaplar zerur.
