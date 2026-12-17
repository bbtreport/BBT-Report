const LaporanModule = {
  allReports: [],

  initFormDefaults() {
    const shiftSelect = document.getElementById("inp-shift");
    shiftSelect.innerHTML = APP_CONFIG.SHIFTS.map(s => `<option value="${s}">${s}</option>`).join("");

    this.resetForm();
  },

  resetForm() {
    const activeSection = AuthModule.getActiveSection();
    const user = AuthModule.currentUser;

    document.getElementById("form-laporan").reset();
    document.getElementById("inp-section").value = activeSection;
    document.getElementById("inp-pelapor").value = user ? user.nama : "";
    document.getElementById("form-title").innerText = `Form Laporan Section ${activeSection}`;
    document.getElementById("inp-tanggal").valueAsDate = new Date();

    this.renderDynamicFields(activeSection);
  },

  renderDynamicFields(section) {
    const container = document.getElementById("dynamic-fields");
    container.innerHTML = "";
    const fields = APP_CONFIG.SECTION_FIELDS[section] || [];
    if (fields.length === 0) return;

    const title = document.createElement("p");
    title.className = "dynamic-title";
    title.innerText = `Detail Khusus Section ${section}:`;
    container.appendChild(title);

    fields.forEach(f => {
      const div = document.createElement("div");
      div.className = "form-group";

      const label = document.createElement("label");
      label.innerText = f.label;
      div.appendChild(label);

      let input;
      if (f.type === "select") {
        input = document.createElement("select");
        f.options.forEach(opt => {
          const optionEl = document.createElement("option");
          optionEl.value = opt;
          optionEl.innerText = opt;
          input.appendChild(optionEl);
        });
      } else {
        input = document.createElement("input");
        input.type = f.type;
        input.required = true;
      }

      input.dataset.fieldKey = f.name;
      input.className = "custom-section-input";
      div.appendChild(input);
      container.appendChild(div);
    });
  },

  async handleSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit");
    btn.disabled = true;
    btn.innerText = "Mengirim...";

    const dataKhusus = {};
    document.querySelectorAll(".custom-section-input").forEach(el => {
      dataKhusus[el.dataset.fieldKey] = el.value;
    });

    const payload = {
      action: "submitLaporan",
      tanggalShift: document.getElementById("inp-tanggal").value,
      shift: document.getElementById("inp-shift").value,
      section: document.getElementById("inp-section").value,
      pelapor: AuthModule.currentUser.nama,
      ringkasan: document.getElementById("inp-ringkasan").value,
      kendala: document.getElementById("inp-kendala").value,
      dataKhusus
    };

    try {
      const result = await callApi(payload);
      alert(result.message);
      if (result.status === "success") {
        this.resetForm();
      }
    } catch (err) {
      alert("Terjadi kesalahan saat mengirim laporan.");
    } finally {
      btn.disabled = false;
      btn.innerText = "Kirim Laporan";
    }
  },

  getFilteredReports() {
    const userSection = String(AuthModule.currentUser.section).trim();
    const isCrossSection = AuthModule.isCrossSectionUser();

    if (isCrossSection) {
      const filterSec = document.getElementById("filter-section").value;
      return this.allReports.filter(item => filterSec === "ALL" || String(item.section).trim() === filterSec);
    }

    return this.allReports.filter(item => String(item.section).trim() === userSection);
  },

  async loadReports() {
    if (!AuthModule.canViewReports()) {
      alert("Akses Ditolak!");
      return;
    }

    const tbody = document.getElementById("tbody-laporan");
    tbody.innerHTML = `<tr><td colspan="6">Memuat data laporan...</td></tr>`;

    try {
      const result = await callApi({
        action: "getLaporan",
        section: AuthModule.currentUser.section,
        role: AuthModule.currentUser.role
      });

      if (result.status === "success") {
        this.allReports = result.data;
        this.renderTable();
      } else {
        tbody.innerHTML = `<tr><td colspan="6" class="danger-note">${result.message}</td></tr>`;
      }
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data.</td></tr>`;
    }
  },

  renderTable() {
    const tbody = document.getElementById("tbody-laporan");
    const filtered = this.getFilteredReports();

    const verifiedCount = filtered.filter(i => i.status.includes("Terverifikasi")).length;
    document.getElementById("kpi-total").innerText = filtered.length;
    document.getElementById("kpi-verified").innerText = verifiedCount;
    document.getElementById("kpi-pending").innerText = filtered.length - verifiedCount;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">Belum ada laporan untuk ditampilkan.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(r => {
      const isVerified = r.status.includes("Terverifikasi");
      return `
        <tr>
          <td><strong>${r.tanggalShift}</strong><br><span class="text-muted small-text">${r.shift}</span></td>
          <td><span class="section-tag">[${r.section}]</span><br>${r.pelapor}</td>
          <td><span class="small-text">${r.detailKhusus}</span></td>
          <td>${r.ringkasan}<br><span class="danger-note small-text">Kendala: ${r.kendala}</span></td>
          <td class="${isVerified ? "badge-ok" : "badge-wait"}">${r.status}</td>
          <td>
            ${!isVerified ? `<button type="button" class="btn-sm" onclick="LaporanModule.verifyReport('${r.id}')">Verifikasi</button>` : "✓"}
          </td>
        </tr>
      `;
    }).join("");
  },

  async verifyReport(idLaporan) {
    if (!AuthModule.canViewReports()) {
      alert("Akses Ditolak!");
      return;
    }
    if (!confirm("Tandai laporan ini sebagai Terverifikasi?")) return;

    try {
      const data = await callApi({
        action: "verifikasiLaporan",
        idLaporan,
        role: AuthModule.currentUser.role,
        section: AuthModule.currentUser.section,
        verifikator: AuthModule.currentUser.nama
      });
      if (data.status === "success") this.loadReports();
      else alert(data.message);
    } catch (err) {
      alert("Gagal memverifikasi.");
    }
  },

  exportCSV() {
    if (!AuthModule.canExportReports()) {
      alert("Anda tidak memiliki hak akses untuk mengekspor laporan.");
      return;
    }

    const rowsToExport = this.getFilteredReports();
    const activeFilter = AuthModule.isCrossSectionUser()
      ? document.getElementById("filter-section").value
      : AuthModule.currentUser.section;

    // BOM UTF-8 agar karakter dan pemisah kolom rapi saat dibuka di Excel
    let csv = "\uFEFFID,Tanggal Shift,Shift,Section,Pelapor,Detail Khusus,Ringkasan,Kendala,Status\n";
    rowsToExport.forEach(r => {
      const safeDetail = String(r.detailKhusus || "").replace(/"/g, '""');
      const safeRingkasan = String(r.ringkasan || "").replace(/"/g, '""');
      const safeKendala = String(r.kendala || "").replace(/"/g, '""');
      csv += `"${r.id}","${r.tanggalShift}","${r.shift}","${r.section}","${r.pelapor}","${safeDetail}","${safeRingkasan}","${safeKendala}","${r.status}"\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Laporan_${activeFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  }
};
