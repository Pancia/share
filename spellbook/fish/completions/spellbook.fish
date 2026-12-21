# Completions for spellbook. SPELLBOOK_LABELED=1 skips the proc-label
# re-run, which only names the process and would slow each completion.

# Folder spells with descriptions from `spellbook describe`
function __spellbook_commands
    SPELLBOOK_LABELED=1 spellbook describe 2>/dev/null | while read -l line
        set -l m (string match -r '^\s+([A-Za-z][A-Za-z0-9_]*):\s*(.*)$' -- $line)
        if test (count $m) -ge 3
            printf '%s\t%s\n' $m[2] $m[3]
        end
    end
end

# Built-in subcommands
complete -c spellbook -f -n '__fish_use_subcommand' -a describe -d 'List commands with descriptions'
complete -c spellbook -f -n '__fish_use_subcommand' -a edit -d 'Edit spellbook.rb (or scaffold a command)'
complete -c spellbook -f -n '__fish_use_subcommand' -a init -d 'Create spellbook.rb from template'
complete -c spellbook -f -n '__fish_use_subcommand' -a list -d 'List commands in this folder'
complete -c spellbook -f -n '__fish_use_subcommand' -a path -d 'Print spellbook.rb path for this folder'
complete -c spellbook -f -n '__fish_use_subcommand' -a show -d 'Show spellbook.rb or one command'
complete -c spellbook -f -n '__fish_use_subcommand' -a trash -d 'Move this folder\'s spellbook.rb to Trash'

# Folder spells (with descriptions)
complete -c spellbook -f -n '__fish_use_subcommand' -a '(__spellbook_commands)'

# Complete command names for edit and show (with descriptions)
complete -c spellbook -f -n '__fish_seen_subcommand_from edit show' -a '(__spellbook_commands)'

# Complete options
complete -c spellbook -s h -l help -d 'Print help document'
