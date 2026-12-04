/* ==========================================================================
   PetHouse — "Life With Me" 24-Hour Routine Preview (lifewithme.js)
   Plain vanilla JS loaded after script.js; reads window.PETS.
   All pets, tolerances, and costs are fictional sample data.
   ========================================================================== */

"use strict";

// 1. Pure Readiness Scoring Function (does NOT touch the DOM)
function calculateReadiness(pet, user) {
  const activityMap = { low: 1, medium: 3, high: 5 };
  const userLevel = activityMap[user.activity] || 3;

  // Rule 1: Alone time penalty
  let alonePenalty = 0;
  if (user.hoursAway > pet.aloneTolerance) {
    alonePenalty = Math.min(35, (user.hoursAway - pet.aloneTolerance) * 7);
  }

  // Rule 2: Energy gap penalty
  const energyPenalty = Math.min(20, Math.abs(pet.energy - userLevel) * 5);

  // Rule 3: Space penalty
  let spacePenalty = 0;
  if (pet.space === "house" && user.home === "flat") {
    spacePenalty = 15;
  } else if (pet.space === "house" && user.home === "house" && !user.garden) {
    spacePenalty = 8;
  }

  // Rule 4: Kids compatibility penalty
  const kidsPenalty = user.kids && !pet.goodWithKids ? 15 : 0;

  // Rule 5: Budget penalty
  let budgetPenalty = 0;
  if (pet.monthlyCost > user.budget && user.budget > 0) {
    budgetPenalty = Math.min(
      20,
      Math.round(((pet.monthlyCost - user.budget) / user.budget) * 40)
    );
  }

  const rawScore = 100 - (alonePenalty + energyPenalty + spacePenalty + kidsPenalty + budgetPenalty);
  const score = Math.max(0, Math.min(100, rawScore));

  // Build 2 to 4 plain-language notes
  const petName = pet.name || "This pet";
  const notes = [];

  if (alonePenalty > 0) {
    notes.push(`${petName} can stay alone about ${pet.aloneTolerance} hours. You will be away ${user.hoursAway} hours.`);
  }
  if (energyPenalty >= 10) {
    notes.push(`${petName}'s energy (${pet.energy}/5) differs noticeably from your ${user.activity} daily activity pace.`);
  }
  if (spacePenalty === 15) {
    notes.push(`${petName} thrives with yard space, whereas a flat offers limited room to stretch out.`);
  } else if (spacePenalty === 8) {
    notes.push(`A house without a garden means ${petName} will rely on regular outdoor walks.`);
  }
  if (kidsPenalty > 0) {
    notes.push(`${petName} prefers a calm, adult-only home rather than young kids around.`);
  }
  if (budgetPenalty > 0) {
    notes.push(`Estimated monthly upkeep (₹${pet.monthlyCost}) is above your ₹${user.budget} plan.`);
  }

  if (score >= 75) {
    notes.unshift(`Strong fit! ${petName}'s daily rhythm blends smoothly with your routine and home.`);
  }
  if (notes.length < 2) {
    notes.push(`${petName}'s alone-time comfort (${pet.aloneTolerance} hrs) works well with your schedule.`);
  }
  if (notes.length < 2) {
    notes.push(`${petName} suits a ${pet.space === "house" ? "house with outdoor space" : "flat or house"} and ${pet.goodWithKids ? "is gentle with kids" : "thrives in a calm adult home"}.`);
  }

  return {
    score,
    penalties: {
      alone: alonePenalty,
      energy: energyPenalty,
      space: spacePenalty,
      kids: kidsPenalty,
      budget: budgetPenalty
    },
    notes: notes.slice(0, 4)
  };
}

function getScoreBand(score) {
  if (score >= 75) return { color: "green", label: "Great Match" };
  if (score >= 50) return { color: "amber", label: "Workable With Care" };
  return { color: "red", label: "Challenging Fit" };
}

