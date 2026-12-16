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

    window
      .matchMedia("(min-width: 1024px)")
      .addEventListener("change", (event) => {
        if (event.matches && isOpen()) setOpen(false);
      });

    menu.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
  }

  // Sponsor rows: drag sideways with a mouse or a finger. A finger scrolls
  // the row natively; a mouse drag sets the scroll by hand. The drift pauses
  // while the row is held, then carries on when the visitor lets go.
  document.querySelectorAll(".logo-marquee").forEach((marquee) => {
    let pointerId = null;
    let manual = false;
    let startX = 0;
    let startScroll = 0;
    let dragged = false;

    const release = (event) => {
      if (pointerId === null || event.pointerId !== pointerId) return;
      if (manual && marquee.hasPointerCapture(event.pointerId)) {
        marquee.releasePointerCapture(event.pointerId);
      }
      pointerId = null;
      manual = false;
      marquee.classList.remove("is-dragging");
    };

    // Take the pointer only once the drag really starts, so a plain click
    // still lands on the sponsor link under it.
    const capture = (event) => {
      if (marquee.hasPointerCapture(event.pointerId)) return;
      marquee.setPointerCapture(event.pointerId);
    };

    marquee.addEventListener("pointerdown", (event) => {
      if (pointerId !== null || event.pointerType === "touch") return;
      dragged = false;
      if (event.button !== 0) return;
      pointerId = event.pointerId;
      manual = true;
      startX = event.clientX;
      startScroll = marquee.scrollLeft;
      marquee.classList.add("is-dragging");
      event.preventDefault();
    });

    marquee.addEventListener("pointermove", (event) => {
      if (!manual || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;
      if (Math.abs(dx) > 4) {
        dragged = true;
        capture(event);
      }
      if (!dragged) return;
      marquee.scrollLeft = startScroll - dx;
    });

    marquee.addEventListener("pointerup", release);
    marquee.addEventListener("pointercancel", release);
    marquee.addEventListener("lostpointercapture", release);

    // A finger scrolls the row by itself, but the browser cancels pointer
    // events once that scroll starts. Touch events say when the finger is down.
    marquee.addEventListener(
      "touchstart",
      () => {
        dragged = false;
        marquee.classList.add("is-dragging");
      },
      { passive: true },
    );

    const endTouch = (event) => {
      if (event.touches.length === 0) marquee.classList.remove("is-dragging");
    };
    marquee.addEventListener("touchend", endTouch, { passive: true });
    marquee.addEventListener("touchcancel", endTouch, { passive: true });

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
