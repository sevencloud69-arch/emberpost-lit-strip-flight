// Keyboard + mouse flight controls. Keys are tracked as a set; mouse position
// relative to screen centre steers pitch/roll when it has moved recently.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = 0.5, mouseY = 0.5, mouseActiveUntil = 0;
  let wheelThrottle = 0;

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / rect.width;
    mouseY = (event.clientY - rect.top) / rect.height;
    mouseActiveUntil = performance.now() + 3500;
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    wheelThrottle += event.deltaY < 0 ? 0.08 : -0.08;
  }, { passive: false });
  canvas.addEventListener("mousedown", () => pressed.add("mouse-click"));

  const held = (...names) => names.some((name) => keys.has(name));

  return {
    // One-shot key presses since the last poll (menus, toggles).
    consumePresses() {
      const out = [...pressed];
      pressed.clear();
      return out;
    },
    // Continuous flight controls for this frame.
    flightControls() {
      let pitch = (held("w", "arrowup") ? 1 : 0) + (held("s", "arrowdown") ? -1 : 0);
      let roll = (held("d", "arrowright") ? 1 : 0) + (held("a", "arrowleft") ? -1 : 0);
      if (performance.now() < mouseActiveUntil && pitch === 0 && roll === 0) {
        roll = clampDeadZone((mouseX - 0.5) * 2.4);
        pitch = clampDeadZone((0.5 - mouseY) * 2.2);
      }
      let throttleDelta = (held("shift") ? 0.85 : 0) + (held("control") ? -0.85 : 0);
      throttleDelta += wheelThrottle * 4;
      wheelThrottle = 0;
      return {
        pitch, roll, throttleDelta,
        flaps: held("f"),
        brake: held("b", " "),
      };
    },
  };
}

function clampDeadZone(value) {
  if (Math.abs(value) < 0.12) return 0;
  return Math.max(-1, Math.min(1, value));
}
