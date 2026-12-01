# Resume Perancangan Tugas Akhir

## Pengembangan Web *E-Learning* Dasar Listrik Berbantuan *AI Generatif* di SMK Nasional Berbah

> **Ringkasan Dokumen:** Referensi teknis *web development*, arsitektur database **Neon (Serverless PostgreSQL)**, mesin simulasi berbasis *motion*, dan desain pedagogis untuk mata pelajaran **Dasar-Dasar Teknik Ketenagalistrikan (Fase E / Kelas X SMK)**.

| Aspek Spesifikasi | Keterangan Ringkas |
| :--- | :--- |
| **Sasaran Sekolah & Mapel** | SMK Nasional Berbah — Dasar-Dasar Teknik Ketenagalistrikan (Fase E / Kelas X) |
| **Peran Pengguna (RBAC)** | Siswa (Kode Unik Kelas), Guru (Pengampu & Evaluator), Admin (Manajemen Sistem) |
| **Basis Data Utama** | Neon (Serverless PostgreSQL) + *Connection Pooling* + opsi `pgvector` untuk RAG |
| **Fitur AI Generatif Utama** | 1) Evaluasi Diagnostik Asesmen Naratif Personal; 2) Widget Chatbot Tutor LLM 24/7 |
| **Fitur Simulasi Motion** | Resistor & Uji Daya, Pengaman (MCB/Fuse/ELCB), Rangkaian DC + Aliran Arus, Ukuran Kabel (KHA/PUIL), + Simulasi Pendukung |

---

## 1. Ringkasan Permasalahan dan Matriks Solusi

Sistem dirancang untuk menjawab empat kesenjangan pembelajaran Dasar Listrik di SMK Nasional Berbah dengan memadukan simulasi fisika deterministik, evaluasi diagnostik berbasis AI Generatif, dan pendamping belajar mandiri.

| Permasalahan Lapangan | Solusi Sistem yang Dikembangkan | Komponen / Fitur Terkait |
| :--- | :--- | :--- |
| Asesmen pilihan ganda hanya menampilkan skor angka tanpa analisis diagnostik personal. | Penilaian skor deterministik dikombinasikan dengan metadata miskonsepsi pengecoh (*distractor*), lalu diolah LLM menjadi umpan balik naratif. | AI Diagnostic Evaluator, Peta Kelemahan Topik, Deep-Link Remedial |
| Konsep abstrak (misal pengaruh nilai resistor terhadap kecepatan arus) sulit dipahami dari gambar statis. | Visualisasi *motion real-time* di mana kecepatan dan kepadatan partikel arus berubah proporsional terhadap $I = V / R$. | Simulasi Rangkaian Interaktif, Simulasi Resistor, Pengaman MCB/ELCB, KHA Kabel |
| Siswa kesulitan saat belajar mandiri di rumah tanpa kehadiran guru untuk bertanya langsung. | Asisten chatbot berbasis LLM yang memahami konteks halaman, nilai simulasi aktif, dan riwayat kelemahan siswa. | Floating Chatbot Widget (Tutor Socratic) + RAG Materi & PUIL |
| Pemanfaatan AI di SMK masih sebatas pembuatan konten oleh guru, belum menyentuh sisi adaptif siswa. | AI bertindak langsung sebagai mesin evaluasi adaptif personal dan tutor interaktif yang terintegrasi dengan data belajar siswa. | Pipeline `generateObject` Evaluasi AI, Remedial Micro-Quiz, Analitik Kelas Guru |

---

## 2. Arsitektur Teknis dan Rekomendasi *Tech Stack*

Arsitektur dirancang modern, hemat biaya, responsif untuk perangkat HP maupun PC laboratorium sekolah, serta optimal dijalankan bersama database *serverless* Neon.

