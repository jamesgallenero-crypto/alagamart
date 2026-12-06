const CATEGORY_IMAGES = {
  Dog: '/images/dog.jpg',
  Cat: '/images/cat.jpg',
  Chicken: '/images/chicken.jpg',
  Duck: '/images/duck.jpg',
  Rabbit: '/images/rabbit.jpg'
};

const state = {currentUser:null,sellers:[],listings:[],reservations:[],messages:{},reports:[]};
function setUser(u) {
  state.currentUser = u ? {id:String(u.id),name:u.full_name,email:u.email,phone:u.phone || '',location:u.davao_district || 'Matina',role:u.role,sellerId:u.seller_id ? String(u.seller_id):null} : null;
}
function safeImage(value,category) {
  return typeof value==='string' && (/^\/images\/(dog|cat|chicken|duck|rabbit)\.jpg$/.test(value)||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) ? value : CATEGORY_IMAGES[category] || CATEGORY_IMAGES.Dog;
}
async function imageData(file) {
  if(!file) return null;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1200000) throw new Error('Choose a JPEG, PNG, or WebP under 1.2 MB.');
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read photo.'));reader.readAsDataURL(file);});
}
window.addEventListener('unhandledrejection',e=>{e.preventDefault();showToast(e.reason?.message || 'Request failed. Please try again.');});
function renderIcons(){document.querySelectorAll('[data-lucide]').forEach(el=>{const name=el.dataset.lucide;if(!/^[a-z0-9-]+$/.test(name))return;el.classList.add('icon','icon-'+name);el.removeAttribute('data-lucide');});}
function escapeHTML(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function formatPHP(amount) {
  return 'PHP ' + Number(amount || 0).toLocaleString('en-PH');
}

function defaultPickupDate() {
  return new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 3000);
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
    setUser(data.user);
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
    state.listings = data.listings.map((l) => ({
      id: String(l.id),
      sellerId: String(l.seller_id),
      title: l.title,
      category: l.category,
      breed: l.breed,
      age: l.age_label,
      price: Number(l.price_php),
      location: l.davao_location,
      health: l.health_details,
      image: safeImage(l.image_url,l.category),
      count: l.sex_or_count, archived:l.archived, reserved:l.reserved,
      status: l.approval_status,
      createdAt: new Date(l.created_at).getTime()
    }));
    state.reservations = data.reservations.map((r) => ({
      id: String(r.id),
      listingId: String(r.listing_id),
      buyerId: r.buyer_id ? String(r.buyer_id) : null,
      buyerName: r.buyer_name,
      buyerContact: r.buyer_contact,
      pickupDate: String(r.pickup_date).slice(0, 10),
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
        sender: state.currentUser && String(state.currentUser.id) === String(m.sender_id) ? 'You' : 'Other party',
        senderId:String(m.sender_id), receiverId:String(m.receiver_id),
        text: m.message_text,
        time: new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    });
    state.messages = msgMap;
  } catch (e) {
    state.currentUser=null; state.sellers=[]; state.listings=[]; state.reservations=[]; state.messages={}; state.reports=[];
    showToast('Database unavailable. Please refresh and try again.');
  }
}

function getSeller(id) { return state.sellers.find((s) => String(s.id) === String(id)); }
function getListing(id) { return state.listings.find((l) => String(l.id) === String(id)); }

function renderSharedNav() {
  const countEl = document.getElementById('navOrdersCount');
  if (countEl) countEl.textContent = state.reservations.filter(r=>r.buyerId===state.currentUser?.id && ['pending','confirmed'].includes(r.status)).length;
  document.querySelectorAll('nav a[href="/admin.html"]').forEach(a=>a.classList.toggle('hidden',state.currentUser?.role!=='admin'));

  const authEl = document.getElementById('navAuthArea');
  if (!authEl) return;
  if (state.currentUser) {
    authEl.innerHTML = `
      <span class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest-100 text-forest-900 text-xs font-bold">
        ${escapeHTML(state.currentUser.name)}
      </span>
      <button id="logoutBtn" class="px-3.5 py-2 rounded-full border border-forest-200 text-xs font-bold text-forest-900 hover:bg-forest-50">Sign Out</button>
    `;
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await apiFetch('/api/auth/logout',{method:'POST',body:'{}'});
      state.currentUser = null;
        window.location.href = '/index.html';
    });
  } else {
    authEl.innerHTML = `<a href="/login.html" class="px-4 py-2 rounded-full bg-forest-900 text-white text-xs font-bold hover:bg-forest-700">Sign In</a>`;
  }
  renderIcons();
}

