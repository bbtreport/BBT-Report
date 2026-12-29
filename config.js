const APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbzOPcKQlPLN41NZZWJo5fvdAn5rUsqZzsbdx24L88mC-U8GhBpA_XdinTuias46Q7jw/exec",
  SESSION_KEY: "deptSession",
  SHIFTS: [
    "Pagi (07:00 - 15:00)",
    "Siang (11:00 - 19:00)",
    "Full Day (07:00 - 19:00)",
    "Office Hour (08:00 - 17:00)"
  ],
  PERIODES: ["Harian", "Mingguan", "Bulanan", "Tahunan"],
  SECTION_PERIODES: {
    VIP: ["Harian", "Mingguan", "Bulanan", "Tahunan"],
    Ticketing: ["Harian", "Mingguan", "Bulanan", "Tahunan"],
    Operasional: ["Harian", "Mingguan", "Bulanan", "Tahunan"],
    Domestik: ["Harian", "Mingguan", "Bulanan", "Tahunan"],
    "Domestic Port & Marina": ["Harian", "Mingguan", "Bulanan", "Tahunan"],
    Greeter: ["Harian", "Mingguan", "Bulanan", "Tahunan"],
    Duty: ["Harian"],
    Admin: ["Harian", "Mingguan", "Bulanan", "Tahunan"]
  }
};

async function callApi(payload) {
  const res = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    body: JSON.stringify(payload),
    redirect: "follow"
  });

  const rawText = await res.text();
  try {
    return JSON.parse(rawText);
  } catch (err) {
    console.error("[API non-JSON]", payload?.action, {
      status: res.status,
      redirected: res.redirected,
      url: res.url,
      preview: rawText.slice(0, 300)
    });
    throw new Error(`HTTP ${res.status}: Respons server bukan JSON valid.`);
  }
}
