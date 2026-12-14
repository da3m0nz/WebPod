import { describe, expect, it } from 'vitest';
import { whenText } from '@/shared/page-face';
import { RTL_RE } from '@/shared/text';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('whenText', () => {
  it('starts at once when the page already has the text', () => {
    document.body.innerHTML = '<p>سلام</p>';
    let started = 0;
    whenText(RTL_RE, () => started++);
    expect(started).toBe(1);
  });

  it('waits for added text, then stops watching', async () => {
    document.body.innerHTML = '<p>Hello</p>';
    let started = 0;
    whenText(RTL_RE, () => started++);
    document.body.append(Object.assign(document.createElement('p'), { textContent: 'English only' }));
    await tick();
    expect(started).toBe(0);
    document.body.append(Object.assign(document.createElement('p'), { textContent: 'متن فارسی' }));
    await tick();
    expect(started).toBe(1);
    document.body.append(Object.assign(document.createElement('p'), { textContent: 'باز هم' }));
    await tick();
    expect(started).toBe(1);
  });

  it('starts when Persian is typed into a field', () => {
    document.body.innerHTML = '<textarea></textarea>';
    let started = 0;
    whenText(RTL_RE, () => started++);
    const ta = document.querySelector('textarea')!;
    ta.value = 'س';
    ta.dispatchEvent(new InputEvent('input', { data: 'س', bubbles: true, composed: true }));
    expect(started).toBe(1);
  });

  it('can be cancelled', async () => {
    document.body.innerHTML = '';
    let started = 0;
    const stop = whenText(RTL_RE, () => started++);
    stop();
    document.body.append(Object.assign(document.createElement('p'), { textContent: 'سلام' }));
    await tick();
    expect(started).toBe(0);
  });
});
