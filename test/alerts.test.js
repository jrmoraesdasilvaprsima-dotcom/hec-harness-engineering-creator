/**
 * Tests for alerts module (G7)
 */
const { describe, it } = require('node:test');
const assert = require('node:assert');

const alerts = require('../lib/alerts');

describe('alerts.js — diffStates() (G7)', () => {
  it('should detect online→offline transition', () => {
    const t = alerts.diffStates({ chat: true }, { chat: false });
    assert.strictEqual(t.length, 1);
    assert.strictEqual(t[0].modality, 'chat');
    assert.strictEqual(t[0].from, 'online');
    assert.strictEqual(t[0].to, 'offline');
  });

  it('should detect offline→online transition', () => {
    const t = alerts.diffStates({ chat: false }, { chat: true });
    assert.strictEqual(t.length, 1);
    assert.strictEqual(t[0].from, 'offline');
    assert.strictEqual(t[0].to, 'online');
  });

  it('should return empty when no change', () => {
    const t = alerts.diffStates({ chat: true, image: false }, { chat: true, image: false });
    assert.strictEqual(t.length, 0);
  });

  it('should detect new modality appearing (offline→offline/online)', () => {
    const t = alerts.diffStates({ chat: true }, { chat: true, image: true });
    assert.strictEqual(t.length, 1);
    assert.strictEqual(t[0].modality, 'image');
    assert.strictEqual(t[0].to, 'online');
  });
});
