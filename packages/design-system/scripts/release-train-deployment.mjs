/**
 * Which deployment tells the train whether the site is healthy.
 *
 * A pure function with a test, for the same reason as
 * `release-train-checks.mjs`: the train's failure mode is a green run that did
 * nothing, and this was the third way it found to be one.
 *
 * The repository has two Vercel projects, and both post GitHub deployments:
 *
 *   - `Production – design-system`, a different project, which deploys `main`;
 *   - `Production – design-system-storybook`, the project
 *     design-system.ryankelly.dev serves, built from `production`.
 *
 * The train used to read the latest deployment of every environment whose name
 * *contained* `production`, among the last 15 of any kind. On 23 September the
 * storybook project had not deployed for days and its deployments had fallen
 * out of that window behind previews, so the only production deployment left
 * was the other project's build of `main`, reporting success. The train
 * printed that and called the site healthy while it served an old build.
 *
 * So the environment is matched **exactly**, the caller asks the API for it
 * rather than for a window, and "no deployment" is a reason to deploy, never
 * silence.
 *
 * Vercel has used two names for the site: plain `Production` in August 2026 and
 * again in December, and `Production – <project>` between. It appears to add the
 * project only while the repository has more than one connected. Reading one
 * name, the train took a September record for the site's latest and called every
 * build outdated. Both names count, and a plain `Production` has to be served
 * from the site project's own address, so another project still cannot answer.
 */

/** The Vercel project design-system.ryankelly.dev serves. */
export const PROJECT = 'design-system-storybook';

/** An address Vercel gives one of its deployments: `<project>-<hash>-<team>.vercel.app`, whole, so `<project>-docs` is not it. */
const SITE_ADDRESS = new RegExp(`^https://${PROJECT}-[a-z0-9]+-rtkelly13s-projects\\.vercel\\.app/?$`);

/** The names Vercel gives the site's production deployments on GitHub. */
export const PRODUCTION_ENVIRONMENTS = [`Production – ${PROJECT}`, 'Production'];

/**
 * Whether a deployment is the site's. A plain `Production` says nothing about
 * the project, so its address does. One with no address yet counts, because holding a train is safer than missing a
 * build in progress.
 */
export function isSiteDeployment(deployment) {
  if (!PRODUCTION_ENVIRONMENTS.includes(deployment.environment)) return false;
  if (deployment.environment !== 'Production') return true;
  const url = deployment.latestStatus?.environment_url || deployment.latestStatus?.target_url;
  return !url || SITE_ADDRESS.test(url);
}

/**
 * The site's newest production deployment, or `null`.
 *
 * @param deployments  from the repository deployments API, each carrying its
 *                     newest status as `latestStatus`
 */
export function selectProductionDeployment(deployments) {
  const matching = (deployments || []).filter(isSiteDeployment);
  if (matching.length === 0) return null;
  return matching.reduce((newest, d) =>
    Date.parse(d.created_at) > Date.parse(newest.created_at) ? d : newest,
  );
}

/**
 * Reduce the selected deployment to the train's decision inputs.
 *
 * @param deployment  from {@link selectProductionDeployment}, carrying the
 *                    newest status as `latestStatus`; `null` when there is none
 * @param sourceSha   the head of `main`
 */
export function assessProductionDeployment(deployment, sourceSha) {
  if (!deployment) {
    return {
      missing: true,
      failed: false,
      pending: false,
      outdated: true,
      detail: `${PROJECT}: no production deployment found`,
    };
  }

  const state = deployment.latestStatus?.state || 'unknown';
  const sha = deployment.sha || 'unknown';

  return {
    missing: false,
    failed: ['failure', 'error'].includes(state),
    // `unknown` is a status not posted yet or not read. Neither says the site is well, so the train waits.
    pending: ['pending', 'in_progress', 'queued', 'unknown'].includes(state),
    outdated: sha !== sourceSha,
    detail: `${PROJECT}: [${sha.slice(0, 7)}] ${state}`,
  };
}
