const CATEGORY_IMAGES = {
  Dog: '/images/dog.jpg',
  Cat: '/images/cat.jpg',
  Chicken: '/images/chicken.jpg',
  Duck: '/images/duck.jpg',
  Rabbit: '/images/rabbit.jpg'
};

const STORAGE_KEY = 'alagamart_multipage_v1';

const DEFAULT_DATA = {
  currentUser: null,
  activeSellerId: 's1',
  savedIds: ['l1'],
  users: [
    { id: 'u1', name: 'Marco Santos', email: 'marco@davao.ph', password: '1234', phone: '0918-221-4091', location: 'Calinan', role: 'customer', sellerId: null },
    { id: 'u2', name: 'Elena Reyes', email: 'elena@matinapaws.ph', password: '1234', phone: '0917-412-8834', location: 'Matina', role: 'customer', sellerId: 's1' },
    { id: 'u_admin', name: 'AlagaMart Admin', email: 'admin@alagamart.ph', password: 'admin123', phone: '082-221-0000', location: 'Davao City', role: 'admin', sellerId: null }
  ],
  sellers: [
    { id: 's1', name: 'Matina Paws & Tails Kennel', location: 'Matina', phone: '0917-412-8834', doc: 'Davao Brgy Matina Crossing Clearance #2026-104', status: 'verified', active: true },
    { id: 's2', name: 'Calinan Heritage Backyard Farm', location: 'Calinan', phone: '0928-551-2093', doc: 'City Vet & Small Farm Registration #DAV-882', status: 'verified', active: true },
    { id: 's3', name: 'Toril Happy Hutch & Poultry', location: 'Toril', phone: '0995-330-7712', doc: 'Barangay Toril Poblacion ID + Permit #441', status: 'pending', active: true }
  ],
  listings: [
    { id: 'l1', sellerId: 's1', title: 'Friendly Golden-Tan Aspin Mix Puppy', category: 'Dog', breed: 'Aspin / Lab Mix', age: '3 months', sex: 'Male', price: 2500, location: 'Matina', health: '2x 5-in-1 vaccine, dewormed twice, active appetite, vet record card ready.', image: '/images/dog.jpg', status: 'approved', createdAt: 1700000100 },
    { id: 'l2', sellerId: 's1', title: 'Calm Ginger Tabby Domestic Cat', category: 'Cat', breed: 'Domestic Shorthair (Puspin)', age: '8 months', sex: 'Female', price: 1200, location: 'Matina', health: 'Anti-rabies & 4-in-1 vaccinated, litter-trained, indoor-raised.', image: '/images/cat.jpg', status: 'approved', createdAt: 1700000200 },
    { id: 'l3', sellerId: 's2', title: 'Free-Range Davao Native Chickens (Trio)', category: 'Chicken', breed: 'Philippine Native (Darag-type)', age: '5 months', sex: '1 Rooster, 2 Hens', price: 1850, location: 'Calinan', health: 'NCD vaccinated, organic forage-fed, healthy plumage, ready for backyard laying.', image: '/images/chicken.jpg', status: 'approved', createdAt: 1700000300 },
    { id: 'l4', sellerId: 's2', title: 'Pair of White Pekin Farm Ducks', category: 'Duck', breed: 'Pekin Duck', age: '4 months', sex: '1 Drake, 1 Hen', price: 1400, location: 'Mintal', health: 'Dewormed, pond-acclimated, strong foraging appetite, zero respiratory issues.', image: '/images/duck.jpg', status: 'approved', createdAt: 1700000400 },
    { id: 'l5', sellerId: 's1', title: 'Cream & White Holland Lop Rabbit', category: 'Rabbit', breed: 'Holland Lop', age: '2.5 months', sex: 'Female', price: 1900, location: 'Buhangin', health: 'Mite-free, weaned on timothy hay & fresh greens, gentle temperament.', image: '/images/rabbit.jpg', status: 'approved', createdAt: 1700000500 },
    { id: 'l6', sellerId: 's3', title: 'Young Native Layer Pullets (Batch of 4)', category: 'Chicken', breed: 'Native Layer', age: '4 months', sex: '4 Hens', price: 2200, location: 'Toril', health: 'Vitamin-supplemented, clean coop raised, vaccination log included.', image: '/images/chicken.jpg', status: 'pending', createdAt: 1700000600 }
  ],
  reservations: [
    { id: 'r1', listingId: 'l3', buyerName: 'Marco Santos', buyerContact: '0918-221-4091', pickupDate: '2026-12-09', notes: 'Prefer morning pickup around 9:00 AM near Calinan Poblacion.', status: 'confirmed' }
  ],
  messages: {
    l1: [{ sender: 'seller', text: 'Maayong adlaw! Feel free to ask about his vaccine card or schedule a visit in Matina.', time: '10:15 AM' }]
  },
  reports: [
    { id: 'rep1', listingId: 'l4', reason: 'Buyer asked to double-check exact hatch date before pickup.', status: 'open' }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

const state = loadState();

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

const formatPHP = (n) => '₱' + Number(n).toLocaleString('en-PH');
const getSeller = (id) => state.sellers.find((s) => s.id === id);
const getListing = (id) => state.listings.find((l) => l.id === id);

function escapeHTML(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  document.getElementById('toastMsg').textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function renderSharedNav() {
  saveState();
  const u = state.currentUser;
  const openAuthBtn = document.getElementById('openAuthBtn');
  const userChip = document.getElementById('userChip');
  if (openAuthBtn && userChip) {
    if (u) {
      openAuthBtn.classList.add('hidden');
      userChip.classList.remove('hidden');
      userChip.classList.add('flex');
      document.getElementById('userChipAvatar').textContent = u.name.charAt(0).toUpperCase();
      document.getElementById('userChipName').textContent = u.name;
      document.getElementById('userChipRole').textContent = u.role === 'admin' ? 'Admin' : (u.sellerId ? 'Customer • Seller' : 'Customer');
    } else {
      openAuthBtn.classList.remove('hidden');
      userChip.classList.add('hidden');
      userChip.classList.remove('flex');
    }
  }

  const labelEl = document.getElementById('desktopSellerTabLabel');
  if (labelEl) labelEl.textContent = (!u || u.sellerId || u.role === 'admin') ? 'Seller Portal' : 'Become a Seller';

  const resCount = document.getElementById('buyerResCount');
  if (resCount) resCount.textContent = state.reservations.length;

  const sellerBadge = document.getElementById('sellerBadge');
  if (sellerBadge) {
    const cnt = state.reservations.filter((r) => {
      const l = getListing(r.listingId);
      return l && l.sellerId === state.activeSellerId && r.status === 'pending';
    }).length;
    sellerBadge.textContent = cnt;
    sellerBadge.classList.toggle('hidden', cnt === 0);
  }

  const adminBadge = document.getElementById('adminBadge');
  if (adminBadge) {
    const cnt = state.sellers.filter((s) => s.status === 'pending').length +
      state.listings.filter((l) => l.status === 'pending').length +
      state.reports.filter((rp) => rp.status === 'open').length;
    adminBadge.textContent = cnt;
    adminBadge.classList.toggle('hidden', cnt === 0);
  }

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn && !logoutBtn.dataset.bound) {
    logoutBtn.dataset.bound = '1';
    logoutBtn.addEventListener('click', () => {
      state.currentUser = null;
      saveState();
      window.location.href = '/index.html';
    });
  }
  if (window.lucide) lucide.createIcons();
}

// ==================== PAGE INITIALIZERS ====================
window.addEventListener('DOMContentLoaded', () => {
  renderSharedNav();

  // 1. Marketplace (index.html)
  if (document.getElementById('listingsGrid')) {
let filterState = { search: '', category: 'All', location: 'All', sort: 'featured', savedOnly: false };

function renderMarketplace() {
  renderSharedNav();
  const approved = state.listings.filter((l) => {
    const s = getSeller(l.sellerId);
    return l.status === 'approved' && s && s.active;
  });
  document.getElementById('statListings').textContent = approved.length;
  document.getElementById('statSellers').textContent = state.sellers.filter((s) => s.status === 'verified' && s.active).length;
  document.getElementById('savedCount').textContent = state.savedIds.length;

  document.querySelectorAll('.cat-pill').forEach((btn) => {
    const active = btn.dataset.cat === filterState.category;
    btn.className = `cat-pill px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-colors ${active ? 'bg-forest-900 text-white shadow-sm' : 'bg-forest-50 text-forest-900 hover:bg-forest-100'}`;
  });

  const q = filterState.search.trim().toLowerCase();
  let filtered = approved.filter((l) => {
    const seller = getSeller(l.sellerId);
    if (filterState.category !== 'All' && l.category !== filterState.category) return false;
    if (filterState.location !== 'All' && l.location !== filterState.location) return false;
    if (filterState.savedOnly && !state.savedIds.includes(l.id)) return false;
    if (q) {
      const hay = `${l.title} ${l.breed} ${l.category} ${l.location} ${seller ? seller.name : ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filterState.sort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
  else if (filterState.sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
  else if (filterState.sort === 'newest') filtered.sort((a, b) => b.createdAt - a.createdAt);

  document.getElementById('resultsLabel').textContent = `${filtered.length} ${filtered.length === 1 ? 'listing' : 'listings'} shown`;
  const grid = document.getElementById('listingsGrid');
  const empty = document.getElementById('emptyListings');

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    grid.innerHTML = filtered.map((l) => {
      const seller = getSeller(l.sellerId);
      const isSaved = state.savedIds.includes(l.id);
      const isVerified = seller && seller.status === 'verified';
      return `
        <article class="bg-white rounded-2xl border border-forest-100 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col">
          <div class="relative aspect-[4/3] bg-forest-50 overflow-hidden">
            <img src="${l.image}" alt="${escapeHTML(l.title)}" class="w-full h-full object-cover" />
            <div class="absolute top-3 left-3 flex items-center gap-1.5">
              <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-white/95 text-forest-900 shadow-sm">${escapeHTML(l.category)}</span>
              ${isVerified ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-forest-700 text-white shadow-sm flex items-center gap-1"><i data-lucide="badge-check" class="w-3 h-3"></i>Verified</span>` : ''}
            </div>
            <button data-save-id="${l.id}" class="save-btn absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 flex items-center justify-center shadow-sm">
              <i data-lucide="heart" class="w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-forest-900'}"></i>
            </button>
          </div>
          <div class="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
            <div class="space-y-2">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-bold text-base text-forest-900 leading-snug">${escapeHTML(l.title)}</h3>
                <span class="font-extrabold text-base text-forest-700 shrink-0">${formatPHP(l.price)}</span>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-forest-700">
                <span class="inline-flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i>${escapeHTML(l.location)}, Davao City</span>
                <span class="inline-flex items-center gap-1"><i data-lucide="clock" class="w-3.5 h-3.5"></i>${escapeHTML(l.age)}</span>
              </div>
              <p class="text-xs text-forest-800/90 line-clamp-2 bg-forest-50 rounded-xl p-2.5">${escapeHTML(l.health)}</p>
            </div>
            <div class="pt-2 border-t border-forest-100 flex items-center justify-between gap-2">
              <span class="text-xs font-medium text-forest-700 truncate">${escapeHTML(seller ? seller.name : '')}</span>
              <button data-detail-id="${l.id}" class="detail-btn px-4 py-2 rounded-full bg-forest-900 text-white text-xs font-bold hover:bg-forest-700 transition-colors shrink-0">View &amp; Reserve</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }
  if (window.lucide) lucide.createIcons();
}

function openDetailModal(listingId) {
  const l = getListing(listingId);
  if (!l) return;
  const seller = getSeller(l.sellerId);
  const msgs = state.messages[l.id] || [];
  const u = state.currentUser;
  document.getElementById('detailModalContent').innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12">
      <div class="md:col-span-5 bg-forest-50 p-5 space-y-4">
        <img src="${l.image}" alt="${escapeHTML(l.title)}" class="w-full aspect-[4/3] object-cover rounded-2xl shadow-sm" />
        <div class="bg-white rounded-2xl p-4 border border-forest-100 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold uppercase tracking-wider text-forest-700">Seller Info</span>
            ${seller && seller.status === 'verified' ? '<span class="px-2 py-0.5 rounded-full bg-forest-100 text-forest-900 text-[11px] font-bold">Verified</span>' : ''}
          </div>
          <div class="font-bold text-sm text-forest-900">${escapeHTML(seller ? seller.name : '')}</div>
          <div class="text-xs text-forest-700">${escapeHTML(seller ? seller.location : '')}, Davao City &bull; ${escapeHTML(seller ? seller.phone : '')}</div>
        </div>
        <button data-report-listing="${l.id}" id="reportListingBtn" class="text-xs font-semibold text-amber-700 hover:underline flex items-center gap-1">
          <i data-lucide="flag" class="w-3.5 h-3.5"></i><span>Report an issue with this listing</span>
        </button>
      </div>
      <div class="md:col-span-7 p-6 space-y-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="inline-block px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-900 text-xs font-bold mb-1">${escapeHTML(l.category)} &bull; ${escapeHTML(l.breed)}</span>
            <h2 class="text-2xl font-extrabold text-forest-900">${escapeHTML(l.title)}</h2>
          </div>
          <button id="closeDetailModalBtn" class="p-2 rounded-full hover:bg-forest-100 text-forest-900"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="flex flex-wrap items-center gap-4 text-sm">
          <span class="text-2xl font-extrabold text-forest-700">${formatPHP(l.price)}</span>
          <span class="px-3 py-1 rounded-full bg-cream border border-forest-100 text-xs font-semibold">Age: ${escapeHTML(l.age)}</span>
          <span class="px-3 py-1 rounded-full bg-cream border border-forest-100 text-xs font-semibold">Sex/Count: ${escapeHTML(l.sex || 'Available')}</span>
        </div>
        <div class="bg-forest-50 rounded-2xl p-4 border border-forest-100 space-y-1">
          <div class="text-xs font-bold uppercase tracking-wider text-forest-700">Health &amp; Care Details</div>
          <p class="text-sm text-forest-900">${escapeHTML(l.health)}</p>
        </div>
        <div class="border border-forest-100 rounded-2xl p-4 space-y-3">
          <div class="text-xs font-bold uppercase tracking-wider text-forest-700">Message Seller</div>
          <div class="space-y-2 max-h-32 overflow-y-auto text-xs">
            ${msgs.length === 0 ? '<p class="text-forest-700 italic">Start a conversation with the seller.</p>' : msgs.map((m) => `<div class="p-2.5 rounded-xl ${m.sender === 'buyer' ? 'bg-forest-900 text-white ml-6' : 'bg-forest-50 text-forest-900 mr-6'}"><div>${escapeHTML(m.text)}</div><div class="text-[10px] opacity-75 mt-0.5">${escapeHTML(m.time)}</div></div>`).join('')}
          </div>
          <form id="msgForm" data-listing-id="${l.id}" class="flex gap-2">
            <input id="msgInput" type="text" required placeholder="Ask a question..." class="flex-1 px-3 py-2 rounded-xl border border-forest-100 bg-cream/60 text-xs" />
            <button type="submit" class="px-4 py-2 rounded-xl bg-forest-100 text-forest-900 text-xs font-bold hover:bg-forest-700 hover:text-white">Send</button>
          </form>
        </div>
        <form id="reserveForm" data-listing-id="${l.id}" class="border border-forest-100 rounded-2xl p-4 bg-sand-100/50 space-y-3">
          <div class="text-xs font-bold uppercase tracking-wider text-forest-900">Request Reservation &amp; Safe Handover</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input id="resBuyerName" type="text" required value="${u ? escapeHTML(u.name) : ''}" placeholder="Your Full Name" class="px-3 py-2 rounded-xl border border-forest-100 bg-white" />
            <input id="resBuyerContact" type="text" required value="${u && u.phone ? escapeHTML(u.phone) : ''}" placeholder="Mobile Number" class="px-3 py-2 rounded-xl border border-forest-100 bg-white" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input id="resPickupDate" type="date" required value="2026-12-10" class="px-3 py-2 rounded-xl border border-forest-100 bg-white" />
            <input id="resNotes" type="text" placeholder="Pickup notes (optional)" class="px-3 py-2 rounded-xl border border-forest-100 bg-white" />
          </div>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-forest-900 text-white font-bold text-sm hover:bg-forest-700">Submit Reservation Request</button>
        </form>
      </div>
    </div>
  `;
  document.getElementById('detailModal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

document.addEventListener('click', (e) => {
  const catBtn = e.target.closest('.cat-pill');
  if (catBtn) { filterState.category = catBtn.dataset.cat; renderMarketplace(); return; }
  const saveBtn = e.target.closest('.save-btn');
  if (saveBtn) {
    const id = saveBtn.dataset.saveId;
    if (state.savedIds.includes(id)) { state.savedIds = state.savedIds.filter((x) => x !== id); showToast('Removed from saved.'); }
    else { state.savedIds.push(id); showToast('Saved to favorites.'); }
    renderMarketplace();
    return;
  }
  const detailBtn = e.target.closest('.detail-btn');
  if (detailBtn) { openDetailModal(detailBtn.dataset.detailId); return; }
  if (e.target.closest('#closeDetailModalBtn') || e.target.id === 'detailModal') { document.getElementById('detailModal').classList.add('hidden'); return; }
  if (e.target.closest('#reportListingBtn')) {
    const lid = e.target.closest('#reportListingBtn').dataset.reportListing;
    state.reports.unshift({ id: 'rep' + Date.now(), listingId: lid, reason: 'Flagged by buyer for Admin review.', status: 'open' });
    saveState();
    document.getElementById('detailModal').classList.add('hidden');
    showToast('Listing reported to Admin Panel.');
    renderMarketplace();
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'msgForm') {
    e.preventDefault();
    const lid = e.target.dataset.listingId;
    const text = document.getElementById('msgInput').value.trim();
    if (!text) return;
    if (!state.messages[lid]) state.messages[lid] = [];
    state.messages[lid].push({ sender: 'buyer', text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    saveState();
    openDetailModal(lid);
    showToast('Message sent.');
  }
  if (e.target.id === 'reserveForm') {
    e.preventDefault();
    const lid = e.target.dataset.listingId;
    state.reservations.unshift({
      id: 'r' + Date.now(),
      listingId: lid,
      buyerName: document.getElementById('resBuyerName').value.trim(),
      buyerContact: document.getElementById('resBuyerContact').value.trim(),
      pickupDate: document.getElementById('resPickupDate').value,
      notes: document.getElementById('resNotes').value.trim(),
      status: 'pending'
    });
    document.getElementById('detailModal').classList.add('hidden');
    renderMarketplace();
    showToast('Reservation submitted! View it in My Reservations.');
  }
});

document.getElementById('searchInput').addEventListener('input', (e) => { filterState.search = e.target.value; renderMarketplace(); });
document.getElementById('locationFilter').addEventListener('change', (e) => { filterState.location = e.target.value; renderMarketplace(); });
document.getElementById('sortFilter').addEventListener('change', (e) => { filterState.sort = e.target.value; renderMarketplace(); });
document.getElementById('savedOnlyBtn').addEventListener('click', () => { filterState.savedOnly = !filterState.savedOnly; renderMarketplace(); });
document.getElementById('resetFiltersBtn').addEventListener('click', () => { filterState = { search: '', category: 'All', location: 'All', sort: 'featured', savedOnly: false }; document.getElementById('searchInput').value = ''; document.getElementById('locationFilter').value = 'All'; renderMarketplace(); });

    renderMarketplace();
  }

  // 2. Login & Register (login.html)
  if (document.getElementById('customerLoginForm')) {
let isRegister = false;

function completeLogin(user) {
  state.currentUser = { id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, role: user.role, sellerId: user.sellerId || null };
  if (user.sellerId) state.activeSellerId = user.sellerId;
  saveState();
  if (user.role === 'admin') window.location.href = '/admin.html';
  else if (user.sellerId) window.location.href = '/seller.html';
  else window.location.href = '/index.html';
}

document.getElementById('authTabCustomer').addEventListener('click', () => {
  document.getElementById('customerAuthPanel').classList.remove('hidden');
  document.getElementById('adminAuthPanel').classList.add('hidden');
});
document.getElementById('authTabAdmin').addEventListener('click', () => {
  document.getElementById('adminAuthPanel').classList.remove('hidden');
  document.getElementById('customerAuthPanel').classList.add('hidden');
});
document.getElementById('toggleCustModeBtn').addEventListener('click', () => {
  isRegister = !isRegister;
  document.getElementById('customerLoginForm').classList.toggle('hidden', isRegister);
  document.getElementById('customerRegisterForm').classList.toggle('hidden', !isRegister);
  document.getElementById('custModeHeading').textContent = isRegister ? 'Create Customer Account' : 'Customer Sign In';
  document.getElementById('toggleCustModeBtn').textContent = isRegister ? 'Already have an account? Sign In' : 'New here? Create Account';
});

document.addEventListener('click', (e) => {
  const demoBtn = e.target.closest('.demo-login-btn');
  if (demoBtn) {
    const user = state.users.find((u) => u.email.toLowerCase() === demoBtn.dataset.demoEmail.toLowerCase());
    if (user) completeLogin(user);
  }
});

document.getElementById('customerLoginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('clEmail').value.trim().toLowerCase();
  const pw = document.getElementById('clPassword').value;
  const user = state.users.find((u) => u.role === 'customer' && u.email.toLowerCase() === email && u.password === pw);
  if (!user) { const err = document.getElementById('clError'); err.textContent = 'Invalid email or password.'; err.classList.remove('hidden'); return; }
  completeLogin(user);
});

document.getElementById('customerRegisterForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('crEmail').value.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === email)) {
    const err = document.getElementById('crError'); err.textContent = 'Email already exists.'; err.classList.remove('hidden'); return;
  }
  const newUser = {
    id: 'u' + Date.now(),
    name: document.getElementById('crName').value.trim(),
    email,
    password: document.getElementById('crPassword').value,
    phone: document.getElementById('crPhone').value.trim(),
    location: document.getElementById('crLocation').value,
    role: 'customer',
    sellerId: null
  };
  state.users.push(newUser);
  completeLogin(newUser);
});

document.getElementById('adminLoginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('alEmail').value.trim().toLowerCase();
  const pw = document.getElementById('alPassword').value;
  const user = state.users.find((u) => u.role === 'admin' && u.email.toLowerCase() === email && u.password === pw);
  if (!user) { const err = document.getElementById('alError'); err.textContent = 'Invalid admin credentials.'; err.classList.remove('hidden'); return; }
  completeLogin(user);
});

  }

  // 3. Seller Portal (seller.html)
  if (document.getElementById('activeSellerSelect')) {
function renderSellerPage() {
  renderSharedNav();
  const sel = document.getElementById('activeSellerSelect');
  sel.innerHTML = state.sellers.map((s) => `<option value="${s.id}" ${s.id === state.activeSellerId ? 'selected' : ''}>${escapeHTML(s.name)}</option>`).join('');
  const seller = getSeller(state.activeSellerId);
  if (!seller) return;

  const pill = document.getElementById('currentSellerStatusPill');
  pill.textContent = seller.status === 'verified' ? 'Verified Seller' : seller.status === 'pending' ? 'Pending Admin Review' : 'Rejected';
  pill.className = `px-2.5 py-0.5 rounded-full text-xs font-bold ${seller.status === 'verified' ? 'bg-forest-100 text-forest-900' : seller.status === 'pending' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900'}`;

  document.getElementById('spName').value = seller.name;
  document.getElementById('spLocation').value = seller.location;
  document.getElementById('spPhone').value = seller.phone;
  document.getElementById('spDoc').value = seller.doc;

  const sellerRes = state.reservations.filter((r) => { const l = getListing(r.listingId); return l && l.sellerId === seller.id; });
  document.getElementById('sellerReservationsList').innerHTML = sellerRes.length === 0
    ? '<p class="text-sm text-forest-700 bg-forest-50 rounded-xl p-4">No reservation requests yet.</p>'
    : sellerRes.map((r) => {
        const l = getListing(r.listingId);
        return `
          <div class="p-4 rounded-xl border border-forest-100 bg-cream/50 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="font-bold text-sm text-forest-900">${escapeHTML(l ? l.title : 'Listing')}</div>
                <div class="text-xs text-forest-700">Buyer: <strong>${escapeHTML(r.buyerName)}</strong> (${escapeHTML(r.buyerContact)}) &bull; Pickup: ${escapeHTML(r.pickupDate)}</div>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(r.status)}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              ${r.status === 'pending' ? `<button data-res-action="confirmed" data-res-id="${r.id}" class="seller-res-btn px-3 py-1.5 rounded-lg bg-forest-700 text-white text-xs font-bold">Accept</button><button data-res-action="declined" data-res-id="${r.id}" class="seller-res-btn px-3 py-1.5 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Decline</button>` : r.status === 'confirmed' ? `<button data-res-action="completed" data-res-id="${r.id}" class="seller-res-btn px-3 py-1.5 rounded-lg bg-forest-900 text-white text-xs font-bold">Mark Completed</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

  const myListings = state.listings.filter((l) => l.sellerId === seller.id);
  document.getElementById('sellerListingsList').innerHTML = myListings.length === 0
    ? '<p class="text-sm text-forest-700 bg-forest-50 rounded-xl p-4">No listings posted yet.</p>'
    : myListings.map((l) => `
        <div class="p-3.5 rounded-xl border border-forest-100 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <img src="${l.image}" alt="${escapeHTML(l.title)}" class="w-14 h-12 rounded-lg object-cover shrink-0" />
            <div class="min-w-0">
              <div class="font-bold text-sm text-forest-900 truncate">${escapeHTML(l.title)}</div>
              <div class="text-xs text-forest-700">${escapeHTML(l.category)} &bull; ${formatPHP(l.price)} &bull; ${escapeHTML(l.age)}</div>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(l.status)}</span>
            <button data-edit-listing="${l.id}" class="edit-listing-btn p-1.5 rounded-lg text-forest-700 hover:bg-forest-100"><i data-lucide="pencil" class="w-4 h-4"></i></button>
            <button data-del-listing="${l.id}" class="del-listing-btn p-1.5 rounded-lg text-rose-700 hover:bg-rose-50"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
          </div>
        </div>
      `).join('');
  if (window.lucide) lucide.createIcons();
}

document.getElementById('activeSellerSelect').addEventListener('change', (e) => { state.activeSellerId = e.target.value; renderSellerPage(); });
document.getElementById('sellerProfileForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const s = getSeller(state.activeSellerId);
  if (s) {
    s.name = document.getElementById('spName').value.trim();
    s.location = document.getElementById('spLocation').value;
    s.phone = document.getElementById('spPhone').value.trim();
    s.doc = document.getElementById('spDoc').value.trim();
    s.status = 'pending';
    renderSellerPage();
    showToast('Verification details submitted for Admin review.');
  }
});
document.getElementById('postListingForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const cat = document.getElementById('plCategory').value;
  const s = getSeller(state.activeSellerId);
  state.listings.unshift({
    id: 'l' + Date.now(), sellerId: state.activeSellerId, title: document.getElementById('plTitle').value.trim(),
    category: cat, breed: document.getElementById('plBreed').value.trim(), age: document.getElementById('plAge').value.trim(),
    sex: 'Available', price: Number(document.getElementById('plPrice').value), location: s ? s.location : 'Matina',
    health: document.getElementById('plHealth').value.trim(), image: CATEGORY_IMAGES[cat], status: 'pending', createdAt: Date.now()
  });
  e.target.reset();
  renderSellerPage();
  showToast('Listing submitted for Admin approval.');
});
document.getElementById('editListingForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const l = getListing(document.getElementById('elId').value);
  if (l) {
    l.title = document.getElementById('elTitle').value.trim();
    l.breed = document.getElementById('elBreed').value.trim();
    l.age = document.getElementById('elAge').value.trim();
    l.price = Number(document.getElementById('elPrice').value);
    l.health = document.getElementById('elHealth').value.trim();
    document.getElementById('editListingModal').classList.add('hidden');
    renderSellerPage();
    showToast('Listing updated.');
  }
});
document.getElementById('closeEditListingModal').addEventListener('click', () => document.getElementById('editListingModal').classList.add('hidden'));
document.addEventListener('click', (e) => {
  const resBtn = e.target.closest('.seller-res-btn');
  if (resBtn) { const r = state.reservations.find((x) => x.id === resBtn.dataset.resId); if (r) { r.status = resBtn.dataset.resAction; renderSellerPage(); showToast('Reservation updated.'); } return; }
  const editBtn = e.target.closest('.edit-listing-btn');
  if (editBtn) {
    const l = getListing(editBtn.dataset.editListing);
    if (l) {
      document.getElementById('elId').value = l.id; document.getElementById('elTitle').value = l.title;
      document.getElementById('elBreed').value = l.breed; document.getElementById('elAge').value = l.age;
      document.getElementById('elPrice').value = l.price; document.getElementById('elHealth').value = l.health;
      document.getElementById('editListingModal').classList.remove('hidden');
    }
    return;
  }
  const delBtn = e.target.closest('.del-listing-btn');
  if (delBtn) { state.listings = state.listings.filter((l) => l.id !== delBtn.dataset.delListing); renderSellerPage(); showToast('Listing removed.'); }
});

    renderSellerPage();
  }

  // 4. Admin Panel (admin.html)
  if (document.getElementById('adminSellersList')) {
function renderAdminPage() {
  renderSharedNav();
  document.getElementById('adminPendingSellersCount').textContent = state.sellers.filter((s) => s.status === 'pending').length;
  document.getElementById('adminPendingListingsCount').textContent = state.listings.filter((l) => l.status === 'pending').length;
  document.getElementById('adminReportsCount').textContent = state.reports.filter((r) => r.status === 'open').length;

  document.getElementById('adminSellersList').innerHTML = state.sellers.map((s) => `
    <div class="p-4 rounded-xl border border-forest-100 bg-cream/40 space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="font-bold text-sm text-forest-900">${escapeHTML(s.name)} ${!s.active ? '<span class="text-rose-700">(Suspended)</span>' : ''}</div>
          <div class="text-xs text-forest-700">${escapeHTML(s.location)}, Davao City &bull; ${escapeHTML(s.phone)}</div>
          <div class="text-xs text-forest-800 mt-1">Doc: <span class="font-medium">${escapeHTML(s.doc)}</span></div>
        </div>
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(s.status)}</span>
      </div>
      <div class="flex flex-wrap gap-2">
        ${s.status !== 'verified' ? `<button data-admin-seller="${s.id}" data-action="verified" class="admin-seller-btn px-3 py-1 rounded-lg bg-forest-700 text-white text-xs font-bold">Approve Seller</button>` : ''}
        ${s.status === 'pending' ? `<button data-admin-seller="${s.id}" data-action="rejected" class="admin-seller-btn px-3 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Reject</button>` : ''}
        <button data-toggle-seller="${s.id}" class="toggle-seller-btn px-3 py-1 rounded-lg border border-forest-200 text-xs font-semibold">${s.active ? 'Suspend Account' : 'Reactivate'}</button>
      </div>
    </div>
  `).join('');

  const sortedListings = [...state.listings].sort((a, b) => (a.status === 'pending' ? -1 : 1));
  document.getElementById('adminListingsQueue').innerHTML = sortedListings.map((l) => {
    const s = getSeller(l.sellerId);
    return `
      <div class="p-3.5 rounded-xl border border-forest-100 bg-cream/40 space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-3 min-w-0">
            <img src="${l.image}" alt="${escapeHTML(l.title)}" class="w-12 h-10 rounded-lg object-cover shrink-0" />
            <div class="min-w-0">
              <div class="font-bold text-sm text-forest-900 truncate">${escapeHTML(l.title)}</div>
              <div class="text-xs text-forest-700">${escapeHTML(s ? s.name : '')} &bull; ${formatPHP(l.price)}</div>
            </div>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(l.status)}</span>
        </div>
        <div class="flex flex-wrap gap-2">
          ${l.status !== 'approved' ? `<button data-admin-listing="${l.id}" data-action="approved" class="admin-listing-btn px-3 py-1 rounded-lg bg-forest-700 text-white text-xs font-bold">Approve Listing</button>` : ''}
          ${l.status !== 'rejected' ? `<button data-admin-listing="${l.id}" data-action="rejected" class="admin-listing-btn px-3 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Reject</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('adminReportsList').innerHTML = state.reports.length === 0
    ? '<p class="text-sm text-forest-700">No reported listings.</p>'
    : state.reports.map((rp) => {
        const l = getListing(rp.listingId);
        return `
          <div class="p-4 rounded-xl border border-forest-100 bg-cream/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="font-bold text-sm text-forest-900">${escapeHTML(l ? l.title : 'Removed Listing')} <span class="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-900">${escapeHTML(rp.status)}</span></div>
              <p class="text-xs text-forest-700 mt-0.5">${escapeHTML(rp.reason)}</p>
            </div>
            ${rp.status === 'open' ? `<div class="flex gap-2"><button data-report-id="${rp.id}" data-action="dismiss" class="admin-report-btn px-3 py-1.5 rounded-lg border border-forest-200 text-xs font-semibold">Dismiss</button><button data-report-id="${rp.id}" data-action="remove" class="admin-report-btn px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">Remove Listing</button></div>` : ''}
          </div>
        `;
      }).join('');
}

document.addEventListener('click', (e) => {
  const sBtn = e.target.closest('.admin-seller-btn');
  if (sBtn) { const s = getSeller(sBtn.dataset.adminSeller); if (s) { s.status = sBtn.dataset.action; renderAdminPage(); showToast('Seller status updated.'); } return; }
  const tBtn = e.target.closest('.toggle-seller-btn');
  if (tBtn) { const s = getSeller(tBtn.dataset.toggleSeller); if (s) { s.active = !s.active; renderAdminPage(); showToast('Account updated.'); } return; }
  const lBtn = e.target.closest('.admin-listing-btn');
  if (lBtn) { const l = getListing(lBtn.dataset.adminListing); if (l) { l.status = lBtn.dataset.action; renderAdminPage(); showToast('Listing status updated.'); } return; }
  const rBtn = e.target.closest('.admin-report-btn');
  if (rBtn) {
    const rp = state.reports.find((x) => x.id === rBtn.dataset.reportId);
    if (rp) {
      rp.status = 'resolved';
      if (rBtn.dataset.action === 'remove') state.listings = state.listings.filter((l) => l.id !== rp.listingId);
      renderAdminPage();
      showToast('Report resolved.');
    }
  }
});

    renderAdminPage();
  }

  // 5. My Reservations (reservations.html)
  if (document.getElementById('buyerReservationsList')) {
function renderReservationsPage() {
  renderSharedNav();
  const el = document.getElementById('buyerReservationsList');
  el.innerHTML = state.reservations.length === 0
    ? '<p class="text-sm text-forest-700 bg-white rounded-2xl p-6 border border-forest-100">No reservation requests yet.</p>'
    : state.reservations.map((r) => {
        const l = getListing(r.listingId);
        const s = l ? getSeller(l.sellerId) : null;
        return `
          <div class="p-5 rounded-2xl border border-forest-100 bg-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1">
              <div class="font-bold text-base text-forest-900">${escapeHTML(l ? l.title : 'Listing')} (${l ? formatPHP(l.price) : ''})</div>
              <div class="text-xs text-forest-700">Seller: ${escapeHTML(s ? s.name : '')} &bull; Pickup: ${escapeHTML(r.pickupDate)}</div>
              ${r.notes ? `<div class="text-xs text-forest-800 italic">"${escapeHTML(r.notes)}"</div>` : ''}
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="px-3 py-1 rounded-full text-xs font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(r.status)}</span>
              ${r.status === 'pending' ? `<button data-cancel-res="${r.id}" class="cancel-res-btn px-3 py-1 rounded-full bg-rose-100 text-rose-900 text-xs font-bold">Cancel</button>` : `<button data-slip-id="${r.id}" class="slip-btn px-3 py-1 rounded-full bg-forest-900 text-white text-xs font-bold">View Slip</button>`}
            </div>
          </div>
        `;
      }).join('');
}

document.addEventListener('click', (e) => {
  const cancelBtn = e.target.closest('.cancel-res-btn');
  if (cancelBtn) {
    state.reservations = state.reservations.filter((r) => r.id !== cancelBtn.dataset.cancelRes);
    renderReservationsPage();
    showToast('Reservation cancelled.');
    return;
  }
  const slipBtn = e.target.closest('.slip-btn');
  if (slipBtn) {
    const r = state.reservations.find((x) => x.id === slipBtn.dataset.slipId);
    if (r) {
      const l = getListing(r.listingId);
      const s = l ? getSeller(l.sellerId) : null;
      document.getElementById('handoverSlipContent').innerHTML = `
        <div class="p-4 rounded-2xl bg-forest-50 border border-forest-100 space-y-1.5 text-xs">
          <div><strong>Ref:</strong> ${escapeHTML(r.id.toUpperCase())}</div>
          <div><strong>Status:</strong> ${escapeHTML(r.status)}</div>
          <div><strong>Pickup Date:</strong> ${escapeHTML(r.pickupDate)}</div>
          <div><strong>Animal:</strong> ${escapeHTML(l ? l.title : '')} (${l ? formatPHP(l.price) : ''})</div>
          <div><strong>Buyer:</strong> ${escapeHTML(r.buyerName)} (${escapeHTML(r.buyerContact)})</div>
          <div><strong>Seller:</strong> ${escapeHTML(s ? s.name : '')} — ${escapeHTML(s ? s.location : '')}, Davao City</div>
        </div>
      `;
      document.getElementById('handoverSlipModal').classList.remove('hidden');
    }
  }
});

document.getElementById('closeHandoverSlipModal').addEventListener('click', () => document.getElementById('handoverSlipModal').classList.add('hidden'));
document.getElementById('printSlipBtn').addEventListener('click', () => window.print());
    renderReservationsPage();
  }
});
