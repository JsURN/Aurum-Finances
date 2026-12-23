import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import offline from "../../../prisma.config";
import {
  checkEnvironment,
  checkGrants,
  checkPasswords,
  checkSession,
  checkSpace,
  grant,
  migrationSource,
  publicUrl,
  readCommand,
  sqlMode,
  writerGrants,
} from "../../../scripts/db/migration-policy.mjs";
import { checkContainer } from "../../../scripts/db/test-service.mjs";

it("mantém validação e geração sem datasource nem segredos", () => {
  expect(offline.schema).toBe("prisma/schema.prisma");
  expect(offline.datasource).toBeUndefined();
});

const author = publicUrl("author");
const shadow = publicUrl("shadow");
const deploy = publicUrl("deploy");

it("reserva a shadow explícita para autoria e exclui a senha das URLs", () => {
  expect(migrationSource("author", author, shadow)).toEqual({
    url: author,
    shadowDatabaseUrl: shadow,
  });
  expect(migrationSource("deploy", deploy, undefined)).toEqual({ url: deploy });
  expect(() => migrationSource("deploy", deploy, shadow)).toThrow();
  for (const url of [author, shadow, deploy]) expect(new URL(url).password).toBe("");
  for (const role of ["writer", "app", "root", "dev", "production"])
    expect(() => publicUrl(role)).toThrow();
});

it("recusa colisões, ausência e redirecionamento da shadow", () => {
  for (const url of [
    author,
    deploy,
    undefined,
    shadow.replace("aurum_shadow", "aurum_dev"),
    shadow + "?socket=/tmp/other",
  ]) {
    expect(() => migrationSource("author", author, url)).toThrow();
  }
});

it("rejeita host, perfil, porta, banco e usuário incompatíveis sem conexão", () => {
  for (const url of [
    author.replace("3307", "3306"),
    author.replace("127.0.0.1", "prod.invalid"),
    author.replace("aurum_author_ddl", "root"),
    author.replace("/aurum_author", "/aurum_dev"),
    author + "#fragment",
  ]) {
    expect(() => migrationSource("author", url, shadow)).toThrow();
  }
  for (const env of [
    { NODE_ENV: "production" },
    { DOCKER_HOST: "tcp://prod.invalid" },
    { COMPOSE_PROFILES: "dev" },
    { PRISMA_SCHEMA_ENGINE_BINARY: "other" },
    { DATABASE_TEST_URL: "" },
    { SHADOW_DATABASE_URL: author },
    { DEBUG: "*" },
  ])
    expect(() => checkEnvironment(env)).toThrow();
});

it("recusa senhas ausentes, repetidas ou incompletas", () => {
  const distinct = ["a", "b", "c", "d", "e"].map((s) => s.repeat(64));
  expect(() => checkPasswords(distinct)).not.toThrow();
  for (const values of [[], distinct.slice(1), [...distinct, distinct[0]], [...distinct, "short"]])
    expect(() => checkPasswords(values)).toThrow();
});

it("não reproduz o conteúdo de uma variável inválida", () => {
  const marker = "VALOR_SIMULADO_PRIVADO";
  expect(() => checkEnvironment({ DATABASE_URL: marker })).toThrow(
    /^Verificação de segurança do mysql-test recusada\.$/,
  );
});

it("limita DROP à shadow e recusa curingas, globais, DML extra e repasse", () => {
  const usage = "GRANT USAGE ON *.* TO `aurum_test_deploy`@`%`";
  const allowed = grant("deploy")!;
  expect(allowed).toContain("`aurum\\_test`.*");
  expect(grant("author")).not.toContain("DROP");
  expect(grant("shadow")).toContain("DROP");
  expect(allowed).not.toMatch(/DROP|UPDATE|DELETE|GRANT OPTION/);
  for (const extra of [
    allowed + " WITH GRANT OPTION",
    allowed.replace("\\_", "_"),
    allowed.replace("SELECT", "SELECT, DELETE"),
    allowed.replace("`aurum\\_test`", "*"),
  ]) {
    expect(() => checkGrants("deploy", [usage, extra])).toThrow();
  }
  expect(() => checkGrants("deploy", [usage, allowed, grant("author")])).toThrow();
});

it("só prepara DML para as sete tabelas mapeadas e recusa o histórico", () => {
  expect(grant("writer")).toBeNull();
  const tables = Array.from(
    readFileSync("prisma/schema.prisma", "utf8").matchAll(/@@map\("(\w+)"\)/g),
    (m) => m[1],
  );
  const grants = writerGrants(tables);
  expect(grants).toHaveLength(7);
  for (const sql of grants)
    expect(sql).toMatch(
      /^GRANT SELECT, INSERT, UPDATE, DELETE ON `aurum_test`\.`\w+` TO `aurum_test_writer`@`%`$/,
    );
  for (const bad of [
    [],
    tables.slice(1),
    [...tables, "_prisma_migrations"],
    [...tables.slice(1), "_prisma_migrations"],
  ])
    expect(() => writerGrants(bad)).toThrow();
});

