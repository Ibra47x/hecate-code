/-
  Formal fragments of the Stack Code, in Lean 4 core (no Mathlib).
  Check with:  lean formal/StackCode.lean
-/
namespace VesicaCode

/-! ## 1. Decoder correctness under ideal labels (any number of triangles)

Every triangle carries a face-shade value `val a`; each of the three lozenge types `t : Fin 3` has an expected shade
`mu t`, pairwise distinct.  A candidate decoding assigns a type to every triangle; its cost on `a` is the squared
distance `(val a - mu (assign a))^2`.  If the image is noise-free (`val a = mu (label a)`), then the only
assignment of total cost 0 — i.e. the only minimiser — is the true labelling. -/
theorem zero_cost_assignment_unique {Tri : Type} (label : Tri → Fin 3) (mu : Fin 3 → Int)
    (hinj : ∀ i j, mu i = mu j → i = j) (assign : Tri → Fin 3)
    (hzero : ∀ a, (mu (label a) - mu (assign a)) * (mu (label a) - mu (assign a)) = 0) :
    assign = label := by
  funext a
  have h0 : mu (label a) - mu (assign a) = 0 := by
    rcases Int.mul_eq_zero.mp (hzero a) with h | h <;> exact h
  have h1 : mu (label a) = mu (assign a) := by omega
  exact (hinj _ _ h1).symm

/-- Any assignment with strictly positive cost somewhere is not a minimiser: the true labelling costs 0. -/
theorem true_labelling_costs_zero {Tri : Type} (label : Tri → Fin 3) (mu : Fin 3 → Int) (a : Tri) :
    (mu (label a) - mu (label a)) * (mu (label a) - mu (label a)) = 0 := by
  simp

/-! ## 2. Enumerative coding step: unranking is well defined and invertible

`Codec.unrank` repeatedly picks, among candidate children with counts `cs`, the child whose block of `cs[i]` consecutive
numbers contains `N`, and continues with the offset inside it.  This is exactly the statement below, proved for every
list of counts. -/
theorem select_exists : ∀ (cs : List Nat) (N : Nat), N < cs.sum →
    ∃ i r, ∃ hi : i < cs.length, r < cs[i] ∧ N = (cs.take i).sum + r := by
  intro cs
  induction cs with
  | nil => intro N h; simp at h
  | cons c cs ih =>
    intro N h
    by_cases hN : N < c
    · exact ⟨0, N, by simp, by simpa using hN, by simp⟩
    · have h' : N - c < cs.sum := by simp [List.sum_cons] at h; omega
      obtain ⟨i, r, hi, hr, he⟩ := ih (N - c) h'
      refine ⟨i + 1, r, by simpa using hi, by simpa using hr, ?_⟩
      simp [List.take_succ_cons, List.sum_cons]
      omega

theorem select_unique : ∀ (cs : List Nat) (i j r s : Nat) (hi : i < cs.length) (hj : j < cs.length),
    r < cs[i] → s < cs[j] → (cs.take i).sum + r = (cs.take j).sum + s → i = j ∧ r = s := by
  intro cs
  induction cs with
  | nil => intro i j r s hi; simp at hi
  | cons c cs ih =>
    intro i j r s hi hj hr hs he
    cases i with
    | zero =>
      cases j with
      | zero => simp at he; exact ⟨rfl, he⟩
      | succ j => simp [List.take_succ_cons, List.sum_cons] at he hr; omega
    | succ i =>
      cases j with
      | zero => simp [List.take_succ_cons, List.sum_cons] at he hs; omega
      | succ j =>
        simp [List.take_succ_cons, List.sum_cons] at he hr hs hi hj
        have := ih i j r s hi hj hr hs (by omega)
        omega

/-! ## 3. Tiny exhaustive facts, kernel-checked

Plane partitions of the 1x1x1 and 2x2x2 boxes: 2 and 20 (MacMahon). -/
def isPP2 (h : Fin 2 → Fin 2 → Fin 3) : Bool :=
  decide (h 0 1 ≤ h 0 0 ∧ h 1 1 ≤ h 1 0 ∧ h 1 0 ≤ h 0 0 ∧ h 1 1 ≤ h 0 1)

def countPP2 : Nat :=
  ((List.finRange 3).foldl (fun acc a => acc +
   (List.finRange 3).foldl (fun acc b => acc +
   (List.finRange 3).foldl (fun acc c => acc +
   (List.finRange 3).foldl (fun acc d =>
     acc + (if isPP2 (fun i j => match i, j with
        | ⟨0, _⟩, ⟨0, _⟩ => a | ⟨0, _⟩, ⟨1, _⟩ => b | ⟨1, _⟩, ⟨0, _⟩ => c | _, _ => d) then 1 else 0)) 0) 0) 0) 0)

