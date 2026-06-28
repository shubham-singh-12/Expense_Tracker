// ================================= If user has already an account, then username & password is fetch from LocalStorage ==================================
if (localStorage.getItem("ft_session") === "true")
  location.href = "./dashboard/dashboard.html";

// ==================================================== Check if username & password is correct or not ====================================================
function doLogin() {
  const userName = document.getElementById("uname").value.trim();
  const userPass = document.getElementById("upass").value.trim();
  const eb = document.getElementById("errBox");

  // ==================================================== If username or password input field is empty ====================================================
  if (!userName || !userPass) {
    alert("Please enter username and password.");
    return;
  }
  const users = JSON.parse(localStorage.getItem("ft_users") || "[]");
  const found = users.find((x) => x.username === userName && x.password === userPass);

  // ======================================================= If either username/ password is wrong ========================================================
  if (!found) {
    alert("Invalid username or password");
    return;
  }
  localStorage.setItem("ft_session", "true");
  localStorage.setItem("ft_current_user", userName);
  location.href = "index.html";
}

// ============================================== After enter username & password, press ENTER key to login ==============================================
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") doLogin();
});
