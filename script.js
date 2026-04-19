/* UNIT3 - CORE INTERACTIONS & INFINITE WALL (v19 - CLEANED UP) */

const SUPABASE_URL = 'https://ntboxjnkynqykujtckwi.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50Ym94am5reW5xeWt1anRja3dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1ODEwNzAsImV4cCI6MjA4NDE1NzA3MH0.K1_uuB1en4bZwcwYnFpTP7WhqLEzHc7HilJ9skqLHtE';
let supabaseClient = null;
let currentUser = null;
let currentAccessToken = null; // Stored when session is known — used for edge function calls
let cart = []; // MUST BE INITIALIZED FOR ADDTOCART TO WORK

// Returns auth header for edge function calls — uses stored token, not async getSession()
function getAuthHeaders() {
    if (!currentAccessToken) return {};
    return { Authorization: `Bearer ${currentAccessToken}` };
}

// Stub for Connects initialization — actual initialization happens in connects.html iframe
function initConnects() {
    // Connects drawer loads connects.html as an iframe, which self-initializes on DOMContentLoaded
    // This stub exists to prevent "undefined function" errors if called from main script
}

document.addEventListener('DOMContentLoaded', () => {
    // Initialize Supabase if keys are present
    if (typeof supabase !== 'undefined' && SUPABASE_URL !== 'YOUR_SUPABASE_URL') {
        const { createClient } = supabase;
        supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);
        checkUser();
    }

    setupLogoInteraction();
    setupNavigation();
    setupMarketplace();
    setupDraggableDrawers();

    // Initial Render
    renderWallForPillar('latest');
    renderWallForPillar('creates');
    renderWallForPillar('curates');
    renderWallForPillar('connects');

    // Time-aware location dot
    updateLocationStatus();
    setInterval(updateLocationStatus, 60000);
});

/* ============================================
   0. AUTHENTICATION
   ============================================ */
async function checkUser() {
    if (!supabaseClient) return;

    const { data: { session } } = await supabaseClient.auth.getSession();

    supabaseClient.auth.onAuthStateChange(async (event, session) => {
        if (session) {
            currentUser = session.user;
            currentAccessToken = session.access_token;
            document.body.classList.add('logged-in');
            const icon = document.querySelector('.account-icon');
            if (icon) {
                icon.style.borderColor = 'limegreen';
                icon.title = 'My Account';
            }
            populateAccountDrawer();
            await syncSquareProfile(currentUser);
            loadConfigFromCloud();
        } else {
            currentUser = null;
            currentAccessToken = null;
            document.body.classList.remove('logged-in');
            const icon = document.querySelector('.account-icon');
            if (icon) {
                icon.style.borderColor = '';
                icon.title = 'Login';
            }
        }
    });

    if (session) {
        currentUser = session.user;
        currentAccessToken = session.access_token;
        document.body.classList.add('logged-in');
        const icon = document.querySelector('.account-icon');
        if (icon) {
            icon.style.borderColor = 'limegreen';
            icon.title = 'My Account';
        }
        populateAccountDrawer();
        loadConfigFromCloud();
    }
}

async function syncSquareProfile(user) {

    try {
        const headers = getAuthHeaders();
        const { data, error } = await supabaseClient.functions.invoke('square-customer', {
            headers,
            body: {
                email: user.email,
                firstName: user.user_metadata?.full_name?.split(' ')[0] || '',
                lastName: user.user_metadata?.full_name?.split(' ')[1] || ''
            }
        });

        if (!error && data) {
            // Save the profile globally so the Account Drawer can read it
            window.squareProfile = data.customer;

            // Re-render the drawer to show the actual ID instead of SYNCING...
            populateAccountDrawer();

            // Fetch live UNITS (loyalty points) balance using the resulting Customer ID
            if (data.customer && data.customer.id) {
                syncSquareLoyalty(data.customer.id);
            }

            if (data.status === 'created') {
                showNotification("Account Created! You are now a registered member in our shop system.");
            }
        } else {
            console.warn("Square Sync failed:", error);
        }

    } catch (err) {
        console.error("Square Sync Error:", err);
    }
}

async function syncSquareLoyalty(customerId) {
    if (!customerId) return;
    try {
        const headers = getAuthHeaders();
        const { data, error } = await supabaseClient.functions.invoke('square-loyalty', {
            headers,
            body: { customerId }
        });

        if (!error && data) {
            const loyaltyEl = document.getElementById('account-loyalty-balance');
            if (loyaltyEl) {
                loyaltyEl.textContent = data.balance !== undefined ? data.balance : '0';
            }
        }
    } catch (err) {
        console.error("Square Loyalty Sync Error:", err);
    }
}

function openAuthDrawer(mode = 'login') {
    openDrawer('auth');
    switchAuthMode(mode);
}

function switchAuthMode(mode) {
    const title = document.getElementById('auth-title');
    const loginForm = document.getElementById('auth-form-login');
    const signupForm = document.getElementById('auth-form-signup');
    const tabs = document.querySelectorAll('.auth-tab');

    if (mode === 'login') {
        title.textContent = 'LOGIN';
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
        tabs[0].style.borderBottom = '2px solid white';
        tabs[0].style.opacity = '1';
        tabs[1].style.borderBottom = 'none';
        tabs[1].style.opacity = '0.5';
    } else {
        title.textContent = 'SIGN UP';
        loginForm.style.display = 'none';
        signupForm.style.display = 'block';
        tabs[1].style.borderBottom = '2px solid white';
        tabs[1].style.opacity = '1';
        tabs[0].style.borderBottom = 'none';
        tabs[0].style.opacity = '0.5';
    }
}

async function handleLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        showNotification("Please fill in both fields.", "error");
        return;
    }

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

    if (error) {
        showNotification("Login Error: " + error.message, "error");
    } else {
        closeAllDrawers();
    }
}

async function handleSignUp() {
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;
    const confirmPass = document.getElementById('signup-password-confirm').value;

    if (!email || !password || !name) {
        showNotification("Please fill in all fields.", "error");
        return;
    }
    if (password !== confirmPass) {
        showNotification("Passwords do not match.", "error");
        return;
    }

    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
            data: { full_name: name },
            emailRedirectTo: window.location.origin
        }
    });

    if (error) {
        showNotification("Sign Up Error: " + error.message, "error");
    } else {
        showNotification("Account Created! Please check your email to confirm your address.");
    }
}

async function signInWithGoogle() {
    if (!supabaseClient) {
        showNotification("Supabase not configured!", "error");
        return;
    }
    const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href }
    });
    if (error) showNotification("Google Login Error: " + error.message, "error");
}

async function signIn() {
    openAuthDrawer('login');
}

async function signOut() {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
    closeAllDrawers();
}

window.openAccountOrAuth = function () {
    try {
        if (currentUser) {
            window.openDrawer('account');
        } else {
            openAuthDrawer('login');
        }
    } catch (err) {
        showNotification("ACCOUNT OPEN ERROR: " + err.message + "\nLine: " + err.stack, "error");
        console.error("ACCOUNT OPEN ERROR:", err);
    }
};

function populateAccountDrawer() {
    if (!currentUser) return;

    // We do NOT inject the profile pic into the small icon anymore since the new design features
    // a large profile pic in the drawer itself. However, we'll ensure the drawer large pic is hydrated:
    const picContainer = document.querySelector('#drawer-account .profile-pic-large');
    if (picContainer) {
        const avatar = currentUser.user_metadata?.avatar_url;
        if (avatar) {
            picContainer.innerHTML = `<img src="${avatar}" style="width:100%; height:100%; object-fit:cover; border-radius:50%; pointer-events:none;">`;
        } else {
            picContainer.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
        }
    }

    // Also inject the profile pic into the small floating account icon if we wish,
    // but we MUST ensure it cannot absorb clicks!
    const smallIconSrc = document.querySelector('.account-icon');
    if (smallIconSrc) {
        const avatar = currentUser.user_metadata?.avatar_url;
        if (avatar) {
            smallIconSrc.innerHTML = `<img src="${avatar}" style="width:100%; height:100%; object-fit:cover; border-radius:50%; pointer-events:none;">`;
        } else {
            smallIconSrc.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
        }
    }

    const nameEl = document.getElementById('account-name');
    if (nameEl) nameEl.textContent = currentUser.user_metadata?.full_name || 'Member';

    const emailEl = document.getElementById('account-email');
    if (emailEl) emailEl.textContent = currentUser.email;

    const squareEl = document.getElementById('account-square-id');
    const qrContainer = document.getElementById('qrcode-container');

    if (window.squareProfile) {
        // Show truncated actual Square ID (Full ID is too long)
        const shortId = window.squareProfile.id.substring(0, 12) + "...";
        if (squareEl) squareEl.textContent = shortId;

        // Generate QR Code if it hasn't been drawn yet
        if (qrContainer && qrContainer.innerHTML.trim() === '') {
            new QRCode(qrContainer, {
                text: window.squareProfile.id,
                width: 120,
                height: 120,
                colorDark: "#000000",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.H
            });
        }
    } else {
        if (squareEl) squareEl.textContent = "SYNCING...";
        if (qrContainer) qrContainer.innerHTML = ''; // Clear while syncing
    }

    // Fetch Saved Connections
    if (window.fetchSavedConnections) {
        window.fetchSavedConnections();
    }
}

/* ============================================
   1. LOGO INTERACTION
   ============================================ */
function setupLogoInteraction() {
    const logoNumber = document.querySelector('.logo-number');
    let isUnit3 = true;
    let clickCount = 0;
    let clickTimer = null;

    logoNumber.addEventListener('click', () => {
        // Toggle 3 ↔ E
        logoNumber.classList.add('rotating');
        setTimeout(() => {
            logoNumber.textContent = isUnit3 ? 'E' : '3';
            isUnit3 = !isUnit3;
        }, 300);
        setTimeout(() => {
            logoNumber.classList.remove('rotating');
        }, 600);

        // Easter egg: 5 clicks within 3 seconds opens game
        clickCount++;
        clearTimeout(clickTimer);
        if (clickCount >= 5) {
            clickCount = 0;
            openGameModal();
        } else {
            clickTimer = setTimeout(() => { clickCount = 0; }, 3000);
        }
    });
}

/* ============================================
   2. DRAWER NAVIGATION
   ============================================ */
function setupNavigation() {
    // Basic toggles handled via inline onclicks
}

window.openDrawer = function (pillarName) {
    if (document.body.classList.contains('edit-mode')) return;

    document.querySelectorAll('.drawer').forEach(d => {
        if (d.id !== `drawer-${pillarName}`) {
            d.classList.remove('active');
        }
    });

    const drawer = document.getElementById(`drawer-${pillarName}`);
    if (drawer) {
        drawer.classList.add('active');
        // Initialize Connects V10 logic if opening the Connects drawer
        if (pillarName === 'connects' && typeof initConnects === 'function' && !window.connectsInitialized) {
            initConnects();
            window.connectsInitialized = true;
        }
    }

    document.body.classList.add('drawer-open');

    document.querySelectorAll('.pillar-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.pillar === pillarName) {
            btn.classList.add('active');
        }
    });

    if (drawer && !drawer.classList.contains('width-small') &&
        !drawer.classList.contains('width-medium') &&
        !drawer.classList.contains('width-large')) {
        drawer.classList.add('width-medium');
    }
};

window.closeAllDrawers = function (closeSpace = true) {
    document.querySelectorAll('.drawer').forEach(d => d.classList.remove('active'));
    document.body.classList.remove('drawer-open');
    document.querySelectorAll('.pillar-btn').forEach(btn => btn.classList.remove('active'));

    // Also close latest feed if open
    const latestFeed = document.getElementById('drawer-latest');
    if (latestFeed) latestFeed.classList.remove('active');

    // Fix: Also ensure Space Viewer overlays close when standard drawers open
    if (closeSpace) {
        const spaceViewer = document.getElementById('space-viewer');
        const spaceBackdrop = document.getElementById('space-backdrop');
        if (spaceViewer) spaceViewer.classList.remove('active');
        if (spaceBackdrop) spaceBackdrop.classList.remove('active');
    }
};

