import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./style.css";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const html = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

$$(".year").forEach((el) => (el.textContent = new Date().getFullYear()));

/* ===============================================================
   Text splitting (masked word reveals, footer wordmark letters)
================================================================ */
function splitWords(el) {
  el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  el.innerHTML = el.textContent
    .trim()
    .split(/\s+/)
    .map((w) => `<span class="w" aria-hidden="true"><span>${w}</span></span>`)
    .join(" ");
}
$$(".split, .hero__title .line").forEach(splitWords);
$$(".footer__word span").forEach((el) => {
  el.innerHTML = [...el.textContent].map((c) => `<span class="ch">${c === " " ? "&nbsp;" : c}</span>`).join("");
});

/* ===============================================================
   Page transitions: curtain covers on leave, lifts on arrival
================================================================ */
const curtain = $(".pt");
const arrivedWithCurtain = html.classList.contains("pt-in");
try { sessionStorage.removeItem("gp-pt"); } catch (e) {}

function liftCurtain() {
  if (!html.classList.contains("pt-in")) return;
  gsap.fromTo(curtain, { yPercent: 0 }, {
    yPercent: -100, duration: 0.9, ease: "expo.inOut", delay: 0.05,
    onComplete: () => { html.classList.remove("pt-in"); gsap.set(curtain, { clearProps: "all" }); },
  });
}
liftCurtain();

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.target === "_blank" || a.hasAttribute("download")) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
  if (url.pathname === location.pathname) return; // same page (hash links scroll normally)
  if (reduceMotion.matches) return;
  e.preventDefault();
  try { sessionStorage.setItem("gp-pt", "1"); } catch (err) {}
  gsap.fromTo(curtain, { yPercent: 100, visibility: "visible" }, { yPercent: 0, duration: 0.65, ease: "expo.inOut", onComplete: () => (location.href = url.href) });
});
// Returning via back/forward cache: make sure the curtain is out of the way
window.addEventListener("pageshow", (e) => {
  if (e.persisted) { html.classList.remove("pt-in"); gsap.set(curtain, { clearProps: "all" }); }
});

/* ===============================================================
   Smooth scrolling (mouse wheel and trackpad; touch stays native)
================================================================ */
let lenis = null;
if (!reduceMotion.matches) {
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
// In-page links (sub-nav, "See the range", skip link) glide to their target below the header
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || !lenis) return;
  const id = a.getAttribute("href");
  const target = id.length > 1 && document.querySelector(id);
  if (!target) return;
  e.preventDefault();
  lenis.scrollTo(target, { duration: 1.2 });
  history.replaceState(null, "", id);
});
// Arriving with a #hash from another page: land below the sticky header
if (location.hash && lenis) {
  window.addEventListener("load", () => {
    const target = document.querySelector(location.hash);
    if (target) lenis.scrollTo(target, { immediate: true });
  }, { once: true });
}

/* ===============================================================
   Faster page changes: fetch the next page while the visitor hovers its link
================================================================ */
const prefetched = new Set([location.pathname]);
const prefetch = (href) => {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin || prefetched.has(url.pathname) || !/\.html$|\/$/.test(url.pathname)) return;
  prefetched.add(url.pathname);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = url.pathname;
  document.head.appendChild(link);
};
["pointerenter", "touchstart", "focusin"].forEach((type) =>
  document.addEventListener(type, (e) => {
    const a = e.target.closest?.("a[href]");
    if (a) prefetch(a.href);
  }, { passive: true, capture: true })
);

/* ===============================================================
   Navigation
================================================================ */
const nav = $(".nav");
const toggle = $(".nav__toggle");
const menu = $("#mobile-menu");
let lastY = window.scrollY;

function onScroll() {
  const y = window.scrollY;
  const open = toggle.getAttribute("aria-expanded") === "true";
  nav.classList.toggle("is-scrolled", y > 40 || open);
  nav.classList.toggle("is-hidden", !open && y > lastY && y > 500);
  lastY = y;
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menu.hidden = !open;
  onScroll();
  if (open && !reduceMotion.matches) gsap.fromTo(menu.children, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.04, duration: 0.5, ease: "power3.out" });
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));

