# An example spellbook.rb. Copy it to the place `spellbook path` prints for
# your project folder, then change the commands.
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
