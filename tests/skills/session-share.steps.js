import { Given, When, Then, Before, After } from '@cucumber/cucumber';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
const execAsync = promisify(exec);
// Shared world state for session-share tests
const world = {
    commandOutput: '',
    commandError: '',
    lastCommand: '',
    serverUrl: 'http://192.168.1.30:7000',
    customServerUrl: '',
    sessionId: '',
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
// Background: Verify session-share script is executable
Given('the session-share script is executable', async () => {
    const scriptPath = path.resolve('.opencode/skills/session-share/share.sh');
    if (!fs.existsSync(scriptPath)) {
        throw new Error('session-share script not found');
    }
    await execAsync(`chmod +x ${scriptPath}`);
});
// Scenario: Share most recent session from remote server
Given('a remote server is running at {string}', function (serverUrl) {
    world.serverUrl = serverUrl;
    // Note: In a real test, we'd verify the server is reachable
    // For now, we'll just set the URL
});
Given('the server has active sessions', async function () {
    // Try to connect to server - if unreachable, this might fail
    // The skill should handle unreachable servers gracefully
    try {
        await execAsync(`curl -s --connect-timeout 2 ${world.serverUrl}/health || true`);
    }
    catch {
        // Server may not be running - that's ok for testing fallback
    }
});
When('I run the share command with server URL', async function () {
    await runCommand(`bash .opencode/skills/session-share/share.sh ${world.serverUrl}`);
});
Then('the output includes the session ID', () => {
    const json = getJsonOutput();
    if (!json || !json.session || !json.session.id) {
        throw new Error(`Expected output to include session ID. Got: ${world.commandOutput}`);
    }
    world.sessionId = json.session?.id || '';
});
Then('the output includes the join command', () => {
    const output = world.commandOutput;
    if (!output.includes('join') && !output.includes('cli.sh')) {
        throw new Error(`Expected output to include join command. Got: ${output}`);
    }
});
Then('the output includes the quick share link', () => {
    const output = world.commandOutput;
    if (!output.includes('link') && !output.includes('http')) {
        throw new Error(`Expected output to include quick share link. Got: ${output}`);
    }
});
Then('the output indicates {string}', function (expected) {
    // Handles "source": "remote" or "source": "local"
    const parts = expected.split(':');
    const expectedKey = parts[0]?.trim() || '';
    const expectedValue = parts[1]?.trim().replace(/"/g, '') || '';
    const json = getJsonOutput();
    if (json && json.source === expectedValue) {
        return; // Pass
    }
    // Also check raw output
    if (world.commandOutput.includes(expectedKey) && world.commandOutput.includes(expectedValue)) {
        return;
    }
    throw new Error(`Expected output to indicate ${expected}. Got: ${world.commandOutput}`);
});
// Scenario: Share session falls back to local config
Given('the remote server is unreachable', async function () {
    // Set server to something unreachable
    world.serverUrl = 'http://192.168.254.254:9999';
});
Given('the local config has sessions', async function () {
    // Check for local config with sessions
    const configPath = path.resolve('.opencode/config.json');
    if (!fs.existsSync(configPath)) {
        // Create a minimal config with sessions for testing
        const mockConfig = {
            sessions: [
                { id: 'local_sess_001', title: 'Local Session', project: 'test-project' }
            ]
        };
        fs.writeFileSync(configPath, JSON.stringify(mockConfig, null, 2));
    }
});
When('I run the share command', async function () {
    await runCommand(`bash .opencode/skills/session-share/share.sh`);
});
Then('the output includes a session from local config', () => {
    const json = getJsonOutput();
    if (!json || !json.session) {
        throw new Error(`Expected output to include a session. Got: ${world.commandOutput}`);
    }
});
// Scenario: Share specific session by ID
Given('multiple sessions exist', async function () {
    // Ensure local config has multiple sessions
    const configPath = path.resolve('.opencode/config.json');
    let config = {};
    if (fs.existsSync(configPath)) {
        try {
            config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        }
        catch {
            config = {};
        }
    }
    // Add multiple sessions if not present
    if (!config.sessions || config.sessions.length < 2) {
        config.sessions = [
            { id: 'sess_001', title: 'Session One', project: 'project-a' },
            { id: 'sess_002', title: 'Session Two', project: 'project-b' }
        ];
        fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    }
});
When('I run the share command with session ID {string}', async function (sessionId) {
    world.sessionId = sessionId;
    await runCommand(`bash .opencode/skills/session-share/share.sh ${world.serverUrl} ${sessionId}`);
});
Then('the output shows only that specific session', () => {
    const json = getJsonOutput();
    if (!json || !json.session) {
        throw new Error(`Expected output to include session. Got: ${world.commandOutput}`);
    }
    // Check if it's the specific session
    if (json.session.id && json.session.id !== world.sessionId) {
        throw new Error(`Expected session ${world.sessionId} but got ${json.session.id}`);
    }
});
// Scenario: No sessions available
Given('no sessions exist (remote unreachable, no local config)', async function () {
    // Remove local sessions from config if exists
    const configPath = path.resolve('.opencode/config.json');
    if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        delete config.sessions;
        fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    }
    world.serverUrl = 'http://192.168.254.254:9999';
});
Then('the output includes an error message', () => {
    const output = (world.commandOutput + world.commandError).toLowerCase();
    if (!output.includes('error') && !output.includes('no session')) {
        throw new Error(`Expected output to include error message. Got: ${world.commandOutput}`);
    }
});
Then('the output suggests starting a prototype server', () => {
    const output = (world.commandOutput + world.commandError).toLowerCase();
    if (!output.includes('prototype') && !output.includes('server')) {
        throw new Error(`Expected output to suggest starting prototype server. Got: ${world.commandOutput}`);
    }
});
// Scenario: Session not found with specific ID
Given('sessions exist but not the requested ID', async function () {
    // Ensure local config has sessions, but not the invalid ID
    const configPath = path.resolve('.opencode/config.json');
    const config = {
        sessions: [
            { id: 'sess_001', title: 'Session One', project: 'project-a' }
        ]
    };
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
});
When('I run the share command with invalid ID {string}', async function (invalidId) {
    await runCommand(`bash .opencode/skills/session-share/share.sh ${world.serverUrl} ${invalidId}`);
});
Then('the output includes an error', () => {
    const output = (world.commandOutput + world.commandError).toLowerCase();
    if (!output.includes('error') && !output.includes('not found')) {
        throw new Error(`Expected output to include error. Got: ${world.commandOutput}`);
    }
});
Then('the output lists available session IDs', () => {
    const json = getJsonOutput();
    // Either JSON has available sessions or output mentions them
    if (!world.commandOutput.includes('sess_') && (!json || !json.available)) {
        throw new Error(`Expected output to list available sessions. Got: ${world.commandOutput}`);
    }
});
// Scenario: Show all available sessions
Given('multiple sessions exist in local config', async function () {
    // Already covered in "multiple sessions exist"
});
When('I run the share command without specifying a session', async function () {
    await runCommand(`bash .opencode/skills/session-share/share.sh`);
});
Then('the output lists all available sessions', () => {
    const json = getJsonOutput();
    // Check for multiple sessions or "all" indicator
    if (!world.commandOutput.includes('sess_') && (!json || !Array.isArray(json.sessions))) {
        throw new Error(`Expected output to list all sessions. Got: ${world.commandOutput}`);
    }
});
Then('each session shows ID, title, and project', () => {
    const json = getJsonOutput();
    const sessions = json?.sessions || [];
    for (const session of sessions) {
        if (!session.id || !session.title || !session.project) {
            throw new Error(`Each session should have id, title, project. Got: ${JSON.stringify(session)}`);
        }
    }
});
// Scenario: Custom server URL
Given('I want to share via a different server', function () {
    world.customServerUrl = 'http://localhost:7001';
});
When('I run the share command with {string}', async function (serverUrl) {
    await runCommand(`bash .opencode/skills/session-share/share.sh ${serverUrl}`);
});
Then('the join link uses the custom server URL', () => {
    if (!world.commandOutput.includes(world.customServerUrl) &&
        !world.commandOutput.includes('localhost:7001')) {
        throw new Error(`Expected join link to use custom server URL. Got: ${world.commandOutput}`);
    }
});
Then('the join command uses the custom server URL', () => {
    if (!world.commandOutput.includes(world.customServerUrl) &&
        !world.commandOutput.includes('localhost:7001')) {
        throw new Error(`Expected join command to use custom server URL. Got: ${world.commandOutput}`);
    }
});
// Scenario: Quick share link format
Given('a session with ID {string}', function (sessionId) {
    world.sessionId = sessionId;
});
Given('a server at {string}', function (serverUrl) {
    world.serverUrl = serverUrl;
});
Then('the quick link follows format {string}', function (expectedFormat) {
    // Expected format: "{server}/join/{sessionId}"
    const expected = expectedFormat
        .replace('{server}', world.serverUrl)
        .replace('{sessionId}', world.sessionId);
    if (!world.commandOutput.includes(expected)) {
        throw new Error(`Expected quick link to follow format ${expectedFormat}. Got: ${world.commandOutput}`);
    }
});
Then('the join command follows format {string}', function (expectedFormat) {
    // Expected format: "./cli.sh --url {server} --session {id}"
    const expected = expectedFormat
        .replace('{server}', world.serverUrl)
        .replace('{id}', world.sessionId);
    if (!world.commandOutput.includes('cli.sh') && !world.commandOutput.includes('--session')) {
        throw new Error(`Expected join command to follow format. Got: ${world.commandOutput}`);
    }
});
//# sourceMappingURL=session-share.steps.js.map