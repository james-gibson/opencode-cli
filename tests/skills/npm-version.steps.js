import { Given, When, Then, Before, After } from '@cucumber/cucumber';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
const execAsync = promisify(exec);
// Shared world state for npm-version tests
const world = {
    commandOutput: '',
    commandError: '',
    lastCommand: '',
    packageName: '',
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
// Helper to check if JSON output contains expected key/value
function outputIncludes(key, value) {
    try {
        const output = world.commandOutput;
        if (value !== undefined) {
            return output.includes(`"${key}"`) && output.includes(value);
        }
        return output.includes(`"${key}"`) || output.includes(`"${key}":`);
    }
    catch {
        return false;
    }
}
// Helper to parse JSON output
function getJsonOutput() {
    try {
        // Find JSON in output (may have extra text)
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
// Background: Verify npm is available
Given('a Node.js project with npm installed', async () => {
    try {
        await execAsync('npm --version');
    }
    catch {
        throw new Error('npm is not installed or not available');
    }
});
// Scenario: Check installed version of a package
Given('the package {string} is installed in node_modules', async function (packageName) {
    world.packageName = packageName;
    const packagePath = path.resolve(`node_modules/${packageName}/package.json`);
    if (!fs.existsSync(packagePath)) {
        // Try to install if not present
        await runCommand(`npm install ${packageName} --save-dev --silent`);
    }
});
When('I run the check command for {string}', async function (packageName) {
    world.packageName = packageName;
    await runCommand(`bash .opencode/skills/npm-version/check.sh ${packageName}`);
});
Then('the output includes {string} with the version number', function (key) {
    if (!outputIncludes(key)) {
        throw new Error(`Expected output to include "${key}" with version. Got: ${world.commandOutput}`);
    }
});
Then('the output includes {string} pointing to node_modules', function (key) {
    if (!outputIncludes(key) || !world.commandOutput.includes('node_modules')) {
        throw new Error(`Expected output to include "${key}" pointing to node_modules. Got: ${world.commandOutput}`);
    }
});
// Scenario: Check latest version from npm registry
Given('no assumptions about package installation', () => {
    // No setup needed - we just query the registry
});
When('I run the latest command for {string}', async function (packageName) {
    world.packageName = packageName;
    await runCommand(`bash .opencode/skills/npm-version/latest.sh ${packageName}`);
});
Then('the output includes {string} with the version from npm', function (key) {
    if (!outputIncludes(key)) {
        throw new Error(`Expected output to include "${key}" from npm. Got: ${world.commandOutput}`);
    }
});
Then('the output includes the package description', () => {
    const json = getJsonOutput();
    if (!json || !json.description) {
        throw new Error(`Expected output to include package description. Got: ${world.commandOutput}`);
    }
});
// Scenario: List all outdated packages
Given('a project with dependencies in node_modules', async () => {
    // Verify package.json exists
    if (!fs.existsSync(path.resolve('package.json'))) {
        throw new Error('No package.json found - not a Node.js project');
    }
});
When('I run the outdated command', async () => {
    await runCommand(`bash .opencode/skills/npm-version/outdated.sh`);
});
Then('the output includes an array of outdated packages', () => {
    const json = getJsonOutput();
    if (!json || !Array.isArray(json.outdated)) {
        throw new Error(`Expected output to include array of outdated packages. Got: ${world.commandOutput}`);
    }
});
Then('each package includes current, wanted, and latest versions', () => {
    const json = getJsonOutput();
    if (!json || !Array.isArray(json.outdated)) {
        throw new Error(`Expected array of outdated packages. Got: ${world.commandOutput}`);
    }
    for (const pkg of json.outdated) {
        if (!pkg.current || !pkg.wanted || !pkg.latest) {
            throw new Error(`Each outdated package should have current, wanted, latest. Got: ${JSON.stringify(pkg)}`);
        }
    }
});
// Scenario: Full version report for a package
Given('the package {string} is installed', async function (packageName) {
    world.packageName = packageName;
    const packagePath = path.resolve(`node_modules/${packageName}/package.json`);
    if (!fs.existsSync(packagePath)) {
        await runCommand(`npm install ${packageName} --save --silent`);
    }
});
When('I run the report command for {string}', async function (packageName) {
    world.packageName = packageName;
    await runCommand(`bash .opencode/skills/npm-version/report.sh ${packageName}`);
});
Then('the output includes {string}, {string}, and {string} versions', function (key1, key2, key3) {
    const json = getJsonOutput();
    if (!json || json[key1] === undefined || json[key2] === undefined || json[key3] === undefined) {
        throw new Error(`Expected output to include ${key1}, ${key2}, ${key3} versions. Got: ${world.commandOutput}`);
    }
});
Then('the output includes {string} as a boolean', function (key) {
    const json = getJsonOutput();
    if (json === null || typeof json[key] !== 'boolean') {
        throw new Error(`Expected "${key}" to be a boolean. Got: ${world.commandOutput}`);
    }
});
// Scenario: Package not installed
Given('the package {string} is not installed', function (packageName) {
    world.packageName = packageName;
    const packagePath = path.resolve(`node_modules/${packageName}`);
    // Ensure it's not installed (remove if exists)
    if (fs.existsSync(packagePath)) {
        fs.rmSync(packagePath, { recursive: true, force: true });
    }
});
Then('the output includes {string}', function (expected) {
    // Handle both "installed": null and generic string matching
    if (!world.commandOutput.includes(expected)) {
        throw new Error(`Expected output to include "${expected}". Got: ${world.commandOutput}`);
    }
});
Then('the output includes the latest available version', () => {
    const json = getJsonOutput();
    if (!json || !json.latest) {
        throw new Error(`Expected output to include latest version. Got: ${world.commandOutput}`);
    }
});
// Scenario: Package not found in registry
Given('the package {string} does not exist', function (packageName) {
    world.packageName = packageName;
    // Just set the package name - we'll try to fetch it
});
Then('the output includes an error message', () => {
    const json = getJsonOutput();
    // Check for error in JSON output or stderr
    if (!world.commandOutput.toLowerCase().includes('error') &&
        !world.commandError.toLowerCase().includes('error') &&
        (!json || !json.error)) {
        throw new Error(`Expected output to include an error message. Got: ${world.commandOutput}`);
    }
});
//# sourceMappingURL=npm-version.steps.js.map