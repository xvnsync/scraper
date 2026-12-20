# Scraper

Selamat datang di **Scraper**, sebuah repository sharing code yang berisi kumpulan kode scraper JavaScript yang saya buat dan bagikan untuk dipelajari, digunakan, dan dikembangkan kembali.

Repository ini dibuat sebagai tempat berbagi hasil eksplorasi saya dalam memahami cara sebuah website menyajikan data, bagaimana API publik bekerja, dan bagaimana data tersebut dapat diambil serta diolah menjadi format JSON yang rapi dan mudah digunakan. Setiap file di dalam repository ini berdiri sendiri dan diberi nama sesuai dengan website atau layanan yang menjadi targetnya, sehingga strukturnya mudah dipahami dan mudah dikembangkan ketika ada scraper baru yang ditambahkan.

## Tentang Repository Ini

Scraper bukan sekadar kumpulan kode yang dibuat secara asal. Setiap scraper di repository ini disusun melalui proses investigasi terlebih dahulu, mulai dari memahami struktur website, mencari sumber data yang paling stabil, memeriksa endpoint atau API yang digunakan, sampai memastikan hasil akhirnya memiliki format yang konsisten.

Tujuan repository ini adalah untuk berbagi pengetahuan dan memudahkan siapa pun yang sedang belajar web scraping, membangun bot, membuat REST API, atau mengembangkan aplikasi yang membutuhkan data dari website lain. Kode yang dibagikan diharapkan dapat menjadi bahan belajar sekaligus titik awal untuk membuat proyek yang lebih besar.

## Isi Repository

Saat ini repository ini berisi beberapa file berikut:

- **nanobanana.js** — Editor gambar Nano Banana dari Unwatermark AI untuk mengedit gambar menggunakan prompt teks, dengan dukungan input local path, Buffer, atau URL serta pilihan aspect ratio.
- **saveus.js** — Downloader SaveUs untuk menganalisis URL media dari banyak platform, mengambil detail serta format video dan audio MP3, lalu membuat job download sampai link file hasilnya siap.
- **spotify.js** — Scraper metadata musik legal untuk search track, album, artist, dan playlist serta detail track, album, artist, dan playlist Spotify, lengkap dengan cover, durasi, tanggal rilis, genre, preview resmi apabila tersedia, serta plain lyrics dan synced lyrics dari LRCLIB.
- **savefromins.js** — Downloader Instagram dari SaveFromIns untuk mengambil detail media serta link download video, foto, carousel, dan audio MP3 apabila tersedia.
- **templateviral.js** — Scraper untuk mengambil daftar template dari halaman utama dan pencarian Template Viral, termasuk dukungan pengaturan jumlah data yang ingin diambil.
- **tiktok.js** — Scraper profile publik TikTok untuk mengambil informasi pengguna, bio, avatar, status akun, tautan bio, dan statistik seperti followers, following, likes, serta jumlah video.
- **venice.js** — Integrasi chat Venice AI menggunakan API resmi Venice, lengkap dengan dukungan system prompt, riwayat percakapan, pemilihan model, dan daftar model yang tersedia.

Daftar tersebut akan terus bertambah seiring dengan adanya website atau layanan baru yang saya eksplorasi. Setiap scraper baru akan ditambahkan sebagai file terpisah dengan nama yang sesuai agar repository ini tetap rapi dan mudah ditelusuri.

## Standar Kode

Agar setiap file mudah dibaca dan konsisten, scraper di repository ini mengikuti standar berikut:

- Menggunakan JavaScript untuk Node.js.
- Menggunakan format CommonJS.
- Menggunakan indentasi empat spasi.
- Mengutamakan kode yang sederhana, jelas, dan mudah dikembangkan.
- Menyertakan penanganan error agar kegagalan request tidak membuat aplikasi berhenti secara tiba-tiba.
- Menggunakan timeout pada request untuk menghindari proses yang menggantung terlalu lama.
- Mengembalikan hasil dalam format JSON yang konsisten.
- Menyertakan identitas creator pada setiap hasil scraper.
- Tidak menuliskan API key, token, cookie, atau data rahasia lainnya langsung di dalam kode.

Standar tersebut diterapkan supaya setiap file tidak hanya dapat dijalankan, tetapi juga nyaman dibaca, dipelajari, dan dimodifikasi sesuai kebutuhan masing-masing.

## Cara Menggunakan

Setiap file dapat digunakan secara terpisah sesuai kebutuhan. Secara umum, Anda hanya perlu mengambil file scraper yang diinginkan, memasukkannya ke dalam proyek Node.js Anda, lalu memanggil fungsi yang tersedia dari file tersebut.

Beberapa scraper mungkin membutuhkan konfigurasi tambahan, seperti API key atau environment variable. Jika hal tersebut diperlukan, keterangan pendukungnya akan dituliskan di dalam file scraper yang bersangkutan. Pastikan data rahasia seperti API key disimpan dengan aman dan tidak dibagikan ke publik.

## Catatan Penting

Website dan API dapat berubah sewaktu-waktu. Endpoint, struktur data, batas request, maupun kebijakan akses dari sebuah layanan dapat diperbarui oleh pemiliknya, sehingga scraper yang sebelumnya berjalan normal mungkin membutuhkan penyesuaian di kemudian hari.

Gunakan kode di repository ini secara bijak dan bertanggung jawab. Hormati ketentuan layanan, batas penggunaan, serta hak pemilik website atau layanan yang menjadi target. Jangan menggunakan scraper untuk membebani server, melewati sistem keamanan, mengakses data pribadi, atau melakukan aktivitas yang merugikan pihak lain.

Repository ini dibagikan untuk tujuan pembelajaran dan pengembangan. Pengguna bertanggung jawab penuh atas cara mereka menggunakan kode yang tersedia di dalamnya.

## Kontribusi dan Masukan

Masukan, laporan error, dan saran pengembangan sangat diterima. Jika Anda menemukan scraper yang tidak lagi berfungsi, memiliki ide perbaikan, atau ingin mengusulkan website lain untuk dieksplorasi, silakan sampaikan melalui repository ini.

Setiap kontribusi yang membantu menjaga kualitas, kerapian, dan kebermanfaatan repository ini akan sangat dihargai.

## Creator

Repository ini dibuat dan dikelola oleh **XvnSynC**.

Telegram: [t.me/luyatiem](https://t.me/luyatiem)

Terima kasih sudah berkunjung. Semoga kode yang dibagikan di repository ini bermanfaat, dapat membantu proses belajar Anda, dan menginspirasi lahirnya proyek-proyek baru yang lebih baik.
