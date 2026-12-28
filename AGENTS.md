# Agent Instructions

This document provides a comprehensive overview of the openmediavault project for developers and AI agents.

## Repository Layout

The project uses a monorepo approach for historical reasons. Plugins can also live in their own repository, e.g. `openmediavault-mcp`. The build, format and lint targets (`omv_*`) and the shared GitHub workflow for all packages come from the separate [openmediavault-build-tools](https://github.com/openmediavault/openmediavault-build-tools) repository. The main directories are structured as follows:

```
.
├── deb/                  # Source code for all Debian packages
│   ├── openmediavault/   # The 'core' package
│   ├── openmediavault-*/ # Official plugins
│   └── php-pam/          # Example of an essential, maintained package
├── pbuilder/             # Scripts for building packages for different platforms
└── vagrant/              # Vagrant boxes for development and testing
```

## Tech Stack

| Component | Technology |
|---|---|
| Backend | PHP |
| Frontend | Angular, TypeScript, Material Design |
| Build System | Make, dpkg-buildpackage |
| Scripting | Python, Bash |
| Dependency Management | Composer (PHP), npm (JS) |
| CI/CD | GitHub Actions |
| Testing | PHPUnit, Vitest, BATS |

## Build & Run

All build and maintenance tasks are managed via `make` from within a specific package directory (e.g., `deb/openmediavault-ftp/`) or via `npm` for the UI.

```bash
# Install the shared build tools once to build packages
git clone https://github.com/openmediavault/openmediavault-build-tools.git
cd openmediavault-build-tools && sudo make install

# Optional: install the tools needed to format and lint the code
make install_deps

# Build a Debian package for a plugin
cd deb/openmediavault-someplugin/
fakeroot debian/rules clean binary

# Format Python code in a plugin
fakeroot debian/rules omv_fix_py

# Lint Python code in a plugin
fakeroot debian/rules omv_lint_py

# Format PHP code in a plugin
fakeroot debian/rules omv_fix_php

# Lint PHP code in a plugin
fakeroot debian/rules omv_lint_php

# Check PO files and Salt templates in a plugin
fakeroot debian/rules omv_lint_i18n
fakeroot debian/rules omv_lint_salt

# Test PHP code in a plugin
fakeroot debian/rules omv_test_php

# Install UI dependencies
cd deb/openmediavault/workbench/
npm ci

# Build the UI for production
npm run build:prod

# Lint and fix UI code
npm run fix
```

## Testing Changes in a Running System (Vagrant VM)

`vagrant/debian/` contains a Vagrant setup for a VM with a full openmediavault installation. Use it to test and verify changes instead of guessing.

```bash
cd vagrant/debian
vagrant status                # Is the VM running?
vagrant up                    # Start the VM (only if needed)
vagrant ssh -c '<command>'    # Run a command in the VM (user `vagrant`, passwordless `sudo`)
```

- If the VM does not exist yet, ask the user to deploy it first (`vagrant up` takes a long time).
- Filter the harmless `[fog][WARNING] ...` output with `| grep -v fog`.
- Do not run `vagrant destroy`, `halt` or `provision` without asking the user.
- `deb/` is mounted in the VM at `/home/vagrant/openmediavault/`, but OMV does not use it. Files in `deb/<package>/<path>` are installed to `/<path>` (e.g. `deb/openmediavault/srv/salt/...` to `/srv/salt/...`), except the UI in `workbench/`, which must be built. Copy changed files to their installed location. Restart `openmediavault-engined` after changing engined modules or RPC code.
- Apply Salt changes with `sudo omv-salt deploy run --no-color <module>` and check for `Failed: 0` in the summary. Put the system into the relevant starting condition first, then compare before/after.
- Read or change the OMV configuration with `omv-confdbadm`, then deploy the module.
- Render Jinja templates (`*.j2`) with Salt in the VM; elsewhere `pillar` and the custom filters are missing.
- Tell the user what you changed in the VM (copied files, service or configuration changes).

## Configuration Database and Data Models

The configuration is stored in a single XML file. Data models in `usr/share/openmediavault/datamodels/conf.*.json` map parts of it to configuration objects via `queryinfo.xpath`.

- **Element names of iterable objects:** The XML backend (`usr/share/php/openmediavault/config/databasebackend.inc`) reliably reads repeated elements as a list only if their name is contained in the `$enums` array. New data models **must** use the generic name `item`, e.g. `.//services/k8s/lbports/item`. The other names in `$enums` exist for historical reasons only. Do **not** add new names to `$enums`.
- **Child models are part of their parent model:** An iterable model must also be defined as a property of its parent model. Example: `conf.service.k8s.lbport` (`.//services/k8s/lbports/item`) is defined in `conf.service.k8s` as `lbports.item[]`; `conf.service.smb.share` is defined in `conf.service.smb` as `shares.share[]`.
- **RPCs of the parent object:** Child objects are managed by their own RPC methods. The `get` method of the parent removes the child property from the result (`$object->remove("shares")`). The `set` method loads the existing object with `$db->get()`, applies the parameters with `setAssoc()` and stores it, so the child objects are preserved (`Config.set` works the same way).
- **Initial configuration:** `confdb/create.d/<id>.sh` creates the parent node including the empty child container.
- **Sensitive fields:** Remove sensitive properties such as hashes or secrets from RPC results with `$object->remove()`.

## Git Usage

- You **may** read repository contents, inspect history, and stage changes.
- You **must not** run `git commit` on your own. Leave the changes staged or unstaged and let the user commit them. Only commit if the user explicitly asks you to.
- You **must not** run `git push` or any command that pushes commits to a remote repository.
- If a task requires publishing changes, stop and ask the user to confirm before proceeding.
- If the user asks you to commit, all commits must be signed-off (`git commit -s`).

## Coding Guidelines

- You **must** strictly follow the coding standards and conventions outlined in the `CONTRIBUTING.md` file.
- Ensure all file modifications comply with the rules defined in the `.editorconfig` file.
- **PHP**: Adhere to PSR-12. Use the provided `make` targets for formatting, linting, and testing. All tests are run automatically in CI.
- **No business logic in the PHP library**: `usr/share/php/openmediavault/` contains only reusable framework and infrastructure classes (`OMV\*`), such as the RPC framework, schema validation, the configuration database and wrappers for system tools. Application logic like RPC services and engine modules lives under `usr/share/openmediavault/`, e.g. `engined/rpc/` and `engined/module/`.
- **TypeScript/Angular**: Align with the project's Prettier and ESLint configurations. The UI app uses **Vitest** as the unit testing framework.
- **Python**: Adhere to PEP 8. Use the provided `make` targets for formatting and linting.
- **Translations**: Messages are translated in the UI only, never in the backend. The UI looks up the exact message text in its i18n table, so simple messages without placeholders can be translated. A message with placeholders (e.g. `"The path '%s' ..."`) is formatted in the backend before it reaches the UI, finds no entry and stays English. Pass such messages as plain text to the exception, do not wrap them in `gettext()`.
