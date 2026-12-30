# Panduan Tampilan PPOB ONLIMO

Tema aplikasi gelap ("Aurora Glass"). Sumber warna, font, dan sudut hanya satu: `src/app/globals.css`.
Halaman baru memakai komponen di `src/components/ui`, bukan membuat gaya sendiri.

## Komponen

| Kebutuhan | Pakai | Aturan |
|---|---|---|
| Judul halaman | `PageHeader` | Aksi utama halaman ada di kanan atas lewat `actions` |
| Tombol | `Button` | Tinggi 40px; `sm` (32px) hanya di dalam tabel atau dialog. Tombol utama tanpa warna tambahan |
| Kolom isian | `Input` | Tinggi 40px |
| Dropdown | `SelectField` | Jangan pakai `<select>` bawaan browser |
| Tahun | `BookYearSelect` atau `SelectField` | Jangan diketik manual; labelnya "Tahun Buku" |
| Tab dan pilihan tampilan | `Tabs` | Bisa digeser ke samping di HP |
| Tabel | `Table` | Judul kolom huruf besar, sudah diatur komponennya |
| Status | `StatusBadge` | Jangan menulis SUCCESS atau PAID mentah ke layar |
| Dialog | `Dialog`, `ConfirmDialog` | |

## Sudut

| Kelas | Ukuran | Untuk |
|---|---|---|
| `rounded-sm` / `md` / `lg` | 4 / 6 / 8px | kotak centang, kode, isi menu, tab |
| `rounded-xl` | 12px | kolom isian, tombol, kotak informasi |
| `rounded-3xl` | 24px | kartu dan dialog |
| `rounded-full` | penuh | label status |

## Warna status

Hijau untuk berhasil atau lunas, kuning untuk pending atau belum lunas, merah untuk gagal, abu-abu untuk belum ada data.

## Area terang

Struk, invoice, dan pratinjau WhatsApp memakai kelas `theme-light`, supaya teks tetap gelap di latar terang.

## Istilah

| Pakai | Jangan |
|---|---|
| Token PLN | Token Listrik, Listrik Prabayar |
| Internet Orbit | Paket Data Orbit, Modem Orbit |
| Internet CCTV | Layanan Berkala |
| Kasir PPOB | Transaksi Baru |
| Berhasil (transaksi), Lunas (pengajuan) | Sukses, SUCCESS, PAID |
| Segarkan, Unduh, Salin, Ekspor, Pratinjau, Pengguna | Refresh, Download, Copy, Export, Preview, User |

Pengecualian: isi struk PLN dan pulsa yang dicetak mengikuti format struk aslinya.

## Tanggal dan angka

Pakai fungsi di `src/lib/format.ts`. Tanggal selalu WIB.

- Tanggal: `05 Des 2026`
- Tanggal dan jam: `05 Des 2026, 14.30 WIB`
- Rupiah: `Rp 8.376.500`

## Font

Inter untuk teks, Sora untuk judul, JetBrains Mono untuk nomor token, referensi, dan SKU. File font ada di `src/app/fonts`.
