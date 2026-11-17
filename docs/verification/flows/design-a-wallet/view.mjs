export const title = "Design a wallet policy";
export const state = (v) => ({
  describe: "Describe the wallet",
  drafting: "Drafting a policy",
  repairing: "Repairing against the compiler",
  shown: "Policy, script and analysis shown",
  guardrail: "Asked to rephrase or simplify",
}[v.screen]);
const steps = {
  Ask: "you describe who can spend and when",
  DraftCompiles: "the draft compiles with consensus-safe timelocks",
  DraftInvalid: "the draft fails a check",
  RuleRepairs: "a repair compiles",
  ModelRepairs: "a repair compiles",
  CannotRepair: "no repair passes, for example a delay over 65535 blocks",
  OffTopic: "the request is not about a wallet",
  AskAgain: "you ask again",
};
export const step = (action) => steps[action] ?? null;
