const SUPABASE_URL = "https://snfoykjtfgkpuzkkshto.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_3aUzNr2szHh_X8voFKZ5Wg_JzIaXojW";
const STUDIO_WHATSAPP = "919108683520";
const OWNER_MASTER_PIN = "9108";

const isSupabaseConfigured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_PROJECT_ID") &&
  !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");

const sb = isSupabaseConfigured
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const SERVICE_MENU = [
  {
    category: "Nail Extensions",
    items: [
      { name: "Temporary Extensions", price: 799, plus: true },
      { name: "Gel-X Extensions", price: 1099, plus: true },
      { name: "Polygel Extensions", price: 1499, plus: true },
      { name: "Gel Extensions", price: 1699, plus: true },
      { name: "Acrylic Extensions", price: 1899, plus: true }
    ]
  },
  {
    category: "Gel Polish & Overlays",
    items: [
      { name: "Gel Polish on Natural Nails", price: 599, plus: true },
      { name: "Gel Overlay", price: 899, plus: true },
      { name: "Acrylic Overlay", price: 1099, plus: true }
    ]
  },
  {
    category: "Custom Press-On Nails",
    note: "Custom press-ons available for delivery across India.",
    items: [
      { name: "Simple Designs (Press-Ons)", price: 399, plus: true },
      { name: "Detailed Designs (Press-Ons)", price: 699, plus: true },
      { name: "Premium / 3D Designs (Press-Ons)", price: 999, plus: true }
    ]
  },
  {
    category: "Removal",
    items: [
      { name: "Gel Polish Removal", price: 299, plus: false },
      { name: "Gel Extension Removal", price: 499, plus: false },
      { name: "Acrylic Removal", price: 599, plus: false }
    ]
  }
];

const SIZE_PRESETS = {
  XS: [14, 11, 12, 11, 8],
  S: [15, 11, 12, 11, 9],
  M: [16, 12, 13, 12, 9],
  L: [18, 13, 14, 13, 10]
};

let activePreset = "S";
let bookingClientPoints = 0;
let bookingClientExists = false;

const localDB = {
  getClients: () => JSON.parse(localStorage.getItem("shreys_clients") || "[]"),
  saveClients: (c) => localStorage.setItem("shreys_clients", JSON.stringify(c)),
  getBookings: () => JSON.parse(localStorage.getItem("shreys_bookings") || "[]"),
  saveBookings: (b) => localStorage.setItem("shreys_bookings", JSON.stringify(b))
};

function renderMenuPage() {
  const grid = document.getElementById("menu-grid");
  if (!grid) return;
  grid.innerHTML = SERVICE_MENU.map(cat => `
    <div class="menu-card">
      <div>
        <h3>${cat.category}</h3>
        ${cat.items.map(item => `
          <div class="menu-item">
            <span>${item.name}</span>
            <div class="menu-right">
              <span class="menu-price">Rs.${item.price.toLocaleString("en-IN")}${item.plus ? "+" : ""}</span>
              <a class="book-mini" href="book.html?service=${encodeURIComponent(item.name)}">Book</a>
            </div>
          </div>
        `).join("")}
      </div>
      ${cat.note ? `<div class="menu-note">${cat.note}</div>` : ""}
    </div>
  `).join("");
}

function populateServiceSelect(selectId) {
  const el = document.getElementById(selectId);
  if (!el) return;
  el.innerHTML = SERVICE_MENU.flatMap(cat =>
    cat.items.map(i => `<option value="${cat.category}|${i.name}|${i.price}|${i.plus ? 1 : 0}">${i.name} — Rs.${i.price}${i.plus ? "+" : ""}</option>`)
  ).join("");
}

function syncPressOnPanelVisibility() {
  const serviceEl = document.getElementById("book-service");
  const modeSelect = document.getElementById("book-mode");
  const panel = document.getElementById("presson-size-panel");
  if (!serviceEl || !modeSelect || !panel) return;

  const isPressOnService = serviceEl.value.startsWith("Custom Press-On Nails|");
  if (isPressOnService && modeSelect.value !== "Pan-India Press-On Delivery") {
    modeSelect.value = "Pan-India Press-On Delivery";
  }

  const showPanel = isPressOnService || modeSelect.value === "Pan-India Press-On Delivery";
  panel.classList.toggle("hidden", !showPanel);
}

function toggleMeasureHelp() {
  const tip = document.getElementById("measure-help-tip");
  if (tip) tip.classList.toggle("hidden");
}