* **Framework Full-Stack:** **Next.js (App Router) + TypeScript** untuk SSR/RSC, proteksi API Key LLM di sisi server, serta *streaming* respons chatbot.
* **Antarmuka (UI/UX):** **Tailwind CSS + shadcn/ui** untuk tata letak bersih, responsif (*mobile-first*), dan mendukung mode terang/gelap.
* **Mesin Simulasi & Motion:** **Framer Motion (`motion/react`) + SVG / HTML5 Canvas** untuk animasi aliran elektron, lengkungan bimetal MCB, dan perubahan warna kabel panas.
* **Database (Neon PostgreSQL):** **Drizzle ORM** / **Prisma** dengan driver `@neondatabase/serverless` dan *pooled connection* (`-pooler`). Memanfaatkan **Neon Branching** (`dev`, `staging`, `prod`) dan ekstensi `pgvector` untuk RAG.
* **Lapisan AI Generatif:** **Vercel AI SDK** menggunakan `streamText` (chatbot *real-time*) dan `generateObject` dengan skema Zod/JSON (laporan evaluasi diagnostik terstruktur).

> **Prinsip Penting Rekayasa — Pemisahan Fisika Deterministik vs AI Generatif:**
> Seluruh perhitungan fisika dan kelistrikan (Hukum Ohm, Hukum Kirchhoff, kode warna IEC 60062, KHA kabel PUIL, dan jatuh tegangan) wajib dihitung secara deterministik di kode TypeScript. LLM tidak boleh mengarang angka hitungan; peran LLM adalah menafsirkan *state* simulasi, menjelaskan konsep secara intuitif, dan menyusun diagnosis pedagogis.

---

## 3. Sistem Autentikasi, RBAC, dan Kode Unik Kelas

| Role | Mekanisme Masuk (*Login*) | Hak Akses & Fitur Utama |
| :--- | :--- | :--- |
| **Siswa** | **Kode Unik Kelas** dari Guru + NISN/Username & Password/PIN (tanpa wajib email agar praktis bagi siswa SMK). | Gabung kelas otomatis via validasi kode unik, akses modul materi & simulasi, kerjakan asesmen (*Pre-test*, Kuis, *Post-test*), lihat evaluasi naratif AI, gunakan Chatbot Widget. |
| **Guru** | Email + Password (*Role-Based Access Control*). | *Generate* & kelola Kode Unik Kelas (misal `X-TITL1-2026`) beserta masa aktif, kelola modul & bank soal (manual/bantuan AI), pantau *Dashboard* Diagnostik & *Heatmap* Miskonsepsi kelas. |
| **Admin** | Email + Password (Akses Administrator). | Manajemen akun Guru & Siswa, master data kelas/tahun ajaran, pemetaan Capaian Pembelajaran (CP), monitoring kuota/log token AI, serta pemeliharaan sistem. |

---

## 4. Pemetaan Materi Dasar Listrik (Kelas X SMK — Kurikulum Merdeka)

Materi disusun selaras dengan Capaian Pembelajaran Fase E (**Dasar-Dasar Teknik Ketenagalistrikan**) dan terhubung langsung dengan *tag* topik pada bank soal serta konteks chatbot:

1. **Keselamatan & Kesehatan Kerja (K3LH):** Bahaya kejut listrik, proteksi sentuh langsung/tidak langsung, serta fungsi MCB, Sekering, dan ELCB/RCCB.
2. **Besaran & Konsep Dasar Kelistrikan:** Muatan listrik, tegangan ($V$), kuat arus ($I$), hambatan ($R$), daya ($P$), dan energi listrik ($W$).
3. **Komponen Pasif & Material Penghantar:** Resistor (kode warna 4/5/6 gelang, toleransi, rating daya watt), kapasitor, induktor, jenis kabel (NYA/NYM/NYY), dan Kuat Hantar Arus (KHA) mengacu PUIL.
4. **Rangkaian Listrik Arus Searah (DC):** Hukum Ohm, Hukum Kirchhoff I & II (KCL/KVL), rangkaian seri, paralel, campuran, serta pembagi tegangan dan arus.
5. **Alat Ukur & Alat Uji Kelistrikan:** Prinsip kerja, pembacaan skala, pemilihan batas ukur, dan prosedur K3 penggunaan Multimeter (AVOmeter) & Tang Ampere.
6. **Pengenalan Arus Bolak-Balik (AC) & Penerangan Dasar:** Gelombang sinusoidal 50 Hz (220V), segitiga daya ($P, Q, S$), dan diagram pengawatan saklar 1-fasa.

---

## 5. Fitur Simulasi Interaktif Berbasis *Motion*

