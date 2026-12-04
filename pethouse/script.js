/* ==========================================================================
   PetHouse — ShadowCode 2026 Interactive Script (Upgraded)
   Pure vanilla JavaScript. Works offline via file:// and when localStorage
   is unavailable. All pets, stories, and stats are fictional sample data.
   ========================================================================== */

"use strict";

const { pets: RAW_PETS, quizQuestions: QUIZ_QUESTIONS } = window.PETHOUSE_DATA;

// Enrich existing pets with Life With Me compatibility fields without modifying existing data
const ALONE_TOLERANCE_BY_ID = {
  sheru: 5, kaju: 2, bruno: 4, rex: 5, golu: 6, rani: 5,
  mishi: 8, chutki: 4, snowy: 7, leo: 6, simba: 8,
  coco: 6, bunty: 6, pebble: 7,
  peanut: 10, mochi: 10, ginger: 7, oreo: 7,
  kiwi: 6, mithu: 5, mango: 5,
  goldie: 12, neel: 12, aurora: 12
};

const PETS = RAW_PETS.map((pet) => {
  pet.aloneTolerance = ALONE_TOLERANCE_BY_ID[pet.id] ?? 6;
  pet.energy = pet.energyLevel;
  pet.space = pet.spaceNeeded === "House with yard" ? "house" : "any";
  pet.monthlyCost = pet.monthlyCareCost;
  return pet;
});

window.PETS = PETS;

// ==================== 1. STORAGE & SOUND HELPERS ====================
const STORAGE_KEYS = {
  theme: "pethouse_theme",
  favourites: "pethouse_favourites",
  adopted: "pethouse_adopted",
  recent: "pethouse_recent",
  bookings: "pethouse_bookings",
  sound: "pethouse_sound"
};

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Graceful no-op when storage is unavailable
  }
}

let soundEnabled = Boolean(readStorage(STORAGE_KEYS.sound, false));

function playChime(type = "like") {
  if (!soundEnabled) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(type === "adopt" ? 587 : 523, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(type === "adopt" ? 880 : 659, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch (err) {
    // Ignore audio context restrictions
  }
}

// ==================== 2. APP STATE ====================
let favouriteIds = readStorage(STORAGE_KEYS.favourites, []);
let adoptedIds = readStorage(STORAGE_KEYS.adopted, []);
let recentIds = readStorage(STORAGE_KEYS.recent, []);
let bookingsMap = readStorage(STORAGE_KEYS.bookings, {});
let compareIds = [];
let visibleLimit = 9;

let currentModalPetId = null;
let currentGalleryIndex = 0;
let lastFocusedBeforeOverlay = null;

let quizIndex = 0;
let quizAnswers = {};

let swipeIndex = 0;
let swipeSessionLikes = [];

// ==================== 3. DOM REFERENCES ====================
const navbar = document.getElementById("navbar");
const navLinks = document.getElementById("navLinks");
const menuToggle = document.getElementById("menuToggle");
const themeToggle = document.getElementById("themeToggle");
const soundToggle = document.getElementById("soundToggle");
const navFavBtn = document.getElementById("navFavBtn");
const navFavCount = document.getElementById("navFavCount");

const categoryBar = document.getElementById("categoryBar");
const searchInput = document.getElementById("searchInput");
const typeFilter = document.getElementById("typeFilter");
const ageFilter = document.getElementById("ageFilter");
const sizeFilter = document.getElementById("sizeFilter");
const genderFilter = document.getElementById("genderFilter");
const sortSelect = document.getElementById("sortSelect");
const energySlider = document.getElementById("energySlider");
const energySliderLabel = document.getElementById("energySliderLabel");
const kidsFilter = document.getElementById("kidsFilter");
const otherPetsFilter = document.getElementById("otherPetsFilter");
const vaccinatedFilter = document.getElementById("vaccinatedFilter");
const apartmentFilter = document.getElementById("apartmentFilter");
const resetFiltersBtn = document.getElementById("resetFiltersBtn");
const emptyResetBtn = document.getElementById("emptyResetBtn");
const resultsCount = document.getElementById("resultsCount");
const petsGrid = document.getElementById("petsGrid");
const loadMoreWrap = document.getElementById("loadMoreWrap");
const loadMoreBtn = document.getElementById("loadMoreBtn");
const emptyState = document.getElementById("emptyState");

const recentlyViewedSection = document.getElementById("recentlyViewedSection");
const recentlyViewedRow = document.getElementById("recentlyViewedRow");
const clearRecentBtn = document.getElementById("clearRecentBtn");

const quizStepLabel = document.getElementById("quizStepLabel");
const quizProgressBar = document.getElementById("quizProgressBar");
const quizProgressFill = document.getElementById("quizProgressFill");
const quizBody = document.getElementById("quizBody");
const quizFooter = document.getElementById("quizFooter");
const quizPrevBtn = document.getElementById("quizPrevBtn");
const quizNextBtn = document.getElementById("quizNextBtn");

const swipeDeck = document.getElementById("swipeDeck");
const swipeProgressText = document.getElementById("swipeProgressText");
const swipeControls = document.getElementById("swipeControls");
const swipeSkipBtn = document.getElementById("swipeSkipBtn");
const swipeLikeBtn = document.getElementById("swipeLikeBtn");
const swipeTrayCount = document.getElementById("swipeTrayCount");
const swipeTrayList = document.getElementById("swipeTrayList");
const openDrawerFromTrayBtn = document.getElementById("openDrawerFromTrayBtn");

const petModal = document.getElementById("petModal");
const modalCard = document.getElementById("modalCard");
const modalCloseBtn = document.getElementById("modalCloseBtn");
const galleryCarousel = document.getElementById("galleryCarousel");
const modalImage = document.getElementById("modalImage");
const galleryPrevBtn = document.getElementById("galleryPrevBtn");
const galleryNextBtn = document.getElementById("galleryNextBtn");
const galleryCounter = document.getElementById("galleryCounter");
const galleryThumbs = document.getElementById("galleryThumbs");
const modalVideoWrap = document.getElementById("modalVideoWrap");
const modalTypeBadge = document.getElementById("modalTypeBadge");
const modalPetName = document.getElementById("modalPetName");
const modalBreed = document.getElementById("modalBreed");
const modalShareBtn = document.getElementById("modalShareBtn");
const shareFeedback = document.getElementById("shareFeedback");
const modalFavBtn = document.getElementById("modalFavBtn");
const modalTags = document.getElementById("modalTags");
const modalStory = document.getElementById("modalStory");
const meetGreetForm = document.getElementById("meetGreetForm");
const meetDate = document.getElementById("meetDate");
const meetSlot = document.getElementById("meetSlot");
const meetError = document.getElementById("meetError");
const meetConfirmCard = document.getElementById("meetConfirmCard");
const meetConfirmText = document.getElementById("meetConfirmText");
const meetCancelBtn = document.getElementById("meetCancelBtn");
const modalAdoptBtn = document.getElementById("modalAdoptBtn");

const favDrawerBackdrop = document.getElementById("favDrawerBackdrop");
const favDrawer = document.getElementById("favDrawer");
const favDrawerCloseBtn = document.getElementById("favDrawerCloseBtn");
const drawerFavCount = document.getElementById("drawerFavCount");
const favDrawerList = document.getElementById("favDrawerList");

const compareBar = document.getElementById("compareBar");
const compareBarText = document.getElementById("compareBarText");
const compareClearBtn = document.getElementById("compareClearBtn");
const compareOpenBtn = document.getElementById("compareOpenBtn");
const compareBackdrop = document.getElementById("compareBackdrop");
const comparePanel = document.getElementById("comparePanel");
const compareCloseBtn = document.getElementById("compareCloseBtn");
const compareTableWrap = document.getElementById("compareTableWrap");

const petbotToggle = document.getElementById("petbotToggle");
const petbotWindow = document.getElementById("petbotWindow");
const petbotCloseBtn = document.getElementById("petbotCloseBtn");
const petbotMessages = document.getElementById("petbotMessages");
const petbotChips = document.getElementById("petbotChips");
const petbotForm = document.getElementById("petbotForm");
const petbotInput = document.getElementById("petbotInput");

const sponsorButtons = document.querySelectorAll(".sponsor-btn");
const sponsorFeedback = document.getElementById("sponsorFeedback");

const adoptForm = document.getElementById("adoptForm");
const petSelect = document.getElementById("petSelect");
const reasonInput = document.getElementById("reason");
const reasonCounter = document.getElementById("reasonCounter");
const formSuccess = document.getElementById("formSuccess");
const successMessage = document.getElementById("successMessage");
const certDetails = document.getElementById("certDetails");
const certRefId = document.getElementById("certRefId");
const certDate = document.getElementById("certDate");
const printCertBtn = document.getElementById("printCertBtn");
const adoptedMemoryText = document.getElementById("adoptedMemoryText");
const clearAdoptedBtn = document.getElementById("clearAdoptedBtn");
const confettiLayer = document.getElementById("confettiLayer");
const pawTrailLayer = document.getElementById("pawTrailLayer");

// ==================== 4. ACCESSIBILITY: FOCUS TRAP ====================
function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null);
}

