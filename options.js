document.addEventListener('DOMContentLoaded', () => {
  // Main settings
  const blockedSitesTextarea = document.getElementById('blocked-sites');
  const saveButton = document.getElementById('save-button');
  const statusMessage = document.getElementById('status-message');

  // Pro Features
  const proToggle = document.getElementById('pro-toggle');
  const scheduleFromInput = document.getElementById('schedule-from');
  const scheduleToInput = document.getElementById('schedule-to');
  const customMessageInput = document.getElementById('custom-message');

  // Pomodoro Features
  const pomodoroToggle = document.getElementById('pomodoro-toggle');
  const workDurationInput = document.getElementById('work-duration');
  const breakDurationInput = document.getElementById('break-duration');


  // Load saved settings
  chrome.storage.sync.get([
    'blockedSites', 'proEnabled', 'scheduleFrom', 'scheduleTo', 'customMessage',
    'pomodoroEnabled', 'workDuration', 'breakDuration'
  ], (result) => {
    blockedSitesTextarea.value = result.blockedSites ? result.blockedSites.join('\n') : '';
    proToggle.checked = !!result.proEnabled;
    scheduleFromInput.value = result.scheduleFrom || '';
    scheduleToInput.value = result.scheduleTo || '';
    customMessageInput.value = result.customMessage || '';

    pomodoroToggle.checked = !!result.pomodoroEnabled;
    workDurationInput.value = result.workDuration || 25;
    breakDurationInput.value = result.breakDuration || 5;
  });

  // Save all settings
  saveButton.addEventListener('click', () => {
    const sites = blockedSitesTextarea.value.split('\n').filter(site => site.trim() !== '');
    const proEnabled = proToggle.checked;
    const scheduleFrom = scheduleFromInput.value;
    const scheduleTo = scheduleToInput.value;
    const customMessage = customMessageInput.value;
    const pomodoroEnabled = pomodoroToggle.checked;
    const workDuration = parseInt(workDurationInput.value, 10);
    const breakDuration = parseInt(breakDurationInput.value, 10);

    chrome.storage.sync.set({
      blockedSites: sites,
      proEnabled: proEnabled,
      scheduleFrom: scheduleFrom,
      scheduleTo: scheduleTo,
      customMessage: customMessage,
      pomodoroEnabled: pomodoroEnabled,
      workDuration: workDuration,
      breakDuration: breakDuration
    }, () => {
      statusMessage.textContent = 'Settings saved!';
      setTimeout(() => {
        statusMessage.textContent = '';
      }, 2000);
    });
  });
});
