bbtreport
BBT-Report
Repository navigation
Code
Issues
Pull requests
Actions
Projects
Wiki
Security and quality
Insights
Settings
Files
Go to file
t
T
auth.js
config.js
index.html
laporan.js
main.js
style.css
BBT-Report
/
auth.js
in
main

Edit

Preview
Indent mode

Spaces
Indent size

2
Line wrap mode

No wrap
Editing auth.js file contents
1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
21
22
23
24
25
26
27
28
29
30
31
32
33
34
35
36
37
38
39
40
41
42
43
44
45
46
47
48
49
50
51
52
53
54
55
56
57
58
59
60
61
62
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

Use Control + Shift + m to toggle the tab key moving focus. Alternatively, use esc then tab to move to the next interactive element on the page.
