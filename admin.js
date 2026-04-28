import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL      = "https://nzfkpippnwxkoyclwepa.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56ZmtwaXBwbnd4a295Y2x3ZXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MTgyNzgsImV4cCI6MjA5MTM5NDI3OH0.keQxDjxMs5RS09p6mcIavFVS98NW4RybkuL8Vh84Igs";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Auth guard ─────────────────────────────────────────────
const { data: { session } } = await supabase.auth.getSession();
if (!session) { window.location.href = "login.html"; }
if (session.user.email !== "admin@gmail.com") {
  alert("Access denied. Admins only.");
  window.location.href = "login.html";
}

document.getElementById("profileEmail").textContent = session.user.email;
document.getElementById("avatarBtn").textContent    = session.user.email[0].toUpperCase();
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "login.html";
});

// ── DOM refs ───────────────────────────────────────────────
const complaintsTable = document.getElementById("complaintsTable");
const usersTable      = document.getElementById("usersTable");
const userForm        = document.getElementById("userForm");
const newUserName     = document.getElementById("newUserName");
const newUserEmail    = document.getElementById("newUserEmail");

const totalEl    = document.getElementById("totalComplaints");
const pendingEl  = document.getElementById("pendingComplaints");
const resolvedEl = document.getElementById("resolvedComplaints");
const usersEl    = document.getElementById("activeUsers");

const chartOpen     = document.getElementById("chartOpen");
const chartProgress = document.getElementById("chartProgress");
const chartResolved = document.getElementById("chartResolved");
const chartHigh     = document.getElementById("chartHigh");
const chartMedium   = document.getElementById("chartMedium");
const chartLow      = document.getElementById("chartLow");
const countOpen     = document.getElementById("countOpen");
const countProgress = document.getElementById("countProgress");
const countResolved = document.getElementById("countResolved");
const countHigh     = document.getElementById("countHigh");
const countMedium   = document.getElementById("countMedium");
const countLow      = document.getElementById("countLow");

// ── Modal refs ─────────────────────────────────────────────
const detailModal = document.getElementById("detailModal");
const modalBody   = document.getElementById("modalBody");
const modalTitle  = document.getElementById("modalTitle");
const modalClose  = document.getElementById("modalClose");

modalClose.addEventListener("click", () => { detailModal.style.display = "none"; });
detailModal.addEventListener("click", (e) => {
  if (e.target === detailModal) detailModal.style.display = "none";
});

// ── Format timestamp ───────────────────────────────────────
function fmtTime(ts) {
  if (!ts) return `<span style="color:#3a4f78;">—</span>`;
  const d = new Date(ts);
  const date = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `<span class="ts-cell">${date}<br><span class="ts-time">${time}</span></span>`;
}

// ── Staff list ─────────────────────────────────────────────
let staffList = [];

async function loadStaff() {
  const { data, error } = await supabase
    .from("staff_profiles").select("*").order("created_at", { ascending: true });
  if (error) { console.error(error); return; }
  staffList = data || [];
  renderStaff();
}

// ── Stats ──────────────────────────────────────────────────
function updateStats(complaints) {
  totalEl.textContent    = complaints.length;
  pendingEl.textContent  = complaints.filter(c => c.status === "Open" || c.status === "In Progress").length;
  resolvedEl.textContent = complaints.filter(c => c.status === "Resolved").length;
  usersEl.textContent    = new Set(complaints.map(c => c.user_id)).size;
}

// ── Chart ──────────────────────────────────────────────────
function renderStatusChart(complaints) {
  const total  = complaints.length || 1;
  const open   = complaints.filter(c => c.status === "Open").length;
  const prog   = complaints.filter(c => c.status === "In Progress").length;
  const res    = complaints.filter(c => c.status === "Resolved").length;
  const high   = complaints.filter(c => c.priority === "High").length;
  const medium = complaints.filter(c => c.priority === "Medium").length;
  const low    = complaints.filter(c => c.priority === "Low").length;

  setTimeout(() => {
    chartOpen.style.width     = `${Math.max((open   / total) * 100, open   ? 3 : 0)}%`;
    chartProgress.style.width = `${Math.max((prog   / total) * 100, prog   ? 3 : 0)}%`;
    chartResolved.style.width = `${Math.max((res    / total) * 100, res    ? 3 : 0)}%`;
    chartHigh.style.width     = `${Math.max((high   / total) * 100, high   ? 3 : 0)}%`;
    chartMedium.style.width   = `${Math.max((medium / total) * 100, medium ? 3 : 0)}%`;
    chartLow.style.width      = `${Math.max((low    / total) * 100, low    ? 3 : 0)}%`;

    chartOpen.textContent     = open;   countOpen.textContent     = open;
    chartProgress.textContent = prog;   countProgress.textContent = prog;
    chartResolved.textContent = res;    countResolved.textContent = res;
    chartHigh.textContent     = high;   countHigh.textContent     = high;
    chartMedium.textContent   = medium; countMedium.textContent   = medium;
    chartLow.textContent      = low;    countLow.textContent      = low;
  }, 120);
}

