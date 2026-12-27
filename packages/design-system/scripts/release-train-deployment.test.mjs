import { describe, expect, it } from 'vitest';
import {
  PROJECT,
  assessProductionDeployment,
  selectProductionDeployment,
} from './release-train-deployment.mjs';

const NAMED = `Production – ${PROJECT}`;
const MAIN = 'e2746d2aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const OLD = '157cf3dbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

const deployment = (environment, over = {}) => ({
  id: 1,
  environment,
  sha: MAIN,
  created_at: '2026-09-23T10:00:00Z',
  ...over,
});

const withStatus = (d, state) => ({ ...d, latestStatus: { state } });

const servedFrom = (environment_url, over) => ({
  ...deployment('Production', over),
  latestStatus: { state: 'success', environment_url },
});

describe('selectProductionDeployment', () => {
  /**
   * The incident this module exists for. The other Vercel project's build of
   * `main`, reporting success, was read as the site being healthy while the
   * storybook project had not deployed for days.
   */
  it('ignores another project’s production deployment', () => {
    const deployments = [
      deployment('Production – design-system', { id: 2 }),
      deployment('Preview – design-system-storybook', { id: 3 }),
    ];

    expect(selectProductionDeployment(deployments)).toBeNull();
  });

  it('picks the site’s own deployment out of a mixed list', () => {
    const deployments = [
      deployment('Production – design-system', { id: 2 }),
      deployment(NAMED, { id: 7, sha: OLD }),
    ];

    expect(selectProductionDeployment(deployments)?.id).toBe(7);
  });

  it('matches the environment exactly, not by substring', () => {
    const deployments = [deployment(`${NAMED}-v2`)];

    expect(selectProductionDeployment(deployments)).toBeNull();
  });

  it('takes the newest when there are several', () => {
    const deployments = [
      deployment(NAMED, { id: 1, created_at: '2026-09-21T08:00:00Z' }),
      deployment(NAMED, { id: 2, created_at: '2026-09-25T13:25:09Z' }),
      deployment(NAMED, { id: 3, created_at: '2026-09-23T10:10:52Z' }),
    ];

    expect(selectProductionDeployment(deployments)?.id).toBe(2);
  });

  /** 27 December: the site deployed as `Production`, and the train went on reading September's record. */
  it('takes a plain `Production` served from the site’s address, over an older named one', () => {
    const deployments = [
      deployment(NAMED, { id: 1, created_at: '2026-09-26T19:06:58Z' }),
      servedFrom('https://design-system-storybook-9l5a0na43-rtkelly13s-projects.vercel.app', { id: 2, created_at: '2026-12-27T20:49:41Z' }),
    ];

    expect(selectProductionDeployment(deployments)?.id).toBe(2);
  });

  it('ignores a plain `Production` served from another project', () => {
    expect(selectProductionDeployment([servedFrom('https://design-system-9l5a0na43-rtkelly13s-projects.vercel.app')])).toBeNull();
  });

  it.each([
    'https://design-system-storybook-docs-9l5a0na43-rtkelly13s-projects.vercel.app',
    'https://design-system-storybook-9l5a0na43-rtkelly13s-projects.vercel.app.example.com',
    'https://design-system-storybook-9l5a0na43-someone-else.vercel.app',
  ])('is not taken in by a longer name or another team: %s', (url) => {
    expect(selectProductionDeployment([servedFrom(url)])).toBeNull();
  });

  it('counts a plain `Production` that has no address yet, so a build in progress holds the train', () => {
    const d = withStatus(deployment('Production'), 'in_progress');

    expect(assessProductionDeployment(selectProductionDeployment([d]), MAIN).pending).toBe(true);
  });

  it('returns null for an empty or unreadable list', () => {
    expect(selectProductionDeployment([])).toBeNull();
    expect(selectProductionDeployment(null)).toBeNull();
  });
});

describe('assessProductionDeployment', () => {
  it('treats a missing deployment as needing one, not as silence', () => {
    const verdict = assessProductionDeployment(null, MAIN);

    expect(verdict).toMatchObject({
      missing: true,
      outdated: true,
      failed: false,
      pending: false,
    });
    expect(verdict.detail).toBe(`${PROJECT}: no production deployment found`);
  });

  it('reports a failed deployment', () => {
    const d = withStatus(deployment(NAMED), 'failure');

    expect(assessProductionDeployment(d, MAIN)).toMatchObject({
      failed: true,
      pending: false,
      missing: false,
    });
    expect(
      assessProductionDeployment(withStatus(d, 'error'), MAIN).failed,
    ).toBe(true);
  });

  it('holds on a deployment in progress', () => {
    const d = withStatus(deployment(NAMED), 'in_progress');

    expect(assessProductionDeployment(d, MAIN)).toMatchObject({
      pending: true,
      failed: false,
    });
  });

  it('holds when the status is missing or could not be read, rather than calling the site well', () => {
    expect(assessProductionDeployment({ ...deployment(NAMED), latestStatus: null }, MAIN)).toMatchObject({ pending: true, outdated: false });
  });

  it('reports a successful deployment of an older commit as outdated', () => {
    const d = withStatus(deployment(NAMED, { sha: OLD }), 'success');

    const verdict = assessProductionDeployment(d, MAIN);
    expect(verdict).toMatchObject({ outdated: true, failed: false, missing: false });
    expect(verdict.detail).toBe(`${PROJECT}: [157cf3d] success`);
  });

  it('reports a successful deployment of main as current', () => {
    const d = withStatus(deployment(NAMED), 'success');

    expect(assessProductionDeployment(d, MAIN)).toMatchObject({
      outdated: false,
      failed: false,
      pending: false,
      missing: false,
    });
  });
});