async function initApp() {
  await syncFromServer();
  renderSharedNav();
  renderIcons();
  if(document.getElementById('adminSellersList') && state.currentUser?.role!=='admin'){document.querySelector('main').innerHTML='<div class="access-card"><h1>Administrator access required</h1><p>Sign in using your administrator account.</p><a href="/login.html">Sign in</a></div>';return;}
  if(document.getElementById('ordersList') && !state.currentUser){document.getElementById('ordersList').innerHTML='<div class="access-card"><h2>Sign in to view reservations</h2><a href="/login.html">Sign in</a></div>';return;}

  // 1. Marketplace (index.html)
  if (document.getElementById('listingsGrid')) {
    const categories = ['All', 'Dog', 'Cat', 'Chicken', 'Duck', 'Rabbit'];
    const filter = { category: 'All', search: '', location: 'All', sort: 'newest' };

    function renderMarketplace() {
      document.getElementById('categoryPills').innerHTML = categories.map((cat) => `
        <button data-cat="${cat}" class="cat-pill px-4 py-2 rounded-full text-xs font-bold transition-colors ${filter.category === cat ? 'bg-forest-900 text-white' : 'bg-white border border-forest-100 text-forest-900 hover:bg-forest-50'}">
          ${cat === 'All' ? 'All Animals' : cat + 's'}
        </button>
      `).join('');

      let list = state.listings.filter((l) => {
        const s = getSeller(l.sellerId);
        return l.status === 'approved' && !l.archived && !l.reserved && s && s.active && s.status === 'verified';
      });
      if (filter.category !== 'All') list = list.filter((l) => l.category === filter.category);
      if (filter.location !== 'All') list = list.filter((l) => l.location === filter.location);
      if (filter.search.trim()) {
        const q = filter.search.toLowerCase();
        list = list.filter((l) => (l.title + ' ' + l.breed + ' ' + l.location + ' ' + l.category).toLowerCase().includes(q));
      }
      if (filter.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
      else if (filter.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
      else list.sort((a, b) => b.createdAt - a.createdAt);

      document.getElementById('resultsLabel').textContent = `${list.length} ${list.length === 1 ? 'animal' : 'animals'} available`;
      const grid = document.getElementById('listingsGrid');
      const empty = document.getElementById('emptyListings');

      if (list.length === 0) {
        grid.innerHTML = '';
        empty.classList.remove('hidden');
      } else {
        empty.classList.add('hidden');
        grid.innerHTML = list.map((l) => {
          const s = getSeller(l.sellerId);
          return `
            <article class="bg-white rounded-2xl border border-forest-100 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col">
              <div class="relative aspect-[4/3] bg-forest-50">
                <img src="${escapeHTML(l.image)}" loading="lazy" alt="${escapeHTML(l.title)}" class="w-full h-full object-cover" />
                <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold bg-white/95 text-forest-900 shadow-sm">${escapeHTML(l.category)}</span>
                ${s && s.status === 'verified' ? '<span class="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-forest-700 text-white shadow-sm">Verified</span>' : ''}
              </div>
              <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div class="space-y-1.5">
                  <div class="flex items-start justify-between gap-2">
                    <h3 class="font-bold text-base text-forest-900 leading-snug">${escapeHTML(l.title)}</h3>
                    <span class="font-extrabold text-base text-forest-700 shrink-0">${formatPHP(l.price)}</span>
                  </div>
                  <div class="text-xs text-forest-700">${escapeHTML(l.location)}, Davao City &bull; ${escapeHTML(l.age)}</div>
                  <p class="text-xs text-forest-800/90 line-clamp-2 bg-forest-50 rounded-xl p-2.5">${escapeHTML(l.health)}</p>
                </div>
                <div class="pt-2 border-t border-forest-100 flex items-center justify-between gap-2">
                  <button data-detail-id="${l.id}" class="detail-btn px-3.5 py-2 rounded-full border border-forest-200 text-forest-900 text-xs font-bold hover:bg-forest-50">Details</button>
                  <button data-quick-order="${l.id}" class="quick-order-btn px-4 py-2 rounded-full bg-forest-900 text-white text-xs font-bold hover:bg-forest-700">Reserve</button>
                </div>
              </div>
            </article>
          `;
        }).join('');
      }
      renderIcons();
    }

    function openDetailModal(lid) {
      const l = getListing(lid);
      if (!l) return;
      const s = getSeller(l.sellerId);
      const u = state.currentUser;
      const msgs = (state.messages[l.id] || []).filter(m=>state.currentUser?.id!==s?.userId);

      document.getElementById('detailModalContent').innerHTML = `
        <div>
          <div class="relative h-60 bg-forest-50">
            <img src="${escapeHTML(l.image)}" loading="lazy" alt="${escapeHTML(l.title)}" class="w-full h-full object-cover rounded-t-3xl" />
            <button aria-label="Close animal details" id="closeModalBtn" class="absolute top-3 right-3 p-2 rounded-full bg-white/95 text-forest-900 shadow"><i data-lucide="x" class="w-5 h-5"></i></button>
          </div>
          <div class="p-6 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="text-xs font-bold text-forest-700">${escapeHTML(l.category)} &bull; ${escapeHTML(l.breed)} &bull; ${escapeHTML(l.age)}</div>
                <h2 class="text-xl font-extrabold text-forest-900">${escapeHTML(l.title)}</h2>
                <div class="text-xs text-forest-700 mt-0.5">${escapeHTML(l.count||'')}</div><div class="text-xs text-forest-700 mt-0.5">Seller: <strong>${escapeHTML(s ? s.name : 'Davao Seller')}</strong> (${escapeHTML(l.location)})</div>
              </div>
              <div class="text-xl font-extrabold text-forest-700 shrink-0">${formatPHP(l.price)}</div>
            </div>

            ${l.image.startsWith('/images/') ? '<p class="text-xs text-forest-700">Illustrative category photo. Ask the seller for an actual photo.</p>' : ''}
            <div class="bg-forest-50 rounded-2xl p-3.5 text-sm text-forest-900">
              <div class="text-xs font-bold uppercase text-forest-700 mb-1">Seller-reported health &amp; care</div>
              ${escapeHTML(l.health)}
            </div>

            ${u && u.id!==s?.userId && u.role!=='admin' ? `<form id="orderForm" data-listing-id="${l.id}" class="bg-sand-100/50 border border-forest-100 rounded-2xl p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold uppercase text-forest-900">Order / Reserve for Pickup</span>
                ${u ? `<span class="text-xs font-semibold text-forest-700">${escapeHTML(u.name)}</span>` : ''}
              </div>
              ${u ? `
                <input id="ordName" type="hidden" value="${escapeHTML(u.name)}" />
                <label class="block text-xs font-bold">Contact number<input id="ordPhone" type="tel" required maxlength="30" value="${escapeHTML(u.phone || '')}" class="w-full px-3 py-2 rounded-xl border border-forest-100 bg-white" /></label>
                <div class="flex items-center gap-2 text-xs">
                  <label class="font-bold text-forest-800">Pickup Date:</label>
                  <input id="ordDate" type="date" required min="${new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}" value="${defaultPickupDate()}" class="flex-1 px-3 py-2 rounded-xl border border-forest-100 bg-white" />
                </div>
              ` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input id="ordName" type="text" required placeholder="Your Full Name" class="px-3 py-2 rounded-xl border border-forest-100 bg-white" />
                  <input id="ordPhone" type="text" required placeholder="Mobile Number" class="px-3 py-2 rounded-xl border border-forest-100 bg-white" />
                </div>
                <input id="ordDate" type="hidden" value="${defaultPickupDate()}" />
              `}
              <button type="submit" class="w-full py-2.5 rounded-xl bg-forest-900 text-white font-bold text-sm hover:bg-forest-700">Request reservation</button>
            </form>` : `<div class="p-3 rounded-xl bg-forest-50 text-sm">${u ? "This listing cannot be reserved by your account." : '<a href="/login.html" class="font-bold underline">Sign in to reserve or contact a seller</a>'}</div>`}

            <div class="border-t border-forest-100 pt-3 space-y-2">
              <div class="text-xs font-bold text-forest-700">Quick Question for Seller</div>
              ${msgs.length > 0 ? `<div class="space-y-1.5 max-h-24 overflow-y-auto text-xs">${msgs.map((m) => `<div class="p-2 rounded-xl bg-forest-50 text-forest-900">${escapeHTML(m.sender)}: ${escapeHTML(m.text)}</div>`).join('')}</div>` : ''}
              ${u && u.id!==s?.userId ? `<form id="msgForm" data-listing-id="${l.id}" class="flex gap-2">
                <input id="msgInput" type="text" required placeholder="Ask seller a question..." class="flex-1 px-3 py-2 rounded-xl border border-forest-100 bg-cream/60 text-xs" />
                <button type="submit" class="px-4 py-2 rounded-xl bg-forest-100 text-forest-900 text-xs font-bold">Send</button>
              </form><button data-report-id="${l.id}" class="text-xs text-rose-700 font-bold underline">Report listing</button>` : ''}
            </div>
          </div>
        </div>
      `;
      document.getElementById('detailModal').classList.remove('hidden');
      renderIcons();
    }

    async function placeOrder(lid, buyerName, buyerContact, pickupDate) {
      const payload = {
        listing_id: Number(lid),
        buyer_contact: buyerContact,
        pickup_date: pickupDate,
        notes: ''
      };
      await apiFetch('/api/reservations', { method: 'POST', body: JSON.stringify(payload) });
      await syncFromServer(); renderMarketplace();
      renderSharedNav();
      document.getElementById('detailModal').classList.add('hidden');
      showToast('Reservation requested! Check Reservations.');
    }

    document.addEventListener('click', async (e) => {
      const cat = e.target.closest('.cat-pill');
      if (cat) { filter.category = cat.dataset.cat; renderMarketplace(); return; }
      const det = e.target.closest('.detail-btn');
      if (det) { openDetailModal(det.dataset.detailId); return; }
      const quick = e.target.closest('.quick-order-btn');
      if (quick) {
        const lid = quick.dataset.quickOrder;
        openDetailModal(lid);
        return;
      }
      const report=e.target.closest('[data-report-id]');
      if(report){const reason=prompt('Why are you reporting this listing?');if(reason?.trim()){await apiFetch('/api/reports',{method:'POST',body:JSON.stringify({listing_id:Number(report.dataset.reportId),reason})});showToast('Report submitted for review.');}return;}
      if (e.target.closest('#closeModalBtn') || e.target.id === 'detailModal') {
        document.getElementById('detailModal').classList.add('hidden');
      }
    });

    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'orderForm') {
        e.preventDefault();
        await placeOrder(
          e.target.dataset.listingId,
          document.getElementById('ordName').value.trim(),
          document.getElementById('ordPhone').value.trim(),
          document.getElementById('ordDate').value
        );
      }
      if (e.target.id === 'msgForm') {
        e.preventDefault();
        const lid = e.target.dataset.listingId;
        const text = document.getElementById('msgInput').value.trim();
        if (!text) return;
        const l = getListing(lid);
        const s = l ? getSeller(l.sellerId) : null;
        await apiFetch('/api/messages',{method:'POST',body:JSON.stringify({listing_id:Number(lid),message_text:text})});
        await syncFromServer();
        openDetailModal(lid);
        showToast('Message sent!');
      }
    });

    document.getElementById('searchInput').addEventListener('input', (e) => { filter.search = e.target.value; renderMarketplace(); });
    document.getElementById('locationFilter').addEventListener('change', (e) => { filter.location = e.target.value; renderMarketplace(); });
    document.getElementById('sortFilter').addEventListener('change', (e) => { filter.sort = e.target.value; renderMarketplace(); });
    renderMarketplace();
  }

  // 2. Login / Register (login.html)
  if (document.getElementById('loginForm')) {
    function finishAuth(user) {
      state.currentUser = {
        id: String(user.id),
        name: user.full_name || user.name,
        email: user.email,
        phone: user.phone || '',
        location: user.davao_district || 'Matina',
        role: user.role,
        sellerId: user.seller_id ? String(user.seller_id) : null
      };
        if (user.role === 'admin') window.location.href = '/admin.html';
      else if (user.seller_id) window.location.href = '/seller.html';
      else window.location.href = '/index.html';
    }

    document.getElementById('tabSignIn').addEventListener('click', () => {
      document.getElementById('loginForm').classList.remove('hidden');
      document.getElementById('registerForm').classList.add('hidden');
      document.getElementById('tabSignIn').className = 'py-2 rounded-xl text-sm font-bold bg-forest-900 text-white';
      document.getElementById('tabRegister').className = 'py-2 rounded-xl text-sm font-bold text-forest-900';
      document.getElementById('authHeading').textContent = 'Sign In to AlagaMart';
    });

    document.getElementById('tabRegister').addEventListener('click', () => {
      document.getElementById('registerForm').classList.remove('hidden');
      document.getElementById('loginForm').classList.add('hidden');
      document.getElementById('tabRegister').className = 'py-2 rounded-xl text-sm font-bold bg-forest-900 text-white';
      document.getElementById('tabSignIn').className = 'py-2 rounded-xl text-sm font-bold text-forest-900';
      document.getElementById('authHeading').textContent = 'Create Your Account';
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('loginError');
      try {
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('loginEmail').value.trim(),
            password: document.getElementById('loginPassword').value
          })
        });
        finishAuth(data.user);
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('hidden');
      }
    });

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('regError');
      try {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: document.getElementById('regName').value.trim(),
            phone: document.getElementById('regPhone').value.trim(),
            davao_district: document.getElementById('regDistrict').value,
            email: document.getElementById('regEmail').value.trim(),
            password: document.getElementById('regPassword').value
          })
        });
        finishAuth(data.user);
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('hidden');
      }
    });

  }

  // 3. Seller Center (seller.html)
  if (document.getElementById('sellerDashboard')) {
    let editingId=null;
    function renderSeller() {
      const needLogin = document.getElementById('sellerNeedLogin');
      const applyCard = document.getElementById('sellerApplyCard');
      const dash = document.getElementById('sellerDashboard');

      needLogin.classList.add('hidden');
      applyCard.classList.add('hidden');
      dash.classList.add('hidden');

      if (!state.currentUser) {
        needLogin.classList.remove('hidden');
        return;
      }

      const mySeller = state.sellers.find((s) => String(s.userId) === String(state.currentUser.id) || String(s.id) === String(state.currentUser.sellerId));
      if (!mySeller) {
        document.getElementById('applyLocation').value = state.currentUser.location || 'Matina';
        document.getElementById('applyPhone').value = state.currentUser.phone || '';
        applyCard.classList.remove('hidden');
        return;
      }

      state.currentUser.sellerId = mySeller.id;
        dash.classList.remove('hidden');
      document.getElementById('sellerBizTitle').textContent = mySeller.name;
      document.getElementById('sellerBizSub').textContent = `${mySeller.location}, Davao City • ${mySeller.phone}`;
      const pill = document.getElementById('sellerStatusPill');
      pill.textContent = mySeller.status === 'verified' ? 'Verified Seller' : mySeller.status === 'pending' ? 'Pending Admin Approval' : 'Rejected';
      pill.className = `px-3 py-1 rounded-full text-xs font-bold ${mySeller.status === 'verified' ? 'bg-forest-100 text-forest-900' : mySeller.status === 'pending' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900'}`;

      document.querySelectorAll('#postAnimalForm input,#postAnimalForm select,#postAnimalForm textarea,#postAnimalForm button').forEach(el=>el.disabled=mySeller.status!=='verified');
      document.getElementById('sellerPostingNotice').textContent=mySeller.status==='verified'?'Listings are reviewed before going public.':'Posting is disabled until the administrator verifies your profile.';
      document.getElementById('sellerResubmit').classList.toggle('hidden',mySeller.status==='verified');
      renderInbox(mySeller);
      const orders = state.reservations.filter((r) => {
        const l = getListing(r.listingId);
        return l && String(l.sellerId) === String(mySeller.id);
      });
      document.getElementById('sellerOrdersList').innerHTML = orders.length === 0
        ? '<p class="text-sm text-forest-700 bg-forest-50 rounded-xl p-4">No orders yet.</p>'
        : orders.map((r) => {
            const l = getListing(r.listingId);
            return `
              <div class="p-3.5 rounded-xl border border-forest-100 bg-cream/50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="font-bold text-sm text-forest-900">${escapeHTML(l ? l.title : 'Animal')}</div>
                  <div class="text-xs text-forest-700">${escapeHTML(r.buyerName)} (${escapeHTML(r.buyerContact)}) &bull; Pickup: ${escapeHTML(r.pickupDate)}</div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(r.status)}</span>
                  ${r.status === 'pending' ? `<button data-ord-id="${r.id}" data-ord-status="confirmed" class="ord-btn px-3 py-1 rounded-lg bg-forest-700 text-white text-xs font-bold">Accept</button>` : ''}
                  ${['pending','confirmed'].includes(r.status) ? `<button data-ord-id="${r.id}" data-ord-status="declined" class="ord-btn px-3 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Decline</button>` : ''}
                  ${r.status === 'confirmed' ? `<button data-ord-id="${r.id}" data-ord-status="completed" class="ord-btn px-3 py-1 rounded-lg bg-forest-900 text-white text-xs font-bold">Complete</button>` : ''}
                </div>
              </div>
            `;
          }).join('');

      const animals = state.listings.filter((l) => String(l.sellerId) === String(mySeller.id) && !l.archived);
      document.getElementById('sellerStats').textContent = animals.length+' listings · '+orders.filter(r=>r.status==='pending').length+' pending reservations · '+orders.filter(r=>r.status==='completed').length+' completed';
      document.getElementById('sellerAnimalsList').innerHTML = animals.length === 0
        ? '<p class="text-sm text-forest-700 bg-forest-50 rounded-xl p-4">No animals posted yet.</p>'
        : animals.map((l) => `
            <div class="p-3 rounded-xl border border-forest-100 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${escapeHTML(l.image)}" loading="lazy" alt="${escapeHTML(l.title)}" class="w-12 h-10 rounded-lg object-cover shrink-0" />
                <div class="min-w-0">
                  <div class="font-bold text-sm text-forest-900 truncate">${escapeHTML(l.title)}</div>
                  <div class="text-xs text-forest-700">${escapeHTML(l.category)} &bull; ${formatPHP(l.price)}</div>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(l.status)}</span>
                <button data-edit-animal="${l.id}" ${l.reserved || mySeller.status!=='verified' ? 'disabled' : ''} class="edit-animal-btn text-xs font-bold underline">Edit</button><button aria-label="Archive listing" data-del-animal="${l.id}" class="del-animal-btn p-1.5 rounded-lg text-rose-700 hover:bg-rose-50"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
              </div>
            </div>
          `).join('');
      renderIcons();
    }

    document.getElementById('applySellerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        business_name: document.getElementById('applyName').value.trim(),
        davao_district: document.getElementById('applyLocation').value,
        contact_number: document.getElementById('applyPhone').value.trim(),
        verification_doc_ref: document.getElementById('applyDoc').value.trim()
      };
      await apiFetch('/api/sellers',{method:'POST',body:JSON.stringify(payload)});
      await syncFromServer();
        renderSeller();
      showToast('Seller application sent! Admin can now approve you.');
    });

    document.getElementById('postAnimalForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const mySeller = state.sellers.find((s) => String(s.userId) === String(state.currentUser.id) || String(s.id) === String(state.currentUser.sellerId));
      if (!mySeller) return;
      const cat = document.getElementById('postCategory').value;
      const payload = {
        title: document.getElementById('postTitle').value.trim(),
        category: cat,
        breed: document.getElementById('postBreed').value.trim(),
        age_label: document.getElementById('postAge').value.trim(),
        price_php: Number(document.getElementById('postPrice').value),
        health_details: document.getElementById('postHealth').value.trim(),
        sex_or_count:document.getElementById('postCount').value.trim(),
        image_url: await imageData(document.getElementById('postImage').files[0]) || (editingId && getListing(editingId)?.category===cat ? getListing(editingId).image : CATEGORY_IMAGES[cat])
      };
      await apiFetch(editingId ? '/api/listings/'+editingId : '/api/listings',{method:editingId?'PUT':'POST',body:JSON.stringify(payload)});
      editingId=null;document.getElementById('postSubmit').textContent='Post Animal';
      await syncFromServer();
      e.target.reset();
      renderSeller();
      showToast('Listing submitted for administrator review.');
    });

    document.addEventListener('click', async (e) => {
      const edit=e.target.closest('.edit-animal-btn');
      if(edit){const l=getListing(edit.dataset.editAnimal);editingId=l.id;for(const [key,val] of Object.entries({postTitle:l.title,postCategory:l.category,postPrice:l.price,postBreed:l.breed,postAge:l.age,postHealth:l.health,postCount:l.count||''}))document.getElementById(key).value=val;document.getElementById('postSubmit').textContent='Save changes for review';document.getElementById('postAnimalForm').scrollIntoView({behavior:'smooth'});return;}
      if(e.target.closest('#sellerResubmit')){const s=state.sellers.find(x=>x.userId===state.currentUser.id);document.getElementById('sellerDashboard').classList.add('hidden');document.getElementById('sellerApplyCard').classList.remove('hidden');for(const [key,val] of Object.entries({applyName:s.name,applyLocation:s.location,applyPhone:s.phone,applyDoc:s.doc}))document.getElementById(key).value=val||'';return;}
      const reply=e.target.closest('[data-reply-to]');
      if(reply){const message_text=prompt('Reply to buyer');if(message_text?.trim()){await apiFetch('/api/messages',{method:'POST',body:JSON.stringify({listing_id:Number(reply.dataset.replyListing),receiver_id:Number(reply.dataset.replyTo),message_text})});await syncFromServer();renderSeller();showToast('Reply sent.');}return;}
      const ordBtn = e.target.closest('.ord-btn');
      if (ordBtn) {
        await apiFetch(`/api/reservations/${ordBtn.dataset.ordId}/status`, { method: 'PATCH', body: JSON.stringify({ status: ordBtn.dataset.ordStatus }) });
        await syncFromServer();
        renderSeller();
        showToast('Order updated.');
      }
      const delBtn = e.target.closest('.del-animal-btn');
      if (delBtn && confirm('Archive this listing? Existing reservation history will be preserved.')) {
        await apiFetch(`/api/listings/${delBtn.dataset.delAnimal}`, { method: 'DELETE' });
        await syncFromServer();
        renderSeller();
        showToast('Animal removed.');
      }
    });

    function renderInbox(mySeller){
      const el=document.getElementById('sellerInbox');
      const threads={};
      for(const [lid,msgs] of Object.entries(state.messages)){
        const l=getListing(lid);if(!l||l.sellerId!==mySeller.id)continue;
        for(const m of msgs){const partner=m.senderId===state.currentUser.id?m.receiverId:m.senderId;const key=lid+':'+partner;(threads[key]??={lid,partner,title:l.title,msgs:[]}).msgs.push(m);}
      }
      el.innerHTML=Object.values(threads).map(t=>`<div class="p-3 border border-forest-100 rounded-xl"><strong>${escapeHTML(t.title)}</strong><p class="text-xs">Buyer #${escapeHTML(t.partner)}</p><div class="space-y-1 my-2">${t.msgs.map(m=>`<p class="text-xs">${escapeHTML(m.sender)}: ${escapeHTML(m.text)}</p>`).join('')}</div><button class="text-xs font-bold underline" data-reply-listing="${t.lid}" data-reply-to="${t.partner}">Reply</button></div>`).join('') || '<p class="text-sm text-forest-700">No messages yet.</p>';
    }
    renderSeller();
  }

  // 4. My Orders (reservations.html)
  if (document.getElementById('ordersList')) {
    function renderBuyerInbox(){
      const el=document.getElementById('buyerInbox'); if(!el)return;
      const threads=Object.entries(state.messages).filter(([lid])=>getSeller(getListing(lid)?.sellerId)?.userId!==state.currentUser.id);
      el.innerHTML=threads.map(([lid,msgs])=>`<div class="p-3 rounded-xl border border-forest-100"><strong>${escapeHTML(getListing(lid)?.title||'Animal inquiry')}</strong><div class="my-2 space-y-1">${msgs.map(m=>`<p class="text-xs">${escapeHTML(m.sender)}: ${escapeHTML(m.text)}</p>`).join('')}</div><button data-buyer-reply="${lid}" class="text-xs font-bold underline">Reply</button></div>`).join('')||'<p class="text-sm text-forest-700">No inquiries yet.</p>';
    }
    function renderOrders() {
      const el = document.getElementById('ordersList');
      const mine=state.reservations.filter(r=>r.buyerId===state.currentUser?.id);
      renderBuyerInbox();
      if (mine.length === 0) {
        el.innerHTML = '<div class="bg-white rounded-2xl border border-forest-100 p-8 text-center text-sm text-forest-700">No orders yet. Browse the marketplace to order an animal!</div>';
        return;
      }
      el.innerHTML = mine.map((r) => {
        const l = getListing(r.listingId);
        const s = l ? getSeller(l.sellerId) : null;
        return `
          <div data-reservation-card="${r.id}" class="bg-white rounded-2xl border border-forest-100 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-3.5">
              ${l ? `<img src="${escapeHTML(l.image)}" loading="lazy" class="w-16 h-14 rounded-xl object-cover shrink-0" />` : ''}
              <div>
                <div class="font-bold text-forest-900">${escapeHTML(l ? l.title : 'Animal')}</div>
                <div class="text-xs text-forest-700">${escapeHTML(s ? s.name : 'Seller')} &bull; Pickup: ${escapeHTML(r.pickupDate)}</div>
                <div class="text-xs font-bold text-forest-700 mt-0.5">${l ? formatPHP(l.price) : ''}</div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-3 py-1 rounded-full text-xs font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(r.status)}</span>
              ${['confirmed','completed'].includes(r.status) ? `<button data-print-reservation="${r.id}" class="px-3 py-1.5 rounded-lg border border-forest-200 text-xs font-bold">Print slip</button>` : ''}
              ${['pending','confirmed'].includes(r.status) ? `<button data-cancel-ord="${r.id}" class="cancel-ord-btn px-3 py-1.5 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Cancel</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    document.addEventListener('click', async (e) => {
      const print=e.target.closest('[data-print-reservation]');
      if(print){const r=state.reservations.find(x=>x.id===print.dataset.printReservation);const l=getListing(r.listingId);const seller=getSeller(l?.sellerId);const slip=document.createElement("section");slip.id="printSlip";slip.innerHTML=`<h1>AlagaMart • Local handover slip</h1><p>Reservation #${escapeHTML(r.id)} — ${escapeHTML(r.status)}</p><hr/><p><strong>Animal:</strong> ${escapeHTML(l?.title||"Animal")}</p><p><strong>Seller:</strong> ${escapeHTML(seller?.name||"Seller")}</p><p><strong>Buyer:</strong> ${escapeHTML(r.buyerName)}</p><p><strong>Pickup date:</strong> ${escapeHTML(r.pickupDate)}</p><p><strong>Location:</strong> ${escapeHTML(l?.location||"Davao City")}</p><p><strong>Listed price:</strong> ${formatPHP(l?.price)}</p><p>Confirm animal health records and handover details with the seller. This is not a payment receipt.</p><p>Buyer signature: __________________</p><p>Seller signature: __________________</p>`;document.body.append(slip);window.print();slip.remove();return;}
      const reply=e.target.closest('[data-buyer-reply]');
      if(reply){const message_text=prompt('Message to seller');if(message_text?.trim()){await apiFetch('/api/messages',{method:'POST',body:JSON.stringify({listing_id:Number(reply.dataset.buyerReply),message_text})});await syncFromServer();renderOrders();showToast('Message sent.');}return;}
      const btn = e.target.closest('.cancel-ord-btn');
      if (!btn) return;
      if(!confirm('Cancel this reservation?'))return;
      await apiFetch(`/api/reservations/${btn.dataset.cancelOrd}`,{method:'DELETE'});
      await syncFromServer();
      renderSharedNav();
      renderOrders();
      showToast('Reservation cancelled.');
    });

    renderOrders();
  }

  // 5. Admin Panel (admin.html)
  if (document.getElementById('adminSellersList')) {
    function renderAdmin() {
      document.getElementById('adminPendingSellersCount').textContent = state.sellers.filter((s) => s.status === 'pending').length;
      document.getElementById('adminPendingListingsCount').textContent = state.listings.filter((l) => l.status === 'pending').length;
      document.getElementById('adminReportsCount').textContent = state.reports.filter((r) => r.status === 'open').length;

      const sellersSorted = [...state.sellers].sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending'));
      document.getElementById('adminSellersList').innerHTML = sellersSorted.map((s) => `
        <div class="p-3.5 rounded-xl border border-forest-100 bg-cream/40 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="font-bold text-sm text-forest-900">${escapeHTML(s.name)} ${!s.active ? '<span class="text-rose-700">(Suspended)</span>' : ''}</div>
              <div class="text-xs text-forest-700">${escapeHTML(s.location)} &bull; ${escapeHTML(s.phone)}</div>
              <div class="text-xs text-forest-800 mt-0.5">Doc: ${escapeHTML(s.doc)}</div>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(s.status)}</span>
          </div>
          <div class="flex flex-wrap gap-2">
            ${s.status !== 'verified' ? `<button data-seller-id="${s.id}" data-action="verified" class="adm-seller-btn px-3 py-1 rounded-lg bg-forest-700 text-white text-xs font-bold">Approve Seller</button>` : ''}
            ${s.status === 'pending' ? `<button data-seller-id="${s.id}" data-action="rejected" class="adm-seller-btn px-3 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Reject</button>` : ''}
            <button data-toggle-seller="${s.id}" class="adm-toggle-btn px-3 py-1 rounded-lg border border-forest-200 text-xs font-semibold">${s.active ? 'Suspend' : 'Reactivate'}</button>
          </div>
        </div>
      `).join('') || '<p class="text-sm text-forest-700">No seller applications yet.</p>';

      const listingsSorted = [...state.listings].sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending'));
      document.getElementById('adminListingsQueue').innerHTML = listingsSorted.map((l) => {
        const s = getSeller(l.sellerId);
        return `
          <div class="p-3.5 rounded-xl border border-forest-100 bg-cream/40 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${escapeHTML(l.image)}" loading="lazy" class="w-12 h-10 rounded-lg object-cover shrink-0" />
                <div class="min-w-0">
                  <div class="font-bold text-sm text-forest-900 truncate">${escapeHTML(l.title)}</div>
                  <div class="text-xs text-forest-700">${escapeHTML(s ? s.name : 'Seller')} &bull; ${formatPHP(l.price)}</div>
                </div>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize bg-forest-100 text-forest-900">${escapeHTML(l.status)}</span>
            </div>
            <div class="text-xs text-forest-800 space-y-1"><p><strong>${escapeHTML(l.category)}</strong> · ${escapeHTML(l.breed)} · ${escapeHTML(l.age)} · ${escapeHTML(l.location)}</p><p><strong>Seller-reported health:</strong> ${escapeHTML(l.health)}</p></div>
            <div class="flex flex-wrap gap-2">
              ${l.status !== 'approved' ? `<button data-listing-id="${l.id}" data-action="approved" class="adm-listing-btn px-3 py-1 rounded-lg bg-forest-700 text-white text-xs font-bold">Approve</button>` : ''}
              ${l.status !== 'rejected' ? `<button data-listing-id="${l.id}" data-action="rejected" class="adm-listing-btn px-3 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">Reject</button>` : ''}
              <button data-del-listing="${l.id}" class="adm-del-btn px-3 py-1 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold">Delete</button>
            </div>
          </div>
        `;
      }).join('') || '<p class="text-sm text-forest-700">No listings awaiting review.</p>';

      document.getElementById('adminReportsList').innerHTML = state.reports.length === 0
        ? '<p class="text-sm text-forest-700">No reports submitted.</p>'
        : state.reports.map((r) => `
            <div class="p-3 rounded-xl border border-forest-100 flex items-center justify-between gap-2 text-xs">
              <div><strong>Report #${escapeHTML(r.id)}:</strong> ${escapeHTML(r.reason)} (${escapeHTML(r.status)})</div>
              ${r.status === 'open' ? `<button data-rep-id="${r.id}" class="adm-rep-btn px-3 py-1 rounded-lg bg-forest-900 text-white font-bold">Resolve</button>` : ''}
            </div>
          `).join('');
    }

    document.addEventListener('click', async (e) => {
      const sBtn = e.target.closest('.adm-seller-btn');
      if (sBtn) {
        await apiFetch(`/api/sellers/${sBtn.dataset.sellerId}/verify`, { method: 'PATCH', body: JSON.stringify({ verification_status: sBtn.dataset.action,  }) });
        await syncFromServer();
        renderAdmin();
        showToast('Seller status updated.');
      }
      const tBtn = e.target.closest('.adm-toggle-btn');
      if (tBtn) {
        const s = getSeller(tBtn.dataset.toggleSeller);
        if (s) {
          await apiFetch(`/api/sellers/${s.id}/account-status`, { method: 'PATCH', body: JSON.stringify({ account_status: s.active ? 'suspended' : 'active' }) });
          await syncFromServer();
          renderAdmin();
          showToast('Account status updated.');
        }
      }
      const lBtn = e.target.closest('.adm-listing-btn');
      if (lBtn) {
        await apiFetch(`/api/listings/${lBtn.dataset.listingId}/status`, { method: 'PATCH', body: JSON.stringify({ approval_status: lBtn.dataset.action,  }) });
        await syncFromServer();
        renderAdmin();
        showToast('Animal listing updated.');
      }
      const dBtn = e.target.closest('.adm-del-btn');
      if (dBtn && confirm("Archive this listing?")) {
        await apiFetch(`/api/listings/${dBtn.dataset.delListing}`, { method: 'DELETE' });
        await syncFromServer();
        renderAdmin();
        showToast('Animal listing deleted.');
      }
      const rBtn = e.target.closest('.adm-rep-btn');
      if (rBtn) {
        await apiFetch(`/api/reports/${rBtn.dataset.repId}/resolve`, { method: 'PATCH', body: JSON.stringify({ action: 'dismiss' }) });
        await syncFromServer();
        renderAdmin();
        showToast('Report resolved.');
      }
    });

    renderAdmin();
  }
}

document.addEventListener('submit',e=>{
  const form=e.target; if(form.dataset.busy==='1'){e.preventDefault();e.stopImmediatePropagation();return;}
  form.dataset.busy='1';const btn=form.querySelector('button[type=submit]');if(btn)btn.disabled=true;
  setTimeout(()=>{delete form.dataset.busy;if(btn)btn.disabled=false;},1500);
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('detailModal')?.classList.add('hidden');});
document.addEventListener('DOMContentLoaded', initApp);
