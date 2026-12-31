# KabKraBue

เว็บไซต์เล่าเรื่องหมู่บ้านกาบกระบือ ผ่านภาพถ่าย วิดีโอ เรื่องราว และบรรยากาศของชุมชน เว็บไซต์ไทย/อังกฤษแนว **Quiet Luxury × Cinematic Editorial × Thai Village Heritage** สร้างด้วย Next.js App Router, React, TypeScript, Tailwind CSS และ Framer Motion

โปรเจกต์ใช้ **static export** ไม่ต้องพึ่ง Next.js server runtime และตั้งใจคงการ deploy บน Vercel พร้อมรองรับ GitHub Pages base path ที่ผ่านการทดสอบในรอบนี้

## โครงสร้าง

- `src/app/` — หน้า Home/Privacy, metadata, manifest, sitemap และ robots
- `src/components/` — navigation, Celestial Timepiece, text-based brand lockup, Shorts, gallery/lightbox, media, PWA, map, footer และ UI
- `src/sections/` — Hero และ editorial story sections
- `src/data/` — site config และเนื้อหา village, gallery, explore, shorts, videos และ events
- `src/hooks/`, `src/lib/` — browser interaction hooks, shared utilities และ explicit `Asia/Bangkok` clock calculations
- `src/styles/`, `tailwind.config.ts` — design tokens, typography และ global styles
- `public/images/`, `public/videos/`, `public/icons/`, `public/sw.js` — static media, icons และ service worker
- `docs/` — audit/QA report, [brand system](docs/brand/BRAND-SYSTEM.md) และ Before/After screenshots

## เริ่มต้นและตรวจสอบ

```bash
npm ci
npm run dev
```

ตรวจ source และสร้าง production export:

```bash
npm run lint
npm run typecheck
npm run security
npm run test:clock
npm run test:weather
npm run build
npm run verify:export
GITHUB_PAGES=true npm run build
GITHUB_PAGES=true npm run verify:export
```

ไฟล์ static จะอยู่ใน `out/`. สำหรับดู export ในเครื่องให้ใช้ static server เช่น `npx --yes serve out` แทน `next start` ซึ่งไม่ใช่คำสั่ง deploy สำหรับ static export

## Deploy

- **Vercel (root):** ใช้ `npm run build`; อย่าตั้ง `GITHUB_PAGES` สำหรับโดเมนที่เสิร์ฟจาก root
- **GitHub Pages:** ใช้ `GITHUB_PAGES=true npm run build` เพื่อสร้าง path ใต้ `/KabKraBue/`
- **Subpath อื่น:** ใช้ `NEXT_PUBLIC_BASE_PATH=/your-path npm run build`

`src/lib/paths.ts`, metadata/manifest, public asset paths และ service-worker scope ใช้ค่า base path ร่วมกัน ก่อน publish ที่ subpath ใหม่ ให้ตรวจ `out/` และเปิด export ผ่าน static server ที่ mount ใต้ path นั้น

## จัดการเนื้อหาและสื่อ

- ข้อความเว็บและ contact/site settings อยู่ใน `src/data/site.ts`; story sections อยู่ใน `src/data/village.ts`
- Gallery images/captions/categories อยู่ใน `src/data/gallery.ts`; Explore cards/anchors อยู่ใน `src/data/explore.ts`
- Shorts IDs, thumbnails และ CTA อยู่ใน `src/data/shorts.ts`; ห้ามเปลี่ยน ID หากไม่มีเหตุผลและการยืนยัน
- Optional video showcase อยู่ใน `src/data/videos.ts`; ปัจจุบันว่างโดยตั้งใจ จึงไม่แสดง section และห้ามใส่ placeholder

### เพิ่มภาพ

เก็บไฟล์ไว้ใน `public/images/` หรือโฟลเดอร์ย่อยที่เหมาะสม ใช้ภาพขนาดพอดีกับตำแหน่ง, WebP/JPEG ตามความเหมาะสม, ระบุ alt ที่บอกเนื้อหาจริง และเพิ่ม caption/category ใน data layer ที่เกี่ยวข้อง ภาพใน `MediaFrame`/`ResponsiveImage` ใช้ WebP candidates ที่ target 480/768px (หรือ native width เมื่อภาพต้นฉบับเล็กกว่า) เฉพาะ viewport ไม่เกิน 767px; tablet/desktop ใช้ไฟล์ต้นฉบับเต็มความละเอียด ดู [image README](public/images/README.md) สำหรับ Pillow แบบ optional และคำสั่ง `npm run images:generate` ตรวจ path และ preview ทั้ง desktop/mobile ก่อน commit

### เพิ่มวิดีโอ

เก็บต้นฉบับไว้ใน `public/videos/` เสมอ; หากสร้างไฟล์ optimized ให้แยกโฟลเดอร์/ชื่อไฟล์และตรวจภาพ/เสียงด้วย `ffprobe` ก่อนเปลี่ยน data reference. Story video IDs อยู่ใน `src/data/village.ts` พร้อม poster/fallback; วิดีโอ showcase ต้องมี source และ thumbnail ที่เป็นจริงก่อนเพิ่มข้อมูลใน `src/data/videos.ts`. อย่า cache วิดีโอใน service worker

เนื้อหาประวัติศาสตร์ วัฒนธรรม พิกัด และข้อเท็จจริงชุมชนต้องมีหลักฐานรองรับ ห้ามแต่งข้อมูลเพิ่ม

## PWA และ third-party content

