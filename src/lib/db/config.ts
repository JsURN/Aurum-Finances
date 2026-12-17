// Contrato local da Fase 04-A. O chamador escolhe o ambiente, nunca a própria URL.
export const targets = {
  dev: { variable: "DATABASE_URL", file: ".env.development.local", port: 3306 },
  test: { variable: "DATABASE_TEST_URL", file: ".env.test.local", port: 3307 },
} as const;

export type DbTarget = keyof typeof targets;
type Environment = Record<string, string | undefined>;

export function databaseConfig(target: DbTarget, values: Environment, inherited: Environment = {}) {
  const { variable, port } = targets[target];
  const database = `aurum_${target}`;
  const user = `${database}_app`;
  const url = values[variable];

  // Compare a autoridade original para impedir normalização de IPs, caminhos e parâmetros.
  const prefix = `mysql://${user}:`;
  const suffix = `@127.0.0.1:${port}/${database}`;
  const invalid = new Error(`Configuração local ausente ou inválida em ${variable}.`);
  if (!url || (inherited[variable] !== undefined && inherited[variable] !== url)) throw invalid;
  if (!url.startsWith(prefix) || !url.endsWith(suffix)) throw invalid;
  const encoded = url.slice(prefix.length, -suffix.length);
  if (!/^(?:[a-zA-Z0-9._~-]|%[a-fA-F0-9]{2})+$/.test(encoded)) throw invalid;

  let password: string;
  try {
    password = decodeURIComponent(encoded);
  } catch {
    throw invalid;
  }
  if (!password.trim() || /[\x00-\x1f\x7f]|^CHANGE_ME|^PASSWORD$/i.test(password)) throw invalid;

  return { host: "127.0.0.1", port, database, user, password };
}