function applySizePreset(preset) {
  activePreset = preset;
  document.querySelectorAll(".preset-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.preset === preset);
  });

  if (SIZE_PRESETS[preset]) {
    const [t, i, m, r, p] = SIZE_PRESETS[preset];
    document.getElementById("sz-thumb").value = t;
    document.getElementById("sz-index").value = i;
    document.getElementById("sz-middle").value = m;
    document.getElementById("sz-ring").value = r;
    document.getElementById("sz-pinky").value = p;
  }
}

function markCustomPreset() {
  activePreset = "CUSTOM";
  document.querySelectorAll(".preset-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.preset === "CUSTOM");
  });
}

function getPressOnSizeSummary() {
  const panel = document.getElementById("presson-size-panel");
  if (!panel || panel.classList.contains("hidden")) return "";
  const t = document.getElementById("sz-thumb").value;
  const i = document.getElementById("sz-index").value;
  const m = document.getElementById("sz-middle").value;
  const r = document.getElementById("sz-ring").value;
  const p = document.getElementById("sz-pinky").value;
  const shape = document.getElementById("sz-shape").value;
  return `Size ${activePreset} [${t}-${i}-${m}-${r}-${p}mm] • ${shape}`;
}

async function getClientByPhone(phone) {
  if (!phone || phone.length < 10) return null;
  if (sb) {
    const { data } = await sb.from("clients").select("*").eq("phone", phone).maybeSingle();
    return data;
  }
  return localDB.getClients().find(c => c.phone === phone) || null;
}

async function upsertClient(phone, name, pin = "1234") {
  if (sb) {
    const { data: existing } = await sb.from("clients").select("*").eq("phone", phone).maybeSingle();
    if (existing) return existing;
    const { data: created, error } = await sb
      .from("clients")
      .insert([{ phone, name: name || "VIP Guest", pin, points: 100, total_spent: 0, visits: 0 }])
      .select()
      .single();
    if (error) throw error;
    return created;
  } else {
    const clients = localDB.getClients();
    let found = clients.find(c => c.phone === phone);
    if (!found) {
      found = { phone, name: name || "VIP Guest", pin, points: 100, total_spent: 0, visits: 0 };
      clients.push(found);
      localDB.saveClients(clients);
    }
    return found;
  }
}

async function adjustClientPoints(phone, deltaPoints, spentDelta = 0, visitsDelta = 0) {
  if (sb) {
    const { data: client } = await sb.from("clients").select("*").eq("phone", phone).maybeSingle();
    if (!client) return;
    const updatedPts = Math.max(0, Number(client.points || 0) + deltaPoints);
    const updatedSpent = Math.max(0, Number(client.total_spent || 0) + spentDelta);
    const updatedVisits = Math.max(0, Number(client.visits || 0) + visitsDelta);
    await sb.from("clients").update({
      points: updatedPts,
      total_spent: updatedSpent,
      visits: updatedVisits
    }).eq("phone", phone);
  } else {
    const clients = localDB.getClients();
    const idx = clients.findIndex(c => c.phone === phone);
    if (idx > -1) {
      clients[idx].points = Math.max(0, Number(clients[idx].points || 0) + deltaPoints);
      clients[idx].total_spent = Math.max(0, Number(clients[idx].total_spent || 0) + spentDelta);
      clients[idx].visits = Math.max(0, Number(clients[idx].visits || 0) + visitsDelta);
      localDB.saveClients(clients);
    }
  }
}

async function createBookingRecord(payload) {
  if (sb) {
    const { data, error } = await sb.from("bookings").insert([payload]).select().single();
    if (error) throw error;
    return data;
  } else {
    const bookings = localDB.getBookings();
    const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...payload };
    bookings.unshift(row);
    localDB.saveBookings(bookings);
    return row;
  }
}

