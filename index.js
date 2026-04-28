import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL      = "https://nzfkpippnwxkoyclwepa.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56ZmtwaXBwbnd4a295Y2x3ZXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MTgyNzgsImV4cCI6MjA5MTM5NDI3OH0.keQxDjxMs5RS09p6mcIavFVS98NW4RybkuL8Vh84Igs";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Auth guard ─────────────────────────────────────────────
const { data: { session } } = await supabase.auth.getSession();
if (!session) { window.location.href = "login.html"; }

const currentUser = session.user;

// ── Profile ────────────────────────────────────────────────
const avatarBtn    = document.getElementById("avatarBtn");
const profileEmail = document.getElementById("profileEmail");
const logoutBtn    = document.getElementById("logoutBtn");

profileEmail.textContent = currentUser.email;
avatarBtn.textContent    = currentUser.email[0].toUpperCase();

logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "login.html";
});

// ── DOM refs ───────────────────────────────────────────────
const form           = document.getElementById("complaintForm");
const formTitle      = document.getElementById("formTitle");
const subjectInput   = document.getElementById("subject");
const descInput      = document.getElementById("description");
const priorityInput  = document.getElementById("priority");
const fileInput      = document.getElementById("attachment");
const fileLabel      = document.getElementById("fileLabel");
const complaintsBody = document.getElementById("complaintsBody");

let editId = null;

// ── Format timestamp helper ────────────────────────────────
function fmtTime(ts) {
  if (!ts) return `<span style="color:#3a4f78;font-size:11px;">—</span>`;
  const d = new Date(ts);
  const date = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `<span class="ts-cell">${date}<br><span class="ts-time">${time}</span></span>`;
}

// ── File label update ──────────────────────────────────────
fileInput.addEventListener("change", () => {
  fileLabel.textContent = fileInput.files[0]
    ? fileInput.files[0].name
    : "Attach file (PDF / Image)";
});

// ── Upload file to Supabase Storage ───────────────────────
async function uploadAttachment(file) {
  const ext  = file.name.split(".").pop();
  const path = `${currentUser.id}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("complaint-attachments")
    .upload(path, file, { upsert: false });
  if (error) { console.error("Upload error:", error); return null; }
  const { data } = supabase.storage.from("complaint-attachments").getPublicUrl(path);
  return { name: file.name, url: data.publicUrl };
}

// ── Render ─────────────────────────────────────────────────
function renderComplaints(complaints) {
  complaintsBody.innerHTML = "";

  if (!complaints.length) {
    complaintsBody.innerHTML =
      `<tr><td colspan="10" style="color:#7a90bb;">No complaints yet. Add your first one above.</td></tr>`;
    return;
  }

  complaints.forEach((c) => {
    const row = document.createElement("tr");

    const statusClass =
      c.status === "Open"        ? "open" :
      c.status === "In Progress" ? "progress" : "resolved";

    let attachList = c.attachments || [];
    if (typeof attachList === "string") {
      try { attachList = JSON.parse(attachList); } catch { attachList = []; }
    }
    const attachCell = attachList.length
      ? attachList.map(a =>
          `<a class="attach-link" href="${a.url}" target="_blank" rel="noopener">📎 ${a.name}</a>`
        ).join("<br>")
      : `<span style="color:#3a4f78;font-size:12px;">—</span>`;

    const assignedChip = c.assigned_to
      ? `<span class="assigned-chip">${c.assigned_to}</span>`
      : `<span style="color:#3a4f78;font-size:12px;">—</span>`;

    row.innerHTML = `
      <td style="font-size:12px;color:#7a90bb;">${c.id.slice(0, 8)}…</td>
      <td style="font-weight:600;">${c.subject}</td>
      <td><span class="badge ${c.priority.toLowerCase()}">${c.priority}</span></td>
      <td class="${statusClass}">${c.status}</td>
      <td>${assignedChip}</td>
      <td>${attachCell}</td>
      <td>${fmtTime(c.created_at)}</td>
      <td>${fmtTime(c.progress_at)}</td>
      <td>${fmtTime(c.resolved_at)}</td>
      <td>
        <div class="actions">
          <button class="small-btn edit"   onclick="editComplaint('${c.id}')">Edit</button>
          <button class="small-btn delete" onclick="deleteComplaint('${c.id}')">Delete</button>
        </div>
      </td>
    `;
    complaintsBody.appendChild(row);
  });
}

// ── Load complaints ────────────────────────────────────────
async function loadComplaints() {
  const { data, error } = await supabase
    .from("complaints")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });
  if (error) { console.error(error); return; }
  renderComplaints(data);
}

// ── Submit ─────────────────────────────────────────────────
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const submitBtn = form.querySelector(".btn");
  submitBtn.textContent = "Saving…";
  submitBtn.disabled    = true;

  const payload = {
    subject:     subjectInput.value.trim(),
    description: descInput.value.trim(),
    priority:    priorityInput.value,
    status:      "Open",
  };

  if (!payload.subject || !payload.description || !payload.priority) {
    submitBtn.textContent = "Save Complaint";
    submitBtn.disabled    = false;
    return;
  }

  if (fileInput.files[0]) {
    const uploaded = await uploadAttachment(fileInput.files[0]);
    if (uploaded) payload.attachments = [uploaded];
  }

  if (editId) {
    if (!fileInput.files[0]) delete payload.attachments;
    const { error } = await supabase
      .from("complaints").update(payload)
      .eq("id", editId).eq("user_id", currentUser.id);
    if (error) { alert(error.message); submitBtn.textContent = "Save Complaint"; submitBtn.disabled = false; return; }
    editId = null;
    formTitle.textContent = "Add Complaint";
  } else {
    const { error } = await supabase
      .from("complaints")
      .insert({ ...payload, user_id: currentUser.id, user_email: currentUser.email });
    if (error) { alert(error.message); submitBtn.textContent = "Save Complaint"; submitBtn.disabled = false; return; }
  }

  form.reset();
  fileLabel.textContent = "Attach file (PDF / Image)";
  submitBtn.textContent = "Save Complaint";
  submitBtn.disabled    = false;
  await loadComplaints();
});

// ── Edit ───────────────────────────────────────────────────
window.editComplaint = async function (id) {
  const { data, error } = await supabase
    .from("complaints").select("*").eq("id", id).single();
  if (error || !data) return;
  editId                = id;
  formTitle.textContent = "Edit Complaint";
  subjectInput.value    = data.subject;
  descInput.value       = data.description;
  priorityInput.value   = data.priority;
  fileLabel.textContent = "Attach file (PDF / Image)";
  window.scrollTo({ top: 0, behavior: "smooth" });
};

// ── Delete ─────────────────────────────────────────────────
window.deleteComplaint = async function (id) {
  if (!confirm("Delete this complaint?")) return;
  const { error } = await supabase
    .from("complaints").delete()
    .eq("id", id).eq("user_id", currentUser.id);
  if (error) { alert(error.message); return; }
  if (editId === id) { editId = null; form.reset(); formTitle.textContent = "Add Complaint"; }
  await loadComplaints();
};

// ── Init ───────────────────────────────────────────────────
await loadComplaints();