const AuthModule = {
  currentUser: null,
  REPORT_VIEWER_ROLES: ["rank_and_file", "junior_supervisor", "supervisor", "executive", "manager"],
  USER_MANAGER_ROLES: ["supervisor", "executive", "manager"],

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
      manager: "Manager"
    };
    return map[role] || role;
  },

  canViewReports() {
    if (!this.currentUser) return false;
    return this.REPORT_VIEWER_ROLES.includes(String(this.currentUser.role).trim());
  },

  canExportReports() {
    return this.canViewReports();
  },

  canManageUsers() {
    if (!this.currentUser) return false;
    const role = String(this.currentUser.role).trim();
    return this.USER_MANAGER_ROLES.includes(role) || this.isCrossSectionUser();
  },

  isCrossSectionUser() {
    if (!this.currentUser) return false;
    const role = String(this.currentUser.role).trim();
    const sec = String(this.currentUser.section).trim();
    return role === "manager" || sec === "Admin" || sec === "ALL";
  },

  getActiveSection() {
    if (!this.currentUser) return "Admin";
    return String(this.currentUser.section).trim() === "ALL" ? "Admin" : String(this.currentUser.section).trim();
  },

  canValidateReport(reportItem) {
    if (!this.currentUser || !reportItem) return false;

    const myRole = String(this.currentUser.role).trim();
    const mySection = String(this.currentUser.section).trim();
    const targetRole = String(reportItem.pelaporRole || "").trim();
    const targetSection = String(reportItem.section || "").trim();

    if (myRole === "manager") {
      return targetRole === "executive";
    }

    if (myRole === "executive") {
      const sectionMatch = (mySection === "ALL" || mySection === "Admin" || mySection === targetSection);
      return sectionMatch && targetRole === "supervisor";
    }

    if (myRole === "supervisor") {
      const sectionMatch = (mySection === "ALL" || mySection === "Admin" || mySection === targetSection);
      return sectionMatch && (targetRole === "rank_and_file" || targetRole === "junior_supervisor");
    }

    return false;
  },

  applyPermissionsToUI() {
    const user = this.currentUser;
    document.getElementById("user-info").innerHTML =
      `Halo, <span>${user.nama}</span> | Section: <span>${user.section}</span> | Jabatan: <span>${this.getRoleLabel(user.role).toUpperCase()}</span>`;

    if (this.canViewReports()) {
      document.getElementById("tab-hasil").classList.remove("hidden");
      document.getElementById("executive-kpi").classList.remove("hidden");

      if (this.canExportReports()) {
        document.getElementById("btn-export").classList.remove("hidden");
      } else {
        document.getElementById("btn-export").classList.add("hidden");
      }

      if (this.isCrossSectionUser()) {
        document.getElementById("filter-section").classList.remove("hidden");
      } else {
        document.getElementById("filter-section").classList.add("hidden");
      }
    } else {
      document.getElementById("tab-hasil").classList.add("hidden");
      document.getElementById("executive-kpi").classList.add("hidden");
      document.getElementById("btn-export").classList.add("hidden");
    }

    if (this.canManageUsers()) {
      document.getElementById("tab-users").classList.remove("hidden");
      document.getElementById("tab-template").classList.remove("hidden");

      const secSelect = document.getElementById("new-section");
      const tplSecSelect = document.getElementById("tpl-section");
      if (!this.isCrossSectionUser()) {
        secSelect.value = user.section;
        secSelect.disabled = true;
        tplSecSelect.value = user.section;
      } else {
        secSelect.disabled = false;
      }
    } else {
      document.getElementById("tab-users").classList.add("hidden");
      document.getElementById("tab-template").classList.add("hidden");
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-login");
    const msg = document.getElementById("login-msg");
    btn.disabled = true;
    btn.innerText = "Memeriksa...";
    msg.innerText = "";

    try {
      const data = await callApi({
        action: "login",
        username: document.getElementById("login-user").value,
        password: document.getElementById("login-pass").value
      });

      if (data.status === "success") {
        this.saveSession(data.user);
        AppController.showApp();
      } else {
        msg.innerText = data.message;
      }
    } catch (err) {
      msg.innerText = "Gagal terhubung ke server.";
    } finally {
      btn.disabled = false;
      btn.innerText = "Masuk";
    }
  },

  async handleAddUser(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-add-user");
    btn.disabled = true;
    btn.innerText = "Menyimpan...";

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
      if (data.status === "success") {
        document.getElementById("form-add-user").reset();
        if (!this.isCrossSectionUser()) {
          document.getElementById("new-section").value = this.currentUser.section;
        }
        this.loadUsers();
      }
    } catch (err) {
      alert("Gagal menyimpan user baru.");
    } finally {
      btn.disabled = false;
      btn.innerText = "+ Simpan User Baru";
    }
  },

  async loadUsers() {
    const tbody = document.getElementById("tbody-users");
    tbody.innerHTML = `<tr><td colspan="5">Memuat daftar user...</td></tr>`;

    try {
      const data = await callApi({
        action: "getUsers",
        requesterRole: this.currentUser.role,
        requesterSection: this.currentUser.section
      });

      if (data.status === "success") {
        tbody.innerHTML = data.users.map(u => `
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
      tbody.innerHTML = `<tr><td colspan="5" class="danger-note">Gagal memuat user.</td></tr>`;
    }
  },

  async deleteUser(targetUsername) {
    if (!confirm(`Yakin ingin menghapus akun "${targetUsername}"?`)) return;
    try {
      const data = await callApi({
        action: "deleteUser",
        requesterRole: this.currentUser.role,
        requesterSection: this.currentUser.section,
        targetUsername
      });
      alert(data.message);
      if (data.status === "success") this.loadUsers();
    } catch (err) {
      alert("Gagal menghapus user.");
    }
  },
  
  canSwitchSpvJrLevel() {
    if (!this.currentUser) return false;
    const role = String(this.currentUser.role).trim();
    return role === "supervisor" || role === "junior_supervisor";
  },

  getEffectiveReportRole() {
    if (!this.currentUser) return "rank_and_file";
    const defaultRole = String(this.currentUser.role).trim();
    const levelEl = document.getElementById("inp-level-laporan");
    if (this.canSwitchSpvJrLevel() && levelEl && levelEl.value) {
      return String(levelEl.value).trim();
    }
    return defaultRole;
  },  
};
