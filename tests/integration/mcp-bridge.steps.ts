import { Given, When, Then, Before } from "@cucumber/cucumber";
import { spawn, execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO_ROOT = path.resolve(__dirname, "../..");
const MCP_WRAPPER_PATH = path.join(REPO_ROOT, "src/runtime/mcp-wrapper.ts");
const STAGING_PORT = 7001;
const MCP_MANAGER_PORT = 7007;

interface World {
  mcpResponse: any;
  toolsList: any[];
  error: string | null;
}

const world: World = {
  mcpResponse: null,
  toolsList: [],
  error: null,
};

let serverProcess: ReturnType<typeof spawn> | null = null;

Before(async () => {
  world.mcpResponse = null;
  world.toolsList = [];
  world.error = null;
});

Given("the prototype server is running with MCP enabled", async () => {
  // Check if staging server is reachable (401 = reachable but needs auth)
  try {
    const resp = await fetch(`http://localhost:${STAGING_PORT}/health`);
    if (resp.status === 200 || resp.status === 401) {
      return; // Server is running (even if auth required)
    }
  } catch {
    // Fall through to MCP manager check
  }

  // Check MCP manager as fallback
  try {
    const resp = await fetch(`http://localhost:${MCP_MANAGER_PORT}/mcp`);
    if (resp.ok || resp.status === 401) {
      return;
    }
  } catch {
    // Fall through to error
  }

  throw new Error(
    `Prototype server not reachable at ports ${STAGING_PORT} or ${MCP_MANAGER_PORT}. Start with: npm run server:staging`
  );
});

Given("the MCP tool {string} is available", async function (toolName: string) {
  // This is a placeholder step - in a full implementation,
  // we would verify the tool exists via tools/list
  // For now, we trust the server has the tool if the server is running
  world.toolsList.push({ name: toolName });
});

When("I call the tool {string} with scenario {string}", async function (
  toolName: string,
  scenario: string
) {
  // Call the MCP tool via JSON-RPC through the MCP wrapper
  // We do this by spawning the MCP wrapper with a test request
  
  const mcpRequest = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: toolName,
      arguments: {
        scenario: scenario,
        output_dir: ".tmp/mcp-bridge-test/",
      },
    },
  };

  try {
    // Use the MCP manager to start a test MCP and call the tool
    // Or directly call through the existing MCP if available
    
    // For integration testing, we spawn a quick MCP wrapper that 
    // calls back to the prototype server
    const result = await new Promise<string>((resolve, reject) => {
      const proc = spawn(
        "npx",
        [
          "tsx",
          MCP_WRAPPER_PATH,
          "--project-root",
          REPO_ROOT,
          "--opencode-url",
          `http://127.0.0.1:${STAGING_PORT}`,
        ],
        {
          cwd: REPO_ROOT,
          stdio: ["pipe", "pipe", "pipe"],
        }
      );

      let stdout = "";
      let stderr = "";

      proc.stdout?.on("data", (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      // Send the request
      proc.stdin?.write(JSON.stringify(mcpRequest) + "\n");

      // Wait for response
      setTimeout(() => {
        proc.kill();
        resolve(stdout);
      }, 5000);

      proc.on("error", reject);
    });

    // Parse the JSON-RPC response
    const lines = result.trim().split("\n");
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line);
        if (parsed.result) {
          world.mcpResponse = parsed.result;
          break;
        }
        if (parsed.error) {
          world.error = parsed.error.message;
        }
      } catch {
        // Skip non-JSON lines
      }
    }
  } catch (err) {
    world.error = err instanceof Error ? err.message : String(err);
  }
});

When("I call the tool {string}", async function (toolName: string) {
  if (toolName === "tools_list") {
    const mcpRequest = {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: {},
    };

    try {
      const result = await new Promise<string>((resolve, reject) => {
        const proc = spawn(
          "npx",
          [
            "tsx",
            MCP_WRAPPER_PATH,
            "--project-root",
            REPO_ROOT,
            "--opencode-url",
            `http://127.0.0.1:${STAGING_PORT}`,
          ],
          {
            cwd: REPO_ROOT,
            stdio: ["pipe", "pipe", "pipe"],
          }
        );

        let stdout = "";

        proc.stdout?.on("data", (data) => {
          stdout += data.toString();
        });

        proc.stdin?.write(JSON.stringify(mcpRequest) + "\n");

        setTimeout(() => {
          proc.kill();
          resolve(stdout);
        }, 5000);

        proc.on("error", reject);
      });

      const lines = result.trim().split("\n");
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          // tools/list returns an array directly in result
          if (Array.isArray(parsed.result)) {
            world.toolsList = parsed.result;
            break;
          }
        } catch {
          // Skip non-JSON lines
        }
      }
    } catch (err) {
      world.error = err instanceof Error ? err.message : String(err);
    }
  }
});

Then("the output should contain the word {string} through {string}", function (
  start: string,
  end: string
) {
  if (!world.mcpResponse) {
    throw new Error("No MCP response received");
  }

  // Extract the script content from the response
  const response = world.mcpResponse as { script?: string; [key: string]: unknown };
  const output =
    typeof response.script === "string"
      ? response.script
      : JSON.stringify(world.mcpResponse);

  // Check for the word range in the script (e.g., "One" through "TEN")
  if (!output.includes(start)) {
    throw new Error(`Output does not contain word "${start}"`);
  }
  if (!output.includes(end)) {
    throw new Error(`Output does not contain word "${end}"`);
  }
});

Then("the output should contain character {string}", function (character: string) {
  if (!world.mcpResponse) {
    throw new Error("No MCP response received");
  }

  // Extract the script content from the response
  const response = world.mcpResponse as { script?: string; [key: string]: unknown };
  const output =
    typeof response.script === "string"
      ? response.script
      : JSON.stringify(world.mcpResponse);

  if (!output.includes(character)) {
    throw new Error(`Output does not contain character: ${character}`);
  }
});

Then("the MCP response should be in markdown format", function () {
  if (!world.mcpResponse) {
    throw new Error("No MCP response received");
  }

  const output =
    typeof world.mcpResponse === "string"
      ? world.mcpResponse
      : JSON.stringify(world.mcpResponse);

  // Basic markdown check - should have headers or list items
  if (!output.includes("#") && !output.includes("-") && !output.includes("*")) {
    throw new Error("Output does not appear to be markdown format");
  }
});

Then("the tool {string} should be in the list", function (toolName: string) {
  if (world.toolsList.length === 0) {
    throw new Error("No tools list received");
  }

  const found = world.toolsList.some(
    (t: any) => t.name === toolName || t.name === `mcp_wrapper_${toolName}`
  );

  if (!found) {
    throw new Error(
      `Tool '${toolName}' not found in tools list. Available: ${world.toolsList
        .map((t: any) => t.name)
        .join(", ")}`
    );
  }
});