theorem countPP2_eq : countPP2 = 20 := by decide

/-! ## 4. The Rosetta rim is a lossless second copy of N

The rim spells N in binary with k ticks (k = 72 in the implementation, 73 at n=8). `ofBits (toBits k N) = N` for every N < 2^k, so reading the
rim recovers the stack number exactly whenever every tick is read correctly; and the n=7 stack count fits in 72 bits. -/
def toBits : Nat → Nat → List Bool
  | 0, _ => []
  | k + 1, N => (N % 2 == 1) :: toBits k (N / 2)

def ofBits : List Bool → Nat
  | [] => 0
  | b :: t => (if b then 1 else 0) + 2 * ofBits t

theorem toBits_length : ∀ (k N : Nat), (toBits k N).length = k := by
  intro k; induction k with
  | zero => intro N; rfl
  | succ k ih => intro N; simp [toBits, ih]

theorem ofBits_toBits : ∀ (k N : Nat), N < 2 ^ k → ofBits (toBits k N) = N := by
  intro k; induction k with
  | zero => intro N h; simp at h; simp [toBits, ofBits, h]
  | succ k ih =>
    intro N h
    have h2 : N / 2 < 2 ^ k := by rw [Nat.pow_succ] at h; omega
    have := ih (N / 2) h2
    simp only [toBits, ofBits, this]
    rcases Nat.mod_two_eq_zero_or_one N with h0 | h1
    · simp [h0]; omega
    · simp [h1]; omega

/-- The number of cube-stacks in the 7-box (MacMahon; computed independently in Python and JavaScript) fits in the 72-tick rim. -/
theorem stacks7_fit_in_rim : (39405996318420160 : Nat) < 2 ^ 72 := by decide

/-- The number of cube-stacks in the 8-box (MacMahon; computed independently in Python and JavaScript) does not fit in
72 ticks but fits in 73, which is why the rim has 73 ticks at n=8 (SPEC §6). -/
theorem stacks8_need_73_ticks : 2 ^ 72 < (5055160684040254910720 : Nat) ∧ (5055160684040254910720 : Nat) < 2 ^ 73 := by decide

/-- Mirror symmetry (transpose) is an involution on any height function. -/
theorem transpose_involutive {n : Nat} (h : Fin n → Fin n → Nat) : (fun i j => (fun a b => h b a) j i) = h := by
  funext i j; rfl

/-! ## 5. Enumerative coding on any tree of any depth: `rank (unrank N) = N`

`Codec` ranks a plane partition by walking a tree (choose row 1, then row 2, ...); the number of completions below a node
is its count (`F` in the code).  The statement below is for an arbitrary tree (`children`) and any depth `d`; `Codec`
is the instance where `children` lists the admissible next rows.  Dead ends simply have count 0. -/
def sel : List Nat → Nat → Nat × Nat
  | [], N => (0, N)
  | c :: cs, N => if N < c then (0, N) else (let p := sel cs (N - c); (p.1 + 1, p.2))

theorem sel_spec : ∀ (cs : List Nat) (N : Nat), N < cs.sum →
    ∃ hi : (sel cs N).1 < cs.length, (sel cs N).2 < cs[(sel cs N).1] ∧ N = (cs.take (sel cs N).1).sum + (sel cs N).2 := by
  intro cs
  induction cs with
  | nil => intro N h; simp at h
  | cons c cs ih =>
    intro N h
    by_cases hN : N < c
    · simp [sel, hN]
    · have h' : N - c < cs.sum := by simp [List.sum_cons] at h; omega
      obtain ⟨hi, hr, he⟩ := ih (N - c) h'
      simp only [sel, hN, ↓reduceIte]
      refine ⟨by simpa using hi, by simpa using hr, ?_⟩
      simp [List.take_succ_cons, List.sum_cons]
      omega

section Tree
variable {α : Type} (children : α → List α)

def count : Nat → α → Nat
  | 0, _ => 1
  | d + 1, a => ((children a).map (count d)).sum

def unrank : Nat → α → Nat → List Nat
  | 0, _, _ => []
  | d + 1, a, N =>
    let p := sel ((children a).map (count children d)) N
    match (children a)[p.1]? with
    | none => []
    | some b => p.1 :: unrank d b p.2

def rank : Nat → α → List Nat → Nat
  | 0, _, _ => 0
  | _ + 1, _, [] => 0
  | d + 1, a, i :: path =>
    (((children a).map (count children d)).take i).sum +
      (match (children a)[i]? with | none => 0 | some b => rank d b path)