function handleTrapKeydown(container, event) {
  if (event.key !== "Tab") return;
  const items = getFocusableElements(container);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// ==================== 5. THEME, SOUND & NAVBAR ====================
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
  writeStorage(STORAGE_KEYS.theme, theme);
}

function syncSoundButton() {
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
}

function initThemeSoundAndNav() {
  const savedTheme = readStorage(STORAGE_KEYS.theme, "light");
  applyTheme(savedTheme === "dark" ? "dark" : "light");
  syncSoundButton();

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    writeStorage(STORAGE_KEYS.sound, soundEnabled);
    syncSoundButton();
    if (soundEnabled) playChime("like");
  });

  const handleScroll = () => {
    navbar.classList.toggle("is-scrolled", window.scrollY > 36);
  };
  handleScroll();
  window.addEventListener("scroll", handleScroll, { passive: true });

  menuToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });

  navFavBtn.addEventListener("click", openFavDrawer);
}

// ==================== 6. FAVOURITES & SIDE DRAWER ====================
function syncFavUI() {
  navFavCount.textContent = String(favouriteIds.length);
  drawerFavCount.textContent = String(favouriteIds.length);
  renderFavDrawer();
}

function toggleFavourite(petId) {
  const adding = !favouriteIds.includes(petId);
  if (adding) {
    favouriteIds = [...favouriteIds, petId];
    playChime("like");
  } else {
    favouriteIds = favouriteIds.filter((id) => id !== petId);
  }
  writeStorage(STORAGE_KEYS.favourites, favouriteIds);
  syncFavUI();
  renderPets();

  if (currentModalPetId === petId) {
    updateModalFavButton(petId);
  }
}

function updateModalFavButton(petId) {
  const liked = favouriteIds.includes(petId);
  modalFavBtn.classList.toggle("is-liked", liked);
  modalFavBtn.setAttribute("aria-pressed", String(liked));
}

