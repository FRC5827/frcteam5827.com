/* Vanilla interactions for the static site: mobile menu, entrance reveals. */
(() => {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  // The header drops in with the page.
  const header = document.querySelector("header");
  if (header && !reducedMotion) header.classList.add("rise");

  const menuButton = document.querySelector(
    'button[aria-controls="mobile-menu"]',
  );
  const menu = document.getElementById("mobile-menu");

  if (menuButton && menu) {
    const isOpen = () => menu.classList.contains("is-open");

    const setOpen = (open) => {
      menu.classList.toggle("is-open", open);
      if (open) {
        menu.removeAttribute("inert");
      } else {
        menu.setAttribute("inert", "");
      }
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      document.body.style.overflow = open ? "hidden" : "";
    };

    menuButton.addEventListener("click", () => setOpen(!isOpen()));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) setOpen(false);
    });

    const desktop = window.matchMedia("(min-width: 1024px)");
    const onDesktop = (event) => {
      if (event.matches && isOpen()) setOpen(false);
    };
    if (typeof desktop.addEventListener === "function") {
      desktop.addEventListener("change", onDesktop);
    } else if (typeof desktop.addListener === "function") {
      desktop.addListener(onDesktop);
    }

    menu.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
  }

  // Sponsor rows: drag, swipe or scroll a row sideways to reach a logo
  // without waiting for the drift. The drift animation is the timeline the
  // row scrubs: holding the row pauses the drift, moving shifts it forward
  // or back, and letting go starts the drift again from the new place.
  document.querySelectorAll(".logo-marquee").forEach((marquee) => {
    const track = marquee.querySelector(".logo-track");
    if (!track) return;

    let pointerId = null;
    let startX = 0;
    let lastX = 0;
    let dragged = false;
    let manual = false;
    let manualOffset = 0;
    let wheelPaused = false;
    let wheelTimer = 0;

    const setWidth = () => {
      const set = track.querySelector(".logo-set");
      return set ? set.getBoundingClientRect().width : track.scrollWidth / 2;
    };

    const drift = () => {
      if (typeof track.getAnimations !== "function") return null;
      const animations = track.getAnimations();
      return (
        animations.find((a) => a.animationName === "logo-scroll") ||
        animations[0] ||
        null
      );
    };

    // Positive pixels move the row forward (the logos move left).
    const nudge = (pixels) => {
      const width = setWidth();
      if (!width || !pixels) return;
      const anim = drift();
      if (anim) {
        const duration = Number(anim.effect.getComputedTiming().duration) || 1;
        anim.currentTime =
          (Number(anim.currentTime) || 0) + (pixels / width) * duration;
        return;
      }
      // No drift animation (reduced motion or an old browser): move the
      // track by hand and wrap around the end of the set.
      if (!manual) {
        manual = true;
        track.style.animation = "none";
      }
      manualOffset = ((manualOffset + pixels) % width + width) % width;
      track.style.transform = `translate3d(${-manualOffset}px, 0, 0)`;
    };

    const pauseDrift = () => {
      const anim = drift();
      if (anim && anim.playState !== "paused") anim.pause();
    };

    const resumeDrift = () => {
      const anim = drift();
      if (anim && anim.playState === "paused") anim.play();
    };

    const maybeResume = () => {
      if (pointerId === null && !wheelPaused) resumeDrift();
    };

    const endPointer = (event) => {
      if (pointerId === null || event.pointerId !== pointerId) return;
      // A touch pointer is captured by the logo it started on; losing that
      // capture is not the end of the drag.
      if (event.type === "lostpointercapture" && event.target !== marquee) return;
      const id = pointerId;
      pointerId = null;
      marquee.classList.remove("is-dragging");
      maybeResume();
      if (marquee.hasPointerCapture(id)) marquee.releasePointerCapture(id);
    };

    marquee.addEventListener("pointerdown", (event) => {
      if (pointerId !== null) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragged = false;
      pointerId = event.pointerId;
      startX = event.clientX;
      lastX = event.clientX;
      pauseDrift();
      marquee.classList.add("is-dragging");
      if (event.pointerType !== "touch") event.preventDefault();
    });

    marquee.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointerId) return;
      const dx = event.clientX - lastX;
      if (!dragged) {
        if (Math.abs(event.clientX - startX) <= 4) return;
        dragged = true;
        // Take the pointer only once the drag really starts, so a plain
        // click still lands on the sponsor link under it. Touch pointers
        // already stay captured by the element they started on.
        if (
          event.pointerType !== "touch" &&
          !marquee.hasPointerCapture(event.pointerId)
        ) {
          marquee.setPointerCapture(event.pointerId);
        }
      }
      lastX = event.clientX;
      nudge(-dx);
    });

    marquee.addEventListener("pointerup", endPointer);
    marquee.addEventListener("pointercancel", endPointer);
    marquee.addEventListener("lostpointercapture", endPointer);

    // A mouse wheel or a trackpad swipe over a row scrolls the row sideways.
    marquee.addEventListener(
      "wheel",
      (event) => {
        if (event.ctrlKey) return;
        const dominant =
          Math.abs(event.deltaX) > Math.abs(event.deltaY)
            ? event.deltaX
            : event.deltaY;
        const unit =
          event.deltaMode === 2
            ? marquee.clientWidth
            : event.deltaMode === 1
              ? 33
              : 1;
        const delta = dominant * unit;
        if (!delta) return;
        event.preventDefault();
        if (!wheelPaused) {
          wheelPaused = true;
          pauseDrift();
        }
        nudge(delta);
        window.clearTimeout(wheelTimer);
        wheelTimer = window.setTimeout(() => {
          wheelPaused = false;
          maybeResume();
        }, 600);
      },
      { passive: false },
    );

    // A drag should not open the sponsor link under the pointer.
    marquee.addEventListener(
      "click",
      (event) => {
        if (!dragged) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
      },
      true,
    );

    marquee.addEventListener("dragstart", (event) => event.preventDefault());
  });

  // Tag the rest of the page content so it rises in as it reaches the viewport.
  if (!reducedMotion) {
    document.querySelectorAll("main section, footer").forEach((section) => {
      if (section.querySelector(".rise, .rise-late")) return;
      let step = 0;
      section
        .querySelectorAll(
          "h2, h3, p, dl, ul, ol, form, figure, blockquote, .card",
        )
        .forEach((block) => {
          if (block.closest(".reveal") || block.closest(".ph") || block.closest("dialog")) return;
          block.classList.add("reveal");
          block.style.transitionDelay = `${Math.min(step, 5) * 70}ms`;
          step += 1;
        });
    });
  }

  const reveals = Array.from(document.querySelectorAll(".reveal"));
  if (!reveals.length) return;

  if (reducedMotion || !("IntersectionObserver" in window)) {
    reveals.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    // Start the reveal just before the element reaches the viewport, so the
    // fade is already under way when it becomes readable instead of starting
    // after the reader has scrolled past it.
    { rootMargin: "10% 0px 20% 0px", threshold: 0 },
  );

  reveals.forEach((element) => observer.observe(element));
  // Leadership chart: each role opens a short profile.
  const leaderDialog = document.getElementById("leader-dialog");
  if (leaderDialog && typeof leaderDialog.showModal === "function") {
    const roleTitle = leaderDialog.querySelector("[data-leader-role]");
    const roleKicker = leaderDialog.querySelector("[data-leader-kicker]");
    const roleBio = leaderDialog.querySelector("[data-leader-bio]");
    const roleName = leaderDialog.querySelector("[data-leader-name]");
    const rolePhoto = leaderDialog.querySelector("[data-leader-photo]");
    const rolePhotoPlaceholder = leaderDialog.querySelector(
      "[data-leader-photo-placeholder]",
    );
    const closeButton = leaderDialog.querySelector(".leader-dialog__close");

    document
      .querySelectorAll("button[data-leader-title]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          const { leaderTitle, leaderKicker, leaderBio, leaderName, leaderPhoto } =
            button.dataset;
          roleTitle.textContent = leaderTitle;
          roleKicker.textContent = leaderKicker || "";
          roleKicker.hidden = !leaderKicker;
          roleBio.textContent = leaderBio;
          roleName.textContent = leaderName || "";
          if (leaderPhoto) {
            rolePhoto.src = leaderPhoto;
            rolePhoto.alt = leaderName
              ? `${leaderName}, ${leaderTitle}`
              : leaderTitle;
            rolePhoto.hidden = false;
            rolePhotoPlaceholder.hidden = true;
          } else {
            rolePhoto.hidden = true;
            rolePhoto.removeAttribute("src");
            rolePhoto.alt = "";
            rolePhotoPlaceholder.hidden = false;
          }
          leaderDialog.showModal();
        });
      });

    closeButton?.addEventListener("click", () => leaderDialog.close());

    leaderDialog.addEventListener("click", (event) => {
      if (event.target === leaderDialog) leaderDialog.close();
    });
  }

})();
