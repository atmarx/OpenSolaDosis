import Decimal from "./decimal";

// ─── Protocol ─────────────────────────────────────────────────

export interface Protocol {
  protocolId: string;
  version: string;
  metadata: ProtocolMetadata;
  fields: Field[];
  constants: Record<string, Constant>;
  gates: Gate[];
  steps: Step[];
  constraints: Constraint[];
  summaryTemplate?: string[];
}

export interface ProtocolMetadata {
  displayName: string;
  route: string;
  substanceLabel: string;
  description: string;
  jurisdictionTags: string[];
  /** Where the numbers come from.  Required (non-empty) unless `demonstration` is true. */
  references?: string[];
  evidenceBasis?: string;
  /** Fictional protocol for exercising the engine.  Shown with a demo label. */
  demonstration?: boolean;
  scheduleClass?: "I" | "II" | "III" | "IV" | "V" | "none";
  offLabel?: {
    isOffLabel: boolean;
    description?: string;
  };
  highAlertMedication?: boolean;
  hazardousDrug?: boolean;
}

// ─── Fields ───────────────────────────────────────────────────

export type Field =
  | NumberField
  | IntegerField
  | BooleanField
  | EnumField
  | StringField;

export interface NumberField {
  id: string;
  label: string;
  type: "number";
  unit: string;
  allowedUnits?: string[];
  required: boolean;
  min?: number;
  max?: number;
  precision?: number;
  helpText?: string;
}

export interface IntegerField {
  id: string;
  label: string;
  type: "integer";
  unit?: string;
  required: boolean;
  min?: number;
  max?: number;
  helpText?: string;
}

export interface BooleanField {
  id: string;
  label: string;
  type: "boolean";
  required: boolean;
  helpText?: string;
}

export interface EnumField {
  id: string;
  label: string;
  type: "enum";
  options: { value: string; label: string }[];
  required: boolean;
  helpText?: string;
}

export interface StringField {
  id: string;
  label: string;
  type: "string";
  required: boolean;
  maxLength?: number;
  helpText?: string;
}

// ─── Constants ────────────────────────────────────────────────

export interface Constant {
  value: number | string | boolean;
  unit?: string;
  label?: string;
}

// ─── Gates ────────────────────────────────────────────────────

export type Gate = BooleanGate | AttestationGate | NumberCompareGate;

export interface BooleanGate {
  id: string;
  label: string;
  type: "boolean";
  expected: boolean;
  blocker: boolean;
  failMessage: string;
}

export interface AttestationGate {
  id: string;
  label: string;
  type: "attestation";
  expectedText: string;
  blocker: boolean;
  failMessage: string;
}

export interface NumberCompareGate {
  id: string;
  label: string;
  type: "numberCompare";
  fieldRef: string;
  operator: "<" | ">" | "<=" | ">=" | "==" | "!=";
  value: number;
  unit: string;
  blocker: boolean;
  failMessage: string;
}

// ─── Steps ────────────────────────────────────────────────────

export type Step = ExpressionStep | ConditionalStep | LookupStep;

export interface ExpressionStep {
  id: string;
  label: string;
  type: "expression";
  expression: string;
  unit?: string;
  output: boolean;
  round?: RoundingSpec;
  explain: string;
}

export interface ConditionalStep {
  id: string;
  label: string;
  type: "conditional";
  condition: string;
  then: StepBranch;
  else: StepBranch;
  unit?: string;
  output: boolean;
  round?: RoundingSpec;
  explain: string;
}

export interface LookupStep {
  id: string;
  label: string;
  type: "lookup";
  ref: string;
  table: Record<string, number>;
  unit?: string;
  output: boolean;
  explain: string;
}

export type StepBranch =
  | { value: number | string | boolean }
  | { expression: string };

export interface RoundingSpec {
  mode: "halfUp" | "halfEven" | "floor" | "ceil" | "truncate";
  decimals?: number;
  increment?: number;
}

// ─── Constraints ──────────────────────────────────────────────

export type ConstraintThreshold = number | string;

export type Constraint = RangeConstraint | CompareConstraint;

export interface RangeConstraint {
  id: string;
  type: "range";
  ref: string;
  min?: ConstraintThreshold;
  max?: ConstraintThreshold;
  severity: "warning" | "hardStop";
  message: string;
}

export interface CompareConstraint {
  id: string;
  type: "compare";
  left: string;
  operator: "<" | ">" | "<=" | ">=" | "==" | "!=";
  right: ConstraintThreshold;
  severity: "warning" | "hardStop";
  message: string;
}