// 2. 24-Hour Timeline Builder
function buildTimelineBlocks(pet, user) {
  const morningLabel = pet.type === "Dog"
    ? "Morning walk & sniff"
    : pet.type === "Fish"
      ? "Tank check & morning light"
      : "Morning play & stretch";

  const eveningLabel = pet.type === "Dog"
    ? "Evening walk & fetch"
    : pet.type === "Fish"
      ? "Calm aquarium observation"
      : "Evening bonding & play";

  const extraHours = user.hoursAway - pet.aloneTolerance;
  let aloneClass = "";
  let aloneText = `${user.hoursAway} hrs alone (within ${pet.aloneTolerance}h comfort)`;

  if (extraHours > 3) {
    aloneClass = "is-red";
    aloneText = `${user.hoursAway} hrs alone (exceeds ${pet.aloneTolerance}h tolerance!)`;
  } else if (extraHours > 0) {
    aloneClass = "is-amber";
    aloneText = `${user.hoursAway} hrs alone (slightly over ${pet.aloneTolerance}h comfort)`;
  }

  // Visual height scales gently with hoursAway
  const aloneHeight = Math.max(48, 44 + user.hoursAway * 4);

  return [
    { time: "7:00 AM", title: `Wake up with ${pet.name}`, duration: "15 min", extraClass: "" },
    { time: "7:15 AM", title: morningLabel, duration: pet.energy >= 4 ? "40 min" : "20 min", extraClass: "" },
    { time: "8:00 AM", title: "Fresh breakfast & water", duration: "15 min", extraClass: "" },
    {
      time: "9:00 AM+",
      title: `Alone time — ${aloneText}`,
      duration: `${user.hoursAway} hrs`,
      extraClass: `lwm-block-alone ${aloneClass}`,
      minHeight: aloneHeight
    },
    { time: "6:00 PM", title: eveningLabel, duration: pet.energy >= 4 ? "45 min" : "25 min", extraClass: "" },
    { time: "7:30 PM", title: "Dinner & calm unwind", duration: "20 min", extraClass: "" },
    { time: "10:00 PM", title: `Bedtime & restful sleep`, duration: "8 hrs", extraClass: "" }
  ];
}

