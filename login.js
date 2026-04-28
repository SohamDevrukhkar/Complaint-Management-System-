import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL      = "https://nzfkpippnwxkoyclwepa.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56ZmtwaXBwbnd4a295Y2x3ZXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MTgyNzgsImV4cCI6MjA5MTM5NDI3OH0.keQxDjxMs5RS09p6mcIavFVS98NW4RybkuL8Vh84Igs";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── If already logged in, redirect appropriately ──────────
const { data: { session } } = await supabase.auth.getSession();
if (session) { await redirect(session.user.email); }

// ── Helper ─────────────────────────────────────────────────
async function redirect(email) {
  if (email === "admin@gmail.com") {
    window.location.href = "admin.html"; return;
  }
  // Check if this user is a staff member
  const { data: staffCheck } = await supabase
    .from("staff_profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  window.location.href = staffCheck ? "staff.html" : "index.html";
}

function showError(msg) {
  let el = document.getElementById("authError");
  if (!el) {
    el = document.createElement("p");
    el.id = "authError";
    el.style.cssText =
      "color:#ef4444;margin:10px 0 0;font-size:14px;font-weight:600;text-align:center;";
    document.querySelector(".form-actions").before(el);
  }
  el.textContent = msg;
}

// ── Sign in ────────────────────────────────────────────────
document.getElementById("submit").addEventListener("click", async (e) => {
  e.preventDefault();

  const email    = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const btn      = e.currentTarget;

  if (!email || !password) { showError("Please fill in all fields."); return; }

  btn.textContent = "Signing in…";
  btn.disabled    = true;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    showError(error.message);
    btn.textContent = "Sign in";
    btn.disabled    = false;
    return;
  }

  await redirect(data.user.email);
});