// =========================================================
// BOOKING PAGE POINTS LOOKUP & LIVE PRICE CALCULATION
// =========================================================
async function lookupBookingPoints() {
  const phoneInput = document.getElementById("book-phone");
  const availLabel = document.getElementById("book-avail-pts");
  const nameInput = document.getElementById("book-name");
  if (!phoneInput || !availLabel) return;

  const phone = phoneInput.value.trim();
  if (phone.length !== 10) {
    availLabel.textContent = "Enter 10-digit mobile above";
    bookingClientPoints = 0;
    bookingClientExists = false;
    recalculateBookingPrice();
    return;
  }

  availLabel.textContent = "Checking vault...";
  const client = await getClientByPhone(phone);
  if (client) {
    bookingClientExists = true;
    bookingClientPoints = Number(client.points || 0);
    availLabel.textContent = `${bookingClientPoints} Glam Points (Worth Rs.${bookingClientPoints})`;
    if (nameInput && !nameInput.value.trim() && client.name) {
      nameInput.value = client.name;
    }
  } else {
    bookingClientExists = false;
    bookingClientPoints = 100;
    availLabel.textContent = `100 Welcome Bonus Points (New Member!)`;
  }
  recalculateBookingPrice();
}

function applyMaxBookingPoints() {
  const serviceEl = document.getElementById("book-service");
  const useInput = document.getElementById("book-use-pts");
  if (!serviceEl || !useInput) return;

  const basePrice = Number(serviceEl.value.split("|")[2] || 0);
  const maxUsable = Math.min(bookingClientPoints, basePrice);
  useInput.value = maxUsable;
  recalculateBookingPrice();
}

function recalculateBookingPrice() {
  const serviceEl = document.getElementById("book-service");
  const useInput = document.getElementById("book-use-pts");
  const baseEl = document.getElementById("summary-base-price");
  const discEl = document.getElementById("summary-pts-discount");
  const finalEl = document.getElementById("summary-final-price");
  if (!serviceEl || !useInput || !baseEl) return;

  const parts = serviceEl.value.split("|");
  const basePrice = Number(parts[2] || 0);
  const plusSuffix = parts[3] === "1" ? "+" : "";

  let requestedPts = Math.max(0, Math.floor(Number(useInput.value) || 0));
  const maxAllowed = Math.min(bookingClientPoints, basePrice);
  if (requestedPts > maxAllowed) {
    requestedPts = maxAllowed;
    useInput.value = requestedPts;
  }

  const finalPrice = Math.max(0, basePrice - requestedPts);
  baseEl.textContent = `Rs.${basePrice.toLocaleString("en-IN")}${plusSuffix}`;
  discEl.textContent = `- Rs.${requestedPts.toLocaleString("en-IN")} (${requestedPts} Pts)`;
  finalEl.textContent = `Rs.${finalPrice.toLocaleString("en-IN")}${plusSuffix}`;
}

