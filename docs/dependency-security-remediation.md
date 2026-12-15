# Perbaikan dependency keamanan — 15 Desember 2026

## Cakupan dan hasil

Sumber: [alert Dependabot repository](https://github.com/Basith-08/hrd_ruang/security/dependabot),
dibaca melalui GitHub API dengan filter `state=open`.

Baseline berisi **410 alert** pada **46 package** di `pnpm-lock.yaml` dan
`package-lock.json`: 13 critical, 196 high, 160 medium, dan 41 low.

Setelah perbaikan, seluruh versi package di kedua lockfile dibandingkan dengan
`security_vulnerability.vulnerable_version_range` masing-masing alert awal.
Tidak ada versi yang masih cocok dengan rentang terdampak. Audit registry pnpm
dan npm juga melaporkan **0 vulnerability**, termasuk dependency development
dan optional. Alert tidak di-dismiss dan tidak ada pengecualian audit.

## Perubahan

- Memperbarui dependency dalam rentang major yang digunakan aplikasi, termasuk
  Nuxt 4.7.1, Vue 3.5.47, PDF.js 6.5.438, Zod 4.6.7, dan Vitest 4.1.12.
- Memperbarui Nodemailer dari 8 ke 10.6.7 untuk menutup advisory yang tidak
  diperbaiki pada major lama. API transporter aplikasi tetap kompatibel.
- Memperbarui Vite ke 8.4.3 untuk memenuhi peer dependency Nuxt yang baru.
- Menghapus dependency langsung `xlsx` yang tidak digunakan. Versi npm-nya tidak
  menyediakan patch untuk dua advisory yang dilaporkan. Ekspor aplikasi tetap
  menggunakan `xlsx-js-style` dan telah diperiksa dengan roundtrip workbook.
- Meregenerasi kedua lockfile, dengan kebijakan override yang setara untuk npm
  dan pnpm. pnpm 10.32.1 tetap menjadi package manager utama deployment.
- Menyesuaikan persyaratan Node dengan Nuxt: `^22.22.3 || ^24.15.0 || >=26.0.0`.
  `.nvmrc` memilih Node 24.24.0 LTS, runtime yang dipakai untuk validasi.

## Alasan override

| Override | Alasan |
| --- | --- |
| `minimatch@>=7.0.0 <11.0.8` → `^11.0.8` | Dependency `editorconfig` masih meminta major yang terdampak advisory glob matching. |
| `glob@<14.0.6` → `^14.0.6` | Dependency `js-beautify` masih meminta major yang terdampak advisory ignore pattern. |
| `tar@<8.0.2` → `^8.0.2` | Jalur Nitro → `@vercel/nft` → `@mapbox/node-pre-gyp` masih meminta tar 7 yang terdampak advisory ekstraksi archive. |
| `unimport` → `7.0.3` | Versi 7.2.0 menyebabkan build gagal saat mengimpor komponen global `LazyAppTabs`. Versi 7.0.3 memenuhi rentang yang diminta Nuxt dan menghasilkan build yang berhasil. |
| `unimport > local-pkg` → `^2.0.0` | Resolver versi 1 menghasilkan error `ENOTDIR` saat memeriksa parser optional. Override dibatasi pada jalur `unimport`. |

Override keamanan dapat dihapus ketika dependency induk sudah meminta versi
aman. Override kompatibilitas dapat dihapus setelah regresi upstream diperbaiki
dan build kembali diverifikasi.

## Validasi

Dijalankan menggunakan Node 24.24.0 dan pnpm 10.32.1:

- `pnpm install --frozen-lockfile --offline`: lulus, termasuk postinstall Nuxt.
- `pnpm test:unit --run`: **80 file, 401 test lulus**.
- `pnpm type-check`: lulus.
- `pnpm build`: lulus, target `node-server`.
- `pnpm audit --json`: 0 vulnerability.
- `npm audit --package-lock-only --json`: 0 vulnerability.
- Pemeriksaan MIME Nodemailer menggunakan stream transport, termasuk attachment:
  lulus tanpa pengiriman email atau koneksi SMTP.
- Serialisasi dan pembacaan kembali workbook Excel: lulus.

Build masih memberikan peringatan ukuran chunk dan deprecation
`css.devSourcemap` dari toolchain. Tidak ada kegagalan build.

Node 26.13.1 bawaan lingkungan menghasilkan kegagalan jsdom/localStorage pada
test UI; suite lengkap lulus pada Node 24 LTS tanpa mengubah test atau kode UI.
Pengiriman SMTP nyata dan integrasi Supabase produksi tidak dijalankan.

Status alert pada GitHub baru berubah setelah perubahan masuk ke branch default
dan dependency graph diproses ulang. Hasil audit ini berlaku untuk versi yang
terkunci saat pemeriksaan, bukan jaminan terhadap advisory yang diterbitkan nanti.
