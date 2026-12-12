/-!
# CurriPath Formal Verification (M6)

Machine-checked Lean 4 proof (complete proof, pure Lean 4 core, no Mathlib) of the
fundamental theorem of prerequisite DAGs:

  A finite directed graph `G` on `Fin n` admits a topological ordering
  if and only if `G` is acyclic (`HasTopoOrder G ↔ Acyclic G`).
-/

namespace CurriPath

/-- Non-empty directed path reachability in a finite graph on `Fin n`. -/
inductive Reach {n : Nat} (G : Fin n → Fin n → Bool) : Fin n → Fin n → Prop where
  | single {u v : Fin n} (h : G u v = true) : Reach G u v
  | step {u v w : Fin n} (h : G u v = true) (hr : Reach G v w) : Reach G u w

/-- Transitivity of directed reachability. -/
theorem reach_trans {n : Nat} {G : Fin n → Fin n → Bool} {u v w : Fin n}
    (h1 : Reach G u v) (h2 : Reach G v w) : Reach G u w := by
  induction h1 with
  | single huv => exact Reach.step huv h2
  | step huv _ ih => exact Reach.step huv (ih h2)

/-- A graph is acyclic iff no vertex can reach itself via a non-empty directed path. -/
def Acyclic {n : Nat} (G : Fin n → Fin n → Bool) : Prop :=
  ∀ u : Fin n, ¬ Reach G u u

/-- A graph has a topological ordering iff there is a rank function strictly increasing on every edge. -/
def HasTopoOrder {n : Nat} (G : Fin n → Fin n → Bool) : Prop :=
  ∃ pos : Fin n → Nat, ∀ u v : Fin n, G u v = true → pos u < pos v

/-- Along any non-empty path in a topologically ordered graph, `pos` strictly increases. -/
theorem reach_lt_of_topo {n : Nat} {G : Fin n → Fin n → Bool} {pos : Fin n → Nat}
    (hpos : ∀ u v : Fin n, G u v = true → pos u < pos v)
    {u v : Fin n} (hr : Reach G u v) : pos u < pos v := by
  induction hr with
  | single h => exact hpos _ _ h
  | step h _ ih => exact Nat.lt_trans (hpos _ _ h) ih

/-- Forward direction: existence of a topological ordering implies acyclicity. -/
theorem hasTopoOrder_implies_acyclic {n : Nat} (G : Fin n → Fin n → Bool) :
    HasTopoOrder G → Acyclic G := by
  rintro ⟨pos, hpos⟩ u hcyc
  exact Nat.lt_irrefl (pos u) (reach_lt_of_topo hpos hcyc)

/-- Count the number of natural numbers `i < m` satisfying predicate `P`. -/
noncomputable def countLe (m : Nat) (P : Nat → Prop) [DecidablePred P] : Nat :=
  match m with
  | 0 => 0
  | k + 1 => countLe k P + if P k then 1 else 0

theorem countLe_le_of_subset {m : Nat} {P Q : Nat → Prop}
    [DecidablePred P] [DecidablePred Q]
    (hsub : ∀ i < m, P i → Q i) :
    countLe m P ≤ countLe m Q := by
  induction m with
  | zero => exact Nat.le_refl 0
  | succ m ih =>
    simp only [countLe]
    have hle : countLe m P ≤ countLe m Q :=
      ih (fun i hi hp => hsub i (Nat.lt_succ_of_lt hi) hp)
    have hstep : (if P m then 1 else 0) ≤ (if Q m then 1 else 0) := by
      by_cases hp : P m
      · have hq : Q m := hsub m (Nat.lt_succ_self m) hp
        simp [hp, hq]
      · simp [hp]
    exact Nat.add_le_add hle hstep

theorem countLe_lt_of_strict_subset {m : Nat} {P Q : Nat → Prop}
    [DecidablePred P] [DecidablePred Q]
    (hsub : ∀ i < m, P i → Q i)
    {k : Nat} (hk : k < m) (hnp : ¬ P k) (hq : Q k) :
    countLe m P < countLe m Q := by
  induction m with
  | zero => exact absurd hk (Nat.not_lt_zero k)
  | succ m ih =>
    simp only [countLe]
    by_cases hkm : k = m
    · subst hkm
      have hle : countLe k P ≤ countLe k Q :=
        countLe_le_of_subset (fun i hi hp => hsub i (Nat.lt_succ_of_lt hi) hp)
      simp only [hnp, hq, ↓reduceIte]
      omega
    · have hklt : k < m := Nat.lt_of_le_of_ne (Nat.le_of_lt_succ hk) hkm
      have hlt : countLe m P < countLe m Q :=
        ih (fun i hi hp => hsub i (Nat.lt_succ_of_lt hi) hp) hklt
      have hstep : (if P m then 1 else 0) ≤ (if Q m then 1 else 0) := by
        by_cases hp : P m
        · have hq' : Q m := hsub m (Nat.lt_succ_self m) hp
          simp [hp, hq']
        · simp [hp]
      omega

/-- Backward direction: every acyclic finite graph has a topological ordering
    given by `pos u = |{ w : Fin n | Reach G w u }|` (strict ancestor count). -/
theorem acyclic_implies_hasTopoOrder {n : Nat} (G : Fin n → Fin n → Bool) :
    Acyclic G → HasTopoOrder G := by
  intro hacyc
  classical
  refine ⟨fun u => countLe n (fun i => ∃ hi : i < n, Reach G ⟨i, hi⟩ u), ?_⟩
  intro u v huv
  apply countLe_lt_of_strict_subset (k := u.val)
  · intro i _ ⟨hi, hwu⟩
    exact ⟨hi, reach_trans hwu (Reach.single huv)⟩
  · exact u.isLt
  · rintro ⟨_, huu⟩
    exact hacyc u huu
  · exact ⟨u.isLt, Reach.single huv⟩

/-- Main theorem (M6): A finite prerequisite graph has a topological ordering iff it is acyclic. -/
theorem hasTopoOrder_iff_acyclic {n : Nat} (G : Fin n → Fin n → Bool) :
    HasTopoOrder G ↔ Acyclic G :=
  ⟨hasTopoOrder_implies_acyclic G, acyclic_implies_hasTopoOrder G⟩

end CurriPath
