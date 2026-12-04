# Curriculum Mapping

Stage: 1 — Discovery
Scope: `Dasar-Dasar Teknik Ketenagalistrikan`, `Fase E` / `Kelas X`, limited to the six subject
areas recorded in `Resume_Pengembangan_E-Learning_Dasar_Listrik_AI.md` §4.

**No official `Capaian Pembelajaran` or `Alur Tujuan Pembelajaran` document for this subject has
been supplied to the repository** (`BLK-001` in `docs/00-governance/BLOCKERS.md`). Every CP code,
every `Tujuan Pembelajaran` statement and every assessment indicator below is therefore a
provisional placeholder derived from the topic list in the Resume and is marked
`REQUIRING SCHOOL VALIDATION`. No row may be treated as an official curriculum citation, used in
a thesis appendix, or hard-coded into seed data until the school supplies the document and the
row is replaced with its wording and code. Generic Kurikulum Merdeka text was deliberately not
substituted (`DOCUMENTATION-STANDARDS.md` §5).

## 1. CP → Tujuan Pembelajaran

| CP code | CP element (`Capaian Pembelajaran`) | TP ID | `Tujuan Pembelajaran` | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| CP-01 — REQUIRING SCHOOL VALIDATION | Keselamatan dan kesehatan kerja listrik: hazard kejut listrik, proteksi sentuh langsung dan tidak langsung, fungsi pengaman. | TP-01 — REQUIRING SCHOOL VALIDATION | Peserta didik dapat menjelaskan bahaya kejut listrik dan memilih pengaman yang sesuai (MCB, sekering, ELCB) untuk suatu kondisi gangguan. — REQUIRING SCHOOL VALIDATION | `Resume` §4 topic 1; official Fase E document not supplied |
| CP-02 — REQUIRING SCHOOL VALIDATION | Besaran dan konsep dasar kelistrikan: muatan, tegangan, arus, hambatan, daya, energi. | TP-02 — REQUIRING SCHOOL VALIDATION | Peserta didik dapat menghitung dan menjelaskan hubungan antara tegangan, arus, hambatan, daya, dan energi pada rangkaian sederhana. — REQUIRING SCHOOL VALIDATION | `Resume` §4 topic 2; official Fase E document not supplied |
| CP-03 — REQUIRING SCHOOL VALIDATION | Komponen pasif dan material penghantar: resistor, kode warna, kapasitor, induktor, jenis kabel, KHA menurut PUIL. | TP-03 — REQUIRING SCHOOL VALIDATION | Peserta didik dapat membaca kode warna resistor dan menentukan kuat hantar arus kabel yang aman untuk suatu beban. — REQUIRING SCHOOL VALIDATION | `Resume` §4 topic 3; official Fase E document not supplied |
| CP-04 — REQUIRING SCHOOL VALIDATION | Rangkaian listrik arus searah: Hukum Ohm, Hukum Kirchhoff, seri, paralel, campuran, pembagi tegangan dan arus. | TP-04 — REQUIRING SCHOOL VALIDATION | Peserta didik dapat menganalisis rangkaian seri, paralel, dan campuran menggunakan Hukum Ohm serta Hukum Kirchhoff I dan II. — REQUIRING SCHOOL VALIDATION | `Resume` §4 topic 4; official Fase E document not supplied |
| CP-05 — REQUIRING SCHOOL VALIDATION | Alat ukur dan alat uji kelistrikan: prinsip kerja, pembacaan skala, pemilihan batas ukur, prosedur K3 multimeter dan tang ampere. | TP-05 — REQUIRING SCHOOL VALIDATION | Peserta didik dapat memilih mode dan batas ukur yang benar serta membaca hasil pengukuran multimeter dan tang ampere secara aman. — REQUIRING SCHOOL VALIDATION | `Resume` §4 topic 5; official Fase E document not supplied |
| CP-06 — REQUIRING SCHOOL VALIDATION | Pengenalan arus bolak-balik dan penerangan dasar: gelombang sinusoidal 50 Hz 220 V, segitiga daya, pengawatan saklar satu fasa. | TP-06 — REQUIRING SCHOOL VALIDATION | Peserta didik dapat menjelaskan besaran AC, membedakan daya aktif, reaktif, dan semu, serta menggambar diagram pengawatan saklar satu fasa. — REQUIRING SCHOOL VALIDATION | `Resume` §4 topic 6; official Fase E document not supplied |

