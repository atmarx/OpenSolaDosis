import { z } from "zod";

// ─── Identifiers ──────────────────────────────────────────────
// Names end up in expressions, file paths and generated code, so they are
// restricted at the schema, not escaped downstream.

export const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lowercase letters, digits and single hyphens");
export const SemVer = z.string().regex(/^\d+\.\d+\.\d+$/, "must be MAJOR.MINOR.PATCH");
export const Ident = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "must be a plain identifier");

// ─── Constants ────────────────────────────────────────────────

const ConstantSchema = z.strictObject({
  value: z.union([z.number(), z.string(), z.boolean()]),
  unit: z.string().optional(),
  label: z.string().optional(),
});

// ─── Fields ───────────────────────────────────────────────────

const NumberFieldSchema = z.strictObject({
  id: Ident,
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

const IntegerFieldSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("integer"),
  unit: z.string().optional(),
  required: z.boolean(),
  min: z.number().optional(),
  max: z.number().optional(),
  helpText: z.string().optional(),
});

const BooleanFieldSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("boolean"),
  required: z.boolean(),
  helpText: z.string().optional(),
});

const EnumFieldSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("enum"),
  options: z.array(z.strictObject({
    // Printed between quotes in transcripts, so no '"' or '\\'.
    value: z.string().min(1).regex(/^[^"\\]*$/, "enum values can't contain '\"' or '\\'"),
    label: z.string(),
  })),
  required: z.boolean(),
  helpText: z.string().optional(),
});

const StringFieldSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("string"),
  required: z.boolean(),
  maxLength: z.number().int().positive().optional(),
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

const BooleanGateSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("boolean"),
  expected: z.boolean(),
  blocker: z.boolean(),
  failMessage: z.string(),
});

const AttestationGateSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("attestation"),
  expectedText: z.string(),
  blocker: z.boolean(),
  failMessage: z.string(),
});

const NumberCompareGateSchema = z.strictObject({
  id: Ident,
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

const RoundingSpecSchema = z
  .strictObject({
    mode: z.enum(["halfUp", "halfEven", "floor", "ceil", "truncate"]),
    decimals: z.number().int().min(0).max(20).optional(),
    increment: z.number().positive().optional(),
  })
  .refine((r) => (r.decimals === undefined) !== (r.increment === undefined), {
    message: "rounding needs exactly one of 'decimals' or 'increment'",
  });

const StepBranchSchema = z.union([
  z.strictObject({ value: z.union([z.number(), z.string(), z.boolean()]) }),
  z.strictObject({ expression: z.string() }),
]);

const ExpressionStepSchema = z.strictObject({
  id: Ident,
  label: z.string(),
  type: z.literal("expression"),
  expression: z.string(),
  unit: z.string().optional(),
  output: z.boolean(),
  round: RoundingSpecSchema.optional(),
  explain: z.string(),
});

const ConditionalStepSchema = z.strictObject({
  id: Ident,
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

const LookupStepSchema = z.strictObject({
  id: Ident,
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

const RangeConstraintSchema = z.strictObject({
  id: Ident,
  type: z.literal("range"),
  ref: z.string(),
  min: ConstraintThresholdSchema.optional(),
  max: ConstraintThresholdSchema.optional(),
  severity: z.enum(["warning", "hardStop"]),
  message: z.string(),
});

const CompareConstraintSchema = z.strictObject({
  id: Ident,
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

const ProtocolMetadataSchema = z.strictObject({
  displayName: z.string(),
  route: z.string(),
  substanceLabel: z.string(),
  description: z.string(),
  jurisdictionTags: z.array(z.string()),
  references: z.array(z.string().min(1)).optional(),
  evidenceBasis: z.string().optional(),
  demonstration: z.boolean().optional(),
  scheduleClass: z
    .enum(["I", "II", "III", "IV", "V", "none"])
    .optional(),
  offLabel: z
    .strictObject({
      isOffLabel: z.boolean(),
      description: z.string().optional(),
    })
    .optional(),
  highAlertMedication: z.boolean().optional(),
  hazardousDrug: z.boolean().optional(),
});

// ─── Protocol ─────────────────────────────────────────────────

export const ProtocolSchema = z
  .strictObject({
    protocolId: Slug,
    version: SemVer,
    metadata: ProtocolMetadataSchema,
    fields: z.array(FieldSchema),
    constants: z.record(Ident, ConstantSchema),
    gates: z.array(GateSchema),
    steps: z.array(StepSchema),
    constraints: z.array(ConstraintSchema),
    summaryTemplate: z.array(z.string()).optional(),
  })
  .superRefine((p, ctx) => {
    // FDA's Non-Device CDS Criterion 4 turns on the HCP being able to review
    // the basis for a recommendation.  A real protocol has to say where its
    // numbers come from; only a declared demonstration may skip that.
    if (p.metadata.demonstration) return;
    if (!p.metadata.references || p.metadata.references.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["metadata", "references"],
        message: "non-demonstration protocols must cite at least one reference for their numbers",
      });
    }
    if (!p.metadata.evidenceBasis?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["metadata", "evidenceBasis"],
        message: "non-demonstration protocols must state their evidence basis",
      });
    }
  });

// ─── Test Vector ──────────────────────────────────────────────

export const TestVectorSchema = z.strictObject({
  id: z.string().min(1),
  protocolRef: z.string(),
  description: z.string(),
  gates: z.record(z.string(), z.union([z.boolean(), z.string(), z.number()])),
  inputs: z.record(
    z.string(),
    z.strictObject({
      value: z.union([z.number(), z.string(), z.boolean()]),
      unit: z.string().optional(),
    })
  ),
  expect: z.strictObject({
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
