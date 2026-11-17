------------------------------- MODULE Design -------------------------------
\* Asking the workbench to design a spending policy from a description.
VARIABLES screen

vars == <<screen>>

Init == screen = "describe"

Ask == screen = "describe" /\ screen' = "drafting"
DraftCompiles == screen = "drafting" /\ screen' = "shown"
DraftInvalid == screen = "drafting" /\ screen' = "repairing"
RuleRepairs == screen = "repairing" /\ screen' = "shown"
ModelRepairs == screen = "repairing" /\ screen' = "shown"
CannotRepair == screen = "repairing" /\ screen' = "guardrail"
OffTopic == screen = "describe" /\ screen' = "guardrail"
AskAgain == screen \in {"shown", "guardrail"} /\ screen' = "describe"

Next == Ask \/ DraftCompiles \/ DraftInvalid \/ RuleRepairs \/ ModelRepairs \/ CannotRepair \/ OffTopic \/ AskAgain

Spec == Init /\ [][Next]_vars

Known == screen \in {"describe", "drafting", "repairing", "shown", "guardrail"}
=============================================================================
