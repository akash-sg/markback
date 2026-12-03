// Markback extension: clicking the icon puts the Markback toolbar on the current page (click again to hide it).
// It only gets access to a tab when you click the icon there (activeTab), and only talks to your own computer.
const SERVER = 'http://localhost:4747';

chrome.action.onClicked.addListener(tab => {
  chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['markback.js'] }).catch(() => {
    // chrome:// pages, the Web Store and other browser pages can't be scripted; nothing to do there.
  });
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'api') {
    // Relayed from here so the page's own security policy can't block the call to localhost.
    fetch(SERVER + msg.path, msg.body == null ? {} : { method: 'POST', body: msg.body })
      .then(async r => reply({ ok: r.ok, data: await r.json() }))
      .catch(() => reply({ ok: false, data: { error: 'Markback is not running. Type /markback in Claude Code first.' } }));
    return true; // reply comes later
  }
  if (msg.type === 'capture') {
    chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' })
      .then(url => reply({ url }), e => reply({ error: e.message }));
    return true;
  }
});
