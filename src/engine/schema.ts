import { z } from "zod";

// ─── Constants ────────────────────────────────────────────────

const ConstantSchema = z.object({
  value: z.union([z.number(), z.string(), z.boolean()]),
  unit: z.string().optional(),
  label: z.string().optional(),
});

// ─── Fields ───────────────────────────────────────────────────

const NumberFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("number"),
  unit: z.string(),
  allowedUnits: z.array(z.string()).optional(),
  required: z.boolean(),
  min: z.number().optional(),
  max: z.number().optional(),
  precision: z.number().optional(),
  helpText: z.string().optional(),
});

const IntegerFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("integer"),
  unit: z.string().optional(),
  required: z.boolean(),
  min: z.number().optional(),
  max: z.number().optional(),
  helpText: z.string().optional(),
});

const BooleanFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("boolean"),
  required: z.boolean(),
  helpText: z.string().optional(),
});

const EnumFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("enum"),
  options: z.array(z.object({ value: z.string(), label: z.string() })),
  required: z.boolean(),
  helpText: z.string().optional(),
});

const StringFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("string"),
  required: z.boolean(),
  maxLength: z.number().optional(),
  helpText: z.string().optional(),
});

export const FieldSchema = z.discriminatedUnion("type", [
  NumberFieldSchema,
  IntegerFieldSchema,
  BooleanFieldSchema,
  EnumFieldSchema,
  StringFieldSchema,
]);

// ─── Gates ────────────────────────────────────────────────────

const BooleanGateSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("boolean"),
  expected: z.boolean(),
  blocker: z.boolean(),
  failMessage: z.string(),
});

const AttestationGateSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("attestation"),
  expectedText: z.string(),
  blocker: z.boolean(),
  failMessage: z.string(),
});

const NumberCompareGateSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("numberCompare"),
  fieldRef: z.string(),
  operator: z.enum(["<", ">", "<=", ">=", "==", "!="]),
  value: z.number(),
  unit: z.string(),
  blocker: z.boolean(),
  failMessage: z.string(),
});

const GateSchema = z.discriminatedUnion("type", [
  BooleanGateSchema,
  AttestationGateSchema,
  NumberCompareGateSchema,
]);

// ─── Steps ────────────────────────────────────────────────────

const RoundingSpecSchema = z.object({
  mode: z.enum(["halfUp", "halfEven", "floor", "ceil", "truncate"]),
  decimals: z.number().optional(),
  increment: z.number().optional(),
});

const StepBranchSchema = z.union([
  z.object({ value: z.union([z.number(), z.string(), z.boolean()]) }),
  z.object({ expression: z.string() }),
]);

const ExpressionStepSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("expression"),
  expression: z.string(),
  unit: z.string().optional(),
  output: z.boolean(),
  round: RoundingSpecSchema.optional(),
  explain: z.string(),
});

const ConditionalStepSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("conditional"),
  condition: z.string(),
  then: StepBranchSchema,
  else: StepBranchSchema,
  unit: z.string().optional(),
  output: z.boolean(),
  round: RoundingSpecSchema.optional(),
  explain: z.string(),
});

const LookupStepSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.literal("lookup"),
  ref: z.string(),
  table: z.record(z.string(), z.number()),
  unit: z.string().optional(),
  output: z.boolean(),
  explain: z.string(),
});

const StepSchema = z.discriminatedUnion("type", [
  ExpressionStepSchema,
  ConditionalStepSchema,
  LookupStepSchema,
]);

// ─── Constraints ──────────────────────────────────────────────

const ConstraintThresholdSchema = z.union([z.number(), z.string()]);

const RangeConstraintSchema = z.object({
  id: z.string(),
  type: z.literal("range"),
  ref: z.string(),
  min: ConstraintThresholdSchema.optional(),
  max: ConstraintThresholdSchema.optional(),
  severity: z.enum(["warning", "hardStop"]),
  message: z.string(),
});

const CompareConstraintSchema = z.object({
  id: z.string(),
  type: z.literal("compare"),
  left: z.string(),
  operator: z.enum(["<", ">", "<=", ">=", "==", "!="]),
  right: ConstraintThresholdSchema,
  severity: z.enum(["warning", "hardStop"]),
  message: z.string(),
});

const ConstraintSchema = z.discriminatedUnion("type", [
  RangeConstraintSchema,
  CompareConstraintSchema,
]);

// ─── Metadata ─────────────────────────────────────────────────

const ProtocolMetadataSchema = z.object({
  displayName: z.string(),
  route: z.string(),
  substanceLabel: z.string(),
  description: z.string(),
  jurisdictionTags: z.array(z.string()),
  references: z.array(z.string()).optional(),
  evidenceBasis: z.string().optional(),
  scheduleClass: z
    .enum(["I", "II", "III", "IV", "V", "none"])
    .optional(),
  offLabel: z
    .object({
      isOffLabel: z.boolean(),
      description: z.string().optional(),
    })
    .optional(),
  highAlertMedication: z.boolean().optional(),
  hazardousDrug: z.boolean().optional(),
});

// ─── Protocol ─────────────────────────────────────────────────

export const ProtocolSchema = z.object({
  protocolId: z.string(),
  version: z.string(),
  metadata: ProtocolMetadataSchema,
  fields: z.array(FieldSchema),
  constants: z.record(z.string(), ConstantSchema),
  gates: z.array(GateSchema),
  steps: z.array(StepSchema),
  constraints: z.array(ConstraintSchema),
  summaryTemplate: z.array(z.string()).optional(),
});

// ─── Test Vector ──────────────────────────────────────────────

export const TestVectorSchema = z.object({
  id: z.string(),
  protocolRef: z.string(),
  description: z.string(),
  gates: z.record(z.string(), z.union([z.boolean(), z.string(), z.number()])),
  inputs: z.record(
    z.string(),
    z.object({
      value: z.union([z.number(), z.string(), z.boolean()]),
      unit: z.string().optional(),
    })
  ),
  expect: z.object({
    outputs: z
      .record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
      .optional(),
    intermediates: z
      .record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
      .optional(),
    warnings: z.array(z.string()).optional(),
    hardStops: z.array(z.string()).optional(),
    gateFailures: z.array(z.string()).optional(),
  }),
});
