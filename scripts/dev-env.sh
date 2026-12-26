# NixOS cannot run the prebuilt workerd binary. Use the patched copy that
# scripts/patch-workerd.sh makes, when it exists.
PATCHED_WORKERD="$(dirname "${BASH_SOURCE[0]:-$0}")/../.cache/workerd/workerd"
if [ -x "$PATCHED_WORKERD" ]; then
	export MINIFLARE_WORKERD_PATH="$(realpath "$PATCHED_WORKERD")"
fi
