# MOD-03 — Komponen Pasif dan Material Penghantar

## Module Metadata

| Key | Value |
| :--- | :--- |
| subject_code | DDTK |
| order_index | 3 |
| title | Komponen Pasif dan Material Penghantar |
| summary | Membaca kode warna resistor dan memilih penghantar yang memenuhi kuat hantar arus. |
| topic_tag | dasar-komponen |
| cp_code | CP-DDTK-03 |
| cp_element | Komponen pasif dan material penghantar — REQUIRING SCHOOL VALIDATION |
| cp_statement | Resistor, kode warna, kapasitor, induktor, jenis kabel, dan KHA menurut PUIL. — REQUIRING SCHOOL VALIDATION |
| validation_status | provisional |
| assessment_indicators | IND-05, IND-06 |
| estimated_minutes | 90 |
| authoring_source | Platform-authored proof content M02 — REQUIRING SCHOOL VALIDATION |

## Objectives

| Code | Statement | Cognitive level | Order |
| :--- | :--- | :--- | :--- |
| TP-03 | Peserta didik dapat membaca kode warna resistor dan menentukan kuat hantar arus kabel yang aman untuk suatu beban. — REQUIRING SCHOOL VALIDATION | c3 | 1 |

## Simulation Links

| Simulation key | Objective | Order | Purpose |
| :--- | :--- | :--- | :--- |
| resistor-color-code | TP-03 | 1 | Membaca nilai hambatan dan toleransi dari gelang warna. |
| cable-sizing | TP-03 | 2 | Membandingkan arus beban dengan kemampuan hantar arus kabel. |

## Membaca Kode Warna Resistor {text}

Resistor empat gelang menggunakan dua gelang pertama untuk angka, gelang ketiga untuk pengali,
dan gelang keempat untuk toleransi. Sebagai contoh, gelang cokelat-hitam-merah-emas berarti
angka 1 dan 0, pengali $10^2$, dan toleransi 5%, sehingga nilai resistansinya 1.000 $\Omega$
dengan toleransi 5%.

Kode warna bukan sekadar hafalan: kesalahan membaca pengali mengubah nilai hambatan sepuluh kali
lipat. Periksa urutan gelang dari sisi yang benar dan bandingkan dengan pengukuran jika alat
ukur tersedia.

## Kuat Hantar Arus Kabel {procedure}

1. Tentukan arus beban ($I_b$) dari daya dan tegangan rangkaian.
2. Pilih kabel dengan kuat hantar arus ($I_z$) tidak kurang dari arus beban.
3. Periksa kesesuaian rating pengaman ($I_n$) dengan kabel dan beban.
4. Verifikasi penurunan tegangan agar peralatan tetap bekerja dengan baik.
