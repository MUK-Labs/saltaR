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
  const selected = () => window.document.querySelector('[aria-current="time"] span')?.textContent;
  return {get, scrub, selected, position};
}

test('each segment covers its time span and selects its own start', t => {
  const {get, position, selected} = openTake(t);
  const secondsPerPercent = Number(position.max) / 100;
  let end = .2;
  for (const button of get('segments').children) {
    const start = parseFloat(button.style.left) * secondsPerPercent;
    assert.ok(Math.abs(start - end) < 1e-8);
    end = start + parseFloat(button.style.width) * secondsPerPercent;
    button.click();
    assert.equal(selected(), button.querySelector('span').textContent);
    assert.ok(Math.abs(position.valueAsNumber - start) < 1e-8);
  }
  assert.ok(Math.abs(end-6) < 1e-8);
});

test('the lift starts before the rising notes, and the accent marks the D minor chord', t => {
  const {get, scrub, selected, position} = openTake(t);
  for (const [time, name] of [[0,undefined],[.2,'Opening'],[1.83,'Opening'],[1.84,'Rise'],[2.99,'Rise'],[3,'Accent'],[4.15,'Close'],[6,'Close']]) {
    scrub(time);
    assert.equal(selected(),name);
    if (name) assert.ok(position.getAttribute('aria-valuetext').includes(name));
  }
  scrub(1.84);
  assert.equal(get('midi').textContent,'Rest');
  scrub(3);
  assert.equal(get('midi').textContent,'D4 F4 A4');
  assert.equal(get('line').style.left,'50%');
});

test('navigation visits named sections and skips unmarked attacks', t => {
  const {get, position, scrub} = openTake(t);
  scrub(0);
  for (const time of [.2,1.84,3,4.15,.2]) {
    get('next').click();
    assert.equal(position.valueAsNumber,time);
    assert.equal(get('next').textContent,time===4.15 ? 'First segment ↺' : 'Next segment →');
  }
});
