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

  bindEvents() {
    this.bindSafe("form-login", "submit", (e) => AuthModule.handleLogin(e));
    this.bindSafe("btn-logout", "click", () => this.logout());

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => this.switchTab(btn.dataset.tab));
    });

    this.bindSafe("inp-periode", "change", (e) => {
      const role = AuthModule.getEffectiveReportRole();
      LaporanModule.loadChecklistTemplate(AuthModule.getActiveSection(), e.target.value, role);
    });

    this.bindSafe("inp-level-laporan", "change", (e) => {
      const periodeEl = document.getElementById("inp-periode");
      const periode = (periodeEl && periodeEl.value) ? periodeEl.value : "Harian";
      LaporanModule.loadChecklistTemplate(AuthModule.getActiveSection(), periode, e.target.value);
    });

    this.bindSafe("inp-shift", "change", (e) => {
      LaporanModule.renderChecklistByShift(e.target.value);
    });

    this.bindSafe("form-laporan", "submit", (e) => LaporanModule.handleSubmit(e));
    this.bindSafe("filter-periode", "change", () => LaporanModule.renderTable());
    this.bindSafe("filter-section", "change", () => LaporanModule.renderTable());
    this.bindSafe("btn-refresh-laporan", "click", () => LaporanModule.loadReports());
    this.bindSafe("btn-export", "click", () => LaporanModule.exportCSV());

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
  },

  showApp() {
    const viewLogin = document.getElementById("view-login");
    const viewApp = document.getElementById("view-app");
    if (viewLogin) viewLogin.classList.add("hidden");
    if (viewApp) viewApp.classList.remove("hidden");

    AuthModule.applyPermissionsToUI();
    LaporanModule.initFormDefaults();
    this.switchTab("input");
  },

  toggleEl(id, className, force) {
    const el = document.getElementById(id);
    if (el) el.classList.toggle(className, force);
  },

  switchTab(tab) {
    if (tab === "hasil" && !AuthModule.canViewReports()) {
      alert("Akses Ditolak!");
      return;
    }

    if (tab === "template" && !AuthModule.canManageUsers()) {
      alert("Akses Ditolak!");
      return;
    }

    if (tab === "users" && !AuthModule.canManageUsers()) {
      alert("Akses Ditolak!");
      return;
    }

    this.toggleEl("tab-input", "active", tab === "input");
    this.toggleEl("tab-hasil", "active", tab === "hasil");
    this.toggleEl("tab-template", "active", tab === "template");
    this.toggleEl("tab-users", "active", tab === "users");

    this.toggleEl("panel-input", "hidden", tab !== "input");
    this.toggleEl("panel-hasil", "hidden", tab !== "hasil");
    this.toggleEl("panel-template", "hidden", tab !== "template");
    this.toggleEl("panel-users", "hidden", tab !== "users");

    if (tab === "hasil") LaporanModule.loadReports();
    if (tab === "template") {
      LaporanModule.syncTemplateSectionLock();
      LaporanModule.loadTemplateList();
    }
    if (tab === "users") AuthModule.loadUsers();
  },

  function showPasswordWarning(msg) {
    const errEl = document.getElementById("pwd-error");
    if (errEl) {
    errEl.textContent = msg;
    errEl.classList.remove("hidden");
  }
  if (typeof LaporanModule !== "undefined" && LaporanModule.showToast) {
    LaporanModule.showToast(msg, "error");
  }
}

function clearPasswordWarning() {
  const errEl = document.getElementById("pwd-error");
  if (errEl) {
    errEl.textContent = "";
    errEl.classList.add("hidden");
  }
}

async function handleChangePassword(e) {
  e.preventDefault();
  clearPasswordWarning();

  const user = (typeof AuthModule !== "undefined") ? AuthModule.currentUser : null;
  if (!user) {
    showPasswordWarning("Sesi login tidak ditemukan. Silakan login ulang.");
    return;
  }

  const oldPassword = document.getElementById("pwd-old")?.value || "";
  const newPassword = document.getElementById("pwd-new")?.value || "";
  const confirmPassword = document.getElementById("pwd-confirm")?.value || "";

  if (!oldPassword || !newPassword || !confirmPassword) {
    showPasswordWarning("Password lama, password baru, dan konfirmasi wajib diisi.");
    return;
  }

  if (newPassword.length < 6) {
    showPasswordWarning("Peringatan: panjang password baru minimal 6 karakter.");
    document.getElementById("pwd-new")?.focus();
    return;
  }

  if (newPassword !== confirmPassword) {
    showPasswordWarning("Konfirmasi password baru tidak cocok.");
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
      clearPasswordWarning();
      if (typeof LaporanModule !== "undefined" && LaporanModule.showToast) {
        LaporanModule.showToast(res.message || "Password berhasil diperbarui.", "success");
      }
    } else {
      showPasswordWarning(res?.message || "Gagal memperbarui password.");
    }
  } catch (err) {
    showPasswordWarning("Terjadi kesalahan koneksi saat mengganti password.");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Simpan Password Baru";
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const formPwd = document.getElementById("form-change-password");
  if (formPwd) {
    formPwd.addEventListener("submit", handleChangePassword);
  }

  const newPwdInput = document.getElementById("pwd-new");
  if (newPwdInput) {
    newPwdInput.addEventListener("input", () => {
      if (newPwdInput.value.length > 0 && newPwdInput.value.length < 6) {
        showPasswordWarning("Peringatan: panjang password minimal 6 karakter.");
      } else {
        clearPasswordWarning();
      }
    });
  }
});
  
  logout() {
    AuthModule.clearSession();
    location.reload();
  }
};

window.addEventListener("DOMContentLoaded", () => AppController.init());