function renderFavDrawer() {
  if (favouriteIds.length === 0) {
    favDrawerList.innerHTML = `<p style="color: var(--text-muted);">No saved favourites yet. Click the heart on any pet or swipe right in the match deck!</p>`;
    return;
  }

  favDrawerList.innerHTML = favouriteIds
    .map((id) => PETS.find((p) => p.id === id))
    .filter(Boolean)
    .map((pet) => {
      const isAdopted = adoptedIds.includes(pet.id);
      return `
        <div class="drawer-pet-item">
          <img src="${pet.images[0]}" alt="${pet.name}" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
          <div class="drawer-pet-info">
            <strong>${pet.name}</strong>
            <span>${pet.breed} &bull; ${pet.ageLabel}</span>
            <div class="drawer-pet-actions">
              <button type="button" class="btn btn-primary btn-sm" data-drawer-adopt="${pet.id}" ${isAdopted ? "disabled" : ""}>
                ${isAdopted ? "Adopted" : "Adopt"}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-drawer-view="${pet.id}">View</button>
              <button type="button" class="btn btn-ghost btn-sm" data-drawer-remove="${pet.id}">Remove</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

function openFavDrawer() {
  lastFocusedBeforeOverlay = document.activeElement;
  renderFavDrawer();
  favDrawerBackdrop.classList.remove("hidden");
  navFavBtn.setAttribute("aria-expanded", "true");
  document.body.style.overflow = "hidden";
  favDrawerCloseBtn.focus();
}

function closeFavDrawer() {
  favDrawerBackdrop.classList.add("hidden");
  navFavBtn.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
  if (lastFocusedBeforeOverlay) lastFocusedBeforeOverlay.focus();
}

function initFavDrawer() {
  favDrawerCloseBtn.addEventListener("click", closeFavDrawer);
  favDrawerBackdrop.addEventListener("click", (event) => {
    if (event.target === favDrawerBackdrop) closeFavDrawer();
  });
  favDrawer.addEventListener("keydown", (event) => handleTrapKeydown(favDrawer, event));

  favDrawerList.addEventListener("click", (event) => {
    const adoptBtn = event.target.closest("[data-drawer-adopt]");
    if (adoptBtn) {
      closeFavDrawer();
      selectPetInForm(adoptBtn.dataset.drawerAdopt);
      return;
    }

    const viewBtn = event.target.closest("[data-drawer-view]");
    if (viewBtn) {
      closeFavDrawer();
      openPetModal(viewBtn.dataset.drawerView);
      return;
    }

    const removeBtn = event.target.closest("[data-drawer-remove]");
    if (removeBtn) {
      toggleFavourite(removeBtn.dataset.drawerRemove);
    }
  });
}

// ==================== 7. CATEGORY ICON BAR, FILTERS & PET GRID ====================
const CATEGORIES = [
  { key: "all", label: "All", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.5" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11c-3.5 0-6 2.5-6 5 0 1.8 1.5 3 3.3 3 1 0 1.8-.4 2.7-.4s1.7.4 2.7.4c1.8 0 3.3-1.2 3.3-3 0-2.5-2.5-5-6-5z"/></svg>` },
  { key: "Dog", label: "Dogs", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 5L8 2 5 5v4l-2 3 2 2v6h14v-6l2-2-2-3V5l-3-3-2 3z"/></svg>` },
  { key: "Cat", label: "Cats", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 3l3 4h8l3-4v8a7 7 0 0 1-14 0V3z"/></svg>` },
  { key: "Rabbit", label: "Rabbits", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11V4a1.5 1.5 0 0 1 3 0v6m0 0V4a1.5 1.5 0 0 1 3 0v7"/><circle cx="12" cy="16" r="5"/></svg>` },
  { key: "Bird", label: "Birds", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 7h.01M3 18c4-1 6-4 7-8a5 5 0 0 1 9-1l2 1-2 2a7 7 0 0 1-7 7H3z"/></svg>` },
  { key: "Small Pets", label: "Small Pets", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="13" r="6"/><circle cx="7" cy="8" r="2"/><circle cx="17" cy="8" r="2"/></svg>` },
  { key: "Fish", label: "Fish", icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6.5 12c2.5-4 7.5-5 12-1-4.5 4-9.5 3-12-1zm0 0L3 9v6l3.5-3z"/></svg>` }
];

function renderCategoryBar() {
  const activeType = typeFilter.value;
  categoryBar.innerHTML = CATEGORIES.map((cat) => {
    const count = cat.key === "all"
      ? PETS.length
      : PETS.filter((p) => p.type === cat.key).length;
    const isActive = activeType === cat.key;
    return `
      <button type="button" class="cat-pill ${isActive ? "is-active" : ""}" role="tab" aria-selected="${isActive}" data-cat-key="${cat.key}">
        ${cat.icon}
        <span>${cat.label}</span>
        <span class="cat-count">${count}</span>
      </button>
    `;
  }).join("");
}

function getFilteredAndSortedPets() {
  const query = searchInput.value.trim().toLowerCase();
  const type = typeFilter.value;
  const age = ageFilter.value;
  const size = sizeFilter.value;
  const gender = genderFilter.value;
  const maxEnergy = Number(energySlider.value);
  const kidsOnly = kidsFilter.checked;
  const otherPetsOnly = otherPetsFilter.checked;
  const vacOnly = vaccinatedFilter.checked;
  const aptOnly = apartmentFilter.checked;
  const sortBy = sortSelect.value;

  const filtered = PETS.filter((pet) => {
    if (query) {
      const hay = `${pet.name} ${pet.breed} ${pet.speciesLabel} ${pet.personalityTags.join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (type !== "all" && pet.type !== type) return false;
    if (age !== "all" && pet.ageGroup !== age) return false;
    if (size !== "all" && pet.size !== size) return false;
    if (gender !== "all" && pet.gender !== gender) return false;
    if (maxEnergy <= 5 && pet.energyLevel > maxEnergy) return false;
    if (kidsOnly && !pet.goodWithKids) return false;
    if (otherPetsOnly && !pet.goodWithOtherPets) return false;
    if (vacOnly && !pet.vaccinated) return false;
    if (aptOnly && pet.spaceNeeded !== "Apartment") return false;
    return true;
  });

  if (sortBy === "youngest") {
    filtered.sort((a, b) => a.ageMonths - b.ageMonths);
  } else if (sortBy === "longest") {
    filtered.sort((a, b) => b.waitDays - a.waitDays);
  }

  return filtered;
}

function createHeartSvg() {
  return `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
  </svg>`;
}

function renderPets() {
  const allMatching = getFilteredAndSortedPets();
  const visiblePets = allMatching.slice(0, visibleLimit);

  resultsCount.textContent = `Showing ${visiblePets.length} of ${allMatching.length} matching pets (${PETS.length} total)`;
  petsGrid.innerHTML = "";

  if (allMatching.length === 0) {
    emptyState.classList.remove("hidden");
    loadMoreWrap.classList.add("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  loadMoreWrap.classList.toggle("hidden", visiblePets.length >= allMatching.length);

  visiblePets.forEach((pet) => {
    const isLiked = favouriteIds.includes(pet.id);
    const isAdopted = adoptedIds.includes(pet.id);
    const isCompared = compareIds.includes(pet.id);
    const isDesiStar = pet.breed.includes("Indie") || pet.breed.includes("Desi");

    const card = document.createElement("article");
    card.className = "pet-card";
    card.innerHTML = `
      <div class="pet-card-media">
        <img src="${pet.images[0]}" alt="${pet.name}, a ${pet.ageLabel} ${pet.breed}" loading="lazy" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
        <span class="pet-type-pill">${pet.speciesLabel} &bull; ${pet.size}</span>
        ${isAdopted ? '<span class="adopted-ribbon">Adopted</span>' : ""}
        ${pet.urgency && !isAdopted ? `<span class="urgency-ribbon">Waiting ${pet.waitDays}d</span>` : ""}
        <button type="button" class="heart-btn ${isLiked ? "is-liked" : ""}" data-fav-id="${pet.id}" aria-label="Save ${pet.name} to favourites" aria-pressed="${isLiked}">
          ${createHeartSvg()}
        </button>
      </div>
      <div class="pet-card-body">
        <div class="pet-card-title-row">
          <h3>${pet.name}</h3>
          <span class="pet-age-text">${pet.ageLabel}</span>
        </div>
        <p class="pet-breed-text">${pet.breed}</p>
        <div class="pet-meta-strip">
          <span>${pet.gender} &bull; Energy ${pet.energyLevel}/5</span>
          <span class="pet-health-tag">${pet.vaccinated ? "Vaccinated / Checked" : "Needs 1st Shot"}</span>
        </div>
        <div class="pet-badges">
          ${isDesiStar ? '<span class="pet-badge pet-badge-orange">Desi Star</span>' : ""}
          ${pet.personalityTags.map((tag) => `<span class="pet-badge">${tag}</span>`).join("")}
          ${pet.goodWithKids ? '<span class="pet-badge pet-badge-teal">Good with kids</span>' : ""}
        </div>
        <p class="pet-snippet">${pet.story}</p>
        <div class="compare-check-row">
          <label class="compare-check-label">
            <input type="checkbox" data-compare-id="${pet.id}" ${isCompared ? "checked" : ""}>
            <span>Compare</span>
          </label>
          <span>Care: ${pet.spaceNeeded} &bull; Alone ${pet.aloneTolerance}h</span>
        </div>
        <div class="pet-card-actions">
          <button type="button" class="btn btn-outline btn-sm" data-open-id="${pet.id}">View Profile</button>
          <button type="button" class="btn btn-primary btn-sm" data-adopt-id="${pet.id}" ${isAdopted ? "disabled" : ""}>
            ${isAdopted ? "Adopted" : "Adopt"}
          </button>
        </div>
        <button type="button" class="btn btn-ghost btn-sm card-lwm-btn" data-lwm-id="${pet.id}">Preview life with me</button>
      </div>
    `;

    petsGrid.appendChild(card);
  });
}

function resetAllFilters() {
  searchInput.value = "";
  typeFilter.value = "all";
  ageFilter.value = "all";
  sizeFilter.value = "all";
  genderFilter.value = "all";
  sortSelect.value = "newest";
  energySlider.value = "6";
  energySliderLabel.textContent = "Any (1–5)";
  kidsFilter.checked = false;
  otherPetsFilter.checked = false;
  vaccinatedFilter.checked = false;
  apartmentFilter.checked = false;
  visibleLimit = 9;
  renderCategoryBar();
  renderPets();
}

function initFiltersAndCategories() {
  renderCategoryBar();

  categoryBar.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-cat-key]");
    if (!btn) return;
    typeFilter.value = btn.dataset.catKey;
    visibleLimit = 9;
    renderCategoryBar();
    renderPets();
  });

  typeFilter.addEventListener("change", () => {
    visibleLimit = 9;
    renderCategoryBar();
    renderPets();
  });

  energySlider.addEventListener("input", () => {
    const val = Number(energySlider.value);
    energySliderLabel.textContent = val > 5 ? "Any (1–5)" : `Up to ${val} / 5`;
    visibleLimit = 9;
    renderPets();
  });

  [searchInput, ageFilter, sizeFilter, genderFilter, sortSelect, kidsFilter, otherPetsFilter, vaccinatedFilter, apartmentFilter].forEach((el) => {
    el.addEventListener("input", () => {
      visibleLimit = 9;
      renderPets();
    });
    el.addEventListener("change", () => {
      visibleLimit = 9;
      renderPets();
    });
  });

  loadMoreBtn.addEventListener("click", () => {
    visibleLimit += 9;
    renderPets();
  });

  resetFiltersBtn.addEventListener("click", resetAllFilters);
  emptyResetBtn.addEventListener("click", resetAllFilters);

  petsGrid.addEventListener("click", (event) => {
    const favBtn = event.target.closest("[data-fav-id]");
    if (favBtn) {
      toggleFavourite(favBtn.dataset.favId);
      return;
    }

    const openBtn = event.target.closest("[data-open-id]");
    if (openBtn) {
      openPetModal(openBtn.dataset.openId);
      return;
    }

    const adoptBtn = event.target.closest("[data-adopt-id]");
    if (adoptBtn) {
      selectPetInForm(adoptBtn.dataset.adoptId);
      return;
    }

    const lwmBtn = event.target.closest("[data-lwm-id]");
    if (lwmBtn && typeof window.openLifeWithMeForPet === "function") {
      window.openLifeWithMeForPet(lwmBtn.dataset.lwmId);
    }
  });

  petsGrid.addEventListener("change", (event) => {
    const cmpBox = event.target.closest("[data-compare-id]");
    if (cmpBox) {
      toggleComparePet(cmpBox.dataset.compareId, cmpBox);
    }
  });
}

// ==================== 8. COMPARE TOOL (UP TO 3 PETS) ====================
function updateCompareBar() {
  if (compareIds.length === 0) {
    compareBar.classList.add("hidden");
    return;
  }
  compareBar.classList.remove("hidden");
  const names = compareIds.map((id) => PETS.find((p) => p.id === id)?.name).filter(Boolean);
  compareBarText.textContent = `Compare (${compareIds.length}/3): ${names.join(", ")}`;
  compareOpenBtn.disabled = compareIds.length < 2;
}

function toggleComparePet(petId, checkboxEl) {
  if (compareIds.includes(petId)) {
    compareIds = compareIds.filter((id) => id !== petId);
  } else {
    if (compareIds.length >= 3) {
      if (checkboxEl) checkboxEl.checked = false;
      compareBarText.textContent = "Maximum 3 pets can be compared side-by-side.";
      return;
    }
    compareIds = [...compareIds, petId];
  }
  updateCompareBar();
}

function renderCompareTable() {
  const selected = compareIds.map((id) => PETS.find((p) => p.id === id)).filter(Boolean);
  if (selected.length < 2) return;

  const youngestAge = Math.min(...selected.map((p) => p.ageMonths));
  const lowestEnergy = Math.min(...selected.map((p) => p.energyLevel));
  const highestTolerance = Math.max(...selected.map((p) => p.aloneTolerance));

  const rows = [
    {
      label: "Age",
      render: (p) => ({ text: p.ageLabel, best: p.ageMonths === youngestAge })
    },
    {
      label: "Size",
      render: (p) => ({ text: p.size, best: p.size === "Small" })
    },
    {
      label: "Energy (1–5)",
      render: (p) => ({ text: `${p.energyLevel} / 5`, best: p.energyLevel === lowestEnergy })
    },
    {
      label: "Health Status",
      render: (p) => ({ text: p.vaccinated ? "Vaccinated / Checked" : "Needs 1st Shot", best: p.vaccinated })
    },
    {
      label: "Alone Tolerance",
      render: (p) => ({ text: `Up to ${p.aloneTolerance} hrs`, best: p.aloneTolerance === highestTolerance })
    },
    {
      label: "Good with Kids",
      render: (p) => ({ text: p.goodWithKids ? "Yes" : "Adult home", best: p.goodWithKids })
    },
    {
      label: "Care Space Needed",
      render: (p) => ({ text: p.spaceNeeded, best: p.spaceNeeded === "Apartment" })
    }
  ];

  compareTableWrap.innerHTML = `
    <table class="compare-table">
      <thead>
        <tr>
          <th>Feature</th>
          ${selected.map((p) => `
            <th>
              <div class="compare-pet-head">
                <img src="${p.images[0]}" alt="${p.name}" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
                <div>
                  <div>${p.name}</div>
                  <small style="font-weight:400; color:var(--text-muted);">${p.breed}</small>
                </div>
              </div>
            </th>
          `).join("")}
        </tr>
      </thead>
      <tbody>
        ${rows.map((row) => `
          <tr>
            <th>${row.label}</th>
            ${selected.map((p) => {
              const cell = row.render(p);
              return `<td class="${cell.best ? "compare-best-cell" : ""}">${cell.text}</td>`;
            }).join("")}
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function openComparePanel() {
  if (compareIds.length < 2) return;
  lastFocusedBeforeOverlay = document.activeElement;
  renderCompareTable();
  compareBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  compareCloseBtn.focus();
}

function closeComparePanel() {
  compareBackdrop.classList.add("hidden");
  document.body.style.overflow = "";
  if (lastFocusedBeforeOverlay) lastFocusedBeforeOverlay.focus();
}

function initCompareTool() {
  compareOpenBtn.addEventListener("click", openComparePanel);
  compareCloseBtn.addEventListener("click", closeComparePanel);
  compareBackdrop.addEventListener("click", (event) => {
    if (event.target === compareBackdrop) closeComparePanel();
  });
  comparePanel.addEventListener("keydown", (event) => handleTrapKeydown(comparePanel, event));

  compareClearBtn.addEventListener("click", () => {
    compareIds = [];
    updateCompareBar();
    renderPets();
  });
}

// ==================== 9. SWIPE-STYLE PET MATCH DECK ====================
function renderSwipeTray() {
  swipeTrayCount.textContent = String(swipeSessionLikes.length);
  if (swipeSessionLikes.length === 0) {
    swipeTrayList.innerHTML = `<li class="swipe-tray-empty">No likes yet — swipe right on a buddy!</li>`;
    return;
  }

  swipeTrayList.innerHTML = swipeSessionLikes
    .map((id) => PETS.find((p) => p.id === id))
    .filter(Boolean)
    .map((pet) => `
      <li class="swipe-tray-item">
        <img src="${pet.images[0]}" alt="${pet.name}" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
        <div class="swipe-tray-item-info">
          <strong>${pet.name}</strong>
          <span>${pet.breed} &bull; ${pet.ageLabel}</span>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-swipe-view="${pet.id}">View</button>
      </li>
    `)
    .join("");
}

function handleSwipeAction(liked) {
  if (swipeIndex >= PETS.length) return;
  const pet = PETS[swipeIndex];

  if (liked) {
    if (!swipeSessionLikes.includes(pet.id)) swipeSessionLikes.push(pet.id);
    if (!favouriteIds.includes(pet.id)) {
      favouriteIds = [...favouriteIds, pet.id];
      writeStorage(STORAGE_KEYS.favourites, favouriteIds);
      syncFavUI();
      renderPets();
    }
    playChime("like");
  }

  swipeIndex += 1;
  renderSwipeCard();
  renderSwipeTray();
}

function attachDragHandlers(cardEl) {
  let startX = 0;
  let deltaX = 0;
  let isDragging = false;
  const likeStamp = cardEl.querySelector(".swipe-stamp-like");
  const skipStamp = cardEl.querySelector(".swipe-stamp-skip");

  cardEl.addEventListener("pointerdown", (e) => {
    isDragging = true;
    startX = e.clientX;
    deltaX = 0;
    cardEl.classList.add("is-dragging");
    cardEl.setPointerCapture(e.pointerId);
  });

  cardEl.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    deltaX = e.clientX - startX;
    cardEl.style.transform = `translateX(${deltaX}px) rotate(${deltaX * 0.05}deg)`;
    const ratio = Math.min(Math.abs(deltaX) / 90, 1);
    if (deltaX > 12) {
      likeStamp.style.opacity = String(ratio);
      skipStamp.style.opacity = "0";
    } else if (deltaX < -12) {
      skipStamp.style.opacity = String(ratio);
      likeStamp.style.opacity = "0";
    } else {
      likeStamp.style.opacity = "0";
      skipStamp.style.opacity = "0";
    }
  });

  const endDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    cardEl.classList.remove("is-dragging");
    if (deltaX > 85) {
      handleSwipeAction(true);
    } else if (deltaX < -85) {
      handleSwipeAction(false);
    } else {
      cardEl.style.transform = "";
      likeStamp.style.opacity = "0";
      skipStamp.style.opacity = "0";
    }
  };

  cardEl.addEventListener("pointerup", endDrag);
  cardEl.addEventListener("pointercancel", endDrag);
}

function renderSwipeCard() {
  if (swipeIndex >= PETS.length) {
    swipeProgressText.textContent = `Completed all ${PETS.length} pets`;
    swipeControls.classList.add("hidden");
    const likedPets = swipeSessionLikes.map((id) => PETS.find((p) => p.id === id)).filter(Boolean);

    swipeDeck.innerHTML = `
      <div class="swipe-summary-box">
        <h3>You reviewed all ${PETS.length} companions!</h3>
        <p>${likedPets.length > 0 ? `You liked ${likedPets.length} companion(s) — saved in your Favourites.` : "You didn't like any pets this round. Try again anytime!"}</p>
        <div class="swipe-summary-grid">
          ${likedPets.map((p) => `
            <div class="swipe-summary-item">
              <img src="${p.images[0]}" alt="${p.name}" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
              <strong>${p.name}</strong>
            </div>
          `).join("")}
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="swipeRestartBtn">Swipe Again</button>
      </div>
    `;
    return;
  }

  swipeControls.classList.remove("hidden");
  swipeProgressText.textContent = `Card ${swipeIndex + 1} of ${PETS.length}`;
  const pet = PETS[swipeIndex];

  swipeDeck.innerHTML = `
    <article class="swipe-card">
      <div class="swipe-card-img-wrap">
        <img src="${pet.images[0]}" alt="${pet.name}, ${pet.breed}" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
        <span class="swipe-stamp swipe-stamp-like">LIKE</span>
        <span class="swipe-stamp swipe-stamp-skip">SKIP</span>
      </div>
      <div class="swipe-card-body">
        <h3>${pet.name} <small style="color:var(--accent); font-size:0.95rem;">(${pet.ageLabel})</small></h3>
        <p class="pet-breed-text">${pet.breed} &bull; ${pet.spaceNeeded} &bull; Energy ${pet.energyLevel}/5</p>
        <div class="pet-badges">
          ${pet.personalityTags.map((t) => `<span class="pet-badge">${t}</span>`).join("")}
        </div>
        <p class="pet-snippet" style="margin-bottom:0;">${pet.story}</p>
      </div>
    </article>
  `;

  const cardEl = swipeDeck.querySelector(".swipe-card");
  attachDragHandlers(cardEl);
}

function initSwipeDeck() {
  renderSwipeCard();
  renderSwipeTray();

  swipeSkipBtn.addEventListener("click", () => handleSwipeAction(false));
  swipeLikeBtn.addEventListener("click", () => handleSwipeAction(true));
  openDrawerFromTrayBtn.addEventListener("click", openFavDrawer);

  swipeDeck.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      handleSwipeAction(false);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      handleSwipeAction(true);
    }
  });

  swipeDeck.addEventListener("click", (event) => {
    if (event.target.id === "swipeRestartBtn") {
      swipeIndex = 0;
      swipeSessionLikes = [];
      renderSwipeCard();
      renderSwipeTray();
    }
  });

  swipeTrayList.addEventListener("click", (event) => {
    const viewBtn = event.target.closest("[data-swipe-view]");
    if (viewBtn) openPetModal(viewBtn.dataset.swipeView);
  });
}

// ==================== 10. RECENTLY VIEWED ROW ====================
function addRecentlyViewed(petId) {
  recentIds = [petId, ...recentIds.filter((id) => id !== petId)].slice(0, 5);
  writeStorage(STORAGE_KEYS.recent, recentIds);
  renderRecentlyViewed();
}

function renderRecentlyViewed() {
  const items = recentIds.map((id) => PETS.find((p) => p.id === id)).filter(Boolean);
  if (items.length === 0) {
    recentlyViewedSection.classList.add("hidden");
    return;
  }
  recentlyViewedSection.classList.remove("hidden");
  recentlyViewedRow.innerHTML = items.map((pet) => `
    <button type="button" class="recent-chip-card" data-recent-id="${pet.id}">
      <img src="${pet.images[0]}" alt="${pet.name}" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
      <div>
        <strong>${pet.name}</strong>
        <span>${pet.speciesLabel} &bull; ${pet.ageLabel}</span>
      </div>
    </button>
  `).join("");
}

function initRecentlyViewed() {
  renderRecentlyViewed();
  recentlyViewedRow.addEventListener("click", (event) => {
    const card = event.target.closest("[data-recent-id]");
    if (card) openPetModal(card.dataset.recentId);
  });
  clearRecentBtn.addEventListener("click", () => {
    recentIds = [];
    writeStorage(STORAGE_KEYS.recent, recentIds);
    renderRecentlyViewed();
  });
}

// ==================== 11. PROFILE POPUP (3-PHOTO GALLERY, SHARE, MEET & GREET) ====================
function renderModalGallery(pet) {
  const photos = pet.images;
  if (currentGalleryIndex >= photos.length) currentGalleryIndex = 0;
  if (currentGalleryIndex < 0) currentGalleryIndex = photos.length - 1;

  modalImage.src = photos[currentGalleryIndex];
  modalImage.alt = `${pet.name} photo ${currentGalleryIndex + 1} of ${photos.length}`;
  galleryCounter.textContent = `${currentGalleryIndex + 1} / ${photos.length}`;

  galleryThumbs.innerHTML = photos.map((src, idx) => `
    <button type="button" class="gallery-thumb-btn ${idx === currentGalleryIndex ? "is-active" : ""}" data-thumb-idx="${idx}" aria-label="Show photo ${idx + 1}">
      <img src="${src}" alt="" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
    </button>
  `).join("");
}

function populateMeetDates() {
  meetDate.innerHTML = `<option value="">-- Select date --</option>`;
  const now = new Date();
  for (let i = 1; i <= 7; i += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = d.toISOString().split("T")[0];
    const label = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    const opt = document.createElement("option");
    opt.value = label;
    opt.dataset.iso = iso;
    opt.textContent = label;
    meetDate.appendChild(opt);
  }
}

function renderMeetBookingUI(pet) {
  const saved = bookingsMap[pet.id];
  meetError.textContent = "";
  if (saved) {
    meetGreetForm.classList.add("hidden");
    meetConfirmCard.classList.remove("hidden");
    meetConfirmText.textContent = `${pet.name} on ${saved.date} (${saved.slot}). Saved in your browser.`;
  } else {
    meetGreetForm.classList.remove("hidden");
    meetConfirmCard.classList.add("hidden");
    meetDate.value = "";
    meetSlot.value = "";
  }
}

function openPetModal(petId) {
  const pet = PETS.find((item) => item.id === petId);
  if (!pet) return;

  lastFocusedBeforeOverlay = document.activeElement;
  currentModalPetId = pet.id;
  currentGalleryIndex = 0;
  shareFeedback.textContent = "";

  const isAdopted = adoptedIds.includes(pet.id);
  renderModalGallery(pet);

  modalTypeBadge.textContent = `${pet.speciesLabel} • ${pet.ageLabel} • ${pet.gender} • ${pet.spaceNeeded}`;
  modalPetName.textContent = pet.name;
  modalBreed.textContent = pet.breed;
  modalStory.textContent = pet.specialNeeds ? `${pet.story} (${pet.specialNeeds})` : pet.story;

  modalTags.innerHTML = `
    ${pet.personalityTags.map((t) => `<span class="pet-badge">${t}</span>`).join("")}
    <span class="pet-badge ${pet.goodWithKids ? "pet-badge-teal" : ""}">${pet.goodWithKids ? "Good with kids" : "Adult home"}</span>
    <span class="pet-badge">${pet.goodWithOtherPets ? "Pet-friendly" : "Solo pet"}</span>
    <span class="pet-badge">${pet.vaccinated ? "Vaccinated / Checked" : "Pending shot"}</span>
    <span class="pet-badge pet-badge-orange">Energy ${pet.energyLevel}/5 &bull; ${pet.spaceNeeded}</span>
  `;

  if (pet.video) {
    modalVideoWrap.innerHTML = `
      <video controls playsinline preload="none" poster="${pet.images[0]}">
        <source src="${pet.video}" type="video/webm">
        Your browser does not support HTML5 video playback.
      </video>
    `;
  } else {
    modalVideoWrap.innerHTML = `
      <div class="video-coming-soon">
        <strong>Video coming soon</strong>
        <p>Our foster volunteer is filming a fresh clip of ${pet.name}. Enjoy the 3-photo gallery above!</p>
      </div>
    `;
  }

  renderMeetBookingUI(pet);

  modalAdoptBtn.disabled = isAdopted;
  modalAdoptBtn.textContent = isAdopted ? `${pet.name} Is Adopted` : `Adopt ${pet.name}`;
  updateModalFavButton(pet.id);
  addRecentlyViewed(pet.id);

  petModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  modalCloseBtn.focus();
}

function closePetModal() {
  const activeVideo = modalVideoWrap.querySelector("video");
  if (activeVideo) activeVideo.pause();
  petModal.classList.add("hidden");
  document.body.style.overflow = "";
  currentModalPetId = null;
  if (lastFocusedBeforeOverlay) lastFocusedBeforeOverlay.focus();
}

function initModal() {
  populateMeetDates();

  modalCloseBtn.addEventListener("click", closePetModal);
  petModal.addEventListener("click", (event) => {
    if (event.target === petModal) closePetModal();
  });
  modalCard.addEventListener("keydown", (event) => handleTrapKeydown(modalCard, event));

  galleryPrevBtn.addEventListener("click", () => {
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (!pet) return;
    currentGalleryIndex -= 1;
    renderModalGallery(pet);
  });

  galleryNextBtn.addEventListener("click", () => {
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (!pet) return;
    currentGalleryIndex += 1;
    renderModalGallery(pet);
  });

  galleryThumbs.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-thumb-idx]");
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (!btn || !pet) return;
    currentGalleryIndex = Number(btn.dataset.thumbIdx);
    renderModalGallery(pet);
  });

  // Touch swipe inside gallery carousel
  let touchStartX = 0;
  galleryCarousel.addEventListener("pointerdown", (e) => {
    touchStartX = e.clientX;
  });
  galleryCarousel.addEventListener("pointerup", (e) => {
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (!pet) return;
    const diff = e.clientX - touchStartX;
    if (Math.abs(diff) > 45) {
      currentGalleryIndex += diff < 0 ? 1 : -1;
      renderModalGallery(pet);
    }
  });

  modalFavBtn.addEventListener("click", () => {
    if (currentModalPetId) toggleFavourite(currentModalPetId);
  });

  modalShareBtn.addEventListener("click", async () => {
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (!pet) return;
    const summary = `Meet ${pet.name} (${pet.breed}, ${pet.ageLabel}) on Pet House! ${pet.personalityTags.join(", ")}. ${pet.spaceNeeded}, ${pet.vaccinated ? "Vaccinated/Checked" : "Needs 1st Shot"}. Adopt, don't shop!`;
    try {
      await navigator.clipboard.writeText(summary);
      shareFeedback.textContent = "Profile summary copied to clipboard!";
    } catch (err) {
      shareFeedback.textContent = `Share summary: "${summary}"`;
    }
  });

  meetGreetForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (!pet) return;
    if (!meetDate.value || !meetSlot.value) {
      meetError.textContent = "Please choose both a date and a morning/evening slot.";
      return;
    }
    bookingsMap[pet.id] = { date: meetDate.value, slot: meetSlot.value };
    writeStorage(STORAGE_KEYS.bookings, bookingsMap);
    playChime("like");
    renderMeetBookingUI(pet);
  });

  meetCancelBtn.addEventListener("click", () => {
    if (!currentModalPetId) return;
    delete bookingsMap[currentModalPetId];
    writeStorage(STORAGE_KEYS.bookings, bookingsMap);
    const pet = PETS.find((p) => p.id === currentModalPetId);
    if (pet) renderMeetBookingUI(pet);
  });

  const modalLifeBtn = document.getElementById("modalLifeBtn");
  if (modalLifeBtn) {
    modalLifeBtn.addEventListener("click", () => {
      if (!currentModalPetId) return;
      const chosenId = currentModalPetId;
      closePetModal();
      if (typeof window.openLifeWithMeForPet === "function") {
        window.openLifeWithMeForPet(chosenId);
      }
    });
  }

  modalAdoptBtn.addEventListener("click", () => {
    if (!currentModalPetId) return;
    const chosenId = currentModalPetId;
    closePetModal();
    selectPetInForm(chosenId);
  });
}

// ==================== 12. FIND MY MATCH QUIZ ====================
function getEnergyBucket(level) {
  if (level <= 2) return "Low";
  if (level === 3) return "Medium";
  return "High";
}

function scorePetForAnswers(pet, answers) {
  let score = 56;
  const reasons = [];
  const petEnergyLabel = getEnergyBucket(pet.energyLevel);

  if (petEnergyLabel === answers.energy) {
    score += 18;
    reasons.push(`matches your ${answers.energy.toLowerCase()}-energy routine`);
  } else if (petEnergyLabel === "Medium" || answers.energy === "Medium") {
    score += 9;
  }

  if (answers.home === "apartment") {
    if (pet.spaceNeeded === "Apartment" && pet.size === "Small") {
      score += 12;
      reasons.push("fits comfortably in a cozy apartment");
    } else if (pet.spaceNeeded === "Apartment") {
      score += 7;
      reasons.push(
        pet.type === "Dog"
          ? "adapts well to flat living with daily walks"
          : "adapts well to flat living with gentle indoor play"
      );
    }
  } else if (answers.home === "medium" && pet.size !== "Large") {
    score += 10;
    reasons.push("great fit for a medium-sized home");
  } else if (answers.home === "house") {
    score += 10;
    if (pet.size === "Large" || pet.energyLevel >= 4) {
      reasons.push("loves having extra space to stretch out");
    }
  }

  if (answers.kids === "yes") {
    if (pet.goodWithKids) {
      score += 10;
      reasons.push("gentle and friendly with kids");
    } else {
      score -= 22;
    }
  } else {
    score += 4;
  }

  if (answers.alone === "high") {
    if (pet.type === "Cat" || pet.type === "Fish" || pet.energyLevel <= 2) {
      score += 8;
      reasons.push("stays calm during longer solo hours");
    } else if (pet.ageGroup === "baby") {
      score -= 10;
    }
  } else {
    score += 5;
  }

  if (answers.experience === "first" && pet.ageGroup !== "baby" && pet.energyLevel <= 3) {
    score += 6;
  }

  const clamped = Math.max(55, Math.min(99, score));
  const summary = reasons.length > 0
    ? `${pet.name} ${reasons.slice(0, 2).join(" and ")}.`
    : `${pet.name} is a balanced, adaptable ${pet.breed.toLowerCase()} for your home.`;

  return { pet, score: clamped, reason: summary };
}

function renderQuizStep() {
  const total = QUIZ_QUESTIONS.length;
  const currentQ = QUIZ_QUESTIONS[quizIndex];
  const pct = Math.round(((quizIndex + 1) / total) * 100);

  quizStepLabel.textContent = `Question ${quizIndex + 1} of ${total}`;
  quizProgressBar.setAttribute("aria-valuenow", String(pct));
  quizProgressFill.style.width = `${pct}%`;

  const selectedValue = quizAnswers[currentQ.id];
  quizBody.innerHTML = `
    <h3 class="quiz-question-title">${currentQ.question}</h3>
    <div class="quiz-options">
      ${currentQ.options.map((opt) => `
        <button type="button" class="quiz-option-btn ${selectedValue === opt.value ? "is-selected" : ""}" data-quiz-value="${opt.value}">
          <strong>${opt.title}</strong>
          <span>${opt.desc}</span>
        </button>
      `).join("")}
    </div>
  `;

  quizPrevBtn.disabled = quizIndex === 0;
  quizNextBtn.disabled = !selectedValue;
  quizNextBtn.textContent = quizIndex === total - 1 ? "See My Top 3 Matches" : "Next Question";
  quizFooter.classList.remove("hidden");
}

function renderQuizResults() {
  quizStepLabel.textContent = "Your Top 3 PetHouse Matches";
  quizProgressBar.setAttribute("aria-valuenow", "100");
  quizProgressFill.style.width = "100%";

  const candidates = PETS.filter((pet) => !adoptedIds.includes(pet.id));
  const pool = candidates.length >= 3 ? candidates : PETS;

  const ranked = pool
    .map((pet) => scorePetForAnswers(pet, quizAnswers))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  quizBody.innerHTML = `
    <h3 class="quiz-question-title">Meet the companions picked for your lifestyle</h3>
    <div class="quiz-results-grid">
      ${ranked.map(({ pet, score, reason }) => `
        <article class="match-card">
          <img src="${pet.images[0]}" alt="${pet.name}, ${pet.breed}" loading="lazy" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
          <div class="match-card-body">
            <span class="match-score-pill">${score}% Match</span>
            <h4>${pet.name} <small>(${pet.speciesLabel})</small></h4>
            <p class="match-reason">${reason}</p>
            <button type="button" class="btn btn-primary btn-sm" data-quiz-open="${pet.id}">View Profile</button>
          </div>
        </article>
      `).join("")}
    </div>
    <div style="margin-top: 20px; text-align: center;">
      <button type="button" class="btn btn-ghost btn-sm" id="quizRetakeBtn">Retake Quiz</button>
    </div>
  `;

  quizFooter.classList.add("hidden");
}

function initQuiz() {
  renderQuizStep();

  quizBody.addEventListener("click", (event) => {
    const optBtn = event.target.closest("[data-quiz-value]");
    if (optBtn) {
      quizAnswers[QUIZ_QUESTIONS[quizIndex].id] = optBtn.dataset.quizValue;
      renderQuizStep();
      return;
    }

    const openBtn = event.target.closest("[data-quiz-open]");
    if (openBtn) {
      openPetModal(openBtn.dataset.quizOpen);
      return;
    }

    if (event.target.id === "quizRetakeBtn") {
      quizIndex = 0;
      quizAnswers = {};
      renderQuizStep();
    }
  });

  quizPrevBtn.addEventListener("click", () => {
    if (quizIndex > 0) {
      quizIndex -= 1;
      renderQuizStep();
    }
  });

  quizNextBtn.addEventListener("click", () => {
    const currentQ = QUIZ_QUESTIONS[quizIndex];
    if (!quizAnswers[currentQ.id]) return;

    if (quizIndex < QUIZ_QUESTIONS.length - 1) {
      quizIndex += 1;
      renderQuizStep();
    } else {
      renderQuizResults();
    }
  });
}

// ==================== 13. RULE-BASED ASK PETBOT ====================
function appendBotMessage(text, isUser = false) {
  const bubble = document.createElement("div");
  bubble.className = isUser ? "user-msg" : "bot-msg";
  bubble.textContent = text;
  petbotMessages.appendChild(bubble);
  petbotMessages.scrollTop = petbotMessages.scrollHeight;
}

function getBotReply(rawQuery) {
  const q = rawQuery.toLowerCase();

  if (q.includes("health") || q.includes("care") || q.includes("check")) {
    return "Every Pet House companion receives vet health checks, and 23 of 24 pets are already vaccinated/checked. Adoption has zero selling or rental fees—only a commitment to responsible care!";
  }

  if (q.includes("apartment") || q.includes("flat") || q.includes("small")) {
    const apt = PETS.filter((p) => p.spaceNeeded === "Apartment" && p.energyLevel <= 2).slice(0, 3);
    return `Great apartment companions include ${apt.map((p) => `${p.name} (${p.breed})`).join(", ")}. Remember balcony safety nets for cats!`;
  }

  if (q.includes("vaccin") || q.includes("adopt") || q.includes("how") || q.includes("process")) {
    return "Adoption has 4 steps: Apply below, volunteer safety review, Meet & Greet (book inside any pet's popup), and Welcome Home. 23 of 24 pets are already vaccinated/checked!";
  }

  if (q.includes("kid") || q.includes("child") || q.includes("family")) {
    const kidPets = PETS.filter((p) => p.goodWithKids).slice(0, 3);
    return `Kid-friendly companions include ${kidPets.map((p) => `${p.name} (${p.speciesLabel})`).join(", ")}.`;
  }

  if (q.includes("dog") || q.includes("indie")) {
    const dogs = PETS.filter((p) => p.type === "Dog").slice(0, 3);
    return `We have 6 dogs including Indies! Check out ${dogs.map((p) => p.name).join(", ")}, plus senior Golu and brave tripod Rani.`;
  }

  if (q.includes("cat") || q.includes("kitten")) {
    const cats = PETS.filter((p) => p.type === "Cat").slice(0, 3);
    return `We have 5 lovely cats: ${cats.map((p) => `${p.name} (${p.breed})`).join(", ")}, plus Leo and senior Simba.`;
  }

  if (q.includes("fish") || q.includes("bird") || q.includes("rabbit") || q.includes("hamster") || q.includes("guinea")) {
    return "We list only domestic, legally adoptable small companions: rabbits (Coco, Bunty, Pebble), hamsters (Peanut, Mochi), guinea pigs (Ginger, Oreo), domestic birds (Kiwi, Mithu, Mango), and fish (Goldie, Neel, Aurora).";
  }

  return "I'm a simple keyword demo bot (not AI). Ask me about health & care, apartment pets, kids, vaccination, dogs, cats, rabbits, birds, or fish!";
}

function initPetBot() {
  appendBotMessage("Hi! I'm PetBot (a simple rule-based demo bot, not AI). Ask me about health & care, apartments, vaccination, or pet types!");

  petbotToggle.addEventListener("click", () => {
    const isHidden = petbotWindow.classList.toggle("hidden");
    petbotToggle.setAttribute("aria-expanded", String(!isHidden));
    if (!isHidden) petbotInput.focus();
  });

  petbotCloseBtn.addEventListener("click", () => {
    petbotWindow.classList.add("hidden");
    petbotToggle.setAttribute("aria-expanded", "false");
    petbotToggle.focus();
  });

  petbotChips.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-bot-q]");
    if (!chip) return;
    const text = chip.dataset.botQ;
    appendBotMessage(text, true);
    appendBotMessage(getBotReply(text));
  });

  petbotForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = petbotInput.value.trim();
    if (!text) return;
    appendBotMessage(text, true);
    petbotInput.value = "";
    appendBotMessage(getBotReply(text));
  });
}

// ==================== 15. ADOPTION FORM, CERTIFICATE & MEMORY ====================
function populatePetSelect() {
  const currentValue = petSelect.value;
  petSelect.innerHTML = `<option value="">-- Choose an available companion --</option>`;

  PETS.forEach((pet) => {
    const isAdopted = adoptedIds.includes(pet.id);
    const opt = document.createElement("option");
    opt.value = pet.id;
    opt.textContent = isAdopted
      ? `${pet.name} (${pet.breed}) — Adopted`
      : `${pet.name} (${pet.speciesLabel} • ${pet.ageLabel})`;
    opt.disabled = isAdopted;
    petSelect.appendChild(opt);
  });

  if (currentValue && !adoptedIds.includes(currentValue)) {
    petSelect.value = currentValue;
  }
}

function selectPetInForm(petId) {
  if (adoptedIds.includes(petId)) return;
  populatePetSelect();
  petSelect.value = petId;
  clearFieldError(petSelect, "errorPet");
  document.getElementById("adopt").scrollIntoView({ behavior: "smooth" });
  petSelect.focus();
}

function updateAdoptedMemoryUI() {
  if (adoptedIds.length === 0) {
    adoptedMemoryText.textContent = "No sample adoptions submitted yet in this browser.";
    clearAdoptedBtn.classList.add("hidden");
    return;
  }

  const names = adoptedIds
    .map((id) => PETS.find((p) => p.id === id)?.name)
    .filter(Boolean);
  adoptedMemoryText.textContent = `Marked as adopted: ${names.join(", ")}.`;
  clearAdoptedBtn.classList.remove("hidden");
}

function setFieldError(inputEl, errorId, message) {
  const errEl = document.getElementById(errorId);
  if (errEl) errEl.textContent = message;
  if (inputEl) {
    inputEl.classList.add("is-invalid");
    inputEl.setAttribute("aria-invalid", "true");
  }
}

function clearFieldError(inputEl, errorId) {
  const errEl = document.getElementById(errorId);
  if (errEl) errEl.textContent = "";
  if (inputEl) {
    inputEl.classList.remove("is-invalid");
    inputEl.removeAttribute("aria-invalid");
  }
}

function launchConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const colors = ["#f46036", "#2a9d8f", "#ffd166", "#ff9f7f", "#ffffff"];
  confettiLayer.innerHTML = "";

  for (let i = 0; i < 48; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.45}s`;
    confettiLayer.appendChild(piece);
  }

  window.setTimeout(() => {
    confettiLayer.innerHTML = "";
  }, 3000);
}

function validateAdoptionForm() {
  const fullNameEl = document.getElementById("fullName");
  const emailEl = document.getElementById("email");
  const phoneEl = document.getElementById("phone");
  const ageEl = document.getElementById("applicantAge");
  const cityEl = document.getElementById("city");
  const agreeEl = document.getElementById("agreeCheck");

  let isValid = true;

  if (fullNameEl.value.trim().length < 2) {
    setFieldError(fullNameEl, "errorFullName", "Please enter your full name (at least 2 characters).");
    isValid = false;
  } else {
    clearFieldError(fullNameEl, "errorFullName");
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(emailEl.value.trim())) {
    setFieldError(emailEl, "errorEmail", "Please enter a valid email address.");
    isValid = false;
  } else {
    clearFieldError(emailEl, "errorEmail");
  }

  const cleanPhone = phoneEl.value.replace(/\D/g, "");
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    setFieldError(phoneEl, "errorPhone", "Enter a valid 10-digit Indian mobile number (starts with 6–9).");
    isValid = false;
  } else {
    phoneEl.value = cleanPhone;
    clearFieldError(phoneEl, "errorPhone");
  }

  const ageNum = Number(ageEl.value);
  if (!ageEl.value || Number.isNaN(ageNum) || ageNum < 18 || ageNum > 110) {
    setFieldError(ageEl, "errorAge", "Applicants must be 18 years or older.");
    isValid = false;
  } else {
    clearFieldError(ageEl, "errorAge");
  }

  if (cityEl.value.trim().length < 2) {
    setFieldError(cityEl, "errorCity", "Please enter your city.");
    isValid = false;
  } else {
    clearFieldError(cityEl, "errorCity");
  }

  if (!petSelect.value || adoptedIds.includes(petSelect.value)) {
    setFieldError(petSelect, "errorPet", "Please select an available pet.");
    isValid = false;
  } else {
    clearFieldError(petSelect, "errorPet");
  }

  if (reasonInput.value.trim().length < 15) {
    setFieldError(reasonInput, "errorReason", "Please share at least 15 characters about why you want to adopt.");
    isValid = false;
  } else {
    clearFieldError(reasonInput, "errorReason");
  }

  if (!agreeEl.checked) {
    setFieldError(agreeEl, "errorAgree", "Please tick the care commitment checkbox to continue.");
    isValid = false;
  } else {
    clearFieldError(agreeEl, "errorAgree");
  }

  return isValid;
}

function initAdoptionForm() {
  populatePetSelect();
  updateAdoptedMemoryUI();

  reasonInput.addEventListener("input", () => {
    reasonCounter.textContent = `${reasonInput.value.trim().length} / 15 min chars`;
  });

  printCertBtn.addEventListener("click", () => window.print());

  adoptForm.addEventListener("submit", (event) => {
    event.preventDefault();
    formSuccess.classList.add("hidden");

    if (!validateAdoptionForm()) return;

    const chosenPet = PETS.find((p) => p.id === petSelect.value);
    const applicantName = document.getElementById("fullName").value.trim();
    const cityName = document.getElementById("city").value.trim();

    if (chosenPet && !adoptedIds.includes(chosenPet.id)) {
      adoptedIds = [...adoptedIds, chosenPet.id];
      writeStorage(STORAGE_KEYS.adopted, adoptedIds);
    }

    const petDisplay = chosenPet ? `${chosenPet.name} (${chosenPet.breed})` : "your chosen pet";
    successMessage.textContent = `Thank you, ${applicantName}! Your sample adoption request for ${petDisplay} is saved in your browser.`;

    certDetails.textContent = `This certifies that ${applicantName} from ${cityName} submitted a sample adoption pledge for ${petDisplay}.`;
    certRefId.textContent = `Sample Ref: PH-${Math.floor(100000 + Math.random() * 900000)}`;
    certDate.textContent = `Date: ${new Date().toLocaleDateString("en-IN")}`;

    formSuccess.classList.remove("hidden");
    playChime("adopt");
    launchConfetti();

    adoptForm.reset();
    reasonCounter.textContent = "0 / 15 min chars";
    populatePetSelect();
    updateAdoptedMemoryUI();
    renderPets();
  });

  clearAdoptedBtn.addEventListener("click", () => {
    adoptedIds = [];
    writeStorage(STORAGE_KEYS.adopted, adoptedIds);
    formSuccess.classList.add("hidden");
    populatePetSelect();
    updateAdoptedMemoryUI();
    renderPets();
  });
}

// ==================== 16. SPONSOR, SCROLL ANIMATIONS, GLOBAL ESC & CURSOR TRAIL ====================
function initSponsorButtons() {
  sponsorButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tier = btn.dataset.tier || "Volunteer Support";
      sponsorFeedback.textContent = `Thank you for pledging your time as a "${tier}"! (Community demo — zero fees or payments.)`;
    });
  });
}

function animateCounter(el) {
  const target = Number(el.dataset.target || 0);
  const suffix = el.dataset.suffix || "";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = `${target}${suffix}`;
    return;
  }

  const duration = 1100;
  const start = performance.now();

  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    el.textContent = `${Math.floor(progress * target)}${suffix}`;
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = `${target}${suffix}`;
    }
  }

  requestAnimationFrame(tick);
}

function initScrollAnimations() {
  const reveals = document.querySelectorAll(".reveal");
  const counters = document.querySelectorAll(".stat-number");

  if (!("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-visible"));
    counters.forEach(animateCounter);
    return;
  }

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  reveals.forEach((el) => revealObserver.observe(el));

  const counterObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );
  counters.forEach((el) => counterObserver.observe(el));
}

function initPawCursorTrail() {
  if (!window.matchMedia("(pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let lastSpawn = 0;
  document.addEventListener("mousemove", (event) => {
    const now = performance.now();
    if (now - lastSpawn < 95) return;
    lastSpawn = now;

    const paw = document.createElement("span");
    paw.className = "cursor-paw";
    paw.style.left = `${event.clientX}px`;
    paw.style.top = `${event.clientY}px`;
    paw.innerHTML = `<svg viewBox="0 0 32 32" width="16" height="16" fill="currentColor"><circle cx="9" cy="11" r="3"/><circle cx="16" cy="7.5" r="3"/><circle cx="23" cy="11" r="3"/><path d="M16 13.5c-4.8 0-8.5 3.6-8.5 7.5 0 2.6 2 4.5 4.6 4.5 1.5 0 2.7-.6 3.9-.6s2.4.6 3.9.6c2.6 0 4.6-1.9 4.6-4.5 0-3.9-3.7-7.5-8.5-7.5z"/></svg>`;
    pawTrailLayer.appendChild(paw);
    window.setTimeout(() => paw.remove(), 850);
  }, { passive: true });
}

function initGlobalEscape() {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!petModal.classList.contains("hidden")) {
      closePetModal();
    } else if (!favDrawerBackdrop.classList.contains("hidden")) {
      closeFavDrawer();
    } else if (!compareBackdrop.classList.contains("hidden")) {
      closeComparePanel();
    } else if (!petbotWindow.classList.contains("hidden")) {
      petbotWindow.classList.add("hidden");
      petbotToggle.setAttribute("aria-expanded", "false");
      petbotToggle.focus();
    }
  });
}

// ==================== 17. BOOTSTRAP ====================
document.addEventListener("DOMContentLoaded", () => {
  initThemeSoundAndNav();
  syncFavUI();
  initFavDrawer();
  initFiltersAndCategories();
  renderPets();
  initCompareTool();
  initSwipeDeck();
  initRecentlyViewed();
  initModal();
  initQuiz();
  initAdoptionForm();
  initSponsorButtons();
  initPetBot();
  initScrollAnimations();
  initPawCursorTrail();
  initGlobalEscape();
});
