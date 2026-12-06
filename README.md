# Rubik's Cube Solver — Make.fun bounty entry

Competition: `rubiks-cube-solver-01-run-20261206`  
Account: `@erwin-rubiyanto`  
Runtime: Node.js 22 (`node main.ts`)

## Algorithm

The solver is a deterministic two-phase Kociemba-style solver implemented in plain JavaScript-compatible TypeScript:

- Facelet strings are parsed into cubie permutation/orientation state.
- Phase 1 coordinates track corner twist, edge flip, and UD-slice edge positions.
- Phase 2 coordinates track corner permutation, UD-edge permutation, and slice-edge permutation.
- Move tables and pruning tables are generated at startup with typed arrays.
- Search first finds a valid two-phase solution, then spends remaining per-cube time looking for a shorter total solution.

## Input and output

For each instance directory under the input root, the program reads `cube.txt` (a 54-letter Kociemba facelet string) and writes `solution.txt` under the matching output directory. Solutions use half-turn metric notation: `U`, `U2`, `U'`, `R`, and so on.

Local run:

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

## Practice result recorded during development

On the kit practice set, all 10 cubes were solved. The recorded practice total was 6749 points, compared with 5854 for the kit house baseline on the same practice set. These are development measurements, not a guarantee of the scored-set result.

## Determinism

The program uses no randomness, no network access, and no external packages. Move ordering and search traversal are fixed; the only time-dependent behavior is stopping improvement search at the per-cube deadline so the full set stays inside the wall budget.
