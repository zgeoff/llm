# atc agents

`llm profile <id>` adds an atc agent that runs Claude Code against a catalog model through the
proxy. It backs up `~/.config/atc/config.json` first, refuses to overwrite an agent without
`--force`, and never restarts atc. `--rm <name>` removes an agent that a profile wrote, and
`llm profile --help` lists every flag.

1. Add the agent, and a naked one beside it if you want both:

   ```sh
   llm profile qwen4-35b-a3b-heretic
   llm profile qwen4-35b-a3b-heretic --naked
   ```

2. Restart the atc daemon, so it loads the agents.

Run the proxy and llama-swap before you use an agent, because it sends its requests to the proxy.
For `llm proxy` and `llm up`, see the [README quick start](../../README.md#quick-start).

## Normal and naked agents

A normal agent runs Claude Code with its own system prompt, is named `local-<id>`, and copies the
`settings` of your `abliteration` agent. Pass `--naked` for an agent that runs `claude-bare` with an
empty system prompt and no Explore or Plan subagents. A naked agent is named `local-<id>-naked` and
copies the `settings` of your `abliteration-bare` agent. `--name` sets another name.

The label is the model's `name` in the catalog, or the model id when it has none. A naked agent adds
` (Naked)`, as in `Qwen4 35B Heretic (Naked)`.
