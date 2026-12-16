require "optparse"

class OptionParser
  def info
    @info
  end
  def info=(str)
    @info = str
    top.append(">>> "+str, nil, nil)
    top.append("", nil, nil)
  end
end

def parse_method(cmds, m)
  action = nil
  o = OptionParser.new { |opts| action = cmds.send(m, opts) }
  [m.to_s, {action: action, opts: o}]
end

$options = {}

class CLI
  # dry_run: false leaves out the global -n / --dry-run flag; verbose: false
  # leaves out -v / --verbose.
  # pass_unknown_flags: true hands a flag the command does not define, and
  # everything after it, to the command as plain arguments, instead of failing.
  # -h / --help after the command still print its help.
  def self.parse!(cmds, dry_run: true, verbose: true, pass_unknown_flags: false)
    @program_name = File.basename $PROGRAM_NAME
    cmd_to_opts = (cmds.methods - Object.methods)
      .filter {|m| not m.to_s.start_with? "_" and m}
      .map {|m| parse_method cmds, m}
      .filter {|_,i| i}
      .sort.to_h
    @global_opts = OptionParser.new do |opts|
      opts.banner = "Usage: #{@program_name} [OPTS] COMMAND [ARGS]"
      opts.on("-h", "--help", "Print this help document") do
        puts opts if not $options[:helped]
        $options[:helped] = true
      end
      $options[:verbose] = false
      if verbose
        opts.on("-v", "--verbose", "Print more, for debugging") do
          $options[:verbose] = true
        end
      end
      $options[:dry_run] = false
      if dry_run
        opts.on("-n", "--dry-run", "Dry Run / Simulation, prints commands instead of executing.") do
          $options[:dry_run] = true
        end
      end
      opts.separator ""
      opts.separator "COMMANDs:"
      # Only the first line of each command's info, so a long multi-line info
      # (with per-flag docs) stays readable here. `CMD --help` shows the rest.
      width = cmd_to_opts.keys.map(&:length).max.to_i
      opts.separator cmd_to_opts
        .map {|m,i| "    %-#{width}s  %s" % [m, (i[:opts].info || "").lines.first.to_s.strip] }
        .join "\n"
      opts.separator ""
      opts.separator "Run `#{@program_name} COMMAND --help` for a command's own flags."
      opts.separator ""
      opts.on("--fish-completions", "Print fish shell completions") do
        # Subcommand names with descriptions
        cmd_to_opts.each do |name, info|
          desc = (info[:opts].info || "").gsub("'", "\\\\'")
          puts "complete -c #{@program_name} -f -n '__fish_use_subcommand' -a '#{name}' -d '#{desc}'"
        end
        # Per-subcommand flags
        cmd_to_opts.each do |name, info|
          info[:opts].top.list.each do |sw|
            next unless sw.is_a?(OptionParser::Switch)
            desc = (sw.desc.join(" ") rescue "").gsub("'", "\\\\'")
            short = sw.short&.first&.sub(/^-/, "")
            long = sw.long&.first&.sub(/^--/, "")
            needs_arg = sw.is_a?(OptionParser::Switch::RequiredArgument)
            parts = ["complete -c #{@program_name} -n '__fish_seen_subcommand_from #{name}'"]
            parts << "-s '#{short}'" if short
            parts << "-l '#{long}'" if long
            parts << "-r" if needs_arg
            parts << "-d '#{desc}'" unless desc.empty?
            puts parts.join(" ")
          end
        end
        $options[:helped] = true
      end
      opts.separator ""
      yield opts if block_given?
    end

    # OptionParser would answer -v and --version itself ("version unknown");
    # these tools have no version, so -v is a tool's own flag or an error.
    @global_opts.base.short.delete("v")
    @global_opts.base.long.delete("version")
    begin
      @global_opts.order!
    rescue OptionParser::ParseError => e
      # A message, not a Ruby stack trace; nothing has run yet.
      STDERR.puts "#{@program_name}: #{e.message}"
      exit 2
    end
    if not $options[:helped]
      # cmd_to_opts, not respond_to?: a "_" helper is a method but no command.
      if ARGV[0] and cmd_to_opts.key? ARGV[0]
        command = ARGV.shift
        $options[:command] = command   # spellbook's preview header names it
        parser = cmd_to_opts[command][:opts]
        if pass_unknown_flags
          # OptionParser would answer -v and --version itself ("version
          # unknown") and exit; here they belong to the command.
          parser.base.short.delete("v")
          parser.base.long.delete("version")
        end
        begin
          parser.order! ARGV
        rescue OptionParser::InvalidOption, OptionParser::AmbiguousOption => e
          if pass_unknown_flags
            ARGV.unshift(*e.args)   # order! already took it off; it is the command's
          else
            STDERR.puts "#{@program_name} #{command}: #{e.message}"
            exit 2
          end
        rescue OptionParser::ParseError => e
          STDERR.puts "#{@program_name} #{command}: #{e.message}"
          exit 2
        end
        cmd_to_opts[command][:action].call(*ARGV)
      else
        puts @global_opts
        exit 1
      end
    end
  end
end
