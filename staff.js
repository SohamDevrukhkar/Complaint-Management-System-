import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL      = "https://nzfkpippnwxkoyclwepa.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56ZmtwaXBwbnd4a295Y2x3ZXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MTgyNzgsImV4cCI6MjA5MTM5NDI3OH0.keQxDjxMs5RS09p6mcIavFVS98NW4RybkuL8Vh84Igs";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Auth guard ─────────────────────────────────────────────
const { data: { session } } = await supabase.auth.getSession();
if (!session) { window.location.href = "login.html"; }

const staffEmail = session.user.email;

const { data: staffProfile } = await supabase
  .from("staff_profiles").select("*").eq("email", staffEmail).maybeSingle();
if (!staffProfile) {
  alert("Access denied. Staff only.");
  window.location.href = "login.html";
}

document.getElementById("profileEmail").textContent = staffEmail;
document.getElementById("avatarBtn").textContent    = staffEmail[0].toUpperCase();
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "login.html";
});

// ── DOM refs ───────────────────────────────────────────────
const complaintsTable = document.getElementById("complaintsTable");
const totalEl         = document.getElementById("totalAssigned");
const openEl          = document.getElementById("countOpen");
const progressEl      = document.getElementById("countProgress");
const resolvedEl      = document.getElementById("countResolved");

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

// ── Render ─────────────────────────────────────────────────
function renderComplaints(complaints) {
  complaintsTable.innerHTML = "";

  if (!complaints.length) {
    complaintsTable.innerHTML =
      `<tr><td colspan="10" style="color:#7a90bb;">No complaints assigned to you yet.</td></tr>`;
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
        <select onchange="updateStatus('${c.id}', this.value)">
          <option value="Open"        ${c.status === "Open"        ? "selected" : ""}>Open</option>
          <option value="In Progress" ${c.status === "In Progress" ? "selected" : ""}>In Progress</option>
          <option value="Resolved"    ${c.status === "Resolved"    ? "selected" : ""}>Resolved</option>
        </select>
      </td>
      <td>
        <div class="actions">
          <button class="small-btn view-btn" onclick='viewComplaint(${JSON.stringify(c).replace(/'/g, "&#39;")})'>View</button>
        </div>
      </td>
    `;
    complaintsTable.appendChild(row);
  });
}

// ── Stats ──────────────────────────────────────────────────
function updateStats(complaints) {
  totalEl.textContent    = complaints.length;
  openEl.textContent     = complaints.filter(c => c.status === "Open").length;
  progressEl.textContent = complaints.filter(c => c.status === "In Progress").length;
  resolvedEl.textContent = complaints.filter(c => c.status === "Resolved").length;
}

// ── Load ───────────────────────────────────────────────────
async function loadComplaints() {
  const { data, error } = await supabase
    .from("complaints").select("*")
    .eq("assigned_to", staffEmail)
    .order("created_at", { ascending: false });
  if (error) { console.error(error); return; }
  renderComplaints(data);
  updateStats(data);
}

// ── Update status + write timestamp ───────────────────────
window.updateStatus = async function (id, status) {
  const now = new Date().toISOString();
  const update = { status, completed: status === "Resolved" };

  if (status === "In Progress") update.progress_at = now;
  if (status === "Resolved")    update.resolved_at    = now;

  const { error } = await supabase
    .from("complaints").update(update)
    .eq("id", id).eq("assigned_to", staffEmail);
  if (error) { alert(error.message); return; }
  await loadComplaints();
};

// ── Init ───────────────────────────────────────────────────
await loadComplaints();