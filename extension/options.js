const DEFAULT_SETTINGS = {
  ignorePhrases: [],
  disabledSites: {}
};

const disableSiteInput = document.getElementById("disableSite");
const ignorePhrasesInput = document.getElementById("ignorePhrases");
const siteLabel = document.getElementById("siteLabel");
const statusText = document.getElementById("status");

let currentHostname = "";
let saveTimer = null;

function normalizeHostname(hostname) {
  return (hostname || "").replace(/^www\./i, "").toLowerCase();
}

function getActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab));
  });
}

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, resolve);
  });
}

function setSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(settings, resolve);
  });
}

function parseLines(value) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function showStatus(message) {
  statusText.textContent = message;
  window.setTimeout(() => {
    if (statusText.textContent === message) {
      statusText.textContent = "";
    }
  }, 1800);
}

async function saveSettings() {
  const existing = await getSettings();
  const disabledSites = { ...(existing.disabledSites || {}) };

  if (currentHostname) {
    if (disableSiteInput.checked) {
      disabledSites[currentHostname] = true;
    } else {
      delete disabledSites[currentHostname];
    }
  }

  await setSettings({
    disabledSites,
    ignorePhrases: parseLines(ignorePhrasesInput.value)
  });

  showStatus("Saved");
}

function scheduleSave() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveSettings, 250);
}

async function init() {
  const [tab, settings] = await Promise.all([getActiveTab(), getSettings()]);

  try {
    currentHostname = normalizeHostname(new URL(tab.url).hostname);
  } catch (_error) {
    currentHostname = "";
  }

  siteLabel.textContent = currentHostname || "This page cannot be configured";
  disableSiteInput.checked = Boolean(settings.disabledSites && settings.disabledSites[currentHostname]);
  disableSiteInput.disabled = !currentHostname;
  ignorePhrasesInput.value = (settings.ignorePhrases || []).join("\n");

  disableSiteInput.addEventListener("change", saveSettings);
  ignorePhrasesInput.addEventListener("input", scheduleSave);
}

init();
