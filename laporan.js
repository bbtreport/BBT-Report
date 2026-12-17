const LaporanModule = {
  allReports: [],
  templateItems: [],
  allTemplates: [],

  getCurrentTimeString() {
    const now = new Date();
    return [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(n => String(n).padStart(2, "0"))
      .join(":");
  },

  formatTanggalLaporan(rawDate) {
    if (!rawDate) return "-";

    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }

    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(parsed);

      const year = parts.find(p => p.type === "year")?.value || "";
      const month = parts.find(p => p.type === "month")?.value || "";
      const day = parts.find(p => p.type === "day")?.value || "";

      if (year && month && day) {
        return `${year}-${month}-${day}`;
      }
    }

    return str;
  },

  initFormDefaults() {
    const shiftSelect = document.getElementById("inp-shift");
    const shifts = (typeof APP_CONFIG !== "undefined" && Array.isArray(APP_CONFIG.SHIFTS) && APP_CONFIG.SHIFTS.length > 0)
      ? APP_CONFIG.SHIFTS
      : ["Pagi (07:00 - 15:00)", "Siang (11:00 - 19:00)", "Full Day (07:00 - 19:00)"];
    shiftSelect.innerHTML = shifts.map(s => `<option value="${s}">${s}</option>`).join("");
    this.resetForm();
  },

  populatePeriodes(section) {
    const periodeSelect = document.getElementById("inp-periode");
    if (!periodeSelect) return;

    const cfgSectionPeriodes = (typeof APP_CONFIG !== "undefined" && APP_CONFIG.SECTION_PERIODES) || {};
    const cfgDefaultPeriodes = (typeof APP_CONFIG !== "undefined" && Array.isArray(APP_CONFIG.PERIODES) && APP_CONFIG.PERIODES.length > 0)
      ? APP_CONFIG.PERIODES
      : ["Harian", "Mingguan", "Bulanan"];

    const rawList = cfgSectionPeriodes[section];
    const list = (Array.isArray(rawList) && rawList.length > 0) ? rawList : cfgDefaultPeriodes;

    periodeSelect.innerHTML = list.map(p => `<option value="${p}">${p}</option>`).join("");
  },

  async resetForm() {
    const activeSection = AuthModule.getActiveSection();
    const user = AuthModule.currentUser;

    document.getElementById("form-laporan").reset();
    document.getElementById("inp-section").value = activeSection;
    document.getElementById("inp-pelapor").value = user ? `${user.nama} (${AuthModule.getRoleLabel(user.role)})` : "";
    document.getElementById("form-title").innerText = `Form Laporan & Checklist — Section ${activeSection}`;
    document.getElementById("inp-tanggal").valueAsDate = new Date();
    document.getElementById("inp-jam").value = this.getCurrentTimeString();

    this.populatePeriodes(activeSection);
    const selectedPeriode = document.getElementById("inp-periode").value || "Harian";
    const selectedRole = user ? user.role : "rank_and_file";

    this.renderDynamicFields(activeSection);
    await this.loadChecklistTemplate(activeSection, selectedPeriode, selectedRole);
  },

  async loadChecklistTemplate(section, periode, jabatan) {
    const tbody = document.getElementById("tbody-checklist-form");
    const role = jabatan || (AuthModule.currentUser ? AuthModule.currentUser.role : "rank_and_file");
    tbody.innerHTML = `<tr><td colspan="6">Memuat template checklist ${section} (${periode})...</td></tr>`;

    try {
      const res = await callApi({
        action: "getChecklistTemplate",
        section,
        periode,
        jabatan: role
      });
      if (res.status === "success" && Array.isArray(res.data) && res.data.length > 0) {
        this.templateItems = res.data;
      } else {
        this.templateItems = this.getFallbackTemplate(section);
      }
    } catch (err) {
      this.templateItems = this.getFallbackTemplate(section);
    }

    this.renderChecklistByShift(document.getElementById("inp-shift").value);
  },

  getFallbackTemplate(section) {
    const cfg = (typeof APP_CONFIG !== "undefined" && APP_CONFIG.SECTION_CHECKLISTS && APP_CONFIG.SECTION_CHECKLISTS[section]) || {};
    const list = [];
    (cfg.awal || []).forEach((pt, idx) => list.push({ id: `fb-a-${idx}`, tahap: "Awal Shift", point: pt }));
    (cfg.operasional || []).forEach((pt, idx) => list.push({ id: `fb-o-${idx}`, tahap: "Saat Operasional", point: pt }));
    (cfg.akhir || []).forEach((pt, idx) => list.push({ id: `fb-k-${idx}`, tahap: "Akhir Shift", point: pt }));
    return list;
  },

  renderChecklistByShift(shiftValue) {
    const tbody = document.getElementById("tbody-checklist-form");
    const shiftLower = String(shiftValue || "").toLowerCase();

    const visibleItems = this.templateItems.filter(it => {
      const t = String(it.tahap || "").toLowerCase();
      if (shiftLower.startsWith("pagi")) {
        return t.includes("awal") || t.includes("operasional");
      }
      if (shiftLower.startsWith("siang")) {
        return t.includes("operasional") || t.includes("akhir");
      }
      return true;
    });

    if (visibleItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Belum ada template checklist untuk fase ini. Silakan tambahkan di tab Template Checklist.</td></tr>`;
      return;
    }

    tbody.innerHTML = visibleItems.map((it, idx) => {
      const radioName = `chk_row_${idx}`;
      return `
        <tr class="chk-table-row" data-tahap="${it.tahap}" data-point="${it.point}">
          <td><span class="pill-periode">${it.tahap}</span></td>
          <td>${it.point}</td>
          <td class="text-center"><input type="radio" name="${radioName}" value="OK" aria-label="OK"></td>
          <td class="text-center"><input type="radio" name="${radioName}" value="NOK" aria-label="NOK"></td>
          <td class="text-center"><input type="radio" name="${radioName}" value="N/A" aria-label="N/A"></td>
          <td><input type="text" class="check-note-input" placeholder="Keterangan..."></td>
        </tr>
      `;
    }).join("");
  },

  collectChecklistItems() {
    const rows = Array.from(document.querySelectorAll(".chk-table-row"));
    return rows.map(row => {
      const selected = row.querySelector('input[type="radio"]:checked');
      const noteEl = row.querySelector(".check-note-input");
      return {
        tahap: row.dataset.tahap,
        point: row.dataset.point,
        status: selected ? selected.value : "-",
        keterangan: noteEl ? String(noteEl.value || "").trim() : ""
      };
    });
  },

  renderDynamicFields(section) {
    const container = document.getElementById("dynamic-fields");
    container.innerHTML = "";
    const fields = (typeof APP_CONFIG !== "undefined" && APP_CONFIG.SECTION_FIELDS && APP_CONFIG.SECTION_FIELDS[section]) || [];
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

    const user = AuthModule.currentUser;
    const periode = document.getElementById("inp-periode").value;
    const jamInput = document.getElementById("inp-jam").value || this.getCurrentTimeString();
    const areaEl = document.getElementById("inp-area");
    const areaPosisi = areaEl ? (String(areaEl.value || "").trim() || "-") : "-";
    const ringkasanAsli = document.getElementById("inp-ringkasan").value;
    const checklistItems = this.collectChecklistItems();

    const dataKhusus = {
      Jabatan_Pelapor: `${AuthModule.getRoleLabel(user.role)} (${user.role})`,
      Area_Posisi: areaPosisi,
      Jam_Input: jamInput,
      Checklist_Items: checklistItems
    };

    document.querySelectorAll(".custom-section-input").forEach(el => {
      dataKhusus[el.dataset.fieldKey] = el.value;
    });

    const payload = {
      action: "submitLaporan",
      tanggalShift: document.getElementById("inp-tanggal").value,
      jamInput,
      areaPosisi,
      periode,
      shift: document.getElementById("inp-shift").value,
      section: document.getElementById("inp-section").value,
      pelapor: user.nama,
      pelaporRole: user.role,
      ringkasan: `[${periode}] [Area: ${areaPosisi}] [Jam ${jamInput}] ${ringkasanAsli}`,
      kendala: document.getElementById("inp-kendala").value,
      dataKhusus
    };

    try {
      const result = await callApi(payload);
      alert(result.message);
      if (result.status === "success") this.resetForm();
    } catch (err) {
      alert("Terjadi kesalahan saat mengirim laporan.");
    } finally {
      btn.disabled = false;
      btn.innerText = "Kirim Laporan";
    }
  },

  cleanRingkasanDisplay(text) {
    return String(text || "")
      .replace(/^[(Harian|Mingguan|Bulanan)]\s*/i, "")
      .replace(/^\[Area:[^\]]+\]\s*/i, "")
      .replace(/^\[Jam\s+[0-9:]{5,8}\]\s*/i, "");
  },

  getFilteredReports() {
    const user = AuthModule.currentUser;
    const myRole = String(user.role).trim();
    const mySection = String(user.section).trim();
    const myName = String(user.nama).trim();
    const filterPeriode = document.getElementById("filter-periode").value;
    const filterSec = document.getElementById("filter-section").value;

    return this.allReports.filter(item => {
      const rowSection = String(item.section || "").trim();
      const rowPelapor = String(item.pelapor || "").trim();
      const rowRole = String(item.pelaporRole || "rank_and_file").trim();
      const rowPeriode = String(item.periode || "Harian").trim();

      let allowed = false;
      if (myRole === "manager") {
        allowed = (filterSec === "ALL" || rowSection === filterSec);
      } else if (myRole === "executive") {
        const inMySec = (mySection === "ALL" || mySection === "Admin" || rowSection === mySection);
        allowed = inMySec || (rowRole === "supervisor");
      } else if (myRole === "supervisor") {
        const inMySec = (mySection === "ALL" || mySection === "Admin" || rowSection === mySection);
        allowed = inMySec && (
          rowPelapor === myName ||
          rowRole === "rank_and_file" ||
          rowRole === "junior_supervisor" ||
          rowRole === "supervisor"
        );
      } else {
        allowed = (rowPelapor === myName && rowSection === mySection);
      }

      const periodeMatch = (filterPeriode === "ALL" || rowPeriode.toLowerCase() === filterPeriode.toLowerCase());
      return allowed && periodeMatch;
    });
  },

  async loadReports() {
    const tbody = document.getElementById("tbody-laporan");
    tbody.innerHTML = `<tr><td colspan="6">Memuat data laporan...</td></tr>`;

    try {
      const result = await callApi({
        action: "getLaporan",
        section: AuthModule.currentUser.section,
        role: AuthModule.currentUser.role,
        nama: AuthModule.currentUser.nama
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

  renderChecklistSummaryHtml(items, fallbackText) {
    if (!Array.isArray(items) || items.length === 0) {
      return `<div class="detail-cell">${fallbackText || "-"}</div>`;
    }

    const rowsHtml = items.map(it => {
      const badgeCls = it.status === "OK" ? "badge-ok" : (it.status === "NOK" ? "danger-note" : "text-muted");
      const ket = it.keterangan ? ` — ${it.keterangan}` : "";
      return `<li><span class="pill-periode">${it.tahap}</span> ${it.point}: <strong class="${badgeCls}">${it.status}</strong>${ket}</li>`;
    }).join("");

    return `<ul class="compact-checklist-list">${rowsHtml}</ul>`;
  },

  renderTable() {
    const tbody = document.getElementById("tbody-laporan");
    const filtered = this.getFilteredReports();

    const verifiedCount = filtered.filter(i => String(i.status).includes("Terverifikasi")).length;
    document.getElementById("kpi-total").innerText = filtered.length;
    document.getElementById("kpi-verified").innerText = verifiedCount;
    document.getElementById("kpi-pending").innerText = filtered.length - verifiedCount;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">Belum ada laporan untuk ditampilkan.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(r => {
      const isVerified = String(r.status).includes("Terverifikasi");
      const canValidate = AuthModule.canValidateReport(r);
      const roleLabel = AuthModule.getRoleLabel(r.pelaporRole);
      const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);

      return `
        <tr>
          <td class="col-meta-time">
            <div class="meta-inline">
              <span class="pill-periode">${r.periode || "Harian"}</span>
              <strong class="date-text">${tanggalTampil}</strong>
            </div>
            <div class="sub-meta-inline">
              <span>${r.shift || "-"}</span>
              <span class="sep-dot">·</span>
              <span>Jam ${r.jamInput || "-"}</span>
            </div>
          </td>
          <td class="col-meta-actor">
            <div class="meta-inline">
              <span class="section-tag">[${r.section}]</span>
              <strong class="actor-name">${r.pelapor}</strong>
            </div>
            <div class="sub-meta-inline">
              <span>Area: ${r.areaPosisi || "-"}</span>
              <span class="sep-dot">·</span>
              <span>${roleLabel}</span>
            </div>
          </td>
          <td>${this.renderChecklistSummaryHtml(r.checklistItems, r.detailKhusus)}</td>
          <td>
            <div>${this.cleanRingkasanDisplay(r.ringkasan)}</div>
            <div class="danger-note small-text">Kendala: ${r.kendala || "-"}</div>
          </td>
          <td class="${isVerified ? "badge-ok" : "badge-wait"}">${r.status}</td>
          <td>
            ${!isVerified && canValidate
              ? `<button type="button" class="btn-sm" onclick="LaporanModule.verifyReport('${r.id}')">Validasi</button>`
              : (isVerified ? "✓ Tervalidasi" : '<span class="text-muted small-text">-</span>')}
          </td>
        </tr>
      `;
    }).join("");
  },

  async verifyReport(idLaporan) {
    if (!confirm("Validasi laporan ini sebagai Terverifikasi?")) return;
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
      alert("Gagal memvalidasi laporan.");
    }
  },

  exportCSV() {
    const rowsToExport = this.getFilteredReports();
    const esc = (val) => `"${String(val || "").replace(/"/g, '""')}"`;

    let csv = "\uFEFFID Laporan,Periode,Tanggal,Jam Input,Shift,Section,Area / Posisi,Pelapor,Jabatan,Tahap / Fase,Point Pengecekan,Status Checklist,Keterangan Checklist,Ringkasan,Kendala,Status Validasi\n";

    rowsToExport.forEach(r => {
      const roleLabel = AuthModule.getRoleLabel(r.pelaporRole);
      const ringkasan = this.cleanRingkasanDisplay(r.ringkasan);
      const tanggalExport = this.formatTanggalLaporan(r.tanggalShift);
      const items = Array.isArray(r.checklistItems) && r.checklistItems.length > 0
        ? r.checklistItems
        : [{ tahap: "-", point: "-", status: "-", keterangan: "-" }];

      items.forEach(it => {
        csv += [
          esc(r.id),
          esc(r.periode || "Harian"),
          esc(tanggalExport),
          esc(r.jamInput || "-"),
          esc(r.shift),
          esc(r.section),
          esc(r.areaPosisi || "-"),
          esc(r.pelapor),
          esc(roleLabel),
          esc(it.tahap),
          esc(it.point),
          esc(it.status),
          esc(it.keterangan),
          esc(ringkasan),
          esc(r.kendala),
          esc(r.status)
        ].join(",") + "\n";
      });
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Rekap_Laporan_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  },

  async loadTemplateList() {
    const tbody = document.getElementById("tbody-template");
    const filterSec = document.getElementById("tpl-filter-section").value;
    const filterJab = document.getElementById("tpl-filter-jabatan").value;
    tbody.innerHTML = `<tr><td colspan="6">Memuat daftar template...</td></tr>`;

    try {
      const res = await callApi({
        action: "getChecklistTemplate",
        section: filterSec,
        periode: "ALL",
        jabatan: filterJab,
        includeAllRoles: true
      });
      if (res.status === "success") {
        this.allTemplates = res.data;
        if (this.allTemplates.length === 0) {
          tbody.innerHTML = `<tr><td colspan="6">Belum ada poin template untuk filter ini.</td></tr>`;
          return;
        }
        tbody.innerHTML = this.allTemplates.map(t => `
          <tr>
            <td><span class="section-tag">${t.section}</span></td>
            <td>${AuthModule.getRoleLabel(t.jabatan || "ALL")} <code>(${t.jabatan || "ALL"})</code></td>
            <td>${t.periode}</td>
            <td><span class="pill-periode">${t.tahap}</span></td>
            <td>${t.point}</td>
            <td>
              <button type="button" class="btn-outline btn-sm" onclick="LaporanModule.editTemplate('${t.id}')">Edit</button>
              <button type="button" class="btn-danger btn-sm" onclick="LaporanModule.deleteTemplate('${t.id}')">Hapus</button>
            </td>
          </tr>
        `).join("");
      }
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat template.</td></tr>`;
    }
  },

  async saveTemplate(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-save-tpl");
    btn.disabled = true;
    btn.innerText = "Menyimpan...";

    try {
      const res = await callApi({
        action: "saveChecklistTemplate",
        requesterRole: AuthModule.currentUser.role,
        requesterSection: AuthModule.currentUser.section,
        id: document.getElementById("tpl-id").value,
        section: document.getElementById("tpl-section").value,
        jabatan: document.getElementById("tpl-jabatan").value,
        periode: document.getElementById("tpl-periode").value,
        tahap: document.getElementById("tpl-tahap").value,
        point: document.getElementById("tpl-point").value
      });
      alert(res.message);
      if (res.status === "success") {
        this.cancelEditTemplate();
        this.loadTemplateList();
      }
    } catch (err) {
      alert("Gagal menyimpan template.");
    } finally {
      btn.disabled = false;
      btn.innerText = "+ Simpan Point Template";
    }
  },

  editTemplate(id) {
    const item = this.allTemplates.find(t => t.id === id);
    if (!item) return;
    document.getElementById("tpl-id").value = item.id;
    document.getElementById("tpl-section").value = item.section;
    document.getElementById("tpl-jabatan").value = item.jabatan || "ALL";
    document.getElementById("tpl-periode").value = item.periode;
    document.getElementById("tpl-tahap").value = item.tahap;
    document.getElementById("tpl-point").value = item.point;
    document.getElementById("btn-save-tpl").innerText = "Simpan Perubahan";
    document.getElementById("btn-cancel-tpl").classList.remove("hidden");
  },

  cancelEditTemplate() {
    document.getElementById("form-template").reset();
    document.getElementById("tpl-id").value = "";
    document.getElementById("btn-save-tpl").innerText = "+ Simpan Point Template";
    document.getElementById("btn-cancel-tpl").classList.add("hidden");
  },

  async deleteTemplate(id) {
    if (!confirm("Yakin ingin menghapus poin template ini?")) return;
    try {
      const res = await callApi({
        action: "deleteChecklistTemplate",
        requesterRole: AuthModule.currentUser.role,
        requesterSection: AuthModule.currentUser.section,
        id
      });
      alert(res.message);
      if (res.status === "success") this.loadTemplateList();
    }
