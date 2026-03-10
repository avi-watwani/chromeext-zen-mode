// Global state for the timer
let timerState = {
  isRunning: false,
  isPaused: false,
  cycle: 'work', // 'work' or 'break'
  endTime: 0,
};

// --- Initial Setup ---
chrome.runtime.onInstalled.addListener(() => {
  // Initialize storage with default values
  chrome.storage.sync.get([
    'zenModeEnabled', 'blockedSites', 'proEnabled', 'scheduleFrom', 'scheduleTo', 'customMessage',
    'pomodoroEnabled', 'workDuration', 'breakDuration'
  ], (result) => {
    if (result.zenModeEnabled === undefined) chrome.storage.sync.set({ zenModeEnabled: false });
    if (result.blockedSites === undefined) chrome.storage.sync.set({ blockedSites: ['facebook.com', 'twitter.com', 'instagram.com'] });
    if (result.proEnabled === undefined) chrome.storage.sync.set({ proEnabled: false });
    if (result.pomodoroEnabled === undefined) chrome.storage.sync.set({ pomodoroEnabled: false });
    if (result.workDuration === undefined) chrome.storage.sync.set({ workDuration: 25 });
    if (result.breakDuration === undefined) chrome.storage.sync.set({ breakDuration: 5 });
  });
});

// --- Message Listeners from Popup ---
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.command === 'startTimer') {
    startTimer(request.cycle);
  } else if (request.command === 'pauseTimer') {
    pauseTimer();
  } else if (request.command === 'resetTimer') {
    resetTimer();
  } else if (request.command === 'getTimerState') {
    sendResponse(timerState);
  }
  return true;
});


// --- Timer Core Logic ---
function startTimer(cycle) {
    chrome.storage.sync.get(['workDuration', 'breakDuration'], (res) => {
        const duration = (cycle === 'work' ? res.workDuration : res.breakDuration) || (cycle === 'work' ? 25 : 5);
        
        if (!timerState.isRunning) { // Fresh start
            timerState.isRunning = true;
            timerState.isPaused = false;
            timerState.cycle = cycle;
            timerState.endTime = Date.now() + duration * 60000;
        } else if (timerState.isPaused) { // Resuming
             timerState.isRunning = true;
             timerState.isPaused = false;
             // endTime is already in the future, no change needed
        }

        chrome.alarms.create('pomodoroAlarm', { when: timerState.endTime });
        chrome.alarms.create('badgeUpdater', { periodInMinutes: 1 / 60 });

        chrome.storage.sync.set({ zenModeEnabled: cycle === 'work' });
        updateBadge();
    });
}

function pauseTimer() {
    if (!timerState.isRunning || timerState.isPaused) return;
    
    timerState.isPaused = true;
    
    // To correctly resume, we save the remaining time by updating endTime to a future point
    const remainingTime = timerState.endTime - Date.now();
    timerState.endTime = Date.now() + remainingTime; // This seems redundant but clarifies intent

    chrome.alarms.clear('pomodoroAlarm');
    chrome.alarms.clear('badgeUpdater');
    updateBadge();
}

function resetTimer() {
    timerState = { isRunning: false, isPaused: false, cycle: 'work', endTime: 0 };
    chrome.alarms.clearAll();
    chrome.storage.sync.set({ zenModeEnabled: false });
    updateBadge();
}

// --- Alarm Listeners ---
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'pomodoroAlarm') {
    chrome.storage.sync.get(['pomodoroEnabled'], (res) => {
      if (!res.pomodoroEnabled) {
          resetTimer();
          return;
      }
      // When alarm fires, switch cycle
      if (timerState.cycle === 'work') {
        // Notify user that work is over
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: 'Break Time!',
          message: 'Your work session is over. Time for a short break.',
          priority: 2
        });
        startTimer('break');
      } else {
        // Notify user that break is over
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: 'Time to Focus!',
          message: 'Your break is over. A new work session is starting now.',
          priority: 2
        });
        startTimer('work');
      }
    });
  } else if (alarm.name === 'badgeUpdater') {
      updateBadge();
  }
});


// --- Badge Updater ---
function updateBadge() {
    if (!timerState.isRunning) {
        chrome.action.setBadgeText({ text: '' });
        return;
    }

    if (timerState.isPaused) {
        chrome.action.setBadgeText({ text: '||' });
        chrome.action.setBadgeBackgroundColor({ color: '#FFA500' });
        return;
    }

    const remainingMs = timerState.endTime - Date.now();
    if (remainingMs < 0) {
        chrome.action.setBadgeText({ text: '' });
        return;
    }
    const remainingMinutes = Math.floor(remainingMs / 60000);
    const remainingSeconds = Math.floor((remainingMs % 60000) / 1000);
    const displayTime = `${remainingMinutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    
    chrome.action.setBadgeText({ text: displayTime });
    chrome.action.setBadgeBackgroundColor({ color: timerState.cycle === 'work' ? '#d93025' : '#1e8e3e' });
}


// --- Existing Site Blocking Logic ---
function isWithinSchedule(from, to) {
  if (!from || !to) return true;
  const now = new Date();
  const fromTime = new Date();
  const toTime = new Date();
  const [fromHours, fromMinutes] = from.split(':');
  fromTime.setHours(fromHours, fromMinutes, 0, 0);
  const [toHours, toMinutes] = to.split(':');
  toTime.setHours(toHours, toMinutes, 0, 0);
  return now >= fromTime && now <= toTime;
}

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId !== 0) return;

  chrome.storage.sync.get(['zenModeEnabled', 'blockedSites', 'proEnabled', 'scheduleFrom', 'scheduleTo', 'customMessage'], (result) => {
    const { zenModeEnabled, blockedSites, proEnabled, scheduleFrom, scheduleTo, customMessage } = result;

    if (!zenModeEnabled || !blockedSites || blockedSites.length === 0) return;

    const shouldBlockBySchedule = proEnabled ? isWithinSchedule(scheduleFrom, scheduleTo) : true;

    if (shouldBlockBySchedule) {
      const url = new URL(details.url);
      const domain = url.hostname.replace('www.', '');
      if (blockedSites.some(blockedSite => domain.includes(blockedSite))) {
        let blockedPageUrl = chrome.runtime.getURL('blocked.html') + '?site=' + encodeURIComponent(domain);
        if (proEnabled && customMessage) {
            blockedPageUrl += '&customMessage=' + encodeURIComponent(customMessage);
        }
        chrome.tabs.update(details.tabId, { url: blockedPageUrl });
      }
    }
  });
}, { url: [{ urlMatches: 'https?://*/*' }] });