/* ============================================
   LATEST FEED TOGGLE (Independent of Drawers)
   ============================================ */
window.toggleLatestFeed = function () {
    const feed = document.getElementById('drawer-latest');
    if (feed) {
        feed.classList.toggle('active');
        if (feed.classList.contains('active')) {
            closeAllDrawers(); // Ensure other drawers close
            feed.classList.add('active'); // Re-add since closeAllDrawers removes it
        }
    }
};

/* ============================================
   OUR SPACE VIEWER TOGGLE
   ============================================ */
window.toggleSpaceViewer = function () {
    const viewer = document.getElementById('space-viewer');
    const backdrop = document.getElementById('space-backdrop');
    if (!viewer) return;

    const opening = !viewer.classList.contains('active');
    viewer.classList.toggle('active');
    if (backdrop) backdrop.classList.toggle('active');

    if (opening) {
        // Close other overlays but KEEP space viewer open
        closeAllDrawers(false);
        const latestFeed = document.getElementById('drawer-latest');
        if (latestFeed) latestFeed.classList.remove('active');
    }
};

window.switchSpaceView = function (view) {
    const panel2d = document.getElementById('space-2d');
    const panel3d = document.getElementById('space-3d');
    if (!panel2d || !panel3d) return;

    // Toggle panels
    panel2d.classList.toggle('space-panel-active', view === '2d');
    panel3d.classList.toggle('space-panel-active', view === '3d');

    // Toggle button states
    document.querySelectorAll('.space-toggle-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });
};

/* ============================================
   LOCATION STATUS TIME CHECK (London GMT/BST)
   ============================================ */
function updateLocationStatus() {
    const statusDot = document.getElementById('status-dot');
    if (!statusDot) return;

    try {
        const options = { timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false };
        const formatter = new Intl.DateTimeFormat('en-GB', options);
        const parts = formatter.formatToParts(new Date());

        let weekdayStr = '', hourStr = '', minuteStr = '';
        parts.forEach(part => {
            if (part.type === 'weekday') weekdayStr = part.value;
            if (part.type === 'hour') hourStr = part.value;
            if (part.type === 'minute') minuteStr = part.value;
        });

        let currentHour = parseInt(hourStr, 10);
        let currentMinute = parseInt(minuteStr, 10);

        if (currentHour === 24) currentHour = 0;

        const currentTime = currentHour + (currentMinute / 60);

        // Based on Google Business profile for UNIT3 N15
        const schedule = {
            'Sun': { open: 10.5, close: 17 }, // 10:30am - 5pm
            'Mon': null,                      // Closed
            'Tue': { open: 9, close: 17 },    // 9am - 5pm
            'Wed': { open: 9, close: 17 },    // 9am - 5pm
            'Thu': { open: 9, close: 22 },    // 9am - 10pm
            'Fri': { open: 9, close: 23 },    // 9am - 11pm
            'Sat': { open: 9, close: 23 }     // 9am - 11pm
        };

        const todayHours = schedule[weekdayStr];
        let isOpen = false;

        if (todayHours !== null && currentTime >= todayHours.open && currentTime < todayHours.close) {
            isOpen = true;
        }

        if (isOpen) {
            statusDot.style.color = '#00ff00'; // Green
            statusDot.title = 'Open Now';
        } else {
            statusDot.style.color = '#ff4444'; // Red
            statusDot.title = 'Closed';
        }
    } catch (e) {
        console.error("Time zone feature not supported in this browser environment.", e);
        statusDot.style.color = '#00ff00'; // Fallback to green
    }
}

/* ============================================
   DRAGGABLE DRAWER LOGIC
   ============================================ */
function setupDraggableDrawers() {
    let isDragging = false;
    let currentDrawer = null;

    document.querySelectorAll('.drag-handle').forEach(handle => {
        handle.addEventListener('mousedown', (e) => {
            isDragging = true;
            currentDrawer = handle.closest('.drawer');
            currentDrawer.classList.add('is-dragging');
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'col-resize';
            e.preventDefault();
        });
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging || !currentDrawer) return;
        let newWidth = window.innerWidth - e.clientX;
        if (newWidth < 300) newWidth = 300;
        if (newWidth > window.innerWidth) newWidth = window.innerWidth;
        currentDrawer.style.width = `${newWidth}px`;
    });

    window.addEventListener('mouseup', () => {
        if (isDragging && currentDrawer) {
            currentDrawer.classList.remove('is-dragging');
            isDragging = false;
            currentDrawer = null;
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
        }
    });
}

window.resetDrawerSize = function (btnElement) {
    const drawer = btnElement.closest('.drawer');
    if (drawer) {
        drawer.style.width = '';
        drawer.classList.remove('width-small', 'width-large');
        drawer.classList.add('width-medium');
    }
};

/* ============================================
   3. INFINITE WALL ENGINE & FILTERS
   ============================================ */
window.renderWallForPillar = function (pillarName, typeFilter = 'all') {
    const contentDiv = document.getElementById(`content-${pillarName.toLowerCase()}`);
    if (!contentDiv) return;

    updateFilterUI(pillarName, typeFilter);
    contentDiv.innerHTML = '';

    // SPECIAL CASE: CONNECTS PILLAR (Loading V10 iframe)
    if (pillarName.toLowerCase() === 'connects') {
        contentDiv.innerHTML = `
            <iframe
                src="connects.html"
                style="width:100%; height:100%; min-height: 85vh; border:none; display:block;"
                title="Connects Directory"
            ></iframe>
        `;
        return;
    }

    // Add marketplace featured section for Creates view
    if (pillarName.toLowerCase() === 'creates' && (typeFilter === 'all' || typeFilter === 'marketplace')) {
        addMarketplaceFeatured(contentDiv);
    }

    let items;

    if (pillarName === 'latest') {
        items = window.mockDatabase;
    } else {
        items = window.mockDatabase.filter(item => item.pillar === pillarName.toLowerCase());
    }

    if (typeFilter !== 'all') {
        items = items.filter(item => item.type === typeFilter);
    }

    items.sort((a, b) => new Date(b.date) - new Date(a.date));

    if (items.length === 0) {
        contentDiv.innerHTML = '<div style="padding:2rem; opacity:0.5;">No content for this filter.</div>';
        return;
    }

    let lastSection = null;

    items.forEach(item => {
        const itemDate = new Date(item.date);
        const section = getTimeSection(itemDate);

        if (section !== lastSection) {
            const marker = document.createElement('div');
            marker.className = 'section-marker';
            marker.textContent = section;
            contentDiv.appendChild(marker);
            lastSection = section;
        }

        const showPillar = (pillarName === 'latest');
        const blockHTML = createBlockHTML(item, showPillar);
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = blockHTML;
        contentDiv.appendChild(tempDiv.firstElementChild);
    });
};

function updateFilterUI(pillarName, activeType) {
    const filterBar = document.getElementById(`filter-${pillarName.toLowerCase()}`);
    if (!filterBar) return;

    filterBar.querySelectorAll('.filter-btn').forEach(btn => {
        if (btn.getAttribute('onclick').includes(`'${activeType}'`)) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function getTimeSection(date) {
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'TODAY';
    if (diffDays <= 7) return 'THIS WEEK';
    if (diffDays <= 30) return 'RECENTLY';
    return 'EARLIER';
}

function createBlockHTML(item, showPillar = false) {
    const typeLabel = getTypeLabel(item.type);
    const dateNice = formatDateNice(item.date);
    const imageHTML = item.image ? `<img src="${item.image}" alt="${item.title}" loading="lazy">` : '';
    const tagsHTML = item.tags.map(tag => `<span class="tag">#${tag}</span>`).join(' ');
    const pillarLabel = showPillar ? `<span class="pillar-label">From: ${item.pillar.toUpperCase()}</span>` : '';
    const preview = item.content.length > 80 ? item.content.substring(0, 80) + '...' : item.content;

    return `
        <div class="block" onclick="toggleBlockExpansion(this)">
            <div class="block-header">
                <span class="block-type-label">[${typeLabel}]</span>
                <h3>${item.title}</h3>
            </div>
            ${pillarLabel}
            <div class="block-preview">
                <p>${preview}</p>
            </div>
            <div class="block-expanded">
                <p><strong>${dateNice}</strong></p>
                <p>${item.content}</p>
                ${imageHTML}
                <div class="block-meta">
                    ${tagsHTML}
                </div>
            </div>
        </div>
    `;
}

window.toggleBlockExpansion = function (blockEl) {
    blockEl.classList.toggle('expanded');
};

/* ============================================
   4. UTILITY FUNCTIONS (Single definitions)
   ============================================ */
function getTypeLabel(type) {
    const map = {
        'workshop': 'WORKSHOPS',
        'note': 'NOTE',
        'image': 'IMG',
        'event': 'EVENTS',
        'exhibition': 'EXHIBITS',
        'directory': 'DIR',
        'opportunity': 'OPP',
        'marketplace': 'MARKETPLACE',
        'skill-share': 'SKILL SHARE',
        'log': 'LOG',
        'zine': 'ZINE',
        'cueup': 'CUEUP',
        'idea': 'IDEA'
    };
    return map[type] || 'ITEM';
}

function formatDateNice(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays} days ago`;
    return date.toLocaleDateString('en-GB');
}

/* ============================================
   5. MARKETPLACE LOGIC
   ============================================ */
let marketplaceItems = [
    // Fallback data if API fails completely
    { id: 1, title: "Handmade Mug", price: 15, category: "ceramics", image: "https://placehold.co/300x300/111/444?text=Mug" },
    { id: 2, title: "Ceramic Plate", price: 25, category: "ceramics", image: "https://placehold.co/300x300/111/444?text=Plate" },
    { id: 3, title: "Tote Bag", price: 12, category: "textiles", image: "https://placehold.co/300x300/111/444?text=Tote+Bag" },
];

let shopFilter = 'all';
let shopSort = 'newest';
const SHOP_SORT_STATES = [
    { key: 'newest', label: 'NEWEST' },
    { key: 'price-low', label: 'PRICE ↑' },
    { key: 'price-high', label: 'PRICE ↓' },
];

window.setShopFilter = function (filter) {
    shopFilter = filter;
    document.querySelectorAll('.shop-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    renderShopGrid(shopFilter, shopSort);
};

window.cycleShopSort = function () {
    const idx = SHOP_SORT_STATES.findIndex(s => s.key === shopSort);
    const next = SHOP_SORT_STATES[(idx + 1) % SHOP_SORT_STATES.length];
    shopSort = next.key;
    const btn = document.getElementById('shop-sort-btn');
    if (btn) btn.textContent = next.label;
    renderShopGrid(shopFilter, shopSort);
};

async function setupMarketplace() {
    // Fetch products from Supabase (synced from Square catalog)
    try {
        if (supabaseClient) {
            const { data: products, error } = await supabaseClient
                .from('products')
                .select('*')
                .eq('is_active', true)
                .order('name');

            if (!error && products && products.length > 0) {
                marketplaceItems = products.filter(p => p.price_cents > 0).map(p => ({
                    id: p.square_catalog_id,
                    title: p.name,
                    description: p.description,
                    price: (p.price_cents / 100).toFixed(2),
                    currency: p.currency,
                    image: p.image_url,
                    category: p.category || 'ceramics',
                    variationId: p.variation_id,
                }));
            }
        }
    } catch (e) {
        console.warn("Could not fetch products from Supabase, using fallback data.", e);
    }

    renderShopGrid(shopFilter, shopSort);
}

window.openMarketplace = function () {
    // Close any open drawers so they don't bleed through the modal
    if (typeof closeAllDrawers === 'function') closeAllDrawers();

    // Reset to default state each open
    shopFilter = 'all';
    shopSort = 'newest';
    document.querySelectorAll('.shop-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === 'all');
    });
    const sortBtn = document.getElementById('shop-sort-btn');
    if (sortBtn) sortBtn.textContent = 'NEWEST';

    document.getElementById('marketplace-modal').classList.add('active');
    renderShopGrid(shopFilter, shopSort);
};

window.closeMarketplace = function () {
    document.getElementById('marketplace-modal').classList.remove('active');
};

function renderShopGrid(filter, sort) {
    const grid = document.getElementById('shop-grid');
    if (!grid) return;

    let items = [...marketplaceItems];

    if (filter !== 'all') {
        items = items.filter(item => item.category === filter);
    }

    if (sort === 'price-low') {
        items.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    } else if (sort === 'price-high') {
        items.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    } else if (sort === 'newest') {
        items.sort((a, b) => String(b.id).localeCompare(String(a.id)));
    }

    // Check if user is logged in and has a loyalty balance
    const isLoggedIn = !!window.squareProfile;
    const currentBalance = parseInt(document.getElementById('account-loyalty-balance')?.textContent) || 0;

    grid.innerHTML = items.map(item => {
        const imageContent = item.image
            ? `<img src="${item.image}" alt="${item.title}">`
            : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;opacity:0.2;font-size:0.65rem;letter-spacing:2px;">NO IMAGE</div>`;

        const hasCheckout = !!item.variationId;
        const priceLabel = hasCheckout ? `£${item.price}` : 'IN STORE';

        // UNITS conversion: 10 UNITS per £1
        const unitsCost = hasCheckout ? Math.ceil(parseFloat(item.price) * 10) : 0;
        const canAfford = isLoggedIn && currentBalance >= unitsCost;

        const unitsTag = hasCheckout && unitsCost > 0
            ? `<div class="product-units-row">
                <span class="units-cost">
                    <svg class="units-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    ${unitsCost} UNITS
                </span>
                ${isLoggedIn
                ? `<button class="units-redeem-btn${canAfford ? '' : ' disabled'}"
                        onclick="event.stopPropagation(); redeemWithUnits('${item.variationId}', ${unitsCost}, '${item.title.replace(/'/g, "\\'")}')"
                        ${canAfford ? '' : 'disabled'}>
                        ${canAfford ? 'REDEEM' : 'NOT ENOUGH'}
                    </button>`
                : `<span class="units-login-hint">Login to redeem</span>`
            }
            </div>`
            : '';

        // Escape single quotes in title for the onclick handler
        const safeTitle = item.title.replace(/'/g, "\\'");
        // Card click now opens the modal
        const clickAttr = `onclick="openProductWindow('${String(item.id).replace(/'/g, "\\'")}')"`;

        return `
            <div class="product-card${hasCheckout ? '' : ' in-store'}" ${clickAttr}>
                <div class="product-img-wrap">
                    ${imageContent}
                    ${hasCheckout ? `<button class="quick-buy-btn" onclick="event.stopPropagation(); addToCart('${item.variationId}', '${safeTitle}', ${item.price}, '${item.image || ''}')">ADD TO CART</button>` : ''}
                </div>
                <div class="product-info-row">
                    <span class="product-name">${item.title}</span>
                    <span class="product-price">${priceLabel}</span>
                </div>
                ${unitsTag}
            </div>
        `;
    }).join('');
}