## 2. Tujuan Pembelajaran → Module

| TP ID | Module ID | Module title (student-facing, Indonesian) | Requirement IDs | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| TP-01 — REQUIRING SCHOOL VALIDATION | MOD-01 | Keselamatan dan Kesehatan Kerja (K3LH) | FR-LEARN-001, FR-LEARN-002, FR-LEARN-004 | `Resume` §4 topic 1 |
| TP-02 — REQUIRING SCHOOL VALIDATION | MOD-02 | Besaran dan Konsep Dasar Kelistrikan | FR-LEARN-001, FR-LEARN-002, FR-LEARN-004 | `Resume` §4 topic 2 |
| TP-03 — REQUIRING SCHOOL VALIDATION | MOD-03 | Komponen Pasif dan Material Penghantar | FR-LEARN-001, FR-LEARN-002, FR-LEARN-007 | `Resume` §4 topic 3 |
| TP-04 — REQUIRING SCHOOL VALIDATION | MOD-04 | Rangkaian Listrik Arus Searah (DC) | FR-LEARN-001, FR-LEARN-002, FR-LEARN-004 | `Resume` §4 topic 4 |
| TP-05 — REQUIRING SCHOOL VALIDATION | MOD-05 | Alat Ukur dan Alat Uji Kelistrikan | FR-LEARN-001, FR-LEARN-002, FR-LEARN-007 | `Resume` §4 topic 5 |
| TP-06 — REQUIRING SCHOOL VALIDATION | MOD-06 | Arus Bolak-Balik dan Penerangan Dasar | FR-LEARN-001, FR-LEARN-002, FR-LEARN-004 | `Resume` §4 topic 6 |

Module authoring and publication are governed by `FR-LEARN-006`; the catalog, objectives and
embedded simulation links above are the student-visible contract of each module. The CP mapping
row a module references is maintained through `FR-ADMIN-003`.

## 3. Module → Assessment Indicator

| Module ID | Indicator ID | Assessment indicator | Assessment type | Requirement IDs |
| :--- | :--- | :--- | :--- | :--- |
| MOD-01 | IND-01 — REQUIRING SCHOOL VALIDATION | Menentukan pengaman yang tepat untuk gangguan sentuh tidak langsung pada bodi logam. — REQUIRING SCHOOL VALIDATION | Quiz | FR-ASSESS-001, FR-ASSESS-003 |
| MOD-01 | IND-02 — REQUIRING SCHOOL VALIDATION | Membedakan respons MCB termal, MCB magnetik, dan ELCB. — REQUIRING SCHOOL VALIDATION | Posttest | FR-ASSESS-002, FR-ASSESS-003 |
| MOD-02 | IND-03 — REQUIRING SCHOOL VALIDATION | Menghitung arus dari tegangan dan hambatan yang diberikan. — REQUIRING SCHOOL VALIDATION | Pretest | FR-ASSESS-001, FR-ASSESS-003 |
| MOD-02 | IND-04 — REQUIRING SCHOOL VALIDATION | Menghitung daya dan energi listrik pada beban resistif. — REQUIRING SCHOOL VALIDATION | Quiz | FR-ASSESS-002, FR-ASSESS-003 |
| MOD-03 | IND-05 — REQUIRING SCHOOL VALIDATION | Membaca nilai dan toleransi resistor dari kode warna empat atau lima gelang. — REQUIRING SCHOOL VALIDATION | Quiz | FR-ASSESS-001, FR-ASSESS-003 |
| MOD-03 | IND-06 — REQUIRING SCHOOL VALIDATION | Menentukan luas penampang kabel yang memenuhi KHA untuk arus beban tertentu. — REQUIRING SCHOOL VALIDATION | Posttest | FR-ASSESS-002, FR-ASSESS-006 |
| MOD-04 | IND-07 — REQUIRING SCHOOL VALIDATION | Menghitung hambatan pengganti rangkaian seri, paralel, dan campuran. — REQUIRING SCHOOL VALIDATION | Quiz | FR-ASSESS-001, FR-ASSESS-006 |
| MOD-04 | IND-08 — REQUIRING SCHOOL VALIDATION | Menerapkan Hukum Kirchhoff I dan II pada satu rangkaian dua loop. — REQUIRING SCHOOL VALIDATION | Posttest | FR-ASSESS-002, FR-ASSESS-006 |
| MOD-05 | IND-09 — REQUIRING SCHOOL VALIDATION | Memilih mode dan batas ukur multimeter yang benar untuk besaran yang diukur. — REQUIRING SCHOOL VALIDATION | Quiz | FR-ASSESS-001, FR-ASSESS-003 |
| MOD-05 | IND-10 — REQUIRING SCHOOL VALIDATION | Menjelaskan akibat pengukuran arus secara paralel atau tegangan pada mode hambatan. — REQUIRING SCHOOL VALIDATION | Posttest | FR-ASSESS-002, FR-ASSESS-003 |
| MOD-06 | IND-11 — REQUIRING SCHOOL VALIDATION | Membedakan daya aktif, reaktif, dan semu pada beban induktif. — REQUIRING SCHOOL VALIDATION | Quiz | FR-ASSESS-001, FR-ASSESS-003 |
| MOD-06 | IND-12 — REQUIRING SCHOOL VALIDATION | Mengidentifikasi kesalahan pengawatan fasa-netral pada saklar satu fasa. — REQUIRING SCHOOL VALIDATION | Posttest | FR-ASSESS-002, FR-ASSESS-006 |