it("compara a sessão inteira mesmo com o UUID compartilhado", () => {
  const uuid = "00000000-0000-0000-0000-000000000001";
  const row = [
    uuid,
    "8.4.13",
    "InnoDB",
    "utf8mb4",
    "utf8mb4_0900_ai_ci",
    "SYSTEM",
    "UTC",
    0,
    sqlMode,
    0,
    "NONE",
    "aurum_test",
    "aurum_test_probe@127.0.0.1",
  ];
  expect(() => checkSession(row, uuid, "probe")).not.toThrow();
  for (const i of row.keys())
    expect(() =>
      checkSession(
        row.map((v, j) => (i === j ? "incompatível" : v)),
        uuid,
        "probe",
      ),
    ).toThrow();
});

it("interrompe abaixo da reserva ou diante de capacidade diferente", () => {
  checkSpace(393216, 131072);
  expect(() => checkSpace(393217, 131071)).toThrow();
  expect(() => checkSpace(393216, 131073)).toThrow();
});

it("rejeita montagem persistente, serviço incorreto ou publicação externa", () => {
  const labels = {
    "com.docker.compose.service": "mysql-test",
    "com.docker.compose.project": "aurum-finances",
    "com.docker.compose.project.working_dir": process.cwd(),
    "com.docker.compose.config-hash": "test",
  };
  const info = {
    State: { Running: true, Health: { Status: "healthy" } },
    Config: {
      Labels: labels,
      Image:
        "mysql:8.4.13.1@sha256:2eefa37102820b382a2655dd5f0d3c237dc9e7101881cf8606f0552b134676ac",
    },
    NetworkSettings: {
      Networks: { "aurum-finances_test-net": {} },
      Ports: { "3306/tcp": [{ HostIp: "127.0.0.1", HostPort: "3307" }] },
    },
    HostConfig: { Tmpfs: { "/var/lib/mysql": "size=512m", "/run/aurum": "mode=0700,size=1m" } },
    Mounts: [
      ["scripts/db/init.sh", "/docker-entrypoint-initdb.d/aurum.sh"],
      ["scripts/db/start.sh", "/opt/aurum/start.sh"],
      [".local/db/test/root", "/run/secrets/root"],
      [".local/db/test/probe", "/run/secrets/probe"],
      [".local/db/test/app", "/run/secrets/app"],
    ].map(([source, Destination]) => ({
      Type: "bind",
      RW: false,
      Source: process.cwd() + "/" + source,
      Destination,
    })),
  };
  checkContainer(info, "test");
  expect(() => checkContainer(info, "other")).toThrow();
  expect(() =>
    checkContainer(
      { ...info, Mounts: [{ Type: "volume", Destination: "/var/lib/mysql" }] },
      "test",
    ),
  ).toThrow();
  expect(() => checkContainer({ ...info, HostConfig: { Tmpfs: {} } }, "test")).toThrow();
  expect(() =>
    checkContainer(
      {
        ...info,
        Mounts: info.Mounts.map((m) => ({ ...m, Source: m.Source.replace("/test/", "/dev/") })),
      },
      "test",
    ),
  ).toThrow();
  info.NetworkSettings.Ports["3306/tcp"][0]!.HostIp = "0.0.0.0";
  expect(() => checkContainer(info, "test")).toThrow();
  info.NetworkSettings.Ports["3306/tcp"][0]!.HostIp = "127.0.0.1";
  labels["com.docker.compose.service"] = "mysql-dev";
  expect(() => checkContainer(info, "test")).toThrow();
});

it("confina o marcador fictício à entrada do motor e fixa uma única leitura", () => {
  const marker = "abcd".repeat(16);
  const uuid = "00000000-0000-0000-0000-000000000001";
  const path = "/tmp/aurum-aBc123/mysql.sock";
  for (const role of ["author", "shadow", "deploy"]) {
    const { binary, args, input } = readCommand(role, marker, uuid, path);
    expect([binary, ...args].join(" ")).not.toContain(marker);
    expect(args).toEqual(["--datasource", "{}"]);
    const { params, method } = JSON.parse(input);
    expect(method).toBe("dbExecute");
    expect(params.datasourceType.url).toContain(marker);
    expect(params.script).toMatch(/^SELECT [^;]+$/);
    expect(params.script).not.toContain(marker);
  }
  expect(() => readCommand("writer", marker, uuid, path)).toThrow();
  expect(() => readCommand("author", marker, uuid, path + "&other=x")).toThrow();
  expect(() => readCommand("author", marker, "inválido", path)).toThrow();
});
