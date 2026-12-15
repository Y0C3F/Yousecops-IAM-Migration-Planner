const assert = require("assert");
const K = require("../assets/js/knowledge.js");
const E = require("../assets/js/engine.js");

// 1. B.13 Jeu 1: 4 waves, 39 days total, critical path ann -> iga -> erp -> fin, +5d on ann -> 44d
const jeu1 = E.parseCsvText(K.SCENARIOS.b13_jeu1.csv);
const plan1 = E.analyzePlan(jeu1);
assert.strictEqual(plan1.waves.length, 4, "Jeu 1 must produce 4 waves");
assert.deepStrictEqual(plan1.waves[0].componentIds, ["ann", "hr"]);
assert.deepStrictEqual(plan1.waves[1].componentIds, ["idp", "iga", "pam"]);
assert.deepStrictEqual(plan1.waves[2].componentIds, ["crm", "erp"]);
assert.deepStrictEqual(plan1.waves[3].componentIds, ["fin"]);
assert.strictEqual(plan1.totalDays, 39, "Total duration must be 39 days");
assert.deepStrictEqual(plan1.criticalPath, ["ann", "iga", "erp", "fin"]);

const delayRes = E.simulateDelay(jeu1, "ann", 5);
assert.strictEqual(delayRes.newTotalDays, 44, "+5d on ann must push project to 44 days");
assert.strictEqual(delayRes.deltaDays, 5);

// 2. B.13 Jeu 2: Cycle {iga, itsm} detected & break suggested on governance
const jeu2 = E.parseCsvText(K.SCENARIOS.b13_cycle.csv);
const plan2 = E.analyzePlan(jeu2);
assert.strictEqual(plan2.cycles.length, 1, "Must detect 1 cycle");
assert.deepStrictEqual(plan2.cycles[0].ids, ["iga", "itsm"]);
assert.ok(plan2.cycles[0].suggestedBreaks[0].includes("governance"), "Must suggest breaking governance edge");

// 3. B.13 Jeu 3: Validation errors & warnings
const badComps = [
  { id: "a", name: "A", type: "app", dependsOn: [{ targetId: "a", type: "auth" }, { targetId: "zzz", type: "data" }], protocol: "SAML", owner: "X", criticality: 9, complexity: 3, durationDays: -2 },
  { id: "a", name: "Dup", type: "other", dependsOn: [], protocol: "NONE", owner: "X", criticality: 3, complexity: 3, durationDays: 1 },
  { id: "iso", name: "Isolated", type: "other", dependsOn: [], protocol: "NONE", owner: "X", criticality: 3, complexity: 3, durationDays: 2 }
];
const issues = E.validate(badComps);
const codes = new Set(issues.map((i) => i.code));
assert.ok(codes.has("DUP_ID") && codes.has("SELF_DEP") && codes.has("UNKNOWN_DEP") && codes.has("BAD_CRIT") && codes.has("NEG_DUR") && codes.has("ISOLATED"));

// 4. Formula injection neutralization
assert.strictEqual(E.sanitizeCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
assert.strictEqual(E.sanitizeCell("+cmd|'/C calc'!A0"), "'+cmd|'/C calc'!A0");
assert.strictEqual(E.sanitizeCell("@evil"), "'@evil");
assert.strictEqual(E.sanitizeCell("Normal text"), "Normal text");

// 5. 2000-node performance benchmark (< 1000ms)
const perfNodes = Array.from({ length: 2000 }, (_, i) => ({
  id: `n${String(i).padStart(4, "0")}`,
  name: `Node ${i}`,
  type: "app",
  dependsOn: i > 0 ? [{ targetId: `n${String(i - 1).padStart(4, "0")}`, type: "auth" }] : [],
  protocol: "OIDC",
  owner: "IAM",
  criticality: 3,
  complexity: 3,
  durationDays: 2
}));
const t0 = Date.now();
const perfPlan = E.analyzePlan(perfNodes);
const dt = Date.now() - t0;
assert.strictEqual(perfPlan.waves.length, 2000);
assert.ok(dt < 1000, `2000 nodes took ${dt}ms (must be < 1000ms)`);

// 6. Contextual dependency suggestions
const sugComps = [
  { id: "pam1", name: "Coffre PAM", type: "pam", dependsOn: [], protocol: "LDAP", owner: "Sec", criticality: 5, complexity: 3, durationDays: 5 },
  { id: "sa1", name: "Compte Service Fin", type: "service_account", dependsOn: [], protocol: "API", owner: "Fin", criticality: 4, complexity: 3, durationDays: 3 }
];
const sugs = E.suggestDependencies(sugComps);
assert.ok(sugs.some((s) => s.fromId === "sa1" && s.targetId === "pam1" && s.depType === "secrets"), "Must suggest pam1:secrets for service_account");

console.log(`ALL ENGINE TESTS PASSED (2000-node chain computed in ${dt}ms)`);
