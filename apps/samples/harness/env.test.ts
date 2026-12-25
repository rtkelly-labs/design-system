import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSecret, parseEnv } from '../src/apps/configuration/env.ts';

const valueOf = (line: string) => parseEnv(line)[0]?.value;

test('a comment after a value is not part of it', () => {
  assert.equal(valueOf('NODE_ENV=production # deployment mode'), 'production');
  assert.equal(valueOf('API_URL="https://api.example.test" # endpoint'), 'https://api.example.test');
  assert.equal(valueOf("GREETING='hello' # it's a \"greeting\""), 'hello');
  assert.equal(valueOf('EMPTY= # nothing yet'), '');
});

test('a # that is part of the value is kept', () => {
  assert.equal(valueOf('COLOUR="#1d4ed8"'), '#1d4ed8');
  assert.equal(valueOf('NOTE="one # two" # three'), 'one # two');
  assert.equal(valueOf('DOCS=https://example.test/docs#top'), 'https://example.test/docs#top');
});

test('lines that are not a name and a value are left out', () => {
  assert.deepEqual(parseEnv('# comment\n\nexport A=1\r\nnot a line\nB = two words '), [
    { name: 'A', value: '1' },
    { name: 'B', value: 'two words' },
  ]);
});

test('a name says whether its value is a secret', () => {
  for (const name of ['STORAGE_TOKEN', 'db_password', 'SECRET', 'API_KEY']) assert.equal(isSecret(name), true, name);
  for (const name of ['NODE_ENV', 'KEYBOARD', 'TOKEN_URL', 'STRIPE_PUBLISHABLE_KEY', '']) assert.equal(isSecret(name), false, name);
});
