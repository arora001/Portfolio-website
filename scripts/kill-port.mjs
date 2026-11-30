import { execSync } from "node:child_process";

// Get ports to kill from CLI arguments, PORT env, or default to 3000
const args = process.argv.slice(2);
const targetPorts = args.length > 0
  ? args.map(Number).filter((n) => !isNaN(n) && n > 0)
  : [Number(process.env.PORT) || 3000];

function killPort(port) {
  try {
    const isWindows = process.platform === "win32";
    if (isWindows) {
      let output = "";
      try {
        output = execSync(`netstat -ano -p tcp | findstr :${port}`, { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] });
      } catch {
        output = "";
      }
      const pids = output
        .split("\n")
        .map((line) => line.trim().split(/\s+/).pop())
        .filter((pid) => pid && /^\d+$/.test(pid) && pid !== "0");
      const uniquePids = [...new Set(pids)];
      if (uniquePids.length === 0) {
        console.log(`[kill-port] Port ${port} is free.`);
        return;
      }
      for (const pid of uniquePids) {
        try {
          execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
          console.log(`[kill-port] Killed process ${pid} on port ${port}`);
        } catch {}
      }
      return;
    }

    // macOS & Linux
    let pids = [];
    try {
      const output = execSync(`lsof -ti :${port}`, { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] });
      pids = output
        .trim()
        .split("\n")
        .map((p) => p.trim())
        .filter(Boolean);
    } catch {
      // lsof returns exit code 1 if no process is listening
      pids = [];
    }

    if (pids.length === 0) {
      console.log(`[kill-port] Port ${port} is free.`);
      return;
    }

    for (const pid of pids) {
      try {
        process.kill(Number(pid), "SIGKILL");
        console.log(`[kill-port] Killed process ${pid} on port ${port}`);
      } catch {
        // Process might have already exited
      }
    }
    console.log(`[kill-port] Port ${port} is now free.`);
  } catch {
    // Non-fatal, allow next command to proceed
    console.log(`[kill-port] Checked port ${port}.`);
  }
}

for (const port of targetPorts) {
  killPort(port);
}
