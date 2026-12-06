# dhev.dev over SSH

The site as a terminal app.

```
ssh ssh.dhev.dev
```

It is the web page in a terminal: the same content from `data/*.json`, in the same order, drawn to the same [DESIGN.md](../DESIGN.md). One page scrolls from the hero through About, Work, Education, Notable, Stack and Contact, with an index of the sections beside it, or across the top on a screen under 96 columns.

## Run it

```bash
cd ssh
go run .
```

Then, in another terminal:

```bash
ssh localhost -p 2222
```

| Variable | Default | What it sets |
|---|---|---|
| `PORT` | `2222` | The port the server listens on. |
| `DATA_PATH` | `../data` | The folder that holds the JSON files. |
| `SSH_HOST_KEY_PATH` | `.ssh/id_ed25519` | The host key. It is made on first run. |

## Keys

| Key | What it does |
|---|---|
| `j` `k` `↓` `↑` | Scroll a line |
| `space` `b` | Scroll a screen |
| `d` `u` | Scroll half a screen |
| `g` `G` | Top, end |
| `tab` `shift+tab` | Next, previous section |
| `1` to `6` | Go to a section |
| `?` | Show the keys |
| `q` `ctrl+c` | Quit |

The app does not capture the mouse, so text selects and links open the way they do anywhere else in the terminal.

## How it is built

[Wish](https://github.com/charmbracelet/wish) serves SSH, [Bubble Tea](https://github.com/charmbracelet/bubbletea) runs the app and [Lip Gloss](https://github.com/charmbracelet/lipgloss) styles it.

- `main.go` starts the server and gives each session its own app.
- `internal/data` loads `data/*.json`.
- `internal/dates` reads the dates in that data, and `internal/career` lays the history out on a time axis with the same arithmetic as `src/lib/career.ts`.
- `internal/theme` holds the palette and what each colour is for.
- `internal/tui/views` draws the hero, the sections, the index and the help as lines of text. `internal/tui` scrolls them and handles the keys.

The page colour is painted behind every row, so the palette keeps its contrast whatever colours the visitor's terminal is set to. A terminal with 24-bit colour gets the page's own colours. One with 256 or 16 colours gets the stand-ins chosen in `internal/theme`. One with none gets plain text, and nothing depends on colour alone to be understood.

## Test

```bash
cd ssh
go vet ./...
go test ./...
```

The tests draw the app at screen sizes from 1x1 to 200x60, with and without colour, and check that every row fits the screen.

## Deploy

A push to `main` that touches `ssh/` or `data/` builds the binary for Linux and copies it and `data/*.json` to the server (`.github/workflows/deploy-ssh.yml`).