// ── View modal ─────────────────────────────────────────────
window.viewComplaint = function (c) {
  let attachList = c.attachments || [];
  if (typeof attachList === "string") {
    try { attachList = JSON.parse(attachList); } catch { attachList = []; }
  }
  const attachHTML = attachList.length
    ? attachList.map(a => `<a class="attach-link" href="${a.url}" target="_blank" rel="noopener">📎 ${a.name}</a>`).join(" ")
    : "—";

  const statusClass =
    c.status === "Open"        ? "status-open" :
    c.status === "In Progress" ? "status-progress" : "status-resolved";

  modalTitle.textContent = `Complaint: ${c.subject}`;
  modalBody.innerHTML = `
    <div class="modal-meta-grid">
      <div class="modal-meta-item">
        <span class="modal-label">ID</span>
        <span class="modal-val" style="font-size:12px;color:#7a90bb;">${c.id}</span>
      </div>
      <div class="modal-meta-item">
        <span class="modal-label">User</span>
        <span class="modal-val" style="color:#25c8ed;">${c.user_email || "—"}</span>
      </div>
      <div class="modal-meta-item">
        <span class="modal-label">Priority</span>
        <span class="badge ${c.priority.toLowerCase()}">${c.priority}</span>
      </div>
      <div class="modal-meta-item">
        <span class="modal-label">Status</span>
        <span class="${statusClass}">${c.status}</span>
      </div>
      <div class="modal-meta-item">
        <span class="modal-label">Assigned To</span>
        <span class="modal-val">${c.assigned_to || "—"}</span>
      </div>
      <div class="modal-meta-item">
        <span class="modal-label">Attachment</span>
        <span class="modal-val">${attachHTML}</span>
      </div>
    </div>

    <div class="modal-section">
      <span class="modal-label">Description</span>
      <p class="modal-desc">${c.description || "—"}</p>
    </div>

    <div class="modal-section">
      <span class="modal-label">Timeline</span>
      <div class="timeline">
        <div class="tl-step ${c.created_at ? 'tl-done' : 'tl-pending'}">
          <div class="tl-dot"></div>
          <div class="tl-content">
            <span class="tl-label">📅 Submitted / Opened</span>
            <span class="tl-time">${c.created_at ? new Date(c.created_at).toLocaleString("en-IN") : "Not yet"}</span>
          </div>
        </div>
        <div class="tl-step ${c.progress_at ? 'tl-done' : 'tl-pending'}">
          <div class="tl-dot"></div>
          <div class="tl-content">
            <span class="tl-label">⏳ In Progress</span>
            <span class="tl-time">${c.progress_at ? new Date(c.progress_at).toLocaleString("en-IN") : "Not yet"}</span>
          </div>
        </div>
        <div class="tl-step ${c.resolved_at ? 'tl-done' : 'tl-pending'}">
          <div class="tl-dot"></div>
          <div class="tl-content">
            <span class="tl-label">✅ Resolved</span>
            <span class="tl-time">${c.resolved_at ? new Date(c.resolved_at).toLocaleString("en-IN") : "Not yet"}</span>
          </div>
        </div>
      </div>
    </div>
  `;
  detailModal.style.display = "flex";
};