/* Products page: sticky sub-nav follows the section in view */
const subLinks = $$(".subnav a[href^='#']");
subLinks.forEach((a) => {
  ScrollTrigger.create({
    trigger: a.getAttribute("href"),
    start: "top 50%",
    end: "bottom 50%",
    onToggle: ({ isActive }) => a.classList.toggle("is-active", isActive),
  });
});

/* ===============================================================
   Home: hero video
================================================================ */
const video = $(".hero__video");
if (video) {
  const pauseBtn = $(".hero__pause");
  const saveData = navigator.connection?.saveData;
  let userPaused = false;
  let loaded = false;
  let inView = true;

  const setPressed = (p) => {
    pauseBtn.setAttribute("aria-pressed", String(p));
    pauseBtn.setAttribute("aria-label", p ? "Play background video" : "Pause background video");
  };
  const canPlay = () => loaded && !userPaused && inView && !reduceMotion.matches;
  const sync = () => (canPlay() ? video.play().catch(() => {}) : video.pause());

  // Load the video only after the page itself has finished loading, so it never
  // competes with text, fonts and images. The poster image shows until then.
  const loadVideo = () => {
    if (loaded || reduceMotion.matches || saveData) return;
    loaded = true;
    video.src = window.matchMedia("(max-width: 820px)").matches ? video.dataset.small : video.dataset.large;
    video.addEventListener("playing", () => video.classList.add("is-playing"), { once: true });
    sync();
  };
  const whenIdle = (fn) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));
  if (document.readyState === "complete") whenIdle(loadVideo);
  else window.addEventListener("load", () => whenIdle(loadVideo), { once: true });

  pauseBtn.addEventListener("click", () => {
    userPaused = !userPaused;
    if (!userPaused) loadVideo();
    sync();
    setPressed(userPaused);
  });
  const applyMotionPref = () => {
    html.classList.toggle("reduced", reduceMotion.matches || !!saveData);
    sync();
  };
  applyMotionPref();
  reduceMotion.addEventListener("change", () => {
    if (!reduceMotion.matches && document.readyState === "complete") loadVideo();
    applyMotionPref();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(video);
}

/* ===============================================================
   Products: glass slider (drag + dots)
================================================================ */
const track = $(".slider__track");
if (track) {
  const slides = $$(".glass", track);
  const offset = (s) => s.offsetLeft - slides[0].offsetLeft;
  const dots = slides.map((s) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", s.querySelector("h3").textContent);
    b.addEventListener("click", () => track.scrollTo({ left: offset(s), behavior: "smooth" }));
    $(".slider__dots").appendChild(b);
    return b;
  });
  const updateDots = () => {
    const x = track.scrollLeft;
    let idx = slides.findIndex((s) => offset(s) >= x - 10);
    if (x >= track.scrollWidth - track.clientWidth - 4) idx = slides.length - 1;
    dots.forEach((d, i) => d.setAttribute("aria-selected", String(i === Math.max(idx, 0))));
  };
  track.addEventListener("scroll", updateDots, { passive: true });
  updateDots();

  let drag = null;
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    drag = { x: e.clientX, left: track.scrollLeft };
    track.classList.add("is-drag");
  });
  window.addEventListener("pointermove", (e) => drag && (track.scrollLeft = drag.left - (e.clientX - drag.x)));
  window.addEventListener("pointerup", () => {
    if (!drag) return;
    drag = null;
    track.classList.remove("is-drag");
    const x = track.scrollLeft;
    const nearest = slides.reduce((a, s) => (Math.abs(offset(s) - x) < Math.abs(offset(a) - x) ? s : a));
    track.scrollTo({ left: offset(nearest), behavior: "smooth" });
  });
}

/* ===============================================================
   Products: DTH string highlighting
================================================================ */
const segs = $$(".string .seg");
const labels = $$(".string__labels span");
if (segs.length) {
  const items = $$(".dth-list li[data-part]");
  const highlight = (part) => {
    segs.forEach((s) => s.classList.toggle("is-dim", !!part && s.dataset.part !== part));
    labels.forEach((l, i) => l.classList.toggle("is-on", part === String(i + 1)));
    items.forEach((li) => li.classList.toggle("is-on", li.dataset.part === part));
  };
  items.forEach((li) => {
    li.tabIndex = 0;
    li.addEventListener("mouseenter", () => highlight(li.dataset.part));
    li.addEventListener("focus", () => highlight(li.dataset.part));
    li.addEventListener("mouseleave", () => highlight(null));
    li.addEventListener("blur", () => highlight(null));
  });
  segs.forEach((s) => {
    s.addEventListener("mouseenter", () => highlight(s.dataset.part));
    s.addEventListener("mouseleave", () => highlight(null));
  });
}

