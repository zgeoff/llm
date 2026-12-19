import { z } from 'zod';
import { isFirstSplitPart } from './collect-split-file-paths.ts';

const windowsPathPattern = /^[A-Za-z]:\\.*[^\\]$/u;
const kebabCasePattern = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const hostPortPattern = /^[^\s:]+:\d{1,5}$/u;
const repoPattern = /^(?!\.{1,2}\/)[\w.-]+\/(?!\.{1,2}$)[\w.-]+$/u;
const fileNamePattern = /^(?!\.{1,2}$)[^\\/]+$/u;

const windowsPathSchema = z
  .string()
  .regex(windowsPathPattern, String.raw`must be an absolute Windows path such as D:\models`);

const fileNameSchema = z.string().regex(fileNamePattern, 'must be a file name with no folder');

const repoFilePathSchema = z
  .string()
  .refine(
    (path) => path.split('/').every((segment) => fileNamePattern.test(segment)),
    'must be a file path inside the repo, with / between folders',
  )
  .refine(isFirstSplitPart, 'must name the first part of a split GGUF, -00001-of-');

const samplersSchema = z.strictObject({
  temperature: z.number().min(0).optional(),
  top_p: z.number().min(0).max(1).optional(),
  top_k: z.number().int().min(0).optional(),
  min_p: z.number().min(0).max(1).optional(),
  presence_penalty: z.number().optional(),
  repeat_penalty: z.number().min(0).optional(),
});

const machineSchema = z.strictObject({
  modelsDir: windowsPathSchema,
  binDir: windowsPathSchema,
  rocmLibDir: windowsPathSchema,
  devices: z.strictObject({
    vulkan: z.string().min(1),
    rocm: z.string().min(1),
  }),
  llamaSwap: z.strictObject({
    listen: z.string().regex(hostPortPattern, 'must be host:port'),
    configPath: windowsPathSchema,
    logPath: windowsPathSchema,
    startPort: z.number().int().min(1).max(65_535),
    globalTTL: z.number().int().min(0),
  }),
  proxy: z.strictObject({
    port: z.number().int().min(1).max(65_535),
  }),
  strataDir: windowsPathSchema.optional(),
});

const modelSchema = z.strictObject({
  name: z.string().min(1).optional(),
  repo: z.string().regex(repoPattern, 'must be a Hugging Face repo such as owner/name'),
  file: repoFilePathSchema,
  upstream: z
    .string()
    .regex(repoPattern, 'must be a Hugging Face repo such as owner/name')
    .optional(),
  tags: z.array(z.string().min(1)),
  backend: z.enum(['vulkan', 'rocm']),
  ctx: z.number().int().positive(),
  nCpuMoe: z.number().int().min(0).optional(),
  kvCache: z.enum(['f16', 'q8_0']),
  mmproj: fileNameSchema.optional(),
  chatTemplateFile: windowsPathSchema.optional(),
  samplers: samplersSchema.optional(),
  extraArgs: z.array(z.string()).optional(),
  ttl: z.number().int().min(0).optional(),
  strataConfig: windowsPathSchema.optional(),
});

const groupNameSchema = z.string().regex(kebabCasePattern, 'a group name must be kebab-case');
const groupMembersSchema = z.array(z.string()).min(2, 'a group needs at least two models');

export const catalogSchema = z
  .strictObject({
    machine: machineSchema,
    models: z.record(
      z
        .string()
        .regex(
          kebabCasePattern,
          'a model id must be kebab-case, with dots allowed inside a segment such as qwen3.6-35b-a3b',
        ),
      modelSchema,
    ),
    groups: z.record(groupNameSchema, groupMembersSchema).optional(),
  })
  .superRefine((catalog, ctx) => {
    const grouped = new Set<string>();

    for (const [name, members] of Object.entries(catalog.groups ?? {})) {
      for (const [index, id] of members.entries()) {
        if (!Object.hasOwn(catalog.models, id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['groups', name, index],
            message: `${id} is not a model in the catalog`,
          });
        }

        if (grouped.has(id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['groups', name, index],
            message: `${id} is already in a group, and a model can be in only one`,
          });
        }

        grouped.add(id);
      }
    }
  })
  .superRefine((catalog, ctx) => {
    if (catalog.machine.strataDir !== undefined) {
      return;
    }

    for (const [id, model] of Object.entries(catalog.models)) {
      if (model.strataConfig !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['models', id, 'strataConfig'],
          message: 'a model with strataConfig needs machine.strataDir, the Strata Terminal folder',
        });
      }
    }
  });
