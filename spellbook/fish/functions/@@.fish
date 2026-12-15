function @@
    set -l available (string split ' ' -- (spellbook list 2>/dev/null))

    if contains main $available
        spellbook main $argv
    else if contains start $available
        spellbook start $argv
    else
        echo "@@: no 'main' or 'start' command found" >&2
        spellbook --help
        return 1
    end
end
