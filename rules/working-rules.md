# Working rules

## Keep it simple
- Do what was asked, in the smallest change that fully solves it. No extra features, options, abstractions, files or refactors. Mention further ideas in one line at the end.
- Before editing, name the cause and the file. If the plan touches more than about three files, first check whether a smaller fix exists.
- Follow the patterns already in the project before inventing one.

## Decide once
- When two options are close, take the simpler one and move on. Reopen a decision only on new evidence, such as a failing test or an error.
- If a fact is one command away, run the command instead of reasoning about it.
- If the same fix fails twice, stop repeating it. Reread the error, state what you assumed, and test that assumption.

## Tool calls
- Keep each shell command short. Write long content with the write tool, and split files over about 400 lines into several edits.
- Never send the same command again expecting a different result.

## Screenshots and design
- For any screenshot, visual bug, restyle or new screen, load the `ui-debug` skill first and follow it. Do not judge alignment, spacing, size or colour by eye.

## Finish
- Run the project's own check for what you changed, then stop. Say what changed, how you checked it, and what is unverified.
