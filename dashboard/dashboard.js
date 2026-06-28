"use strict";

// ====================================================================== AUTH GUARD ======================================================================
(function () {
  if (localStorage.getItem("ft_session") !== "true") {
    location.href = "login.html";
  }
})();

// ======================================================================= CURRENCY =======================================================================
const CURRENCIES = { USD: "$", EUR: "€", GBP: "£", INR: "₹", JPY: "¥" };

// ============================================================== SELECT DIFFERENT VARIABLES ==============================================================
let currentUser = localStorage.getItem("ft_current_user") || "User";
let transactions = [];
let prefs = { currency: "USD", darkMode: false, name: currentUser };
let activeFilter = "all";
let selectedType = "income";
let chartInst = null;

// =========================================================== STORAGE HELPERS (per-user keys) ============================================================
function txKey() {
  return "ft_txns_" + currentUser;
}
function prefKey() {
  return "ft_prefs_" + currentUser;
}

function loadAll() {
  try {
    transactions = JSON.parse(localStorage.getItem(txKey())) || [];
  } catch {
    transactions = [];
  }
  try {
    prefs = JSON.parse(localStorage.getItem(prefKey())) || {
      currency: "USD",
      darkMode: false,
      name: currentUser,
    };
  } catch {
    prefs = { currency: "USD", darkMode: false, name: currentUser };
  }
}
function saveTx() {
  localStorage.setItem(txKey(), JSON.stringify(transactions));
}
function savePrefs() {
  localStorage.setItem(prefKey(), JSON.stringify(prefs));
}

// ======================================================================== FORMAT ========================================================================
function fmt(n) {
  const sym = CURRENCIES[prefs.currency] || "$";
  return sym + parseFloat(n).toFixed(2);
}
function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ========================================================================= INIT =========================================================================
window.addEventListener("DOMContentLoaded", () => {
  loadAll();
  applyDarkMode(prefs.darkMode, false);
  updateTopbar();
  syncSettingsForm();
  setDefaultDate();
  masterRefresh();
});

function updateTopbar() {
  document.getElementById("topbarUser").textContent = currentUser;
}
function setDefaultDate() {
  document.getElementById("txDate").value = new Date()
    .toISOString()
    .split("T")[0];
}
function syncSettingsForm() {
  document.getElementById("settingName").value = prefs.name || currentUser;
  document.getElementById("settingCurrency").value = prefs.currency || "USD";
}

// ==================================================================== MASTER REFRESH ====================================================================
function masterRefresh() {
  updateCards();
  renderTable();
  renderChart();
}

// ===================================================================== CALC TOTALS ======================================================================
function calcTotals() {
  let income = 0,
    expense = 0;
  transactions.forEach((tx) => {
    if (tx.type === "income") income += parseFloat(tx.amount);
    else expense += parseFloat(tx.amount);
  });
  return { income, expense, balance: income - expense };
}

// ===================================================================== UPDATE CARDS =====================================================================
function updateCards() {
  const { income, expense, balance } = calcTotals();
  document.getElementById("cardBalance").textContent = fmt(balance);
  document.getElementById("cardIncome").textContent = fmt(income);
  document.getElementById("cardExpense").textContent = fmt(expense);
  document.getElementById("cardCount").textContent = transactions.length;
}

