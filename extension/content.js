(function () {

  const HIDDEN_CLASS = "cookie-eater-hidden";
  const DEFAULT_ACTION_PHRASES = [
    "accept",
    "accept all",
    "agree",
    "allow",
    "ok",
    "okay",
    "close",
    "dismiss",
    "got it",
    "continue"
  ];

  const style = document.createElement("style");
  style.textContent = `
    .${HIDDEN_CLASS} {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }
  `;
  document.documentElement.appendChild(style);

  function onReady(callback) {
    if (document.readyState === "complete") {
      callback();
      return;
    }

    window.addEventListener("load", callback, { once: true });
  }

  function getHostname() {
    return window.location.hostname.replace(/^www\./i, "").toLowerCase();
  }

  function getSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(
        {
          actionPhrases: DEFAULT_ACTION_PHRASES,
          ignorePhrases: [],
          disabledSites: {}
        },
        resolve
      );
    });
  }

  function normalizeText(text) {
    return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function containsAnyPhrase(text, phrases) {
    const normalized = normalizeText(text);
    return phrases.some((phrase) => {
      const normalizedPhrase = normalizeText(phrase);
      return normalizedPhrase && normalized.includes(normalizedPhrase);
    });
  }

  function isVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return (
      rect.width >= 24 &&
      rect.height >= 24 &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number(style.opacity || "1") > 0.05
    );
  }

  function isFloatingCandidate(element) {
    if (!(element instanceof HTMLElement) || element === document.body || element === document.documentElement) {
      return false;
    }

    if (!isVisible(element)) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    const position = style.position;
    const zIndex = Number.parseInt(style.zIndex, 10);
    const viewportArea = window.innerWidth * window.innerHeight;
    const area = rect.width * rect.height;
    const nearEdge =
      rect.top <= 24 ||
      rect.left <= 24 ||
      window.innerWidth - rect.right <= 24 ||
      window.innerHeight - rect.bottom <= 24;
    const largeBar =
      (rect.width >= window.innerWidth * 0.5 && rect.height <= window.innerHeight * 0.35) ||
      (rect.height >= window.innerHeight * 0.5 && rect.width <= window.innerWidth * 0.35);
    const compactFloatingControl = area <= viewportArea * 0.08 && nearEdge;
    const overlayLike = area >= viewportArea * 0.03 && area <= viewportArea * 0.95;
    const headerLike = element.matches("header") || element.querySelector('a[href="/"]');
    const menuLike = element.className.toLowerCase().match(/menu|nav|sidebar|contents|toc/);

    if (headerLike || menuLike) {
      return false;
    }

    if (position === "fixed") {
      return largeBar || compactFloatingControl || overlayLike || nearEdge;
    }

    if (position === "sticky" && nearEdge) {
      return true;
    }

    return zIndex >= 1000 && nearEdge && (largeBar || compactFloatingControl || overlayLike);
  }

  function hasFloatingAncestor(element, candidates) {
    let parent = element.parentElement;
    while (parent) {
      if (candidates.has(parent)) {
        return true;
      }
      parent = parent.parentElement;
    }

    return false;
  }

  function findFloatingBoxes() {
    const rawCandidates = Array.from(document.querySelectorAll("body *")).filter(isFloatingCandidate);
    const candidateSet = new Set(rawCandidates);
    const topLevelCandidates = rawCandidates.filter((element) => !hasFloatingAncestor(element, candidateSet));

    return topLevelCandidates
      .sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();
        return bRect.width * bRect.height - aRect.width * aRect.height;
      })
      .slice(0, 30);
  }

  function getClickableLabel(element) {
    return normalizeText(
      [
        element.textContent,
        element.getAttribute("aria-label"),
        element.getAttribute("title"),
        element.getAttribute("value")
      ].join(" ")
    );
  }

  function findActionControl(box, actionPhrases) {
    const selector = [
      "button",
      "a[href]",
      "[role='button']",
      "input[type='button']",
      "input[type='submit']",
      "input[type='reset']"
    ].join(",");

    return Array.from(box.querySelectorAll(selector)).find((element) => {
      if (!(element instanceof HTMLElement) || !isVisible(element)) {
        return false;
      }

      const label = getClickableLabel(element);
      return actionPhrases.some((phrase) => {
        const normalizedPhrase = normalizeText(phrase);
        return normalizedPhrase && label.includes(normalizedPhrase);
      });
    });
  }

  function run(settings) {
    const disabledSites = settings.disabledSites || {};
    if (disabledSites[getHostname()]) {
      return;
    }

    const actionPhrases = Array.isArray(settings.actionPhrases) && settings.actionPhrases.length
      ? settings.actionPhrases
      : DEFAULT_ACTION_PHRASES;
    const ignorePhrases = Array.isArray(settings.ignorePhrases) ? settings.ignorePhrases : [];
    const boxes = findFloatingBoxes();
    let clicked = false;

    boxes.forEach((box) => {
      if (containsAnyPhrase(box.textContent, ignorePhrases)) {
        return;
      }

      const actionControl = findActionControl(box, actionPhrases);
      if (actionControl && !clicked) {
        clicked = true;
        actionControl.click();
        return;
      }

      if (!actionControl) {
        box.classList.add(HIDDEN_CLASS);
      }
    });
  }

  onReady(() => {
    window.setTimeout(() => {
      getSettings().then(run);
    }, 1000);
  });
})();
