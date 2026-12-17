import { rm } from 'node:fs/promises';
import { define } from 'gunshi';
import { buildModelPath } from '../catalog/build-model-path.ts';
import { collectModelFiles } from '../catalog/collect-model-files.ts';
import { getModel } from '../catalog/get-model.ts';
import { readCatalog } from '../catalog/read-catalog.ts';
import type { CLIDependencies } from '../cli-dependencies.ts';
import { CLIError } from '../cli-error.ts';
import { formatBytes } from '../format/format-bytes.ts';
import { readFileSize } from '../host/read-file-size.ts';
import { toWSLPath } from '../windows/to-wsl-path.ts';

export function createRmCommand(dependencies: CLIDependencies) {
  return define({
    name: 'rm',
    description: 'Delete a downloaded model, its vision projector and their checksum sidecars',
    args: {
      id: { type: 'positional', description: 'The model id from models.yaml' },
      yes: { type: 'boolean', description: 'Confirm the deletion' },
    },
    run: async (ctx) => {
      const catalog = await readCatalog(dependencies.catalogPath);

      const model = getModel(catalog, ctx.values.id);

      const sharedPaths = new Set(
        Object.entries(catalog.models)
          .filter(([id]) => id !== ctx.values.id)
          .flatMap(([, other]) => collectModelFiles(catalog.machine, other))
          .map((file) => file.path),
      );

      const files = await Promise.all(
        collectModelFiles(catalog.machine, model)
          .filter((file) => !sharedPaths.has(file.path))
          .map(async (file) => {
            const path = toWSLPath(file.path, dependencies.mountRoot);

            return { windowsPath: file.path, path, size: await readFileSize(path) };
          }),
      );

      const present = files.flatMap((file) =>
        file.size === null ? [] : [{ ...file, size: file.size }],
      );

      if (present.length === 0) {
        dependencies.print(
          `${ctx.values.id} is not on disk at ${buildModelPath(catalog.machine, model)}`,
        );

        return;
      }

      for (const file of present) {
        dependencies.print(`${file.windowsPath} (${formatBytes(file.size)})`);
      }

      if (ctx.values.yes !== true) {
        throw new CLIError(`pass --yes to delete ${ctx.values.id}`);
      }

      for (const file of present) {
        await rm(file.path);
        await rm(`${file.path}.sha256`, { force: true });
      }

      dependencies.print(`deleted ${ctx.values.id}`);
    },
  });
}
