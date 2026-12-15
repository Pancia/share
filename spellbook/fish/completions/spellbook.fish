# Completions for spellbook. SPELLBOOK_LABELED=1 skips the proc-label
# re-run, which only names the process and would slow each completion.

# Subcommands: the built-in ones and this folder's commands
function __spellbook_subcommands
    SPELLBOOK_LABELED=1 spellbook --zsh-completions 2>/dev/null | string match -r '1:cmd:\(([^)]+)\)' | string replace '1:cmd:(' '' | string replace ')' '' | string split ' '
end

# Function names in this folder's spellbook.rb (spellbook itself finds the file)
function __spellbook_functions
    set -l book_file (SPELLBOOK_LABELED=1 spellbook path 2>/dev/null)
    test -f "$book_file"; or return
    grep -oE 'def [a-z_][a-z0-9_]*' "$book_file" 2>/dev/null | string replace 'def ' ''
end

# Complete subcommands
complete -c spellbook -f -n '__fish_use_subcommand' -a '(__spellbook_subcommands)'

# Complete function names for edit and show
complete -c spellbook -f -n '__fish_seen_subcommand_from edit show' -a '(__spellbook_functions)' -d 'existing function'

# Complete options
complete -c spellbook -s h -l help -d 'Print help document'
complete -c spellbook -s v -l verbose -d 'Print more, for debugging'
complete -c spellbook -s n -l dry-run -d 'Dry run / simulation'
