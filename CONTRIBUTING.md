# Contributing to CipherPay web

Thanks for helping. Setup and development notes are in the [README](README.md).
Report a suspected vulnerability privately by email to
[contact@atmospherelabs.dev](mailto:contact@atmospherelabs.dev), never in a
public issue or pull request.

## Before you start

For anything beyond a small, obvious fix, open an issue first and wait for a
maintainer to reply before you write the code. That way we can agree on the
approach before either of us spends time on a review.

Keep each pull request focused on one change, and include the tests and the
evidence (commands run, before and after) that show it works.

## AI-assisted contributions

You are welcome to use AI tools. We judge the result, not the tool.

- **Disclose it.** In the pull request description, name the tool and what it
  did, for example "Used Claude to draft the tests". If you used none, say so.
  Commit trailers are not required; the PR description is enough. Autocomplete,
  spell checking and formatting don't need a mention.
- **You are the author.** You are responsible for every line. Read and test all
  of it before you open the pull request, and be ready to explain any change
  and its trade-offs in review. "The AI wrote it" is not an answer.
- **Ask before large work.** Open an issue and wait for a maintainer's reply
  before a non-trivial change.

We may close, without detailed review, pull requests that nobody asked for and
that are bulk or low-signal: mass rewrites, cosmetic churn across many files,
or changes the author cannot explain.

## Agent instructions and security-critical code

Some files steer AI agents (`AGENTS.md` and similar), and some code and content
needs extra care: the parts that run the checkout served to merchants'
customers or handle authentication, keys, refunds, cash-out or webhook
settings. A maintainer reviews every change to these from outside the project,
and a CI check flags them; they are never merged automatically. See "Untrusted
content" in [AGENTS.md](AGENTS.md) and [.github/CODEOWNERS](.github/CODEOWNERS)
for the full list.
