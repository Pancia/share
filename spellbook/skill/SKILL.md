---
name: spellbook
description: Use this skill when the user asks you to create, modify, or inspect spellbook.rb command definitions for a project. spellbook is a per-directory command runner for human use — the AI's role is to help author commands, not execute them.
user-invocable: true
disable-model-invocation: false
---

# spellbook — Per-Directory Command Runner

`spellbook` (alias `@`) gives each project directory its own named shell
commands (`start`, `test`, `deploy`, etc.) for human use. Each directory's
commands live in one Ruby file, `spellbook.rb`, kept outside the directory in a
tree keyed by the directory's absolute path.

## Where the file is

Never guess the path. Run `spellbook path` from the project directory: it
prints the file that is used, or the place a new one would be created.

How it is found: the settings file `~/.config/spellbook/config` names
`book_dir` (default `~/.config/spellbook/books`) and, optionally, a second tree
`private_dir` with `private_under`. For `/home/me/projects/app` the file is
`<book_dir>/home/me/projects/app/spellbook.rb`. The first existing match wins:
`book_dir`, then `private_dir`; the logical path (what `cd` shows), then the
physical one. A new file for a directory under `private_under` goes to
`private_dir`, else to `book_dir`.

The user's own instructions may say more about these trees, such as a tree
that must be committed after an edit. Follow them.

## Discovery Commands

| Command | Output |
|---------|--------|
| `spellbook path` | Prints the spellbook.rb file path for the current directory |
| `spellbook describe` | Plain-text list of commands with descriptions (no formatting) |
| `spellbook list` | Space-separated command names |

## File Structure

Every spellbook.rb follows this structure:

```ruby
module SpellBook
  def command_name(opts)
    opts.banner = "Usage: command_name [args]"
    opts.info = "One-line description of what this does"
    lambda { |*args|
      Cast.incant :bash, %{
        actual shell command here #{args.shelljoin}
      }
    }
  end
end

trap "SIGINT" do
  exit 130
end
```

A new file starts from a built-in template, or from `<book_dir>/template.rb`
when that file exists.

## A spellbook is a thin layer

A spellbook is a set of shortcuts for the operator, with help.
Each spell calls a script or tool that already exists. Logic goes in a script,
not in spellbook.rb:

- in the project's repo when the project needs it (for example `dev/` or `scripts/`);
- in a script file next to spellbook.rb, in the same folder, when it is private
  or the repo is not the operator's (a client repo).

spellbook.rb holds only the operator's own choices: paths, flags, which app
opens a result, and the order of calls. A few lines of Ruby to check or
reshape arguments are fine. A loop, a file write, a network call or a prompt
is a script.

spellbook has no dry run of its own: only the script knows what it would do.
A risky script gets its own dry-run or check flag, and the operator passes it
after the spell name (`spellbook deploy --dry-run`). To see what a spell runs,
use `spellbook show NAME`.

## Conventions

- Every function goes inside `module SpellBook` / `end`
- `opts.banner` = usage string, `opts.info` = one-line description — both required
- Body returns a `lambda` that receives `*args` (remaining CLI arguments)
- Use `Cast.incant :bash, %{ ... }` for bash commands, `Cast.incant :fish, %{ ... }` for fish commands.
  Always name the shell: there is no default. Keep the comma and no parentheses:
  `Cast.incant(:bash) %{ ... }` is a Ruby syntax error.
- `Cast.incant` prints the command (highlighted when `bat` is installed) before running it
- `EXE.bash`, `EXE.fish`, `Cast.bash` and `Cast.fish` are gone (December 2026); a
  spellbook that still uses one fails with `uninitialized constant EXE` or
  `undefined method`. Rewrite it as `Cast.incant :bash, %{ … }`
- Pass `{silent: true}` to suppress the preview: `Cast.incant :bash, %{ ... }, {silent: true}`
- `Cast.invoke "prog", "arg", *args, chdir: "~/projects/app"` runs one program with
  its arguments as a list, without a shell, so no quoting is needed. It has the
  same preview and exit status. `exit: false` returns the status, so the
  lambda can go on.
- Never call `system`, `exec`, `spawn`, backticks, `IO.popen` or `Open3` in a
  lambda: they skip the preview and the exit status. Use `Cast.invoke`.
- A flag after the spell name that the spell does not define with `opts.on`
  reaches the lambda as a plain argument, with everything after it. Flags
  before the spell name are spellbook's own (`-h`). `--` after the spell name
  passes on even `-h` and the spell's own flags.
- The `trap "SIGINT"` block at the end of the file handles Ctrl-C (required)
- Function names use snake_case — they become the subcommand names
- To forward CLI args through to the shell command: `#{args.shelljoin}`. Never
  `#{args.join " "}`: the command string goes through a shell again, so an
  argument such as `-k "a or b"` is split into separate words. spellbook
  already requires `shellwords`, and the escaped form parses the same in bash and fish.
- Name the primary entry point `main` or `start` (the `@@` shell shortcut runs whichever exists)

## Creating a New spellbook.rb

Run `spellbook init` from the project directory. It creates the file from the
template and prints its path. `spellbook init deploy` also scaffolds a
`deploy` function.

Then use the Read tool to read the file and the Edit tool to change it.

Do NOT use `spellbook edit` — it opens `$EDITOR`, which is not useful in an AI context.

## Modifying Existing Commands

1. Run `spellbook path` to get the file path
2. Use the Read tool to read the file
3. Use the Edit tool to modify functions

## Example

A small app with a dev server, tests and a release build:

```ruby
module SpellBook
  def start(opts)
    opts.banner = "Usage: start [args...]"
    opts.info = "Run the dev server on port 8555"
    lambda { |*args|
      Cast.incant :bash, %{
        npm run dev -- --port 8555 #{args.shelljoin}
      }
    }
  end
  def test(opts)
    opts.banner = "Usage: test [pattern]"
    opts.info = "Run the test suite, optionally only matching tests"
    lambda { |*args|
      Cast.incant :bash, %{
        npm test -- #{args.shelljoin}
      }
    }
  end
  def release(opts)
    opts.banner = "Usage: release"
    opts.info = "Build and tag a release"
    lambda { |*args|
      Cast.incant :bash, %{
        npm run build && git tag "v$(node -p 'require("./package.json").version')"
      }
    }
  end
end

trap "SIGINT" do
  exit 130
end
```