// 3. UI Controller
(function initLifeWithMeModule() {
  const lwmForm = document.getElementById("lwmForm");
  if (!lwmForm) return;

  const lwmPetSelect = document.getElementById("lwmPetSelect");
  const lwmHoursAway = document.getElementById("lwmHoursAway");
  const lwmHoursLabel = document.getElementById("lwmHoursLabel");
  const lwmHome = document.getElementById("lwmHome");
  const lwmGarden = document.getElementById("lwmGarden");
  const lwmKids = document.getElementById("lwmKids");
  const lwmActivity = document.getElementById("lwmActivity");

  const lwmPlaceholder = document.getElementById("lwmPlaceholder");
  const lwmDashboard = document.getElementById("lwmDashboard");
  const lwmRingContainer = document.getElementById("lwmRingContainer");
  const lwmRingFill = document.getElementById("lwmRingFill");
  const lwmScoreNum = document.getElementById("lwmScoreNum");
  const lwmStatusPill = document.getElementById("lwmStatusPill");
  const lwmResultTitle = document.getElementById("lwmResultTitle");
  const lwmResultSubtitle = document.getElementById("lwmResultSubtitle");
  const lwmTimeline = document.getElementById("lwmTimeline");
  const lwmNotesList = document.getElementById("lwmNotesList");
  const lwmAltsGrid = document.getElementById("lwmAltsGrid");
  const lwmWhyBtn = document.getElementById("lwmWhyBtn");
  const lwmWhyPanel = document.getElementById("lwmWhyPanel");

  const RING_CIRCUMFERENCE = 2 * Math.PI * 52; // ~326.73

  function populateDropdown() {
    const pets = window.PETS || [];
    lwmPetSelect.innerHTML = `<option value="">-- Select a pet --</option>`;
    pets.forEach((pet) => {
      const opt = document.createElement("option");
      opt.value = pet.id;
      opt.textContent = `${pet.name} (${pet.breed} • ${pet.ageLabel})`;
      lwmPetSelect.appendChild(opt);
    });
  }

  function setError(el, errId, msg) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = msg;
    if (el) {
      el.classList.add("is-invalid");
      el.setAttribute("aria-invalid", "true");
    }
  }

  function clearError(el, errId) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = "";
    if (el) {
      el.classList.remove("is-invalid");
      el.removeAttribute("aria-invalid");
    }
  }

  function readAndValidateUserInputs() {
    let valid = true;

    if (!lwmPetSelect.value) {
      setError(lwmPetSelect, "lwmErrPet", "Please pick a pet to preview.");
      valid = false;
    } else {
      clearError(lwmPetSelect, "lwmErrPet");
    }

    if (!lwmHome.value) {
      setError(lwmHome, "lwmErrHome", "Please select flat or house.");
      valid = false;
    } else {
      clearError(lwmHome, "lwmErrHome");
    }

    if (!lwmGarden.value) {
      setError(lwmGarden, "lwmErrGarden", "Please choose yes or no.");
      valid = false;
    } else {
      clearError(lwmGarden, "lwmErrGarden");
    }

    if (!lwmKids.value) {
      setError(lwmKids, "lwmErrKids", "Please choose yes or no.");
      valid = false;
    } else {
      clearError(lwmKids, "lwmErrKids");
    }

    if (!lwmActivity.value) {
      setError(lwmActivity, "lwmErrActivity", "Please select your activity level.");
      valid = false;
    } else {
      clearError(lwmActivity, "lwmErrActivity");
    }

    if (!valid) return null;

    return {
      petId: lwmPetSelect.value,
      user: {
        hoursAway: Number(lwmHoursAway.value),
        home: lwmHome.value,
        garden: lwmGarden.value === "yes",
        kids: lwmKids.value === "yes",
        activity: lwmActivity.value,
        budget: 0
      }
    };
  }

  function animateRingAndNumber(targetScore, colorClass) {
    lwmRingFill.classList.remove("is-green", "is-amber", "is-red");
    lwmRingFill.classList.add(`is-${colorClass}`);
    lwmRingContainer.setAttribute("aria-label", `Readiness score ${targetScore} out of 100`);

    const offset = RING_CIRCUMFERENCE * (1 - targetScore / 100);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      lwmRingFill.style.strokeDashoffset = String(offset);
      lwmScoreNum.textContent = String(targetScore);
      return;
    }

    // Reset slightly so re-running animates cleanly
    lwmRingFill.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    window.requestAnimationFrame(() => {
      lwmRingFill.style.strokeDashoffset = String(offset);
    });

    const start = performance.now();
    const duration = 750;
    function step(now) {
      const p = Math.min((now - start) / duration, 1);
      lwmScoreNum.textContent = String(Math.round(p * targetScore));
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function renderPreview(petId, user) {
    const pets = window.PETS || [];
    const pet = pets.find((p) => p.id === petId);
    if (!pet) return;

    const result = calculateReadiness(pet, user);
    const band = getScoreBand(result.score);

    lwmPlaceholder.classList.add("hidden");
    lwmDashboard.classList.remove("hidden");

    lwmStatusPill.className = `lwm-status-pill is-${band.color}`;
    lwmStatusPill.textContent = band.label;
    lwmResultTitle.textContent = `A Day With ${pet.name}`;
    lwmResultSubtitle.textContent = `${pet.breed} • Comfortably alone up to ${pet.aloneTolerance}h • Care: ${pet.spaceNeeded}`;

    animateRingAndNumber(result.score, band.color);

    // 24-Hour Staggered Timeline
    const blocks = buildTimelineBlocks(pet, user);
    lwmTimeline.innerHTML = "";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    blocks.forEach((blk, idx) => {
      const row = document.createElement("div");
      row.className = `lwm-block ${blk.extraClass}`;
      if (blk.minHeight) row.style.minHeight = `${blk.minHeight}px`;
      row.style.transitionDelay = reduced ? "0ms" : `${idx * 70}ms`;
      row.innerHTML = `
        <span class="lwm-block-time">${blk.time}</span>
        <span class="lwm-block-title">${blk.title}</span>
        <span class="lwm-block-dur">${blk.duration}</span>
      `;
      lwmTimeline.appendChild(row);
      if (reduced) {
        row.classList.add("is-shown");
      } else {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => row.classList.add("is-shown"));
        });
      }
    });

    // Notes
    lwmNotesList.innerHTML = result.notes.map((n) => `<li>${n}</li>`).join("");

    // Top 3 Alternative Pets
    const alts = pets
      .filter((other) => other.id !== pet.id)
      .map((other) => ({ pet: other, score: calculateReadiness(other, user).score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    lwmAltsGrid.innerHTML = alts.map(({ pet: alt, score }) => `
      <div class="lwm-alt-card">
        <img src="${alt.images[0]}" alt="${alt.name}" loading="lazy" onerror="this.onerror=null; this.src='images/hero-poster.jpg';">
        <span class="lwm-alt-score">${score} / 100 Readiness</span>
        <strong>${alt.name}</strong>
        <span>${alt.breed}</span>
        <button type="button" class="btn btn-outline btn-sm" data-lwm-alt="${alt.id}">Preview this one</button>
      </div>
    `).join("");
  }

  populateDropdown();

  lwmHoursAway.addEventListener("input", () => {
    lwmHoursLabel.textContent = `${lwmHoursAway.value} hrs / day`;
  });

  lwmForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const parsed = readAndValidateUserInputs();
    if (!parsed) return;
    renderPreview(parsed.petId, parsed.user);
  });

  lwmAltsGrid.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-lwm-alt]");
    if (!btn) return;
    lwmPetSelect.value = btn.dataset.lwmAlt;
    const parsed = readAndValidateUserInputs();
    if (parsed) renderPreview(parsed.petId, parsed.user);
  });

  lwmWhyBtn.addEventListener("click", () => {
    const isOpen = lwmWhyPanel.classList.toggle("hidden") === false;
    lwmWhyBtn.setAttribute("aria-expanded", String(isOpen));
  });

  // Expose helper for "Preview life with me" buttons on cards & modal
  window.openLifeWithMeForPet = function (petId) {
    lwmPetSelect.value = petId;
    clearError(lwmPetSelect, "lwmErrPet");
    document.getElementById("life-with-me").scrollIntoView({ behavior: "smooth" });

    // If user already completed routine fields, immediately run the preview;
    // otherwise focus the first empty field without wiping their control.
    const allFilled = lwmHome.value && lwmGarden.value && lwmKids.value && lwmActivity.value;
    if (allFilled) {
      const parsed = readAndValidateUserInputs();
      if (parsed) renderPreview(parsed.petId, parsed.user);
    } else if (!lwmHome.value) {
      lwmHome.focus();
    }
  };
})();

// 4. Console-Only Unit Checks (NOT called on page load)
window.calculateReadiness = calculateReadiness;

window.runLifeWithMeChecks = function () {
  const cases = [
    {
      name: "Case 1 (Ideal flat match)",
      pet: { aloneTolerance: 6, energy: 3, space: "any", goodWithKids: true, monthlyCost: 2500 },
      user: { hoursAway: 4, home: "flat", garden: false, kids: false, activity: "medium", budget: 3000 },
      expectedScore: 100,
      expectedColor: "green"
    },
    {
      name: "Case 2 (House without garden + over budget/tolerance)",
      pet: { aloneTolerance: 6, energy: 4, space: "house", goodWithKids: true, monthlyCost: 3500 },
      user: { hoursAway: 8, home: "house", garden: false, kids: true, activity: "medium", budget: 3000 },
      expectedScore: 66,
      expectedColor: "amber"
    },
    {
      name: "Case 3 (Heavy mismatch clamped to 0)",
      pet: { aloneTolerance: 3, energy: 5, space: "house", goodWithKids: false, monthlyCost: 4000 },
      user: { hoursAway: 9, home: "flat", garden: false, kids: true, activity: "low", budget: 2000 },
      expectedScore: 0,
      expectedColor: "red"
    }
  ];

  const results = cases.map((c) => {
    const out = calculateReadiness(c.pet, c.user);
    const color = getScoreBand(out.score).color;
    console.assert(out.score === c.expectedScore, `${c.name}: expected ${c.expectedScore}, got ${out.score}`);
    console.assert(color === c.expectedColor, `${c.name}: expected ${c.expectedColor}, got ${color}`);
    console.log(`${c.name} -> score=${out.score} (${color}) | penalties=`, out.penalties);
    return { name: c.name, score: out.score, color, pass: out.score === c.expectedScore && color === c.expectedColor };
  });

  return results;
};
