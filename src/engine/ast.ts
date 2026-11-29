import type { ASTNode } from "./types";

/** Every identifier an expression reads, in first-appearance order. */
export function identifiers(node: ASTNode, out: string[] = []): string[] {
  switch (node.type) {
    case "identifier":
      if (!out.includes(node.name)) out.push(node.name);
      break;
    case "unary":
      identifiers(node.operand, out);
      break;
    case "binary":
      identifiers(node.left, out);
      identifiers(node.right, out);
      break;
  }
  return out;
}
