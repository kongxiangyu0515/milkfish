// Fold only one-code-unit numeric glyphs. Whole-string NFKC can expand other
// characters (e.g. ㍿) and invalidate the UTF-16 offsets used for source evidence.
export function numericView(text: string): string {
  return text.replace(/[０-９＋－．％～＜＞＝]|(?<=[0-9０-９])，(?=[0-9０-９]{3}(?![0-9０-９]))/g, c => c.normalize("NFKC"));
}

export const signedNumber = String.raw`(?:[+\-−负]\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const unit = String.raw`(?:[%‰]|[万亿]?(?:美元|美金|港币|港元|人民币|元)|[万亿]|年|个月|天|岁|倍)`;
const endpoint = "第?" + signedNumber;
const separator = String.raw`\s*(?:至|到|~|—|–|-)\s*`;
const rangeEnd = "\\s*" + unit + "?" + separator + endpoint;
export const quantity = new RegExp(endpoint + "(?:" + rangeEnd + ")?\\s*" + unit, "g");
const range = new RegExp("^" + endpoint + rangeEnd + "\\s*" + unit + "$");

export function isNumericRange(text: string): boolean {
  return range.test(numericView(text.trim()));
}

/** Comparators must never be discarded by a template that displays equality. */
export function hasBound(text: string): boolean {
  return /(?:约为?|至多|最多|至少|高于|低于|不到|不超过|将近|接近|超过|不足|近|[<>]=?|[≤≥])\s*[+负−-]?\s*\d/.test(numericView(text));
}
