#!/usr/bin/env bash
# Makes a copy of workerd that runs on NixOS, in .cache/workerd/workerd.
set -euo pipefail
cd "$(dirname "$0")/.."
source_binary=$(ls node_modules/.pnpm/@cloudflare+workerd-linux-64@*/node_modules/@cloudflare/workerd-linux-64/bin/workerd | tail -1)
mkdir -p .cache/workerd
cp "$source_binary" .cache/workerd/workerd
chmod u+w .cache/workerd/workerd
interpreter=$(cat "$(nix eval --raw nixpkgs#stdenv.cc)/nix-support/dynamic-linker")
nix shell nixpkgs#patchelf -c patchelf --set-interpreter "$interpreter" .cache/workerd/workerd
.cache/workerd/workerd --version
