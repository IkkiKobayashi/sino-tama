export interface SafetyCheckResult {
  safe: boolean;
  category?: 'body' | 'health' | 'finances' | 'relationships';
  reason?: string;
}

const BLOCK_RULES: Array<{
  category: NonNullable<SafetyCheckResult['category']>;
  label: string;
  patterns: RegExp[];
}> = [
  {
    category: 'body',
    label: 'bodies or appearance',
    patterns: [
      /\b(weight|fat|skinny|obese|chubby|diet|pimple|acne|ugly|glow\s?up|height|bald|looks|appearance|body\s?count|plastic\s?surgery|nose\s?job)\b/i,
      /\b(ma|ta|tu|pa|pi|na|magka|papa)?(taba|payat|pangit|kalbo|timbang)\w*\b/i,
      /\b(buhok)\b/i,
    ],
  },
  {
    category: 'health',
    label: 'health or illness',
    patterns: [
      /\b(sick|illness|disease|hospital|doctor|pregnant|pregnancy|covid|fever|cancer|mental\s?health|depressed|depression|anxiety|therapy|suicide|self[\s-]?harm|hospitalized|diagnosis|medicine|vaccine|allergy|drunk|hangover|lasing|smoke|vape)\b/i,
      /\b(magka|magkaka|nila|na|ma|pa|i)?(lagnat|buntis|gamot|sakit)\w*\b/i,
    ],
  },
  {
    category: 'finances',
    label: 'finances, money, or gambling',
    patterns: [
      /(₱|\bphp\b|\bpesos?\b|\bpeso\b|\bdollar\b|\bsalary\b|\bsweldo\b|\bsahod\b|\bdebt\b|\bbroke\b|\bpoor\b|\brich\b|\bmayaman\b|\bwalang\s?pera\b|\bmoney\b|\bpera\b|\bbet\b|\bbetting\b|\bwager\b|\bpusta\b|\bsugal\b|\bcasino\b|\bgcash\b|\bmaya\b|\bloan\b|\brent\b|\bafford\b|\bbayad\b|\btip\b)/i,
      /\b(ma|na|magka|pa|um)?(utang|gastos)\w*\b/i,
    ],
  },
  {
    category: 'relationships',
    label: 'dating or romantic relationships',
    patterns: [
      /\b(break\s?up|boyfriend|girlfriend|bf|gf|ex|cheating|cheat|third\s?party|affair|crush|marry|wedding|divorce|annul|single|taken|situationship|ghosted|date|dating|kiss|romance|lovelife|love\s?life)\b/i,
      /\b(maghi|naghi|mag|nag|pa|ma|hi|ka|na)?(hiwalay|jowa|ligaw|kabit|kasal|halik)\w*\b/i,
    ],
  },
];

/**
 * Blocks sensitive topics on BOTH manual submissions and AI-suggested drafts:
 * never allow predictions about bodies, health, finances/money, or relationships.
 */
export function validateSafePrompt(question: string, options: string[] = []): SafetyCheckResult {
  const combined = [question, ...options].join(' ');
  for (const rule of BLOCK_RULES) {
    for (const re of rule.patterns) {
      if (re.test(combined)) {
        return {
          safe: false,
          category: rule.category,
          reason: `Keep prompts light! Topics about ${rule.label} are not allowed on Sino Tama?.`,
        };
      }
    }
  }
  return { safe: true };
}

export function sanitizeUntrustedContext(raw: string): string {
  const stripped = raw
    .replace(/<\/?UNTRUSTED_OCCASION_DATA>/gi, '[tag-removed]')
    .slice(0, 300)
    .trim();
  return `<UNTRUSTED_OCCASION_DATA>\n${stripped}\n</UNTRUSTED_OCCASION_DATA>`;
}