/* ============================================
   PRODUCT WINDOWS OS SYSTEM
   ============================================ */
let openProductWindows = {};
let topWindowZIndex = 100;

window.openProductWindow = function (itemId) {
    // If it's already open, just focus/restore it
    if (openProductWindows[itemId]) {
        restoreProductWindow(itemId);
        return;
    }

    const item = marketplaceItems.find(i => String(i.id) === String(itemId));
    if (!item) return;

    const container = document.getElementById('product-windows-container');
    if (!container) return;

    topWindowZIndex++;

    // Build window HTML
    const winDiv = document.createElement('div');
    winDiv.className = 'product-window';
    winDiv.id = `pw-${itemId}`;
    winDiv.style.zIndex = topWindowZIndex;

    // Offset slightly for cascading windows effect
    const offset = Object.keys(openProductWindows).length * 20;
    winDiv.style.top = (50 + offset) + 'px';
    winDiv.style.left = (50 + offset) + 'px';

    const safeTitle = item.title.replace(/'/g, "\\'");
    const imageContent = item.image ? `<img src="${item.image}" class="pw-image">` : '';
    const hasCheckout = !!item.variationId;
    const priceLabel = hasCheckout ? `£${item.price}` : 'In Store Only';

    const buyButtonHTML = hasCheckout ?
        `<button class="pw-buy" onclick="addToCart('${item.variationId}', '${safeTitle}', ${item.price}, '${item.image || ''}')">ADD TO CART</button>` :
        `<span style="opacity: 0.5;">Available In-Store</span>`;

    winDiv.innerHTML = `
        <div class="pw-header" id="pw-header-${itemId}">
            <div class="pw-title">${item.title}</div>
            <div class="pw-controls">
                <button class="pw-btn" onclick="minimizeProductWindow('${itemId}')">_</button>
                <button class="pw-btn" onclick="closeProductWindow('${itemId}')">×</button>
            </div>
        </div>
        <div class="pw-content">
            ${imageContent}
            <div class="pw-desc">${item.content || 'Details available soon...'}</div>
            <div class="pw-footer">
                <div class="pw-price">${priceLabel}</div>
                ${buyButtonHTML}
            </div>
        </div>
    `;

    container.appendChild(winDiv);

    // Make draggable
    dragElement(winDiv, document.getElementById(`pw-header-${itemId}`));

    // Put into state dictionary
    openProductWindows[itemId] = { minimized: false, title: item.title };

    // Focus when clicking anywhere on the window
    winDiv.onmousedown = () => focusProductWindow(itemId);
};

window.focusProductWindow = function (itemId) {
    const winDiv = document.getElementById(`pw-${itemId}`);
    if (winDiv) {
        topWindowZIndex++;
        winDiv.style.zIndex = topWindowZIndex;
    }
};

window.minimizeProductWindow = function (itemId) {
    const winDiv = document.getElementById(`pw-${itemId}`);
    if (!winDiv) return;

    winDiv.classList.add('minimized');
    openProductWindows[itemId].minimized = true;

    // Create tab if it doesn't exist
    const tabBar = document.getElementById('marketplace-tabs-bar');
    if (tabBar && !document.getElementById(`tab-${itemId}`)) {
        const title = openProductWindows[itemId].title;
        const shortTitle = title.length > 15 ? title.substring(0, 15) + '...' : title;

        const tabBtn = document.createElement('button');
        tabBtn.className = 'product-tab';
        tabBtn.id = `tab-${itemId}`;
        tabBtn.innerHTML = `[+] ${shortTitle}`;
        tabBtn.onclick = () => restoreProductWindow(itemId);

        tabBar.appendChild(tabBtn);
    }
};

window.restoreProductWindow = function (itemId) {
    const winDiv = document.getElementById(`pw-${itemId}`);
    if (!winDiv) return;

    winDiv.classList.remove('minimized');
    focusProductWindow(itemId);
    openProductWindows[itemId].minimized = false;

    // Remove tab
    const tabBtn = document.getElementById(`tab-${itemId}`);
    if (tabBtn) tabBtn.remove();
};

window.closeProductWindow = function (itemId) {
    const winDiv = document.getElementById(`pw-${itemId}`);
    if (winDiv) winDiv.remove();

    const tabBtn = document.getElementById(`tab-${itemId}`);
    if (tabBtn) tabBtn.remove();

    delete openProductWindows[itemId];
};

// Generic Dragging function wrapper for windows
function dragElement(elmnt, header) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;

    if (header) {
        header.onmousedown = dragMouseDown;
    } else {
        elmnt.onmousedown = dragMouseDown;
    }

    function dragMouseDown(e) {
        e = e || window.event;
        // Don't drag if clicking buttons
        if (e.target.tagName.toLowerCase() === 'button') return;

        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.addEventListener('mouseup', closeDragElement);
        document.addEventListener('mousemove', elementDrag);

        // Bring to front
        focusProductWindow(elmnt.id.replace('pw-', ''));
    }

    function elementDrag(e) {
        e = e || window.event;
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
        elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
    }

    function closeDragElement() {
        document.removeEventListener('mouseup', closeDragElement);
        document.removeEventListener('mousemove', elementDrag);
    }
}

/* ============================================
   CART & CHECKOUT FLOW
   ============================================ */

window.toggleCartDrawer = function () {
    const drawer = document.getElementById('drawer-cart');
    if (!drawer) return;

    const isOpen = drawer.classList.contains('active');

    if (isOpen) {
        // Close it
        drawer.classList.remove('active');
        // If no other drawers are explicitly active, remove drawer-open
        if (!document.querySelector('.drawer.active')) {
            document.body.classList.remove('drawer-open');
        }
        return;
    }

    // Open it
    if (!isOpen) {
        drawer.classList.add('active');
        document.body.classList.add('drawer-open');
        initDrawerDrag(drawer);
        renderCart();
    }
};

window.addToCart = function (variationId, title, price, image) {
    if (!variationId) return;

    // Check if already in cart to increment quantity
    const existing = cart.find(i => i.variationId === variationId);
    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({ variationId, title, price, image, quantity: 1 });
    }

    updateCartBadge();
    showNotification(`Added ${title} to cart.`);
    renderCart();
};

window.removeFromCart = function (variationId) {
    cart = cart.filter(i => i.variationId !== variationId);
    updateCartBadge();
    renderCart();
};

window.updateCartBadge = function () {
    const badge = document.getElementById('cart-badge');
    if (!badge) return;
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

    if (totalItems > 0) {
        badge.textContent = totalItems;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
};

window.renderCart = function () {
    const container = document.getElementById('cart-items-container');
    const totalEl = document.getElementById('cart-total-price');
    const checkoutBtn = document.getElementById('cart-checkout-btn');

    if (!container || !totalEl || !checkoutBtn) return;

    if (cart.length === 0) {
        container.innerHTML = '<p style="opacity: 0.5; padding: 1rem 0;">Your cart is empty. Go browse the Marketplace!</p>';
        totalEl.textContent = '£0.00';
        checkoutBtn.disabled = true;
        checkoutBtn.style.opacity = '0.5';
        return;
    }

    checkoutBtn.disabled = false;
    checkoutBtn.style.opacity = '1';

    let total = 0;
    container.innerHTML = cart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        const imgHtml = item.image ? `<img src="${item.image}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px;">` : `<div style="width: 50px; height: 50px; background: rgba(255,255,255,0.1); border-radius: 4px;"></div>`;
        return `
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 1rem 0; border-bottom: 1px solid rgba(255,255,255,0.1);">
                <div style="display: flex; align-items: center; gap: 1rem;">
                    ${imgHtml}
                    <div>
                        <div style="font-weight: bold; font-size: 0.9rem;">${item.title}</div>
                        <div style="font-size: 0.8rem; opacity: 0.7;">Qty: ${item.quantity} x £${parseFloat(item.price).toFixed(2)}</div>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <div style="font-weight: bold;">£${itemTotal.toFixed(2)}</div>
                    <button class="icon-btn" onclick="removeFromCart('${item.variationId}')" style="color: #ff4a4a; font-size: 1.2rem;">✕</button>
                </div>
            </div>
        `;
    }).join('');

    totalEl.textContent = `£${total.toFixed(2)}`;
};