/* ===============================================================
   Lubricants: filter by machine
================================================================ */
const filterBtns = $$(".filter__btn");
if (filterBtns.length) {
  const lubes = $$(".lube");
  const note = $(".filter__note");
  filterBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      const f = btn.dataset.filter;
      filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      let shown = 0;
      lubes.forEach((li) => {
        const match = f === "all" || li.dataset.fits.split(" ").includes(f);
        li.classList.toggle("is-out", !match);
        if (match) shown++;
      });
      note.textContent = f === "all" ? "" : `${shown} of ${lubes.length} lubricants suit ${btn.textContent.toLowerCase()}`;
      if (!reduceMotion.matches) {
        const hits = lubes.filter((li) => !li.classList.contains("is-out"));
        gsap.to(lubes, { opacity: (i, li) => (li.classList.contains("is-out") ? 0.28 : 1), duration: 0.45, ease: "power2.out" });
        gsap.fromTo(hits, { y: 10 }, { y: 0, duration: 0.6, stagger: 0.05, ease: "power3.out" });
      }
    })
  );
}

/* ===============================================================
   Contact: quote form → send.php on the server (emails info@gpt-co.com)
================================================================ */
const form = $("#quote-form");
if (form) {
  const note = $(".quote__note");
  const button = $("button[type=submit]", form);
  const label = button.firstChild;
  const setNote = (text, state, html = false) => {
    note.classList.remove("is-ok", "is-error");
    if (state) note.classList.add(state);
    html ? (note.innerHTML = text) : (note.textContent = text);
  };
  const fallback = 'Please email <a href="mailto:info@gpt-co.com">info@gpt-co.com</a> or call <a href="tel:+971521710484">+971 52 171 0484</a>.';

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let firstBad = null;
    $$("[required]", form).forEach((f) => {
      const bad = !f.value.trim() || (f.type === "email" && !f.checkValidity());
      f.closest(".field").classList.toggle("has-error", bad);
      if (bad && !firstBad) firstBad = f;
    });
    if (firstBad) {
      firstBad.focus();
      setNote("Please add your name, a valid email address and the parts you need.", "is-error");
      return;
    }

    button.disabled = true;
    label.textContent = "Sending… ";
    setNote("Sending your request…");
    try {
      const res = await fetch(form.getAttribute("action"), { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.message || "Request failed");
      form.reset();
      setNote(data.message, "is-ok");
    } catch (err) {
      const msg = err instanceof Error && err.message !== "Request failed" && !/fetch|JSON|network/i.test(err.message) ? err.message + " " : "We could not send your request. ";
      setNote(msg.replace(/Please email.*$/, ""), "is-error");
      note.insertAdjacentHTML("beforeend", fallback);
    } finally {
      button.disabled = false;
      label.textContent = "Send request ";
    }
  });
  form.addEventListener("input", (e) => e.target.closest(".field")?.classList.remove("has-error"));
}

/* ===============================================================
   Motion: quiet and precise. Skipped entirely for reduced motion.
================================================================ */
const mm = gsap.matchMedia();

