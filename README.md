# lgtmx

Looks good to me. `lgtmx` auto-formats and auto-lints your JS/TS/CSS/HTML, then commits and pushes straight to `main`.

Under the hood it uses [oxlint](https://oxc.rs/docs/guide/usage/linter) (with its standard default rule set and `--fix`) and [oxfmt](https://oxc.rs/docs/guide/usage/formatter), both from the Oxc project — fast, zero-config, and covering `.js`, `.ts`, `.jsx`, `.tsx`, `.css`, and `.html`.

## Usage

```sh
npx lgtmx
```

That's it. In order, it:

1. Formats the current directory with `oxfmt` (respects `.gitignore`, skips `node_modules`).
2. Lints with `oxlint --fix`, applying safe autofixes.
3. If lint errors remain, it stops — nothing is committed.
4. Otherwise: `git add -A`, commit, and push the commit directly to `main` on your remote.

## Options

```
lgtmx [path] [options]

  -m, --message <msg>  Commit message (default: "lgtmx: lint & format")
  --no-commit          Lint and format only; skip git entirely
  --no-push            Commit but do not push
  --force              Commit and push even if lint errors remain
  -h, --help           Show help
  -V, --version        Show version
```

## Configuration

None required. If a `.oxlintrc.json` or `.oxfmtrc.json` exists in your project, the underlying tools pick it up automatically.

## Warning

This pushes **directly to `main`** by design. Don't point it at a repo where that would ruin someone's day.