window.checkoutCart = async function () {
    if (cart.length === 0) return;

    showNotification("Generating secure Checkout...");

    try {
        // Map cart into lineItems for backend
        const lineItems = cart.map(item => ({
            catalog_object_id: item.variationId,
            quantity: item.quantity.toString()
        }));

        const headers = getAuthHeaders();
        const { data, error } = await supabaseClient.functions.invoke('square-checkout', {
            headers,
            body: {
                lineItems: lineItems,
                redirectUrl: window.location.href
            }
        });

        if (!error && data?.url) {
            // Clear cart locally before redirecting so hit "back" they don't buy twice
            cart = [];
            updateCartBadge();
            window.location.href = data.url; // Redirect to Square Checkout
        } else {
            console.error("Checkout Error:", error || data);
            showNotification(data?.error || error?.message || "Checkout failed. Try again.", "error");
        }
    } catch (err) {
        console.error(err);
        showNotification("Checkout network error.", "error");
    }
};

window.redeemWithUnits = async function (variationId, unitsCost, productTitle) {
    if (!window.squareProfile?.id) {
        showNotification("Please log in to redeem UNITS.", "error");
        return;
    }

    const currentBalance = parseInt(document.getElementById('account-loyalty-balance')?.textContent) || 0;
    if (currentBalance < unitsCost) {
        showNotification(`Not enough UNITS. You have ${currentBalance} but need ${unitsCost}.`, "error");
        return;
    }

    // Confirm with user
    if (!confirm(`Redeem ${unitsCost} UNITS for "${productTitle}"?\n\nYour balance: ${currentBalance} UNITS\nAfter: ${currentBalance - unitsCost} UNITS`)) {
        return;
    }

    showNotification("Processing UNITS redemption...");

    try {
        const headers = getAuthHeaders();
        const { data, error: invokeError } = await supabaseClient.functions.invoke('redeem-points', {
            headers,
            body: {
                customerId: window.squareProfile.id,
                variationId: variationId
            }
        });

        if (!invokeError && data?.success) {
            showNotification(`Redeemed! ${data.pointsDeducted} UNITS used for "${productTitle}". New balance: ${data.newBalance}`);

            // Update the displayed balance
            const loyaltyEl = document.getElementById('account-loyalty-balance');
            if (loyaltyEl) loyaltyEl.textContent = data.newBalance;

            // Re-render the shop grid to update button states
            renderShopGrid(shopFilter, shopSort);

            // Save to purchase history in localStorage
            const history = JSON.parse(localStorage.getItem('unit3_purchases') || '[]');
            history.unshift({
                title: productTitle,
                unitsCost: unitsCost,
                date: new Date().toISOString(),
                method: 'UNITS'
            });
            localStorage.setItem('unit3_purchases', JSON.stringify(history));

        } else {
            showNotification(data.error || "Redemption failed.", "error");
        }
    } catch (err) {
        console.error("Redeem Error:", err);
        showNotification("Network error during redemption.", "error");
    }
};

function addMarketplaceFeatured(contentDiv) {
    const featured = document.createElement('div');
    featured.className = 'marketplace-featured';

    // Pick first 3 valid items to preview safely
    const previewItems = marketplaceItems.slice(0, 3);

    let previewHtml = '';
    previewItems.forEach(item => {
        previewHtml += `
            <div class="mini-product" onclick="openMarketplace()">
                <div style="aspect-ratio:1; background:rgba(255,255,255,0.1); margin-bottom:0.5rem; overflow:hidden;">
                    ${item.image ? `<img src="${item.image}" style="width:100%; height:100%; object-fit:cover;">` : '<div style="display:flex; height:100%; align-items:center; justify-content:center; opacity:0.3; font-size:0.8rem;">NO IMG</div>'}
                </div>
                <div style="font-size:0.8rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.title}</div>
                <div style="font-weight:bold; font-size:0.9rem;">£${item.price}</div>
            </div>
       `;
    });

    featured.innerHTML = `
        <h3>MARKETPLACE</h3>
        <div class="marketplace-preview" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:1rem; margin-bottom:1.5rem;">
            ${previewHtml}
        </div>
        <div class="shop-cta">
            <button onclick="openMarketplace()" style="width:100%; padding:1rem; background:transparent; border:1px solid var(--text-color); color:var(--text-color); font-family:var(--font-logo); cursor:pointer;">BROWSE FULL SHOP</button>
        </div>
    `;
    contentDiv.appendChild(featured);
}

/* ============================================
   6. CALENDAR LOGIC (Uses real event data)
   ============================================ */
window.openCalendar = function () {
    const modal = document.getElementById('calendar-modal');
    if (modal) {
        modal.classList.add('active');
        renderCalendar();
    }
};

window.closeCalendar = function () {
    const modal = document.getElementById('calendar-modal');
    if (modal) {
        modal.classList.remove('active');
    }
};

function renderCalendar() {
    const calendarView = document.getElementById('calendar-view');
    if (!calendarView) return;

    const today = new Date();
    const month = today.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

    calendarView.innerHTML = `
        <div style="padding: 2rem; text-align: center;">
            <h3>${month}</h3>
            <div style="margin-top: 2rem; display: grid; grid-template-columns: repeat(7, 1fr); gap: 1rem;">
                ${generateCalendarDays(today)}
            </div>
        </div>
    `;
}

function generateCalendarDays(date) {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = date.getDate();

    // Get events for this month from mockDatabase
    const monthEvents = getEventsForMonth(year, month);

    let days = '';

    ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(day => {
        days += `<div style="font-weight: bold; opacity: 0.5;">${day}</div>`;
    });

    for (let i = 0; i < firstDay; i++) {
        days += `<div></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const isToday = day === today;
        const style = isToday ? 'border: 2px solid #fff; font-weight: bold;' : '';
        const dayEvents = monthEvents.filter(e => e.day === day);
        const hasEvent = dayEvents.length > 0;

        let dotHTML = '';
        if (hasEvent) {
            dayEvents.forEach(e => {
                if (e.type === 'event') dotHTML += '<span style="color: #00ff00; margin: 0 1px;">●</span>';
                if (e.type === 'exhibition') dotHTML += '<span style="color: #ff00ff; margin: 0 1px;">●</span>';
                if (e.type === 'workshop') dotHTML += '<span style="color: #00ffff; margin: 0 1px;">●</span>';
            });
        }

        const eventTitles = dayEvents.map(e => e.title).join(', ');

        days += `
            <div style="padding: 0.5rem; cursor: pointer; ${style}"
                 onclick="showDayEvents(${year}, ${month}, ${day})"
                 title="${eventTitles || 'No events'}">
                ${day}
                <div style="font-size: 0.5rem; margin-top: 2px; height: 8px;">${dotHTML}</div>
            </div>
        `;
    }

    return days;
}

function getEventsForMonth(year, month) {
    if (!window.mockDatabase) return [];

    return window.mockDatabase
        .filter(item => {
            if (!item.date) return false;
            const itemDate = new Date(item.date);
            return itemDate.getFullYear() === year &&
                itemDate.getMonth() === month &&
                (item.type === 'event' || item.type === 'workshop' || item.type === 'exhibition');
        })
        .map(item => ({
            day: new Date(item.date).getDate(),
            title: item.title,
            type: item.type,
            content: item.content,
            image: item.image || null,
            ticketUrl: item.checkoutUrl || item.link || null
        }));
}

window.showDayEvents = function (year, month, day) {
    const events = getEventsForMonth(year, month).filter(e => e.day === day);

    if (events.length === 0) {
        showNotification(`No events on ${day}/${month + 1}/${year}`);
    } else {
        openEventDetail(events, `${day}/${month + 1}/${year}`);
    }
}

window.openEventDetail = function (events, dateStr) {
    const modal = document.getElementById('event-detail-modal');
    const title = document.getElementById('event-detail-title');
    const view = document.getElementById('event-detail-view');

    if (events.length === 1) {
        title.textContent = "EVENT DETAILS";
    } else {
        title.textContent = `EVENTS - ${dateStr}`;
    }

    view.innerHTML = events.map(e => renderSingleEventDetail(e)).join('<hr style="margin:2rem 0; border:none; border-bottom:1px dashed var(--text-color); opacity:0.3;">');

    modal.classList.add('active');
}

window.closeEventDetail = function () {
    const modal = document.getElementById('event-detail-modal');
    if (modal) modal.classList.remove('active');
}

function renderSingleEventDetail(event) {
    const imgHtml = event.image
        ? `<img src="${event.image}" style="width:100%; max-height:400px; object-fit:contain; background:#111; margin-bottom:1.5rem; border:var(--border-style);">`
        : `<div style="width:100%; height:200px; background:#111; display:flex; align-items:center; justify-content:center; margin-bottom:1.5rem; border:var(--border-style); opacity:0.5; font-family:var(--font-logo);">[ ${event.type.toUpperCase()} IMAGE ]</div>`;

    const btnHtml = `<button style="width:100%; padding:1rem; margin-top:1rem; background:var(--text-color); color:var(--bg-color); font-weight:bold; cursor:pointer; font-family:var(--font-logo);" onclick="showNotification('Ticketing Integration Coming Soon!')">GET TICKETS</button>`;

    return `
        <div>
            ${imgHtml}
            <div style="font-size:0.8rem; font-weight:bold; letter-spacing:2px; opacity:0.5; margin-bottom:0.5rem;">${event.type.toUpperCase()}</div>
            <h3 style="font-size:1.5rem; margin-bottom:1rem; font-family:var(--font-logo);">${event.title}</h3>
            <p style="line-height:1.6; margin-bottom:1.5rem; font-family:var(--font-body);">${event.content}</p>
            ${btnHtml}
        </div>
    `;
}

/* ============================================
   7. MENU LOGIC
   ============================================ */
window.openMenu = function () {
    const modal = document.getElementById('menu-modal');
    if (modal) {
        modal.classList.add('active');
    }
};

window.closeMenu = function () {
    const modal = document.getElementById('menu-modal');
    if (modal) {
        modal.classList.remove('active');
    }
};

/* ============================================
   8. THEME TOGGLE LOGIC
   ============================================ */
window.toggleTheme = function () {
    document.body.classList.toggle('light-mode');
};

/* ============================================
   9. NOTIFICATION SYSTEM (Replaces alerts)
   ============================================ */
function showNotification(message, type = 'info') {
    // Remove existing notification
    const existing = document.querySelector('.notification-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `notification-toast notification-${type}`;
    toast.innerHTML = `
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="background:none;border:none;color:inherit;cursor:pointer;margin-left:1rem;">×</button>
    `;
    toast.style.cssText = `
        position: fixed;
        bottom: 2rem;
        left: 50%;
        transform: translateX(-50%);
        background: ${type === 'error' ? '#ff4444' : '#333'};
        color: white;
        padding: 1rem 2rem;
        border-radius: 4px;
        z-index: 1000;
        display: flex;
        align-items: center;
        font-family: var(--font-body);
        max-width: 90%;
        white-space: pre-line;
    `;

    document.body.appendChild(toast);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.remove();
        }
    }, 5000);
}

// Expose for global access
window.showNotification = showNotification;


/* ============================================
   FETCH SAVED CONNECTIONS (SUPABASE)
   ============================================ */
window.fetchSavedConnections = async function () {
    if (!currentUser) return;

    const listEl = document.getElementById('saved-connections-list');
    if (!listEl) return;

    try {
        const { data, error } = await supabaseClient
            .from('saved_connections')
            .select('connection_name, created_at')
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Error fetching saved connections:", error);
            listEl.innerHTML = '<div style="color: #ff4444; font-size: 0.8rem;">Failed to load saved profiles.</div>';
            return;
        }

        if (data && data.length > 0) {
            listEl.innerHTML = '';
            data.forEach(item => {
                const row = document.createElement('div');
                row.style.display = 'flex';
                row.style.justifyContent = 'space-between';
                row.style.alignItems = 'center';
                row.style.padding = '0.5rem 0';
                row.style.borderBottom = '1px solid rgba(255,255,255,0.05)';

                // We can add a button to view the profile if we want, but for now we just show the name
                row.innerHTML = `
                    <span style="font-weight: 600; font-family: var(--font-body);">${item.connection_name}</span>
                    <button onclick="window.removeSavedConnection('${item.connection_name.replace(/'/g, "\\'")}')" style="background:transparent; border:none; color:#ff4444; cursor:pointer; font-size:0.8rem;">Remove</button>
                `;
                listEl.appendChild(row);
            });
        } else {
            listEl.innerHTML = '<div style="opacity: 0.5; font-style: italic;">No saved profiles yet. Browse the Connects directory to save creatives!</div>';
        }

    } catch (err) {
        console.error("Unexpected error fetching saved connections:", err);
    }
};

window.removeSavedConnection = async function (connectionName) {
    if (!currentUser || !window.confirm("Are you sure you want to remove this profile from your saved list?")) return;

    try {
        const { error } = await supabaseClient
            .from('saved_connections')
            .delete()
            .match({ user_id: currentUser.id, connection_name: connectionName });

        if (error) {
            console.error("Error removing connection:", error);
            alert("Failed to remove connection.");
            return;
        }

        // Refresh the list
        window.fetchSavedConnections();

    } catch (err) {
        console.error("Unexpected error removing saved connection:", err);
    }
};

/* ============================================
   EMOJI TO SVG MAPPER
   ============================================ */
window.getSleekSvg = function (emoji) {
    // Default fallback SVG (a sleek dot or star)
    const defaultSvg = `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"></path></svg>`;

    // Check if the input is actually an SVG already (in case of future data)
    if (emoji && emoji.includes('<svg')) return emoji;

    switch (emoji) {
        case '🧵': // Fashion / Knitwear
        case '🧶':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2L3 17V22H10V17L6.5 2Z"></path><path d="M3 17H10"></path></svg>`;
        case '🍄': // Food / Mushrooms
        case '🍽️': // Food
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12H22C22 6.48 17.52 2 12 2Z"></path><path d="M12 12V22"></path><path d="M9 12V17"></path><path d="M15 12V17"></path></svg>`;
        case '🎵': // Music / Studio
        case '🎸':
        case '🎧':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>`;
        case '🪵': // Furniture / Carpentry
        case '🪑':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M4 19H20"></path><path d="M4 19V9H20V19"></path><path d="M4 9L12 3L20 9"></path></svg>`;
        case '🖌️': // Art / Painting
        case '🎨':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M12 2C6.47 2 2 6.47 2 12C2 17.53 6.47 22 12 22C17.53 22 22 20.2 22 18C22 16.9 21.1 16 20 16H18.5C18.22 16 18 15.78 18 15.5C18 15.36 18.06 15.24 18.15 15.15C18.8 14.5 19.2 13.61 19.2 12.6C19.2 6.6 15.8 2 12 2Z"></path><circle cx="6.5" cy="11.5" r="1.5"></circle><circle cx="10" cy="6" r="1.5"></circle><circle cx="15.5" cy="8.5" r="1.5"></circle></svg>`;
        case '📺': // Media / Film
        case '🎥':
        case '🎬':
        case '📹':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>`;
        case '📸': // Photography
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>`;
        case '💻': // Tech / Developer
        case '🔌':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`;
        case '🎪': // Event / Gathering
        case '🎉':
        case '🤝':
        case '🎟️':
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M12 2L2 22H22L12 2Z"></path><path d="M12 2V22"></path><path d="M6 14H18"></path></svg>`;
        case '👕': // Apparel
            return `<svg class="sleek-svg-icon" viewBox="0 0 24 24"><path d="M20.38 3.46L16 2a8 8 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"></path></svg>`;
        case '💡': // Design / Concept
        case '✍️':
        case '✨':
        default:
            return defaultSvg;
    }
};

