const LaporanModule = {
  allReports: [],
  templateItems: [],
  allTemplates: [],
  statusFilter: "ALL",

  JOBDESK_BY_SECTION: {
    Operasional: ["Manifest", "Bagasi"]
    // Section lain sengaja dikosongkan dulu
  },

  TAHAP_RANK_AND_FILE: ["Awal Shift", "Saat Operasional", "Ahir Shift"],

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
    document.querySelectorAll("#quick-filter-bar .chip-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.statusFilter === this.statusFilter);
    });
    this.renderTable();
  },

  getCurrentTimeString() {
    const now = new Date();
    return [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(n => String(n).padStart(2, "0"))
      .join(":");
  },

  getLockedPeriodeByRole(role) {
    const r = String(role || "rank_and_file").trim().toLowerCase();
    if (r === "rank_and_file") return "Harian";
    if (r === "junior_supervisor" || r === "supervisor") return "Mingguan";
    if (r === "executive") return "Bulanan";
    return null;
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
      tglEl.setAttribute("readonly", "readonly");
    }

    const jamEl = document.getElementById("inp-jam");
    if (jamEl) {
      jamEl.value = this.getCurrentTimeString();
      jamEl.readOnly = true;
      jamEl.setAttribute("readonly", "readonly");
    }
  },

  normalizeTahap(tahap) {
    const raw = String(tahap || "").trim().toLowerCase();
    if (raw.includes("awal")) return "Awal Shift";
    if (raw.includes("operasional") || raw.includes("saat")) return "Saat Operasional";
    if (raw.includes("ahir") || raw.includes("akhir")) return "Ahir Shift";
    return String(tahap || "-").trim();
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
      : [
          "Pagi (07:00 - 15:00)",
          "Siang (11:00 - 19:00)",
          "Full Day (07:00 - 19:00)",
          "Office Hour (08:00 - 17:00)"
        ];

    if (shiftSelect) {
      shiftSelect.innerHTML = shifts.map(s => `<option value="${s}">${s}</option>`).join("");
    }
    this.resetForm();
  },

  populatePeriodes(section) {
    const periodeSelect = document.getElementById("inp-periode");
    if (!periodeSelect) return;

    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = (typeof AuthModule !== "undefined" && AuthModule.getEffectiveReportRole)
      ? AuthModule.getEffectiveReportRole()
      : (user ? user.role : "rank_and_file");

    const locked = this.getLockedPeriodeByRole(role);
    if (locked) {
      periodeSelect.innerHTML = `<option value="${locked}">${locked}</option>`;
      periodeSelect.value = locked;
      periodeSelect.disabled = true;
      return;
    }

    periodeSelect.disabled = false;
    const cfgSectionPeriodes = (typeof APP_CONFIG !== "undefined" && APP_CONFIG.SECTION_PERIODES) || {};
    const cfgDefaultPeriodes = (typeof APP_CONFIG !== "undefined" && Array.isArray(APP_CONFIG.PERIODES) && APP_CONFIG.PERIODES.length > 0)
      ? APP_CONFIG.PERIODES
      : ["Harian", "Mingguan", "Bulanan"];

    const rawList = cfgSectionPeriodes[section];
    const list = (Array.isArray(rawList) && rawList.length > 0) ? rawList : cfgDefaultPeriodes;

    periodeSelect.innerHTML = list.map(p => `<option value="${p}">${p}</option>`).join("");
  },

  syncRankAndFileControls(section) {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const isRankAndFile = role === "rank_and_file";

    const wrapJobdesk = document.getElementById("wrap-jobdesk");
    const selJobdesk = document.getElementById("inp-jobdesk");
    const wrapTahap = document.getElementById("wrap-tahap-filter");

    if (wrapTahap) {
      wrapTahap.classList.toggle("hidden", !isRankAndFile);
    }

    if (!wrapJobdesk || !selJobdesk) return;

    if (!isRankAndFile) {
      wrapJobdesk.classList.add("hidden");
      selJobdesk.innerHTML = `<option value="">-</option>`;
      return;
    }

    const positions = this.JOBDESK_BY_SECTION[section] || [];
    if (positions.length === 0) {
      wrapJobdesk.classList.add("hidden");
      selJobdesk.innerHTML = `<option value="">Kosong</option>`;
      return;
    }

    wrapJobdesk.classList.remove("hidden");
    selJobdesk.innerHTML = [
      `<option value="ALL">Semua Posisi</option>`,
      ...positions.map(pos => `<option value="${pos}">${pos}</option>`)
    ].join("");
  },

  populateLevelLaporan(user) {
    const levelSelect = document.getElementById("inp-level-laporan");
    if (!levelSelect) return;

    const role = user ? String(user.role).trim().toLowerCase() : "rank_and_file";
    const getLabel = (r) => (typeof AuthModule !== "undefined" && AuthModule.getRoleLabel)
      ? AuthModule.getRoleLabel(r)
      : r;

    if (role === "junior_supervisor") {
      levelSelect.disabled = false;
      levelSelect.innerHTML = `
        <option value="junior_supervisor">Level Junior Supervisor</option>
        <option value="supervisor">Backup Supervisor</option>
      `;
      levelSelect.value = "junior_supervisor";
    } else if (role === "supervisor") {
      levelSelect.disabled = false;
      levelSelect.innerHTML = `
        <option value="supervisor">Supervisor</option>
        <option value="junior_supervisor">Backup Junior Supervisor</option>
      `;
      levelSelect.value = "supervisor";
    } else {
      levelSelect.disabled = true;
      levelSelect.innerHTML = `<option value="${role}">${getLabel(role)}</option>`;
      levelSelect.value = role;
    }
  },

  syncTemplateSectionLock() {
    const tplSecEl = document.getElementById("tpl-section");
    const tplFilterSecEl = document.getElementById("tpl-filter-section");

    const isCross = (typeof AuthModule !== "undefined" && AuthModule.isCrossSectionUser)
      ? AuthModule.isCrossSectionUser()
      : false;
    const activeSection = (typeof AuthModule !== "undefined" && AuthModule.getActiveSection)
      ? AuthModule.getActiveSection()
      : "VIP";

    if (!isCross) {
      if (tplSecEl) {
        tplSecEl.value = activeSection;
        tplSecEl.disabled = true;
      }
      if (tplFilterSecEl) {
        tplFilterSecEl.value = activeSection;
        tplFilterSecEl.disabled = true;
      }
    } else {
      if (tplSecEl) tplSecEl.disabled = false;
      if (tplFilterSecEl) tplFilterSecEl.disabled = false;
    }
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

    this.lockDateTimeInputs();

    const shiftEl = document.getElementById("inp-shift");
    if (shiftEl && (!shiftEl.options || shiftEl.options.length === 0)) {
      const fallbackShifts = [
        "Pagi (07:00 - 15:00)",
        "Siang (11:00 - 19:00)",
        "Full Day (07:00 - 19:00)",
        "Office Hour (08:00 - 17:00)"
      ];
      shiftEl.innerHTML = fallbackShifts.map(s => `<option value="${s}">${s}</option>`).join("");
    }

    this.populateLevelLaporan(user);
    this.syncRankAndFileControls(activeSection);
    this.populatePeriodes(activeSection);
    this.syncTemplateSectionLock();

    const periodeEl = document.getElementById("inp-periode");
    const selectedPeriode = (periodeEl && periodeEl.value) ? periodeEl.value : "Harian";
    const selectedRole = (typeof AuthModule !== "undefined" && AuthModule.getEffectiveReportRole)
      ? AuthModule.getEffectiveReportRole()
      : (user ? user.role : "rank_and_file");

    await this.loadChecklistTemplate(activeSection, selectedPeriode, selectedRole);
  },

  async loadChecklistTemplate(section, periode, jabatan) {
    const tbody = document.getElementById("tbody-checklist-form");
    const role = jabatan || (
      typeof AuthModule !== "undefined" && AuthModule.getEffectiveReportRole
        ? AuthModule.getEffectiveReportRole()
        : (AuthModule && AuthModule.currentUser ? AuthModule.currentUser.role : "rank_and_file")
    );

    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6">Memuat template checklist ${section} (${periode})...</td></tr>`;
    }

    try {
      const res = await callApi({
        action: "getChecklistTemplate",
        section,
        periode,
        jabatan: role
      });
      if (res && res.status === "success" && Array.isArray(res.data)) {
        this.templateItems = res.data;
      } else {
        this.templateItems = this.getFallbackTemplate();
      }
    } catch (err) {
      this.templateItems = this.getFallbackTemplate();
    }

    const shiftEl = document.getElementById("inp-shift");
    this.renderChecklistByShift(shiftEl ? shiftEl.value : "Pagi");
  },

  getFallbackTemplate() {
    return [];
  },

  renderChecklistByShift(shiftValue) {
    const tbody = document.getElementById("tbody-checklist-form");
    if (!tbody) return;

    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const actualRole = String(user?.role || "").trim().toLowerCase();
    const effectiveRole = (typeof AuthModule !== "undefined" && AuthModule.getEffectiveReportRole)
      ? String(AuthModule.getEffectiveReportRole()).trim().toLowerCase()
      : actualRole;

    const isSpvOrJrSpv =
      effectiveRole === "supervisor" ||
      effectiveRole === "junior_supervisor" ||
      actualRole === "supervisor" ||
      actualRole === "junior_supervisor";

    const shiftLower = String(shiftValue || "").toLowerCase().trim();
    const tahapFilter = String(document.getElementById("inp-tahap-filter")?.value || "ALL").trim();
    const jobdeskFilter = String(document.getElementById("inp-jobdesk")?.value || "ALL").trim().toLowerCase();

    const visibleItems = this.templateItems.filter(it => {
      const tahapNorm = this.normalizeTahap(it.tahap);
      const itemJobdesk = String(it.jobdesk || "").trim().toLowerCase();

      if (!isSpvOrJrSpv && actualRole === "rank_and_file") {
        if (shiftLower.startsWith("pagi") && tahapNorm === "Ahir Shift") return false;
        if (shiftLower.startsWith("siang") && tahapNorm === "Awal Shift") return false;

        if (tahapFilter !== "ALL" && tahapNorm !== tahapFilter) return false;
        if (jobdeskFilter && jobdeskFilter !== "all" && itemJobdesk && itemJobdesk !== jobdeskFilter) return false;
      }
      return true;
    });

    if (visibleItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Belum ada template checklist untuk shift/tahap/posisi ini.</td></tr>`;
      return;
    }

    tbody.innerHTML = visibleItems.map((it, idx) => {
      const tahapNorm = this.normalizeTahap(it.tahap);
      const radioName = `chk_row_${idx}`;
      return `
        <tr class="chk-table-row" data-tahap="${tahapNorm}" data-point="${it.point}" data-jobdesk="${it.jobdesk || ""}">
          <td><span class="pill-periode">${tahapNorm}</span></td>
          <td>
            <div>${it.point}</div>
            ${it.jobdesk ? `<div class="small-text text-muted">Posisi: ${it.jobdesk}</div>` : ""}
          </td>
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
        jobdesk: row.dataset.jobdesk || "",
        status: selected ? selected.value : "-",
        keterangan: noteEl ? String(noteEl.value || "").trim() : ""
      };
    });
  },

  async handleSubmit(e) {
    e.preventDefault();
    this.lockDateTimeInputs();

    const btn = document.getElementById("btn-submit");
    if (btn) {
      btn.disabled = true;
      btn.innerText = "Mengirim...";
    }

    const user = AuthModule.currentUser;
    const periodeEl = document.getElementById("inp-periode");
    const jamEl = document.getElementById("inp-jam");
    const areaEl = document.getElementById("inp-area");
    const ringkasanEl = document.getElementById("inp-ringkasan");
    const kendalaEl = document.getElementById("inp-kendala");
    const shiftEl = document.getElementById("inp-shift");
    const sectionEl = document.getElementById("inp-section");
    const tanggalEl = document.getElementById("inp-tanggal");
    const jobdeskEl = document.getElementById("inp-jobdesk");

    const effectiveRole = (typeof AuthModule.getEffectiveReportRole === "function")
      ? AuthModule.getEffectiveReportRole()
      : String(user.role).trim().toLowerCase();

    const lockedPeriode = this.getLockedPeriodeByRole(effectiveRole);
    const periode = lockedPeriode || (periodeEl ? periodeEl.value : "Harian");
    const jamInput = (jamEl && jamEl.value) ? jamEl.value : this.getCurrentTimeString();
    const areaPosisi = areaEl ? (String(areaEl.value || "").trim() || "-") : "-";
    const jobdesk = (jobdeskEl && !jobdeskEl.closest(".hidden") && jobdeskEl.value) ? jobdeskEl.value : "";
    const ringkasanAsli = ringkasanEl ? ringkasanEl.value : "";
    const checklistItems = this.collectChecklistItems();

    const isBackupLevel = String(user.role).trim().toLowerCase() !== effectiveRole;

    const dataKhusus = {
      Jabatan_Pelapor: `${AuthModule.getRoleLabel(user.role)} (${user.role})`,
      Level_Laporan: `${AuthModule.getRoleLabel(effectiveRole)} (${effectiveRole})${isBackupLevel ? " [Backup]" : ""}`,
      Area_Posisi: areaPosisi,
      Jobdesk: jobdesk || "-",
      Jam_Input: jamInput,
      Checklist_Items: checklistItems
    };

    const payload = {
      action: "submitLaporan",
      tanggalShift: tanggalEl ? tanggalEl.value : "",
      jamInput,
      areaPosisi,
      jobdesk,
      periode,
      shift: shiftEl ? shiftEl.value : "",
      section: sectionEl ? sectionEl.value : AuthModule.getActiveSection(),
      pelapor: user.nama,
      pelaporRole: effectiveRole,
      ringkasan: `[${periode}] [Level: ${AuthModule.getRoleLabel(effectiveRole)}]${jobdesk ? ` [Posisi: ${jobdesk}]` : ""} [Area: ${areaPosisi}] [Jam ${jamInput}] ${ringkasanAsli}`,
      kendala: kendalaEl ? kendalaEl.value : "",
      dataKhusus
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

  cleanRingkasanDisplay(text) {
    return String(text || "")
      .replace(/^\[(Harian|Mingguan|Bulanan)\]\s*/i, "")
      .replace(/^\[Level:[^\]]+\]\s*/i, "")
      .replace(/^\[Posisi:[^\]]+\]\s*/i, "")
      .replace(/^\[Area:[^\]]+\]\s*/i, "")
      .replace(/^\[Jam\s+[0-9:]{5,8}\]\s*/i, "");
  },

  getFilteredReports() {
    const user = AuthModule.currentUser;
    const myRole = String(user.role).trim().toLowerCase();
    const mySection = String(user.section).trim();
    const myName = String(user.nama).trim();
    const filterPeriode = document.getElementById("filter-periode")?.value || "ALL";
    const filterSec = document.getElementById("filter-section")?.value || "ALL";

    const list = this.allReports.filter(item => {
      const rowSection = String(item.section || "").trim();
      const rowPelapor = String(item.pelapor || "").trim();
      const rowRole = String(item.pelaporRole || "rank_and_file").trim().toLowerCase();
      const rowPeriode = String(item.periode || "Harian").trim();

      let allowed = false;
      if (myRole === "manager") {
        allowed = (filterSec === "ALL" || rowSection === filterSec);
      } else if (myRole === "executive") {
        const inMySec = (mySection === "ALL" || mySection === "Admin" || rowSection === mySection);
        allowed = inMySec || (rowRole === "supervisor") || (rowRole === "junior_supervisor");
      } else if (myRole === "supervisor" || myRole === "junior_supervisor") {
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
      const isVerified = String(item.status || "").includes("Terverifikasi");
      const hasNok = Array.isArray(item.checklistItems) &&
        item.checklistItems.some(c => String(c.status || "").toUpperCase() === "NOK");

      let statusMatch = true;
      if (this.statusFilter === "PENDING") statusMatch = !isVerified;
      else if (this.statusFilter === "VERIFIED") statusMatch = isVerified;
      else if (this.statusFilter === "NOK") statusMatch = hasNok;

      return allowed && periodeMatch && statusMatch;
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
        this.renderTable();
      } else if (tbody) {
        const msg = (result && result.message) ? result.message : "Respons server tidak valid.";
        tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data: ${msg}</td></tr>`;
      }
    } catch (err) {
      if (tbody) {
        const msg = (err && err.message) ? err.message : "Koneksi/JSON error";
        tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat data: ${msg}</td></tr>`;
      }
    }
  },

  renderChecklistSummaryHtml(items, fallbackText, reportId) {
    if (!Array.isArray(items) || items.length === 0) {
      const safeFallback = fallbackText || "-";
      return `
        <div class="checklist-summary-box">
          <span class="detail-cell">${safeFallback}</span>
          <button type="button" class="btn-outline btn-sm" onclick="event.stopPropagation(); LaporanModule.openReportDetail('${reportId}')">Detail</button>
        </div>
      `;
    }

    let okCount = 0;
    let nokCount = 0;
    let naCount = 0;

    items.forEach(it => {
      const st = String(it.status || "").toUpperCase();
      if (st === "OK") okCount++;
      else if (st === "NOK") nokCount++;
      else if (st === "N/A") naCount++;
    });

    return `
      <div class="checklist-summary-box">
        <span class="summary-counts">
          ${items.length} poin ·
          <strong class="badge-ok">OK: ${okCount}</strong> ·
          <strong class="danger-note">NOK: ${nokCount}</strong> ·
          <span>N/A: ${naCount}</span>
        </span>
        <button type="button" class="btn-outline btn-sm" onclick="event.stopPropagation(); LaporanModule.openReportDetail('${reportId}')">Lihat Detail</button>
      </div>
    `;
  },

  openReportDetail(reportId) {
    const r = this.allReports.find(item => String(item.id) === String(reportId));
    const modal = document.getElementById("modal-detail-laporan");
    const titleEl = document.getElementById("modal-detail-title");
    const subEl = document.getElementById("modal-detail-sub");
    const bodyEl = document.getElementById("modal-detail-body");

    if (!r || !modal || !bodyEl) return;

    const roleLabel = (typeof AuthModule !== "undefined" && AuthModule.getRoleLabel)
      ? AuthModule.getRoleLabel(r.pelaporRole)
      : (r.pelaporRole || "-");
    const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);
    const ringkasanBersih = this.cleanRingkasanDisplay(r.ringkasan);

    if (titleEl) titleEl.innerText = `Laporan [${r.section}] — ${r.pelapor}`;
    if (subEl) subEl.innerText = `${r.periode || "Harian"} · ${tanggalTampil} · ${r.shift || "-"} · Jam ${r.jamInput || "-"}`;

    let checklistHtml = `<p class="text-muted small-text">${r.detailKhusus || "Tidak ada rincian checklist."}</p>`;
    if (Array.isArray(r.checklistItems) && r.checklistItems.length > 0) {
      checklistHtml = `
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Tahap</th>
                <th>Point Pengecekan</th>
                <th class="text-center">Status</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${r.checklistItems.map(it => {
                const st = String(it.status || "-");
                const cls = st === "OK" ? "badge-ok" : (st === "NOK" ? "danger-note" : "text-muted");
                return `
                  <tr>
                    <td><span class="pill-periode">${it.tahap || "-"}</span></td>
                    <td>
                      <div>${it.point || "-"}</div>
                      ${it.jobdesk ? `<div class="small-text text-muted">Posisi: ${it.jobdesk}</div>` : ""}
                    </td>
                    <td class="text-center"><strong class="${cls}">${st}</strong></td>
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
      <div class="modal-meta-grid">
        <div><strong>Pelapor:</strong> ${r.pelapor || "-"}</div>
        <div><strong>Level Laporan:</strong> ${roleLabel}</div>
        <div><strong>Section:</strong> ${r.section || "-"}</div>
        <div><strong>Area / Posisi:</strong> ${r.areaPosisi || "-"}${r.jobdesk ? ` (${r.jobdesk})` : ""}</div>
        <div><strong>Periode &amp; Shift:</strong> ${r.periode || "Harian"} / ${r.shift || "-"}</div>
        <div><strong>Tanggal &amp; Jam:</strong> ${tanggalTampil} (${r.jamInput || "-"})</div>
        <div style="grid-column: 1 / -1;"><strong>Status Validasi:</strong> ${r.status || "-"}</div>
      </div>

      <div class="modal-section-block">
        <div class="modal-section-title">Rincian Checklist</div>
        ${checklistHtml}
      </div>

      <div class="modal-section-block">
        <div class="modal-section-title">Ringkasan Kegiatan Operasional</div>
        <div>${ringkasanBersih || "-"}</div>
      </div>

      <div class="modal-section-block">
        <div class="modal-section-title">Kendala / Catatan Khusus</div>
        <div class="${r.kendala && r.kendala !== "-" ? "danger-note" : ""}">${r.kendala || "-"}</div>
      </div>
    `;

    modal.classList.remove("hidden");
  },

  closeReportDetail() {
    const modal = document.getElementById("modal-detail-laporan");
    if (modal) modal.classList.add("hidden");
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
      const canValidate = (typeof AuthModule !== "undefined" && AuthModule.canValidateReport)
        ? AuthModule.canValidateReport(r)
        : false;
      const roleLabel = (typeof AuthModule !== "undefined" && AuthModule.getRoleLabel)
        ? AuthModule.getRoleLabel(r.pelaporRole)
        : (r.pelaporRole || "-");
      const tanggalTampil = this.formatTanggalLaporan(r.tanggalShift);

      return `
        <tr class="clickable-row" onclick="LaporanModule.openReportDetail('${r.id}')">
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
              <span class="section-tag">[${r.section || "-"}]</span>
              <strong class="actor-name">${r.pelapor || "-"}</strong>
            </div>
            <div class="sub-meta-inline">
              <span>Area: ${r.areaPosisi || "-"}</span>
              ${r.jobdesk ? `<span class="sep-dot">·</span><span>${r.jobdesk}</span>` : ""}
              <span class="sep-dot">·</span>
              <span>${roleLabel}</span>
            </div>
          </td>
          <td>${this.renderChecklistSummaryHtml(r.checklistItems, r.detailKhusus, r.id)}</td>
          <td>
            <div>${this.cleanRingkasanDisplay(r.ringkasan)}</div>
            <div class="danger-note small-text">Kendala: ${r.kendala || "-"}</div>
          </td>
          <td class="${isVerified ? "badge-ok" : "badge-wait"}">${r.status || "-"}</td>
          <td onclick="event.stopPropagation()">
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
      if (data && data.status === "success") {
        this.showToast(data.message || "Laporan tervalidasi.", "success");
        this.loadReports();
      } else {
        this.showToast(data ? data.message : "Gagal memvalidasi laporan.", "error");
      }
    } catch (err) {
      this.showToast("Gagal memvalidasi laporan.", "error");
    }
  },

  exportCSV() {
    const rowsToExport = this.getFilteredReports();
    const esc = (val) => `"${String(val || "").replace(/"/g, '""')}"`;

    let csv = "\uFEFFID Laporan,Periode,Tanggal,Jam Input,Shift,Section,Area / Posisi,Jobdesk,Pelapor,Level Laporan,Tahap / Fase,Point Pengecekan,Status Checklist,Keterangan Checklist,Ringkasan,Kendala,Status Validasi\n";

    rowsToExport.forEach(r => {
      const roleLabel = AuthModule.getRoleLabel(r.pelaporRole);
      const ringkasan = this.cleanRingkasanDisplay(r.ringkasan);
      const tanggalExport = this.formatTanggalLaporan(r.tanggalShift);
      const items = Array.isArray(r.checklistItems) && r.checklistItems.length > 0
        ? r.checklistItems
        : [{ tahap: "-", point: "-", jobdesk: "", status: "-", keterangan: "-" }];

      items.forEach(it => {
        csv += [
          esc(r.id),
          esc(r.periode || "Harian"),
          esc(tanggalExport),
          esc(r.jamInput || "-"),
          esc(r.shift),
          esc(r.section),
          esc(r.areaPosisi || "-"),
          esc(it.jobdesk || r.jobdesk || "-"),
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
    this.syncTemplateSectionLock();

    const tbody = document.getElementById("tbody-template");
    const filterSecEl = document.getElementById("tpl-filter-section");
    const filterJabEl = document.getElementById("tpl-filter-jabatan");
    const isCross = (typeof AuthModule !== "undefined" && AuthModule.isCrossSectionUser)
      ? AuthModule.isCrossSectionUser()
      : false;
    const activeSection = (typeof AuthModule !== "undefined" && AuthModule.getActiveSection)
      ? AuthModule.getActiveSection()
      : "VIP";

    const filterSec = !isCross
      ? activeSection
      : (filterSecEl ? filterSecEl.value : activeSection);
    const filterJab = filterJabEl ? filterJabEl.value : "ALL";

    if (tbody) tbody.innerHTML = `<tr><td colspan="6">Memuat daftar template...</td></tr>`;

    try {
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
          tbody.innerHTML = `<tr><td colspan="6">Belum ada poin template untuk filter ini.</td></tr>`;
          return;
        }
        tbody.innerHTML = this.allTemplates.map(t => `
          <tr>
            <td><span class="section-tag">${t.section}</span></td>
            <td>${AuthModule.getRoleLabel(t.jabatan || "ALL")} <code>(${t.jabatan || "ALL"})</code></td>
            <td>${t.periode}</td>
            <td><span class="pill-periode">${this.normalizeTahap(t.tahap)}</span></td>
            <td>
              <div>${t.point}</div>
              ${t.jobdesk ? `<div class="small-text text-muted">Posisi: ${t.jobdesk}</div>` : ""}
            </td>
            <td>
              <button type="button" class="btn-outline btn-sm" onclick="LaporanModule.editTemplate('${t.id}')">Edit</button>
              <button type="button" class="btn-danger btn-sm" onclick="LaporanModule.deleteTemplate('${t.id}')">Hapus</button>
            </td>
          </tr>
        `).join("");
      }
    } catch (err) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="danger-note">Gagal memuat template.</td></tr>`;
    }
  },

  async saveTemplate(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-save-tpl");
    if (btn) {
      btn.disabled = true;
      btn.innerText = "Menyimpan...";
    }

    const isCross = (typeof AuthModule !== "undefined" && AuthModule.isCrossSectionUser)
      ? AuthModule.isCrossSectionUser()
      : false;
    const activeSection = (typeof AuthModule !== "undefined" && AuthModule.getActiveSection)
      ? AuthModule.getActiveSection()
      : "VIP";
    const tplSecEl = document.getElementById("tpl-section");
    const targetSection = !isCross ? activeSection : (tplSecEl ? tplSecEl.value : activeSection);
    const jobdeskVal = String(document.getElementById("tpl-jobdesk")?.value || "").trim();

    try {
      const res = await callApi({
        action: "saveChecklistTemplate",
        requesterRole: AuthModule.currentUser.role,
        requesterSection: AuthModule.currentUser.section,
        id: document.getElementById("tpl-id").value,
        section: targetSection,
        jabatan: document.getElementById("tpl-jabatan").value,
        periode: document.getElementById("tpl-periode").value,
        tahap: this.normalizeTahap(document.getElementById("tpl-tahap").value),
        jobdesk: jobdeskVal,
        point: document.getElementById("tpl-point").value
      });
      this.showToast(res.message, res.status === "success" ? "success" : "error");
      if (res.status === "success") {
        this.cancelEditTemplate();
        this.loadTemplateList();
      }
    } catch (err) {
      this.showToast("Gagal menyimpan template.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = "+ Simpan Point Template";
      }
    }
  },

  editTemplate(id) {
    const item = this.allTemplates.find(t => t.id === id);
    if (!item) return;
    document.getElementById("tpl-id").value = item.id;
    document.getElementById("tpl-section").value = item.section;
    document.getElementById("tpl-jabatan").value = item.jabatan || "ALL";
    document.getElementById("tpl-periode").value = item.periode;
    document.getElementById("tpl-tahap").value = this.normalizeTahap(item.tahap);
    const jobdeskEl = document.getElementById("tpl-jobdesk");
    if (jobdeskEl) jobdeskEl.value = item.jobdesk || "";
    document.getElementById("tpl-point").value = item.point;
    document.getElementById("btn-save-tpl").innerText = "Simpan Perubahan";
    document.getElementById("btn-cancel-tpl").classList.remove("hidden");
    this.syncTemplateSectionLock();
  },

  cancelEditTemplate() {
    const formTpl = document.getElementById("form-template");
    if (formTpl) formTpl.reset();
    const idEl = document.getElementById("tpl-id");
    if (idEl) idEl.value = "";
    const jobdeskEl = document.getElementById("tpl-jobdesk");
    if (jobdeskEl) jobdeskEl.value = "";
    const btnSave = document.getElementById("btn-save-tpl");
    if (btnSave) btnSave.innerText = "+ Simpan Point Template";
    const btnCancel = document.getElementById("btn-cancel-tpl");
    if (btnCancel) btnCancel.classList.add("hidden");
    this.syncTemplateSectionLock();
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
      this.showToast(res.message, res.status === "success" ? "success" : "error");
      if (res.status === "success") this.loadTemplateList();
    } catch (err) {
      this.showToast("Gagal menghapus template.", "error");
    }
  }
};
