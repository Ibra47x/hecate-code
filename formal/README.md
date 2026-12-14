# Formal proofs

`StackCode.lean` is checked by Lean 4 (tested with v4.36.0), core library only.

| theorem | meaning |
|---|---|
| `zero_cost_assignment_unique` | on a noise-free image, the only zero-cost type assignment is the true labelling (the decoder's matching argument, for any number of triangles and any three distinct expected shades) |
| `select_exists`, `select_unique` | for any list of child counts `cs` and any `N < sum cs` there is exactly one (child, offset) pair — i.e. every unranking step of `cubestack.Codec` is well defined and invertible |
| `countPP2_eq` | exactly 20 plane partitions of the 2×2×2 box (kernel `decide`) |
| `toBits_length`, `ofBits_toBits` | the Rosetta rim is lossless: for every N < 2^k, reading the k binary ticks returns N exactly (for any k, by induction) |
| `stacks7_fit_in_rim` | the n=7 stack count (39,405,996,318,420,160; value computed independently in Python and JS) is below 2^72, so 72 ticks always suffice for n ≤ 7 |
| `stacks8_need_73_ticks` | the n=8 stack count (5,055,160,684,040,254,910,720) is above 2^72 and below 2^73, so n=8 needs and gets 73 ticks |
| `transpose_involutive` | mirror symmetry (transpose) is an involution on height functions |
| `sel_spec`, `rank_unrank` | enumerative coding on an **arbitrary tree of any depth**: for every tree (`children`) and depth `d`, every `N < count` unranks to a path that ranks back to `N`. This is the abstract theorem behind `Codec`; the instance (children = admissible next rows, count = the DP table `F`) is by construction in Python/JS and is **not yet formally connected** to this lemma |
| `ppChildren`, `pp_count_2`, `pp_count_3` | the real plane-partition tree (rows non-increasing, each ≤ the previous), defined in Lean; its leaf count is **20** for n=2 and **980** for n=3 (MacMahon's numbers, kernel `decide`) |
| `pp3_rank_unrank`, `pp3_roundtrip_all` | `rank_unrank` instantiated on that tree: every N < 980 unranks and re-ranks to itself (proved via the general theorem, and also by exhaustive kernel check of all 980) |
| `Mono`, `Zpos`, `diag_le`, `zpos_step`, **`zpos_injective`**, `top_faces_determine_pp` | **for every n**: the picture determines the stack. The top face of the column over cell (i,j) is drawn at `(i - h i j, j - h i j)`; two stacks (monotone height functions) with the same set of top-face positions are identical, and for the codec's own leaves (`IsPPk n n`) the top-face set determines the leaf, hence the number N. Proof: along each diagonal the positions strictly increase, so a smallest-first induction pins every height |
| `mem_nonInc`, `nodup_nonInc`, `mem_ppChildren`, `mem_nodes_pp`, `nodup_nodes_pp`, **`pp_count_eq`** | **for every n**: the codec's tree has exactly one leaf per plane partition of the n-box (n rows, each non-increasing with entries ≤ n, each row entrywise ≤ the row before), and `count` is their number. So rank/unrank is a bijection onto the real plane partitions for all n (previously exhaustive for n ≤ 4 only) |
| `Valid`, `sel_eq`, `rank_lt`, `unrank_rank` | the converse direction, for any tree and depth: every *valid* path has `rank < count`, and `unrank (rank p) = p`. With `rank_unrank` this makes rank/unrank mutually inverse bijections between valid paths and `{N < count}` |

**Open challenges (contributions welcome):** (1) prove that the picture of every stack *tiles the hexagon exactly* (no overlap, no gap) and that every lozenge tiling comes from a stack, for all n (checked exhaustively for n ≤ 3 and on random stacks up to n = 6, not proved); (2) prove that the Python/JS `Codec` DP table equals the Lean `count` for all n (the Lean tree's count is now proved to be the number of plane partitions); (3) MacMahon's closed formula for that number (a classical 1912 theorem; cited, not formalized).

**What this is and is not.** These proofs check that the *encoding design* is lossless; they do not prove anything new about plane partitions (MacMahon's formula and the stack/tiling correspondence are classical). They are not a verification of the Python/JS implementation.