function initBookingPage() {
  const form = document.getElementById("booking-form");
  if (!form) return;

  populateServiceSelect("book-service");
  document.getElementById("book-date").value = new Date().toISOString().split("T")[0];

  const params = new URLSearchParams(window.location.search);
  const preselectedService = params.get("service");
  if (preselectedService) {
    const select = document.getElementById("book-service");
    for (const opt of select.options) {
      if (opt.value.includes(`|${preselectedService}|`)) {
        select.value = opt.value;
        break;
      }
    }
  }

  const savedPhone = sessionStorage.getItem("shreys_client_phone");
  if (savedPhone) {
    document.getElementById("book-phone").value = savedPhone;
    lookupBookingPoints();
  }

  document.getElementById("book-phone").addEventListener("input", () => {
    if (document.getElementById("book-phone").value.trim().length === 10) {
      lookupBookingPoints();
    }
  });

  document.getElementById("book-service").addEventListener("change", () => {
    syncPressOnPanelVisibility();
    recalculateBookingPrice();
  });
  document.getElementById("book-mode").addEventListener("change", syncPressOnPanelVisibility);
  syncPressOnPanelVisibility();
  recalculateBookingPrice();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("book-name").value.trim();
    const phone = document.getElementById("book-phone").value.trim();
    const [category, serviceName, priceStr] = document.getElementById("book-service").value.split("|");
    const basePrice = Number(priceStr);
    const mode = document.getElementById("book-mode").value;
    const date = document.getElementById("book-date").value;
    const time = document.getElementById("book-time").value;
    const sizeSummary = getPressOnSizeSummary();
    const address = document.getElementById("book-address").value.trim();
    const rawNotes = document.getElementById("book-notes").value.trim();

    // Ensure client record exists (new users start with 100 welcome points)
    const client = await upsertClient(phone, name);
    const availablePts = Number(client.points || 0);
    const requestedPts = Math.max(0, Math.floor(Number(document.getElementById("book-use-pts").value) || 0));
    const redeemedPts = Math.min(requestedPts, availablePts, basePrice);
    const finalPayable = Math.max(0, basePrice - redeemedPts);
    const pointsToEarnOnComplete = Math.floor(finalPayable / 10);

    // Reserve/deduct redeemed points immediately so they cannot be double-spent
    if (redeemedPts > 0) {
      await adjustClientPoints(phone, -redeemedPts, 0, 0);
    }

    const fullNotes = [
      address ? `Address: ${address}` : "",
      rawNotes
    ].filter(Boolean).join(" | ");

    await createBookingRecord({
      client_phone: phone,
      client_name: name,
      service_category: category,
      service_name: serviceName,
      base_price: basePrice,
      design_addon: 0,
      final_amount: finalPayable,
      points_redeemed: redeemedPts,
      points_earned: pointsToEarnOnComplete,
      appointment_date: date,
      appointment_time: time,
      delivery_type: mode,
      presson_size: sizeSummary || null,
      inspo_notes: fullNotes,
      status: "Pending"
    });

    const msg = encodeURIComponent(
      `New Booking — Shreys Nail Studio\n` +
      `• Client: ${name} (${phone})\n` +
      `• Service: ${serviceName} (Base Rs.${basePrice}+)\n` +
      (redeemedPts > 0 ? `• Glam Points Used: -${redeemedPts} Pts (Rs.${redeemedPts} OFF)\n` : "") +
      `• Final Payable: Rs.${finalPayable}+\n` +
      `• Mode: ${mode}\n` +
      (sizeSummary ? `• Press-On Fit: ${sizeSummary}\n` : "") +
      (address ? `• Delivery Address: ${address}\n` : "") +
      `• Date & Slot: ${date} at ${time}\n` +
      `• Inspo Notes: ${rawNotes || "Standard / Share on chat"}`
    );
    window.open(`https://wa.me/${STUDIO_WHATSAPP}?text=${msg}`, "_blank");
    form.reset();
    bookingClientPoints = 0;
    document.getElementById("book-avail-pts").textContent = "Enter 10-digit mobile above";
    syncPressOnPanelVisibility();
    recalculateBookingPrice();
    alert(
      redeemedPts > 0
        ? `Booking submitted! ${redeemedPts} Glam Points applied (New Payable: Rs.${finalPayable}). Opening WhatsApp...`
        : "Booking saved! Opening WhatsApp to confirm your slot with Shreys Nail Studio."
    );
  });
}

// =========================================================
// CLIENT PORTAL
// =========================================================
function initClientPage() {
  const loginForm = document.getElementById("client-login-form");
  if (!loginForm) return;

  const savedPhone = sessionStorage.getItem("shreys_client_phone");
  if (savedPhone) {
    loadClientVault(savedPhone);
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("auth-client-name").value.trim();
    const phone = document.getElementById("auth-client-phone").value.trim();
    const pin = document.getElementById("auth-client-pin").value.trim();

    const client = await upsertClient(phone, name, pin);
    if (client.pin !== pin) {
      alert("Incorrect 4-digit PIN. Default PIN for new accounts is 1234.");
      return;
    }

    sessionStorage.setItem("shreys_client_phone", phone);
    await loadClientVault(phone);
  });
}

async function loadClientVault(phone) {
  let client = null;
  let bookings = [];

  if (sb) {
    const [cRes, bRes] = await Promise.all([
      sb.from("clients").select("*").eq("phone", phone).maybeSingle(),
      sb.from("bookings").select("*").eq("client_phone", phone).order("created_at", { ascending: false })
    ]);
    client = cRes.data;
    bookings = bRes.data || [];
  } else {
    client = localDB.getClients().find(c => c.phone === phone);
    bookings = localDB.getBookings().filter(b => b.client_phone === phone);
  }

  if (!client) return;

  document.getElementById("client-auth-section").classList.add("hidden");
  document.getElementById("client-dashboard").classList.remove("hidden");

  document.getElementById("client-welcome").textContent = `Welcome, ${client.name}`;
  document.getElementById("client-phone-display").textContent = `VIP ID: +91 ${client.phone}`;
  document.getElementById("client-points").textContent = `${client.points} Pts`;
  document.getElementById("client-visits").textContent = client.visits;
  document.getElementById("client-spent").textContent = `Rs.${Number(client.total_spent).toLocaleString("en-IN")}`;

  const tbody = document.getElementById("client-bookings-body");
  tbody.innerHTML = bookings.length
    ? bookings.map(b => `
      <tr>
        <td>${b.appointment_date} • ${b.appointment_time}</td>
        <td><strong>${b.service_name}</strong><br><small>${b.inspo_notes || ""}</small></td>
        <td>${b.delivery_type}${b.presson_size ? `<br><small style="color:var(--gold-light)">${b.presson_size}</small>` : ""}</td>
        <td>
          <strong>Rs.${b.final_amount}</strong>
          ${b.points_redeemed > 0 ? `<br><small style="color:#6ee7b7">(-${b.points_redeemed} pts used)</small>` : ""}
        </td>
        <td>${b.status === "Declined" ? "0 Pts (Refunded)" : `+${b.points_earned} Pts`}</td>
        <td><span class="status-pill status-${b.status}">${b.status}</span></td>
      </tr>
    `).join("")
    : `<tr><td colspan="6">No appointments yet. <a href="book.html" style="color:var(--gold-light)">Book your first nail session here!</a></td></tr>`;
}