// ===================================================================== RENDER TABLE =====================================================================
function renderTable() {
  const tbody = document.getElementById("txBody");
  const empty = document.getElementById("emptyState");
  const query = (document.getElementById("txSearch")?.value || "")
    .toLowerCase()
    .trim();
  const typeF = document.getElementById("typeFilter")?.value || "all";

  tbody.innerHTML = "";
  empty.style.display = "none";

  // Step 1 — filter by type
  let list =
    typeF === "all"
      ? transactions
      : transactions.filter((tx) => tx.type === typeF);

  // Step 2 — filter by search query (description or category)
  if (query) {
    list = list.filter(
      (tx) =>
        tx.desc.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query) ||
        tx.amount.toString().includes(query),
    );
  }

  // Step 3 — sort newest first
  const sorted = [...list].sort((a, b) => new Date(b.date) - new Date(a.date));

  // Step 4 — show empty / no-results state
  if (sorted.length === 0) {
    if (transactions.length === 0) {
      // No transactions at all
      empty.style.display = "block";
    } else {
      // Transactions exist but search found nothing
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td colspan="6">
          <div class="no-results">
            <i class="fa-solid fa-magnifying-glass"></i> &nbspNo transactions found for "<strong>${esc(query || typeF)}</strong>"
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    }
    return;
  }

  // Step 5 — render rows
  sorted.forEach((tx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
  <td>${fmtDate(tx.date)}</td>
  <td style="font-weight:600">${esc(tx.desc)}</td>
  <td><span class="tx-badge">${esc(tx.category)}</span></td>
  <td style="text-transform:capitalize; font-weight:500; color:${tx.type === "income" ? "#16a34a" : "#dc2626"}">${tx.type}</td>
  <td class="tx-amount ${tx.type}">${tx.type === "income" ? "+" : "−"}${fmt(tx.amount)}</td>
  <td>
    <div class="actions-cell">
      <button class="btn-edit" title="Edit" onclick="openEditModal('${tx.id}')">
        <i class="fa-regular fa-pen-to-square"></i> &nbspEdit
      </button>
      <button class="btn-del" title="Delete" onclick="deleteTx('${tx.id}')">
        <i class="fa-regular fa-trash-can"> </i> &nbspDelete
      </button>
    </div>
  </td>
`;
    tbody.appendChild(tr);
  });
}

// ===================================================================== RENDER CHART =====================================================================
function renderChart() {
  const ctx = document.getElementById("cashFlowChart").getContext("2d");
  if (chartInst) {
    chartInst.destroy();
    chartInst = null;
  }

  const isDark = document.body.classList.contains("dark");
  const gridC = isDark ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.06)";
  const tickC = isDark ? "#6b7280" : "#9ca3af";

  // ======================= Group by date ========================
  const map = {};
  transactions.forEach((tx) => {
    if (!map[tx.date]) map[tx.date] = { income: 0, expense: 0 };
    if (tx.type === "income") map[tx.date].income += parseFloat(tx.amount);
    else map[tx.date].expense += parseFloat(tx.amount);
  });

  const dates = Object.keys(map).sort();
  const labels = dates.map((d) => fmtDate(d));
  const incomes = dates.map((d) => map[d].income);
  const expenses = dates.map((d) => map[d].expense);

  chartInst = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels.length ? labels : ["Income vs Expenses"],
      datasets: [
        {
          label: "Income",
          data: incomes.length ? incomes : [0],
          backgroundColor: "rgba(22,163,74,.75)",
          borderColor: "#16a34a",
          borderWidth: 1.5,
          borderRadius: 5,
          borderSkipped: false,
        },
        {
          label: "Expenses",
          data: expenses.length ? expenses : [0],
          backgroundColor: "rgba(220,38,38,.75)",
          borderColor: "#dc2626",
          borderWidth: 1.5,
          borderRadius: 5,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: tickC,
            font: { family: "Inter", size: 12 },
            boxWidth: 14,
          },
        },
        tooltip: {
          callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.raw)}` },
        },
      },
      scales: {
        x: {
          grid: { color: gridC },
          ticks: { color: tickC, font: { family: "Inter", size: 11 } },
        },
        y: {
          grid: { color: gridC },
          ticks: {
            color: tickC,
            font: { family: "Inter", size: 11 },
            callback: (v) => (CURRENCIES[prefs.currency] || "$") + v,
          },
        },
      },
    },
  });
}

// =================================================================== ADD TRANSACTION ====================================================================
function openModal() {
  setDefaultDate();
  document.getElementById("txDesc").value = "";
  document.getElementById("txAmount").value = "";
  selectType("income");
  document.getElementById("modalOverlay").classList.add("open");
  setTimeout(() => document.getElementById("txDesc").focus(), 80);
}
function closeModal() {
  document.getElementById("modalOverlay").classList.remove("open");
}
function handleOverlayClick(e) {
  if (e.target === document.getElementById("modalOverlay")) closeModal();
}

function selectType(type) {
  selectedType = type;
  document
    .getElementById("btnIncome")
    .classList.toggle("active", type === "income");
  document
    .getElementById("btnExpense")
    .classList.toggle("active", type === "expense");
}

function saveTransaction() {
  const desc = document.getElementById("txDesc").value.trim();
  const amount = parseFloat(document.getElementById("txAmount").value);
  const date = document.getElementById("txDate").value;
  const cat = document.getElementById("txCategory").value;

  if (!desc) {
    showToast("⚠️ Enter a description");
    return;
  }
  if (!amount || amount <= 0) {
    showToast("⚠️ Enter a valid amount");
    return;
  }
  if (!date) {
    showToast("⚠️ Select a date");
    return;
  }

  const tx = {
    id: Date.now().toString(),
    type: selectedType,
    desc,
    amount: amount.toFixed(2),
    date,
    category: cat,
  };

  transactions.push(tx);
  saveTx();
  closeModal();
  masterRefresh();
  showToast(
    selectedType === "income" ? "✅ Income added!" : "📉 Expense recorded!",
  );
}

