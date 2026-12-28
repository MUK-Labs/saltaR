import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const html = await readFile(new URL('../portal/index.html', import.meta.url), 'utf8');
function openTake(t) {
  const {window} = new JSDOM(html, {runScripts:'dangerously'});
  t.after(() => window.close());
  const get = id => window.document.getElementById(id);
  const position = get('position');
  function scrub(time) {
    position.value = time;
    position.dispatchEvent(new window.Event('input'));
  }
  function selected(id) {
    return get(id).querySelector('[aria-current="time"] span')?.textContent;
  }
  return {get, scrub, selected, position};
}

test('every annotation occupies its time span and selects its own start', t => {
  const {get, position, selected} = openTake(t);
  for (const id of ['dancer','musician']) {
    const secondsPerPercent = Number(position.max) / 100;
    let end = .2;
    for (const button of get(id).children) {
      const start = parseFloat(button.style.left) * secondsPerPercent;
      assert.ok(Math.abs(start - end) < 1e-8);
      end = start + parseFloat(button.style.width) * secondsPerPercent;
      button.click();
      assert.ok(Math.abs(position.valueAsNumber - start) < 1e-8);
      assert.equal(selected(id), button.querySelector('span').textContent);
      assert.equal(get(id).querySelectorAll('[aria-current]').length, 1);
    }
    assert.ok(Math.abs(end-6) < 1e-8);
  }
});

test('the reach continues across the musical boundary and the accent continues across the release', t => {
  const {get, scrub, selected, position} = openTake(t);
  for (const [time, dance, music] of [
    [0, undefined, undefined], [.2, 'Weight shift', 'Opening'],
    [2, 'Weight shift', 'Rise'], [2.4, 'Reach', 'Rise'],
    [2.99, 'Reach', 'Rise'], [3, 'Reach', 'Accent'], [4.39, 'Reach', 'Accent'],
    [4.4, 'Release', 'Accent'], [5, 'Release', 'Close'], [6, 'Release', 'Close']
  ]) {
    scrub(time);
    assert.equal(selected('dancer'), dance);
    assert.equal(selected('musician'), music);
    if (dance) assert.ok(position.getAttribute('aria-valuetext').includes(dance + ', Musician ' + music));
  }
  scrub(3);
  assert.equal(get('midi').textContent, 'D4 F4 A4');
  assert.equal(get('line').style.left, '50%');
});

test('Next segment visits shared boundaries once and skips unmarked note attacks', t => {
  const {get, position, scrub} = openTake(t);
  scrub(0);
  for (const time of [.2,2,2.4,3,4.4,5,.2]) {
    get('next').click();
    assert.equal(position.valueAsNumber, time);
    assert.equal(get('next').textContent, time === 5 ? 'First segment ↺' : 'Next segment →');
  }
});
