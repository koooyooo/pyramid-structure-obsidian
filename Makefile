# Usage:
#   make install VAULT="/path/to/vault"   # build and copy the plugin into the vault
#   make link    VAULT="/path/to/vault"   # symlink the repo instead (for development with `npm run dev`)
#   make uninstall VAULT="/path/to/vault"
#
# VAULT may contain spaces (e.g. iCloud vaults); always quote it. A leading ~ is expanded to $HOME.

PLUGIN_ID  := pyramid-structure
VAULT      ?= ~/obsidian/default
# Expand a leading ~ ourselves: the shell does not expand it inside quotes (or after = in zsh).
VAULT_DIR  := $(shell printf '%s' '$(VAULT)' | sed -e "s|^~/|$$HOME/|" -e "s|^~$$|$$HOME|")
PLUGIN_DIR  = $(VAULT_DIR)/.obsidian/plugins/$(PLUGIN_ID)
FILES      := main.js manifest.json styles.css

.PHONY: build test install link uninstall check-vault

build:
	npm run build

test:
	npm test

check-vault:
	@if [ -z "$(VAULT)" ]; then echo 'VAULT is not set. e.g. make install VAULT="$$HOME/Documents/MyVault"'; exit 1; fi
	@if [ ! -d "$(VAULT_DIR)/.obsidian" ]; then echo '"$(VAULT_DIR)" is not an Obsidian vault (no .obsidian directory).'; exit 1; fi

install: check-vault build
	@if [ -L "$(PLUGIN_DIR)" ]; then rm "$(PLUGIN_DIR)"; fi
	mkdir -p "$(PLUGIN_DIR)"
	cp $(FILES) "$(PLUGIN_DIR)/"
	@echo "Installed to $(PLUGIN_DIR). Reload Obsidian and enable \"Pyramid Structure\" in Community plugins."

link: check-vault build
	@if [ -e "$(PLUGIN_DIR)" ] && [ ! -L "$(PLUGIN_DIR)" ]; then echo '"$(PLUGIN_DIR)" already exists as a directory. Run make uninstall first.'; exit 1; fi
	mkdir -p "$(VAULT_DIR)/.obsidian/plugins"
	ln -sfn "$(CURDIR)" "$(PLUGIN_DIR)"
	@echo "Linked $(PLUGIN_DIR) -> $(CURDIR)"

uninstall: check-vault
	@if [ -L "$(PLUGIN_DIR)" ]; then rm "$(PLUGIN_DIR)"; \
	elif [ -d "$(PLUGIN_DIR)" ]; then rm -f $(addprefix "$(PLUGIN_DIR)"/,$(FILES)) "$(PLUGIN_DIR)/data.json"; rmdir "$(PLUGIN_DIR)"; fi
	@echo "Removed $(PLUGIN_DIR)"

# Maintainer-only publish targets; publish.mk is not part of the public export.
-include publish.mk