function logoutClient() {
  sessionStorage.removeItem("shreys_client_phone");
  document.getElementById("client-dashboard").classList.add("hidden");
  document.getElementById("client-auth-section").classList.remove("hidden");
}

// =========================================================
// OWNER PORTAL (COMPLETE OR DECLINE WITH POINTS REFUND)
// =========================================================
function initOwnerPage() {
  const ownerForm = document.getElementById("owner-login-form");
  if (!ownerForm) return;

  populateServiceSelect("walkin-service");

  if (sessionStorage.getItem("shreys_owner_auth") === "true") {
    unlockOwnerPanel();
  }

  ownerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pin = document.getElementById("auth-owner-pin").value.trim();
    if (pin !== OWNER_MASTER_PIN) {
      alert("Invalid Owner PIN!");
      return;
    }
    sessionStorage.setItem("shreys_owner_auth", "true");
    await unlockOwnerPanel();
  });

  const walkinForm = document.getElementById("walkin-form");
  if (walkinForm) {
    walkinForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("walkin-name").value.trim();
      const phone = document.getElementById("walkin-phone").value.trim();
      const [category, serviceName, baseStr] = document.getElementById("walkin-service").value.split("|");
      const rawBill = Number(document.getElementById("walkin-amount").value);
      const redeemPts = Math.max(0, Number(document.getElementById("walkin-redeem").value) || 0);

      const client = await upsertClient(phone, name);
      const validRedeem = Math.min(redeemPts, Number(client.points || 0), rawBill);
      const finalAmount = Math.max(0, rawBill - validRedeem);
      const earnedPts = Math.floor(finalAmount / 10);

      await createBookingRecord({
        client_phone: phone,
        client_name: name,
        service_category: category,
        service_name: serviceName,
        base_price: Number(baseStr),
        design_addon: Math.max(0, rawBill - Number(baseStr)),
        final_amount: finalAmount,
        points_redeemed: validRedeem,
        points_earned: earnedPts,
        appointment_date: new Date().toISOString().split("T")[0],
        appointment_time: "Walk-In",
        delivery_type: "Studio Visit",
        presson_size: null,
        inspo_notes: "Walk-in billing",
        status: "Completed"
      });

      await adjustClientPoints(phone, earnedPts - validRedeem, finalAmount, 1);

      walkinForm.reset();
      await loadOwnerData();
      alert(`Walk-in completed! Final Bill: Rs.${finalAmount}. Redeemed: ${validRedeem} Pts | Earned: +${earnedPts} Pts.`);
    });
  }
}

async function unlockOwnerPanel() {
  document.getElementById("owner-auth-section").classList.add("hidden");
  document.getElementById("owner-dashboard").classList.remove("hidden");
  await loadOwnerData();
}

function logoutOwner() {
  sessionStorage.removeItem("shreys_owner_auth");
  document.getElementById("owner-dashboard").classList.add("hidden");
  document.getElementById("owner-auth-section").classList.remove("hidden");
}

