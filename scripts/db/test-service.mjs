import { spawnSync } from "node:child_process";
import { readFileSync, lstatSync } from "node:fs";
import { resolve } from "node:path";
import { checkGrants, checkSession, checkSpace, ensure, settingsSql } from "./migration-policy.mjs";

export function run(binary, args, options = {}) {
  const result = spawnSync(binary, args, {
    encoding: "utf8",
    stdio: "pipe",
    timeout: 30000,
    ...options,
  });
  ensure(!result.error && result.status === 0);
  return result.stdout.trim();
}

export function docker(...args) {
  return run("docker", args);
}

export function privateFile(path) {
  const info = lstatSync(path);
  ensure(
    info.isFile() &&
      info.uid === process.getuid() &&
      info.nlink === 1 &&
      (info.mode & 0o777) === 0o600,
  );
  return readFileSync(path, "utf8");
}

export function checkContainer(info, hash) {
  const labels = info.Config.Labels;
  ensure(info.State.Running && info.State.Health.Status === "healthy");
  ensure(
    info.Config.Image ===
      "mysql:8.4.13.1@sha256:2eefa37102820b382a2655dd5f0d3c237dc9e7101881cf8606f0552b134676ac",
  );
  ensure(
    labels["com.docker.compose.service"] === "mysql-test" &&
      labels["com.docker.compose.project"] === "aurum-finances" &&
      labels["com.docker.compose.project.working_dir"] === process.cwd() &&
      labels["com.docker.compose.config-hash"] === hash,
  );
  const networks = Object.keys(info.NetworkSettings.Networks);
  ensure(networks.length === 1 && networks[0] === "aurum-finances_test-net");
  const ports = info.NetworkSettings.Ports["3306/tcp"];
  ensure(ports.length === 1 && ports[0].HostIp === "127.0.0.1" && ports[0].HostPort === "3307");
  ensure(
    info.HostConfig.Tmpfs["/var/lib/mysql"] === "size=512m" &&
      info.HostConfig.Tmpfs["/run/aurum"] === "mode=0700,size=1m",
  );
  const mounts = [
    ["scripts/db/init.sh", "/docker-entrypoint-initdb.d/aurum.sh"],
    ["scripts/db/start.sh", "/opt/aurum/start.sh"],
    ...["app", "probe", "root"].map((name) => [".local/db/test/" + name, "/run/secrets/" + name]),
  ];
  ensure(
    info.Mounts.length === mounts.length &&
      mounts.every(([file, target]) =>
        info.Mounts.some(
          (m) =>
            m.Type === "bind" &&
            m.RW === false &&
            m.Source === resolve(file) &&
            m.Destination === target,
        ),
      ),
  );
}

export function testService() {
  ensure(!Object.keys(process.env).some((key) => /^(DOCKER|COMPOSE)_/.test(key)));
  ensure(
    docker("context", "inspect", "--format", "{{.Endpoints.docker.Host}}") ===
      "unix:///var/run/docker.sock",
  );
  const compose = (...args) =>
    docker(
      "compose",
      "--env-file",
      "/dev/null",
      "-f",
      "compose.yaml",
      "-p",
      "aurum-finances",
      "--profile",
      "test",
      ...args,
    );
  const id = compose("ps", "--quiet", "mysql-test");
  ensure(/^[0-9a-f]{64}$/.test(id));
  const [, hash] = compose("config", "--hash", "mysql-test").split(" ");
  ensure(/^[a-f0-9]{64}$/.test(hash));
  const [info] = JSON.parse(docker("inspect", id));
  checkContainer(info, hash);
  const exec = (...args) => docker("exec", id, ...args);
  const [type, , used, free] = exec("df", "-kP", "/var/lib/mysql").split("\n")[1].split(/\s+/);
  ensure(type === "tmpfs");
  checkSpace(Number(used), Number(free));
  const pem = privateFile(".local/db/test/public.pem");
  ensure(exec("cat", "/var/lib/mysql/public_key.pem") === pem.trim());
  const [values, ...grants] = exec(
    "mysql",
    "--defaults-extra-file=/run/aurum/probe.cnf",
    "--protocol=TCP",
    "--host=127.0.0.1",
    "--raw",
    "-NBe",
    settingsSql + "; SHOW GRANTS",
  ).split("\n");
  const [uuid] = values.split("\t");
  checkSession(values.split("\t"), uuid, "probe");
  checkGrants("probe", grants);
  return { id, uuid, pem, used: Number(used) };
}