// ── Render complaints ──────────────────────────────────────
function renderComplaints(complaints) {
  complaintsTable.innerHTML = "";
  if (!complaints.length) {
    complaintsTable.innerHTML =
      `<tr><td colspan="11" style="color:#7a90bb;">No complaints in the system yet.</td></tr>`;
    return;
  }

  complaints.forEach((c) => {
    const statusClass =
      c.status === "Open"        ? "status-open" :
      c.status === "In Progress" ? "status-progress" : "status-resolved";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td style="font-size:12px;color:#7a90bb;" title="${c.id}">${c.id.slice(0,8)}…</td>
      <td style="font-size:13px;color:#25c8ed;">${c.user_email || "—"}</td>
      <td style="font-weight:600;">${c.subject}</td>
      <td><span class="badge ${c.priority.toLowerCase()}">${c.priority}</span></td>
      <td class="${statusClass}">${c.status}</td>
      <td>${fmtTime(c.created_at)}</td>
      <td>${fmtTime(c.progress_at)}</td>
      <td>${fmtTime(c.resolved_at)}</td>
      <td>
        <select onchange="assignComplaint('${c.id}', this.value)">
          <option value="">— Assign —</option>
          ${staffList.map(s => `
            <option value="${s.email}" ${c.assigned_to === s.email ? "selected" : ""}>${s.name || s.email}</option>
          `).join("")}
        </select>
      </td>
      <td>
        <select onchange="changeStatus('${c.id}', this.value)">
          <option value="Open"        ${c.status === "Open"        ? "selected" : ""}>Open</option>
          <option value="In Progress" ${c.status === "In Progress" ? "selected" : ""}>In Progress</option>
          <option value="Resolved"    ${c.status === "Resolved"    ? "selected" : ""}>Resolved</option>
        </select>
      </td>
      <td>
        <div class="actions">
          <button class="small-btn view-btn" onclick='viewComplaint(${JSON.stringify(c).replace(/'/g, "&#39;")})'>View</button>
          <button class="small-btn delete"   onclick="deleteComplaint('${c.id}')">Delete</button>
        </div>
      </td>
    `;
    complaintsTable.appendChild(row);
  });
}

// ── Render staff ───────────────────────────────────────────
function renderStaff() {
  usersTable.innerHTML = "";
  if (!staffList.length) {
    usersTable.innerHTML = `<tr><td colspan="4" style="color:#7a90bb;">No staff members added yet.</td></tr>`;
    return;
  }
  staffList.forEach((s) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${s.name || "—"}</td>
      <td style="color:#25c8ed;font-size:13px;">${s.email}</td>
      <td>Staff</td>
      <td>
        <div class="actions">
          <button class="small-btn delete" onclick="deleteStaff('${s.id}')">Delete</button>
        </div>
      </td>
    `;
    usersTable.appendChild(row);
  });
}

// ── Load complaints ────────────────────────────────────────
async function loadComplaints() {
  const { data, error } = await supabase
    .from("complaints").select("*").order("created_at", { ascending: false });
  if (error) { console.error(error); return; }
  renderComplaints(data);
  updateStats(data);
  renderStatusChart(data);
}

// ── Assign ─────────────────────────────────────────────────
window.assignComplaint = async function (id, assignedTo) {
  const { error } = await supabase
    .from("complaints").update({ assigned_to: assignedTo }).eq("id", id);
  if (error) alert(error.message);
};

// ── Change status + write timestamp ───────────────────────
window.changeStatus = async function (id, status) {
  const now = new Date().toISOString();
  const update = { status, completed: status === "Resolved" };

  if (status === "Open")        update.created_at       = now;
  if (status === "In Progress") update.progress_at  = now;
  if (status === "Resolved")    update.resolved_at     = now;

  const { error } = await supabase.from("complaints").update(update).eq("id", id);
  if (error) { alert(error.message); return; }
  await loadComplaints();
};

// ── Delete complaint ───────────────────────────────────────
window.deleteComplaint = async function (id) {
  if (!confirm("Permanently delete this complaint?")) return;
  const { error } = await supabase.from("complaints").delete().eq("id", id);
  if (error) { alert(error.message); return; }
  await loadComplaints();
};

// ── Delete staff ───────────────────────────────────────────
window.deleteStaff = async function (id) {
  if (!confirm("Remove this staff member?")) return;
  const { error } = await supabase.from("staff_profiles").delete().eq("id", id);
  if (error) { alert(error.message); return; }
  await loadStaff();
  await loadComplaints();
};

// ── Add staff ──────────────────────────────────────────────
userForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name  = newUserName.value.trim();
  const email = newUserEmail.value.trim();
  if (!name || !email) return;
  const { error } = await supabase.from("staff_profiles").insert({ name, full_name: name, email });
  if (error) { alert(error.message); return; }
  await loadStaff();
  await loadComplaints();
  userForm.reset();
});

// ── Init ───────────────────────────────────────────────────
await loadStaff();
await loadComplaints();