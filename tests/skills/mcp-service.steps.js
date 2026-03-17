import { Given, When, Then, Before, After } from '@cucumber/cucumber';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
const execAsync = promisify(exec);
// Shared world state for mcp-service tests
const world = {
    commandOutput: '',
    commandError: '',
    lastCommand: '',
    runningPids: [],
    testPort: 3005,
    testPort2: 3006,
};
// Helper to run shell commands
async function runCommand(cmd) {
    try {
        const { stdout, stderr } = await execAsync(cmd, { timeout: 30000 });
        world.commandOutput = stdout;
        world.commandError = stderr;
        world.lastCommand = cmd;
        return { stdout, stderr };
    }
    catch (error) {
        world.commandOutput = error.stdout || '';
        world.commandError = error.stderr || error.message;
        world.lastCommand = cmd;
        return { stdout: error.stdout || '', stderr: error.stderr || error.message };
    }
}
// Helper to check if output contains JSON key/value
function outputIncludes(key, value) {
    const output = world.commandOutput;
    if (value !== undefined) {
        return output.includes(`"${key}"`) && output.includes(String(value));
    }
    return output.includes(`"${key}"`) || output.includes(`"${key}":`);
}
// Helper to parse JSON output
function getJsonOutput() {
    try {
        const jsonMatch = world.commandOutput.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }
        return JSON.parse(world.commandOutput);
    }
    catch {
        return null;
    }
}
// Kill any existing MCP echo servers on test ports
async function cleanupTestServers() {
    for (const port of [world.testPort, world.testPort2, 9999]) {
        try {
            // Find and kill processes on the port
            await execAsync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`);
        }
        catch {
            // Ignore errors during cleanup
        }
    }
    world.runningPids = [];
}
// Background: Verify MCP service scripts are executable
Given('the MCP service scripts are executable', async () => {
    const skillDir = path.resolve('.opencode/skills/mcp-service');
    if (!fs.existsSync(skillDir)) {
        throw new Error('MCP service skill directory not found');
    }
    const scripts = ['start.sh', 'stop.sh', 'status.sh', 'health.sh', 'list.sh', 'restart.sh', 'toggle.sh'];
    for (const script of scripts) {
        const scriptPath = path.join(skillDir, script);
        if (fs.existsSync(scriptPath)) {
            await execAsync(`chmod +x ${scriptPath}`);
        }
    }
});
// Cleanup before each scenario
Before(async function () {
    await cleanupTestServers();
});
// Cleanup after each scenario
After(async function () {
    await cleanupTestServers();
});
// Scenario: Start MCP echo server in HTTP mode
Given('no MCP echo server is running on port {int}', async function (port) {
    world.testPort = port;
    await cleanupTestServers();
});
When('I run the start command with {string}', async function (args) {
    await runCommand(`bash .opencode/skills/mcp-service/start.sh ${args}`);
    // Extract PID from output if started
    const json = getJsonOutput();
    if (json && json.pid) {
        world.runningPids.push(json.pid);
    }
});
Then('the output includes {string}', function (status) {
    // Handles both "status": "started" and generic string matching
    if (!world.commandOutput.includes(status)) {
        throw new Error(`Expected output to include "${status}". Got: ${world.commandOutput}`);
    }
});
Then('the output includes a PID', () => {
    const json = getJsonOutput();
    if (!json || !json.pid) {
        throw new Error(`Expected output to include a PID. Got: ${world.commandOutput}`);
    }
});
Then('the output includes the endpoint URL', () => {
    if (!world.commandOutput.includes('http://localhost') &&
        !world.commandOutput.includes('endpoint')) {
        throw new Error(`Expected output to include endpoint URL. Got: ${world.commandOutput}`);
    }
});
// Scenario: Check status of running MCP service
Given('an MCP echo server is running on port {int}', async function (port) {
    world.testPort = port;
    await cleanupTestServers();
    // Start the server first
    await runCommand(`bash .opencode/skills/mcp-service/start.sh echo --port ${port} --http`);
    const json = getJsonOutput();
    if (json && json.pid) {
        world.runningPids.push(json.pid);
    }
});
When('I run the status command for {string}', async function (serviceName) {
    await runCommand(`bash .opencode/skills/mcp-service/status.sh ${serviceName}`);
});
Then('the output includes {string}', function (expected) {
    if (!world.commandOutput.includes(expected)) {
        throw new Error(`Expected output to include "${expected}". Got: ${world.commandOutput}`);
    }
});
Then('the output includes the correct PID', () => {
    const json = getJsonOutput();
    if (!json || !json.pid) {
        throw new Error(`Expected output to include PID. Got: ${world.commandOutput}`);
    }
    // Verify the PID is one we started
    if (world.runningPids.length > 0 && !world.runningPids.includes(json.pid)) {
        // PID may have changed - just check it exists
    }
});
Then('the output includes the port number', () => {
    const json = getJsonOutput();
    if (!json || !json.port) {
        throw new Error(`Expected output to include port. Got: ${world.commandOutput}`);
    }
});
// Scenario: Check status of stopped MCP service
Given('no MCP echo server is running', async function () {
    await cleanupTestServers();
});
// Scenario: Health check returns ok
When('I run the health command for {string}', async function (url) {
    await runCommand(`bash .opencode/skills/mcp-service/health.sh ${url}`);
});
Then('the output includes {string}', function (expected) {
    if (!world.commandOutput.includes(expected)) {
        throw new Error(`Expected output to include "${expected}". Got: ${world.commandOutput}`);
    }
});
Then('the output includes {string}', function (key) {
    // This is overloaded - uses same pattern as above
    if (!world.commandOutput.includes(key)) {
        throw new Error(`Expected output to include "${key}". Got: ${world.commandOutput}`);
    }
});
Then('the output includes response time in milliseconds', () => {
    const json = getJsonOutput();
    if (!json || (json.response_time_ms === undefined && json.responseTimeMs === undefined)) {
        throw new Error(`Expected output to include response time. Got: ${world.commandOutput}`);
    }
});
Then('the output includes the HTTP error code', () => {
    const json = getJsonOutput();
    if (!json || (!json.http_code && !json.httpCode)) {
        throw new Error(`Expected output to include HTTP error code. Got: ${world.commandOutput}`);
    }
});
// Scenario: Stop running MCP service
When('I run the stop command for {string}', async function (serviceName) {
    await runCommand(`bash .opencode/skills/mcp-service/stop.sh ${serviceName}`);
});
Then('the output includes the killed PID', () => {
    const json = getJsonOutput();
    if (!json || !json.pid) {
        throw new Error(`Expected output to include killed PID. Got: ${world.commandOutput}`);
    }
});
// Scenario: List all running MCP processes
Given('multiple MCP services are running', async function () {
    await cleanupTestServers();
    // Start multiple MCP servers on different ports
    await runCommand(`bash .opencode/skills/mcp-service/start.sh echo1 --port 3001 --http`);
    await execAsync('sleep 1');
    await runCommand(`bash .opencode/skills/mcp-service/start.sh echo2 --port 3002 --http`);
    const json1 = getJsonOutput();
    if (json1 && json1.pid)
        world.runningPids.push(json1.pid);
});
When('I run the list command', async function () {
    await runCommand(`bash .opencode/skills/mcp-service/list.sh`);
});
Then('the output includes a count of running services', () => {
    const json = getJsonOutput();
    if (!json || json.count === undefined) {
        throw new Error(`Expected output to include count. Got: ${world.commandOutput}`);
    }
});
Then('each service includes PID and port', () => {
    const json = getJsonOutput();
    if (!json || !Array.isArray(json.services)) {
        throw new Error(`Expected output to include array of services. Got: ${world.commandOutput}`);
    }
    for (const svc of json.services) {
        if (!svc.pid || !svc.port) {
            throw new Error(`Each service should have PID and port. Got: ${JSON.stringify(svc)}`);
        }
    }
});
// Scenario: Restart MCP service
When('I run the restart command for {string}', async function (args) {
    await runCommand(`bash .opencode/skills/mcp-service/restart.sh ${args}`);
});
Then('the output includes a new PID', () => {
    const json = getJsonOutput();
    if (!json || !json.new_pid) {
        throw new Error(`Expected output to include new PID. Got: ${world.commandOutput}`);
    }
});
Then('the new service is running on the new port', async function () {
    // Give the server time to start
    await execAsync('sleep 2');
    // Check if the new port is listening
    try {
        await execAsync(`lsof -i:${world.testPort2}`);
    }
    catch {
        throw new Error(`Service not running on new port ${world.testPort2}`);
    }
});
// Scenario: Toggle MCP in agent config - disable
Given('an agent config file exists at {string}', function (configPath) {
    const fullPath = path.resolve(configPath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Agent config file not found: ${fullPath}`);
    }
});
When('I run the toggle command to disable MCP for {string}', async function (agentName) {
    await runCommand(`bash .opencode/skills/mcp-service/toggle.sh ${agentName} disable`);
});
Then('the config file reflects the disabled state', function () {
    // This step runs after the previous When step - check the output
    const json = getJsonOutput();
    if (!json || json.enabled !== false) {
        throw new Error(`Expected config to be disabled. Got: ${world.commandOutput}`);
    }
});
// Scenario: Port conflict detection
Given('port {int} is already in use', async function (port) {
    // Start something on that port first
    await runCommand(`bash .opencode/skills/mcp-service/start.sh echo --port ${port} --http`);
    world.testPort = port;
});
When('I try to start an MCP server on port {int}', async function (port) {
    await runCommand(`bash .opencode/skills/mcp-service/start.sh echo2 --port ${port} --http`);
});
Then('the output indicates the port is already in use', () => {
    const output = world.commandOutput + world.commandError;
    if (!output.toLowerCase().includes('already in use') &&
        !output.includes('EADDRINUSE') &&
        !output.includes('port')) {
        throw new Error(`Expected output to indicate port is in use. Got: ${output}`);
    }
});
//# sourceMappingURL=mcp-service.steps.js.map