const statusLine = document.querySelector('.copy-status');

for (const button of document.querySelectorAll('[data-color]')) {
  button.addEventListener('click', async () => {
    const color = button.dataset.color;

    try {
      await navigator.clipboard.writeText(color);
      if (statusLine) statusLine.textContent = color + ' gekopieerd.';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(button.querySelector('code'));
      selection.removeAllRanges();
      selection.addRange(range);
      if (statusLine) statusLine.textContent = 'Kleurcode geselecteerd. Kopieer met ⌘C of Ctrl+C.';
    }
  });
}

// Eén speler tegelijk: zodra audio of video start, stopt de rest.
const media = [...document.querySelectorAll('audio, video')];

for (const player of media) {
  player.addEventListener('play', () => {
    for (const other of media) {
      if (other !== player) other.pause();
    }
  });
}