mm.add("(prefers-reduced-motion: no-preference)", () => {
  const ease = "power3.out";
  const start = arrivedWithCurtain ? 0.55 : 0.1; // let the curtain lift first
  const words = (el) => el.querySelectorAll(".w > span");
  const onEnter = (trigger, pos = "top 86%") => ({ trigger, start: pos });

  /* --- Intro: home hero --- */
  if ($(".hero")) {
    const intro = gsap.timeline({ defaults: { ease: "expo.out" }, delay: start });
    intro
      .from(".hero__media", { scale: 1.08, duration: 2.4 })
      .fromTo([".brand", ".nav__links", ".nav__cta"], { y: -12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1, stagger: 0.06, clearProps: "all" }, 0.2)
      .from(".badge", { y: 16, autoAlpha: 0, duration: 1 }, 0.35)
      .from(".hero__title .w > span", { yPercent: 105, duration: 1.2, stagger: 0.035 }, 0.4)
      .from(".hero__lead", { y: 16, autoAlpha: 0, duration: 1.1 }, 0.85)
      .from(".hero__actions > *", { y: 16, autoAlpha: 0, duration: 1.1, stagger: 0.08 }, 0.95)
      .from([".hero__caption", ".hero__pause"], { autoAlpha: 0, duration: 1.2 }, 1.2);
    const failSafe = setTimeout(() => intro.progress(1), 6000);
    intro.eventCallback("onComplete", () => clearTimeout(failSafe));

    gsap.to(".hero__content", { y: -80, autoAlpha: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom 30%", scrub: true } });
    gsap.to(".hero__media", { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  }

  /* --- Intro: sub-page header --- */
  const head = $(".page-head");
  if (head) {
    const tl = gsap.timeline({ defaults: { ease: "expo.out" }, delay: start });
    tl.from(".page-head .label", { y: 14, autoAlpha: 0, duration: 1 })
      .from(words($(".page-head__title")), { yPercent: 105, duration: 1.2, stagger: 0.035 }, 0.05)
      .from([".page-head__lead", ".page-head__actions"], { y: 18, autoAlpha: 0, duration: 1.1, stagger: 0.08 }, 0.45);
    const img = $(".page-head__img");
    if (img) {
      // Gentle reveal: the photo is visible from the first frame (good for load speed),
      // it just settles in from a slight inset and zoom.
      tl.from(img, { clipPath: "inset(6% 6% 6% 6% round 16px)", duration: 1.4, ease: "expo.out" }, 0)
        .from(img.querySelector("img"), { scale: 1.12, duration: 1.8, ease: "expo.out" }, 0);
    }
    if ($(".contact-cards")) tl.from(".contact-card", { y: 30, autoAlpha: 0, duration: 1, stagger: 0.08, ease }, 0.3);
    const failSafe = setTimeout(() => tl.progress(1), 6000);
    tl.eventCallback("onComplete", () => clearTimeout(failSafe));
    if ($(".subnav")) gsap.from(".subnav__inner", { y: 20, autoAlpha: 0, duration: 1, ease, delay: start + 0.6 });
  }

  /* --- Generic reveals --- */
  $$(".split").forEach((el) => {
    if (el.closest(".page-head")) return;
    gsap.from(words(el), { yPercent: 105, duration: 1.1, stagger: 0.03, ease: "expo.out", scrollTrigger: onEnter(el, "top 88%") });
  });
  $$(".section .label, .cta .label").forEach((el) => {
    if (el.closest(".page-head")) return;
    gsap.from(el, { y: 14, autoAlpha: 0, duration: 0.9, ease, scrollTrigger: onEnter(el, "top 90%") });
  });
  $$("[data-reveal]").forEach((el) => gsap.from(el, { y: 28, autoAlpha: 0, duration: 1, ease, scrollTrigger: onEnter(el) }));
  $$("[data-stagger]").forEach((el) => {
    if (el.closest(".page-head")) return;
    gsap.from(el.children, { y: 36, autoAlpha: 0, duration: 1.1, stagger: 0.08, ease, scrollTrigger: onEnter(el) });
  });
  $$("[data-parallax]").forEach((el) => {
    const img = el.querySelector("img");
    if (!img || el.closest(".page-head")) {
      if (img) gsap.to(img, { yPercent: -10, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true } });
      return;
    }
    gsap.fromTo(img, { yPercent: -12 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
  });
  $$("[data-clip]").forEach((el) => {
    gsap.timeline({ scrollTrigger: onEnter(el, "top 82%") })
      .from(el, { clipPath: "inset(100% 0% 0% 0% round 16px)", duration: 1.4, ease: "expo.inOut" })
      .from(el.querySelector("img"), { scale: 1.15, duration: 1.8, ease: "expo.out" }, "-=0.8");
  });

  /* --- Numbers count up --- */
  $$(".count").forEach((el) => {
    const obj = { v: +(el.dataset.from || 0) };
    gsap.to(obj, { v: +el.dataset.to, duration: 1.8, ease: "power2.out", scrollTrigger: onEnter(el.closest(".stats")), onUpdate: () => (el.textContent = Math.round(obj.v)) });
  });

  /* --- Home: ticker, products, globe, features --- */
  if ($(".ticker")) gsap.to(".ticker__track", { xPercent: -50, ease: "none", duration: 40, repeat: -1 });
  if ($(".products")) gsap.from(".product__img img", { scale: 1.2, duration: 1.8, stagger: 0.1, ease: "expo.out", scrollTrigger: onEnter(".products") });
  if ($(".globe")) {
    gsap.from(".globe", { scale: 0.85, autoAlpha: 0, duration: 1.6, ease: "expo.out", scrollTrigger: onEnter(".globe", "top 88%") });
    gsap.to(".globe__ring--2", { rotate: 360, duration: 80, ease: "none", repeat: -1 });
    gsap.to(".globe img", { rotate: 10, ease: "none", scrollTrigger: { trigger: ".statement", start: "top bottom", end: "bottom top", scrub: true } });
  }
  $$(".feature").forEach((f) => {
    gsap.from(f, { y: 60, autoAlpha: 0, duration: 1.2, ease, scrollTrigger: onEnter(f) });
    if (window.innerWidth > 900) gsap.fromTo(f.querySelector(".feature__img"), { y: 60 }, { y: -20, ease: "none", scrollTrigger: { trigger: f, start: "top bottom", end: "bottom top", scrub: true } });
  });

  /* --- About --- */
  $$(".panels .panel--card, .panels .panel--photo").forEach((p) => gsap.from(p, { y: 50, autoAlpha: 0, duration: 1.2, ease, scrollTrigger: onEnter(p) }));

  /* --- Products: heavy equipment + DTH --- */
  if ($(".heavy")) {
    gsap.fromTo(".heavy__bg img", { yPercent: -15 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".heavy", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from(".glass", { x: 100, autoAlpha: 0, duration: 1.3, stagger: 0.1, ease: "expo.out", scrollTrigger: onEnter(".slider", "top 84%") });
  }
  if (segs.length) {
    const spread = { 1: -220, 2: -110, 3: 0, 4: 110, 5: 220 };
    const stringTl = gsap.timeline({ scrollTrigger: { trigger: ".string-wrap", start: "top 85%", end: "center 50%", scrub: 0.8 } });
    segs.forEach((seg) => stringTl.fromTo(seg, { x: spread[seg.dataset.part], autoAlpha: 0.15 }, { x: 0, autoAlpha: 1, ease: "power2.out", duration: 1 }, 0));
    stringTl.from(labels, { y: -12, autoAlpha: 0, stagger: 0.1, duration: 0.4 }, 0.4);
    gsap.from(".dth-list li", { y: 28, autoAlpha: 0, duration: 1, stagger: 0.06, ease, scrollTrigger: onEnter(".dth-list") });
  }

  /* --- Lubricants: cards rise, icons draw themselves --- */
  if ($(".lubes")) {
    gsap.from(".lube", { y: 40, autoAlpha: 0, duration: 1.1, stagger: 0.08, ease, scrollTrigger: onEnter(".lubes") });
    $$(".lube .draw").forEach((svg, i) => {
      const shapes = $$("path, rect, circle", svg);
      shapes.forEach((s) => {
        const len = s.getTotalLength ? s.getTotalLength() : 200;
        gsap.set(s, { strokeDasharray: len, strokeDashoffset: len });
      });
      gsap.to(shapes, { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut", stagger: 0.12, delay: 0.2 + i * 0.08, scrollTrigger: onEnter(".lubes") });
    });
  }

  /* --- Contact --- */
  if (form) gsap.from(form, { y: 60, autoAlpha: 0, duration: 1.3, ease, scrollTrigger: onEnter(form) });

  /* --- CTA image + footer wordmark --- */
  gsap.from(".footer__word .ch", { yPercent: 100, duration: 1.2, stagger: 0.03, ease: "expo.out", scrollTrigger: onEnter(".footer__word", "top 98%") });

  window.addEventListener("load", () => ScrollTrigger.refresh());
});
