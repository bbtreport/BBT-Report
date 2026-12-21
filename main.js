const AppController = {
  init() {
    this.bindEvents();
    const saved = AuthModule.getSavedSession();
    if (saved) {
      AuthModule.currentUser = saved;
      this.showApp();
    } else {
      LaporanModule.initFormDefaults();
    }
  },

  bindSafe(id, eventName, handler) {
    const el = document.getElementById(id);
    if (el) el.addEventListener(eventName, handler);
  },

  setPasswordWarning(msg) {
    const errEl = document.getElementById("pwd-error");
    if (errEl) {
      errEl.textContent = msg || "";
      errEl.classList.toggle("hidden", !msg);
    }
    if (msg && typeof LaporanModule !== "undefined" && typeof LaporanModule.showToast === "function") {
      LaporanModule.showToast(msg, "error");
    }
  },

  clearPasswordWarning() {
    const errEl = document.getElementById("pwd-error");
    if (errEl) {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }
  },

  bindEvents() {
    this.bindSafe("form-login", "submit", (e) => AuthModule.handleLogin(e));
    this.bindSafe("btn-logout", "click", () => this.logout());

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => this.switchTab(btn.dataset.tab));
    });

    this.bindSafe("inp-periode", "change", (e) => {
      const role = AuthModule.currentUser?.role || "rank_and_file";
      LaporanModule.loadChecklistTemplate(AuthModule.getActiveSection(), e.target.value, role);
    });

    this.bindSafe("inp-shift", "change", () => {
      LaporanModule.renderChecklistBySelection();
    });

    ["inp-jobdesk-rf", "inp-area"].forEach(id => {
      this.bindSafe(id, "change", () => {
        LaporanModule.renderChecklistBySelection();
      });
    });

    this.bindSafe("btn-reset-form", "click", () => LaporanModule.resetForm());
    this.bindSafe("form-laporan", "submit", (e) => LaporanModule.handleSubmit(e));

    ["filter-section", "filter-user", "filter-tanggal", "filter-verifikasi"].forEach(id => {
      this.bindSafe(id, "change", () => LaporanModule.renderTable());
    });

    this.bindSafe("btn-refresh-laporan", "click", () => LaporanModule.loadReports());

    this.bindSafe("btn-close-modal", "click", () => LaporanModule.closeReportDetail());
    this.bindSafe("modal-detail-laporan", "click", (e) => {
      if (e.target && e.target.id === "modal-detail-laporan") {
        LaporanModule.closeReportDetail();
      }
    });

    this.bindSafe("form-template", "submit", (e) => LaporanModule.saveTemplate(e));
    this.bindSafe("btn-cancel-tpl", "click", () => LaporanModule.cancelEditTemplate());
    this.bindSafe("tpl-filter-section", "change", () => LaporanModule.loadTemplateList());
    this.bindSafe("tpl-filter-jabatan", "change", () => LaporanModule.loadTemplateList());
    this.bindSafe("btn-refresh-tpl", "click", () => LaporanModule.loadTemplateList());

    this.bindSafe("form-add-user", "submit", (e) => AuthModule.handleAddUser(e));

    this.bindSafe("pwd-new", "input", (e) => {
      const val = e.target.value || "";
      const errEl = document.getElementById("pwd-error");
      if (val.length > 0 && val.length < 6) {
        if (errEl) {
          errEl.textContent = "Peringatan: panjang password minimal 6 karakter.";
          errEl.classList.remove("hidden");
        }
      } else {
        this.clearPasswordWarning();
      }
    });
    this.bindSafe("pwd-confirm", "input", () => this.clearPasswordWarning());
    this.bindSafe("form-change-password", "submit", (e) => this.handleChangePassword(e));
  },

  async handleChangePassword(e) {
    e.preventDefault();
    this.clearPasswordWarning();

    const user = AuthModule.currentUser;
    if (!user || !user.username) {
      this.setPasswordWarning("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    const oldPassword = document.getElementById("pwd-old")?.value || "";
    const newPassword = document.getElementById("pwd-new")?.value || "";
    const confirmPassword = document.getElementById("pwd-confirm")?.value || "";

    if (!oldPassword || !newPassword || !confirmPassword) {
      this.setPasswordWarning("Password lama, password baru, dan konfirmasi wajib diisi.");
      return;
    }
    if (newPassword.length < 6) {
      this.setPasswordWarning("Peringatan: panjang password baru minimal 6 karakter.");
      document.getElementById("pwd-new")?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      this.setPasswordWarning("Konfirmasi password baru tidak cocok.");
      document.getElementById("pwd-confirm")?.focus();
      return;
    }

    const btn = document.getElementById("btn-change-password");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menyimpan...";
    }

    try {
      const res = await callApi({
        action: "changePassword",
        username: user.username,
        oldPassword,
        newPassword
      });
      if (res && res.status === "success") {
        document.getElementById("form-change-password")?.reset();
        this.clearPasswordWarning();
        LaporanModule.showToast(res.message || "Password berhasil diperbarui.", "success");
      } else {
        this.setPasswordWarning(res?.message || "Gagal memperbarui password.");
      }
    } catch (err) {
      this.setPasswordWarning("Terjadi kesalahan koneksi saat mengganti password.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Simpan Password Baru";
      }
    }
  },

    showApp() {
    document.getElementById("view-login")?.classList.add("hidden");
    document.getElementById("view-app")?.classList.remove("hidden");

    AuthModule.applyPermissionsToUI();
    if (typeof LaporanModule.syncUserHeaderDetails === "function") {
      LaporanModule.syncUserHeaderDetails();
    }

    this.switchTab("input");
    LaporanModule.initFormDefaults();
  },


  toggleEl(id, className, force) {
    const el = document.getElementById(id);
    if (el) el.classList.toggle(className, force);
  },

  switchTab(tab) {
    if (tab === "hasil" && !AuthModule.canViewReports()) return alert("Akses Ditolak!");
    if (tab === "users" && !AuthModule.canManageUsers()) return alert("Akses Ditolak!");

    this.toggleEl("tab-input", "active", tab === "input");
    this.toggleEl("tab-hasil", "active", tab === "hasil");
    this.toggleEl("tab-template", "active", tab === "template");
    this.toggleEl("tab-users", "active", tab === "users");
    this.toggleEl("tab-ganti-password", "active", tab === "ganti-password");

    this.toggleEl("panel-input", "hidden", tab !== "input");
    this.toggleEl("panel-hasil", "hidden", tab !== "hasil");
    this.toggleEl("panel-template", "hidden", tab !== "template");
    this.toggleEl("panel-users", "hidden", tab !== "users");
    this.toggleEl("panel-ganti-password", "hidden", tab !== "ganti-password");

    if (tab === "hasil") LaporanModule.loadReports();
    if (tab === "template") {
      LaporanModule.syncTemplatePermissionsUI();
      LaporanModule.loadTemplateList();
    }
    if (tab === "users") AuthModule.loadUsers();
    if (tab === "ganti-password") this.clearPasswordWarning();
  },

  logout() {
    AuthModule.clearSession();
    location.reload();
  }
};

window.addEventListener("DOMContentLoaded", () => AppController.init());
