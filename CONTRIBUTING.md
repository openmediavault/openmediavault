# Contribution rules

Code contributions must satisfy the following conditions. Contributions that do not fulfill these conditions will not be accepted.

- Before jumping into a PR, be sure to search existing PRs or issues for an open or closed item that relates to your submission.
- If there is no related issue, create one.
- You have to sign the CLA online via GitHub.
- The feature/improvement must be implemented as generic as possible.
- The code/feature/improvement must not affect existing functionality.
- Each commit message in a GitHub pull request must be signed via `Signed-off-by: Frank Mustermann <frank.mustermann@xxx.yyy>`. A Developer Certificate of Origin (DCO) is necessary to legally ensure that code contributions are original or authorized, maintaining clear, trustworthy, and compliant open-source project contributions. See [Developer Certificate of Origin](https://developercertificate.org/) and [GitHub DCO App](https://github.com/apps/dco) for more information.
- If possible, [sign your commits][1] with a GPG key.
- If the PR fixes a GitHub issue, then the line `Fixes: https://github.com/openmediavault/openmediavault/issues/<ISSUE_NR>` must be included.
- Make sure your PR has only one commit.
- Contributors are credited in the commit message (author and `Signed-off-by`), not in `debian/changelog`. The changelog only documents what has changed, without acknowledgements such as `Thanks to ...`.
- New features require comprehensive unit tests. All PHP code contributions must pass the PHPUnit tests that are automatically run in the CI pipeline.

## AI Policy

AI-assisted contributions are welcome. Purely AI-generated contributions are not accepted and will be closed without review.

- **Assisted** means you stay the author: you understand every line, you have tested it on a running system and you can explain and defend it during review. Using AI for research, code completion, drafting or review of your own work is fine.
- **Generated** means the work was produced by an AI agent and submitted with little or no human review, understanding or testing. This includes bulk PRs, unverified fixes for issues you did not reproduce and AI-written PR descriptions or replies that you did not check.
- Disclose AI use by ticking the checkbox in the PR template and add a trailer such as `Assisted-by: <tool/model>` to each affected commit. Spelling and grammar corrections do not need to be disclosed.
- You are fully responsible for the contribution, including its license compliance. The DCO `Signed-off-by` must be added by you, never by an AI tool.
- Maintainers may close a PR without further explanation if it looks AI-generated, e.g. because it is not understood by its author, ignores these rules or the project conventions, or fixes a non-existing problem.
- Issues: AI-assisted bug reports must contain a reproducible case that you verified yourself.

## Coding Guideline

These standards for code formatting and documentation must be followed by anyone contributing to the openmediavault project. Any contributions that do not fulfill these guidelines will not be accepted.

### File Formatting

All files must adhere to the rules defined in the `.editorconfig` file at the root of the project. This ensures consistency in indentation, line endings, and character encoding.

For readability, please try to keep lines at a maximum of 120 characters.

### Build Tools

The `omv_*` targets used below are provided by [openmediavault-build-tools](https://github.com/openmediavault/openmediavault-build-tools). Install them once with `sudo make install`. The tools to format and lint the code are not required for that, `make install_deps` installs them (optional). Without the build tools the packages can still be built, only the `omv_*` targets are missing.

### PHP

The PHP code follows the [PSR-12](https://www.php-fig.org/psr/psr-12/) standard. Please make sure your code adheres to this standard. To automatically format the code and check for issues, you can use the following commands from within a package directory (e.g. `deb/openmediavault`):

- **Formatting**: `fakeroot debian/rules omv_fix_php`
- **Linting**: `fakeroot debian/rules omv_lint_php`

#### Naming Conventions

- **Classes**: Must use the `OMV` namespace and follow StudlyCaps naming.
- **Methods & Variables**: Must use camelCase.
- **Constants**: Should start with `OMV_` and be in UPPER_CASE.

### TypeScript/Angular

The UI is built with Angular and TypeScript. We use Prettier and Angular ESLint to enforce a consistent code style.

- **Formatting**: Run `npm run fix` in the `deb/openmediavault/workbench` directory to automatically format your code.
- **Linting**: Run `npm run lint` in the `deb/openmediavault/workbench` directory to check for any linting errors.

Please make sure your code is free of any linting errors before submitting a pull request.

### Python

Python code should adhere to the [PEP 8](https://peps.python.org/pep-0008/) style guide.

- **Formatting**: Use `autopep8` to automatically format your code. To format the Python code within a plugin directory, you can use the command `fakeroot debian/rules omv_fix_py`.
- **Linting**: Run `fakeroot debian/rules omv_lint_py` to check for linting errors.
- **Typing**: Use type hints for all new code.

[1]: https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits
