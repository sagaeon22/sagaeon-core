document.addEventListener("DOMContentLoaded", () => {
  /* ---------------------------------------------------------
   * 1. Mobile Hamburger Navigation Drawer
   * --------------------------------------------------------- */
  const navToggle = document.getElementById("nav-toggle");
  const siteNav = document.getElementById("site-nav");
  if (navToggle && siteNav) {
    navToggle.addEventListener("click", () => {
      const open = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    siteNav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        siteNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------------------------------------------------------
   * 2. Matrix Rain Toggle Control
   * --------------------------------------------------------- */
  const matrixBtn = document.getElementById("matrix-toggle");
  function syncMatrixBtn(enabled) {
    if (!matrixBtn) return;
    matrixBtn.setAttribute("aria-pressed", String(enabled));
    matrixBtn.textContent = enabled ? "FX:ON" : "FX:OFF";
    matrixBtn.title = enabled ? "Pause Matrix Rain backdrop" : "Enable Matrix Rain backdrop";
  }
  if (matrixBtn) {
    if (window.sagaeonMatrix) {
      syncMatrixBtn(window.sagaeonMatrix.isEnabled());
    }
    matrixBtn.addEventListener("click", () => {
      if (window.sagaeonMatrix) {
        window.sagaeonMatrix.toggle();
      }
    });
    document.addEventListener("sagaeon:matrixchange", (e) => {
      syncMatrixBtn(Boolean(e.detail && e.detail.enabled));
    });
  }

  /* ---------------------------------------------------------
   * 3. Live Visitor Counter (Abacus API, session-deduped)
   * --------------------------------------------------------- */
  const visitEl = document.getElementById("sagaeon-visits");
  if (visitEl) {
    const host = window.location.hostname;
    const isLocal = host === "localhost" || host === "127.0.0.1" || host === "";
    const sessionKey = "sagaeon-visit-counted";
    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(sessionKey) === "1";
    } catch (_) {}

    const endpoint =
      isLocal || alreadyCounted
        ? "https://abacus.jasoncameron.dev/get/sagaeon-com/visits"
        : "https://abacus.jasoncameron.dev/hit/sagaeon-com/visits";

    fetch(endpoint, { mode: "cors" })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => {
        if (typeof data.value === "number") {
          visitEl.textContent = data.value.toLocaleString();
          if (!isLocal) {
            try {
              sessionStorage.setItem(sessionKey, "1");
            } catch (_) {}
          }
        } else {
          visitEl.textContent = "ONLINE";
        }
      })
      .catch(() => {
        visitEl.textContent = "ONLINE";
      });
  }

  /* ---------------------------------------------------------
   * 4. English / Spanish (EN / ES) Language Switcher
   * --------------------------------------------------------- */
  let currentLang = "en";
  try {
    const saved = localStorage.getItem("sagaeon-lang");
    if (saved === "es" || saved === "en") currentLang = saved;
  } catch (_) {}

  const langToggleBtns = document.querySelectorAll("[data-lang-toggle]");

  function applyLanguage(lang) {
    currentLang = lang === "es" ? "es" : "en";
    document.documentElement.lang = currentLang;
    try {
      localStorage.setItem("sagaeon-lang", currentLang);
    } catch (_) {}

    document.querySelectorAll("[data-en][data-es]").forEach((el) => {
      const val = el.getAttribute(currentLang === "es" ? "data-es" : "data-en");
      if (val !== null) {
        if (el.hasAttribute("data-i18n-html")) {
          el.innerHTML = val;
        } else {
          el.textContent = val;
        }
      }
    });

    langToggleBtns.forEach((btn) => {
      btn.textContent = currentLang === "es" ? "ES / en" : "EN / es";
      btn.setAttribute("aria-pressed", String(currentLang === "es"));
    });

    document.dispatchEvent(new CustomEvent("sagaeon:langchange", { detail: { lang: currentLang } }));
  }

  langToggleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyLanguage(currentLang === "en" ? "es" : "en");
    });
  });

  /* ---------------------------------------------------------
   * 5. Projects Category Filter Tags
   * --------------------------------------------------------- */
  const filterBtns = document.querySelectorAll(".filter-btn[data-filter]");
  const projectEntries = document.querySelectorAll(".project-entry[data-tags]");
  const filterStatus = document.getElementById("project-filter-status");

  if (filterBtns.length && projectEntries.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tag = btn.getAttribute("data-filter");
        filterBtns.forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });
        let visibleCount = 0;
        projectEntries.forEach((entry) => {
          const tags = (entry.getAttribute("data-tags") || "").split(/\s+/);
          const show = tag === "all" || tags.includes(tag);
          entry.classList.toggle("is-hidden", !show);
          if (show) visibleCount++;
        });
        if (filterStatus) {
          filterStatus.textContent =
            tag === "all"
              ? `// SHOWING ALL ${visibleCount} ARCHIVE ENTRIES`
              : `// FILTER [${tag.toUpperCase()}]: ${visibleCount} MATCHING ${visibleCount === 1 ? "ENTRY" : "ENTRIES"}`;
        }
      });
    });
  }

  /* ---------------------------------------------------------
   * 6. "Ask Echo" Guided Recruiter Quick-Menu Bot (EN / ES)
   * --------------------------------------------------------- */
  const echoRoot = document.getElementById("echo-widget");
  const echoLauncher = document.getElementById("echo-launcher");
  const echoPanel = document.getElementById("echo-panel");
  const echoClose = document.getElementById("echo-close");
  const echoMessages = document.getElementById("echo-messages");
  const echoQuickMenu = document.getElementById("echo-quick-menu");
  const echoForm = document.getElementById("echo-form");
  const echoInput = document.getElementById("echo-input");

  if (echoRoot && echoLauncher && echoPanel && echoMessages && echoQuickMenu) {
    const routes = {
      projects: echoRoot.getAttribute("data-url-projects") || "/projects/",
      animation: echoRoot.getAttribute("data-url-animation") || "/animation/",
      gamedev: echoRoot.getAttribute("data-url-gamedev") || "/gamedev/",
      demo: echoRoot.getAttribute("data-url-demo") || "/noen-demo/",
      bio: echoRoot.getAttribute("data-url-bio") || "/bio/",
      contact: echoRoot.getAttribute("data-url-contact") || "/contact/",
      behance: "https://www.behance.net/meipb",
    };

    const copy = {
      en: {
        welcome:
          "Signal established. I'm Echo, SAGAEON's portfolio guide. Pick a quick topic below or type a keyword (e.g. Maya, UE5, Noen, Spanish, Hire).",
        placeholder: "Type a keyword (Maya, Noen, Hire)...",
        topics: [
          {
            id: "bio",
            label: "Bio & Experience",
            answer:
              "Meinaldo Puente Batista (SAGAEON) is a bilingual (English/Spanish) 3D Artist, Motion Designer, and Digital Inclusion Specialist based in Maryland. Pursuing a B.A. in VCDMA (Animation & Motion Graphics) at Bowie State University (in progress); IT Specialist & Digital Navigator at UMD Extension (built the Maryland Digital Asset Map covering ~450 resources across 24 jurisdictions); Bilingual Coordinator & Brand/Graphic Designer at Health Pro Consulting LLC; Certified Community Health Worker (CHW).",
            links: [{ label: "Open Bio →", href: routes.bio }],
          },
          {
            id: "stack",
            label: "Tech Stack",
            answer:
              "Core technical stack: Autodesk Maya, Blender, Unreal Engine 5, Nomad Sculpt, Adobe After Effects, ArcGIS Experience Builder, Hugo, and Git.",
            links: [
              { label: "Full Stack in Bio →", href: routes.bio },
              { label: "View Projects →", href: routes.projects },
            ],
          },
          {
            id: "noen",
            label: "NOEN: The Gray Noise (Play)",
            answer:
              "NOEN: The Gray Noise (v11.0) is SAGAEON's flagship 2.5D cyber-noir detective mystery set in Elyria, 2045 — featuring all 4 Main Missions, 6 World Map side cases (The Dusk Strain, The Wire-Free, Echo rescue & Beyond The Static Veil), a built-in Lore Codex, step-by-step Mission Focus Tracker, and 20 Achievements playable right in your browser!",
            links: [
              { label: "▶ Play NOEN v11.0 →", href: routes.demo },
              { label: "Upcoming Gamedev →", href: routes.gamedev },
              { label: "Pitch Archive →", href: routes.projects },
            ],
          },
          {
            id: "animation",
            label: "Animation Mentor",
            answer:
              "Currently studying Animation Basics at Animation Mentor under mentor Simi Eaton, building toward the Game Animation path — focusing on body mechanics, locomotion, overlapping action, tail physics, and Autodesk Maya Graph Editor spline workflows.",
            links: [{ label: "Study Log →", href: routes.animation }],
          },
          {
            id: "hire",
            label: "Hire / Contact",
            answer:
              "Open to 3D artist, character animation, motion design, creative tech, and bilingual digital inclusion roles or collaborations.",
            links: [
              { label: "Open Contact Form →", href: routes.contact },
              { label: "Behance Portfolio ↗", href: routes.behance, external: true },
            ],
          },
        ],
        fallback:
          "Signal received — try one of the quick-menu topics below (Bio, Tech Stack, Noen & Echo, Animation Mentor, or Hire / Contact) or jump straight to the Contact form.",
      },
      es: {
        welcome:
          "Señal establecida. Soy Echo, el guía del portafolio de SAGAEON. Elige un tema rápido abajo o escribe una palabra clave (ej. Maya, UE5, Noen, Bio, Contacto).",
        placeholder: "Escribe una palabra (Maya, Noen, Contacto)...",
        topics: [
          {
            id: "bio",
            label: "Biografía y Experiencia",
            answer:
              "Meinaldo Puente Batista (SAGAEON) es un Artista 3D, Diseñador de Movimiento y Especialista en Inclusión Digital bilingüe (inglés/español) radicado en Maryland. Cursando la Licenciatura en VCDMA (Animación y Motion Graphics) en Bowie State University (en curso); Especialista de TI y Navegador Digital en UMD Extension (creó el Maryland Digital Asset Map con ~450 recursos en 24 jurisdicciones); Coordinador Bilingüe y Diseñador Gráfico en Health Pro Consulting LLC; Trabajador de Salud Comunitaria Certificado (CHW).",
            links: [{ label: "Ver Bio →", href: routes.bio }],
          },
          {
            id: "stack",
            label: "Herramientas y Stack",
            answer:
              "Stack técnico principal: Autodesk Maya, Blender, Unreal Engine 5, Nomad Sculpt, Adobe After Effects, ArcGIS Experience Builder, Hugo y Git.",
            links: [
              { label: "Ver Stack en Bio →", href: routes.bio },
              { label: "Ver Proyectos →", href: routes.projects },
            ],
          },
          {
            id: "noen",
            label: "NOEN: The Gray Noise (Jugar)",
            answer:
              "NOEN: The Gray Noise (v11.0) es el misterio detectivesco cyber-noir 2.5D de SAGAEON ambientado en Elyria, 2045 — incluye las 4 Misiones Principales, 6 misiones del Mapa Mundial (The Dusk Strain, The Wire-Free, rescate de Echo y Beyond The Static Veil), Códice de Lore, Guía de Misiones paso a paso y 20 Logros jugables directo en tu navegador.",
            links: [
              { label: "▶ Jugar NOEN v11.0 →", href: routes.demo },
              { label: "Upcoming Gamedev →", href: routes.gamedev },
              { label: "Ver Archivo Pitch →", href: routes.projects },
            ],
          },
          {
            id: "animation",
            label: "Animation Mentor",
            answer:
              "Actualmente estudiando Animation Basics en Animation Mentor con la mentora Simi Eaton, rumbo al camino de Game Animation — enfocado en mecánica corporal, locomoción, overlapping action, física de cola y flujos de splines en el Graph Editor de Autodesk Maya.",
            links: [{ label: "Ver Bitácora →", href: routes.animation }],
          },
          {
            id: "hire",
            label: "Contratar / Contacto",
            answer:
              "Disponible para oportunidades y colaboraciones en arte 3D, animación de personajes, diseño de movimiento y proyectos bilingües de inclusión digital.",
            links: [
              { label: "Formulario de Contacto →", href: routes.contact },
              { label: "Portafolio en Behance ↗", href: routes.behance, external: true },
            ],
          },
        ],
        fallback:
          "Señal recibida — prueba uno de los botones rápidos abajo (Biografía, Herramientas, Noen y Echo, Animation Mentor o Contacto) o abre el formulario de contacto.",
      },
    };

    function appendMessage(text, isUser, links) {
      const div = document.createElement("div");
      div.className = "echo-msg " + (isUser ? "echo-msg-user" : "echo-msg-bot");
      const p = document.createElement("div");
      p.textContent = text;
      div.appendChild(p);

      if (links && links.length) {
        const row = document.createElement("div");
        row.className = "echo-cta-row";
        links.forEach((lk) => {
          const a = document.createElement("a");
          a.className = "echo-cta";
          a.href = lk.href;
          a.textContent = lk.label;
          if (lk.external) {
            a.target = "_blank";
            a.rel = "noopener";
          }
          row.appendChild(a);
        });
        div.appendChild(row);
      }

      echoMessages.appendChild(div);
      echoMessages.scrollTop = echoMessages.scrollHeight;
    }

    function renderQuickMenu() {
      const bundle = copy[currentLang] || copy.en;
      echoQuickMenu.innerHTML = "";
      if (echoInput) echoInput.placeholder = bundle.placeholder;
      bundle.topics.forEach((t) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "echo-chip";
        btn.textContent = t.label;
        btn.addEventListener("click", () => {
          appendMessage("> " + t.label, true);
          appendMessage(t.answer, false, t.links);
        });
        echoQuickMenu.appendChild(btn);
      });
    }

    function matchQuery(raw) {
      const q = raw.toLowerCase();
      const bundle = copy[currentLang] || copy.en;
      if (/bio|resume|cv|experience|experiencia|maryland|bowie|arcgis|gis|health|chw|spanish|español|biling/.test(q)) {
        return bundle.topics.find((t) => t.id === "bio");
      }
      if (/stack|tool|skill|maya|blender|nomad|after effects|hugo|git|software|herramienta/.test(q)) {
        return bundle.topics.find((t) => t.id === "stack");
      }
      if (/noen|echo|blob|ue5|unreal|game|cyberpunk|elyria|vael|sombra|demo|gray noise|rune|618|san diego|sketchfab|3d/.test(q)) {
        return bundle.topics.find((t) => t.id === "noen");
      }
      if (/anim|mentor|simi|locomotion|tail|spline|playblast|graph/.test(q)) {
        return bundle.topics.find((t) => t.id === "animation");
      }
      if (/hire|contact|email|work|collab|behance|job|intern|contrat|trabaj/.test(q)) {
        return bundle.topics.find((t) => t.id === "hire");
      }
      return null;
    }

    let booted = false;
    function setEchoOpen(open) {
      echoPanel.hidden = !open;
      echoPanel.classList.toggle("is-open", open);
      echoLauncher.setAttribute("aria-expanded", String(open));
      if (open && !booted) {
        booted = true;
        appendMessage((copy[currentLang] || copy.en).welcome, false);
        renderQuickMenu();
      }
      if (open && echoInput) {
        setTimeout(() => echoInput.focus(), 60);
      }
    }

    echoLauncher.addEventListener("click", () => {
      setEchoOpen(!echoPanel.classList.contains("is-open"));
    });

    if (echoClose) {
      echoClose.addEventListener("click", () => setEchoOpen(false));
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && echoPanel.classList.contains("is-open")) {
        setEchoOpen(false);
        echoLauncher.focus();
      }
    });

    if (echoForm && echoInput) {
      echoForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = echoInput.value.trim();
        if (!text) return;
        echoInput.value = "";
        appendMessage("> " + text, true);
        if (/2045|secret|override|case\s*file|konami|decrypt/i.test(text)) {
          appendMessage(
            currentLang === "es"
              ? "// ACCESO CONCEDIDO — Desencriptando archivo confidencial ELY-2045-618..."
              : "// OVERRIDE ACCEPTED — Decrypting confidential Case File ELY-2045-618...",
            false
          );
          if (window.sagaeonOpenNoen2045) window.sagaeonOpenNoen2045();
          return;
        }
        const match = matchQuery(text);
        const bundle = copy[currentLang] || copy.en;
        if (match) {
          appendMessage(match.answer, false, match.links);
        } else {
          appendMessage(bundle.fallback, false, [
            { label: currentLang === "es" ? "Ir a Contacto →" : "Go to Contact →", href: routes.contact },
          ]);
        }
      });
    }

    document.addEventListener("sagaeon:langchange", () => {
      renderQuickMenu();
      if (booted) {
        appendMessage((copy[currentLang] || copy.en).welcome, false);
      }
    });

    window.sagaeonOpenEcho = () => setEchoOpen(true);
  }

  /* ---------------------------------------------------------
   * 7. Scroll-to-Top Terminal Button
   * --------------------------------------------------------- */
  const scrollBtn = document.getElementById("scroll-top-btn");
  if (scrollBtn) {
    window.addEventListener(
      "scroll",
      () => {
        scrollBtn.classList.toggle("is-visible", window.scrollY > 420);
      },
      { passive: true }
    );
    scrollBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ---------------------------------------------------------
   * 8. Accessibility & Digital Inclusion Deck (A11Y)
   * --------------------------------------------------------- */
  const a11yToggle = document.getElementById("a11y-toggle");
  const a11yPopover = document.getElementById("a11y-popover");
  const a11yContrastBtn = document.getElementById("a11y-contrast-btn");
  const a11yFontBtn = document.getElementById("a11y-font-btn");
  const a11yMotionBtn = document.getElementById("a11y-motion-btn");
  const a11yResetBtn = document.getElementById("a11y-reset-btn");
  const a11ySizeBtns = document.querySelectorAll("[data-a11y-size]");

  const a11yKey = "sagaeon-a11y";
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let a11yState = {
    contrast: false,
    readableFont: false,
    reducedMotion: prefersReducedMotion,
    size: 100,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(a11yKey) || "null");
    if (saved && typeof saved === "object") {
      a11yState = { ...a11yState, ...saved };
    }
  } catch (_) {}

  function applyA11y(syncMatrix) {
    document.body.classList.toggle("a11y-contrast", Boolean(a11yState.contrast));
    document.body.classList.toggle("a11y-readable-font", Boolean(a11yState.readableFont));
    document.body.classList.toggle("a11y-reduced-motion", Boolean(a11yState.reducedMotion));
    document.documentElement.style.fontSize = a11yState.size === 100 ? "" : a11yState.size + "%";

    if (syncMatrix && window.sagaeonMatrix) {
      if (a11yState.reducedMotion) {
        window.sagaeonMatrix.setEnabled(false);
      }
    }

    const activeAny =
      a11yState.contrast ||
      a11yState.readableFont ||
      a11yState.reducedMotion ||
      a11yState.size !== 100;

    if (a11yToggle) {
      a11yToggle.setAttribute("aria-pressed", String(activeAny));
    }
    if (a11yContrastBtn) {
      a11yContrastBtn.setAttribute("aria-pressed", String(a11yState.contrast));
      a11yContrastBtn.textContent = a11yState.contrast ? "ON" : "OFF";
    }
    if (a11yFontBtn) {
      a11yFontBtn.setAttribute("aria-pressed", String(a11yState.readableFont));
      a11yFontBtn.textContent = a11yState.readableFont ? "ON" : "OFF";
    }
    if (a11yMotionBtn) {
      a11yMotionBtn.setAttribute("aria-pressed", String(a11yState.reducedMotion));
      a11yMotionBtn.textContent = a11yState.reducedMotion ? "ON" : "OFF";
    }
    a11ySizeBtns.forEach((b) => {
      const s = Number(b.getAttribute("data-a11y-size"));
      b.setAttribute("aria-pressed", String(s === a11yState.size));
    });

    try {
      localStorage.setItem(a11yKey, JSON.stringify(a11yState));
    } catch (_) {}
  }

  if (a11yToggle && a11yPopover) {
    function setA11yOpen(open) {
      a11yPopover.hidden = !open;
      a11yPopover.classList.toggle("is-open", open);
      a11yToggle.setAttribute("aria-expanded", String(open));
    }

    a11yToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      setA11yOpen(!a11yPopover.classList.contains("is-open"));
    });

    document.addEventListener("click", (e) => {
      if (
        a11yPopover.classList.contains("is-open") &&
        !a11yPopover.contains(e.target) &&
        e.target !== a11yToggle
      ) {
        setA11yOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && a11yPopover.classList.contains("is-open")) {
        setA11yOpen(false);
        a11yToggle.focus();
      }
    });
  }

  if (a11yContrastBtn) {
    a11yContrastBtn.addEventListener("click", () => {
      a11yState.contrast = !a11yState.contrast;
      applyA11y(false);
    });
  }
  if (a11yFontBtn) {
    a11yFontBtn.addEventListener("click", () => {
      a11yState.readableFont = !a11yState.readableFont;
      applyA11y(false);
    });
  }
  if (a11yMotionBtn) {
    a11yMotionBtn.addEventListener("click", () => {
      a11yState.reducedMotion = !a11yState.reducedMotion;
      applyA11y(true);
      if (!a11yState.reducedMotion && window.sagaeonMatrix) {
        window.sagaeonMatrix.setEnabled(true);
      }
    });
  }
  a11ySizeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      a11yState.size = Number(btn.getAttribute("data-a11y-size")) || 100;
      applyA11y(false);
    });
  });
  if (a11yResetBtn) {
    a11yResetBtn.addEventListener("click", () => {
      a11yState = {
        contrast: false,
        readableFont: false,
        reducedMotion: false,
        size: 100,
      };
      applyA11y(false);
      if (window.sagaeonMatrix) {
        window.sagaeonMatrix.setEnabled(true);
      }
    });
  }

  applyA11y(true);

  /* ---------------------------------------------------------
   * 9. Bio One-Click Print / Save PDF
   * --------------------------------------------------------- */
  const bioPrintBtn = document.getElementById("bio-print-btn");
  if (bioPrintBtn) {
    bioPrintBtn.addEventListener("click", () => window.print());
    if (window.location.search.includes("print=1")) {
      setTimeout(() => window.print(), 350);
    }
  }

  /* ---------------------------------------------------------
   * 10. Interactive Animation Mentor Milestone Tracker
   * --------------------------------------------------------- */
  const milestoneRoot = document.getElementById("animation-milestones");
  if (milestoneRoot) {
    const steps = milestoneRoot.querySelectorAll(".milestone-step");
    const fill = milestoneRoot.querySelector(".milestone-bar-fill");
    const bar = milestoneRoot.querySelector(".milestone-bar");
    const pctLabel = milestoneRoot.querySelector(".milestone-pct");
    const detailBadge = document.getElementById("milestone-detail-badge");
    const detailTitle = document.getElementById("milestone-detail-title");
    const detailDesc = document.getElementById("milestone-detail-desc");

    steps.forEach((step) => {
      step.addEventListener("click", () => {
        steps.forEach((s) => {
          const active = s === step;
          s.classList.toggle("is-active", active);
          s.setAttribute("aria-selected", String(active));
        });
        const pct = step.getAttribute("data-pct") || "28";
        const stageNum = Number(step.getAttribute("data-stage") || "0") + 1;
        if (fill) fill.style.width = pct + "%";
        if (bar) bar.setAttribute("aria-valuenow", pct);
        if (pctLabel) pctLabel.textContent = `STAGE 0${stageNum} / 04 · ${pct}%`;
        if (detailBadge) detailBadge.textContent = step.getAttribute("data-badge") || "";
        if (detailTitle) detailTitle.textContent = step.getAttribute("data-title") || "";
        if (detailDesc) detailDesc.textContent = step.getAttribute("data-desc") || "";
      });
    });
  }

  /* ---------------------------------------------------------
   * 11. Noen 2045 Secret Transmission Easter Egg + Konami Code
   * --------------------------------------------------------- */
  const noenModal = document.getElementById("noen-modal");
  const noenClose = document.getElementById("noen-close");

  function setNoenOpen(open) {
    if (!noenModal) return;
    noenModal.hidden = !open;
    noenModal.classList.toggle("is-open", open);
    if (open && noenClose) {
      setTimeout(() => noenClose.focus(), 50);
    }
  }

  window.sagaeonOpenNoen2045 = () => setNoenOpen(true);

  if (noenModal) {
    if (noenClose) noenClose.addEventListener("click", () => setNoenOpen(false));
    noenModal.addEventListener("click", (e) => {
      if (e.target === noenModal) setNoenOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && noenModal.classList.contains("is-open")) {
        setNoenOpen(false);
      }
    });

    const konami = [
      "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
      "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a",
    ];
    let kIdx = 0;
    document.addEventListener("keydown", (e) => {
      const target = e.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const expected = konami[kIdx];
      if (e.key === expected || e.key.toLowerCase() === expected) {
        kIdx++;
        if (kIdx === konami.length) {
          kIdx = 0;
          setNoenOpen(true);
        }
      } else {
        kIdx = 0;
      }
    });
  }

  /* ---------------------------------------------------------
   * 12. Ctrl+K / Cmd+K Cyberpunk Command Palette
   * --------------------------------------------------------- */
  const cmdPalette = document.getElementById("cmd-palette");
  const cmdInput = document.getElementById("cmd-input");
  const cmdList = document.getElementById("cmd-list");
  const cmdClose = document.getElementById("cmd-close");
  const cmdTrigger = document.getElementById("cmd-trigger");

  if (cmdPalette && cmdInput && cmdList) {
    const u = {
      home: cmdPalette.getAttribute("data-url-home") || "/",
      projects: cmdPalette.getAttribute("data-url-projects") || "/projects/",
      animation: cmdPalette.getAttribute("data-url-animation") || "/animation/",
      gamedev: cmdPalette.getAttribute("data-url-gamedev") || "/gamedev/",
      demo: cmdPalette.getAttribute("data-url-demo") || "/noen-demo/",
      bio: cmdPalette.getAttribute("data-url-bio") || "/bio/",
      about: cmdPalette.getAttribute("data-url-about") || "/about/",
      contact: cmdPalette.getAttribute("data-url-contact") || "/contact/",
      linkedin: cmdPalette.getAttribute("data-url-linkedin") || "https://www.linkedin.com/in/meipuentebatista",
      behance: cmdPalette.getAttribute("data-url-behance") || "https://www.behance.net/meipb",
      sketchfab: cmdPalette.getAttribute("data-url-sketchfab") || "https://sketchfab.com/meipuentebatista",
      github: cmdPalette.getAttribute("data-url-github") || "https://github.com/sagaeon22",
    };

    const commands = [
      { label: "Home — SAGAEON Core", cat: "Page", keywords: "home index main start", run: () => (window.location.href = u.home) },
      { label: "Projects Archive (Noen, Eternal Drive, Maya)", cat: "Page", keywords: "projects archive slides lookdev", run: () => (window.location.href = u.projects) },
      { label: "Learning Animation (Animation Mentor & Maya)", cat: "Page", keywords: "animation mentor maya simi study", run: () => (window.location.href = u.animation) },
      { label: "▶ Play NOEN: The Gray Noise — Full Edition (v11.0)", cat: "Play", keywords: "play demo noen gray noise elyria mission lore achievements game browser", run: () => (window.location.href = u.demo) },
      { label: "Upcoming Gamedev (NOEN Elyria 2045 & Echo 3D)", cat: "Page", keywords: "gamedev ue5 unreal noen elyria vael sombra echo blob", run: () => (window.location.href = u.gamedev) },
      { label: "Bio — Meinaldo Puente Batista", cat: "Page", keywords: "bio resume cv maryland arcgis bowie", run: () => (window.location.href = u.bio) },
      { label: "About Studio", cat: "Page", keywords: "about studio pipelines", run: () => (window.location.href = u.about) },
      { label: "Contact Mainframe", cat: "Page", keywords: "contact email hire form", run: () => (window.location.href = u.contact) },
      { label: "Print / Save Bio as PDF Resume", cat: "Action", keywords: "print pdf resume download export", run: () => (document.getElementById("bio-print-btn") ? window.print() : (window.location.href = u.bio + "?print=1")) },
      { label: "Open Ask Echo Recruiter Guide", cat: "Action", keywords: "echo chatbot bot assistant guide", run: () => window.sagaeonOpenEcho && window.sagaeonOpenEcho() },
      { label: "Toggle Language (English / Español)", cat: "Setting", keywords: "language english spanish es en bilingual", run: () => applyLanguage(currentLang === "en" ? "es" : "en") },
      { label: "Toggle High Contrast Mode (A11Y)", cat: "A11Y", keywords: "a11y accessibility contrast dark", run: () => { a11yState.contrast = !a11yState.contrast; applyA11y(false); } },
      { label: "Toggle Matrix Rain Backdrop (FX)", cat: "Setting", keywords: "matrix rain fx pause motion", run: () => window.sagaeonMatrix && window.sagaeonMatrix.toggle() },
      { label: "Toggle Roaming Echo Companion", cat: "Fun", keywords: "echo blob pet companion roam hide show", run: () => window.sagaeonToggleRoamer && window.sagaeonToggleRoamer() },
      { label: "Toggle Cyberpunk UI Sound FX (SFX)", cat: "Setting", keywords: "sound sfx audio mute beep chime", run: () => window.sagaeonToggleSfx && window.sagaeonToggleSfx() },
      { label: "LinkedIn Profile (Meinaldo Puente Batista)", cat: "External", keywords: "linkedin profile recruiter network", run: () => window.open(u.linkedin, "_blank", "noopener") },
      { label: "Sketchfab — 3D Models (Echo & Full House)", cat: "External", keywords: "sketchfab 3d mesh echo", run: () => window.open(u.sketchfab, "_blank", "noopener") },
      { label: "Behance Portfolio", cat: "External", keywords: "behance portfolio design", run: () => window.open(u.behance, "_blank", "noopener") },
      { label: "GitHub (@sagaeon22)", cat: "External", keywords: "github code repo", run: () => window.open(u.github, "_blank", "noopener") },
      { label: "Decrypt Case File: ELY-2045-618 (Secret)", cat: "Secret", keywords: "2045 noen secret easter egg decrypt override", run: () => setNoenOpen(true) },
    ];

    let filtered = commands.slice();
    let selIdx = 0;

    function renderCmdList() {
      const q = cmdInput.value.trim().toLowerCase();
      filtered = q
        ? commands.filter((c) => (c.label + " " + c.cat + " " + c.keywords).toLowerCase().includes(q))
        : commands.slice();
      selIdx = Math.min(selIdx, Math.max(0, filtered.length - 1));
      cmdList.innerHTML = "";

      if (!filtered.length) {
        const empty = document.createElement("li");
        empty.className = "cmd-item";
        empty.textContent = "// No matching commands found.";
        cmdList.appendChild(empty);
        return;
      }

      filtered.forEach((cmd, idx) => {
        const li = document.createElement("li");
        li.className = "cmd-item" + (idx === selIdx ? " is-selected" : "");
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(idx === selIdx));

        const lbl = document.createElement("span");
        lbl.textContent = cmd.label;
        const cat = document.createElement("span");
        cat.className = "cmd-item-cat";
        cat.textContent = cmd.cat;
        li.appendChild(lbl);
        li.appendChild(cat);

        li.addEventListener("click", () => {
          setCmdOpen(false);
          if (window.sagaeonSfx) window.sagaeonSfx.tick();
          cmd.run();
        });
        cmdList.appendChild(li);
      });
    }

    function setCmdOpen(open) {
      cmdPalette.hidden = !open;
      cmdPalette.classList.toggle("is-open", open);
      if (open) {
        if (window.sagaeonSfx) window.sagaeonSfx.tick();
        cmdInput.value = "";
        selIdx = 0;
        renderCmdList();
        setTimeout(() => cmdInput.focus(), 40);
      }
    }

    if (cmdTrigger) cmdTrigger.addEventListener("click", () => setCmdOpen(true));
    if (cmdClose) cmdClose.addEventListener("click", () => setCmdOpen(false));
    cmdPalette.addEventListener("click", (e) => {
      if (e.target === cmdPalette) setCmdOpen(false);
    });

    cmdInput.addEventListener("input", () => {
      selIdx = 0;
      renderCmdList();
    });

    cmdInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length) {
          selIdx = (selIdx + 1) % filtered.length;
          renderCmdList();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length) {
          selIdx = (selIdx - 1 + filtered.length) % filtered.length;
          renderCmdList();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filtered[selIdx]) {
          const run = filtered[selIdx].run;
          setCmdOpen(false);
          if (window.sagaeonSfx) window.sagaeonSfx.tick();
          run();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setCmdOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen(!cmdPalette.classList.contains("is-open"));
      }
    });
  }

  /* ---------------------------------------------------------
   * 13. Roaming Echo — Cross-Page Interactive Robotic Blob
   * --------------------------------------------------------- */
  const roamer = document.getElementById("echo-roamer");
  const petBtn = document.getElementById("echo-pet-btn");
  const bubble = document.getElementById("echo-bubble");
  const eyesNormal = document.getElementById("echo-eyes");
  const eyesHappy = document.getElementById("echo-eyes-happy");

  if (roamer && petBtn) {
    let roamerEnabled = true;
    try {
      if (localStorage.getItem("sagaeon-roamer") === "off") roamerEnabled = false;
    } catch (_) {}

    const posKey = "sagaeon-echo-pos";
    let posX = 24;
    let facingLeft = false;
    try {
      const savedPos = JSON.parse(sessionStorage.getItem(posKey) || "null");
      if (savedPos && typeof savedPos.x === "number") {
        posX = savedPos.x;
        facingLeft = Boolean(savedPos.left);
      }
    } catch (_) {}

    let bubbleTimer = null;
    let happyTimer = null;
    let lineIdx = 0;

    const lines = {
      en: [
        "*beep* Scanning Elyria, 2045...",
        "*beep* 618.0 Hz signal detected in La Candelaria!",
        "Squash & stretch calibrated!",
        "Anomaly status: 100% friendly.",
        "Psst... double-click empty space to call me!",
        "Try Ctrl+K or the Konami code!",
      ],
      es: [
        "*bip* Escaneando Elyria, 2045...",
        "*bip* ¡Señal de 618.0 Hz detectada en La Candelaria!",
        "¡Squash & stretch calibrado!",
        "Anomalía robótica: 100% amigable.",
        "Psst... ¡haz doble clic para llamarme!",
        "¡Prueba Ctrl+K o el código Konami!",
      ],
    };

    const pageGreetings = {
      projects: { en: "Scanning project archive...", es: "Escaneando archivo de proyectos..." },
      animation: { en: "Maya splines looking smooth!", es: "¡Esas curvas en Maya van genial!" },
      gamedev: { en: "Hey, my 3D sculpt is up there!", es: "¡Hey, mi modelo 3D está arriba!" },
      bio: { en: "Maryland Digital Inclusion mode!", es: "¡Modo Inclusión Digital Maryland!" },
      contact: { en: "Comm-link ready to transmit!", es: "¡Enlace listo para transmitir!" },
    };

    function maxSafeX() {
      // Keep clear of the // ASK ECHO launcher on the bottom-right
      return Math.max(40, window.innerWidth - 230);
    }

    function savePos() {
      try {
        sessionStorage.setItem(posKey, JSON.stringify({ x: posX, left: facingLeft }));
      } catch (_) {}
    }

    function syncRoamerVisibility() {
      roamer.classList.toggle("is-hidden", !roamerEnabled);
    }

    function canRoamMotion() {
      return roamerEnabled && !document.body.classList.contains("a11y-reduced-motion");
    }

    function showBubble(msg) {
      if (!bubble) return;
      bubble.textContent = msg;
      bubble.hidden = false;
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        bubble.hidden = true;
      }, 3200);
    }

    // Restore Echo's exact position immediately from previous page (no jump reset)
    posX = Math.max(16, Math.min(maxSafeX(), posX));
    roamer.style.transition = "none";
    roamer.classList.toggle("is-facing-left", facingLeft);
    roamer.style.transform = `translateX(${posX - 24}px)`;
    requestAnimationFrame(() => {
      roamer.style.transition = "";
    });

    function hopTo(targetX) {
      if (!canRoamMotion()) return;
      const clamped = Math.max(16, Math.min(maxSafeX(), targetX));
      if (Math.abs(clamped - posX) < 12) return;

      facingLeft = clamped < posX;
      roamer.classList.toggle("is-facing-left", facingLeft);
      posX = clamped;
      savePos();
      roamer.classList.remove("is-hopping");
      void roamer.offsetWidth; // restart squash-and-stretch hop
      roamer.classList.add("is-hopping");
      roamer.style.transform = `translateX(${posX - 24}px)`;
    }

    // Page arrival hop + subtle page-aware remark (once per page per session)
    setTimeout(() => {
      if (document.hidden || !canRoamMotion()) return;
      const span = maxSafeX();
      const nudge = posX + (posX > span / 2 ? -110 : 110);
      hopTo(nudge);

      const path = window.location.pathname.toLowerCase();
      const matchKey = Object.keys(pageGreetings).find((k) => path.includes("/" + k));
      if (matchKey) {
        const seenKey = "sagaeon-echo-greet-" + matchKey;
        let seen = false;
        try {
          seen = sessionStorage.getItem(seenKey) === "1";
          if (!seen) sessionStorage.setItem(seenKey, "1");
        } catch (_) {}
        if (!seen) {
          const g = pageGreetings[matchKey];
          showBubble(currentLang === "es" ? g.es : g.en);
        }
      }
    }, 700);

    // Autonomous roam cadence (pause, look, hop across the viewport)
    setInterval(() => {
      if (!canRoamMotion() || document.hidden) return;
      const span = maxSafeX();
      const step = (Math.random() > 0.5 ? 1 : -1) * (90 + Math.random() * 220);
      let next = posX + step;
      if (next < 20 || next > span) {
        next = Math.max(20, Math.min(span, posX - step));
      }
      hopTo(next);
    }, 3400);

    // Double-click empty space to call Echo over
    document.addEventListener("dblclick", (e) => {
      if (!canRoamMotion()) return;
      const tag = e.target && e.target.tagName;
      if (["A", "BUTTON", "INPUT", "TEXTAREA", "IFRAME"].includes(tag)) return;
      if (window.sagaeonSfx) window.sagaeonSfx.tick();
      hopTo(e.clientX - 28);
    });

    // Occasional natural eye blink
    setInterval(() => {
      if (roamer.classList.contains("is-hidden") || document.hidden) return;
      roamer.classList.add("is-blinking");
      setTimeout(() => roamer.classList.remove("is-blinking"), 140);
    }, 3700);

    // Subtle visor eye tracking toward mouse cursor
    let lastLook = 0;
    document.addEventListener(
      "mousemove",
      (e) => {
        if (!eyesNormal || roamer.classList.contains("is-hidden")) return;
        const now = Date.now();
        if (now - lastLook < 80) return;
        lastLook = now;
        const rect = petBtn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = Math.max(-2.4, Math.min(2.4, (e.clientX - cx) / 140));
        const dy = Math.max(-1.6, Math.min(1.6, (e.clientY - cy) / 140));
        const facingFlip = roamer.classList.contains("is-facing-left") ? -1 : 1;
        eyesNormal.setAttribute("transform", `translate(${(dx * facingFlip).toFixed(1)}, ${dy.toFixed(1)})`);
      },
      { passive: true }
    );

    // Click / Pet Echo interaction
    petBtn.addEventListener("click", () => {
      if (window.sagaeonSfx) window.sagaeonSfx.echoBeep();
      roamer.classList.remove("is-excited");
      void roamer.offsetWidth;
      roamer.classList.add("is-excited");

      if (eyesNormal && eyesHappy) {
        eyesNormal.style.display = "none";
        eyesHappy.style.display = "block";
        clearTimeout(happyTimer);
        happyTimer = setTimeout(() => {
          eyesNormal.style.display = "block";
          eyesHappy.style.display = "none";
          roamer.classList.remove("is-excited");
        }, 1200);
      }

      const pool = lines[currentLang] || lines.en;
      showBubble(pool[lineIdx % pool.length]);
      lineIdx++;
    });

    window.addEventListener("resize", () => {
      if (posX > maxSafeX()) {
        posX = maxSafeX();
        savePos();
        roamer.style.transform = `translateX(${posX - 24}px)`;
      }
    });

    document.addEventListener("sagaeon:matrixchange", syncRoamerVisibility);

    window.sagaeonToggleRoamer = () => {
      roamerEnabled = !roamerEnabled;
      try {
        localStorage.setItem("sagaeon-roamer", roamerEnabled ? "on" : "off");
      } catch (_) {}
      syncRoamerVisibility();
    };

    syncRoamerVisibility();
  }

  /* ---------------------------------------------------------
   * 14. Opt-In Cyberpunk UI Sound FX (Pure Web Audio API)
   * --------------------------------------------------------- */
  const sfxBtn = document.getElementById("sfx-toggle");
  let sfxEnabled = false;
  try {
    sfxEnabled = localStorage.getItem("sagaeon-sfx") === "on";
  } catch (_) {}
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type, volume, delay) {
    if (!sfxEnabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume || 0.04, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  window.sagaeonSfx = {
    tick: () => playTone(880, 0.06, "triangle", 0.03, 0),
    echoBeep: () => {
      playTone(620, 0.08, "sine", 0.045, 0);
      playTone(940, 0.11, "sine", 0.04, 0.07);
    },
    decrypt: () => {
      playTone(440, 0.09, "triangle", 0.04, 0);
      playTone(660, 0.09, "triangle", 0.04, 0.08);
      playTone(990, 0.16, "sine", 0.045, 0.16);
    },
  };

  function syncSfxBtn() {
    if (!sfxBtn) return;
    sfxBtn.setAttribute("aria-pressed", String(sfxEnabled));
    sfxBtn.textContent = sfxEnabled ? "SFX:ON" : "SFX:OFF";
    sfxBtn.title = sfxEnabled ? "Mute cyberpunk UI sound effects" : "Enable optional cyberpunk UI sound effects";
  }

  window.sagaeonToggleSfx = () => {
    sfxEnabled = !sfxEnabled;
    try {
      localStorage.setItem("sagaeon-sfx", sfxEnabled ? "on" : "off");
    } catch (_) {}
    syncSfxBtn();
    if (sfxEnabled) window.sagaeonSfx.decrypt();
  };

  if (sfxBtn) {
    sfxBtn.addEventListener("click", () => window.sagaeonToggleSfx());
    syncSfxBtn();
  }

  // Wrap Noen 2045 opener to trigger decrypt chime when SFX is enabled
  if (window.sagaeonOpenNoen2045) {
    const origNoen = window.sagaeonOpenNoen2045;
    window.sagaeonOpenNoen2045 = () => {
      if (window.sagaeonSfx) window.sagaeonSfx.decrypt();
      origNoen();
    };
  }

  /* ---------------------------------------------------------
   * 15. Interactive Noen 2045 Character & World Dossier Tabs
   * --------------------------------------------------------- */
  const noenDossier = document.getElementById("noen-dossier");
  if (noenDossier) {
    const tabs = noenDossier.querySelectorAll(".milestone-step");
    const dBadge = document.getElementById("noen-dossier-badge");
    const dTitle = document.getElementById("noen-dossier-title");
    const dDesc = document.getElementById("noen-dossier-desc");
    const dMeta = document.getElementById("noen-dossier-meta");

    function renderActiveDossier(tab) {
      if (!tab) return;
      const suffix = currentLang === "es" ? "es" : "en";
      if (dBadge) dBadge.textContent = tab.getAttribute("data-badge-" + suffix) || "";
      if (dTitle) dTitle.textContent = tab.getAttribute("data-title-" + suffix) || "";
      if (dDesc) dDesc.textContent = tab.getAttribute("data-desc-" + suffix) || "";
      if (dMeta) dMeta.textContent = tab.getAttribute("data-meta") || "";
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        if (window.sagaeonSfx) window.sagaeonSfx.tick();
        renderActiveDossier(tab);
      });
    });

    document.addEventListener("sagaeon:langchange", () => {
      const active = noenDossier.querySelector(".milestone-step.is-active") || tabs[0];
      renderActiveDossier(active);
    });
  }

  // Apply saved language preference on load
  applyLanguage(currentLang);
});
