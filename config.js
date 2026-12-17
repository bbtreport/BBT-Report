const APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbzOPcKQlPLN41NZZWJo5fvdAn5rUsqZzsbdx24L88mC-U8GhBpA_XdinTuias46Q7jw/exec",
  SESSION_KEY: "deptSession",
  SHIFTS: [
    "Pagi (07:00 - 15:00)",
    "Siang (11:00 - 19:00)",
    "Full Day (07:00 - 19:00)",
    "Malam"
  ],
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

async function callApi(payload) {
  const res = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return res.json();
}