async function loadOwnerData() {
  let bookings = [];
  let clients = [];

  if (sb) {
    const [bRes, cRes] = await Promise.all([
      sb.from("bookings").select("*").order("created_at", { ascending: false }),
      sb.from("clients").select("*")
    ]);
    bookings = bRes.data || [];
    clients = cRes.data || [];
  } else {
    bookings = localDB.getBookings();
    clients = localDB.getClients();
  }

  const completed = bookings.filter(b => b.status === "Completed");
  const revenue = completed.reduce((sum, b) => sum + Number(b.final_amount || 0), 0);
  const pendingCount = bookings.filter(b => b.status === "Pending").length;

  document.getElementById("owner-revenue").textContent = `Rs.${revenue.toLocaleString("en-IN")}`;
  document.getElementById("owner-total-bookings").textContent = bookings.length;
  document.getElementById("owner-pending").textContent = pendingCount;
  document.getElementById("owner-clients-count").textContent = clients.length;

  const tbody = document.getElementById("owner-bookings-body");
  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td><strong>${b.client_name}</strong><br><small>${b.client_phone}</small></td>
      <td>
        <strong>${b.service_name}</strong> (Base Rs.${b.base_price})
        ${b.presson_size ? `<br><small style="color:var(--gold-light)">${b.presson_size}</small>` : ""}
        <br><small>${b.delivery_type} ${b.inspo_notes ? "• " + b.inspo_notes : ""}</small>
      </td>
      <td>${b.appointment_date}<br><small>${b.appointment_time}</small></td>
      <td>
        <strong>Rs.${b.final_amount}</strong>
        ${b.points_redeemed > 0 ? `<br><small style="color:#f6e299">Used: ${b.points_redeemed} pts</small>` : ""}
        <br><small>+${b.points_earned} pts on complete</small>
      </td>
      <td><span class="status-pill status-${b.status}">${b.status}</span></td>
      <td>
        ${b.status === "Pending"
          ? `<div style="display:flex; gap:6px; flex-wrap:wrap;">
               <button class="btn-gold btn-sm" onclick="completeBooking('${b.id}', '${b.client_phone}', ${b.final_amount}, ${b.points_redeemed || 0})">Complete</button>
               <button class="btn-outline btn-sm" style="border-color:#f87171; color:#fca5a5;" onclick="declineBooking('${b.id}', '${b.client_phone}', ${b.points_redeemed || 0})">Decline</button>
             </div>`
          : (b.status === "Completed" ? "Completed" : "Declined (Pts Refunded)")}
      </td>
    </tr>
  `).join("");
}

async function completeBooking(bookingId, phone, defaultPayable, redeemedPts) {
  const customBill = prompt(
    `Confirm final payable amount in Rs. (already discounted by ${redeemedPts} pts; add extra if custom nail art was done):`,
    defaultPayable
  );
  if (customBill === null) return;
  const finalAmount = Math.max(0, Number(customBill) || 0);
  const earnedPts = Math.floor(finalAmount / 10);

  if (sb) {
    await sb.from("bookings").update({
      status: "Completed",
      final_amount: finalAmount,
      points_earned: earnedPts
    }).eq("id", bookingId);
  } else {
    const bookings = localDB.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx > -1) {
      bookings[idx].status = "Completed";
      bookings[idx].final_amount = finalAmount;
      bookings[idx].points_earned = earnedPts;
      localDB.saveBookings(bookings);
    }
  }

  // Redeemed points remain permanently deducted; add newly earned points + visit count
  await adjustClientPoints(phone, earnedPts, finalAmount, 1);
  await loadOwnerData();
  alert(`Booking Completed! ${redeemedPts} redeemed points permanently deducted, and +${earnedPts} new Glam Points added.`);
}

async function declineBooking(bookingId, phone, redeemedPts) {
  const ok = confirm(
    redeemedPts > 0
      ? `Decline this booking and refund ${redeemedPts} used Glam Points back to the client?`
      : "Decline this booking?"
  );
  if (!ok) return;

  if (sb) {
    await sb.from("bookings").update({
      status: "Declined",
      points_earned: 0
    }).eq("id", bookingId);
  } else {
    const bookings = localDB.getBookings();
    const idx = bookings.findIndex(b => b.id === bookingId);
    if (idx > -1) {
      bookings[idx].status = "Declined";
      bookings[idx].points_earned = 0;
      localDB.saveBookings(bookings);
    }
  }

  // Refund the points the client used when booking
  if (redeemedPts > 0) {
    await adjustClientPoints(phone, redeemedPts, 0, 0);
  }

  await loadOwnerData();
  alert(
    redeemedPts > 0
      ? `Booking Declined! ${redeemedPts} Glam Points have been refunded back to the client's account.`
      : "Booking Declined."
  );
}

renderMenuPage();
initBookingPage();
initClientPage();
initOwnerPage();