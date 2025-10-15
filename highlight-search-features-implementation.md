# Implementasi Fitur Pencarian Cell

## Fitur Pencarian Cell

### Apa
Fitur pencarian memungkinkan pengguna untuk mencari cell tertentu berdasarkan kriteria seperti koordinat, warna, atau atribut lainnya, dan menampilkan nilai RGB dari cell yang ditemukan.

### Kenapa
Fitur ini membantu pengguna menemukan cell yang diinginkan dengan cepat dalam grid yang luas, serta memberikan informasi warna RGB yang berguna untuk analisis, editing, atau pemrosesan gambar, meningkatkan efisiensi dan akurasi dalam bekerja dengan grid.

### Bagaimana
Implementasi melibatkan penambahan komponen input pencarian di UI, pengembangan logika pencarian yang dapat memfilter atau mencocokkan cell berdasarkan input pengguna seperti koordinat atau warna, ekstraksi detail lengkap cell termasuk koordinat dan nilai RGB, dan tampilan hasil pencarian yang menunjukkan cell yang cocok beserta detailnya. Implementasi ini tidak melibatkan event handler di setiap cell untuk menghindari beban render yang berat.
