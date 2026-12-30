import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decomposeColour, type Lab, type TokenValue } from './tokens.ts';

const white: TokenValue = { lab: [1, 0, 0], names: ['surface-raised', 'fixed-white'] };
const ink: TokenValue = { lab: [0.25, 0, -0.01], names: ['text-primary', 'fixed-black'] };
const green: TokenValue = { lab: [0.47, -0.12, 0.07], names: ['accent-secondary'] };
const VALUES = [white, ink, green];
const mix = (a: Lab, b: Lab, p: number): Lab => [a[0] * p + b[0] * (1 - p), a[1] * p + b[1] * (1 - p), a[2] * p + b[2] * (1 - p)];

test('a 16% mix of an accent into a surface resolves to both tokens', () => {
  assert.equal(decomposeColour(mix(green.lab, white.lab, 0.16), 1, VALUES)[0], 'accent-secondary 16% surface-raised');
});

test('a token at an alpha resolves to the token and its alpha', () => {
  assert.deepEqual(decomposeColour(green.lab, 0.25, VALUES), ['accent-secondary/25']);
});

test('negative controls: a hard-coded grey, a stray hue and a mix at no whole percentage are off-token', () => {
  assert.deepEqual(decomposeColour(mix(ink.lab, white.lab, 0.5), 1, VALUES), [], 'grey between ink and paper');
  assert.deepEqual(decomposeColour([0.6, 0.15, -0.1], 1, VALUES), [], 'a violet nothing makes');
  assert.deepEqual(decomposeColour(mix(green.lab, white.lab, 0.163), 1, VALUES), [], '16.3% is not authored');
  assert.deepEqual(decomposeColour([0.6, 0.15, -0.1], 0.5, VALUES), [], 'translucent, matching no token');
});

test('the function survives being shipped as source, as the inventory ships it', () => {
  const shipped = new Function(`return (${decomposeColour.toString()})`)() as typeof decomposeColour;
  assert.deepEqual(shipped(green.lab, 0.25, VALUES), ['accent-secondary/25']);
});
