const CATEGORY_IMAGES = {
  Dog: '/images/dog.jpg',
  Cat: '/images/cat.jpg',
  Chicken: '/images/chicken.jpg',
  Duck: '/images/duck.jpg',
  Rabbit: '/images/rabbit.jpg'
};

const STORAGE_KEY = 'alagamart_multipage_v2';

const DEFAULT_DATA = {
  currentUser: null,
  activeSellerId: '1',
  savedIds: ['1'],
  sellers: [
    { id: '1', userId: '2', name: 'Matina Paws & Tails Kennel', location: 'Matina', phone: '0917-412-8834', doc: 'Davao Brgy Matina Crossing Clearance #2026-104', status: 'verified', active: true },
    { id: '2', userId: '3', name: 'Calinan Heritage Backyard Farm', location: 'Calinan', phone: '0928-551-2093', doc: 'City Vet & Small Farm Registration #DAV-882', status: 'verified', active: true }
  ],
  listings: [
    { id: '1', sellerId: '1', title: 'Friendly Golden-Tan Aspin Mix Puppy', category: 'Dog', breed: 'Aspin / Lab Mix', age: '3 months', sex: 'Male', price: 2500, location: 'Matina', health: '2x 5-in-1 vaccine, dewormed twice, active appetite, vet record card ready.', image: '/images/dog.jpg', status: 'approved', createdAt: 1700000100 },
    { id: '2', sellerId: '1', title: 'Calm Ginger Tabby Domestic Cat', category: 'Cat', breed: 'Domestic Shorthair (Puspin)', age: '8 months', sex: 'Female', price: 1200, location: 'Matina', health: 'Anti-rabies & 4-in-1 vaccinated, litter-trained, indoor-raised.', image: '/images/cat.jpg', status: 'approved', createdAt: 1700000200 },
    { id: '3', sellerId: '2', title: 'Free-Range Davao Native Chickens (Trio)', category: 'Chicken', breed: 'Philippine Native (Darag-type)', age: '5 months', sex: '1 Rooster, 2 Hens', price: 1850, location: 'Calinan', health: 'NCD vaccinated, organic forage-fed, healthy plumage, ready for backyard laying.', image: '/images/chicken.jpg', status: 'approved', createdAt: 1700000300 },
    { id: '4', sellerId: '2', title: 'Pair of White Pekin Farm Ducks', category: 'Duck', breed: 'Pekin Duck', age: '4 months', sex: '1 Drake, 1 Hen', price: 1400, location: 'Mintal', health: 'Dewormed, pond-acclimated, strong foraging appetite, zero respiratory issues.', image: '/images/duck.jpg', status: 'approved', createdAt: 1700000400 },
    { id: '5', sellerId: '1', title: 'Cream & White Holland Lop Rabbit', category: 'Rabbit', breed: 'Holland Lop', age: '2.5 months', sex: 'Female', price: 1900, location: 'Buhangin', health: 'Mite-free, weaned on timothy hay & fresh greens, gentle temperament.', image: '/images/rabbit.jpg', status: 'approved', createdAt: 1700000500 }
  ],
  reservations: [
    { id: '1', listingId: '3', buyerName: 'Marco Santos', buyerContact: '0918-221-4091', pickupDate: '2026-12-09', notes: 'Prefer morning pickup around 9:00 AM near Calinan Poblacion.', status: 'confirmed' }
  ],
  messages: {},
  reports: []
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

const state = loadState();
let apiOnline = false;

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function syncFromServer() {
  try {
    const data = await apiFetch('/api/bootstrap');
    apiOnline = true;
    state.sellers = data.sellers.map((s) => ({
      id: String(s.id),
      userId: String(s.user_id),
      name: s.business_name,
      location: s.davao_district,
      phone: s.contact_number,
      doc: s.verification_doc_ref,
      status: s.verification_status,
      active: s.account_status !== 'suspended'
    }));
    if (state.sellers.length > 0 && !state.sellers.some((s) => s.id === String(state.activeSellerId))) {
      state.activeSellerId = state.sellers[0].id;
    }
    state.listings = data.listings.map((l) => ({
      id: String(l.id),
      sellerId: String(l.seller_id),
      title: l.title,
      category: l.category,
      breed: l.breed,
      age: l.age_label,
      sex: l.sex_or_count || 'Available',
      price: Number(l.price_php),
      location: l.davao_location,
      health: l.health_details,
      image: l.image_url || CATEGORY_IMAGES[l.category] || CATEGORY_IMAGES.Dog,
      status: l.approval_status,
      createdAt: new Date(l.created_at).getTime()
    }));
    state.reservations = data.reservations.map((r) => ({
      id: String(r.id),
      listingId: String(r.listing_id),
      buyerName: r.buyer_name,
      buyerContact: r.buyer_contact,
      pickupDate: String(r.pickup_date).slice(0, 10),
      notes: r.notes || '',
      status: r.status
    }));
    state.reports = data.reports.map((rp) => ({
      id: String(rp.id),
      listingId: String(rp.listing_id),
      reason: rp.reason,
      status: rp.status
    }));
    const msgMap = {};
    data.messages.forEach((m) => {
      const lid = String(m.listing_id);
      if (!msgMap[lid]) msgMap[lid] = [];
      msgMap[lid].push({
        sender: state.currentUser && String(state.currentUser.id) === String(m.sender_id) ? 'buyer' : 'seller',
        text: m.message_text,
        time: new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    });
    state.messages = msgMap;
    saveState();
  } catch (e) {
    apiOnline = false;
  }
}

const formatPHP = (n) => '₱' + Number(n).toLocaleString('en-PH');
const getSeller = (id) => state.sellers.find((s) => String(s.id) === String(id));
const getListing = (id) => state.listings.find((l) => String(l.id) === String(id));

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
      return l && String(l.sellerId) === String(state.activeSellerId) && r.status === 'pending';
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
window.addEventListener('DOMContentLoaded', async () => {
  await syncFromServer();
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

    document.addEventListener('click', async (e) => {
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
        if (apiOnline) {
          await apiFetch('/api/reports', { method: 'POST', body: JSON.stringify({ listing_id: Number(lid), reporter_id: state.currentUser ? Number(state.currentUser.id) : null, reason: 'Flagged by buyer for Admin review.' }) });
          await syncFromServer();
        } else {
          state.reports.unshift({ id: 'rep' + Date.now(), listingId: lid, reason: 'Flagged by buyer for Admin review.', status: 'open' });
        }
        document.getElementById('detailModal').classList.add('hidden');
        showToast('Listing reported to Admin Panel.');
        renderMarketplace();
      }
    });

    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'msgForm') {
        e.preventDefault();
        const lid = e.target.dataset.listingId;
        const text = document.getElementById('msgInput').value.trim();
        if (!text) return;
        const l = getListing(lid);
        const seller = l ? getSeller(l.sellerId) : null;
        if (apiOnline) {
          await apiFetch('/api/messages', {
            method: 'POST',
            body: JSON.stringify({
              listing_id: Number(lid),
              sender_id: state.currentUser ? Number(state.currentUser.id) : 4,
              receiver_id: seller ? Number(seller.userId) : 2,
              message_text: text
            })
          });
          await syncFromServer();
        } else {
          if (!state.messages[lid]) state.messages[lid] = [];
          state.messages[lid].push({ sender: 'buyer', text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
        }
        openDetailModal(lid);
        showToast('Message sent.');
      }
      if (e.target.id === 'reserveForm') {
        e.preventDefault();
        const lid = e.target.dataset.listingId;
        const payload = {
          listing_id: Number(lid),
          buyer_id: state.currentUser ? Number(state.currentUser.id) : null,
          buyer_name: document.getElementById('resBuyerName').value.trim(),
          buyer_contact: document.getElementById('resBuyerContact').value.trim(),
          pickup_date: document.getElementById('resPickupDate').value,
          notes: document.getElementById('resNotes').value.trim()
        };
        if (apiOnline) {
          await apiFetch('/api/reservations', { method: 'POST', body: JSON.stringify(payload) });
          await syncFromServer();
        } else {
          state.reservations.unshift({ id: 'r' + Date.now(), listingId: lid, buyerName: payload.buyer_name, buyerContact: payload.buyer_contact, pickupDate: payload.pickup_date, notes: payload.notes, status: 'pending' });
        }
        document.getElementById('detailModal').classList.add('hidden');
        renderMarketplace();
        showToast('Reservation saved! View it in My Reservations.');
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
      state.currentUser = {
        id: String(user.id),
        name: user.full_name || user.name,
        email: user.email,
        phone: user.phone,
        location: user.davao_district || user.location,
        role: user.role === 'buyer' ? 'customer' : user.role,
        sellerId: user.seller_id ? String(user.seller_id) : (user.sellerId || null)
      };
      if (state.currentUser.sellerId) state.activeSellerId = state.currentUser.sellerId;
      saveState();
      if (state.currentUser.role === 'admin') window.location.href = '/admin.html';
      else if (state.currentUser.sellerId) window.location.href = '/seller.html';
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

    document.addEventListener('click', async (e) => {
      const demoBtn = e.target.closest('.demo-login-btn');
      if (demoBtn) {
        const email = demoBtn.dataset.demoEmail;
        const pw = email === 'admin@alagamart.ph' ? 'admin123' : '1234';
        try {
          const data = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: pw }) });
          completeLogin(data.user);
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    document.getElementById('customerLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('clEmail').value.trim();
      const password = document.getElementById('clPassword').value;
      const errEl = document.getElementById('clError');
      try {
        const data = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
        errEl.classList.add('hidden');
        completeLogin(data.user);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    document.getElementById('customerRegisterForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('crError');
      try {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: document.getElementById('crName').value.trim(),
            email: document.getElementById('crEmail').value.trim(),
            phone: document.getElementById('crPhone').value.trim(),
            davao_district: document.getElementById('crLocation').value,
            password: document.getElementById('crPassword').value
          })
        });
        errEl.classList.add('hidden');
        completeLogin(data.user);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('alEmail').value.trim();
      const password = document.getElementById('alPassword').value;
      const errEl = document.getElementById('alError');
      try {
        const data = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
        if (data.user.role !== 'admin') throw new Error('This account is not an admin.');
        errEl.classList.add('hidden');
        completeLogin(data.user);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }

  // 3. Seller Portal (seller.html)
  if (document.getElementById('activeSellerSelect')) {
    function renderSellerPage() {
      renderSharedNav();
      const sel = document.getElementById('activeSellerSelect');
      sel.innerHTML = state.sellers.map((s) => `<option value="${s.id}" ${String(s.id) === String(state.activeSellerId) ? 'selected' : ''}>${escapeHTML(s.name)}</option>`).join('');
      const seller = getSeller(state.activeSellerId);
      if (!seller) return;

      const pill = document.getElementById('currentSellerStatusPill');
      pill.textContent = seller.status === 'verified' ? 'Verified Seller' : seller.status === 'pending' ? 'Pending Admin Review' : 'Rejected';
      pill.className = `px-2.5 py-0.5 rounded-full text-xs font-bold ${seller.status === 'verified' ? 'bg-forest-100 text-forest-900' : seller.status === 'pending' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900'}`;

      document.getElementById('spName').value = seller.name;
      document.getElementById('spLocation').value = seller.location;
      document.getElementById('spPhone').value = seller.phone;
      document.getElementById('spDoc').value = seller.doc;

      const sellerRes = state.reservations.filter((r) => { const l = getListing(r.listingId); return l && String(l.sellerId) === String(seller.id); });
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

      const myListings = state.listings.filter((l) => String(l.sellerId) === String(seller.id));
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
    document.getElementById('sellerProfileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const s = getSeller(state.activeSellerId);
      if (!s) return;
      const payload = {
        business_name: document.getElementById('spName').value.trim(),
        davao_district: document.getElementById('spLocation').value,
        contact_number: document.getElementById('spPhone').value.trim(),
        verification_doc_ref: document.getElementById('spDoc').value.trim()
      };
      if (apiOnline) {
        await apiFetch(`/api/sellers/${s.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        await syncFromServer();
      } else {
        s.name = payload.business_name; s.location = payload.davao_district; s.phone = payload.contact_number; s.doc = payload.verification_doc_ref; s.status = 'pending';
      }
      renderSellerPage();
      showToast('Verification details saved & submitted for Admin review.');
    });

    document.getElementById('postListingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const cat = document.getElementById('plCategory').value;
      const s = getSeller(state.activeSellerId);
      const payload = {
        seller_id: Number(state.activeSellerId),
        title: document.getElementById('plTitle').value.trim(),
        category: cat,
        breed: document.getElementById('plBreed').value.trim(),
        age_label: document.getElementById('plAge').value.trim(),
        sex_or_count: 'Available',
        price_php: Number(document.getElementById('plPrice').value),
        davao_location: s ? s.location : 'Matina',
        health_details: document.getElementById('plHealth').value.trim(),
        image_url: CATEGORY_IMAGES[cat]
      };
      if (apiOnline) {
        await apiFetch('/api/listings', { method: 'POST', body: JSON.stringify(payload) });
        await syncFromServer();
      } else {
        state.listings.unshift({ id: 'l' + Date.now(), sellerId: state.activeSellerId, title: payload.title, category: cat, breed: payload.breed, age: payload.age_label, sex: 'Available', price: payload.price_php, location: payload.davao_location, health: payload.health_details, image: CATEGORY_IMAGES[cat], status: 'pending', createdAt: Date.now() });
      }
      e.target.reset();
      renderSellerPage();
      showToast('Listing saved! Approve it in Admin Panel to publish.');
    });

    document.getElementById('editListingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('elId').value;
      const payload = {
        title: document.getElementById('elTitle').value.trim(),
        breed: document.getElementById('elBreed').value.trim(),
        age_label: document.getElementById('elAge').value.trim(),
        price_php: Number(document.getElementById('elPrice').value),
        health_details: document.getElementById('elHealth').value.trim()
      };
      if (apiOnline) {
        await apiFetch(`/api/listings/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        await syncFromServer();
      } else {
        const l = getListing(id);
        if (l) { l.title = payload.title; l.breed = payload.breed; l.age = payload.age_label; l.price = payload.price_php; l.health = payload.health_details; }
      }
      document.getElementById('editListingModal').classList.add('hidden');
      renderSellerPage();
      showToast('Listing updated.');
    });

    document.getElementById('closeEditListingModal').addEventListener('click', () => document.getElementById('editListingModal').classList.add('hidden'));
    document.addEventListener('click', async (e) => {
      const resBtn = e.target.closest('.seller-res-btn');
      if (resBtn) {
        const rid = resBtn.dataset.resId;
        const status = resBtn.dataset.resAction;
        if (apiOnline) {
          await apiFetch(`/api/reservations/${rid}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
          await syncFromServer();
        } else {
          const r = state.reservations.find((x) => x.id === rid);
          if (r) r.status = status;
        }
        renderSellerPage();
        showToast('Reservation updated.');
        return;
      }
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
      if (delBtn) {
        const lid = delBtn.dataset.delListing;
        if (apiOnline) {
          await apiFetch(`/api/listings/${lid}`, { method: 'DELETE' });
          await syncFromServer();
        } else {
          state.listings = state.listings.filter((l) => l.id !== lid);
        }
        renderSellerPage();
        showToast('Listing removed.');
      }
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

    document.addEventListener('click', async (e) => {
      const sBtn = e.target.closest('.admin-seller-btn');
      if (sBtn) {
        if (apiOnline) {
          await apiFetch(`/api/sellers/${sBtn.dataset.adminSeller}/verify`, { method: 'PATCH', body: JSON.stringify({ verification_status: sBtn.dataset.action, reviewed_by: 1 }) });
          await syncFromServer();
        } else {
          const s = getSeller(sBtn.dataset.adminSeller); if (s) s.status = sBtn.dataset.action;
        }
        renderAdminPage(); showToast('Seller status updated.'); return;
      }
      const tBtn = e.target.closest('.toggle-seller-btn');
      if (tBtn) {
        const s = getSeller(tBtn.dataset.toggleSeller);
        if (s) {
          const nextStatus = s.active ? 'suspended' : 'active';
          if (apiOnline) {
            await apiFetch(`/api/sellers/${s.id}/account-status`, { method: 'PATCH', body: JSON.stringify({ account_status: nextStatus }) });
            await syncFromServer();
          } else {
            s.active = !s.active;
          }
          renderAdminPage(); showToast('Account updated.');
        }
        return;
      }
      const lBtn = e.target.closest('.admin-listing-btn');
      if (lBtn) {
        if (apiOnline) {
          await apiFetch(`/api/listings/${lBtn.dataset.adminListing}/status`, { method: 'PATCH', body: JSON.stringify({ approval_status: lBtn.dataset.action, approved_by: 1 }) });
          await syncFromServer();
        } else {
          const l = getListing(lBtn.dataset.adminListing); if (l) l.status = lBtn.dataset.action;
        }
        renderAdminPage(); showToast('Listing status updated.'); return;
      }
      const rBtn = e.target.closest('.admin-report-btn');
      if (rBtn) {
        const rp = state.reports.find((x) => x.id === rBtn.dataset.reportId);
        if (rp) {
          if (apiOnline) {
            await apiFetch(`/api/reports/${rp.id}/resolve`, { method: 'PATCH', body: JSON.stringify({ action: rBtn.dataset.action, listing_id: rp.listingId }) });
            await syncFromServer();
          } else {
            rp.status = 'resolved';
            if (rBtn.dataset.action === 'remove') state.listings = state.listings.filter((l) => l.id !== rp.listingId);
          }
          renderAdminPage(); showToast('Report resolved.');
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

    document.addEventListener('click', async (e) => {
      const cancelBtn = e.target.closest('.cancel-res-btn');
      if (cancelBtn) {
        const rid = cancelBtn.dataset.cancelRes;
        if (apiOnline) {
          await apiFetch(`/api/reservations/${rid}`, { method: 'DELETE' });
          await syncFromServer();
        } else {
          state.reservations = state.reservations.filter((r) => r.id !== rid);
        }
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
              <div><strong>Ref:</strong> ${escapeHTML(String(r.id).toUpperCase())}</div>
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