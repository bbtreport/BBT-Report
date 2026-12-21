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

  canValidateReport(report) {
    if (!this.currentUser || !report) return false;

    const myRole = String(this.currentUser.role || "").trim();
    const mySection = String(this.currentUser.section || "").trim();
    const targetRole = String(report.pelaporRole || "rank_and_file").trim();
    const targetSection = String(report.section || "").trim();

    const sameSection = (mySection === "ALL" || mySection === "Admin" || mySection === targetSection);

    if (myRole === "manager") {
      return targetRole === "executive" || targetRole === "supervisor" || targetRole === "junior_supervisor";
    }

    if (myRole === "executive") {
      return sameSection && (targetRole === "supervisor" || targetRole === "junior_supervisor" || targetRole === "rank_and_file");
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
    const userInfoEl = document.getElementById("user-info");
    if (userInfoEl) {
      userInfoEl.innerHTML =
        `Halo, <span>${user.nama}</span> | Section: <span>${user.section}</span> | Jabatan: <span>${this.getRoleLabel(user.role).toUpperCase()}</span>`;
    }

    const tabHasil = document.getElementById("tab-hasil");
    const execKpi = document.getElementById("executive-kpi");
    const btnExport = document.getElementById("btn-export");
    const filterSection = document.getElementById("filter-section");

    if (this.canViewReports()) {
      if (tabHasil) tabHasil.classList.remove("hidden");
      if (execKpi) execKpi.classList.remove("hidden");

      if (btnExport) {
        btnExport.classList.toggle("hidden", !this.canExportReports());
      }

      if (filterSection) {
        filterSection.classList.toggle("hidden", !this.isCrossSectionUser());
      }
    } else {
      if (tabHasil) tabHasil.classList.add("hidden");
      if (execKpi) execKpi.classList.add("hidden");
      if (btnExport) btnExport.classList.add("hidden");
    }

    const tabUsers = document.getElementById("tab-users");
    const tabTemplate = document.getElementById("tab-template");

    if (this.canManageUsers()) {
      if (tabUsers) tabUsers.classList.remove("hidden");
      if (tabTemplate) tabTemplate.classList.remove("hidden");

      const secSelect = document.getElementById("new-section");
      const tplSecSelect = document.getElementById("tpl-section");
      const tplFilterSecSelect = document.getElementById("tpl-filter-section");

      if (!this.isCrossSectionUser()) {
        if (secSelect) {
          secSelect.value = user.section;
          secSelect.disabled = true;
        }
        if (tplSecSelect) {
          tplSecSelect.value = user.section;
          tplSecSelect.disabled = true;
        }
        if (tplFilterSecSelect) {
          tplFilterSecSelect.value = user.section;
          tplFilterSecSelect.disabled = true;
        }
      } else {
        if (secSelect) secSelect.disabled = false;
        if (tplSecSelect) tplSecSelect.disabled = false;
        if (tplFilterSecSelect) tplFilterSecSelect.disabled = false;
      }
    } else {
      if (tabUsers) tabUsers.classList.add("hidden");
      if (tabTemplate) tabTemplate.classList.add("hidden");
    }
  },

async handleLogin(e) {
  if (e && typeof e.preventDefault === "function") e.preventDefault();

  const userEl = document.getElementById("login-username") || document.getElementById("username");
  const passEl = document.getElementById("login-password") || document.getElementById("password");
  const errEl  = document.getElementById("login-error");

  const showErr = (msg) => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
    } else {
      alert(msg);
    }
  };

  if (errEl) {
    errEl.textContent = "";
    errEl.classList.add("hidden");
  }

  const username = String(userEl?.value || "").trim();
  const password = String(passEl?.value || "").trim();

  if (!username || !password) {
    showErr("Username dan password wajib diisi.");
    return;
  }

  try {
    const res = await callApi({ action: "login", username, password });
    if (!res || res.status !== "success" || !res.user) {
      showErr(res?.message || "Username atau password salah!");
      return;
    }

    this.currentUser = res.user;
    if (typeof this.saveSession === "function") this.saveSession(res.user);
    if (typeof AppController !== "undefined" && typeof AppController.showApp === "function") {
      AppController.showApp();
    }
  } catch (err) {
    showErr("Gagal menghubungi server login. Cek koneksi atau deployment.");
  }
},


  async handleAddUser(e) {
    e.preventDefault();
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
        if (!this.isCrossSectionUser()) {
          document.getElementById("new-section").value = this.currentUser.section;
        }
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
    if (tbody) tbody.innerHTML = `<tr><td colspan="5">Memuat daftar user...</td></tr>`;

    try {
      const data = await callApi({
        action: "getUsers",
        requesterRole: this.currentUser.role,
        requesterSection: this.currentUser.section
      });

      if (data && data.status === "success" && tbody) {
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
      if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="danger-note">Gagal memuat user.</td></tr>`;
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
      if (data && data.status === "success") this.loadUsers();
    } catch (err) {
      alert("Gagal menghapus user.");
    }
  }
};
