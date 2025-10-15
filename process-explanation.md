# Proses Input Gambar hingga Generate RGB Table

## Pendahuluan

Dalam proyek **Image Griddy**, fitur utama adalah mengubah gambar yang diunggah pengguna menjadi tabel grid yang menampilkan nilai RGB (Red, Green, Blue) dari setiap pixel. Proses ini melibatkan beberapa langkah teknis mulai dari input gambar hingga rendering tabel akhir. Penjelasan ini akan memandu Anda melalui alur kerja lengkap, berdasarkan rencana implementasi yang telah dirancang.

## Langkah-Langkah Proses

### 1. Input Gambar (Upload)
- Pengguna mengunggah file gambar melalui komponen input file di UI.
- Mendukung format umum seperti PNG, JPG, dan JPEG.
- UI menggunakan drag-and-drop atau klik untuk memilih file.
- Validasi awal dilakukan untuk memastikan file adalah gambar valid dan dalam batas ukuran yang wajar (misalnya, maksimal beberapa MB untuk menghindari overload memori).

### 2. Pemrosesan Gambar
- File gambar dibaca menggunakan **FileReader API** untuk mengonversi file menjadi data URL atau array buffer.
- Data gambar kemudian dimuat ke dalam elemen `<img>` HTML untuk persiapan pemrosesan.
- Gambar digambar ke **Canvas API** (elemen `<canvas>` HTML5) untuk akses ke data pixel individual.

### 3. Ekstraksi Data Pixel
- Menggunakan metode `getImageData()` dari Canvas API untuk mendapatkan array data pixel mentah.
- Data pixel berupa array 1D yang berisi nilai RGBA (Red, Green, Blue, Alpha) untuk setiap pixel, dalam urutan baris demi baris.
- Iterasi melalui array ini untuk mengekstrak nilai RGB dari setiap koordinat (x, y).
- Nilai Alpha diabaikan karena fokus pada RGB murni.

### 4. Pembentukan Array 2D RGB
- Data RGB disusun dalam struktur array 2D, di mana:
  - Indeks baris mewakili koordinat Y (vertikal).
  - Indeks kolom mewakili koordinat X (horizontal).
- Setiap elemen array adalah tuple RGB dalam format `(R, G, B)`, misalnya `(255, 0, 0)` untuk merah murni.

### 5. Rendering Tabel Grid
- Tabel HTML dibuat dengan:
  - Header kolom untuk koordinat X (0, 1, 2, ..., width-1).
  - Header baris untuk koordinat Y (0, 1, 2, ..., height-1).
  - Sel-sel tabel menampilkan tuple RGB dalam format mudah dibaca, seperti `rgb(255, 0, 0)`.
- UI responsif menggunakan Tailwind CSS untuk tampilan yang menarik.

## Detail Teknis

- **Bahasa dan Framework**: TypeScript dengan Next.js 15 (App Router), menggunakan React untuk state management.
- **API Utama**: FileReader, Canvas API (`getImageData`), dan DOM manipulation untuk tabel.
- **State Management**: React state menyimpan data gambar dan array RGB 2D.
- **Utilitas**: Fungsi pembantu di `lib/utils.ts` untuk ekstraksi RGB dan validasi.
- **Komponen**: Semua komponen didefinisikan langsung di `page.tsx` sesuai pola arsitektur proyek.

## Optimisasi dan Handling Error

- **Optimisasi Performa**: Untuk gambar besar, gunakan scroll virtual atau paginasi tabel. Implementasikan `React.memo` dan `useMemo` untuk mencegah re-render berlebih. Pertimbangkan Web Workers untuk pemrosesan berat.
- **Handling Error**:
  - Validasi format file dan ukuran.
  - Try-catch untuk operasi Canvas yang mungkin gagal.
  - Pesan error jelas di UI untuk file invalid atau gambar terlalu besar.
  - Logging ke console untuk debugging.
- **Edge Cases**: Gambar 1x1 pixel, gambar transparan, atau palet warna terbatas.

## Kesimpulan

Proses ini mengubah gambar statis menjadi representasi data yang interaktif dan edukatif. Dengan menggunakan teknologi web standar seperti Canvas API, aplikasi ini dapat berjalan sepenuhnya di sisi klien tanpa memerlukan server. Fitur ini berguna untuk analisis gambar, pembelajaran konsep pixel, dan debugging aplikasi grafis. Implementasi mengikuti praktik terbaik untuk performa dan UX, dengan penanganan error yang robust.