Setiap modul simulasi dilengkapi kontrol parameter (*slider*/*toggle*), visualisasi gerak dinamis, panel perhitungan rumus langkah demi langkah, serta tombol **"Tanya AI tentang Simulasi Ini"**.

### 5.1. Simulasi Inti (Sesuai Spesifikasi Produk)

| Nama Simulasi | Kontrol Interaktif & Input | Visualisasi *Motion* & Output Pembelajaran |
| :--- | :--- | :--- |
| **Kalkulator & Lab Kapasitas Resistor** | Pemilih gelang warna (4/5/6 gelang), *slider* tegangan sumber ($V$), pilihan rating daya (`0,25 W` – `5 W`). | Menampilkan nilai $\Omega$, toleransi, batas arus aman. Jika daya disipasi $P = V^2 / R$ melebihi kapasitas watt, muncul animasi resistor memerah, berasap, dan putus. |
| **Cara Kerja Pengaman (MCB, Fuse, ELCB)** | Saklar beban bertahap (*Overload*), tombol simulasi Korsleting (*Short Circuit*), dan tombol Arus Bocor ke bodi logam. | Animasi penampang internal MCB: pelat bimetal melengkung lambat (*trip* termal) vs kumparan elektromagnetik menendang tuas instan (*trip* magnetik), serta respon ELCB 30 mA. |
| **Rangkaian Seri, Paralel, & Campuran** | *Slider* $V$ sumber dan nilai $R_1, R_2, R_3$; saklar pemutus cabang; mode rangkaian seri/paralel/campuran. | Partikel elektron/arus bergerak di kawat dengan kecepatan proporsional terhadap besar arus ($I = V / R$) per cabang, kecerahan lampu dinamis, serta hitung *live* KVL/KCL. |
| **Penentuan Ukuran Kabel & KHA (PUIL)** | Jenis kabel (NYA/NYM/NYY), daya/arus beban, panjang kabel (m), pilihan luas penampang (`1,5` – `16 mm²`). | Menghitung *Voltage Drop* ($\Delta V\%$), kesesuaian rating MCB ($I_b \le I_n \le I_z$), dan visualisasi suhu kabel (hijau aman → kuning hangat → merah *overheat*). |

### 5.2. Rekomendasi Simulasi Tambahan (Pengayaan Praktik SMK)

* **Multimeter (AVOmeter) Virtual & Kesalahan Probe:** Siswa memutar *selector switch* (`V DC`, `V AC`, `Ω`, `mA`) dan menempelkan probe ke rangkaian. Kesalahan mode (misal mengukur tegangan di mode $\Omega$ atau arus secara paralel) memicu simulasi sekering meter putus.
* **Simulator Pengawatan (*Wiring*) Penerangan 1-Fasa:** Merangkai kabel Fasa, Netral, dan Grounding sesuai warna PUIL untuk saklar tunggal, seri, dan tukar (hotel); salah sambung fasa-netral langsung men-*trip*-kan MCB.
* **Simulator Daya, kWh Meter, & Faktor Daya ($\cos\varphi$):** Membandingkan beban resistif vs induktif lengkap dengan animasi putaran/pulsa kWh meter serta tampilan segitiga daya ($P, Q, S$).

---

## 6. Desain Asesmen & Mesin Evaluasi Diagnostik AI

Evaluasi AI dirancang bertingkat agar umpan balik tidak bersifat generik, melainkan langsung menunjuk letak miskonsepsi konsep siswa:

1. **Metadata Soal & Pengecoh (*Distractor*):** Setiap butir soal pilihan ganda memiliki `topic_tag` (misal `rangkaian_paralel`), level kognitif (C1–C4), dan `distractor_diagnosis` pada tiap opsi salah A/B/C/D (contoh: memilih opsi B menandakan siswa menjumlahkan hambatan paralel layaknya seri).
2. **Penilaian & Pengolahan AI:** Saat siswa *submit*, backend menghitung skor eksak secara deterministik lalu mengirimkan ringkasan jawaban salah + diagnosis pengecoh ke LLM via `generateObject`.
3. **Penyimpanan & Akses Riwayat:** Hasil evaluasi tersimpan permanen di Neon DB (tabel `ai_evaluations`) agar dapat ditinjau ulang siswa maupun dianalisis oleh Guru.

**Empat Komponen Wajib Umpan Balik Naratif AI kepada Siswa:**

1. **Ringkasan Capaian Belajar:** Apresiasi dan ringkasan penguasaan kompetensi secara komunikatif.
2. **Peta Kelemahan & Miskonsepsi Spesifik:** Penjelasan letak kesalahan berpikir pada topik tertentu tanpa sekadar menyebut kunci jawaban.
3. **Rekomendasi Simulasi & Modul Perbaikan:** Tautan langsung (*deep-link*) ke simulasi terkait lengkap dengan saran parameter uji coba.
4. **Latihan Remedial Mikro Adaptif:** Opsi membuat 2–3 soal latihan ulang otomatis yang difokuskan pada topik terlemah siswa.

---

## 7. Asisten Chatbot Tutor LLM (Widget Sudut Web)

* **Tampilan *Floating Collapsible*:** Widget obrolan berada di sudut kanan bawah agar tidak mengganggu kanvas simulasi atau bacaan materi.
* ***Context-Aware Prompting*:** Setiap pertanyaan otomatis membawa metadata modul aktif, *snapshot* nilai parameter simulasi saat itu ($V, R, I$, status pengaman), dan topik lemah siswa.
* ***Guardrail* Pedagogis (Tutor Socratic):** Chatbot membimbing siswa langkah demi langkah dengan analogi sederhana (misal analogi aliran air), merender rumus matematika rapi (KaTeX), dan menolak memberikan jawaban mentah saat sesi ujian berlangsung.
* **Dukungan RAG (`pgvector` Neon):** Mengindeks modul ajar guru dan aturan dasar PUIL sehingga jawaban tetap akurat sesuai kurikulum SMK Nasional Berbah.

---

## 8. Skema Database Neon (PostgreSQL) & Variasi Fitur *Novelty*

### 8.1. Struktur Tabel Relasional Inti

| Nama Tabel | Kolom Kunci & Fungsi Utama |
| :--- | :--- |
| `users` | `id`, `name`, `username_nisn`, `email`, `password_hash`, `role` (`admin` / `teacher` / `student`) |
| `classes` & `class_enrollments` | `id`, `name`, `teacher_id`, `join_code` (unik), `is_active`, `expires_at`; relasi siswa ke kelas |
| `learning_modules` | `id`, `title`, `cp_code`, `order_index`, `content_markdown`, `simulation_type`, `embedding` (`pgvector`) |
| `assessments` & `questions` | `id`, `class_id`, `type` (`pretest`/`quiz`/`posttest`); `options_json`, `topic_tag`, `distractor_diagnosis_json` |
| `assessment_attempts` & `ai_evaluations` | `id`, `assessment_id`, `student_id`, `score`, `answers_json`; `weak_topics_json`, `narrative_feedback`, `remedial_plan` |
| `chat_sessions` & `chat_messages` | `id`, `student_id`, `module_id`, `simulation_state_json`, `role` (`user`/`assistant`), `content` |

### 8.2. Variasi Fitur Tambahan (Nilai Kebaruan & Dukungan Penelitian)

1. **Dashboard *Heatmap* Miskonsepsi Kelas (Guru):** Menampilkan topik yang paling sering salah di kelas X beserta rangkuman analisis AI untuk bahan penguatan guru di kelas/bengkel.
2. **Sistem *Pre-Test*, *Post-Test*, & Ekspor Data:** Memudahkan pengambilan data kuantitatif penelitian (misal perhitungan *N-Gain* efektivitas media) dalam format CSV/Excel.
3. **Mode Simulasi Aman vs Mode Bahaya K3:** Memvisualisasikan kegagalan listrik (resistor terbakar, kabel meleleh, MCB *trip*, sekering AVOmeter putus) secara aman sebelum praktik bengkel.
4. **Gamifikasi Kompetensi & Lencana K3:** Penghargaan *badge* (misal *Master Hukum Ohm*, *Zero Short-Circuit Wiring*) untuk meningkatkan motivasi belajar siswa.
5. ***Learning Analytics Log*:** Mencatat durasi baca materi, frekuensi interaksi simulasi, dan riwayat konsultasi chatbot sebagai data pendukung pembahasan skripsi.