/* ============================================
   PHASE 2: EDIT MODE & TOOLBAR LOGIC
   ============================================ */

window.toggleEditMode = function () {
    const isEditing = document.body.classList.toggle('edit-mode');
    const toggleBtn = document.getElementById('edit-toggle-btn');

    if (toggleBtn) {
        toggleBtn.textContent = isEditing ? 'EXIT EDIT MODE' : 'EDIT MODE';
    }

    if (isEditing) {
        // Initialize color pickers with current CSS variables
        const rootStyles = getComputedStyle(document.documentElement);
        const bgColor = rootStyles.getPropertyValue('--bg-color').trim();
        const textColor = rootStyles.getPropertyValue('--text-color').trim();
        if (bgColor.startsWith('#') && bgColor.length === 7) {
            document.getElementById('color-bg').value = bgColor;
        }
        if (textColor.startsWith('#') && textColor.length === 7) {
            document.getElementById('color-text').value = textColor;
        }
    } else {
        // Clean up all draggable state when exiting edit mode
        document.querySelectorAll('.is-draggable, .is-selected-for-transform, .is-dragging-element')
            .forEach(el => {
                el.classList.remove('is-draggable', 'is-selected-for-transform', 'is-dragging-element');
            });
        const moveBtn = document.getElementById('move-elements-btn');
        if (moveBtn) {
            moveBtn.classList.remove('active');
            moveBtn.textContent = 'MOVE ELEMENTS';
        }
        const sliders = document.getElementById('element-sliders');
        if (sliders) sliders.style.display = 'none';
        activeTransformElement = null;
        // Remove any injected transform handle wrappers
        const wrapper = document.getElementById('active-transform-wrapper');
        if (wrapper) wrapper.remove();

        // Hide Font Picker section
        const fontSection = document.getElementById('toolbar-font-section');
        if (fontSection) fontSection.style.display = 'none';
        activeFontTarget = null;
    }
};

// Global reference for transform sliders
let activeTransformElement = null;

window.toggleTransformMode = function () {
    const btn = document.getElementById('move-elements-btn');
    btn.classList.toggle('active');

    const movables = [
        document.querySelector('.logo-container'),
        ...document.querySelectorAll('.pillar-btn'),
        document.getElementById('our-space-btn'),
        document.getElementById('start-project-btn'),
        document.getElementById('account-icon-el'),
        document.getElementById('control-cluster-el'),
        document.getElementById('footer-info-el'),
    ].filter(Boolean);

    if (btn.classList.contains('active')) {
        btn.textContent = 'STOP MOVING';
        movables.forEach(el => {
            if (el) el.classList.add('is-draggable');
        });
    } else {
        btn.textContent = 'MOVE ELEMENTS';
        movables.forEach(el => {
            if (el) {
                el.classList.remove('is-draggable');
                el.classList.remove('is-selected-for-transform');
            }
        });
        document.getElementById('element-sliders').style.display = 'none';
        activeTransformElement = null;
        const wrapper = document.getElementById('active-transform-wrapper');
        if (wrapper) wrapper.remove();
    }
};

window.updateActiveElementTransform = function () {
    if (!activeTransformElement) return;

    const scale = document.getElementById('scale-slider').value;
    const rotate = document.getElementById('rotate-slider').value;

    document.getElementById('scale-val-display').textContent = `${scale}x`;
    document.getElementById('rotate-val-display').textContent = `${rotate}°`;

    activeTransformElement.style.setProperty('--drag-scale', scale);
    activeTransformElement.style.setProperty('--drag-rotate', `${rotate}deg`);

    // Save state
    const id = activeTransformElement.id || activeTransformElement.getAttribute('data-pillar') || 'logo';
    localStorage.setItem(`transform-${id}-scale`, scale);
    localStorage.setItem(`transform-${id}-rotate`, rotate);
    saveConfigToCloud();
    positionWrapperOnElement();
};

window.updateActiveElementColor = function (colorHex) {
    if (!activeTransformElement) return;
    activeTransformElement.style.color = colorHex;
    const id = activeTransformElement.id || activeTransformElement.getAttribute('data-pillar') || 'logo';
    localStorage.setItem(`transform-${id}-color`, colorHex);

    // If this pillar is showing a custom PNG, tint the image too
    const img = activeTransformElement.querySelector('.pillar-svg-img');
    if (img && activeTransformElement.getAttribute('data-font') === 'custom-svg') {
        const f = hexToImgFilter(colorHex);
        img.style.filter = f;
        localStorage.setItem(`transform-${id}-img-filter`, f);
    }

    saveConfigToCloud();
};

/* Convert a hex colour to a CSS filter chain that tints a white image.
   Works by converting hex → HSL, then computing approximate filter values. */
function hexToImgFilter(hex) {
    if (!hex || hex.length < 7) return 'brightness(0) invert(1)';
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (d !== 0) {
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
        if (h < 0) h += 360;
    }
    // Near-white or fully unsaturated → just invert
    if (s < 0.05) return `brightness(0) invert(1) brightness(${Math.round(l * 200)}%)`;
    const sat = Math.round(s * 800 + 100); // exaggerate for sepia→target
    const bri = Math.round(l * 120 + 40);
    return `brightness(0) invert(1) sepia(1) saturate(${sat}%) hue-rotate(${Math.round(h)}deg) brightness(${bri}%)`;
}

