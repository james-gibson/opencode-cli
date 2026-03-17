import { Given, When, Then } from '@cucumber/cucumber';
import * as fs from 'fs';
import * as path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const TEST_FILE = '.tmp/verification-test.txt';
// Shared state for the test
const world = {
    testFilePath: '',
};
Given('Jest is installed and configured', () => {
    // Verify jest is available
    const jestPath = require.resolve('jest');
    if (!jestPath) {
        throw new Error('Jest is not installed');
    }
});
Given('Cucumber is installed and configured', () => {
    // Verify cucumber is available
    const cucumberPath = require.resolve('@cucumber/cucumber');
    if (!cucumberPath) {
        throw new Error('Cucumber is not installed');
    }
});
When('I run a simple Gherkin scenario', () => {
    // This scenario is running, so this step passes
    console.log('Gherkin scenario is executing...');
});
Then('the test should pass', () => {
    // If we reach here, the test passed
    console.log('Test passed successfully!');
});
Given('the test directory {string} exists', (dir) => {
    const fullPath = path.resolve(dir);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Test directory does not exist: ${fullPath}`);
    }
});
When('I create a test file', () => {
    const fullPath = path.resolve(TEST_FILE);
    world.testFilePath = fullPath;
    // Ensure directory exists
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(fullPath, 'Verification test file content');
});
Then('the file should be readable', () => {
    if (!world.testFilePath) {
        throw new Error('No test file was created');
    }
    if (!fs.existsSync(world.testFilePath)) {
        throw new Error(`Test file does not exist: ${world.testFilePath}`);
    }
    const content = fs.readFileSync(world.testFilePath, 'utf-8');
    if (!content.includes('Verification test file content')) {
        throw new Error('Test file content is incorrect');
    }
});
Then('I can clean up the test file', () => {
    if (world.testFilePath && fs.existsSync(world.testFilePath)) {
        fs.unlinkSync(world.testFilePath);
    }
    // Clean up the .tmp directory if empty
    const tmpDir = path.dirname(world.testFilePath);
    if (fs.existsSync(tmpDir)) {
        const files = fs.readdirSync(tmpDir);
        if (files.length === 0) {
            fs.rmdirSync(tmpDir);
        }
    }
});
//# sourceMappingURL=setup-verification.steps.js.map