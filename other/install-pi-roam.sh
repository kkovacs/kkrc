#!/bin/sh
# Pi Roam, the kkrc way: latest stable build into ~/.pi-roam, command ~/.local/bin/pi-roam.
# Everything it needs (its patched node, pi-env) comes along; nothing lands outside
# ~/.pi-roam and ~/.local/bin. Writes the server's models.json: providers opencode-go,
# mistral, openrouter and radius, their keys read from the starting environment at
# request time. Re-run to upgrade: everything is replaced in place (XXX: a running
# server keeps its old files until restarted). Linux, x64/arm64.
set -eu

BASE=${PI_ROAM_DL_BASE:-https://dl.earendil.com/pi-roam/stable}
ROOT="$HOME/.pi-roam"
BIN="$HOME/.local/bin/pi-roam"

die() { echo "install-pi-roam: $*" >&2; exit 1; }
case "$(uname -m)" in
  x86_64|amd64) system=linux-x64 ;;
  aarch64|arm64) system=linux-arm64 ;;
esac

# The wrapper. New file + mv, so an existing link (the official installer's, say) is
# replaced, never written through.
mkdir -p "${BIN%/*}"
cat >"$BIN.new" <<'EOF'
#!/bin/sh
# kkrc pi-roam wrapper: Pi Roam's data and config stay inside ~/.pi-roam.
XDG_DATA_HOME="$HOME/.pi-roam/data" XDG_CONFIG_HOME="$HOME/.pi-roam/config"
XDG_STATE_HOME="$HOME/.pi-roam/state" XDG_CACHE_HOME="$HOME/.pi-roam/cache"
export XDG_DATA_HOME XDG_CONFIG_HOME XDG_STATE_HOME XDG_CACHE_HOME
exec "$HOME/.pi-roam/build/bin/pi-roam" "$@"
EOF
chmod 755 "$BIN.new" && mv -f "$BIN.new" "$BIN"

# Providers whose keys come from the environment that starts the server (!printenv is
# evaluated at request time; no key is ever stored or written).
mkdir -p "$ROOT/config/pi/server/default"
cat >"$ROOT/config/pi/server/default/models.json" <<'EOF'
{
	"providers": {
		"opencode-go": { "apiKey": "!printenv OPENCODE_API_KEY" },
		"mistral": { "apiKey": "!printenv MISTRAL_API_KEY" },
		"openrouter": { "apiKey": "!printenv OPENROUTER_API_KEY" },
		"radius": { "apiKey": "!printenv RADIUS_API_KEY" }
	}
}
EOF

manifest=$(curl -fsSL "$BASE/manifest.json") || die "could not download the manifest"
build_file=$(printf '%s' "$manifest" | jq -r '.pieces["pi-roam"].file')
node_file=$(printf '%s' "$manifest" | jq -r ".pieces.node[\"$system\"].file")
pi_env_file=$(printf '%s' "$manifest" | jq -r ".pieces.piEnv[\"$system\"].file")
build=$(printf '%s' "$manifest" | jq -r .build)

trap 'rm -rf "$ROOT/build.new" "$ROOT/pi-env.new" "$ROOT/node.new"' EXIT
mkdir -p "$ROOT/build.new" "$ROOT/pi-env.new" "$ROOT/node.new"
curl -fL "$BASE/files/$build_file" | tar -xz -C "$ROOT/build.new" || die "could not download $build_file"
curl -fL "$BASE/files/$node_file" | tar -xz -C "$ROOT/node.new" || die "could not download $node_file"
curl -fL "$BASE/files/$pi_env_file" | tar -xz -C "$ROOT/pi-env.new" || die "could not download $pi_env_file"

# The launcher and esbuild resolve through build/node and build/pi-env.
ln -s ../node "$ROOT/build.new/node"
ln -s ../pi-env "$ROOT/build.new/pi-env"

rm -rf "$ROOT/pi-env" && mv "$ROOT/pi-env.new" "$ROOT/pi-env"
rm -rf "$ROOT/node" && mv "$ROOT/node.new" "$ROOT/node"
rm -rf "$ROOT/build" && mv "$ROOT/build.new" "$ROOT/build"

echo "Pi Roam $build installed in $ROOT (upgrade: re-run this; restart pi-roam to use it)."