// ─── Scope & Evaluation ──────────────────────────────────────

export type ScopeValue = Decimal | string | boolean;
export type Scope = Map<string, ScopeValue>;

// ─── Expression AST ──────────────────────────────────────────

export type ASTNode =
  | NumberLiteral
  | BooleanLiteral
  | StringLiteral
  | IdentifierNode
  | UnaryNode
  | BinaryNode;

export interface NumberLiteral {
  type: "number";
  value: string; // stored as string for Decimal construction
}

export interface BooleanLiteral {
  type: "boolean";
  value: boolean;
}

export interface StringLiteral {
  type: "string";
  value: string;
}

export interface IdentifierNode {
  type: "identifier";
  name: string;
}

export interface UnaryNode {
  type: "unary";
  operator: "!" | "-";
  operand: ASTNode;
}

export interface BinaryNode {
  type: "binary";
  operator:
    | "+"
    | "-"
    | "*"
    | "/"
    | "=="
    | "!="
    | "<"
    | ">"
    | "<="
    | ">="
    | "&&"
    | "||";
  left: ASTNode;
  right: ASTNode;
}

// ─── Token ────────────────────────────────────────────────────

export interface Token {
  type:
    | "number"
    | "boolean"
    | "string"
    | "identifier"
    | "operator"
    | "paren"
    | "eof";
  value: string;
  pos: number;
}

// ─── Transcript ──────────────────────────────────────────────

export interface TranscriptEntry {
  stepId: string;
  label: string;
  expression: string;
  substituted: string;
  result: string;
  rounded?: string;
  roundingSpec?: RoundingSpec;
  explain: string;
  branchTaken?: "then" | "else";
}

export interface ConversionEntry {
  fieldId: string;
  label: string;
  enteredValue: string;
  enteredUnit: string;
  convertedValue: string;
  canonicalUnit: string;
  factor: string;
}

export interface ConstraintResult {
  constraintId: string;
  passed: boolean;
  severity: "warning" | "hardStop";
  message: string;
  details: string;
}

// ─── Run Result ──────────────────────────────────────────────

export interface RunResult {
  /** OpenSolaDosis engine release that produced this result. */
  engineVersion: string;
  sessionId: string;
  timestamp: string;
  protocolId: string;
  protocolVersion: string;
  protocolHash: string;
  gateResults: GateResult[];
  fieldInputs: Record<string, { value: string; unit?: string }>;
  /** Every unit conversion applied to an input, in field order. */
  conversions: ConversionEntry[];
  /** Empty when a hard stop fired; see withheldOutputs. */
  outputs: Record<string, ScopeValue>;
  /** Present only on a hard stop: the values that were refused. */
  withheldOutputs?: Record<string, ScopeValue>;
  intermediates: Record<string, ScopeValue>;
  transcript: TranscriptEntry[];
  constraintResults: ConstraintResult[];
  warnings: string[];
  hardStops: string[];
  error?: string;
}

export interface GateResult {
  gateId: string;
  passed: boolean;
  blocker: boolean;
  response: boolean | string | number;
  /** For numberCompare gates: the comparison as evaluated, in the gate's unit. */
  details?: string;
}

// ─── Validated Protocol (with build-time hash) ───────────────

export interface ValidatedProtocol extends Protocol {
  _hash: string;
}

// ─── Intake Form ─────────────────────────────────────────────

export interface IntakeForm {
  formId: string;
  version: string;
  metadata: IntakeFormMetadata;
  sections: IntakeSection[];
  summaryTemplate: string[];
}

export interface IntakeFormMetadata {
  displayName: string;
  description: string;
  category?: string;
  jurisdictionTags: string[];
}

export interface IntakeSection {
  id: string;
  title: string;
  description?: string;
  fields: Field[];
}

export interface ValidatedIntakeForm extends IntakeForm {
  _hash: string;
}

export interface IntakeFormResult {
  sessionId: string;
  timestamp: string;
  formId: string;
  formVersion: string;
  formHash: string;
  responses: Record<string, { value: string; unit?: string }>;
}

// ─── Test Vector ─────────────────────────────────────────────

export interface TestVector {
  id: string;
  protocolRef: string;
  description: string;
  gates: Record<string, boolean | string | number>;
  inputs: Record<string, { value: number | string | boolean; unit?: string }>;
  expect: {
    outputs?: Record<string, number | string | boolean>;
    intermediates?: Record<string, number | string | boolean>;
    warnings?: string[];
    hardStops?: string[];
    gateFailures?: string[];
  };
}
