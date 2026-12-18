import { define } from 'gunshi';
import { z } from 'zod';
import { getModel } from '../catalog/get-model.ts';
import { readCatalog } from '../catalog/read-catalog.ts';
import type { CLIDependencies } from '../cli-dependencies.ts';
import { CLIError } from '../cli-error.ts';
import { buildAgentLabel } from '../profile/build-agent-label.ts';
import { buildATCAgent } from '../profile/build-atc-agent.ts';
import { buildBackupPath } from '../profile/build-backup-path.ts';
import { isProfileAgent } from '../profile/is-profile-agent.ts';
import { readATCConfig } from '../profile/read-atc-config.ts';
import { writeATCConfig } from '../profile/write-atc-config.ts';

const agentNamePattern = /^[a-z0-9][a-z0-9.-]*$/u;
const restartNotice = 'restart the atc daemon to load it';
const settingsSchema = z.looseObject({ settings: z.record(z.string(), z.unknown()) });

export function createProfileCommand(dependencies: CLIDependencies) {
  return define({
    name: 'profile',
    description: 'Add an atc agent that runs Claude Code against a catalog model through the proxy',
    args: {
      id: { type: 'positional', required: false, description: 'The model id from models.yaml' },
      name: {
        type: 'string',
        description: 'The agent name, local-<id> by default, or local-<id>-naked with --naked',
      },
      naked: {
        type: 'boolean',
        description: 'Run claude-bare with an empty system prompt, and label the agent (Naked)',
      },
      force: { type: 'boolean', description: 'Overwrite an agent of the same name' },
      rm: { type: 'string', description: 'Remove the agent of this name that a profile wrote' },
    },
    run: async (ctx) => {
      const catalog = await readCatalog(dependencies.catalogPath);
      const config = await readATCConfig(dependencies.atcConfigPath);

      if (ctx.values.rm !== undefined) {
        const name = ctx.values.rm;

        if (!isProfileAgent(config.agents[name])) {
          throw new CLIError(`agent "${name}" is not one that llm profile wrote`);
        }

        const { [name]: _removed, ...agents } = config.agents;

        const backupPath = buildBackupPath(
          dependencies.atcConfigPath,
          new Date(dependencies.clock.now()),
          `profile-rm-${name}`,
        );

        await writeATCConfig(dependencies.atcConfigPath, backupPath, { ...config, agents });

        dependencies.print(`removed agent ${name} (backup ${backupPath})\n${restartNotice}`);

        return;
      }

      const modelID = ctx.values.id;

      if (modelID === undefined) {
        throw new CLIError('name a model id, or pass --rm <name>');
      }

      const model = getModel(catalog, modelID);
      const naked = ctx.values.naked === true;
      const name = ctx.values.name ?? (naked ? `local-${modelID}-naked` : `local-${modelID}`);

      if (!agentNamePattern.test(name)) {
        throw new CLIError(
          `"${name}" is not an agent name: use lowercase letters, digits, . and -`,
        );
      }

      if (Object.hasOwn(config.agents, name) && ctx.values.force !== true) {
        throw new CLIError(`agent "${name}" exists; pass --force to overwrite it`);
      }

      const proxyURL = `http://127.0.0.1:${catalog.machine.proxy.port}`;
      const templateName = naked ? 'abliteration-bare' : 'abliteration';
      const template = settingsSchema.safeParse(config.agents[templateName]);
      const label = buildAgentLabel({ modelID, model, naked });

      const agent = buildATCAgent({
        modelID,
        label,
        model,
        proxyURL,
        naked,
        homeDir: dependencies.homeDir,
        settings: template.success ? template.data.settings : undefined,
      });

      const backupPath = buildBackupPath(
        dependencies.atcConfigPath,
        new Date(dependencies.clock.now()),
        `profile-${modelID}`,
      );

      await writeATCConfig(dependencies.atcConfigPath, backupPath, {
        ...config,
        agents: { ...config.agents, [name]: agent },
      });

      dependencies.print(`wrote agent ${name} (backup ${backupPath})\n${restartNotice}`);
    },
  });
}
