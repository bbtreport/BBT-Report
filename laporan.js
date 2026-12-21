const LaporanModule = {
  allReports: [],
  templateItems: [],
  allTemplates: [],
  statusFilter: "ALL",

  JOBDESK_BY_SECTION: {
    Operasional: ["Manifest", "Bagasi"]
  },

  canEditTemplates() {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    if (!user) return false;
    const role = String(user.role || "").trim().toLowerCase();
    const section = String(user.section || "").trim().toUpperCase();
    return role === "manager" || section === "ALL";
  },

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

  setStatusFilter(filterValue) {
    this.statusFilter = filterValue || "ALL";
    this.renderTable();
  },

  getCurrentTimeString() {
    const now = new Date();
    return [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(n => String(n).padStart(2, "0"))
      .join(":");
  },

  getPeriodOptionsByRole(role) {
    const r = String(role || "rank_and_file").trim().toLowerCase();
    if (r === "rank_and_file") return { options: ["Harian"], locked: true, hold: false };
    if (r === "junior_supervisor") return { options: ["Mingguan"], locked: true, hold: false };
    if (r === "supervisor") return { options: ["Harian", "Bulanan"], locked: false, hold: false };
    if (r === "executive") return { options: ["Harian"], locked: true, hold: true };
    return { options: ["Harian", "Mingguan", "Bulanan"], locked: false, hold: false };
  },

  lockDateInput() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const tglEl = document.getElementById("inp-tanggal");
    if (tglEl) {
      tglEl.value = `${yyyy}-${mm}-${dd}`;
      tglEl.readOnly = true;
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

  initFormDefaults() {
    const shiftSelect = document.getElementById("inp-shift");
    const shifts = (typeof APP_CONFIG !== "undefined" && Array.isArray(APP_CONFIG.SHIFTS) && APP_CONFIG.SHIFTS.length > 0)
      ? APP_CONFIG.SHIFTS
      : ["Pagi (07:00 - 15:00)", "Siang (11:00 - 19:00)", "Full Day (07:00 - 19:00)"];
    if (shiftSelect) {
      shiftSelect.innerHTML = shifts.map(s => `<option value="${s}">${s}</option>`).join("");
    }
    this.resetForm();
  },

  populatePeriodes() {
    const periodeSelect = document.getElementById("inp-periode");
    const holdNote = document.getElementById("periode-hold-note");
    const submitBtn = document.getElementById("btn-submit");
    if (!periodeSelect) return;

    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = (typeof AuthModule !== "undefined" && AuthModule.getEffectiveReportRole)
      ? AuthModule.getEffectiveReportRole()
      : (user ? user.role : "rank_and_file");

    const cfg = this.getPeriodOptionsByRole(role);
    periodeSelect.innerHTML = cfg.options.map(p => `<option value="${p}">${p}</option>`).join("");
    periodeSelect.value = cfg.options[0];
    periodeSelect.disabled = cfg.locked;

    if (holdNote) holdNote.classList.toggle("hidden", !cfg.hold);
    if (submitBtn) submitBtn.disabled = cfg.hold;
  },

  syncJobdeskControls(section) {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const wrapJobdesk = document.getElementById("wrap-jobdesk-rf");
    const selJobdesk = document.getElementById("inp-jobdesk-rf");
    if (!wrapJobdesk || !selJobdesk) return;

    if (role !== "rank_and_file") {
      wrapJobdesk.classList.add("hidden");
      selJobdesk.innerHTML = "";
      return;
    }

    const positions = this.JOBDESK_BY_SECTION[section] || [];
    if (positions.length === 0) {
      wrapJobdesk.classList.add("hidden");
      selJobdesk.innerHTML = "";
      return;
    }

    wrapJobdesk.classList.remove("hidden");
    selJobdesk.innerHTML = [
      `<option value="ALL">Semua Jobdesk / Posisi</option>`,
      ...positions.map(pos => `<option value="${pos}">${pos}</option>`)
    ].join("");
  },

  populateLevelLaporan(user) {
    const levelSelect = document.getElementById("inp-level-laporan");
    if (!levelSelect) return;
    const role = user ? String(user.role).trim().toLowerCase() : "rank_and_file";
    const getLabel = (r) => (typeof AuthModule !== "undefined" && AuthModule.getRoleLabel) ? AuthModule.getRoleLabel(r) : r;
    levelSelect.disabled = true;
    levelSelect.innerHTML = `<option value="${role}">${getLabel(role)}</option>`;
    levelSelect.value = role;
  },

  syncTemplatePermissionsUI() {
    const allowed = this.canEditTemplates();
    const note = document.getElementById("tpl-access-note");
    const formTpl = document.getElementById("form-template");
    const saveBtn = document.getElementById("btn-save-tpl");

    if (note) {
      note.textContent = allowed
        ? "Akses penuh: Anda dapat menambah, mengedit, dan menghapus template checklist."
        : "Mode lihat saja: Pengeditan template hanya untuk Admin Web (ALL) dan Manager.";
    }
    if (formTpl) {
      formTpl.querySelectorAll("input, select, button[type='submit']").forEach(el => {
        if (el.id !== "btn-cancel-tpl") el.disabled = !allowed;
      });
    }
    if (saveBtn) saveBtn.classList.toggle("hidden", !allowed);
  },

  async resetForm() {
    const activeSection = (typeof AuthModule !== "undefined" && AuthModule.getActiveSection)
      ? AuthModule.getActiveSection()
      : "VIP";
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;

    const formEl = document.getElementById("form-laporan");
    if (formEl) formEl.reset();

    const secEl = document.getElementById("inp-section");
    if (secEl) secEl.value = activeSection;

    const pelaporEl = document.getElementById("inp-pelapor");
    if (pelaporEl) {
      pelaporEl.value = user ? `${user.nama} (${AuthModule.getRoleLabel(user.role)})` : "";
    }

    const titleEl = document.getElementById("form-title");
    if (titleEl) titleEl.innerText = `Form Laporan & Checklist — Section ${activeSection}`;

    this.lockDateInput();
    this.populateLevelLaporan(user);
    this.syncJobdeskControls(activeSection);
    this.populatePeriodes();
    this.syncTemplatePermissionsUI();

    const periode = document.getElementById("inp-periode")?.value || "Harian";
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    await this.loadChecklistTemplate(activeSection, periode, role);
  },

  isChecklistHiddenForSelection(role, periode) {
    const r = String(role || "").trim().toLowerCase();
    const p = String(periode || "").trim().toLowerCase();
    return (r === "supervisor" || r === "executive") && p === "harian";
  },

  async loadChecklistTemplate(section, periode, jabatan) {
    const wrapChecklist = document.getElementById("wrap-checklist-section");
    const tbody = document.getElementById("tbody-checklist-form");
    const role = String(jabatan || AuthModule?.currentUser?.role || "rank_and_file").trim().toLowerCase();

    if (this.isChecklistHiddenForSelection(role, periode)) {
      this.templateItems = [];
      if (wrapChecklist) wrapChecklist.classList.add("hidden");
      if (tbody) tbody.innerHTML = "";
      return;
    }

    if (wrapChecklist) wrapChecklist.classList.remove("hidden");
    if (tbody) tbody.innerHTML = `<tr><td colspan="6">Memuat template checklist ${section} (${periode})...</td></tr>`;

    try {
      const res = await callApi({
        action: "getChecklistTemplate",
        section,
        periode,
        jabatan: role
      });
      this.templateItems = (res && res.status === "success" && Array.isArray(res.data)) ? res.data : [];
    } catch (err) {
      this.templateItems = [];
    }

    this.renderChecklistByJobdesk();
  },

  renderChecklistByJobdesk() {
    const tbody = document.getElementById("tbody-checklist-form");
    if (!tbody) return;

    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const periode = document.getElementById("inp-periode")?.value || "Harian";

    if (this.isChecklistHiddenForSelection(role, periode)) {
      tbody.innerHTML = "";
      return;
    }

    const jobdeskFilter = String(document.getElementById("inp-jobdesk-rf")?.value || "ALL").trim().toLowerCase();

    // Tanpa filtering by shift: tampilkan semua checklist sesuai Jobdesk/Posisi dan Jabatan/Section
    const visibleItems = this.templateItems.filter(it => {
      const itemJobdesk = String(it.jobdesk || "").trim().toLowerCase();
      if (role === "rank_and_file" && jobdeskFilter && jobdeskFilter !== "all") {
        return itemJobdesk === jobdeskFilter;
      }
      return true;
    });

    if (visibleItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Belum ada template checklist untuk jobdesk/posisi ini.</td></tr>`;
      return;
    }

    tbody.innerHTML = visibleItems.map((it, idx) => {
      const itemLabel = it.tahap || "Item Pemeriksaan";
      const radioName = `chk_row_${idx}`;
      return `
        <tr class="chk-table-row" data-tahap="${itemLabel}" data-point="${it.point}" data-jobdesk="${it.jobdesk || ""}">
          <td><span class="pill-periode">${itemLabel}</span></td>
          <td>${it.jobdesk || "-"}</td>
          <td class="text-center"><input type="radio" name="${radioName}" value="OK" aria-label="OK"></td>
          <td class="text-center"><input type="radio" name="${radioName}" value="NOK" aria-label="NOK"></td>
          <td class="text-center"><input type="radio" name="${radioName}" value="N/A" aria-label="N/A"></td>
          <td><input type="text" class="check-note-input" placeholder="Keterangan..."></td>
        </tr>
      `;
    }).join("");
  },

  collectChecklistItems() {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const periode = document.getElementById("inp-periode")?.value || "Harian";
    if (this.isChecklistHiddenForSelection(role, periode)) return [];

    return Array.from(document.querySelectorAll(".chk-table-row")).map(row => {
      const selected = row.querySelector('input[type="radio"]:checked');
      const noteEl = row.querySelector(".check-note-input");
      return {
        tahap: row.dataset.tahap,
        point: row.dataset.point,
        jobdesk: row.dataset.jobdesk || "",
        status: selected ? selected.value : "-",
        keterangan: noteEl ? String(noteEl.value || "").trim() : ""
      };
    });
  },

  async handleSubmit(e) {
    e.preventDefault();
    this.lockDateInput();

    const user = AuthModule.currentUser;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const cfg = this.getPeriodOptionsByRole(role);
    if (cfg.hold) {
      this.showToast("Periode Executive sedang di-hold sementara.", "error");
      return;
    }

    const btn = document.getElementById("btn-submit");
    if (btn) {
      btn.disabled = true;
      btn.innerText = "Mengirim...";
    }

    const periode = document.getElementById("inp-periode")?.value || cfg.options[0];
    const jamInput = this.getCurrentTimeString();
    const areaPosisi = String(document.getElementById("inp-area")?.value || "").trim() || "-";
    const jobdeskEl = document.getElementById("inp-jobdesk-rf");
    const jobdesk = (jobdeskEl && !jobdeskEl.closest(".hidden") && jobdeskEl.value && jobdeskEl.value !== "ALL")
      ? jobdeskEl.value
      : "";
    const ringkasanAsli = document.getElementById("inp-ringkasan")?.value || "";
    const checklistItems = this.collectChecklistItems();

    const payload = {
      action: "submitLaporan",
      tanggalShift: document.getElementById("inp-tanggal")?.value || "",
      jamInput,
      areaPosisi,
      jobdesk,
      periode,
      shift: document.getElementById("inp-shift")?.value || "",
      section: document.getElementById("inp-section")?.value || AuthModule.getActiveSection(),
      pelapor: user.nama,
      pelaporRole: role,
      ringkasan: `[${periode}]${jobdesk ? ` [Jobdesk: ${jobdesk}]` : ""} [Area: ${areaPosisi}] ${ringkasanAsli}`,
      kendala: document.getElementById("inp-kendala")?.value || "",
      dataKhusus: {
        Jabatan_Pelapor: `${AuthModule.getRoleLabel(role)} (${role})`,
        Area_Posisi: areaPosisi,
        Jobdesk: jobdesk || "-",
        Jam_Input: jamInput,
        Checklist_Items: checklistItems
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
    const prev = sel.value || "ALL";
    const names = Array.from(new Set(
      this.allReports.map(r => String(r.pelapor || "").trim()).filter(Boolean)
    )).sort((a, b) => a.localeCompare(b));

    sel.innerHTML = `<option value="ALL">Semua User</option>` +
      names.map(n => `<option value="${n}">${n}</option>`).join("");
    sel.value = names.includes(prev) ? prev : "ALL";
  },

  getFilteredReports() {
    const user = AuthModule.currentUser;
    const myRole = String(user.role || "").trim().toLowerCase();
    const mySection = String(user.section || "").trim();
    const myName = String(user.nama || "").trim();

    const filterSec = document.getElementById("filter-section")?.value || "ALL";
    const filterUser = document.getElementById("filter-user")?.value || "ALL";
    const filterDate = document.getElementById("filter-tanggal")?.value || "";
    const filterVerif = document.getElementById("filter-verifikasi")?.value || "ALL";

    const list = this.allReports.filter(item => {
      const rowSection = String(item.section || "").trim();
      const rowPelapor = String(item.pelapor || "").trim();
      const rowRole = String(item.pelaporRole || "rank_and_file").trim().toLowerCase();
      const rowDate = this.formatTanggalLaporan(item.tanggalShift);
      const isVerified = String(item.status || "").includes("Terverifikasi");

      let allowed = false;
      if (myRole === "manager") {
        // Khusus manager: hanya laporan Supervisor dan Executive
        allowed = (rowRole === "supervisor" || rowRole === "executive") &&
          (filterSec === "ALL" || rowSection === filterSec);
      } else if (myRole === "executive") {
        allowed = (mySection === "ALL" || mySection === "Admin" || rowSection === mySection) ||
          (rowRole === "supervisor" || rowRole === "junior_supervisor");
      } else if (myRole === "supervisor" || myRole === "junior_supervisor") {
        allowed = (mySection === "ALL" || mySection === "Admin" || rowSection === mySection) &&
          (rowPelapor === myName || rowRole === "rank_and_file" || rowRole === "junior_supervisor");
      } else {
        allowed = (rowPelapor === myName && rowSection === mySection);
      }

      if (!allowed) return false;
      if (filterUser !== "ALL" && rowPelapor !== filterUser) return false;
      if (filterDate && rowDate !== filterDate) return false;
      if (filterVerif === "VERIFIED" && !isVerified) return false;
      if (filterVerif === "UNVERIFIED" && isVerified) return false;
      return true;
    });

    return list.sort((a, b) => {
      const aMine = String(a.pelapor || "").trim() === myName ? 0 : 1;
      const bMine = String(b.pelapor || "").trim() === myName ? 0 : 1;
      if (aMine !== bMine) return aMine - bMine;
      return String(b.id || "").localeCompare(String(a.id || ""));
    });
  },

  async loadReports() {
    const tbody = document.getElementById("tbody-laporan");
    if (tbody) tbody.innerHTML = `<tr><td colspan="6">Memuat data laporan...</td></tr>`;

    try {
      const user = AuthModule.currentUser;
      const result = await callApi({
        action: "getLaporan",
        section: user.section,
        role: user.role,
        nama: user.nama
      });
      if (result && result.status === "success") {
        this.allReports = result.data || [];
        this.populateUserFilterOptions();
        this.renderTable();
      } else if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data: ${result?.message || "Respons tidak valid."}</td></tr>`;
      }
    } catch (err) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data.</td></tr>`;
    }
  },

  renderChecklistSummaryHtml(items, fallbackText, reportId) {
    if (!Array.isArray(items) || items.length === 0) {
      return `
        <div class="checklist-summary-box">
          <span class="detail-cell">${fallbackText || "Tanpa checklist"}</span>
          <button type="button" class="btn-outline btn-sm" onclick="event.stopPropagation(); LaporanModule.openReportDetail('${reportId}')">Detail</button>
        </div>
      `;
    }

    let ok = 0, nok = 0, na = 0;
    items.forEach(it => {
      const st = String(it.status || "").toUpperCase();
      if (st === "OK") ok++;
      else if (st === "NOK") nok++;
      else if (st === "N/A") na++;
    });

    return `
      <div class="checklist-summary-box">
        <span class="summary-counts">${items.length} poin · <strong class="badge-ok">OK: ${ok}</strong> · <strong class="danger-note">NOK: ${nok}</strong> · <span>N/A: ${na}</span></span>
        <button type="button" class="btn-outline btn-sm" onclick="event.stopPropagation(); LaporanModule.openReportDetail('${reportId}')">Lihat Detail</button>
      </div>
    `;
  },

  openReportDetail(reportId) {
    const r = this.allReports.find(item => String(item.id) === String(reportId));
    const modal = document.getElementById("modal-detail-laporan");
    const bodyEl = document.getElementById("modal-detail-body");
    if (!r || !modal || !bodyEl) return;

    const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);
    document.getElementById("modal-detail-title").innerText = `Laporan [${r.section}] — ${r.pelapor}`;
    document.getElementById("modal-detail-sub").innerText = `${r.periode || "Harian"} · ${tanggalTampil}`;

    let checklistHtml = `<p class="text-muted small-text">Tidak ada rincian checklist.</p>`;
    if (Array.isArray(r.checklistItems) && r.checklistItems.length > 0) {
      checklistHtml = `
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Item Pemeriksaan</th>
                <th>Jobdesk / Posisi</th>
                <th>Point Pengecekan</th>
                <th class="text-center">Status</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${r.checklistItems.map(it => `
                <tr>
                  <td><span class="pill-periode">${it.tahap || "-"}</span></td>
                  <td>${it.jobdesk || r.jobdesk || "-"}</td>
                  <td>${it.point || "-"}</td>
                  <td class="text-center"><strong>${it.status || "-"}</strong></td>
                  <td>${it.keterangan || "-"}</td>
                </tr>
              `).join("")}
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

    tbody.innerHTML = filtered.map(r => {
      const isVerified = String(r.status || "").includes("Terverifikasi");
      const canValidate = AuthModule?.canValidateReport ? AuthModule.canValidateReport(r) : false;
      const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);

      return `
        <tr class="clickable-row" onclick="LaporanModule.openReportDetail('${r.id}')">
          <td>
            <span class="pill-periode">${r.periode || "Harian"}</span>
            <strong>${tanggalTampil}</strong>
          </td>
          <td>
            <strong>[${r.section || "-"}] ${r.pelapor || "-"}</strong>
            <div class="small-text text-muted">${r.jobdesk ? `Jobdesk: ${r.jobdesk}` : (r.areaPosisi || "-")}</div>
          </td>
          <td>${this.renderChecklistSummaryHtml(r.checklistItems, r.detailKhusus, r.id)}</td>
          <td>
            <div>${r.ringkasan || "-"}</div>
            <div class="danger-note small-text">Kendala: ${r.kendala || "-"}</div>
          </td>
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

  async loadTemplateList() {
    this.syncTemplatePermissionsUI();
    const tbody = document.getElementById("tbody-template");
    const canEdit = this.canEditTemplates();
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
          <td>${t.tahap || "-"}</td>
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
    if (!this.canEditTemplates()) {
      this.showToast("Hanya Admin Web (ALL) dan Manager yang boleh mengedit template.", "error");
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
    if (!this.canEditTemplates()) return;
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
    if (!this.canEditTemplates()) return;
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
