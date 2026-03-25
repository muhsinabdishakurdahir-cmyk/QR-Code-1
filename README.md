# FCSQR System Architecture

Sida aad u qeexday (Flow-ga 6-da qodob ah), halkan waa sida fowldarka `QRCODE-3` uu isugu xiran yahay:

## 🧩 1. Frontend (User-ka)
- **Faylasha**: `public/index.html`, `public/style.css`, iyo `public/script.js`
- **Shaqada**: HTML-ku wuxuu bixinayaa badhamada iyo muuqaalka website-ka. CSS-ka qurxinta ayuu hayaa. JS-ku API calls buu dirayaa marka User-ku badhan gujiyo.

## ⚙️ 2. Backend (Server)
- **Faylka**: `server.js`
- **Shaqada**: Node.js oo adeegsanaya Express. Wuxuu dhegaysanayaa Port-ga 3000 wuxuuna qaadanayaa API request-ka frontend-ka (API `/api/save-qr` iyo `/api/chat`).

## 🗄️ 3. Database
- **Faylka**: `init.sql` (Shaxda) iyo Isku-xirka (Database URL) oo ku dhex-jira `server.js` iyo `docker-compose.yml`.
- **Shaqada**: PostgreSQL ayaan dooranay. Wuxuu kaydinayaa macluumaadka macaamiisha, lacagaha, iyo xogta QR codes-ka.

## 🔗 4. Connection (Si kooban u xiran)
- User baa gujinaya "Save Project".
- Browser-ka (Frontend - `script.js`) ayaa API call (`fetch`) diraya.
- Node.js (`server.js`) ayaa xogta qaadaya oo geynaya PostgreSQL database.
- Database-ka ayaa xogta kaydinaya (INSERT query).
- Jawaabta (`res.status(201)`) ayaa User-ka ugu noqonaysa iyadoo u xaqiijinaysa guusha!

## 📱 5. Mobile App API
- API-yada (sida `/api/save-qr`) ee sameysan waxay diyaar u yihiin in berrito ay si fudud ula hadlaan Mobile App lagu dhisay **Kotlin** ama **Swift**, sababtoo ah luqadda ay ku hadlayaan waa JSON.

## 🚀 6. Deployment
- **Docker**: Faylasha `Dockerfile` iyo `docker-compose.yml` ayaa isku xiraya dhammaan si ay u wada shaqeeyaan.
- **Kubernetes**: Waxaan sidoo kale fowldarka `k8s` ku dhex dari doonaa qorshaha Kubernetes (Deployment/Service YAML) si aad mustaqbalka system-ka u ballaariso (Scale).
