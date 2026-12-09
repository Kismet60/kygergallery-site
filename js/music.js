/* Home page music toggle. Browsers block autoplay with sound, so music starts
   from the button, or on the visitor's first tap/scroll/key press. */
(function () {
  var audio = document.getElementById("site-music");
  var button = document.getElementById("music-toggle");
  if (!audio || !button) return;
  var label = button.querySelector(".music-label");
  var userPaused = false;
  var started = false;

  audio.volume = 0.55;

  function render() {
    var playing = !audio.paused;
    button.setAttribute("aria-pressed", playing ? "true" : "false");
    button.setAttribute("aria-label", playing ? "Pause music" : "Play music");
    if (label) label.textContent = playing ? "Pause music" : "Play music";
  }

  function play() {
    var p = audio.play();
    if (p && p.then) {
      p.then(function () { started = true; render(); }).catch(function () { render(); });
    } else {
      started = true;
      render();
    }
  }

  button.addEventListener("click", function () {
    if (audio.paused) {
      userPaused = false;
      play();
    } else {
      userPaused = true;
      audio.pause();
      render();
    }
  });

  function firstGesture(event) {
    if (event.target && event.target.closest && event.target.closest("#music-toggle")) return;
    removeGesture();
    if (!started && !userPaused && audio.paused) play();
  }

  function removeGesture() {
    ["pointerdown", "touchstart", "keydown", "scroll"].forEach(function (name) {
      window.removeEventListener(name, firstGesture, true);
    });
  }

  ["pointerdown", "touchstart", "keydown", "scroll"].forEach(function (name) {
    window.addEventListener(name, firstGesture, { capture: true, passive: true });
  });

  audio.addEventListener("play", render);
  audio.addEventListener("pause", render);
  render();
})();
