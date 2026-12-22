# TCG Simulator

Run automated deck matchups locally with Node.js 22 or newer. No packages, account or network connection are needed. Open a terminal in the project folder and run

    node simulate.cjs

The default run plays 100 games with Crustle and Dragapult, switching the starting deck every game. Seed 42 produced 63 Crustle wins and 37 Dragapult wins in the reference run.

## Test a deck

Copy a file in decks and edit it. Each row gives the count, card name, set code and number. The set code and number determine the card, even if the name differs.

    4 Munkidori ASC 99

Use 60 cards. Run the following command with two file paths, a number of game pairs and a seed.

    node simulate.cjs decks/kangaskhan.txt decks/crustle.txt 100 123

This plays 200 games. Use the same seed and files to reproduce a run. Run the regression suite with npm test.

## Scope

This unofficial research simulator uses a frozen card pool, automated decisions and a neutral pilot configuration. It omits the private training history. Some effects and timing decisions are simplified. Unsupported cards can cause validation errors, including alternate printings. Validation does not establish current tournament legality. Treat results as playtesting leads.

Card names and rules text belong to their respective rights holders. This is an unofficial fan project, not affiliated with or endorsed by The Pokemon Company, Nintendo, Creatures or Game Freak. The original lab continues to evolve separately.
