# Definition of done

The booklet editor counts as finished when all of these are true:

- [ ] **Physical test print passed.** [examples/test-booklet.pdf](examples/test-booklet.pdf) printed (see README, "Test print") duplex, short-edge flip, folded: pages come out in the right order and right way up. If not, flip `DUPLEX_FLIP` in `src/pdf/impose.ts` and update the print note in `ConfigForm.tsx`.
- [x] **Tests and build are green.** `npm test` and `npm run build` pass, and CI runs them on every push and PR.
- [ ] **Deployed.** The app opens at its GitHub Pages URL and imposes a PDF there (needs Pages enabled, see README).
- [x] **README is honest.** It says what the tool does, how to run it and what is not verified.
- [ ] **Nothing new added.** Scaling modes, crop marks, creep compensation and other paper sizes stay on the "later" list. Finish the items above first.
