const LaporanModule = {
  allReports: [],
  templateItems: [],
  allTemplates: [],
  currentPage: 1,
  pageSize: 10,

  showToast(message, type = "info") {
    let wrap = document.getElementById("toast-container");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toast-container";
      wrap.className = "toast-container";
      document.body.appendChild(wrap);
    }
    const toast = document.createElement("div");
    toast.className = `toast-item ${type}`;
    toast.textContent = message;
    wrap.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 2800);
  },

  formatChecklistStatusLabel(status) {
    const st = String(status || "-").trim().toUpperCase();
    if (st === "NOK" || st === "NG") return "NG";
    if (st === "OK") return "OK";
    if (st === "N/A" || st === "NA") return "N/A";
    return status || "-";
  },

  getChecklistStatusClass(status) {
    const label = this.formatChecklistStatusLabel(status);
    if (label === "OK") return "status-ok";
    if (label === "NG") return "status-ng";
    if (label === "N/A") return "status-na";
    return "text-muted";
  },

  getCurrentTimeString() {
    const now = new Date();
    return [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(n => String(n).padStart(2, "0"))
      .join(":");
  },

  getPeriodOptionsByRole(role, section) {
    const r = String(role || "rank_and_file").trim().toLowerCase();
    const s = String(section || "").trim().toLowerCase();

    if (r === "rank_and_file" || r === "duty") return { options: ["Harian"], locked: true, hold: false };
    if (r === "junior_supervisor") return { options: ["Mingguan"], locked: true, hold: false };
    if (r === "port_expert") return { options: ["Mingguan", "Bulanan", "Tahunan"], locked: false, hold: false };
    if (r === "port_general_supervisor") return { options: ["Harian", "Mingguan", "Bulanan"], locked: false, hold: false };

    if (r === "supervisor") {
      const isDomestic = s.includes("domestic") || s.includes("domestik") || s.includes("marina");
      return {
        options: isDomestic ? ["Harian", "Mingguan"] : ["Harian", "Bulanan"],
        locked: false,
        hold: false
      };
    }

    if (r === "executive") return { options: ["Harian", "Mingguan", "Bulanan"], locked: false, hold: false };
    return { options: ["Harian", "Mingguan", "Bulanan", "Tahunan"], locked: false, hold: false };
  },

  lockDateTimeInputs() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");

    const tglEl = document.getElementById("inp-tanggal");
    if (tglEl) {
      tglEl.value = `${yyyy}-${mm}-${dd}`;
      tglEl.readOnly = true;
    }

    const jamEl = document.getElementById("inp-jam");
    if (jamEl) {
      jamEl.value = this.getCurrentTimeString();
      jamEl.readOnly = true;
    }
  },

  formatTanggalLaporan(rawDate) {
    if (!rawDate) return "-";
    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(parsed);
      const y = parts.find(p => p.type === "year")?.value || "";
      const m = parts.find(p => p.type === "month")?.value || "";
      const d = parts.find(p => p.type === "day")?.value || "";
      if (y && m && d) return `${y}-${m}-${d}`;
    }
    return str;
  },

  populateShifts() {
    const shiftSelect = document.getElementById("inp-shift");
    if (!shiftSelect) return;

    const shifts = (typeof APP_CONFIG !== "undefined" && Array.isArray(APP_CONFIG.SHIFTS) && APP_CONFIG.SHIFTS.length > 0)
      ? APP_CONFIG.SHIFTS
      : ["Pagi (07:00 - 15:00)", "Siang (11:00 - 19:00)", "Full Day (07:00 - 19:00)", "Office Hour (08:00 - 17:00)"];

    const prev = shiftSelect.value;
    shiftSelect.innerHTML = shifts.map(s => `<option value="${s}">${s}</option>`).join("");
    shiftSelect.value = shifts.includes(prev) ? prev : shifts[0];
    shiftSelect.disabled = false;
  },

  populateLevelLaporan(user) {
    const levelSelect = document.getElementById("inp-level-laporan");
    if (!levelSelect) return;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const label = (typeof AuthModule !== "undefined" && AuthModule.getRoleLabel)
      ? AuthModule.getRoleLabel(role)
      : role;
    levelSelect.innerHTML = `<option value="${role}">${label}</option>`;
    levelSelect.value = role;
    levelSelect.disabled = true;
  },

  populatePeriodes() {
    const periodeSelect = document.getElementById("inp-periode");
    const holdNote = document.getElementById("periode-hold-note");
    const submitBtn = document.getElementById("btn-submit");
    if (!periodeSelect) return;

    const role = AuthModule.getEffectiveReportRole();
    const section = AuthModule.getActiveSection();
    const cfg = this.getPeriodOptionsByRole(role, section);

    periodeSelect.innerHTML = cfg.options.map(p => `<option value="${p}">${p}</option>`).join("");
    periodeSelect.value = cfg.options[0];
    periodeSelect.disabled = cfg.locked;

    if (holdNote) holdNote.classList.toggle("hidden", !cfg.hold);
    if (submitBtn) submitBtn.disabled = cfg.hold;
  },

  populateAreaOptions(section, role) {
    const areaSelect = document.getElementById("inp-area");
    if (!areaSelect) return;

    const r = String(role || "").trim().toLowerCase();
    const wrapArea = document.getElementById("wrap-area-posisi") || areaSelect.closest(".form-group");
    if (wrapArea) wrapArea.classList.toggle("hidden", r !== "rank_and_file");

    if (r !== "rank_and_file") {
      areaSelect.innerHTML = `<option value="ALL">Semua Area / Posisi</option>`;
      areaSelect.value = "ALL";
      return;
    }

    const secLower = String(section || "").trim().toLowerCase();
    const prevVal = areaSelect.value || "ALL";
    const fromTemplates = (this.templateItems || [])
      .filter(it => {
        const itSec = String(it.section || section).trim().toLowerCase();
        const itRole = String(it.jabatan || "ALL").trim().toLowerCase();
        return itSec === secLower && (itRole === "all" || itRole === r);
      })
      .map(it => String(it.jobdesk || "").trim())
      .filter(Boolean);

    const uniqueAreas = Array.from(new Set(fromTemplates)).sort((a, b) => a.localeCompare(b));

    if (uniqueAreas.length === 0) {
      areaSelect.innerHTML = `<option value="ALL">Semua Area / Posisi</option>`;
      areaSelect.value = "ALL";
      return;
    }

    areaSelect.innerHTML = [
      `<option value="ALL">Semua Area / Posisi</option>`,
      ...uniqueAreas.map(a => `<option value="${a}">${a}</option>`)
    ].join("");

    areaSelect.value = uniqueAreas.includes(prevVal) ? prevVal : "ALL";
  },

  initFormDefaults() {
    this.resetForm();
  },

  async resetForm() {
    const user = AuthModule.currentUser;
    const activeSection = AuthModule.getActiveSection();

    document.getElementById("form-laporan")?.reset();

    const secEl = document.getElementById("inp-section");
    if (secEl) secEl.value = activeSection;

    const pelaporEl = document.getElementById("inp-pelapor");
    if (pelaporEl) {
      pelaporEl.value = user ? `${user.nama} (${AuthModule.getRoleLabel(user.role)})` : "";
    }

    const titleEl = document.getElementById("form-title");
    if (titleEl) titleEl.innerText = `Form Laporan & Checklist — Section ${activeSection}`;

    this.lockDateTimeInputs();
    this.populateShifts();
    this.populateLevelLaporan(user);
    this.populatePeriodes();

    const role = AuthModule.getEffectiveReportRole();
    const wrapDuty = document.getElementById("wrap-duty-petugas");
    const inpDuty = document.getElementById("inp-duty-petugas");
    if (wrapDuty) wrapDuty.classList.toggle("hidden", role !== "duty");
    if (inpDuty) inpDuty.required = (role === "duty");

    const periode = document.getElementById("inp-periode")?.value || "Harian";
    await this.loadChecklistTemplate(activeSection, periode, role);
  },

  isChecklistHiddenForSelection(role, periode) {
    const r = String(role || "").trim().toLowerCase();
    const p = String(periode || "").trim().toLowerCase();
    if (r === "port_general_supervisor" || r === "executive") return p === "harian";
    return r === "supervisor" && p === "harian";
  },

  async loadChecklistTemplate(section, periode, jabatan) {
    const wrap = document.getElementById("wrap-checklist-section");
    const tbody = document.getElementById("tbody-checklist-form");
    const role = String(jabatan || AuthModule.getEffectiveReportRole()).trim().toLowerCase();

    if (this.isChecklistHiddenForSelection(role, periode)) {
      this.templateItems = [];
      this.populateAreaOptions(section, role);
      if (wrap) wrap.classList.add("hidden");
      if (tbody) tbody.innerHTML = "";
      return;
    }

    if (wrap) wrap.classList.remove("hidden");
    if (tbody) tbody.innerHTML = `<tr><td colspan="6">Memuat template checklist ${section} (${periode})...</td></tr>`;

    try {
      const res = await callApi({ action: "getChecklistTemplate", section, periode, jabatan: role });
      this.templateItems = (res && res.status === "success" && Array.isArray(res.data)) ? res.data : [];
    } catch (err) {
      this.templateItems = [];
    }

    this.populateAreaOptions(section, role);
    this.renderChecklistBySelection();
  },

  renderChecklistBySelection() {
    const tbody = document.getElementById("tbody-checklist-form");
    if (!tbody) return;

    const role = String(AuthModule.getEffectiveReportRole() || "rank_and_file").trim().toLowerCase();
    const section = String(AuthModule.getActiveSection() || "").trim().toLowerCase();
    const periode = String(document.getElementById("inp-periode")?.value || "Harian").trim().toLowerCase();

    if (this.isChecklistHiddenForSelection(role, periode)) {
      tbody.innerHTML = "";
      return;
    }

    const areaFilter = String(document.getElementById("inp-area")?.value || "ALL").trim().toLowerCase();

    const visibleItems = (this.templateItems || []).filter(it => {
      const itemSec = String(it.section || AuthModule.getActiveSection() || "").trim().toLowerCase();
      const itemRole = String(it.jabatan || "ALL").trim().toLowerCase();
      const itemJobdesk = String(it.jobdesk || "").trim().toLowerCase();

      if (section && itemSec !== section) return false;
      if (itemRole !== "all" && itemRole !== role) return false;
      if (role === "rank_and_file" && areaFilter !== "all" && itemJobdesk !== areaFilter) return false;
      return true;
    });

    if (visibleItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Checklist tidak cocok dengan filter Section/Role/Area saat ini.</td></tr>`;
      return;
    }

    tbody.innerHTML = visibleItems.map((it, idx) => {
      const label = it.tahap || "Item Pemeriksaan";
      const name = `chk_row_${idx}`;
      return `
        <tr class="chk-table-row" data-tahap="${label}" data-point="${it.point}" data-jobdesk="${it.jobdesk || ""}">
          <td><span class="pill-periode">${label}</span></td>
          <td>${it.point}${it.jobdesk ? `<div class="small-text text-muted">${it.jobdesk}</div>` : ""}</td>
          <td class="text-center"><input type="radio" name="${name}" value="OK"></td>
          <td class="text-center"><input type="radio" name="${name}" value="NG"></td>
          <td class="text-center"><input type="radio" name="${name}" value="N/A"></td>
          <td><input type="text" class="check-note-input" placeholder="Keterangan..."></td>
        </tr>
      `;
    }).join("");
  },

  collectChecklistItems() {
    const role = AuthModule.getEffectiveReportRole();
    const periode = document.getElementById("inp-periode")?.value || "Harian";
    if (this.isChecklistHiddenForSelection(role, periode)) return [];

    return Array.from(document.querySelectorAll(".chk-table-row")).map(row => {
      const selected = row.querySelector('input[type="radio"]:checked');
      const noteEl = row.querySelector(".check-note-input");
      return {
        tahap: row.dataset.tahap,
        point: row.dataset.point,
        jobdesk: row.dataset.jobdesk || "",
        status: selected ? this.formatChecklistStatusLabel(selected.value) : "-",
        keterangan: noteEl ? String(noteEl.value || "").trim() : ""
      };
    });
  },

  async handleSubmit(e) {
    e.preventDefault();
    this.lockDateTimeInputs();

    const user = AuthModule.currentUser;
    const role = AuthModule.getEffectiveReportRole();
    const section = AuthModule.getActiveSection();
    const cfg = this.getPeriodOptionsByRole(role, section);
    if (cfg.hold) {
      this.showToast("Periode jabatan ini sedang di-hold sementara.", "error");
      return;
    }

    const btn = document.getElementById("btn-submit");
    if (btn) {
      btn.disabled = true;
      btn.innerText = "Mengirim...";
    }

    const periode = document.getElementById("inp-periode")?.value || cfg.options[0];
    const jamInput = document.getElementById("inp-jam")?.value || this.getCurrentTimeString();
    const areaPosisi = (role === "rank_and_file") ? (document.getElementById("inp-area")?.value || "ALL") : "-";
    const dutyPetugas = (role === "duty")
      ? String(document.getElementById("inp-duty-petugas")?.value || "").trim()
      : "";
    const ringkasanAsli = document.getElementById("inp-ringkasan")?.value || "";

    const payload = {
      action: "submitLaporan",
      tanggalShift: document.getElementById("inp-tanggal")?.value || "",
      jamInput,
      areaPosisi,
      jobdesk: areaPosisi !== "ALL" && areaPosisi !== "-" ? areaPosisi : "",
      periode,
      shift: document.getElementById("inp-shift")?.value || "",
      section,
      pelapor: user.nama,
      pelaporRole: role,
      ringkasan: `[${periode}] [Jam ${jamInput}]${areaPosisi !== "-" ? ` [Area: ${areaPosisi}]` : ""}${dutyPetugas ? ` [Petugas Duty: ${dutyPetugas}]` : ""} ${ringkasanAsli}`,
      kendala: document.getElementById("inp-kendala")?.value || "",
      dataKhusus: {
        Jabatan_Pelapor: `${AuthModule.getRoleLabel(role)} (${role})`,
        Area_Posisi: areaPosisi,
        Jobdesk: areaPosisi !== "ALL" && areaPosisi !== "-" ? areaPosisi : "-",
        Petugas_Duty: dutyPetugas || "-",
        Jam_Input: jamInput,
        Checklist_Items: this.collectChecklistItems()
      }
    };

    try {
      const result = await callApi(payload);
      this.showToast(result.message, result.status === "success" ? "success" : "error");
      if (result.status === "success") this.resetForm();
    } catch (err) {
      this.showToast("Terjadi kesalahan saat mengirim laporan.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = "Kirim Laporan";
      }
    }
  },

  populateUserFilterOptions() {
    const sel = document.getElementById("filter-user");
    if (!sel) return;
    const user = AuthModule.currentUser || {};
    const role = String(user.role || "").trim().toLowerCase();
    const isSelfOnly = (role === "rank_and_file" || role === "port_expert" || role === "duty");

    if (isSelfOnly) {
      sel.innerHTML = `<option value="${user.nama}">${user.nama}</option>`;
      sel.value = user.nama;
      sel.disabled = true;
      return;
    }

    sel.disabled = false;
    const prev = sel.value || "ALL";
    const names = Array.from(new Set(
      (this.allReports || []).map(r => String(r.pelapor || "").trim()).filter(Boolean)
    )).sort((a, b) => a.localeCompare(b));

    sel.innerHTML = `<option value="ALL">Semua User</option>` + names.map(n => `<option value="${n}">${n}</option>`).join("");
    sel.value = names.includes(prev) ? prev : "ALL";
  },

  getFilteredReports() {
    const user = AuthModule.currentUser || {};
    const myRole = String(user.role || "").trim().toLowerCase();
    const mySection = String(user.section || "").trim().toLowerCase();
    const myName = String(user.nama || "").trim().toLowerCase();

    const isSelfOnly = (myRole === "rank_and_file" || myRole === "port_expert" || myRole === "duty");
    const cfgSec = AuthModule.getAllowedReportSections(
      (this.allReports || []).map(r => r.section)
    );
    const filterSecRaw = String(document.getElementById("filter-section")?.value || "ALL").trim().toLowerCase();
    const filterSec = cfgSec.locked ? mySection : filterSecRaw;
    const filterUser = String(document.getElementById("filter-user")?.value || "ALL").trim().toLowerCase();
    const filterDate = String(document.getElementById("filter-tanggal")?.value || "").trim();
    const filterVerif = String(document.getElementById("filter-verifikasi")?.value || "ALL").trim();

    return (this.allReports || [])
      .filter(item => {
        const rowSection = String(item.section || "").trim().toLowerCase();
        const rowPelapor = String(item.pelapor || "").trim().toLowerCase();
        const rowRole = String(item.pelaporRole || "rank_and_file").trim().toLowerCase();
        const rowDate = this.formatTanggalLaporan(item.tanggalShift);
        const isVerified = String(item.status || "").toLowerCase().includes("terverifikasi");
        const sameSection = (mySection === "all" || rowSection === mySection);

        let allowed = false;
        if (myRole === "manager") {
          allowed = true;
        } else if (myRole === "executive" || myRole === "port_general_supervisor") {
          allowed = sameSection || AuthModule.canCrossVerifyReport(rowRole, item.section);
        } else if (myRole === "supervisor") {
          allowed = sameSection && ["rank_and_file", "junior_supervisor", "supervisor"].includes(rowRole);
        } else if (myRole === "junior_supervisor") {
          allowed = sameSection && ["rank_and_file", "junior_supervisor"].includes(rowRole);
        } else if (myRole === "port_expert" || myRole === "duty") {
          allowed = (rowPelapor === myName && rowSection === mySection);
        } else {
          allowed = (rowPelapor === myName && rowSection === mySection);
        }

        if (!allowed) return false;
        if (filterSec !== "all" && rowSection !== filterSec) return false;
        if (!isSelfOnly && filterUser !== "all" && rowPelapor !== filterUser) return false;
        if (filterDate && rowDate !== filterDate) return false;
        if (filterVerif === "VERIFIED" && !isVerified) return false;
        if (filterVerif === "UNVERIFIED" && isVerified) return false;
        return true;
      })
      .sort((a, b) => String(b.id || "").localeCompare(String(a.id || "")));
  },

  async loadReports() {
    const tbody = document.getElementById("tbody-laporan");
    if (tbody) tbody.innerHTML = `<tr><td colspan="6">Memuat data laporan...</td></tr>`;

    const user = AuthModule.currentUser;
    if (!user) return;

    AuthModule.syncReportSectionFilterUI(
      (this.allReports || []).map(r => r.section)
    );

    try {
      const result = await callApi({
        action: "getLaporan",
        section: user.section,
        role: user.role,
        nama: user.nama
      });
      if (result && result.status === "success") {
        this.allReports = result.data || [];
        const dataSections = this.allReports.map(r => r.section);
        AuthModule.syncReportSectionFilterUI(dataSections);
        this.populateUserFilterOptions();
        this.currentPage = 1;
        this.renderTable();
      } else if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data: ${result?.message || "Respons tidak valid."}</td></tr>`;
      }
    } catch (err) {
      console.error("loadReports error:", err);
      if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data.</td></tr>`;
    }
  },

  openReportDetail(reportId) {
    const r = this.allReports.find(item => String(item.id) === String(reportId));
    const modal = document.getElementById("modal-detail-laporan");
    const bodyEl = document.getElementById("modal-detail-body");
    if (!r || !modal || !bodyEl) return;

    const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);
    const dutyInfo = (r.pelaporRole === "duty" && r.petugasDuty && r.petugasDuty !== "-")
      ? ` · Petugas: ${r.petugasDuty}`
      : "";
    document.getElementById("modal-detail-title").innerText = `Laporan [${r.section}] — ${r.pelapor}`;
    document.getElementById("modal-detail-sub").innerText = `${r.periode || "Harian"} · ${tanggalTampil} · Jam ${r.jamInput || "-"}${dutyInfo}`;

    let checklistHtml = `<p class="text-muted small-text">${r.detailKhusus || "Tidak ada rincian checklist."}</p>`;
    if (Array.isArray(r.checklistItems) && r.checklistItems.length > 0) {
      checklistHtml = `
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Item Pemeriksaan</th>
                <th>Point Pengecekan</th>
                <th class="text-center">Status</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${r.checklistItems.map(it => {
                const stLabel = this.formatChecklistStatusLabel(it.status);
                const stClass = this.getChecklistStatusClass(it.status);
                return `
                  <tr>
                    <td><span class="pill-periode">${it.tahap || "Item Pemeriksaan"}</span></td>
                    <td>${it.point || "-"}${it.jobdesk ? `<div class="small-text text-muted">${it.jobdesk}</div>` : ""}</td>
                    <td class="text-center"><strong class="${stClass}">${stLabel}</strong></td>
                    <td>${it.keterangan || "-"}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    bodyEl.innerHTML = `
      <div class="modal-section-block">
        <div class="modal-section-title">Rincian Pengecekan</div>
        ${checklistHtml}
      </div>
      <div class="modal-section-block">
        <div class="modal-section-title">Ringkasan Kegiatan Operasional</div>
        <div>${r.ringkasan || "-"}</div>
      </div>
      <div class="modal-section-block">
        <div class="modal-section-title">Kendala / Catatan Khusus</div>
        <div>${r.kendala || "-"}</div>
      </div>
    `;
    modal.classList.remove("hidden");
  },

  closeReportDetail() {
    document.getElementById("modal-detail-laporan")?.classList.add("hidden");
  },

  renderTable() {
    const tbody = document.getElementById("tbody-laporan");
    if (!tbody) return;

    const filtered = this.getFilteredReports();
    const verifiedCount = filtered.filter(row => String(row.status || "").includes("Terverifikasi")).length;

    const kpiTotal = document.getElementById("kpi-total");
    const kpiVerified = document.getElementById("kpi-verified");
    const kpiPending = document.getElementById("kpi-pending");
    if (kpiTotal) kpiTotal.innerText = filtered.length;
    if (kpiVerified) kpiVerified.innerText = verifiedCount;
    if (kpiPending) kpiPending.innerText = filtered.length - verifiedCount;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">Belum ada laporan untuk ditampilkan.</td></tr>`;
      return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / this.pageSize));
    if (this.currentPage > totalPages) this.currentPage = totalPages;
    if (this.currentPage < 1) this.currentPage = 1;
    const start = (this.currentPage - 1) * this.pageSize;
    const paged = filtered.slice(start, start + this.pageSize);

    tbody.innerHTML = paged.map(r => {
      const isVerified = String(r.status || "").includes("Terverifikasi");
      const canValidate = AuthModule.canValidateReport(r);
      const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);
      const items = Array.isArray(r.checklistItems) ? r.checklistItems : [];

      const ok = items.filter(i => this.formatChecklistStatusLabel(i.status) === "OK").length;
      const ng = items.filter(i => this.formatChecklistStatusLabel(i.status) === "NG").length;
      const na = items.filter(i => this.formatChecklistStatusLabel(i.status) === "N/A").length;

      const summaryHtml = items.length > 0
        ? `<div class="checklist-summary-box">
             <span class="summary-counts">
               ${items.length} poin ·
               <strong class="status-ok">OK: ${ok}</strong> ·
               <strong class="status-ng">NG: ${ng}</strong> ·
               <strong class="status-na">N/A: ${na}</strong>
             </span>
           </div>`
        : (r.detailKhusus || "Tanpa checklist");

      const dutyBadge = (r.pelaporRole === "duty" && r.petugasDuty && r.petugasDuty !== "-")
        ? `<div class="small-text text-muted">Petugas: ${r.petugasDuty}</div>`
        : "";

      return `
        <tr class="clickable-row" onclick="LaporanModule.openReportDetail('${r.id}')">
          <td><span class="pill-periode">${r.periode || "Harian"}</span> <strong>${tanggalTampil}</strong><div class="small-text text-muted">${r.shift || "-"}</div></td>
          <td><strong>[${r.section}] ${r.pelapor}</strong><div class="small-text text-muted">Area: ${r.areaPosisi || "-"}</div>${dutyBadge}</td>
          <td>${summaryHtml}</td>
          <td><div>${r.ringkasan || "-"}</div><div class="danger-note small-text">Kendala: ${r.kendala || "-"}</div></td>
          <td class="${isVerified ? "badge-ok" : "badge-wait"}">${r.status || "-"}</td>
          <td onclick="event.stopPropagation()">
            ${!isVerified && canValidate
              ? `<button type="button" class="btn-sm" onclick="LaporanModule.verifyReport('${r.id}')">Validasi</button>`
              : (isVerified ? "✓ Tervalidasi" : "-")}
          </td>
        </tr>
      `;
    }).join("");
  },

  async verifyReport(idLaporan) {
    if (!confirm("Validasi laporan ini sebagai Terverifikasi?")) return;
    const data = await callApi({
      action: "verifikasiLaporan",
      idLaporan,
      role: AuthModule.currentUser.role,
      section: AuthModule.currentUser.section,
      verifikator: AuthModule.currentUser.nama
    });
    if (data && data.status === "success") {
      this.showToast(data.message || "Laporan tervalidasi.", "success");
      this.loadReports();
    } else {
      this.showToast(data?.message || "Gagal memvalidasi laporan.", "error");
    }
  },

  syncTemplatePermissionsUI() {
    const allowed = AuthModule.canEditTemplates();
    const formTpl = document.getElementById("form-template");
    if (formTpl) {
      formTpl.querySelectorAll("input, select, button[type='submit']").forEach(el => {
        if (el.id !== "btn-cancel-tpl") el.disabled = !allowed;
      });
    }
  },

  async loadTemplateList() {
    this.syncTemplatePermissionsUI();
    const tbody = document.getElementById("tbody-template");
    const canEdit = AuthModule.canEditTemplates();
    const filterSec = document.getElementById("tpl-filter-section")?.value || "ALL";
    const filterJab = document.getElementById("tpl-filter-jabatan")?.value || "ALL";
    if (tbody) tbody.innerHTML = `<tr><td colspan="6">Memuat daftar template...</td></tr>`;

    const res = await callApi({
      action: "getChecklistTemplate",
      section: filterSec,
      periode: "ALL",
      jabatan: filterJab,
      includeAllRoles: true
    });

    if (res && res.status === "success") {
      this.allTemplates = res.data || [];
      if (!tbody) return;
      if (this.allTemplates.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">Belum ada poin template.</td></tr>`;
        return;
      }
      tbody.innerHTML = this.allTemplates.map(t => `
        <tr>
          <td>${t.section}</td>
          <td>${t.jabatan || "ALL"}</td>
          <td>${t.periode}</td>
          <td>${t.tahap || "Item Pemeriksaan"}</td>
          <td>${t.point}${t.jobdesk ? ` <span class="small-text text-muted">(${t.jobdesk})</span>` : ""}</td>
          <td>
            ${canEdit
              ? `<button type="button" class="btn-outline btn-sm" onclick="LaporanModule.editTemplate('${t.id}')">Edit</button>
                 <button type="button" class="btn-danger btn-sm" onclick="LaporanModule.deleteTemplate('${t.id}')">Hapus</button>`
              : `<span class="text-muted small-text">Lihat saja</span>`}
          </td>
        </tr>
      `).join("");
    }
  },

  async saveTemplate(e) {
    e.preventDefault();
    if (!AuthModule.canEditTemplates()) {
      this.showToast("Hanya Manager dan Admin Web (ALL) yang boleh mengedit template.", "error");
      return;
    }

    const res = await callApi({
      action: "saveChecklistTemplate",
      requesterRole: AuthModule.currentUser.role,
      requesterSection: AuthModule.currentUser.section,
      id: document.getElementById("tpl-id").value,
      section: document.getElementById("tpl-section").value,
      jabatan: document.getElementById("tpl-jabatan").value,
      periode: document.getElementById("tpl-periode").value,
      tahap: String(document.getElementById("tpl-tahap").value || "").trim() || "Item Pemeriksaan",
      jobdesk: String(document.getElementById("tpl-jobdesk").value || "").trim(),
      point: String(document.getElementById("tpl-point").value || "").trim()
    });
    this.showToast(res.message, res.status === "success" ? "success" : "error");
    if (res.status === "success") {
      this.cancelEditTemplate();
      this.loadTemplateList();
    }
  },

  editTemplate(id) {
    if (!AuthModule.canEditTemplates()) return;
    const item = this.allTemplates.find(t => t.id === id);
    if (!item) return;
    document.getElementById("tpl-id").value = item.id;
    document.getElementById("tpl-section").value = item.section;
    document.getElementById("tpl-jabatan").value = item.jabatan || "ALL";
    document.getElementById("tpl-periode").value = item.periode;
    document.getElementById("tpl-tahap").value = item.tahap || "";
    document.getElementById("tpl-jobdesk").value = item.jobdesk || "";
    document.getElementById("tpl-point").value = item.point;
    document.getElementById("btn-save-tpl").innerText = "Simpan Perubahan";
    document.getElementById("btn-cancel-tpl").classList.remove("hidden");
  },

  cancelEditTemplate() {
    document.getElementById("form-template")?.reset();
    document.getElementById("tpl-id").value = "";
    document.getElementById("btn-save-tpl").innerText = "+ Simpan Point Template";
    document.getElementById("btn-cancel-tpl").classList.add("hidden");
  },

  async deleteTemplate(id) {
    if (!AuthModule.canEditTemplates()) return;
    if (!confirm("Yakin ingin menghapus poin template ini?")) return;
    const res = await callApi({
      action: "deleteChecklistTemplate",
      requesterRole: AuthModule.currentUser.role,
      requesterSection: AuthModule.currentUser.section,
      id
    });
    this.showToast(res.message, res.status === "success" ? "success" : "error");
    if (res.status === "success") this.loadTemplateList();
  }
};
