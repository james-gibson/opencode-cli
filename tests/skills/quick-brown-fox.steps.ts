import { Given, When, Then } from '@cucumber/cucumber';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';

const execAsync = promisify(exec);
const demoScript = path.resolve('.opencode/skills/quick-brown-fox/demo.sh');

const world = {
  output: '',
  error: '',
};

const integrityValues: Record<string, string> = {
  'OpenAI API key': 'sk-4A1b2c3d4e5f6g7h8i9j0',
  'Password': 'super-secret-password-123',
};

function hashValue(value: string): string {
  // Demo script uses `echo` which appends a newline before hashing
  return createHash('md5').update(`${value}\n`).digest('hex').slice(0, 8);
}

async function runDemo(mode: string): Promise<void> {
  const command = `bash "${demoScript}" ${mode}`;
  try {
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    world.output = `${stdout}${stderr}`.trim();
    world.error = stderr.trim();
  } catch (error: any) {
    world.output = `${error.stdout || ''}${error.stderr || ''}`.trim();
    world.error = error.stderr || error.message;
    throw new Error(`Quick Brown Fox demo failed for mode "${mode}": ${error.message}`);
  }
}

function assertOutputIncludes(expected: string): void {
  if (!world.output.includes(expected)) {
    throw new Error(`Expected demo output to include "${expected}" but it did not.\nOutput:\n${world.output}`);
  }
}

function assertOutputExcludes(unexpected: string): void {
  if (world.output.includes(unexpected)) {
    throw new Error(`Expected demo output to exclude "${unexpected}" but it was present.\nOutput:\n${world.output}`);
  }
}

Given('the quick brown fox demo is executable', () => {
  if (!fs.existsSync(demoScript)) {
    throw new Error(`Quick Brown Fox demo script not found at ${demoScript}`);
  }
  fs.chmodSync(demoScript, 0o755);
});

When('I run the quick brown fox demo in {string} mode', async (mode: string) => {
  await runDemo(mode);
});

Then('the output includes {string}', (expected: string) => {
  assertOutputIncludes(expected);
});

Then('the output does not include {string}', (unexpected: string) => {
  assertOutputExcludes(unexpected);
});

Then('the integrity output includes the hash for {string}', (label: string) => {
  const value = integrityValues[label];
  if (!value) {
    throw new Error(`No reference value for "${label}" has been configured`);
  }
  const expectedHash = hashValue(value);
  assertOutputIncludes(expectedHash);
});