function rgbToHex(rgb) {
    if (!rgb || rgb.indexOf('rgb') === -1) return '#ffffff';
    let [r, g, b] = rgb.match(/\d+/g);
    return '#' + [r, g, b].map(x => {
        const hex = parseInt(x).toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

/* --- Phase 5A Stretch: Transform Handles --- */
function attachTransformHandles() {
    let wrapper = document.getElementById('active-transform-wrapper');
    if (!wrapper) {
        wrapper = document.createElement('div');
        wrapper.className = 'transform-handle-wrapper';
        wrapper.id = 'active-transform-wrapper';

        ['tl', 'tr', 'bl', 'br'].forEach(pos => {
            const handle = document.createElement('div');
            handle.className = `transform-handle corner-handle ${pos}`;
            handle.dataset.corner = pos;
            wrapper.appendChild(handle);
        });

        const rotHandle = document.createElement('div');
        rotHandle.className = 'transform-handle rotation-handle';
        wrapper.appendChild(rotHandle);

        document.body.appendChild(wrapper);
    }
    positionWrapperOnElement();
}

function positionWrapperOnElement() {
    const wrapper = document.getElementById('active-transform-wrapper');
    if (!wrapper || !activeTransformElement) return;

    const rect = activeTransformElement.getBoundingClientRect();
    // Center point of the current visual bounds
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const width = activeTransformElement.offsetWidth;
    const height = activeTransformElement.offsetHeight;
    const currentScale = parseFloat(activeTransformElement.style.getPropertyValue('--drag-scale')) || 1;
    const currentRotate = activeTransformElement.style.getPropertyValue('--drag-rotate') || '0deg';

    wrapper.style.left = `${centerX}px`;
    wrapper.style.top = `${centerY}px`;
    wrapper.style.width = `${width}px`;
    wrapper.style.height = `${height}px`;
    wrapper.style.transform = `translate(-50%, -50%) rotate(${currentRotate}) scale(${currentScale})`;
}

/* --- Phase 3 Drag and Drop Logic --- */
let _draggableLayoutInitialized = false;
function setupDraggableLayoutElements() {
    if (_draggableLayoutInitialized) return;
    _draggableLayoutInitialized = true;

    let activeDragElement = null;
    let activeHandle = null;
    let handleInitialDist = 0;
    let handleInitialAngle = 0;
    let handleInitialScale = 1;
    let handleInitialRotate = 0;
    let handleCenter = { x: 0, y: 0 };

    let initialX = 0, initialY = 0;
    let currentX = 0, currentY = 0;

    const dragStart = (e) => {
        if (!document.body.classList.contains('edit-mode')) return;

        activeDragElement = null; // always start clean — prevents stale reference if mouseup was missed
        activeHandle = null;

        let target = e.target;

        // Handle clicks on transform handles
        if (target.classList && target.classList.contains('transform-handle') && activeTransformElement) {
            activeHandle = target;
            e.preventDefault();

            const rect = activeTransformElement.getBoundingClientRect();
            handleCenter = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
            };

            const clientX = e.type === "touchstart" ? e.touches[0].clientX : e.clientX;
            const clientY = e.type === "touchstart" ? e.touches[0].clientY : e.clientY;

            handleInitialScale = parseFloat(activeTransformElement.style.getPropertyValue('--drag-scale')) || 1;
            handleInitialRotate = parseFloat((activeTransformElement.style.getPropertyValue('--drag-rotate') || '0deg').replace('deg', '')) || 0;

            if (target.classList.contains('corner-handle')) {
                const dx = clientX - handleCenter.x;
                const dy = clientY - handleCenter.y;
                handleInitialDist = Math.sqrt(dx * dx + dy * dy);
            } else if (target.classList.contains('rotation-handle')) {
                handleInitialAngle = Math.atan2(clientY - handleCenter.y, clientX - handleCenter.x) * (180 / Math.PI);
            }
            return;
        }

        // Check if we clicked on or inside a draggable element
        while (target && target !== document.body) {
            if (target.classList && target.classList.contains('is-draggable')) {
                activeDragElement = target;
                break;
            }
            target = target.parentNode;
        }

        if (activeDragElement) {
            e.preventDefault(); // prevent browser native drag capturing the mouse
            // Retrieve current position from element data or 0
            const id = activeDragElement.id || activeDragElement.getAttribute('data-pillar') || 'logo';

            // Try new id-based coordinate system first, fallback to legacy
            let savedX = parseFloat(localStorage.getItem(`transform-${id}-x`));
            let savedY = parseFloat(localStorage.getItem(`transform-${id}-y`));

            if (isNaN(savedX) || isNaN(savedY)) {
                // Legacy fallback for logo / whole nav
                if (id === 'logo') {
                    savedX = parseFloat(localStorage.getItem('logo-pos-x')) || 0;
                    savedY = parseFloat(localStorage.getItem('logo-pos-y')) || 0;
                } else if (activeDragElement.id === 'main-pillar-nav') {
                    savedX = parseFloat(localStorage.getItem('nav-pos-x')) || 0;
                    savedY = parseFloat(localStorage.getItem('nav-pos-y')) || 0;
                } else {
                    savedX = 0; savedY = 0;
                }
            }

            currentX = savedX;
            currentY = savedY;

            if (e.type === "touchstart") {
                initialX = e.touches[0].clientX - currentX;
                initialY = e.touches[0].clientY - currentY;
            } else {
                initialX = e.clientX - currentX;
                initialY = e.clientY - currentY;
            }
            activeDragElement.classList.add('is-dragging-element');

            // Selection logic for Transform Sliders
            if (activeTransformElement) {
                activeTransformElement.classList.remove('is-selected-for-transform');
            }
            activeTransformElement = activeDragElement;
            activeTransformElement.classList.add('is-selected-for-transform');

            // Show and update sliders
            document.getElementById('element-sliders').style.display = 'flex';

            // Load element's current scale/rotate to sliders
            const currentScale = parseFloat(activeTransformElement.style.getPropertyValue('--drag-scale')) || 1;
            const currentRotate = (activeTransformElement.style.getPropertyValue('--drag-rotate') || '0deg').replace('deg', '');

            document.getElementById('scale-slider').value = currentScale;
            document.getElementById('rotate-slider').value = currentRotate;
            document.getElementById('scale-val-display').textContent = `${currentScale}x`;
            document.getElementById('rotate-val-display').textContent = `${currentRotate}°`;

            let currentColor = activeTransformElement.style.color || window.getComputedStyle(activeTransformElement).color;
            if (currentColor && currentColor.startsWith('rgb')) {
                currentColor = rgbToHex(currentColor);
            } else if (!currentColor || currentColor === '') {
                currentColor = '#ffffff';
            }
            const colorPicker = document.getElementById('element-color-picker');
            if (colorPicker) colorPicker.value = currentColor;

            // Phase 5: Show Font Options if Pillar is selected
            if (activeTransformElement.classList.contains('pillar-btn')) {
                openFontPicker(activeTransformElement);
            } else {
                document.getElementById('toolbar-font-section').style.display = 'none';
            }

            // Attach handles wrapper dynamically
            attachTransformHandles();
        }
    };

    const dragEnd = (e) => {
        if (activeHandle) {
            const id = activeTransformElement.id || activeTransformElement.getAttribute('data-pillar') || 'logo';
            const scale = document.getElementById('scale-slider').value;
            const rotate = document.getElementById('rotate-slider').value;
            localStorage.setItem(`transform-${id}-scale`, scale);
            localStorage.setItem(`transform-${id}-rotate`, rotate);
            saveConfigToCloud();
            activeHandle = null;
            return;
        }

        if (!activeDragElement) return;

        // Save position to localStorage
        const id = activeDragElement.id || activeDragElement.getAttribute('data-pillar') || 'logo';
        localStorage.setItem(`transform-${id}-x`, currentX);
        localStorage.setItem(`transform-${id}-y`, currentY);
        saveConfigToCloud();

        activeDragElement.classList.remove('is-dragging-element');
        activeDragElement = null;
    };

    const drag = (e) => {
        if (activeHandle && activeTransformElement) {
            e.preventDefault();
            const clientX = e.type === "touchmove" ? e.touches[0].clientX : e.clientX;
            const clientY = e.type === "touchmove" ? e.touches[0].clientY : e.clientY;

            if (activeHandle.classList.contains('corner-handle')) {
                const dx = clientX - handleCenter.x;
                const dy = clientY - handleCenter.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (handleInitialDist > 0) {
                    let newScale = handleInitialScale * (dist / handleInitialDist);
                    // Add constraints
                    newScale = Math.min(3.0, Math.max(0.1, newScale));
                    newScale = newScale.toFixed(2);

                    document.getElementById('scale-slider').value = newScale;
                    document.getElementById('scale-val-display').textContent = `${newScale}x`;
                    activeTransformElement.style.setProperty('--drag-scale', newScale);
                }
            } else if (activeHandle.classList.contains('rotation-handle')) {
                const angle = Math.atan2(clientY - handleCenter.y, clientX - handleCenter.x) * (180 / Math.PI);
                let deltaAngle = angle - handleInitialAngle;
                let newRotate = handleInitialRotate + deltaAngle;

                // Keep visually consistent representation
                newRotate = Math.round(newRotate % 360);

                document.getElementById('rotate-slider').value = newRotate;
                document.getElementById('rotate-val-display').textContent = `${newRotate}°`;
                activeTransformElement.style.setProperty('--drag-rotate', `${newRotate}deg`);
            }
            positionWrapperOnElement();
            return;
        }

        if (activeDragElement) {
            e.preventDefault();
            if (e.type === "touchmove") {
                currentX = e.touches[0].clientX - initialX;
                currentY = e.touches[0].clientY - initialY;
            } else {
                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;
            }

            // Use CSS custom properties to maintain the baseline translate(-50%, -50%)
            activeDragElement.style.setProperty('--drag-x', `${currentX}px`);
            activeDragElement.style.setProperty('--drag-y', `${currentY}px`);

            if (activeTransformElement === activeDragElement) {
                positionWrapperOnElement();
            }
        }
    };

    document.addEventListener("touchstart", dragStart, { passive: false });
    document.addEventListener("touchend", dragEnd, { passive: false });
    document.addEventListener("touchmove", drag, { passive: false });

    document.addEventListener("mousedown", dragStart);
    window.addEventListener("mouseup", dragEnd);
    window.addEventListener("mousemove", drag);
}

window.updateCustomColor = function (varType, colorValue) {
    if (varType === 'bg') {
        document.documentElement.style.setProperty('--bg-color', colorValue);
        // Save to localStorage for persistence
        localStorage.setItem('custom-bg-color', colorValue);
    } else if (varType === 'text') {
        document.documentElement.style.setProperty('--text-color', colorValue);
        document.documentElement.style.setProperty('--border-style', `1px solid ${colorValue}`);
        localStorage.setItem('custom-text-color', colorValue);
    }
};

window.updateBackgroundMedia = function (url) {
    if (!url) return;

    // Check if it's a video (naive check)
    const isVideo = url.match(/\.(mp4|webm|ogg)$/i);

    // Remove existing custom bg if any
    let bgLayer = document.getElementById('custom-bg-layer');
    if (!bgLayer) {
        bgLayer = document.createElement('div');
        bgLayer.id = 'custom-bg-layer';
        bgLayer.style.position = 'fixed';
        bgLayer.style.top = '0';
        bgLayer.style.left = '0';
        bgLayer.style.width = '100vw';
        bgLayer.style.height = '100vh';
        bgLayer.style.zIndex = '-1'; // Behind everything
        bgLayer.style.pointerEvents = 'none'; // so clicks pass through
        document.body.prepend(bgLayer);
    }

    bgLayer.innerHTML = ''; // Clear previous

    if (isVideo) {
        bgLayer.innerHTML = `<video src="${url}" autoplay loop muted playsinline style="width: 100%; height: 100%; object-fit: cover; opacity: 0.5;"></video>`;
    } else {
        bgLayer.innerHTML = `<img src="${url}" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.5;">`;
    }

    localStorage.setItem('custom-bg-media', url);
    if (url.startsWith('http')) {
        saveConfigToCloud();
    }
};

window.clearBackgroundMedia = function () {
    const bgLayer = document.getElementById('custom-bg-layer');
    if (bgLayer) {
        bgLayer.remove();
    }
    document.getElementById('bg-media-url').value = '';
    localStorage.removeItem('custom-bg-media');
    saveConfigToCloud();
};

let globalInvert = false;
window.toggleGlobalInvert = function () {
    globalInvert = !globalInvert;
    if (globalInvert) {
        document.body.style.filter = 'invert(1) hue-rotate(180deg)';
    } else {
        document.body.style.filter = 'none';
    }
    localStorage.setItem('custom-invert', globalInvert);
    saveConfigToCloud();
};

/* ============================================
   CUSTOM CURSOR SYSTEM
   ============================================ */
let cursorStyle = 'default';
let cursorSize = 24;
let cursorX = window.innerWidth / 2, cursorY = window.innerHeight / 2;
let cursorVisible = false;

// Create cursor element on load
(function initCustomCursor() {
    const el = document.createElement('div');
    el.id = 'custom-cursor';

    // Create inner wrapper to hold mix-blend-mode (prevents Safari click-stealing bugs)
    const inner = document.createElement('div');
    inner.id = 'custom-cursor-inner';
    el.appendChild(inner);

    document.body.appendChild(el);

    // Track mouse position with requestAnimationFrame for smoothness
    document.addEventListener('mousemove', (e) => {
        cursorX = e.clientX;
        cursorY = e.clientY;
        if (!cursorVisible && cursorStyle !== 'default') {
            cursorVisible = true;
            inner.style.opacity = '1';
        }
    });

    document.addEventListener('mouseleave', () => {
        cursorVisible = false;
        inner.style.opacity = '0';
    });

    function updateCursorPosition() {
        if (cursorStyle !== 'default') {
            // Only update CSS left/top on outer wrapper
            el.style.left = cursorX + 'px';
            el.style.top = cursorY + 'px';
        }
        requestAnimationFrame(updateCursorPosition);
    }
    requestAnimationFrame(updateCursorPosition);

    // Restore saved cursor
    const savedStyle = localStorage.getItem('custom-cursor-style');
    const savedSize = localStorage.getItem('custom-cursor-size');
    if (savedStyle && savedStyle !== 'default') {
        setCursorStyle(savedStyle);
    }
    if (savedSize) {
        setCursorSize(parseInt(savedSize));
    }
})();

// Generate a chunky pixel pointer as a data URI SVG (all white, mix-blend-mode: difference handles contrast)
function generatePixelPointerSVG(size) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges">
        <polygon points="0,0 0,16 4,12 7,16 9,15 6,11 12,11" fill="white"/>
        <polygon points="1,2 1,13 3.5,10.5 6,14.5 7.5,13.5 5,9.5 10,9.5" fill="black"/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Generate a crosshair reticle SVG
function generateCrosshairSVG(size) {
    const mid = size / 2;
    const gap = size * 0.15;
    const thick = Math.max(1, size * 0.04);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <line x1="${mid}" y1="0" x2="${mid}" y2="${mid - gap}" stroke="white" stroke-width="${thick}"/>
        <line x1="${mid}" y1="${mid + gap}" x2="${mid}" y2="${size}" stroke="white" stroke-width="${thick}"/>
        <line x1="0" y1="${mid}" x2="${mid - gap}" y2="${mid}" stroke="white" stroke-width="${thick}"/>
        <line x1="${mid + gap}" y1="${mid}" x2="${size}" y2="${mid}" stroke="white" stroke-width="${thick}"/>
        <circle cx="${mid}" cy="${mid}" r="${gap * 0.4}" fill="none" stroke="white" stroke-width="${thick}"/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

window.setCursorStyle = function (style) {
    cursorStyle = style;
    const el = document.getElementById('custom-cursor');
    const inner = document.getElementById('custom-cursor-inner');

    // Remove all cursor classes
    document.body.classList.remove('cursor-custom', 'cursor-invert-circle', 'cursor-pixel', 'cursor-crosshair', 'cursor-ring');

    // Update active button state
    document.querySelectorAll('.cursor-style-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cursor === style);
    });

    if (style === 'default') {
        if (el && inner) {
            inner.style.opacity = '0';
            el.style.display = 'none';
            inner.style.backgroundImage = '';
            inner.style.border = '';
        }
    } else if (style === 'invert-circle') {
        document.body.classList.add('cursor-custom', 'cursor-invert-circle');
        if (el && inner) {
            el.style.display = 'block';
            el.style.width = cursorSize + 'px';
            el.style.height = cursorSize + 'px';
            inner.style.backgroundImage = '';
            inner.style.border = '';
            inner.style.opacity = cursorVisible ? '1' : '0';
        }
    } else if (style === 'pixel') {
        document.body.classList.add('cursor-custom', 'cursor-pixel');
        if (el && inner) {
            el.style.display = 'block';
            el.style.width = cursorSize + 'px';
            el.style.height = cursorSize + 'px';
            inner.style.backgroundImage = generatePixelPointerSVG(cursorSize);
            inner.style.backgroundSize = 'contain';
            inner.style.backgroundRepeat = 'no-repeat';
            inner.style.border = '';
            inner.style.opacity = cursorVisible ? '1' : '0';
        }
    } else if (style === 'crosshair') {
        document.body.classList.add('cursor-custom', 'cursor-crosshair');
        if (el && inner) {
            el.style.display = 'block';
            el.style.width = cursorSize + 'px';
            el.style.height = cursorSize + 'px';
            inner.style.backgroundImage = generateCrosshairSVG(cursorSize);
            inner.style.backgroundSize = 'contain';
            inner.style.backgroundRepeat = 'no-repeat';
            inner.style.border = '';
            inner.style.opacity = cursorVisible ? '1' : '0';
        }
    } else if (style === 'ring') {
        document.body.classList.add('cursor-custom', 'cursor-ring');
        const borderWidth = Math.max(1, Math.round(cursorSize * 0.06));
        if (el && inner) {
            el.style.display = 'block';
            el.style.width = cursorSize + 'px';
            el.style.height = cursorSize + 'px';
            inner.style.backgroundImage = '';
            inner.style.border = borderWidth + 'px solid white';
            inner.style.opacity = cursorVisible ? '1' : '0';
        }
    }

    localStorage.setItem('custom-cursor-style', style);
    saveConfigToCloud();
};

window.setCursorSize = function (size) {
    cursorSize = parseInt(size);
    const el = document.getElementById('custom-cursor');
    const inner = document.getElementById('custom-cursor-inner');
    const display = document.getElementById('cursor-size-display');
    const slider = document.getElementById('cursor-size-slider');

    if (display) display.textContent = cursorSize + 'px';
    if (slider) slider.value = cursorSize;

    if (el && inner && cursorStyle !== 'default') {
        el.style.width = cursorSize + 'px';
        el.style.height = cursorSize + 'px';

        if (cursorStyle === 'pixel') {
            inner.style.backgroundImage = generatePixelPointerSVG(cursorSize);
        } else if (cursorStyle === 'crosshair') {
            inner.style.backgroundImage = generateCrosshairSVG(cursorSize);
        } else if (cursorStyle === 'ring') {
            const borderWidth = Math.max(1, Math.round(cursorSize * 0.06));
            inner.style.border = borderWidth + 'px solid white';
        }
    }

    localStorage.setItem('custom-cursor-size', cursorSize);
    saveConfigToCloud();
};

/* ============================================
   FONT PICKER
   ============================================ */
let activeFontTarget = null;

window.handlePillarClick = function (btn, pillarName) {
    if (document.body.classList.contains('edit-mode')) {
        // Selection is now handled by dragStart, simply return
        return;
    }
    openDrawer(pillarName);
};

const SVG_MAP = { creates: 'pngs/creates-no-bg.png', curates: 'pngs/curates-no-bg.png', connects: 'pngs/connects-no-bg.png' };

function openFontPicker(btn) {
    const section = document.getElementById('toolbar-font-section');
    const container = document.getElementById('font-picker-inline');
    if (!section || !container) return;

    activeFontTarget = btn;

    const currentFont = btn.getAttribute('data-font') || 'orbitron';
    const pillar = btn.getAttribute('data-pillar');

    container.querySelectorAll('.font-option').forEach(opt => {
        if (opt.dataset.font === 'custom-svg') {
            const img = opt.querySelector('.font-option-svg-preview');
            if (img) img.src = SVG_MAP[pillar];
        } else {
            const span = opt.querySelector('span');
            if (span) span.textContent = pillar.toUpperCase();
        }
        opt.style.borderColor = (opt.dataset.font === currentFont) ? 'var(--text-color)' : 'transparent';
        opt.style.backgroundColor = (opt.dataset.font === currentFont) ? 'var(--text-color)' : 'transparent';
        opt.style.color = (opt.dataset.font === currentFont) ? 'var(--bg-color)' : 'var(--text-color)';

        // Ensure SVG preview inverts correctly when selected
        const svgPreview = opt.querySelector('.font-option-svg-preview');
        if (svgPreview) {
            svgPreview.style.filter = (opt.dataset.font === currentFont) ? 'invert(1)' : 'none';
        }
    });

    section.style.display = 'block';
}

window.applyPillarFont = function (font) {
    if (!activeFontTarget) return;
    const pillar = activeFontTarget.getAttribute('data-pillar');

    activeFontTarget.setAttribute('data-font', font);
    localStorage.setItem(`font-${pillar}`, font);

    // Refresh display
    openFontPicker(activeFontTarget);
    saveConfigToCloud();
};

// No global click listener required since it lives in the toolbar now.

/* ============================================
   CLOUD SYNC — Supabase user_configs table
   Debounced save + load on login. localStorage is the primary store;
   cloud sync keeps customisations consistent across devices for logged-in users.
   ============================================ */
function buildConfigSnapshot() {
    return {
        'custom-bg-color': localStorage.getItem('custom-bg-color'),
        'custom-text-color': localStorage.getItem('custom-text-color'),
        'custom-invert': localStorage.getItem('custom-invert'),
        'custom-bg-media': (() => {
            const val = localStorage.getItem('custom-bg-media');
            return (val && val.startsWith('http')) ? val : null;
        })(),
        'transform-logo-x': localStorage.getItem('transform-logo-x'),
        'transform-logo-y': localStorage.getItem('transform-logo-y'),
        'transform-logo-scale': localStorage.getItem('transform-logo-scale'),
        'transform-logo-rotate': localStorage.getItem('transform-logo-rotate'),
        'transform-creates-x': localStorage.getItem('transform-creates-x'),
        'transform-creates-y': localStorage.getItem('transform-creates-y'),
        'transform-creates-scale': localStorage.getItem('transform-creates-scale'),
        'transform-creates-rotate': localStorage.getItem('transform-creates-rotate'),
        'transform-curates-x': localStorage.getItem('transform-curates-x'),
        'transform-curates-y': localStorage.getItem('transform-curates-y'),
        'transform-curates-scale': localStorage.getItem('transform-curates-scale'),
        'transform-curates-rotate': localStorage.getItem('transform-curates-rotate'),
        'transform-connects-x': localStorage.getItem('transform-connects-x'),
        'transform-connects-y': localStorage.getItem('transform-connects-y'),
        'transform-connects-scale': localStorage.getItem('transform-connects-scale'),
        'transform-connects-rotate': localStorage.getItem('transform-connects-rotate'),
        'transform-our-space-btn-x': localStorage.getItem('transform-our-space-btn-x'),
        'transform-our-space-btn-y': localStorage.getItem('transform-our-space-btn-y'),
        'transform-account-icon-el-x': localStorage.getItem('transform-account-icon-el-x'),
        'transform-account-icon-el-y': localStorage.getItem('transform-account-icon-el-y'),
        'transform-control-cluster-el-x': localStorage.getItem('transform-control-cluster-el-x'),
        'transform-control-cluster-el-y': localStorage.getItem('transform-control-cluster-el-y'),
        'transform-footer-info-el-x': localStorage.getItem('transform-footer-info-el-x'),
        'transform-footer-info-el-y': localStorage.getItem('transform-footer-info-el-y'),
        'font-creates': localStorage.getItem('font-creates'),
        'font-curates': localStorage.getItem('font-curates'),
        'font-connects': localStorage.getItem('font-connects'),
    };
}

let syncTimeout;

async function saveConfigToCloud() {
    if (!supabaseClient || !currentUser) return;

    clearTimeout(syncTimeout);
    syncTimeout = setTimeout(async () => {
        const config = buildConfigSnapshot();
        const { error } = await supabaseClient
            .from('user_configs')
            .upsert({ user_id: currentUser.id, config }, { onConflict: 'user_id' });

        if (error) console.warn('Config save failed:', error.message);
    }, 500); // 500ms debounce
}

async function loadConfigFromCloud() {
    if (!supabaseClient || !currentUser) return;

    const { data, error } = await supabaseClient
        .from('user_configs')
        .select('config')
        .eq('user_id', currentUser.id)
        .single();

    if (error || !data || !data.config) return;

    const config = data.config;

    Object.entries(config).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
            localStorage.setItem(key, value);
        }
    });

    // After loading from cloud into localStorage, apply them
    window.loadCustomizations();
}

