#!/usr/bin/env node
/**
 * Validate Repository Command
 * 
 * Comprehensive validation of the OpenAgents Control repository
 * Checks consistency between registry, documentation, and file system.
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { cwd } from 'node:process';

interface Registry {
  version: string;
  repository: { name: string; path: string };
  categories: string[];
  components: {
    agents: Component[];
    subagents: Component[];
    commands: Component[];
    tools: Component[];
    plugins: Component[];
    contexts: Component[];
    config: Component[];
    skills: Component[];
  };
  profiles: Record<string, { description: string; components: string[] }>;
  metadata: { lastUpdated: string; autoUpdate: boolean; totalComponents: number };
}

interface Component {
  id: string;
  name: string;
  type: string;
  path: string;
  description: string;
  tags: string[];
  dependencies: string[];
  category: string;
  personality?: {
    style: string;
    communication: string;
    focus: string;
  };
  skills?: string[];
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  stats: Record<string, number>;
}

// Configuration
const REPO_ROOT = cwd();
const REGISTRY_PATH = join(REPO_ROOT, '.opencode/registry.json');
const CONTEXT_DIR = join(REPO_ROOT, '.opencode/context');
const SKILLS_DIR = join(REPO_ROOT, '.opencode/skills');

// Colors for output
const COLORS = {
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

function log(message: string, color: string = COLORS.reset) {
  console.log(color + message + COLORS.reset);
}

function logSection(title: string) {
  console.log('\n' + '='.repeat(60));
  log(title, COLORS.bold);
  console.log('='.repeat(60));
}

function logSubsection(title: string) {
  console.log('\n--- ' + title + ' ---');
}

// Load and parse registry
function loadRegistry(): Registry | null {
  try {
    const content = readFileSync(REGISTRY_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    log('Failed to load registry: ' + error, COLORS.red);
    return null;
  }
}

// Validate registry JSON syntax
function validateRegistrySyntax(registry: Registry): ValidationResult {
  const result: ValidationResult = {
    valid: true,
    errors: [],
    warnings: [],
    stats: {}
  };

  // Check required fields
  if (!registry.version) {
    result.errors.push('Missing required field: version');
    result.valid = false;
  }
  if (!registry.repository) {
    result.errors.push('Missing required field: repository');
    result.valid = false;
  }
  if (!registry.categories || !Array.isArray(registry.categories)) {
    result.errors.push('Missing or invalid required field: categories');
    result.valid = false;
  }
  if (!registry.components) {
    result.errors.push('Missing required field: components');
    result.valid = false;
  }
  if (!registry.profiles) {
    result.errors.push('Missing required field: profiles');
    result.valid = false;
  }
  if (!registry.metadata) {
    result.errors.push('Missing required field: metadata');
    result.valid = false;
  }

  return result;
}

// Validate component definition
function validateComponent(component: Component, type: string): string[] {
  const errors: string[] = [];
  
  if (!component.id) errors.push(`[${type}] Missing id`);
  if (!component.name) errors.push(`[${type}] Missing name`);
  if (!component.type) errors.push(`[type}] Missing type`);
  if (!component.path) errors.push(`[${type}] Missing path`);
  if (!component.description) errors.push(`[${type}] Missing description`);
  if (!component.tags || !Array.isArray(component.tags)) errors.push(`[${type}] Missing or invalid tags`);
  if (!component.dependencies || !Array.isArray(component.dependencies)) errors.push(`[${type}] Missing or invalid dependencies`);
  if (!component.category) errors.push(`[${type}] Missing category`);
  
  // Agent-specific validation
  if (component.type === 'agent') {
    if (!component.personality) {
      errors.push(`[${type}] Agent missing personality definition`);
    } else {
      if (!component.personality.style) errors.push(`[${type}] Agent personality missing style`);
      if (!component.personality.communication) errors.push(`[type}] Agent personality missing communication`);
      if (!component.personality.focus) errors.push(`[${type}] Agent personality missing focus`);
    }
    if (!component.skills || !Array.isArray(component.skills)) {
      errors.push(`[${type}] Agent missing skills array`);
    }
  }
  
  // Skill-specific validation
  if (component.type === 'skill') {
    if (!component.personality) {
      errors.push(`[${type}] Skill missing personality definition`);
    }
  }
  
  return errors;
}

// Check if file exists
function fileExists(path: string): boolean {
  try {
    return existsSync(join(REPO_ROOT, path));
  } catch {
    return false;
  }
}

// Get all files in directory recursively
function getAllFiles(dir: string, basePath: string = ''): string[] {
  const files: string[] = [];
  
  if (!existsSync(dir)) return files;
  
  const items = readdirSync(dir);
  
  for (const item of items) {
    const fullPath = join(dir, item);
    const relativePath = join(basePath, item);
    
    if (statSync(fullPath).isDirectory()) {
      files.push(...getAllFiles(fullPath, relativePath));
    } else {
      files.push(relativePath);
    }
  }
  
  return files;
}

// Main validation
function validate(): void {
  log('OpenAgents Control Repository Validation', COLORS.bold);
  console.log('Repository: ' + REPO_ROOT);
  console.log('Date: ' + new Date().toISOString());
  
  // Load registry
  logSection('1. Registry Integrity');
  const registry = loadRegistry();
  
  if (!registry) {
    log('ERROR: Could not load registry.json', COLORS.red);
    process.exit(1);
  }
  
  log('Registry loaded successfully', COLORS.green);
  log('Version: ' + registry.version);
  
  // Validate registry syntax
  const syntaxResult = validateRegistrySyntax(registry);
  
  if (syntaxResult.valid) {
    log('Registry JSON syntax: VALID', COLORS.green);
  } else {
    log('Registry JSON syntax: INVALID', COLORS.red);
    syntaxResult.errors.forEach(e => log('  - ' + e, COLORS.red));
  }
  
  // Count components
  let totalComponents = 0;
  const componentCounts: Record<string, number> = {};
  
  for (const [type, components] of Object.entries(registry.components)) {
    componentCounts[type] = components.length;
    totalComponents += components.length;
  }
  
  logSection('2. Component Counts');
  console.log('Total Components: ' + totalComponents);
  for (const [type, count] of Object.entries(componentCounts)) {
    console.log('  ' + type + ': ' + count);
  }
  
  // Validate component definitions
  logSection('3. Component Definitions');
  
  let componentErrors: string[] = [];
  let componentsWithIssues: string[] = [];
  
  for (const [type, components] of Object.entries(registry.components)) {
    for (const component of components) {
      const errors = validateComponent(component, type);
      if (errors.length > 0) {
        componentErrors.push(...errors);
        componentsWithIssues.push(component.id);
      }
    }
  }
  
  if (componentErrors.length === 0) {
    log('All component definitions: VALID', COLORS.green);
  } else {
    log('Component definition issues found: ' + componentErrors.length, COLORS.yellow);
    componentErrors.slice(0, 10).forEach(e => log('  - ' + e, COLORS.yellow));
    if (componentErrors.length > 10) {
      log('  ... and ' + (componentErrors.length - 10) + ' more', COLORS.yellow);
    }
  }
  
  // Validate file existence
  logSection('4. Component File Existence');
  
  let missingFiles: string[] = [];
  let existingFiles: string[] = [];
  
  for (const [type, components] of Object.entries(registry.components)) {
    for (const component of components) {
      if (fileExists(component.path)) {
        existingFiles.push(component.path);
      } else {
        missingFiles.push(component.path + ' (' + component.id + ')');
      }
    }
  }
  
  log('Existing files: ' + existingFiles.length, COLORS.green);
  log('Missing files: ' + missingFiles.length, missingFiles.length > 0 ? COLORS.red : COLORS.green);
  
  if (missingFiles.length > 0) {
    missingFiles.slice(0, 10).forEach(f => log('  - ' + f, COLORS.red));
    if (missingFiles.length > 10) {
      log('  ... and ' + (missingFiles.length - 10) + ' more', COLORS.red);
    }
  }
  
  // Validate profiles
  logSection('5. Profile Consistency');
  
  // Map plural type names to singular for lookup
  const typeMap: Record<string, string> = {
    'context': 'contexts',
    'skill': 'skills',
    'command': 'commands',
    'cmd': 'commands',
    'tool': 'tools',
    'agent': 'agents',
    'subagent': 'subagents',
    'plugin': 'plugins',
    'config': 'config'
  };
  
  let profileErrors: string[] = [];
  let profileWarnings: string[] = [];
  
  for (const [profileName, profile] of Object.entries(registry.profiles)) {
    console.log('\nProfile: ' + profileName);
    console.log('  Description: ' + profile.description);
    console.log('  Components: ' + profile.components.length);
    
    // Check all component references exist
    for (const componentRef of profile.components) {
      // Handle format "type:id" or just "id"
      const [typePrefix, id] = componentRef.includes(':') 
        ? componentRef.split(':') 
        : [null, componentRef];
      
      const singularType = typePrefix || 'context';
      const pluralType = typeMap[singularType] || singularType + 's';
      
      const components = registry.components[pluralType as keyof typeof registry.components];
      
      if (!components) {
        profileErrors.push('[' + profileName + '] Invalid component type: ' + singularType + ' for ' + componentRef);
        continue;
      }
      
      const found = components.find(c => c.id === componentRef || c.id === singularType + ':' + id);
      if (!found) {
        profileErrors.push('[' + profileName + '] Component not found: ' + componentRef);
      }
    }
  }
  
  if (profileErrors.length === 0) {
    log('\nProfile references: VALID', COLORS.green);
  } else {
    log('\nProfile reference issues: ' + profileErrors.length, COLORS.red);
    profileErrors.forEach(e => log('  - ' + e, COLORS.red));
  }
  
  // Validate categories
  logSection('6. Category Validation');
  
  let categoryErrors: string[] = [];
  
  for (const [type, components] of Object.entries(registry.components)) {
    for (const component of components) {
      if (!registry.categories.includes(component.category)) {
        categoryErrors.push('[' + component.id + '] Invalid category: ' + component.category);
      }
    }
  }
  
  if (categoryErrors.length === 0) {
    log('All categories: VALID', COLORS.green);
    console.log('  Valid categories: ' + registry.categories.join(', '));
  } else {
    log('Category issues: ' + categoryErrors.length, COLORS.yellow);
    categoryErrors.slice(0, 5).forEach(e => log('  - ' + e, COLORS.yellow));
  }
  
  // Check for orphaned context files
  logSection('7. Context File Structure');
  
  const contextFiles = getAllFiles(CONTEXT_DIR, '.opencode/context');
  const registeredPaths = new Set<string>();
  
  for (const components of Object.values(registry.components)) {
    for (const component of components) {
      if (component.path.startsWith('.opencode/')) {
        registeredPaths.add(component.path);
      }
    }
  }
  
  const orphanedFiles: string[] = [];
  const unregisteredFiles: string[] = [];
  
  for (const file of contextFiles) {
    if (registeredPaths.has(file)) {
      // registered
    } else {
      unregisteredFiles.push(file);
    }
  }
  
  // Also check for registered files that don't exist
  for (const path of registeredPaths) {
    if (!fileExists(path) && path.includes('context')) {
      orphanedFiles.push(path);
    }
  }
  
  log('Registered context files: ' + registeredPaths.size);
  log('Orphaned files (registered but missing): ' + orphanedFiles.length, orphanedFiles.length > 0 ? COLORS.red : COLORS.green);
  log('Unregistered files (exist but not in registry): ' + unregisteredFiles.length, unregisteredFiles.length > 0 ? COLORS.yellow : COLORS.green);
  
  if (orphanedFiles.length > 0) {
    orphanedFiles.slice(0, 5).forEach(f => log('  - ' + f, COLORS.red));
  }
  
  if (unregisteredFiles.length > 0) {
    unregisteredFiles.slice(0, 5).forEach(f => log('  - ' + f, COLORS.yellow));
    if (unregisteredFiles.length > 5) {
      log('  ... and ' + (unregisteredFiles.length - 5) + ' more', COLORS.yellow);
    }
  }
  
  // Validate dependencies
  logSection('8. Dependency Validation');
  
  const allIds = new Set<string>();
  for (const components of Object.values(registry.components)) {
    for (const component of components) {
      allIds.add(component.id);
    }
  }
  
  let dependencyErrors: string[] = [];
  
  for (const components of Object.values(registry.components)) {
    for (const component of components) {
      for (const dep of component.dependencies) {
        if (!allIds.has(dep)) {
          dependencyErrors.push('[' + component.id + '] Broken dependency: ' + dep);
        }
      }
    }
  }
  
  if (dependencyErrors.length === 0) {
    log('All dependencies: VALID', COLORS.green);
  } else {
    log('Broken dependencies: ' + dependencyErrors.length, COLORS.red);
    dependencyErrors.forEach(e => log('  - ' + e, COLORS.red));
  }
  
  // Summary
  logSection('SUMMARY');
  
  const totalErrors = syntaxResult.errors.length + missingFiles.length + profileErrors.length + categoryErrors.length + dependencyErrors.length;
  const totalWarnings = orphanedFiles.length + unregisteredFiles.length;
  
  console.log('Total Components: ' + totalComponents);
  console.log('Total Errors: ' + totalErrors);
  console.log('Total Warnings: ' + totalWarnings);
  
  if (totalErrors === 0) {
    log('\n✅ Validation PASSED', COLORS.green);
  } else {
    log('\n❌ Validation FAILED with ' + totalErrors + ' errors', COLORS.red);
  }
  
  // Recommendations
  if (totalErrors > 0 || totalWarnings > 0) {
    logSection('RECOMMENDED ACTIONS');
    
    if (missingFiles.length > 0) {
      console.log('\n1. Create missing files:');
      missingFiles.slice(0, 5).forEach(f => console.log('   - ' + f));
    }
    
    if (orphanedFiles.length > 0) {
      console.log('\n2. Fix broken file references:');
      orphanedFiles.slice(0, 5).forEach(f => console.log('   - ' + f));
    }
    
    if (unregisteredFiles.length > 0) {
      console.log('\n3. Add to registry or remove orphaned files:');
      unregisteredFiles.slice(0, 5).forEach(f => console.log('   - ' + f));
    }
    
    if (dependencyErrors.length > 0) {
      console.log('\n4. Fix broken dependencies:');
      dependencyErrors.slice(0, 5).forEach(e => console.log('   - ' + e));
    }
  }
  
  console.log('\n' + '='.repeat(60));
  log('Validation Complete', COLORS.bold);
  console.log('='.repeat(60));
}

// Run validation
validate();
