#!/usr/bin/env node
// Ponte exclusiva de dbExecute para a CLI 7.10.1. Nunca encaminhar SQL arbitrário.
import { execFile, spawn } from "node:child_process";
import { mkdtempSync, rmdirSync } from "node:fs";
import { createServer } from "node:net";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { ensure, migrationSource, publicUrl, readCommand } from "./migration-policy.mjs";
import { privateFile, testService } from "./test-service.mjs";

// mysqlsh já vem na imagem. O canal do daemon local termina no loopback do
// próprio mysqld. Nenhuma senha passa por um argumento ou arquivo temporário.
const relay = `
import os, socket, select
s = socket.socket(socket.AF_INET)
s.settimeout(10)
s.connect(("127.0.0.1",3306))
with open("/var/lib/mysql/public_key.pem", "rb") as f:
    expected = f.read().rstrip(bytes([0,10,13]))
auth = True
while True:
    ready, _, _ = select.select([0, s], [], [], 10)
    if not ready: break
    if 0 in ready:
        data = os.read(0, 65536)
        if not data: break
        s.sendall(data)
    if s in ready:
        if auth:
            header = s.recv(4, socket.MSG_WAITALL)
            if len(header) != 4: break
            size = int.from_bytes(header[:3], 'little')
            if not 0 < size <= 65536: break
            payload = s.recv(size, socket.MSG_WAITALL)
            if len(payload) != size: break
            if payload[0] == 0:
                auth = False
            elif header[3] == 0:
                if payload[0] != 10 or b"caching_sha2_password" not in payload: break
            elif payload[0] != 1:
                break
            elif payload[1:] not in (bytes([3]), bytes([4])):
                if payload[1:].rstrip(bytes([0,10,13])) != expected: break
            data = header + payload
        else:
            data = s.recv(65536)
        if not data: break
        while data: data = data[os.write(1, data):]
`;

async function execute(role, service) {
  const password = privateFile(".local/db/test/" + role);
  ensure(/^[a-f0-9]{64}$/.test(password));
  const dir = mkdtempSync("/tmp/aurum-");
  const path = join(dir, "mysql.sock");
  const server = createServer();
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const relays = [];
  server.maxConnections = 1;
  let connected = false;
  server.on("connection", (socket) => {
    connected = true;
    const child = spawn(
      "docker",
      [
        "exec",
        "-i",
        "--user",
        "mysql",
        service.id,
        "mysqlsh",
        "--no-defaults",
        "--py",
        "--no-wizard",
        "--quiet-start=2",
        "-e",
        relay,
      ],
      { stdio: ["pipe", "pipe", "ignore"], timeout: 15000, signal: controller.signal },
    );
    relays.push(new Promise((resolve) => child.once("close", resolve)));
    socket.once("close", () => child.stdin.end());
    socket.on("error", () => socket.destroy());
    child.stdin.on("error", () => socket.destroy());
    child.on("error", () => socket.destroy());
    socket.pipe(child.stdin);
    child.stdout.pipe(socket);
  });
  try {
    server.listen(path);
    await once(server, "listening");
    const command = readCommand(role, password, service.uuid, path);
    const result = await new Promise((accept, reject) => {
      const child = execFile(
        command.binary,
        command.args,
        { timeout: 15000, signal: controller.signal, env: { PATH: process.env.PATH } },
        (error, stdout) => (error ? reject(error) : accept(stdout)),
      );
      child.stdin.on("error", reject);
      child.stdin.end(command.input);
    });
    const reply = JSON.parse(result);
    ensure(
      connected && reply.id === 1 && reply.jsonrpc === "2.0" && "result" in reply && !reply.error,
    );
    return { jsonrpc: "2.0", id: 1, result: {} };
  } finally {
    server.close();
    stop();
    await Promise.all(relays);
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    rmdirSync(dir);
  }
}

try {
  const role = process.env.AURUM_ROLE;
  const url = publicUrl(role);
  ensure(process.argv.length === 4 && process.argv[2] === "--datasource");
  const source = JSON.parse(process.argv[3]);
  const expected = migrationSource(role, source.url, source.shadowDatabaseUrl);
  ensure(Object.keys(source).length === Object.keys(expected).length);
  const input = createInterface({ input: process.stdin });
  const { value: line, done } = await input[Symbol.asyncIterator]().next();
  ensure(!done);
  const request = JSON.parse(line);
  ensure(
    request.jsonrpc === "2.0" &&
      request.id === 1 &&
      request.method === "dbExecute" &&
      request.params.script === "SELECT 1" &&
      request.params.datasourceType.tag === "url" &&
      request.params.datasourceType.url === url,
  );
  const service = testService();
  ensure(service.id === process.env.AURUM_CONTAINER && service.uuid === process.env.AURUM_UUID);
  const reply = await execute(role, service);
  process.stdout.write(JSON.stringify(reply) + "\n");
  process.stdin.destroy();
} catch {
  process.stdin.destroy();
  console.error("Falha na prova restrita da CLI.");
  process.exitCode = 1;
}
