const AuthModule = {
  currentUser: null,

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

  canViewReports() {
    return this.currentUser && (this.currentUser.role === "supervisor" || this.currentUser.role === "executive");
  },

  canManageUsers() {
    return this.currentUser && (
      this.currentUser.role === "executive" ||
      this.currentUser.section === "Admin" ||
      this.currentUser.section === "ALL"
    );
  },

  isCrossSectionUser() {
    return this.currentUser && (this.currentUser.section === "Admin" || this.currentUser.section === "ALL");
  },

  getActiveSection() {
    if (!this.currentUser) return "Admin";
    return this.currentUser.section === "ALL" ? "Admin" : this.currentUser.section;
  },

  applyPermissionsToUI() {
    const user = this.currentUser;
    document.getElementById("user-info").innerHTML =
      `Halo, <span>${user.nama}</span> | Section: <span>${user.section}</span> | Jabatan: <span>${user.role.toUpperCase()}</span>`;

    if (this.canViewReports()) {
      document.getElementById("tab-hasil").classList.remove("hidden");

      if (user.role === "executive") {
        document.getElementById("executive-kpi").classList.remove("hidden");
        document.getElementById("btn-export").classList.remove("hidden");
      }

      if (this.isCrossSectionUser()) {
        document.getElementById("filter-section").classList.remove("hidden");
      }
    }

    if (this.canManageUsers()) {
      document.getElementById("tab-users").classList.remove("hidden");
      const secSelect = document.getElementById("new-section");
      if (!this.isCrossSectionUser()) {
        secSelect.value = user.section;
        secSelect.disabled = true;
      } else {
        secSelect.disabled = false;
      }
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
            <td>${u.role}</td>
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
  }
};
