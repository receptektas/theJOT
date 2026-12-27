# Help make reading easier

A short report with a sentence we can copy is valuable. Tell us which browser you use, where the words appeared and what you expected. For a suggestion, describe a real reading task. A tiny documentation fix is welcome too.

Please invent a short example. Leave out private URLs, notes, screenshots of personal tabs and actual PDF files. For sensitive bugs use the [security guidance](SECURITY.md).

## Send a change

1. Follow the [build and test guide](docs/development.md) with a disposable profile.
2. Keep the patch focused. Preserve keyboard behavior, the existing storage format and English and Turkish copy. Discuss a data migration or permission expansion before implementing it.
3. Add a small regression case when possible. Run `npm run build` and `npm test`. For interface changes, a screenshot with invented content helps.
4. Explain the user impact, what you tried and anything untested. Keep generated packages and personal data out of the patch. Include attribution for new assets.

If you're picking a first task, try the [sample workflow](docs/examples.md) or improve one confusing step in the [guide](docs/guide.md).
