chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(
    {
      actionPhrases: [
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
      ],
      ignorePhrases: [],
      disabledSites: {}
    },
    (settings) => {
      chrome.storage.sync.set(settings);
    }
  );
});
