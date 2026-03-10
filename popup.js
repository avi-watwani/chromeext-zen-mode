document.addEventListener('DOMContentLoaded', () => {
  const timerDisplay = document.getElementById('timer-display');
  const cycleDisplay = document.getElementById('cycle-display');
  const startButton = document.getElementById('start-button');
  const pauseButton = document.getElementById('pause-button');
  const resetButton = document.getElementById('reset-button');

  let timerInterval;

  function updateUI(state) {
    // Update cycle display
    cycleDisplay.textContent = state.cycle === 'work' ? 'Work' : 'Break';
    
    // Update timer display
    if (state.isRunning) {
        const update = () => {
            const remainingMs = state.endTime - Date.now();
            if (remainingMs < 0) {
                timerDisplay.textContent = "0:00";
                clearInterval(timerInterval);
                return;
            }
            const remainingMinutes = Math.floor(remainingMs / 60000);
            const remainingSeconds = Math.floor((remainingMs % 60000) / 1000);
            timerDisplay.textContent = `${remainingMinutes}:${remainingSeconds.toString().padStart(2, '0')}`;
        };
        if (timerInterval) clearInterval(timerInterval);
        timerInterval = setInterval(update, 500);
        update();
    } else {
        clearInterval(timerInterval);
        // Show default time from storage when not running
        chrome.storage.sync.get(['workDuration'], (res) => {
            timerDisplay.textContent = `${res.workDuration || 25}:00`;
        });
    }

    // Update button visibility and state
    if (state.isRunning && !state.isPaused) {
      startButton.style.display = 'none';
      pauseButton.style.display = 'inline-block';
    } else {
      startButton.style.display = 'inline-block';
      pauseButton.style.display = 'none';
    }
    
    startButton.textContent = state.isPaused ? 'Resume' : 'Start';
  }
  
  // --- Event Listeners ---
  startButton.addEventListener('click', () => {
    chrome.runtime.sendMessage({ command: 'startTimer', cycle: 'work' });
  });

  pauseButton.addEventListener('click', () => {
    chrome.runtime.sendMessage({ command: 'pauseTimer' });
  });

  resetButton.addEventListener('click', () => {
    chrome.runtime.sendMessage({ command: 'resetTimer' });
  });

  // Get initial state from background script when popup opens
  chrome.runtime.sendMessage({ command: 'getTimerState' }, (response) => {
    if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError);
        return;
    }
    updateUI(response);
  });
  
  // Listen for state changes from background
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if(request.command === "updateState") {
          updateUI(request.state);
      }
  });

});
