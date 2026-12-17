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

  bindEvents() {
    document.getElementById("form-login").addEventListener("submit", (e) => AuthModule.handleLogin(e));
    document.getElementById("btn-logout").addEventListener("click", () => this.logout());

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => this.switchTab(btn.dataset.tab));
    });

    document.getElementById("inp-periode").addEventListener("change", (e) => {
      const role = AuthModule.currentUser ? AuthModule.currentUser.role : "rank_and_file";
      LaporanModule.loadChecklistTemplate(AuthModule.getActiveSection(), e.target.value, role);
    });

    document.getElementById("inp-shift").addEventListener("change", (e) => {
      LaporanModule.renderChecklistByShift(e.target.value);
    });

    document.getElementById("form-laporan").addEventListener("submit", (e) => LaporanModule.handleSubmit(e));
    document.getElementById("filter-periode").addEventListener("change", () => LaporanModule.renderTable());
    document.getElementById("filter-section").addEventListener("change", () => LaporanModule.renderTable());
    document.getElementById("btn-refresh-laporan").addEventListener("click", () => LaporanModule.loadReports());
    document.getElementById("btn-export").addEventListener("click", () => LaporanModule.exportCSV());

    document.getElementById("form-template").addEventListener("submit", (e) => LaporanModule.saveTemplate(e));
    document.getElementById("btn-cancel-tpl").addEventListener("click", () => LaporanModule.cancelEditTemplate());
    document.getElementById("tpl-filter-section").addEventListener("change", () => LaporanModule.loadTemplateList());
    document.getElementById("tpl-filter-jabatan").addEventListener("change", () => LaporanModule.loadTemplateList());
    document.getElementById("btn-refresh-tpl").addEventListener("click", () => LaporanModule.loadTemplateList());

    document.getElementById("form-add-user").addEventListener("submit", (e) => AuthModule.handleAddUser(e));
  },

  showApp() {
    document.getElementById("view-login").classList.add("hidden");
    document.getElementById("view-app").classList.remove("hidden");

    AuthModule.applyPermissionsToUI();
    LaporanModule.initFormDefaults();
    this.switchTab("input");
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

    document.getElementById("tab-input").classList.toggle("active", tab === "input");
    document.getElementById("tab-hasil").classList.toggle("active", tab === "hasil");
    document.getElementById("tab-template").classList.toggle("active", tab === "template");
    document.getElementById("tab-users").classList.toggle("active", tab === "users");

    document.getElementById("panel-input").classList.toggle("hidden", tab !== "input");
    document.getElementById("panel-hasil").classList.toggle("hidden", tab !== "hasil");
    document.getElementById("panel-template").classList.toggle("hidden", tab !== "template");
    document.getElementById("panel-users").classList.toggle("hidden", tab !== "users");

    if (tab === "hasil") LaporanModule.loadReports();
    if (tab === "template") LaporanModule.loadTemplateList();
    if (tab === "users") AuthModule.loadUsers();
  },

  logout() {
    AuthModule.clearSession();
    location.reload();
  }
};

window.addEventListener("DOMContentLoaded", () => AppController.init());
