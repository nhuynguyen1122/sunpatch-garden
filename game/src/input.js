// Keyboard and mouse input, read once per frame.
// Tools: 1 seeds, 2 watering can, 3 harvest basket, 4 weed puller.
// Space ends the day, M mutes, H shows help.
import { TOOL_HARVEST, TOOL_SEED, TOOL_WATER, TOOL_WEED } from './state.js';

export const ACTION_NONE = 0;
export const ACTION_CLICK = 1;
export const ACTION_END_DAY = 2;
export const ACTION_MUTE = 4;
export const ACTION_HELP = 8;

/** Track the mouse and the keys held down on `canvas`. */
export function createInput(canvas) {
  const input = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
    clickX: 0,
    clickY: 0,
    keys: new Set(),
    actions: ACTION_NONE,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = point.x;
    input.clickY = point.y;
  });
  canvas.addEventListener('mouseup', () => { input.mouseDown = false; });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.key.toLowerCase());
    if (event.key === ' ') {
      input.actions |= ACTION_END_DAY;
      event.preventDefault();
    }
    if (event.key.toLowerCase() === 'm') input.actions |= ACTION_MUTE;
    if (event.key.toLowerCase() === 'h') input.actions |= ACTION_HELP;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  return input;
}

/** The tool a number key picks, or null. */
export function toolForKey(key) {
  if (key === '1') return TOOL_SEED;
  if (key === '2') return TOOL_WATER;
  if (key === '3') return TOOL_HARVEST;
  if (key === '4') return TOOL_WEED;
  return null;
}

/** Take and clear the click and one-shot actions since the last frame. */
export function takeActions(input) {
  const actions = input.actions;
  input.actions = ACTION_NONE;
  let click = null;
  if (input.clicked) {
    click = { x: input.clickX, y: input.clickY };
    input.clicked = false;
  }
  return { actions, click };
}
