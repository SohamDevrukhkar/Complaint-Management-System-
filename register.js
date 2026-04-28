import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL      = "https://nzfkpippnwxkoyclwepa.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56ZmtwaXBwbnd4a295Y2x3ZXBhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MTgyNzgsImV4cCI6MjA5MTM5NDI3OH0.keQxDjxMs5RS09p6mcIavFVS98NW4RybkuL8Vh84Igs";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Skip register if already logged in ────────────────────
const { data: { session } } = await supabase.auth.getSession();
if (session) {
  const email = session.user.email;
  if (email === "admin@gmail.com") { window.location.href = "admin.html"; }
  else {
    const { data: staffCheck } = await supabase.from("staff_profiles").select("id").eq("email", email).maybeSingle();
    window.location.href = staffCheck ? "staff.html" : "index.html";
  }
}

function showMessage(msg, isError = true) {
  let el = document.getElementById("authMsg");
  if (!el) {
    el = document.createElement("p");
    el.id = "authMsg";
    el.style.cssText = "margin:10px 0 0;font-size:14px;font-weight:600;text-align:center;";
    document.querySelector(".form-actions").before(el);
  }
  el.style.color = isError ? "#ef4444" : "#10b981";
  el.textContent = msg;
}

// ── Register ───────────────────────────────────────────────
document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const fullName       = document.getElementById("fullName").value.trim();
  const email          = document.getElementById("email").value.trim();
  const password       = document.getElementById("password").value;
  const confirmPassword= document.getElementById("confirmPassword").value;
  const btn            = document.getElementById("submit");

  if (!fullName || !email || !password || !confirmPassword) {
    showMessage("Please fill in all fields."); return;
  }
  if (password !== confirmPassword) {
    showMessage("Passwords do not match."); return;
  }
  if (password.length < 6) {
    showMessage("Password must be at least 6 characters."); return;
  }

  btn.textContent = "Creating account…";
  btn.disabled    = true;

  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    showMessage(error.message);
    btn.textContent = "Create account";
    btn.disabled    = false;
    return;
  }

  // Insert into profiles table with full name
  if (data.user) {
    await supabase.from("profiles").upsert({
      id: data.user.id,
      name: fullName,
      email: email
    });
  }

  if (data.session) {
    const userEmail = data.session.user.email;
    if (userEmail === "admin@gmail.com") { window.location.href = "admin.html"; return; }
    const { data: staffCheck } = await supabase.from("staff_profiles").select("id").eq("email", userEmail).maybeSingle();
    window.location.href = staffCheck ? "staff.html" : "index.html";
  } else {
    showMessage("✅ Account created! Please check your inbox to confirm your email, then sign in.", false);
    btn.textContent = "Create account";
    btn.disabled    = false;
    setTimeout(() => { window.location.href = "login.html"; }, 3000);
  }
});