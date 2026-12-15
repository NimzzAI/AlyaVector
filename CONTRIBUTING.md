# Panduan Kontribusi AlyaVector

Terima kasih telah tertarik berkontribusi pada **AlyaVector**!

## Cara Berkontribusi

1. **Fork** repositori ini dan buat branch baru dari `main`:
   ```bash
   git checkout -b feat/nama-fitur
   ```
2. Pasang dependensi dan jalankan server lokal:
   ```bash
   npm install
   npm run dev
   ```
3. Pastikan pemeriksaan TypeScript dan build berjalan tanpa galat sebelum membuat Pull Request:
   ```bash
   npm run lint
   npm run build
   ```
4. Jelaskan perubahan yang Anda buat secara ringkas di deskripsi Pull Request, sertakan tangkapan layar bila mengubah tampilan antarmuka.

## Area Pengembangan yang Dibutuhkan

- Optimasi pemrosesan paralel menggunakan Web Workers untuk resolusi trace 640px+
- Dukungan ekspor proyek `.amproj` (arsip terkompresi) selain `.xml`
- Preset khusus untuk animasi tipografi & vektor monokrom
- Pengujian unit untuk mesin `src/lib/vectorizer.ts`
