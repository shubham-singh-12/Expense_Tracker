// ============================================================== If user has already login ===============================================================
if (localStorage.getItem("ft_session") === "true") location.href = "index.html";

function doRegister() {
  const userName = document.getElementById("uname").value.trim();
  const userPass = document.getElementById("upass").value.trim();
  const errorBox = document.getElementById("errBox");

  // =============================================== Check if username, password entered & they are correct ===============================================
  if (!userName) {
    alert(`Please enter a username.`);
    return;
  }
  if (!userPass) {
    alert(`Please enter a password.`);
    return;
  }
  if (userPass.length < 4) {
    alert(`Password must be at least 4 characters.`);
    return;
  }

  const users = JSON.parse(localStorage.getItem("ft_users") || "[]");
  if (users.find((x) => x.username === userName)) {
    alert("Username already taken. Choose another.");
    return;
  }

  // =================================================================== Save new user ===================================================================
  users.push({ username: userName, password: userPass });
  localStorage.setItem("ft_users", JSON.stringify(users));

  // ================================================ Also initialise empty transaction data for this user ================================================
  if (!localStorage.getItem("ft_txns_" + userName)) {
    localStorage.setItem("ft_txns_" + userName, JSON.stringify([]));
  }
  if (!localStorage.getItem("ft_prefs_" + userName)) {
    localStorage.setItem(
      "ft_prefs_" + userName,
      JSON.stringify({ currency: "INR", darkMode: false, name: userName }),
    );
  }

  errorBox.classList.remove("show");

  // ========================================================= After alert then redirect to login =========================================================
  alert("Registration successful! You can now log in.");
  location.href = "../index.html";
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") doRegister();
});