window.loadCustomizations = function () {
    try {
        const customBgColor = localStorage.getItem('custom-bg-color');
        if (customBgColor) {
            document.documentElement.style.setProperty('--bg-color', customBgColor);
        }
        const customTextColor = localStorage.getItem('custom-text-color');
        if (customTextColor) {
            document.documentElement.style.setProperty('--text-color', customTextColor);
            document.documentElement.style.setProperty('--border-style', `1px solid ${customTextColor}`);
        }

        const customBgMedia = localStorage.getItem('custom-bg-media');
        if (customBgMedia) {
            window.updateBackgroundMedia(customBgMedia);
        }

        const shouldInvert = localStorage.getItem('custom-invert') === 'true';
        if (shouldInvert) {
            globalInvert = true;
            document.body.style.filter = 'invert(1) hue-rotate(180deg)';
        }

        const movables = [
            document.querySelector('.logo-container'),
            ...document.querySelectorAll('.pillar-btn'),
            document.getElementById('our-space-btn'),
            document.getElementById('account-icon-el'),
            document.getElementById('control-cluster-el'),
            document.getElementById('footer-info-el'),
        ].filter(Boolean);
        movables.forEach(el => {
            if (!el) return;
            const id = el.id || el.getAttribute('data-pillar') || 'logo';
            const x = localStorage.getItem(`transform-${id}-x`);
            const y = localStorage.getItem(`transform-${id}-y`);
            const scale = localStorage.getItem(`transform-${id}-scale`);
            const rotate = localStorage.getItem(`transform-${id}-rotate`);
            if (x && !isNaN(parseFloat(x))) el.style.setProperty('--drag-x', `${Math.max(-window.innerWidth * 0.9, Math.min(window.innerWidth * 0.9, parseFloat(x)))}px`);
            if (y && !isNaN(parseFloat(y))) el.style.setProperty('--drag-y', `${Math.max(-window.innerHeight * 0.9, Math.min(window.innerHeight * 0.9, parseFloat(y)))}px`);
            if (scale) el.style.setProperty('--drag-scale', Math.min(3.0, Math.max(0.1, parseFloat(scale))));
            if (rotate && !isNaN(parseFloat(rotate))) {
                let safeRotate = parseFloat(rotate) % 360;
                if (safeRotate > 180) safeRotate -= 360;
                if (safeRotate < -180) safeRotate += 360;
                el.style.setProperty('--drag-rotate', `${safeRotate}deg`);
            }

            // Load custom fonts for pillars
            if (el.classList.contains('pillar-btn')) {
                const font = localStorage.getItem(`font-${id}`);
                if (font) el.setAttribute('data-font', font);
            }
        });
    } catch (e) {
        console.error("Safely caught a customization load error:", e);
    }
}

