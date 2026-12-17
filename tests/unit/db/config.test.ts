import { describe, expect, it } from "vitest";
import { databaseConfig } from "@/lib/db/config";

const testUrl = "mysql://aurum_test_app:ficticio@127.0.0.1:3307/aurum_test";
const devUrl = "mysql://aurum_dev_app:exemplo@127.0.0.1:3306/aurum_dev";
const parse = (value?: string) => databaseConfig("test", { DATABASE_TEST_URL: value });

describe("destino local do MySQL", () => {
  it("DB-13 não usa desenvolvimento nem o ambiente herdado como fallback", () => {
    expect(() =>
      databaseConfig("test", { DATABASE_URL: devUrl }, { DATABASE_TEST_URL: testUrl }),
    ).toThrow();
  });

  it.each([
    "",
    "invalida",
    devUrl,
    testUrl.replace("mysql:", "postgres:"),
    testUrl.replace("3307", "3306"),
    testUrl.replace("/aurum_test", "/aurum_dev"),
    testUrl.replace("aurum_test_app", "root"),
    testUrl.replace("127.0.0.1", "localhost"),
    testUrl.replace("127.0.0.1", "127.1"),
    testUrl + "?socketPath=/tmp/foo",
    testUrl + "#frag",
    testUrl.replace("ficticio", "CHANGE_ME_TEST"),
    ...["", "%", "%FF", "%00", "%0A", "x@y", "x/y", "x#y", "x?y"].map((p) =>
      testUrl.replace("ficticio", p),
    ),
  ])("DB-14 a DB-17 rejeita configuração inválida #%#", (url) => {
    expect(() => parse(url)).toThrow(/DATABASE_TEST_URL/);
  });

  it("rejeita ambiente herdado conflitante", () => {
    expect(() =>
      databaseConfig("dev", { DATABASE_URL: devUrl }, { DATABASE_URL: testUrl }),
    ).toThrow();
  });

  it("decodifica caracteres especiais uma única vez", () => {
    const password = "a#@:/+$%23? ç";
    expect(parse(testUrl.replace("ficticio", encodeURIComponent(password))).password).toBe(
      password,
    );
  });

  it("DB-23 não imprime a URL nem a senha ao rejeitar uma configuração", () => {
    expect(() => parse(devUrl)).toThrow(
      /^Configuração local ausente ou inválida em DATABASE_TEST_URL\.$/,
    );
  });
});
