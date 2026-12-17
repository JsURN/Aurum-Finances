import { execFileSync } from "node:child_process";
import { createPublicKey, randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { databaseConfig, targets } from "../../src/lib/db/config.ts";

const [target, command] = process.argv.slice(2);
const compose = (...args) =>
  execFileSync(
    "docker",
    ["compose", "--env-file", "/dev/null", "-f", "compose.yaml", "-p", "aurum-finances", ...args],
    { encoding: "utf8" },
  );

function prepareCredentials() {
  const { file, variable, port } = targets[target];
  const dir = `.local/db/${target}`;
  const files = ["app", "root", "probe"].map((name) => `${dir}/${name}`);
  const paths = [...files, file];
  for (const path of [...paths, `${dir}/public.pem`]) {
    execFileSync("git", ["check-ignore", "-q", "--", path]);
  }
  for (const folder of [".local", ".local/db", dir]) {
    if (!existsSync(folder)) mkdirSync(folder, { mode: 0o700 });
    const info = lstatSync(folder);
    if (!info.isDirectory() || (folder !== ".local" && info.mode & 0o077)) {
      throw new Error("Verifique os diretórios privados do MySQL (0700).");
    }
  }

  if (!paths.some(existsSync)) {
    if (process.env[variable] !== undefined) throw new Error(`Conflito em ${variable}.`);
    if (target === "dev" && compose("volumes", "--quiet").trim()) {
      throw new Error("Volume existente sem credenciais. Restaure os arquivos originais.");
    }
    const options = { mode: 0o600, flag: "wx" };
    const passwords = files.map(() => randomBytes(32).toString("hex"));
    files.forEach((path, i) => writeFileSync(path, passwords[i], options));
    const url = `mysql://aurum_${target}_app:${passwords[0]}@127.0.0.1:${port}/aurum_${target}`;
    writeFileSync(file, `${variable}="${url}"\n`, options);
  }

  for (const path of paths) {
    const info = lstatSync(path);
    if (!info.isFile() || info.mode & 0o077) {
      throw new Error("Verifique os arquivos privados (0600).");
    }
  }
  const passwords = files.map((path) => readFileSync(path, "utf8"));
  const config = databaseConfig(target, parseEnv(readFileSync(file, "utf8")), process.env);
  if (
    passwords.some((p) => !/^[0-9a-f]{64}$/.test(p)) ||
    new Set(passwords).size !== 3 ||
    passwords[0] !== config.password
  ) {
    throw new Error("Credenciais locais inconsistentes.");
  }
  const other = target === "dev" ? "test" : "dev";
  for (const path of files) {
    const peer = path.replace(`/${target}/`, `/${other}/`);
    if (existsSync(peer) && passwords.includes(readFileSync(peer, "utf8"))) {
      throw new Error("Os ambientes precisam de senhas distintas.");
    }
  }
}

function main() {
  if (target === "status") {
    console.log(compose("--profile", "test", "ps", "--all", "mysql-dev", "mysql-test"));
    return;
  }
  if (!["dev", "test"].includes(target)) throw new Error("Ambiente desconhecido.");
  const service = `mysql-${target}`;
  if (command === "down") {
    compose("stop", service);
    return;
  }
  if (command !== "up") throw new Error("Operação desconhecida.");
  prepareCredentials();
  compose("up", "--detach", "--wait", "--wait-timeout", "150", service);

  // Canal local do daemon, sem solicitar a chave pelo protocolo MySQL.
  const pem = compose("exec", "-T", service, "cat", "/var/lib/mysql/public_key.pem");
  if (createPublicKey(pem).asymmetricKeyType !== "rsa") throw new Error("Chave RSA inválida.");
  const path = `.local/db/${target}/public.pem`;
  if (existsSync(path) && (!lstatSync(path).isFile() || lstatSync(path).nlink !== 1)) {
    throw new Error("Destino de chave inválido.");
  }
  writeFileSync(path, pem, { mode: 0o600 });
  console.log(`${service} saudável. Chave pública local sincronizada.`);
}

try {
  main();
} catch (error) {
  // Nunca reproduza saída de subprocessos ou conteúdo de arquivos de credenciais.
  const reason =
    error.constructor === Error && !error.code && !("status" in error)
      ? error.message
      : (error.code ?? "");
  console.error("Falha no MySQL local. Consulte docs/DATABASE.md.", reason);
  process.exitCode = 1;
}
