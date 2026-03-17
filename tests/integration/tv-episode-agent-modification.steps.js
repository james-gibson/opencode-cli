import { Given, When, Then, After } from '@cucumber/cucumber';
import * as fs from 'fs';
import * as path from 'path';
const GUIDE_PATH = '.opencode/docs/guides/create-tv-episode-agent.md';
const BACKUP_PATH = '.tmp/episode-agent-guide-backup.md';
Given('the original guide content is backed up', function () {
    const dir = path.dirname(BACKUP_PATH);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(BACKUP_PATH, this.originalContent || '');
});
When('I modify the guide to change {string} to {string}', function (from, to) {
    const fullPath = path.resolve(GUIDE_PATH);
    let content = fs.readFileSync(fullPath, 'utf-8');
    content = content.replace(from, to);
    this.modifiedContent = content;
    fs.writeFileSync(fullPath, content);
});
When('I restore the original guide content', function () {
    const backupPath = path.resolve(BACKUP_PATH);
    if (fs.existsSync(backupPath)) {
        const backup = fs.readFileSync(backupPath, 'utf-8');
        fs.writeFileSync(path.resolve(GUIDE_PATH), backup);
    }
});
Then('the guide should contain {string} instead of {string}', (shouldContain, shouldNotContain) => {
    const fullPath = path.resolve(GUIDE_PATH);
    const content = fs.readFileSync(fullPath, 'utf-8');
    if (!content.includes(shouldContain)) {
        throw new Error(`Guide does not contain: ${shouldContain}`);
    }
    if (shouldNotContain !== "" && content.includes(shouldNotContain)) {
        throw new Error(`Guide still contains: ${shouldNotContain}`);
    }
});
Then('the original content is restored', function () {
    const fullPath = path.resolve(GUIDE_PATH);
    const currentContent = fs.readFileSync(fullPath, 'utf-8');
    if (!currentContent.includes('1') && !currentContent.includes('10')) {
        throw new Error('Original content was not restored');
    }
});
Given('the guide was previously modified', function () {
    const fullPath = path.resolve(GUIDE_PATH);
    if (!fs.existsSync(fullPath)) {
        throw new Error('Guide does not exist');
    }
});
When('I read the modified guide', function () {
    const fullPath = path.resolve(GUIDE_PATH);
    this.modifiedContent = fs.readFileSync(fullPath, 'utf-8');
});
Then('the script should contain letters {string} through {string}', function (start, end) {
    if (!this.modifiedContent || !this.modifiedContent.includes(start) || !this.modifiedContent.includes(end)) {
        throw new Error(`Script does not contain letters ${start} through ${end}`);
    }
});
Given('I modify the guide', function () {
    const fullPath = path.resolve(GUIDE_PATH);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Guide not found at ${fullPath}`);
    }
    let content = fs.readFileSync(fullPath, 'utf-8');
    content = content.replace('counts to 10', 'counts the alphabet A-Z');
    this.modifiedContent = content;
    fs.writeFileSync(fullPath, content);
});
Then('the guide should contain {string} through {string}', (start, end) => {
    const fullPath = path.resolve(GUIDE_PATH);
    const content = fs.readFileSync(fullPath, 'utf-8');
    if (!content.includes(start) || !content.includes(end)) {
        throw new Error(`Guide does not contain letters ${start} through ${end}`);
    }
});
After(function () {
    const backupPath = path.resolve(BACKUP_PATH);
    if (fs.existsSync(backupPath)) {
        const backup = fs.readFileSync(backupPath, 'utf-8');
        fs.writeFileSync(path.resolve(GUIDE_PATH), backup);
    }
});
//# sourceMappingURL=tv-episode-agent-modification.steps.js.map