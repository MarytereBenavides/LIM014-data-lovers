// Decides whether the device keeps up with the scene.
// It looks at the median frame, not the average: one long stall (another app, a tab switch,
// the first shader compile) says nothing about how fast the scene draws.

const STALL = 250; // ms; longer gaps are interruptions, not slow frames
const WINDOW = 1200; // ms of drawing per verdict
const MIN_FRAMES = 8;
const PATIENCE = 3; // slow windows in a row before anything changes

const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

export const createPace = () => {
  let frames = [];
  let total = 0;
  let strikes = 0;
  return {
    reset: () => { frames = []; total = 0; strikes = 0; },
    // Returns the median frame time once the device has been slow for a while, otherwise 0.
    push: (ms, limit) => {
      if (ms > STALL) return 0;
      frames.push(ms);
      total += ms;
      if (total < WINDOW || frames.length < MIN_FRAMES) return 0;
      const typical = median(frames);
      frames = [];
      total = 0;
      strikes = typical > limit ? strikes + 1 : 0;
      if (strikes < PATIENCE) return 0;
      strikes = 0;
      return typical;
    },
  };
};
