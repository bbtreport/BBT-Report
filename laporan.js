const LaporanModule = {
  allReports: [],
  templateItems: [],
  allTemplates: [],
  statusFilter: "ALL",

  JOBDESK_BY_SECTION: {
    Operasional: ["Manifest", "Bagasi"]
  },

  AREA_BY_SECTION_ROLE: {
    VIP: {
      rank_and_file: ["VIP Lounge", "Fast Track Gate"],
      junior_supervisor: ["VIP Lounge"],
      supervisor: ["VIP Terminal"],
      executive: ["VIP Terminal"]
    },
    Ticketing: {
      rank_and_file: ["Counter 1-4", "Emerald Desk"],
      junior_supervisor: ["Ticketing Hall"],
      supervisor: ["Ticketing Operations"],
      executive: ["Ticketing Operations"]
    },
    Operasional: {
      rank_and_file: ["Gate A", "Gate B", "Apron / Manifest"],
      junior_supervisor: ["Terminal Gate"],
      supervisor: ["Terminal Operations"],
      executive: ["Terminal Operations"]
    },
    Domestik: {
      rank_and_file: ["Domestik Counter", "Domestik Gate"],
      junior_supervisor: ["Domestik Area"],
      supervisor: ["Domestik Operations"],
      executive: ["Domestik Operations"]
    },
    Admin: {
      ALL: ["Back Office", "Reporting Desk"]
    }
  },

  canEditTemplates() {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    if (!user) return false;
    const role = String(user.role || "").trim().toLowerCase();
    const section = String(user.section || "").trim().toUpperCase();
    return role === "manager" || section === "ALL";
  },

  syncUserHeaderDetails() {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const badge = document.getElementById("user-badge");
    const meta = document.getElementById("user-detail-meta");
    if (!user) return;

    const roleLabel = (typeof AuthModule.getRoleLabel === "function")
      ? AuthModule.getRoleLabel(user.role)
      : user.role;

    if (badge) badge.textContent = user.nama || user.username || "-";
    if (meta) meta.textContent = `Section: ${user.section || "-"} · Role: ${roleLabel} · User: ${user.username || "-"}`;
  },

  lockDateAndTimeInputs() {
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

  populateAreaOptions(section, role) {
    const areaSelect = document.getElementById("inp-area");
    if (!areaSelect) return;

    const secMap = this.AREA_BY_SECTION_ROLE[section] || {};
    const baseList = Array.isArray(secMap[role])
      ? secMap[role]
      : (Array.isArray(secMap.ALL) ? secMap.ALL : []);

    const fromTemplates = (this.templateItems || [])
      .filter(it => {
        const itSec = String(it.section || section).trim();
        const itRole = String(it.jabatan || "ALL").trim().toLowerCase();
        return itSec === section && (itRole === "all" || itRole === role);
      })
      .map(it => String(it.jobdesk || "").trim())
      .filter(Boolean);

    const jobdeskSelected = String(document.getElementById("inp-jobdesk-rf")?.value || "ALL").trim();
    const merged = Array.from(new Set([...baseList, ...fromTemplates]));
    const filtered = (role === "rank_and_file" && jobdeskSelected && jobdeskSelected !== "ALL")
      ? merged.filter(a => a.toLowerCase().includes(jobdeskSelected.toLowerCase()) || baseList.includes(a))
      : merged;

    const finalList = filtered.length > 0 ? filtered : ["Area Utama"];
    areaSelect.innerHTML = [
      `<option value="ALL">Semua Area / Posisi</option>`,
      ...finalList.map(a => `<option value="${a}">${a}</option>`)
    ].join("");
    areaSelect.value = "ALL";
  },

  syncJobdeskControls(section) {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const wrapJobdesk = document.getElementById("wrap-jobdesk-rf");
    const selJobdesk = document.getElementById("inp-jobdesk-rf");
    if (!wrapJobdesk || !selJobdesk) return;

    const positions = (role === "rank_and_file") ? (this.JOBDESK_BY_SECTION[section] || []) : [];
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
      this.populateAreaOptions(section, role);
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

    this.populateAreaOptions(section, role);
    this.renderChecklistBySelection();
  },

  renderChecklistBySelection() {
    const tbody = document.getElementById("tbody-checklist-form");
    if (!tbody) return;

    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const section = String(document.getElementById("inp-section")?.value || AuthModule?.getActiveSection?.() || "VIP").trim();
    const periode = document.getElementById("inp-periode")?.value || "Harian";

    if (this.isChecklistHiddenForSelection(role, periode)) {
      tbody.innerHTML = "";
      return;
    }

    const jobdeskFilter = String(document.getElementById("inp-jobdesk-rf")?.value || "ALL").trim().toLowerCase();
    const areaFilter = String(document.getElementById("inp-area")?.value || "ALL").trim().toLowerCase();

    const visibleItems = this.templateItems.filter(it => {
      const itemSec = String(it.section || section).trim();
      const itemRole = String(it.jabatan || "ALL").trim().toLowerCase();
      const itemJobdesk = String(it.jobdesk || "").trim().toLowerCase();

      if (itemSec !== section) return false;
      if (itemRole !== "all" && itemRole !== role) return false;
      if (role === "rank_and_file" && jobdeskFilter && jobdeskFilter !== "all" && itemJobdesk && itemJobdesk !== jobdeskFilter) {
        return false;
      }
      if (areaFilter && areaFilter !== "all" && itemJobdesk && !itemJobdesk.includes(areaFilter) && !areaFilter.includes(itemJobdesk)) {
        return false;
      }
      return true;
    });

    if (visibleItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Belum ada template checklist untuk section, jabatan, dan area/posisi ini.</td></tr>`;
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

    populateLevelLaporan(user) {
    const levelSelect = document.getElementById("inp-level-laporan");
    if (!levelSelect) return;

    const role = String(user?.role || "rank_and_file").trim().toLowerCase();
    const label = (typeof AuthModule !== "undefined" && typeof AuthModule.getRoleLabel === "function")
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

    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const role = (typeof AuthModule !== "undefined" && typeof AuthModule.getEffectiveReportRole === "function")
      ? AuthModule.getEffectiveReportRole()
      : (user ? user.role : "rank_and_file");

    const cfg = this.getPeriodOptionsByRole(role);
    periodeSelect.innerHTML = cfg.options.map(p => `<option value="${p}">${p}</option>`).join("");
    periodeSelect.value = cfg.options[0];
    periodeSelect.disabled = cfg.locked;

    if (holdNote) holdNote.classList.toggle("hidden", !cfg.hold);
    if (submitBtn) submitBtn.disabled = cfg.hold;
  },

    async resetForm() {
    const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
    const activeSection = (typeof AuthModule !== "undefined" && typeof AuthModule.getActiveSection === "function")
      ? AuthModule.getActiveSection()
      : (user?.section || "VIP");

    this.syncUserHeaderDetails();

    document.getElementById("form-laporan")?.reset();

    const secEl = document.getElementById("inp-section");
    if (secEl) secEl.value = activeSection;

    const pelaporEl = document.getElementById("inp-pelapor");
    if (pelaporEl) {
      const roleLabel = (typeof AuthModule?.getRoleLabel === "function")
        ? AuthModule.getRoleLabel(user?.role)
        : (user?.role || "");
      pelaporEl.value = user ? `${user.nama || user.username} (${roleLabel})` : "";
    }

    const titleEl = document.getElementById("form-title");
    if (titleEl) titleEl.innerText = `Form Laporan & Checklist — Section ${activeSection}`;

    this.lockDateAndTimeInputs();
    this.populateLevelLaporan(user);
    this.syncJobdeskControls(activeSection);
    this.populatePeriodes();
    this.syncTemplatePermissionsUI();

    const periode = document.getElementById("inp-periode")?.value || "Harian";
    const role = String(user?.role || "rank_and_file").trim().toLowerCase();

    try {
      await this.loadChecklistTemplate(activeSection, periode, role);
    } catch (err) {
      console.error("Gagal memuat checklist awal:", err);
    }
  },


  async handleSubmit(e) {
    e.preventDefault();
    this.lockDateAndTimeInputs();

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
    const jamInput = document.getElementById("inp-jam")?.value || this.getCurrentTimeString();
    const areaPosisi = document.getElementById("inp-area")?.value || "ALL";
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
      ringkasan: `[${periode}] [Jam ${jamInput}] [Area: ${areaPosisi}]${jobdesk ? ` [Jobdesk: ${jobdesk}]` : ""} ${ringkasanAsli}`,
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
  }
};
