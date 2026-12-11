import { normalizeSearchText } from '../data/hcmUniversities.js';

const searchableDocumentFields = [
  'searchText',
  'title',
  'description',
  'originalName',
  'university',
  'faculty',
  'major',
  'subject',
  'documentType',
  'keywords',
  'ownerName'
];

const accentVariants = {
  a: 'aàáạảãâầấậẩẫăằắặẳẵ',
  e: 'eèéẹẻẽêềếệểễ',
  i: 'iìíịỉĩ',
  o: 'oòóọỏõôồốộổỗơờớợởỡ',
  u: 'uùúụủũưừứựửữ',
  y: 'yỳýỵỷỹ',
  d: 'dđ'
};

function escapeRegexCharacter(character) {
  return character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function splitSearchTerms(value) {
  return [...new Set(
    normalizeSearchText(value)
      .split(/\s+/)
      .map((term) => term.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
      .filter(Boolean)
  )];
}

export function buildAccentInsensitivePattern(value) {
  const compact = normalizeSearchText(value).replace(/\s+/g, '');
  return Array.from(compact, (character) => {
    const variants = accentVariants[character];
    return variants ? `[${variants}]` : escapeRegexCharacter(character);
  }).join('\\s*');
}

export function buildDocumentSearchClauses(terms, ownerIdsByTerm = new Map()) {
  return terms.map((term) => {
    const pattern = buildAccentInsensitivePattern(term);
    const matches = searchableDocumentFields.map((field) => ({
      [field]: { $regex: pattern, $options: 'i' }
    }));
    const ownerIds = ownerIdsByTerm.get(term) || [];
    if (ownerIds.length) matches.push({ owner: { $in: ownerIds } });
    return { $or: matches };
  });
}