/-- Every number below the number of leaves is mapped to a path and back to itself: unranking is injective and
rank is its left inverse, for every tree and every depth. -/
theorem rank_unrank : ∀ (d : Nat) (a : α) (N : Nat), N < count children d a →
    rank children d a (unrank children d a N) = N := by
  intro d
  induction d with
  | zero => intro a N h; simp [count] at h; simp [rank, h]
  | succ d ih =>
    intro a N h
    have h1 : N < ((children a).map (count children d)).sum := by simpa [count] using h
    obtain ⟨hi, hr, he⟩ := sel_spec _ N h1
    simp only [List.length_map] at hi
    have hget : (children a)[(sel ((children a).map (count children d)) N).1]? =
        some ((children a)[(sel ((children a).map (count children d)) N).1]'hi) := by simp [hi]
    simp only [List.getElem_map] at hr
    have := ih ((children a)[(sel ((children a).map (count children d)) N).1]'hi) _ hr
    simp only [unrank, hget, rank, this]
    omega


/-! ### The other direction: `unrank (rank p) = p` on valid paths, and `rank < count`

A path is *valid* at depth `d` from node `a` when it has length `d` and every index picks an existing child.  Together with
`rank_unrank` this makes `rank` and `unrank` mutually inverse bijections between valid paths and `{N | N < count}`. -/
def Valid : Nat → α → List Nat → Prop
  | 0, _, p => p = []
  | _ + 1, _, [] => False
  | d + 1, a, i :: p => ∃ hi : i < (children a).length, Valid d ((children a)[i]) p

theorem sel_eq : ∀ (cs : List Nat) (i r : Nat) (hi : i < cs.length), r < cs[i] →
    sel cs ((cs.take i).sum + r) = (i, r) := by
  intro cs
  induction cs with
  | nil => intro i r hi; simp at hi
  | cons c cs ih =>
    intro i r hi hr
    cases i with
    | zero => simp at hr; simp [sel, hr]
    | succ i =>
      have hr' : r < cs[i]'(by simpa using hi) := by simpa using hr
      have := ih i r (by simpa using hi) hr'
      have e : ((c :: cs).take (i + 1)).sum + r = c + ((cs.take i).sum + r) := by
        simp only [List.take_succ_cons, List.sum_cons]; omega
      rw [e]
      simp [sel, this]

theorem take_sum_add_le : ∀ (cs : List Nat) (i : Nat) (hi : i < cs.length),
    (cs.take i).sum + cs[i] ≤ cs.sum := by
  intro cs
  induction cs with
  | nil => intro i hi; simp at hi
  | cons c cs ih =>
    intro i hi
    cases i with
    | zero => simp
    | succ i =>
      have := ih i (by simpa using hi)
      simp only [List.take_succ_cons, List.sum_cons, List.getElem_cons_succ]
      omega

theorem rank_lt : ∀ (d : Nat) (a : α) (p : List Nat), Valid children d a p →
    rank children d a p < count children d a := by
  intro d
  induction d with
  | zero => intro a p h; simp [Valid] at h; simp [rank, count]
  | succ d ih =>
    intro a p h
    cases p with
    | nil => simp [Valid] at h
    | cons i p =>
      obtain ⟨hi, hv⟩ := h
      have h1 := ih _ p hv
      have hlen : i < ((children a).map (count children d)).length := by simpa using hi
      have h2 := take_sum_add_le _ i hlen
      simp only [List.getElem_map] at h2
      have hget : (children a)[i]? = some ((children a)[i]) := by simp [hi]
      simp only [rank, count, hget]
      omega

/-- The converse of `rank_unrank`: unranking the rank of a valid path gives the path back. -/
theorem unrank_rank : ∀ (d : Nat) (a : α) (p : List Nat), Valid children d a p →
    unrank children d a (rank children d a p) = p := by
  intro d
  induction d with
  | zero => intro a p h; simp [Valid] at h; simp [unrank, h]
  | succ d ih =>
    intro a p h
    cases p with
    | nil => simp [Valid] at h
    | cons i p =>
      obtain ⟨hi, hv⟩ := h
      have hlen : i < ((children a).map (count children d)).length := by simpa using hi
      have hget : (children a)[i]? = some ((children a)[i]) := by simp [hi]
      have hr := rank_lt children d _ p hv
      have hs := sel_eq ((children a).map (count children d)) i (rank children d ((children a)[i]) p) hlen
        (by simpa using hr)
      have hrk : rank children (d + 1) a (i :: p) =
          (((children a).map (count children d)).take i).sum + rank children d ((children a)[i]) p := by
        simp only [rank, hget]
      rw [hrk]
      simp only [unrank, hs, hget]
      rw [ih _ _ hv]

end Tree

/-! ## 6. The plane-partition tree, and the abstract theorem on it

A plane partition in the n-box is built row by row: each row is a non-increasing list of n entries in 0..n, and each row is
entrywise ≤ the row before it.  `ppChildren n` lists the admissible next rows of a partial stack.  Its leaf count at depth n is the number
of plane partitions (MacMahon): 20 for n = 2, 980 for n = 3 (kernel-checked below), and `rank_unrank` applies to this very tree. -/
def nonInc : Nat → Nat → List (List Nat)
  | 0, _ => [[]]
  | k + 1, m => (List.range (m + 1)).flatMap (fun a => (nonInc k a).map (a :: ·))

def rowBelow (prev row : List Nat) : Bool := (List.zip row prev).all (fun p => decide (p.1 ≤ p.2))

def ppChildren (n : Nat) (node : List (List Nat)) : List (List (List Nat)) :=
  if node.length < n then
    (nonInc n n).filterMap (fun r =>
      match node.getLast? with
      | none => some (node ++ [r])
      | some prev => if rowBelow prev r then some (node ++ [r]) else none)
  else []


/-! ## 7. For every n: the tree has exactly one leaf per plane partition

`mem_nonInc`/`nodup_nonInc`: `nonInc k m` lists each non-increasing list of length `k` with entries ≤ m exactly once. -/
def R (a b : Nat) : Prop := b ≤ a

theorem mem_nonInc : ∀ (k m : Nat) (r : List Nat),
    r ∈ nonInc k m ↔ r.length = k ∧ r.Pairwise R ∧ ∀ x ∈ r, x ≤ m := by
  intro k
  induction k with
  | zero =>
    intro m r
    simp only [nonInc, List.mem_singleton]
    constructor
    · rintro rfl; simp
    · rintro ⟨h, -, -⟩; exact List.length_eq_zero_iff.mp h
  | succ k ih =>
    intro m r
    simp only [nonInc, List.mem_flatMap, List.mem_range, List.mem_map]
    constructor
    · rintro ⟨a, ha, t, ht, rfl⟩
      obtain ⟨h1, h2, h3⟩ := (ih a t).mp ht
      refine ⟨by simp [h1], ?_, ?_⟩
      · simp only [List.pairwise_cons]; exact ⟨fun b hb => h3 b hb, h2⟩
      · intro x hx; simp at hx; rcases hx with rfl | hx
        · omega
        · have := h3 x hx; omega
    · rintro ⟨h1, h2, h3⟩
      cases r with
      | nil => simp at h1
      | cons a t =>
        simp only [List.pairwise_cons] at h2
        refine ⟨a, ?_, t, (ih a t).mpr ⟨by simpa using h1, h2.2, fun x hx => h2.1 x hx⟩, rfl⟩
        have := h3 a (by simp); omega

theorem nodup_flatMap' {β γ : Type} (f : β → List γ) : ∀ (l : List β), l.Nodup → (∀ a ∈ l, (f a).Nodup) →
    (∀ a b x, a ∈ l → b ∈ l → x ∈ f a → x ∈ f b → a = b) → (l.flatMap f).Nodup := by
  intro l
  induction l with
  | nil => intros; simp
  | cons a l ih =>
    intro hl hf hd
    rw [List.nodup_cons] at hl
    simp only [List.flatMap_cons]
    rw [List.nodup_append]
    refine ⟨hf a (by simp), ih hl.2 (fun b hb => hf b (by simp [hb])) (fun b c x hb hc => hd b c x (by simp [hb]) (by simp [hc])), ?_⟩
    intro x hx y hy hxy
    subst hxy
    obtain ⟨b, hb, hyb⟩ := List.mem_flatMap.mp hy
    have := hd a b x (by simp) (by simp [hb]) hx hyb
    exact hl.1 (this ▸ hb)

theorem nodup_map_cons (a : Nat) : ∀ (l : List (List Nat)), l.Nodup → (l.map (a :: ·)).Nodup := by
  intro l
  induction l with
  | nil => intro _; simp
  | cons x l ih =>
    intro h
    rw [List.nodup_cons] at h
    simp only [List.map_cons]
    rw [List.nodup_cons]
    refine ⟨?_, ih h.2⟩
    intro hm
    obtain ⟨y, hy, hyx⟩ := List.mem_map.mp hm
    exact h.1 ((List.cons.inj hyx).2 ▸ hy)

theorem nodup_nonInc : ∀ (k m : Nat), (nonInc k m).Nodup := by
  intro k
  induction k with
  | zero => intro m; simp [nonInc]
  | succ k ih =>
    intro m
    simp only [nonInc]
    refine nodup_flatMap' _ _ List.nodup_range (fun a _ => ?_) ?_
    · exact nodup_map_cons a _ (ih a)
    · intro a b x _ _ ha hb
      obtain ⟨t1, -, rfl⟩ := List.mem_map.mp ha
      obtain ⟨t2, -, h⟩ := List.mem_map.mp hb
      exact ((List.cons.inj h).1).symm

section Nodes
variable {α : Type} (children : α → List α)
/-- All nodes at depth `d` below `a`, listed. -/
def nodes : Nat → α → List α
  | 0, a => [a]
  | d + 1, a => (children a).flatMap (nodes d)

theorem length_nodes : ∀ (d : Nat) (a : α), (nodes children d a).length = count children d a := by
  intro d
  induction d with
  | zero => intro a; simp [nodes, count]
  | succ d ih =>
    intro a
    simp only [nodes, count, List.length_flatMap]
    congr 1
    apply List.map_congr_left
    intro b _; exact ih b

theorem nodes_succ : ∀ (d : Nat) (a : α), nodes children (d + 1) a = (nodes children d a).flatMap children := by
  intro d
  induction d with
  | zero => intro a; simp [nodes]
  | succ d ih =>
    intro a
    show (children a).flatMap (nodes children (d + 1)) = ((children a).flatMap (nodes children d)).flatMap children
    rw [List.flatMap_assoc]
    congr 1
    funext b
    exact ih b
end Nodes

/-- A row of a plane partition in the n-box: n entries, non-increasing, each ≤ n. -/
def Rows (n : Nat) (r : List Nat) : Prop := r.length = n ∧ r.Pairwise R ∧ ∀ x ∈ r, x ≤ n

def okLast (a : List (List Nat)) (r : List Nat) : Prop :=
  match a.getLast? with
  | none => True
  | some p => rowBelow p r = true

theorem mem_ppChildren (n : Nat) (a b : List (List Nat)) :
    b ∈ ppChildren n a ↔ a.length < n ∧ ∃ r, Rows n r ∧ okLast a r ∧ b = a ++ [r] := by
  unfold ppChildren
  by_cases h : a.length < n
  · simp only [h, ↓reduceIte, List.mem_filterMap, true_and]
    constructor
    · rintro ⟨r, hr, hf⟩
      refine ⟨r, (mem_nonInc n n r).mp hr, ?_, ?_⟩
      · cases hl : a.getLast? with
        | none => simp [okLast, hl]
        | some p => simp [hl] at hf; simpa [okLast, hl] using hf.1
      · cases hl : a.getLast? with
        | none => simp [hl] at hf; exact hf.symm
        | some p => simp [hl] at hf; exact hf.2.symm
    · rintro ⟨r, hr, hok, rfl⟩
      refine ⟨r, (mem_nonInc n n r).mpr hr, ?_⟩
      cases hl : a.getLast? with
      | none => simp [hl]
      | some p => simp [okLast, hl] at hok; simp [hl, hok]
  · simp [h]

/-- Consecutive rows are ordered: each row is entrywise ≤ the row before it. -/
def ChainB : List (List Nat) → Prop
  | [] => True
  | [_] => True
  | p :: q :: t => rowBelow p q = true ∧ ChainB (q :: t)

theorem chainB_snoc : ∀ (N : List (List Nat)) (r : List Nat), ChainB (N ++ [r]) ↔ ChainB N ∧ okLast N r := by
  intro N r
  induction N with
  | nil => simp [ChainB, okLast]
  | cons p N ih =>
    cases N with
    | nil => simp [ChainB, okLast]
    | cons q t =>
      have hk : okLast (p :: q :: t) r ↔ okLast (q :: t) r := by simp [okLast, List.getLast?_cons_cons]
      show (rowBelow p q = true ∧ ChainB (q :: (t ++ [r]))) ↔ (rowBelow p q = true ∧ ChainB (q :: t)) ∧ okLast (p :: q :: t) r
      rw [hk]
      have h2 : ChainB (q :: (t ++ [r])) ↔ ChainB (q :: t) ∧ okLast (q :: t) r := ih
      rw [h2]; exact and_assoc.symm

/-- `M` is a (partial, k-row) plane partition of the n-box. -/
def IsPPk (n k : Nat) (M : List (List Nat)) : Prop := M.length = k ∧ (∀ r ∈ M, Rows n r) ∧ ChainB M

theorem mem_nodes_pp (n : Nat) : ∀ k, k ≤ n → ∀ M, M ∈ nodes (ppChildren n) k [] ↔ IsPPk n k M := by
  intro k
  induction k with
  | zero =>
    intro _ M
    simp only [nodes, List.mem_singleton, IsPPk]
    constructor
    · rintro rfl; simp [ChainB]
    · rintro ⟨h, -, -⟩; exact List.length_eq_zero_iff.mp h
  | succ k ih =>
    intro hk M
    rw [nodes_succ, List.mem_flatMap]
    constructor
    · rintro ⟨N, hN, hM⟩
      obtain ⟨hl, r, hr, hok, rfl⟩ := (mem_ppChildren n N M).mp hM
      obtain ⟨h1, h2, h3⟩ := (ih (by omega) N).mp hN
      refine ⟨by simp [h1], ?_, (chainB_snoc N r).mpr ⟨h3, hok⟩⟩
      intro x hx
      rcases List.mem_append.mp hx with hx | hx
      · exact h2 x hx
      · simp at hx; subst hx; exact hr
    · rintro ⟨h1, h2, h3⟩
      rcases List.eq_nil_or_concat M with rfl | ⟨N, r, rfl⟩
      · simp at h1
      · simp only [List.concat_eq_append] at *
        have hN : N.length = k := by simpa using h1
        have hr : Rows n r := h2 r (by simp)
        have hc := (chainB_snoc N r).mp h3
        refine ⟨N, (ih (by omega) N).mpr ⟨hN, fun x hx => h2 x (by simp [hx]), hc.1⟩, ?_⟩
        exact (mem_ppChildren n N (N ++ [r])).mpr ⟨by omega, r, hr, hc.2, rfl⟩

theorem nodes_prefix (n : Nat) : ∀ (d : Nat) (a x : List (List Nat)),
    x ∈ nodes (ppChildren n) d a → a <+: x ∧ x.length = a.length + d := by
  intro d
  induction d with
  | zero => intro a x h; simp [nodes] at h; subst h; simp
  | succ d ih =>
    intro a x h
    simp only [nodes] at h
    obtain ⟨b, hb, hx⟩ := List.mem_flatMap.mp h
    obtain ⟨-, r, -, -, rfl⟩ := (mem_ppChildren n a b).mp hb
    obtain ⟨p, l⟩ := ih _ x hx
    refine ⟨(List.prefix_append a [r]).trans p, ?_⟩
    simp at l; omega

theorem nodup_filterMap' {α β : Type} (g : α → Option β) : ∀ (l : List α), l.Nodup →
    (∀ x y z, g x = some z → g y = some z → x = y) → (l.filterMap g).Nodup := by
  intro l
  induction l with
  | nil => intros; simp
  | cons x l ih =>
    intro hl hg
    rw [List.nodup_cons] at hl
    cases hgx : g x with
    | none => simp [List.filterMap_cons, hgx]; exact ih hl.2 hg
    | some z =>
      simp only [List.filterMap_cons, hgx]
      rw [List.nodup_cons]
      refine ⟨?_, ih hl.2 hg⟩
      intro hm
      obtain ⟨y, hy, hgy⟩ := List.mem_filterMap.mp hm
      exact hl.1 ((hg y x z hgy hgx) ▸ hy)

theorem nodup_ppChildren (n : Nat) (a : List (List Nat)) : (ppChildren n a).Nodup := by
  unfold ppChildren
  by_cases h : a.length < n
  · simp only [h, ↓reduceIte]
    refine nodup_filterMap' _ _ (nodup_nonInc n n) ?_
    intro x y z hx hy
    have key : ∀ r, (match a.getLast? with
        | none => some (a ++ [r])
        | some prev => if rowBelow prev r = true then some (a ++ [r]) else none) = some z → a ++ [r] = z := by
      intro r hz
      cases hl : a.getLast? with
      | none => simp [hl] at hz; exact hz
      | some p => simp [hl] at hz; exact hz.2
    have h2 := List.append_cancel_left ((key x hx).trans (key y hy).symm)
    simpa using h2
  · simp [h]

theorem nodup_nodes_pp (n : Nat) : ∀ (d : Nat) (a : List (List Nat)), (nodes (ppChildren n) d a).Nodup := by
  intro d
  induction d with
  | zero => intro a; simp [nodes]
  | succ d ih =>
    intro a
    simp only [nodes]
    refine nodup_flatMap' _ _ (nodup_ppChildren n a) (fun b _ => ih b) ?_
    intro b b' x hb hb' hx hx'
    obtain ⟨-, r, -, -, rfl⟩ := (mem_ppChildren n a b).mp hb
    obtain ⟨-, r', -, -, rfl⟩ := (mem_ppChildren n a b').mp hb'
    obtain ⟨p1, -⟩ := nodes_prefix n d _ x hx
    obtain ⟨p2, -⟩ := nodes_prefix n d _ x hx'
    rw [List.prefix_iff_eq_take] at p1 p2
    simp at p1 p2
    rw [p1, p2]

theorem pp_leaves_iff (n : Nat) (M : List (List Nat)) : M ∈ nodes (ppChildren n) n [] ↔ IsPPk n n M :=
  mem_nodes_pp n n (Nat.le_refl n) M

/-- **For every n**: the codec's tree has exactly one leaf per plane partition of the n-box
(`IsPPk n n M`: n rows, each non-increasing with entries ≤ n, each row entrywise ≤ the row before), and `count` is their number. -/
theorem pp_count_eq (n : Nat) : ∃ L : List (List (List Nat)), L.Nodup ∧ (∀ M, M ∈ L ↔ IsPPk n n M) ∧
    L.length = count (ppChildren n) n [] :=
  ⟨nodes (ppChildren n) n [], nodup_nodes_pp n n [], pp_leaves_iff n, length_nodes _ n []⟩

theorem pp_count_2 : count (ppChildren 2) 2 [] = 20 := by decide
theorem pp_count_3 : count (ppChildren 3) 3 [] = 980 := by decide

/-- The abstract theorem on the real plane-partition tree (n = 3): every N < 980 unranks to a path that ranks back to N. -/
theorem pp3_rank_unrank (N : Nat) (h : N < 980) :
    rank (ppChildren 3) 3 [] (unrank (ppChildren 3) 3 [] N) = N :=
  rank_unrank (ppChildren 3) 3 [] N (by rw [pp_count_3]; exact h)

set_option maxRecDepth 200000 in
/-- Exhaustive check for every N < 980 (kernel). -/
theorem pp3_roundtrip_all : (List.range 980).all (fun N => rank (ppChildren 3) 3 [] (unrank (ppChildren 3) 3 [] N) == N) = true := by decide



/-! ## 8. The top faces of the picture determine the stack (every n)

Viewed along the diagonal, the top face of the cube column over cell `(i,j)` at height `h i j` is drawn at the lattice point
`(i - h i j, j - h i j)`.  `Zpos n h` is the set of these n² positions.  `zpos_injective` says: two stacks (monotone height
functions on the n×n board) with the same set of top-face positions are the same stack.  So the picture of the top faces alone
already determines the stack, and with it the number N. -/

/-- A stack: heights are non-increasing along both rows and columns (an n×n plane partition). -/
def Mono (n : Nat) (h : Nat → Nat → Nat) : Prop :=
  (∀ i j, i + 1 < n → j < n → h (i + 1) j ≤ h i j) ∧ (∀ i j, i < n → j + 1 < n → h i (j + 1) ≤ h i j)

/-- Positions of the top faces in the picture. -/
def Zpos (n : Nat) (h : Nat → Nat → Nat) (u v : Int) : Prop :=
  ∃ i j, i < n ∧ j < n ∧ u = (i : Int) - h i j ∧ v = (j : Int) - h i j

theorem diag_le {n : Nat} {h : Nat → Nat → Nat} (hm : Mono n h) :
    ∀ (s i j : Nat), i + s < n → j + s < n → h (i + s) (j + s) ≤ h i j
  | 0, i, j, _, _ => by simp
  | s + 1, i, j, hi, hj => by
    have ih := diag_le hm s i j (by omega) (by omega)
    have a1 := hm.1 (i + s) (j + s + 1) (by omega) (by omega)
    have a2 := hm.2 (i + s) (j + s) (by omega) (by omega)
    show h (i + s + 1) (j + s + 1) ≤ h i j
    omega

theorem zpos_step {n : Nat} {h h' : Nat → Nat → Nat} (hm : Mono n h) (hm' : Mono n h')
    (hzp : ∀ u v, Zpos n h u v → Zpos n h' u v) (i j : Nat) (hi : i < n) (hj : j < n)
    (ih : ∀ a b, a < n → b < n → min a b < min i j → h a b = h' a b) : h i j ≤ h' i j := by
  obtain ⟨a, b, ha, hb, hu, hv⟩ := hzp _ _ ⟨i, j, hi, hj, rfl, rfl⟩
  by_cases hai : a < i
  · -- same diagonal, strictly earlier: heights agree there, but then the positions would clash
    have hbj : b < j := by omega
    have hmin : min a b < min i j := by omega
    have e := ih a b ha hb hmin
    have d := diag_le hm (i - a) a b (by omega) (by omega)
    have e1 : a + (i - a) = i := by omega
    have e2 : b + (i - a) = j := by omega
    rw [e1, e2] at d
    omega
  · have hbj : j ≤ b := by omega
    have d := diag_le hm' (a - i) i j (by omega) (by omega)
    have e1 : i + (a - i) = a := by omega
    have e2 : j + (a - i) = b := by omega
    rw [e1, e2] at d
    omega

/-- **Every n**: two stacks with the same set of top-face positions are equal. -/
theorem zpos_injective {n : Nat} {h h' : Nat → Nat → Nat} (hm : Mono n h) (hm' : Mono n h')
    (hz : ∀ u v, Zpos n h u v ↔ Zpos n h' u v) : ∀ i j, i < n → j < n → h i j = h' i j := by
  have main : ∀ B i j, i < n → j < n → min i j < B → h i j = h' i j := by
    intro B
    induction B with
    | zero => intro i j _ _ hlt; omega
    | succ B ih =>
      intro i j hi hj hB
      have ih' : ∀ a b, a < n → b < n → min a b < min i j → h a b = h' a b :=
        fun a b ha hb hlt => ih a b ha hb (by omega)
      have l1 := zpos_step hm hm' (fun u v => (hz u v).mp) i j hi hj ih'
      have l2 := zpos_step hm' hm (fun u v => (hz u v).mpr) i j hi hj (fun a b ha hb hl => (ih' a b ha hb hl).symm)
      omega
  intro i j hi hj
  exact main (min i j + 1) i j hi hj (by omega)

/-! ### Linking to the codec's leaves

`hOf M` reads the height function off a list-of-rows stack.  For every n, the leaves of the codec's tree (`IsPPk n n`) are
monotone height functions, so the theorem above applies: the leaf (hence the number N) is determined by the top-face picture. -/
def hOf (M : List (List Nat)) (i j : Nat) : Nat := ((M[i]?).getD [])[j]?.getD 0

theorem hOf_eq (M : List (List Nat)) (i j : Nat) (hi : i < M.length) (hj : j < M[i].length) :
    hOf M i j = M[i][j] := by
  simp [hOf, hi, hj]

theorem chain_get : ∀ (M : List (List Nat)), ChainB M → ∀ (i : Nat) (h : i + 1 < M.length),
    rowBelow (M[i]'(by omega)) (M[i + 1]) = true := by
  intro M
  induction M with
  | nil => intro _ i h; simp at h
  | cons p t ih =>
    intro hc i h
    cases t with
    | nil => simp at h
    | cons q t' =>
      cases i with
      | zero => simpa using hc.1
      | succ i =>
        have := ih hc.2 i (by simpa using h)
        simpa using this

theorem rowBelow_get (prev row : List Nat) (h : rowBelow prev row = true) (j : Nat)
    (hj : j < row.length) (hj' : j < prev.length) : row[j] ≤ prev[j] := by
  unfold rowBelow at h
  rw [List.all_eq_true] at h
  have hm : (row[j], prev[j]) ∈ List.zip row prev := by
    rw [List.mem_iff_getElem]
    exact ⟨j, by simp [List.length_zip]; omega, by simp⟩
  have := h _ hm
  simpa using this

theorem mono_of_pp (n : Nat) (M : List (List Nat)) (hM : IsPPk n n M) : Mono n (hOf M) := by
  obtain ⟨hlen, hrows, hchain⟩ := hM
  have rl : ∀ (i : Nat) (hi : i < n), (M[i]'(by omega)).length = n := fun i hi =>
    (hrows _ (List.getElem_mem _)).1
  refine ⟨?_, ?_⟩
  · intro i j hi hj
    have hi0 : i < M.length := by omega
    have hi1 : i + 1 < M.length := by omega
    rw [hOf_eq M (i + 1) j hi1 (by rw [rl (i + 1) hi]; exact hj), hOf_eq M i j hi0 (by rw [rl i (by omega)]; exact hj)]
    exact rowBelow_get _ _ (chain_get M hchain i hi1) j (by rw [rl (i + 1) hi]; exact hj) (by rw [rl i (by omega)]; exact hj)
  · intro i j hi hj
    have hi0 : i < M.length := by omega
    have hr := (hrows _ (List.getElem_mem hi0)).2.1
    rw [hOf_eq M i (j + 1) hi0 (by rw [rl i hi]; exact hj), hOf_eq M i j hi0 (by rw [rl i hi]; omega)]
    have := List.pairwise_iff_getElem.mp hr j (j + 1) (by rw [rl i hi]; omega) (by rw [rl i hi]; exact hj) (by omega)
    exact this

/-- **The top-face picture determines the leaf, for every n.**  If two leaves of the codec's tree (plane partitions of the
n-box) have the same set of top-face positions, they are the same plane partition. -/
theorem top_faces_determine_pp (n : Nat) (M M' : List (List Nat)) (hM : IsPPk n n M) (hM' : IsPPk n n M')
    (hz : ∀ u v, Zpos n (hOf M) u v ↔ Zpos n (hOf M') u v) : M = M' := by
  have heq := zpos_injective (mono_of_pp n M hM) (mono_of_pp n M' hM') hz
  have rl : ∀ (A : List (List Nat)), IsPPk n n A → ∀ (i : Nat) (hi : i < A.length), A[i].length = n := fun A hA i hi =>
    (hA.2.1 _ (List.getElem_mem hi)).1
  apply List.ext_getElem (by rw [hM.1, hM'.1])
  intro i hi hi'
  have hin : i < n := by rw [← hM.1]; exact hi
  apply List.ext_getElem (by rw [rl M hM i hi, rl M' hM' i hi'])
  intro j hj hj'
  have := heq i j hin (by rw [rl M hM i hi] at hj; exact hj)
  rwa [hOf_eq M i j hi hj, hOf_eq M' i j hi' hj'] at this

end VesicaCode