// ================================================================== DELETE TRANSACTION ==================================================================
function deleteTx(id) {
  transactions = transactions.filter((tx) => tx.id !== id);
  saveTx();
  masterRefresh();
  showToast("🗑️ Deleted");
}

// ======================================================================== FILTER ========================================================================
/* ── EDIT MODAL ── */
function openEditModal(id) {
  const tx = transactions.find((t) => t.id === id);
  if (!tx) return;

  document.getElementById("editTxId").value = tx.id;
  document.getElementById("editTxType").value = tx.type;
  document.getElementById("editTxDesc").value = tx.desc;
  document.getElementById("editTxAmount").value = tx.amount;
  document.getElementById("editTxDate").value = tx.date;
  document.getElementById("editTxCategory").value = tx.category;

  document.getElementById("editModalOverlay").classList.add("open");
  setTimeout(() => document.getElementById("editTxDesc").focus(), 80);
}

function closeEditModal() {
  document.getElementById("editModalOverlay").classList.remove("open");
}

function handleEditOverlayClick(e) {
  if (e.target === document.getElementById("editModalOverlay"))
    closeEditModal();
}

function saveEditTransaction() {
  const id = document.getElementById("editTxId").value;
  const type = document.getElementById("editTxType").value;
  const desc = document.getElementById("editTxDesc").value.trim();
  const amount = parseFloat(document.getElementById("editTxAmount").value);
  const date = document.getElementById("editTxDate").value;
  const cat = document.getElementById("editTxCategory").value;

  if (!desc) {
    showToast("⚠️ Enter a description");
    return;
  }
  if (!amount || amount <= 0) {
    showToast("⚠️ Enter a valid amount");
    return;
  }
  if (!date) {
    showToast("⚠️ Select a date");
    return;
  }

  // Find and update the transaction in the array
  const idx = transactions.findIndex((t) => t.id === id);
  if (idx === -1) {
    showToast("⚠️ Transaction not found");
    return;
  }

  transactions[idx] = {
    ...transactions[idx],
    type,
    desc,
    amount: amount.toFixed(2),
    date,
    category: cat,
  };

  saveTx(); // persist to localStorage
  closeEditModal();
  masterRefresh(); // update cards + table + chart instantly
  showToast("✏️ Transaction updated!");
}

// Also close edit modal on Escape — add this inside your existing keydown listener
// Find: document.addEventListener('keydown', e => { if(e.key==='Escape') closeModal(); });
// Replace with:
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    closeEditModal();
  }
});

// ======================================================================= SETTINGS =======================================================================
function saveSettings() {
  const name = document.getElementById("settingName").value.trim();
  const cur = document.getElementById("settingCurrency").value;
  if (name) {
    prefs.name = name;
    currentUser = name;
    localStorage.setItem("ft_current_user", name);
  }
  prefs.currency = cur;
  savePrefs();
  updateTopbar();
  masterRefresh();
  showToast("✅ Settings saved!");
}

// ====================================================================== DARK MODE =======================================================================
// 1. Adds/removes 'dark' class on body.
// 2. CSS variables under body.dark override everything automatically.

function applyDarkMode(on, persist = true) {
  document.body.classList.toggle("dark", on);
  // Sync both toggles
  const dashToggle = document.getElementById("darkToggleDash");
  if (dashToggle) dashToggle.checked = on;
  if (persist) {
    prefs.darkMode = on;
    savePrefs();
  }
  // ============== Redraw chart with correct colors ==============
  if (persist) renderChart();
}

// ==================================================================== RESET ALL DATA ====================================================================
function resetAllData() {
  if (!confirm("Delete ALL transactions? This cannot be undone.")) return;
  transactions = [];
  saveTx();
  masterRefresh();
  showToast("🗑️ All data cleared");
}

// =================================================================== PAGE NAVIGATION ====================================================================
// 1. Both Dashboard and Settings live in the same HTML.
// 2. JS hides one, shows the other — no page reload.
function showPage(name) {
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.remove("active"));
  document.getElementById("page-" + name).classList.add("active");
  document
    .getElementById("navDash")
    .classList.toggle("active", name === "dashboard");
  document
    .getElementById("navSettings")
    .classList.toggle("active", name === "settings");
  if (name === "settings") syncSettingsForm();
}

// ======================================================================== LOGOUT ========================================================================
function doLogout() {
  localStorage.removeItem("ft_session");
  location.href = "../index.html";
}

// ======================================================================== TOAST =========================================================================
let toastTimer;
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}

// ================================================================ ESCAPE KEY CLOSE MODAL ================================================================
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});