window.resetCustomizations = function () {
    // Clear timeout protecting against race conditions
    if (typeof syncTimeout !== 'undefined') clearTimeout(syncTimeout);

    // Clear LocalStorage
    localStorage.removeItem('custom-bg-color');
    localStorage.removeItem('custom-text-color');
    localStorage.removeItem('custom-bg-media');
    localStorage.removeItem('custom-invert');
    ['creates', 'curates', 'connects'].forEach(p => localStorage.removeItem(`font-${p}`));

    // Clear Transform states for everything
    const movables = ['logo', 'creates', 'curates', 'connects',
        'our-space-btn', 'account-icon-el', 'control-cluster-el', 'footer-info-el'];
    movables.forEach(id => {
        localStorage.removeItem(`transform-${id}-x`);
        localStorage.removeItem(`transform-${id}-y`);
        localStorage.removeItem(`transform-${id}-scale`);
        localStorage.removeItem(`transform-${id}-rotate`);
    });

    // Clear the cloud config, then reload (await to avoid race condition)
    if (typeof supabaseClient !== 'undefined' && typeof currentUser !== 'undefined' && supabaseClient && currentUser) {
        supabaseClient
            .from('user_configs')
            .delete()
            .eq('user_id', currentUser.id)
            .then(() => window.location.reload())
            .catch(err => {
                console.warn("Could not clear cloud config:", err);
                window.location.reload();
            });
    } else {
        window.location.reload();
    }
};

/* ─────────────────────────────────────────────────────────────
   Mobile Edit Sheet — drag-to-resize
   The top ~30px of the toolbar acts as the resize handle.
   Dragging up = taller panel, dragging down = shorter panel.
───────────────────────────────────────────────────────────── */
function setupMobileEditSheetResize() {
    if (window.innerWidth > 768) return; // desktop only uses fixed sizing

    const toolbar = document.getElementById('edit-toolbar');
    if (!toolbar) return;

    const MIN_H = window.innerHeight * 0.12;
    const MAX_H = window.innerHeight * 0.85;
    const HANDLE_ZONE = 32; // px from top of element counted as drag zone

    let dragging = false;
    let startY = 0;
    let startH = 0;

    function isInHandleZone(e) {
        const rect = toolbar.getBoundingClientRect();
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return clientY >= rect.top && clientY <= rect.top + HANDLE_ZONE;
    }

    function onStart(e) {
        if (!document.body.classList.contains('edit-mode')) return;
        if (!isInHandleZone(e)) return;
        dragging = true;
        startY = e.touches ? e.touches[0].clientY : e.clientY;
        startH = toolbar.getBoundingClientRect().height;
        e.preventDefault();
    }

    function onMove(e) {
        if (!dragging) return;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const delta = startY - clientY; // positive = dragging up = taller
        const newH = Math.min(MAX_H, Math.max(MIN_H, startH + delta));
        toolbar.style.maxHeight = newH + 'px';
        toolbar.style.height = newH + 'px';
        if (e.cancelable) e.preventDefault();
    }

    function onEnd() {
        dragging = false;
    }

    toolbar.addEventListener('touchstart', onStart, { passive: false });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd);

    toolbar.addEventListener('mousedown', onStart);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onEnd);
}

// LOAD SAVED CONFIG ON BOOT
document.addEventListener('DOMContentLoaded', () => {
    const savedBg = localStorage.getItem('custom-bg-color');
    const savedText = localStorage.getItem('custom-text-color');
    const savedMedia = localStorage.getItem('custom-bg-media');

    if (savedBg) window.updateCustomColor('bg', savedBg);
    if (savedText) window.updateCustomColor('text', savedText);
    if (savedMedia) {
        const bgMediaInput = document.getElementById('bg-media-url');
        if (bgMediaInput) {
            bgMediaInput.value = savedMedia.length > 500 ? '(Local File Uploaded)' : savedMedia;
        }
        window.updateBackgroundMedia(savedMedia);
    }

    const savedInvert = localStorage.getItem('custom-invert');
    if (savedInvert === 'true') {
        globalInvert = true;
        document.body.style.filter = 'invert(1) hue-rotate(180deg)';
    }

    // Restore saved fonts on pillar buttons
    document.querySelectorAll('.pillar-btn').forEach(btn => {
        const pillar = btn.getAttribute('data-pillar');
        const savedFont = localStorage.getItem(`font-${pillar}`);
        if (savedFont) btn.setAttribute('data-font', savedFont);
    });

    // Initialize drag logic
    setupDraggableLayoutElements();
    // Mobile: make edit toolbar resizable by dragging its top handle
    setupMobileEditSheetResize();

    // Restore saved positions for all movable elements
    const movables = [
        document.querySelector('.logo-container'),
        ...document.querySelectorAll('.pillar-btn')
    ];

    movables.forEach(el => {
        if (!el) return;
        const id = el.id || el.getAttribute('data-pillar') || 'logo';

        // Try new ID based coordinates
        let x = localStorage.getItem(`transform-${id}-x`);
        let y = localStorage.getItem(`transform-${id}-y`);

        // Fallback for older saves
        if (id === 'logo' && !x) {
            x = localStorage.getItem('logo-pos-x');
            y = localStorage.getItem('logo-pos-y');
        }

        const scale = localStorage.getItem(`transform-${id}-scale`);
        const rotate = localStorage.getItem(`transform-${id}-rotate`);
        const elColor = localStorage.getItem(`transform-${id}-color`);

        if (x !== null && y !== null) {
            const safeX = Math.max(-window.innerWidth * 0.9, Math.min(window.innerWidth * 0.9, parseFloat(x)));
            const safeY = Math.max(-window.innerHeight * 0.9, Math.min(window.innerHeight * 0.9, parseFloat(y)));
            el.style.setProperty('--drag-x', `${safeX}px`);
            el.style.setProperty('--drag-y', `${safeY}px`);
        }
        if (scale !== null) {
            const safeScale = Math.min(3.0, Math.max(0.1, parseFloat(scale)));
            el.style.setProperty('--drag-scale', safeScale);
        }
        if (rotate !== null) {
            // Normalise to [-180, 180] to prevent off-screen extreme rotations
            let safeRotate = parseFloat(rotate) % 360;
            if (safeRotate > 180) safeRotate -= 360;
            if (safeRotate < -180) safeRotate += 360;
            el.style.setProperty('--drag-rotate', `${safeRotate}deg`);
        }
        if (elColor) el.style.color = elColor;
    });
});

window.handleBackgroundUpload = function (input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];

        // We'll use FileReader to get a base64 string
        const reader = new FileReader();

        reader.onload = function (e) {
            const dataUrl = e.target.result;
            window.updateBackgroundMedia(dataUrl);
            const bgMediaInput = document.getElementById('bg-media-url');
            if (bgMediaInput) bgMediaInput.value = '(Local File Uploaded)';

            // Try saving to localStorage
            try {
                localStorage.setItem('custom-bg-media', dataUrl);
                showNotification("Background saved! It will persist on reload.");
            } catch (err) {
                localStorage.removeItem('custom-bg-media');
                showNotification("Image applied! (Too large to save permanently — use a URL instead for persistence.)", false, 5000);
            }
        };

        reader.readAsDataURL(file);
    }
};

/* ============================================
   14. EASTER EGG MINI GAMES (STARS)
   ============================================ */

window.claimStar = async function (starId) {
    if (!currentUser || !supabaseClient) {
        showNotification("You found a Secret Star! Log in to claim your UNITS reward.", true, 3000);
        return;
    }

    try {
        // 1. Check if already claimed in Supabase
        const { data: profile, error: profileErr } = await supabaseClient
            .from('profiles')
            .select(`star_${starId}_claimed, square_customer_id`)
            .eq('id', currentUser.id)
            .single();

        if (profileErr) throw profileErr;

        if (profile[`star_${starId}_claimed`]) {
            showNotification(`You already claimed Star ${starId.replace('star', '')}! You can't claim it twice.`, true, 3000);
            return;
        }

        if (!profile.square_customer_id) {
            showNotification("Please link your Square account in your Profile first!", true, 3000);
            return;
        }

        // 2. Call the redeem-star API
        showNotification(`Claiming Star ${starId.replace('star', '')}...`, false, 2000);

        const headers = getAuthHeaders();
        const { data: result, error: invokeError } = await supabaseClient.functions.invoke('redeem-star', {
            headers,
            body: {
                customerId: profile.square_customer_id,
                starId: starId
            }
        });

        if (!invokeError && result?.success) {
            // Star claim is now marked server-side by the Edge Function

            // Hide the trigger if possible
            const triggerEl = document.getElementById(`secret-${starId.replace('star', 'star-')}`);
            if (triggerEl) triggerEl.style.display = 'none';

            showNotification(`✨ SUCCESS! ${result.message} ✨`, false, 4000);

            // Refresh member card if open
            if (document.getElementById('member-card-modal')?.classList.contains('active')) {
                fetchLoyaltyBalance(profile.square_customer_id);
            }
        } else {
            throw new Error(result?.error || invokeError?.message || "Failed to claim star.");
        }

    } catch (err) {
        console.error(`Error claiming ${starId}:`, err);
        showNotification("Error claiming reward: " + err.message, true, 3000);
    }
};

/* ============================================
   15. SECRET GAME TRIGGER (Logo "3" click counter)
   ============================================ */
// Game trigger is handled inside setupLogoInteraction() to avoid duplicate click listeners.

window.openGameModal = function () {
    const modal = document.getElementById('game-modal');
    const iframe = document.getElementById('game-iframe');
    if (modal && iframe) {
        iframe.src = 'game.html';
        modal.style.display = 'flex';
    }
};

window.closeGameModal = function () {
    const modal = document.getElementById('game-modal');
    const iframe = document.getElementById('game-iframe');
    if (modal) {
        modal.style.display = 'none';
        if (iframe) iframe.src = '';
    }
};

// Listen for messages from game iframe
window.addEventListener('message', (e) => {
    if (e.data === 'close-game') {
        closeGameModal();
    }
    if (e.data?.type === 'claim-star' && e.data.starId) {
        claimStar(e.data.starId).then(() => {
            const iframe = document.getElementById('game-iframe');
            if (iframe?.contentWindow) {
                iframe.contentWindow.postMessage({ type: 'claim-result', success: true }, '*');
            }
        }).catch(err => {
            const iframe = document.getElementById('game-iframe');
            if (iframe?.contentWindow) {
                iframe.contentWindow.postMessage({ type: 'claim-result', success: false, error: err.message }, '*');
            }
        });
    }
});

// Start a Project Modal
window.openProjectModal = function () {
    closeAllDrawers();
    const modal = document.getElementById('project-modal');
    if (modal) modal.style.display = 'flex';
};

window.closeProjectModal = function () {
    const modal = document.getElementById('project-modal');
    if (modal) modal.style.display = 'none';
};
