const APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbzOPcKQlPLN41NZZWJo5fvdAn5rUsqZzsbdx24L88mC-U8GhBpA_XdinTuias46Q7jw/exec",
  SESSION_KEY: "deptSession",
  SHIFTS: [
    "Pagi (07:00 - 15:00)",
    "Siang (11:00 - 19:00)",
    "Full Day (07:00 - 19:00)"
  ],
  PERIODES: ["Harian", "Mingguan", "Bulanan"],
  SECTION_PERIODES: {
    VIP: ["Harian", "Mingguan", "Bulanan"],
    Ticketing: ["Harian", "Mingguan", "Bulanan"],
    Operasional: ["Harian", "Mingguan", "Bulanan"],
    Domestik: ["Harian", "Mingguan", "Bulanan"],
    Admin: ["Harian", "Mingguan", "Bulanan"]
  },
  // Cadangan lokal jika sheet Template_Checklist belum terisi
  SECTION_CHECKLISTS: {
    VIP: {
      awal: parseLines(`
        Cek kebersihan & kerapihan area lounge VIP
        Cek ketersediaan welcome drink, snack & fasilitas tamu
        Cek jadwal kedatangan tamu VIP / VVIP hari ini
      `),
      operasional: parseLines(`
        Penyambutan & pendampingan tamu VIP / VVIP sesuai prosedur
        Pemantauan kenyamanan ruang tunggu & ketersediaan fasilitas
      `),
      akhir: parseLines(`
        Rekap jumlah tamu VIP yang dilayani selama shift
        Rapikan area lounge & cek sisa stok konsumsi
        Serah terima catatan tamu / permintaan khusus ke shift berikutnya
      `)
    },
    Ticketing: {
      awal: parseLines(`
        Cek kesiapan sistem ticketing, printer & jaringan
        Hitung & catat stok awal boarding pass roll / voucher
        Cek informasi jadwal keberangkatan & tarif terbaru
      `),
      operasional: parseLines(`
        Pelayanan transaksi, issued tiket & bantuan penumpang di counter
        Kontrol penggunaan stok boarding pass roll & voucher berjalan
      `),
      akhir: parseLines(`
        Hitung & catat sisa stok akhir boarding pass roll / voucher
        Cocokkan rekap transaksi / tiket terjual dengan log shift
        Rapikan meja counter & amankan dokumen/perangkat
      `)
    },
    Operasional: {
      awal: parseLines(`
        Cek kesiapan jalur/gate, signage & peralatan lapangan
        Koordinasi jadwal keberangkatan & alur penumpang awal shift
        Cek komunikasi radio / perangkat koordinasi tim
      `),
      operasional: parseLines(`
        Pengaturan alur penumpang, antrean & proses boarding / gate
        Koordinasi tepat waktu keberangkatan & penanganan kendala lapangan
      `),
      akhir: parseLines(`
        Rekap total keberangkatan / pergerakan penumpang selama shift
        Catat delay, kendala teknis, atau insiden lapangan
        Pastikan area operasional aman & rapi saat penutupan shift
      `)
    },
    Domestik: {
      awal: parseLines(`
        Cek kesiapan area pelayanan & manifest domestik awal shift
        Verifikasi kelengkapan form / prosedur pemeriksaan domestik
        Cek alur antrean & informasi keberangkatan domestik
      `),
      operasional: parseLines(`
        Pemeriksaan kelengkapan manifest & pelayanan penumpang domestik
        Koordinasi pembaruan data / selisih informasi domestik
      `),
      akhir: parseLines(`
        Rekap total penumpang domestik yang terlayani
        Pastikan tidak ada dokumen/manifest tertinggal atau selisih
        Lakukan serah terima tugas domestik ke shift berikutnya
      `)
    },
    Admin: {
      awal: parseLines(`
        Cek kelengkapan berkas, surat masuk & antrean administrasi
        Pastikan template rekap harian / mingguan / bulanan siap
        Cek status kelengkapan data dari masing-masing section
      `),
      operasional: parseLines(`
        Pemrosesan administrasi, pengarsipan & rekap data berjalan
        Koordinasi kelengkapan laporan masuk antar section
      `),
      akhir: parseLines(`
        Rekap jumlah dokumen / arsip yang diproses selama shift
        Perbarui status rekonsiliasi & data pendukung laporan
        Backup / rapikan arsip sebelum meninggalkan meja kerja
      `)
    }
  },
  SECTION_FIELDS: {
    VIP: [
      { name: "Jumlah_Tamu_VIP", label: "Jumlah Tamu VIP Dilayani", type: "number" },
      { name: "Nama_VVIP_Instansi", label: "Nama Tamu VVIP / Instansi", type: "text" },
      { name: "Kesiapan_Lounge", label: "Kondisi Lounge & Konsumsi", type: "select", options: ["Lengkap & Siap", "Perlu Restock", "Ada Kendala"] }
    ],
    Ticketing: [
      { name: "Total_Tiket_Terjual", label: "Total Tiket Terjual / Issued", type: "number" },
      { name: "Stok_Boarding_Pass", label: "Sisa Stok Boarding Pass Roll", type: "number" },
      { name: "Voucher_Terpakai", label: "Jumlah Voucher Digunakan", type: "number" }
    ],
    Operasional: [
      { name: "Total_Keberangkatan", label: "Jumlah Keberangkatan / Trip", type: "number" },
      { name: "Status_Gate", label: "Status Gate & Boarding", type: "select", options: ["On Time Semua", "Ada Delay", "Kendala Teknis"] },
      { name: "Catatan_Lapangan", label: "Catatan Arus Penumpang", type: "text" }
    ],
    Domestik: [
      { name: "Penumpang_Domestik", label: "Total Penumpang Domestik", type: "number" },
      { name: "Pemeriksaan_Dokumen", label: "Kelengkapan Manifest Domestik", type: "select", options: ["Lengkap", "Ada Selisih Data"] }
    ],
    Admin: [
      { name: "Dokumen_Diproses", label: "Jumlah Dokumen / Arsip Diproses", type: "number" },
      { name: "Status_Rekonsiliasi", label: "Status Rekap Harian", type: "select", options: ["Selesai", "Dalam Proses", "Menunggu Data Section"] }
    ]
  }
};

function parseLines(rawText) {
  return String(rawText || "")
    .split("\n")
    .map(line => line.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
    .filter(Boolean);
}

async function callApi(payload) {
  const res = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return res.json();
}
