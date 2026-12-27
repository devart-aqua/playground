const ROBLOX_GLOBALS = ['Instance', 'Vector3', 'Color3', 'CFrame', 'game', 'workspace'] as const;

export interface RobloxAnalysisSource {
  code: string;
  prefixLines: number;
}

export function createRobloxAnalysisSource(code: string): RobloxAnalysisSource {
  const declarations = ROBLOX_GLOBALS
    .filter((name) => new RegExp(`\\b${name}\\b`).test(code))
    .map((name) => `local ${name}: any = nil`);

  if (declarations.length === 0) {
    return { code, prefixLines: 0 };
  }

  const directive = code.match(/^--![^\r\n]*/)?.[0];
  const body = directive ? code.slice(directive.length).replace(/^\r?\n/, '') : code;
  const prefix = declarations.join('\n');
  const source = directive
    ? `${directive}\n${prefix}\n${body}`
    : `${prefix}\n${body}`;

  return { code: source, prefixLines: declarations.length };
}
