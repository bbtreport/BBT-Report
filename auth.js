const AuthModule = {
  currentUser: null,
  REPORT_VIEWER_ROLES: [
    "rank_and_file",
    "junior_supervisor",
    "supervisor",
    "executive",
    "manager",
    "port_expert"
  ],

  CROSS_SECTION_VERIFIERS: [
    { verifierRole: "executive", verifierSection: "vip", targetRole: "port_expert", targetSections: ["*"] },
    { verifierRole: "executive", verifierSection: "vip", targetRole: "supervisor", targetSections: ["domestic port & marina", "domestik", "domestic"] },
    { verifierRole: "executive", verifierSection: "operasional", targetRole: "supervisor", targetSections: ["greeter"] }
  ],

  getSavedSession() {
    const raw = localStorage.getItem(APP_CONFIG.SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  saveSession(user) {
    this.currentUser = user;
    localStorage.setItem(APP_CONFIG.SESSION_KEY, JSON.stringify(user));
  },

  clearSession() {
    this.currentUser = null;
    localStorage.removeItem(APP_CONFIG.SESSION_KEY);
  },

  getRoleLabel(role) {
    const map = {
      ALL: "Semua Jabatan",
      rank_and_file: "Rank & File",
      junior_supervisor: "Junior Supervisor",
      supervisor: "Supervisor",
      executive: "Executive",
      manager: "Manager",
      port_expert: "Port Expert"
    };
    return map[role] || role;
  },

  isSuperAdmin() {
    if (!this.currentUser) return false;
    return String(this.currentUser.section || "").trim().toUpperCase() === "ALL";
  },

  isCrossSectionUser() {
    if (!this.currentUser) return false;
    const role = String(this.currentUser.role || "").trim().toLowerCase();
    const sec = String(this.currentUser.section || "").trim().toUpperCase();
    return role === "manager" || sec === "ALL";
  },

  canEditTemplates() {
    if (!this.currentUser) return false;
    const role = String(this.currentUser.role || "").trim().toLowerCase();
    const sec = String(this.currentUser.section || "").trim().toUpperCase();
    return role === "manager" || sec === "ALL";
  },

  canManageUsers() {
    return this.isSuperAdmin();
  },

  getActiveSection() {
    if (!this.currentUser) return "Admin";
    return String(this.currentUser.section).trim().toUpperCase() === "ALL"
      ? "Admin"
      : String(this.currentUser.section).trim();
  },

  getEffectiveReportRole() {
    if (!this.currentUser) return "rank_and_file";
    return String(this.currentUser.role || "rank_and_file").trim().toLowerCase();
  },

  canViewReports() {
    if (!this.currentUser) return false;
    return this.REPORT_VIEWER_ROLES.includes(String(this.currentUser.role).trim().toLowerCase());
  },

  canCrossVerifyReport(targetRole, targetSection) {
    if (!this.currentUser) return false;
    const myRole = String(this.currentUser.role || "").trim().toLowerCase();
    const mySection = String(this.currentUser.section || "").trim().toLowerCase();
    const tRole = String(targetRole || "").trim().toLowerCase();
    const tSec = String(targetSection || "").trim().toLowerCase();

    return this.CROSS_SECTION_VERIFIERS.some(rule => {
      if (rule.verifierRole !== myRole || rule.verifierSection !== mySection) return false;
      if (rule.targetRole !== tRole) return false;
      if (rule.targetSections.includes("*")) return true;
      return rule.targetSections.includes(tSec);
    });
  },

  canValidateReport(report) {
    if (!this.currentUser || !report) return false;
    const myRole = String(this.currentUser.role || "").trim().toLowerCase();
    const mySection = String(this.currentUser.section || "").trim();
    const targetRole = String(report.pelaporRole || "rank_and_file").trim().toLowerCase();
    const targetSection = String(report.section || "").trim();
    const sameSection = (mySection.toUpperCase() === "ALL" || mySection.toLowerCase() === targetSection.toLowerCase());

    if (myRole === "manager") {
      return targetRole === "executive" || targetRole === "supervisor";
    }
    if (myRole === "executive") {
      if (this.canCrossVerifyReport(targetRole, targetSection)) return true;
      return sameSection && (targetRole === "supervisor" || targetRole === "junior_supervisor");
    }
    if (myRole === "supervisor") {
      return sameSection && (targetRole === "junior_supervisor" || targetRole === "rank_and_file");
    }
    if (myRole === "junior_supervisor") {
      return sameSection && targetRole === "rank_and_file";
    }
    return false;
  },

  applyPermissionsToUI() {
    const user = this.currentUser;
    if (!user) return;

    const userInfoEl = document.getElementById("user-info");
    if (userInfoEl) {
      userInfoEl.innerHTML =
        `Halo, <span>${user.nama}</span> | Section: <span>${user.section}</span> | Jabatan: <span>${this.getRoleLabel(user.role).toUpperCase()}</span>`;
    }

    const tabHasil = document.getElementById("tab-hasil");
    if (tabHasil) tabHasil.classList.toggle("hidden", !this.canViewReports());

    const filterSection = document.getElementById("filter-section");
    if (filterSection) {
      const role = String(user.role || "").trim().toLowerCase();
      const canFilterSection = role === "manager";

      if (canFilterSection) {
        filterSection.disabled = false;
        filterSection.classList.remove("hidden");
      } else {
        const hasOption = Array.from(filterSection.options).some(
          opt => String(opt.value).trim().toLowerCase() === String(user.section || "").trim().toLowerCase()
        );
        if (!hasOption && user.section) {
          const opt = document.createElement("option");
          opt.value = user.section;
          opt.textContent = user.section;
          filterSection.appendChild(opt);
        }
        filterSection.value = user.section;
        filterSection.disabled = true;
        filterSection.classList.remove("hidden");
      }
    }

    const tabUsers = document.getElementById("tab-users");
    if (tabUsers) tabUsers.classList.toggle("hidden", !this.canManageUsers());

    const tabTemplate = document.getElementById("tab-template");
    if (tabTemplate) tabTemplate.classList.toggle("hidden", !this.canEditTemplates());

    const tabPwd = document.getElementById("tab-ganti-password");
    if (tabPwd) tabPwd.classList.remove("hidden");
  },

  async handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-login");
    const msg = document.getElementById("login-error");
    const userEl = document.getElementById("login-username");
    const passEl = document.getElementById("login-password");

    if (btn) {
      btn.disabled = true;
      btn.innerText = "Memeriksa...";
    }
    if (msg) {
      msg.innerText = "";
      msg.classList.add("hidden");
    }

    try {
      const data = await callApi({
        action: "login",
        username: String(userEl?.value || "").trim(),
        password: String(passEl?.value || "").trim()
      });

      if (data && data.status === "success") {
        this.saveSession(data.user);
        AppController.showApp();
      } else if (msg) {
        msg.innerText = (data && data.message) ? data.message : "Username atau password salah.";
        msg.classList.remove("hidden");
      }
    } catch (err) {
      if (msg) {
        msg.innerText = "Gagal terhubung ke server.";
        msg.classList.remove("hidden");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = "Masuk";
      }
    }
  },

  async handleAddUser(e) {
    e.preventDefault();
    if (!this.canManageUsers()) {
      alert("Akses Ditolak! Fitur Manajemen User hanya untuk Admin Web (ALL).");
      return;
    }

    const btn = document.getElementById("btn-add-user");
    if (btn) {
      btn.disabled = true;
      btn.innerText = "Menyimpan...";
    }

    const payload = {
      action: "addUser",
      requesterRole: this.currentUser.role,
      requesterSection: this.currentUser.section,
      nama: document.getElementById("new-nama").value,
      username: document.getElementById("new-username").value.replace(/\s+/g, ""),
      password: document.getElementById("new-password").value,
      section: document.getElementById("new-section").value,
      role: document.getElementById("new-role").value
    };

    try {
      const data = await callApi(payload);
      alert(data.message);
      if (data && data.status === "success") {
        document.getElementById("form-add-user").reset();
        this.loadUsers();
      }
    } catch (err) {
      alert("Gagal menyimpan user baru.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = "+ Simpan User Baru";
      }
    }
  },

  async loadUsers() {
    const tbody = document.getElementById("tbody-users");
    if (!this.canManageUsers()) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="danger-note">Akses ditolak.</td></tr>`;
      return;
    }

    if (tbody) tbody.innerHTML = `<tr><td colspan="5">Memuat daftar user...</td></tr>`;

    try {
      const data = await callApi({
        action: "getUsers",
        requesterRole: this.currentUser.role,
        requesterSection: this.currentUser.section
      });

      if (data && data.status === "success" && tbody) {
        tbody.innerHTML = (data.users || []).map(u => `
          <tr>
            <td>${u.nama}</td>
            <td><code>${u.username}</code></td>
            <td><span class="section-tag">${u.section}</span></td>
            <td>${this.getRoleLabel(u.role)} <code>(${u.role})</code></td>
            <td>
              ${u.username !== this.currentUser.username
                ? `<button type="button" class="btn-danger btn-sm" onclick="AuthModule.deleteUser('${u.username}')">Hapus</button>`
                : '<span class="text-muted small-text">Akun Anda</span>'}
            </td>
          </tr>
        `).join("");
      }
    } catch (err) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="danger-note">Gagal memuat user.</td></tr>`;
    }
  },

  async deleteUser(targetUsername) {
    if (!this.canManageUsers()) return;
    if (!confirm(`Yakin ingin menghapus akun "${targetUsername}"?`)) return;
    try {
      const data = await callApi({
        action: "deleteUser",
        requesterRole: this.currentUser.role,
        requesterSection: this.currentUser.section,
        targetUsername
      });
      alert(data.message);
      if (data && data.status === "success") this.loadUsers();
    } catch (err) {
      alert("Gagal menghapus user.");
    }
  }
};