Every indicator above is provisional and covered by `BLK-001`. Item authoring, distractor
diagnosis and scoring are governed by `FR-ASSESS-001`, `FR-ASSESS-002`, `FR-ASSESS-003` and
`FR-ASSESS-006`; results feed the teacher heatmap through `FR-ANALYTICS-002`.

## 4. Module → Simulation

| Module ID | Simulation | Requirement IDs | Observable quantity | Standards reference |
| :--- | :--- | :--- | :--- | :--- |
| MOD-01 | Protection devices: MCB, fuse, ELCB | FR-SIM-003, FR-EXTRA-004 | Trip delay and trip type versus overload, short circuit and leakage current | PUIL protection rules — REQUIRING SCHOOL VALIDATION |
| MOD-02 | Series and parallel circuit with live current animation | FR-SIM-004 | Branch current against `I = V / R`, and power against `P = V · I` | Ohm's law; PUIL not applicable |
| MOD-03 | Resistor capacity laboratory | FR-SIM-002 | Resistance and tolerance from colour bands; dissipation against power rating | IEC 60062 colour code — REQUIRING SCHOOL VALIDATION |
| MOD-03 | Cable sizing and ampacity | FR-SIM-005 | Voltage drop percentage and the `I_b ≤ I_n ≤ I_z` verdict | PUIL ampacity tables — REQUIRING SCHOOL VALIDATION |
| MOD-04 | Series, parallel and mixed DC circuit | FR-SIM-004, FR-SIM-001 | KCL at each node and KVL around each loop | Kirchhoff's laws; PUIL not applicable |
| MOD-05 | Virtual multimeter with probe errors | FR-SIM-008 | Meter reading versus selected mode and range | Manufacturer procedure and K3 practice — REQUIRING SCHOOL VALIDATION |
| MOD-06 | Single-phase lighting wiring | FR-SIM-009 | Conductor colour assignment and trip on a phase-to-neutral fault | PUIL conductor colours — REQUIRING SCHOOL VALIDATION |
| MOD-06 | Power, kWh meter and power factor | FR-SIM-010 | P, Q and S for resistive versus inductive load; register advance rate | 50 Hz / 220 V supply — REQUIRING SCHOOL VALIDATION |

## 5. Traceability Summary

The chain is complete at requirement level but provisional at curriculum level:

| Link | Status |
| :--- | :--- |
| CP → `Tujuan Pembelajaran` (Table 1) | Provisional, `REQUIRING SCHOOL VALIDATION` (`BLK-001`) |
| `Tujuan Pembelajaran` → Module (Table 2) | Provisional text, implemented by `FR-LEARN-001`, `FR-LEARN-002` |
| Module → Assessment indicator (Table 3) | Provisional text, implemented by `FR-ASSESS-001`–`FR-ASSESS-003` |
| Module → Simulation (Table 4) | Formula-level complete, standard clauses `REQUIRING SCHOOL VALIDATION` |
| TP → ATP sequence position | Not mapped; the ATP document has not been supplied (`BLK-001`) |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05