- Manifest สร้างแบบ static ที่ `src/app/manifest.ts`; service worker อยู่ใน `public/sw.js`
- Worker ใช้ cache namespace `kabkrabue-*` (current app shell `kabkrabue-v10`), ลบเฉพาะ cache ของตัวเอง, จำกัด path scope, ใช้ stale-while-revalidate สำหรับ same-origin assets และจำกัด dynamic cache ไว้ไม่เกิน 100 entries แยกจาก app shell
- App shell สำหรับ Home/Privacy/manifest/icons ไม่ถูก eviction จากการจำกัด dynamic cache; worker ไม่ intercept/cache วิดีโอหรือ Range requests
- App shell cache ครอบคลุม Home และ Privacy; navigation เป็น network-first พร้อม offline fallback
- ปรับ shell/cache behavior แล้วให้เพิ่มค่า `CACHE` ใน `public/sw.js`
- Celestial clock tests exercise Bangkok-time timezone independence, countdown/year-rollover boundaries and year progress without a new runtime dependency.
- Celestial Timepiece ไฮไลต์ช่วงปีใหม่ใน 7 วันก่อนเปลี่ยนปี; พลุแสดงเฉพาะ 15 วินาทีสุดท้ายก่อนปีใหม่และช่วงฉลองเที่ยงคืน โดย overlay และ animation ทำงานเมื่อ clock อยู่ใน viewport, หน้าเว็บมองเห็นได้ และเปิด motion เท่านั้น จึงหยุดเมื่อ clock inactive และเคารพ Reduced Motion กับ Data Saver.
- Shorts เป็น thumbnail-first; YouTube iframe ถูกสร้างหลังผู้ใช้กดเล่นเท่านั้น
- Weather card เรียก Open-Meteo Free API ฝั่ง client ด้วยพิกัดหมู่บ้านที่ประมาณไว้ ไม่ใช้ geolocation; เก็บข้อมูลอากาศพร้อมเวลาเรียกใน `sessionStorage` ของแท็บ โดย cache ใช้ได้ 30 นาทีและจะไม่ถูกนำมาใช้หลังหมดอายุ ระบบพยายามลบ cache เมื่อหมดอายุหรือเมื่อตรวจพบว่าแท็บกลับมาทำงาน แต่เบราว์เซอร์อาจพักแท็บและทำให้ timer/การลบล่าช้าจนกว่าแท็บจะกลับมาทำงาน จึงไม่รับประกันการลบตรงเวลาครบ 30 นาที มีปุ่ม refresh, ใช้ข้อมูลสำรองได้เฉพาะภายในอายุ cache และแสดง attribution พร้อม CC BY 4.0/การระบุการแปลและปัดอุณหภูมิ
- Open-Meteo Free API จำกัดไว้สำหรับการใช้งานที่ไม่ใช่เชิงพาณิชย์และมีเพดาน 10,000 calls/day; คง attribution และตรวจเงื่อนไขก่อนเปลี่ยนลักษณะการใช้งาน. Privacy page ระบุพิกัดที่ส่งให้ provider, metadata/IP ที่ provider อาจเห็น, การไม่ขอ GPS และ cache ชั่วคราว
- Privacy page อธิบาย YouTube thumbnail/player, OpenStreetMap, Open-Meteo, external links และ PWA cache; อัปเดตเมื่อเพิ่มบริการ third-party

## Design system

Tokens/typography อยู่ใน `tailwind.config.ts` และ `src/styles/globals.css`: rice, ink, paddy, clay, gold และ mist; Fraunces สำหรับ display, IBM Plex Sans Thai สำหรับเนื้อหา และ IBM Plex Mono สำหรับ metadata. Terrace divider/grain เป็น motif หลัก ใช้สีทองเป็น accent อย่างจำกัด รักษาความอ่านง่ายและ `prefers-reduced-motion` เมื่อเพิ่ม interaction. โลโก้ celestial ใช้ SVG mark ที่ `public/brand/` คู่กับ wordmark HTML และมีรายละเอียดการนำไปใช้ใน [brand system](docs/brand/BRAND-SYSTEM.md)

## Quality checks / ข้อควรทราบ

ก่อน merge/deploy ให้รัน `npm ci`, `npm run security`, `npm run lint`, `npm run typecheck`, `npm run test:clock`, `npm run test:weather`, root build+`npm run verify:export` และ `GITHUB_PAGES=true` build+verifier; ทดสอบ `/`, `/privacy/`, custom `404.html`, basePath, media, gallery/lightbox, navigation, PWA/offline, celestial clock, weather loading/error/cache/refresh และ short/mobile widths. GitHub Actions รัน checks ชุดนี้บน PR ที่ target `main`; การอัปเดต feature branch ที่มี PR จะรันทดสอบผ่าน `pull_request` event โดยไม่เปิด push workflow ซ้ำ. axe `incomplete` บน gradient/video ต้องอ่านว่าเป็น manual review ไม่ใช่ pass/violation. ดูผลจริงใน [`docs/PROJECT_AUDIT.md`](docs/PROJECT_AUDIT.md); ดูภาพ Before/After ใน [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md).

หลังเพิ่ม scoped override สำหรับ `minimatch` ใน TypeScript-ESLint tree, `npm ci` และ `npm run security` ผ่านโดยไม่พบ vulnerabilities. npm ยังเตือนว่า `eslint@9.39.5` ไม่ได้รับการ support แล้ว; การอัปเกรด ESLint/Next ควรวางแผนแยกโดยไม่ฝืน peer range ของ `eslint-config-next`.

## Repository

https://github.com/Santipap250/KabKraBue
