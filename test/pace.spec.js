import { createPace } from '../src/scene/pace.js';

const run = (frames, limit = 27) => {
  const pace = createPace();
  return frames.map((ms) => pace.push(ms, limit)).filter(Boolean);
};
const steady = (ms, count) => Array.from({ length: count }, () => ms);

describe('pace', () => {
  it('leaves a fast device alone', () => {
    expect(run(steady(16.7, 2000))).toEqual([]);
  });

  it('forgives long stalls and scattered hiccups', () => {
    const frames = steady(16.7, 2000).map((ms, i) => {
      if (i % 90 === 0) return 1100;
      return i % 7 === 0 ? 120 : ms;
    });
    expect(run(frames)).toEqual([]);
  });

  it('notices a device that is slow all the time', () => {
    expect(run(steady(40, 200))[0]).toBe(40);
    expect(run(steady(110, 60))[0]).toBe(110);
  });

  it('needs several slow moments in a row', () => {
    expect(run([...steady(40, 60), ...steady(16.7, 100), ...steady(40, 60)])).toEqual([]);
  });

  it('uses the limit of the current screen', () => {
    expect(run(steady(33, 400), 50)).toEqual([]);
  });
});
