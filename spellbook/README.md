# spellbook

Named shell commands for each folder. In a project you type `spellbook start`,
`spellbook test` or `spellbook deploy`, or just `@ start`. Each folder's
commands are short Ruby methods in one file, `spellbook.rb`.

That file is not kept in the project. It is kept in a separate tree, keyed by
the folder's absolute path, so your own commands never end up in a shared
repository and work in any folder, even one that is not yours.

```
$ cd ~/projects/app
$ spellbook describe
spellbook: app (3 commands)

  release: Build and tag a release
  start: Run the dev server on port 8555
  test: Run the test suite, optionally only matching tests
$ @ test login
```

Before it runs a command, spellbook prints it, so you always see what runs.

## Install

You need Ruby (the one macOS ships works). Keep the folder layout: `bin/spellbook`
loads `../lib/ruby/cli.rb`.

1. Put this folder somewhere, for example `~/opt/spellbook`, and add its `bin`
   to your PATH.
2. Optional, for fish: copy `fish/functions/*.fish` to
   `~/.config/fish/functions/` and `fish/completions/spellbook.fish` to
   `~/.config/fish/completions/`.
3. Optional, for Claude Code: copy `skill/` to `~/.claude/skills/spellbook/`, so
   Claude knows how to write spellbooks for you.

## Your first spellbook

```
cd ~/projects/app
spellbook init        # creates the file and prints its path
spellbook edit start  # opens it in $EDITOR with a `start` command to fill in
```

`example.rb` shows a small spellbook with three commands. Each command is a
method inside `module SpellBook`:

```ruby
def start(opts)
  opts.banner = "Usage: start [args...]"
  opts.info = "Run the dev server on port 8555"
  lambda { |*args|
    Cast.incant :bash, %{
      npm run dev -- --port 8555 #{args.shelljoin}
    }
  }
end
```

- `opts.info` is the line `spellbook describe` and `--help` show.
- `Cast.incant :bash, %{ … }` runs the text in bash; `Cast.incant :fish, %{ … }`
  runs it in fish. The shell is always named; there is no default.
- `Cast.invoke "prog", "arg", *args, chdir: "~/app"` runs one program with a list
  of arguments and no shell, so nothing needs quoting. Add `exit: false` to go
  on after it; it then returns the exit status.
- `#{args.shelljoin}` passes on the words you type after the command, safely
  quoted.
- Add `, {silent: true}` after the `%{ … }` to skip the printout.

## Commands

| Command | What it does |
|---|---|
| `spellbook <name> [args]` | runs that command of this folder |
| `spellbook list` | the command names, on one line |
| `spellbook describe` | each command with its one-line description |
| `spellbook path` | the file for this folder (or where a new one would go) |
| `spellbook init [name]` | creates the file from the template, optionally with a command |
| `spellbook edit [name]` | opens the file in `$EDITOR`, adding the command if it is new |
| `spellbook show [name]` | prints the file, or one command's code |
| `spellbook trash` | moves this folder's file to the Trash |

Flags before the command name are spellbook's own (`-h`). A flag after
the command name goes to the command, unless the command defines it with
`opts.on`: `spellbook deploy --dry-run` hands `--dry-run` to the deploy script.
spellbook has no dry run of its own, because only the script knows what it
would do; `spellbook show <name>` shows what a command runs.

The fish shortcuts: `@` is `spellbook`; `@@` runs `main`, or else `start`;
`@e` is `spellbook edit`; `@?` is `spellbook describe`.

## Settings

All settings are optional. They live in `~/.config/spellbook/config`
(`$XDG_CONFIG_HOME/spellbook/config` if you set that; `SPELLBOOK_CONFIG` names
another file). Each line is `key = value`; a line that starts with `#` is a
comment.

```
# where spellbooks live (this is the default)
book_dir = ~/.config/spellbook/books

# optional: a second tree for some folders, for example work projects whose
# commands you keep in a private repository
private_dir = ~/work-notes/spellbooks
private_under = ~/projects/work
```

- For the folder `/home/me/projects/app`, the file is
  `<book_dir>/home/me/projects/app/spellbook.rb`.
- spellbook looks in `book_dir`, then in `private_dir`. It tries the path as
  `cd` shows it first, then the real path behind any symlink.
- A new spellbook for a folder under `private_under` goes to `private_dir`.
  spellbook refuses to create it when `private_dir` does not exist, so a
  missing disk or repository is not silently replaced by an empty folder.
- To change the template for new files, put your own `template.rb` in
  `book_dir`.

## Optional helpers

spellbook works without any of these. Each one adds a little when it is on
your PATH.

- **bat**: the printout of each command, and `spellbook show`, are
  syntax-highlighted. Without it they print as plain text.
- **proc-label** (in `bin/`, with the Python module `setproctitle`): the
  process is named `spellbook:<command> [<folder>]` in Activity Monitor and
  `ps`. Without the module, proc-label prints a note and runs the command
  anyway. Without proc-label or Python 3, the process is plain `ruby`. A Mac
  whose `python3` only offers to install the developer tools counts as having
  no Python.
- **trash**: `spellbook trash` needs a `trash` command. macOS 15 and later
  ship one. Without it, spellbook says so and deletes nothing.
- **fish**: only for commands written with `Cast.incant :fish`.
