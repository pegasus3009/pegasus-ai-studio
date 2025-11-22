#!/usr/bin/env node

/**
 * Auto-Translation Script
 * Quét và thay thế hardcoded text thành t() calls
 * 
 * Usage: node scripts/auto-translate.js [options]
 * Options:
 *   --scan     Chỉ quét và hiển thị hardcoded text (không sửa)
 *   --fix      Quét và tự động sửa code
 *   --sql      Tạo SQL statements để insert translations
 *   --file     Chỉ xử lý một file cụ thể
 */

const fs = require('fs');
const path = require('path');

// Configuration
const CONFIG = {
  srcDir: path.join(__dirname, '../src'),
  ignoreDirs: ['node_modules', 'dist', 'build', '.git'],
  ignoreFiles: ['*.test.tsx', '*.test.ts', '*.spec.tsx', '*.spec.ts'],
  targetExtensions: ['.tsx', '.ts'],
  outputDir: path.join(__dirname, '../translation-output'),
};

// Patterns để detect hardcoded text
const PATTERNS = {
  // toast.error("message"), toast.success("message"), etc.
  toast: /toast\.(error|success|info|warning)\s*\(\s*["']([^"']+)["']\s*\)/g,
  
  // console.log("message"), console.error("message"), etc.
  console: /console\.(log|error|warn|info)\s*\(\s*["']([^"']+)["']\s*\)/g,
  
  // Placeholder text: placeholder="text"
  placeholder: /placeholder\s*=\s*["']([^"']+)["']/g,
  
  // title, label, etc attributes
  attributes: /(title|label|alt|aria-label)\s*=\s*["']([^"']+)["']/g,
  
  // Button text: <Button>Text</Button>, <button>Text</button>
  buttonText: /<[Bb]utton[^>]*>([^<>{}]+)<\/[Bb]utton>/g,
  
  // Heading text: <h1>Text</h1> through <h6>Text</h6>
  headingText: /<h[1-6][^>]*>([^<>{}]+)<\/h[1-6]>/g,
  
  // Paragraph and div text (careful with this one)
  paragraphText: /<(p|span|div|li)[^>]*>([^<>{}]+)<\/(p|span|div|li)>/g,
  
  // Alert/Error text: error={}, message={}
  errorProps: /(error|message|description)\s*=\s*["']([^"']+)["']/g,
};

// Detect if text is Vietnamese
function isVietnamese(text) {
  const vnChars = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  return vnChars.test(text);
}

// Detect if text is English (simple heuristic)
function isEnglish(text) {
  // If it contains only ASCII and common English words
  const englishWords = /\b(the|is|are|was|were|have|has|been|will|would|can|could|should|may|might|must|please|error|success|loading|failed|unable|cannot|warning|info)\b/i;
  return !isVietnamese(text) && (englishWords.test(text) || /^[a-zA-Z\s.,!?'"()-]+$/.test(text));
}

// Generate translation key from text
function generateTranslationKey(filePath, text, context) {
  // Get page/component name from file path
  const fileName = path.basename(filePath, path.extname(filePath));
  const pageName = fileName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  
  // Generate key suffix from text
  let suffix = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 4) // Take first 4 words
    .join('_');
  
  // Add context prefix
  let prefix = pageName;
  if (context.includes('toast.error') || context.includes('Error')) {
    prefix = `${pageName}.error`;
  } else if (context.includes('toast.success') || context.includes('Success')) {
    prefix = `${pageName}.success`;
  } else if (context.includes('placeholder')) {
    prefix = `${pageName}.placeholder`;
  } else if (context.includes('title') || context.includes('label')) {
    prefix = `${pageName}.label`;
  }
  
  return `${prefix}.${suffix}`;
}

// Scan a single file for hardcoded text
function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const findings = [];
  
  // Check if file already imports useLanguage
  const hasUseLanguage = content.includes('useLanguage');
  const hasTranslationImport = content.includes("import { useLanguage } from '@/contexts/LanguageContext'");
  
  // Scan for toast messages
  let match;
  PATTERNS.toast.lastIndex = 0;
  while ((match = PATTERNS.toast.exec(content)) !== null) {
    const [fullMatch, method, text] = match;
    
    // Skip if already using t()
    if (fullMatch.includes('t(')) continue;
    
    // Skip if too short or looks like variable
    if (text.length < 5 || text.includes('${')) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'toast',
      method,
      text,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(text),
      isEnglish: isEnglish(text),
      translationKey: generateTranslationKey(filePath, text, `toast.${method}`),
    });
  }
  
  // Scan for console messages (less priority)
  PATTERNS.console.lastIndex = 0;
  while ((match = PATTERNS.console.exec(content)) !== null) {
    const [fullMatch, method, text] = match;
    
    if (fullMatch.includes('t(')) continue;
    if (text.length < 5 || text.includes('${')) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'console',
      method,
      text,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(text),
      isEnglish: isEnglish(text),
      translationKey: generateTranslationKey(filePath, text, `console.${method}`),
    });
  }
  
  // Scan for placeholder text
  PATTERNS.placeholder.lastIndex = 0;
  while ((match = PATTERNS.placeholder.exec(content)) !== null) {
    const [fullMatch, text] = match;
    
    if (fullMatch.includes('t(')) continue;
    if (text.length < 3) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'placeholder',
      text,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(text),
      isEnglish: isEnglish(text),
      translationKey: generateTranslationKey(filePath, text, 'placeholder'),
    });
  }
  
  // Scan for button text
  PATTERNS.buttonText.lastIndex = 0;
  while ((match = PATTERNS.buttonText.exec(content)) !== null) {
    const [fullMatch, text] = match;
    
    // Skip if already using t() or contains JSX
    if (fullMatch.includes('t(') || text.includes('{') || text.includes('<')) continue;
    
    // Skip very short or whitespace-only text
    const trimmedText = text.trim();
    if (trimmedText.length < 2) continue;
    
    // Skip if it looks like an icon or variable
    if (/^[A-Z_][A-Z_0-9]*$/.test(trimmedText)) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'button',
      text: trimmedText,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(trimmedText),
      isEnglish: isEnglish(trimmedText),
      translationKey: generateTranslationKey(filePath, trimmedText, 'button'),
    });
  }
  
  // Scan for heading text
  PATTERNS.headingText.lastIndex = 0;
  while ((match = PATTERNS.headingText.exec(content)) !== null) {
    const [fullMatch, text] = match;
    
    if (fullMatch.includes('t(') || text.includes('{') || text.includes('<')) continue;
    
    const trimmedText = text.trim();
    if (trimmedText.length < 3) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'heading',
      text: trimmedText,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(trimmedText),
      isEnglish: isEnglish(trimmedText),
      translationKey: generateTranslationKey(filePath, trimmedText, 'heading'),
    });
  }
  
  // Scan for paragraph/span/div text (be more selective)
  PATTERNS.paragraphText.lastIndex = 0;
  while ((match = PATTERNS.paragraphText.exec(content)) !== null) {
    const [fullMatch, tag, text, closeTag] = match;
    
    if (fullMatch.includes('t(') || text.includes('{') || text.includes('<')) continue;
    
    const trimmedText = text.trim();
    // Only include if it's substantial text
    if (trimmedText.length < 5 || trimmedText.split(' ').length < 2) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'text',
      text: trimmedText,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(trimmedText),
      isEnglish: isEnglish(trimmedText),
      translationKey: generateTranslationKey(filePath, trimmedText, 'text'),
    });
  }
  
  // Scan for attributes
  PATTERNS.attributes.lastIndex = 0;
  while ((match = PATTERNS.attributes.exec(content)) !== null) {
    const [fullMatch, attr, text] = match;
    
    if (fullMatch.includes('t(')) continue;
    if (text.length < 3) continue;
    
    const lineNumber = content.substring(0, match.index).split('\n').length;
    
    findings.push({
      type: 'attribute',
      attribute: attr,
      text,
      line: lineNumber,
      fullMatch,
      isVietnamese: isVietnamese(text),
      isEnglish: isEnglish(text),
      translationKey: generateTranslationKey(filePath, text, attr),
    });
  }
  
  return {
    filePath,
    hasUseLanguage,
    hasTranslationImport,
    findings,
  };
}

// Scan directory recursively
function scanDirectory(dir, results = []) {
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      if (!CONFIG.ignoreDirs.includes(file)) {
        scanDirectory(fullPath, results);
      }
    } else if (stat.isFile()) {
      const ext = path.extname(file);
      if (CONFIG.targetExtensions.includes(ext)) {
        const scanResult = scanFile(fullPath);
        if (scanResult.findings.length > 0) {
          results.push(scanResult);
        }
      }
    }
  }
  
  return results;
}

// Generate replacement code
function generateReplacement(finding, needsT) {
  const { type, method, text, fullMatch, translationKey, attribute } = finding;
  
  // Determine Vietnamese or English for fallback
  const fallback = finding.isVietnamese ? text : 
                   finding.isEnglish ? text : text;
  
  const escapedFallback = fallback.replace(/'/g, "\\'");
  const tCall = `t('${translationKey}', '${escapedFallback}')`;
  
  switch (type) {
    case 'toast':
      return fullMatch.replace(
        `\"${text}\"`,
        tCall
      ).replace(
        `'${text}'`,
        tCall
      );
      
    case 'placeholder':
      return fullMatch.replace(
        `\"${text}\"`,
        `{${tCall}}` 
      ).replace(
        `'${text}'`,
        `{${tCall}}` 
      );
      
    case 'console':
      return fullMatch.replace(
        `\"${text}\"`,
        tCall
      ).replace(
        `'${text}'`,
        tCall
      );
      
    case 'button':
    case 'heading':
    case 'text':
      // For JSX content, replace the text between tags
      return fullMatch.replace(
        `>${text}<`,
        `>{${tCall}}<`
      );
      
    case 'attribute':
      // For attributes, wrap in curly braces
      return fullMatch.replace(
        `\"${text}\"`,
        `{${tCall}}`
      ).replace(
        `'${text}'`,
        `{${tCall}}`
      );
      
    default:
      return fullMatch;
  }
}

// Fix a single file
function fixFile(fileResult, dryRun = false) {
  let content = fs.readFileSync(fileResult.filePath, 'utf-8');
  let modified = false;
  
  // Sort findings by position (reverse order to avoid offset issues)
  const sortedFindings = [...fileResult.findings].sort((a, b) => {
    return content.indexOf(b.fullMatch) - content.indexOf(a.fullMatch);
  });
  
  // Add import if needed
  if (!fileResult.hasTranslationImport && sortedFindings.length > 0) {
    // Find where to add import
    const importMatch = content.match(/import .+ from ['"]react['"]/);
    if (importMatch) {
      const importPos = importMatch.index + importMatch[0].length;
      content = content.slice(0, importPos) + 
                "\nimport { useLanguage } from '@/contexts/LanguageContext';" +
                content.slice(importPos);
      modified = true;
    }
  }
  
  // Add const { t } if needed
  if (!fileResult.hasUseLanguage && sortedFindings.length > 0) {
    // Find component function
    const componentMatch = content.match(/(export\s+default\s+function|const)\s+\w+\s*=?\s*\(/);
    if (componentMatch) {
      const funcStart = componentMatch.index + componentMatch[0].length;
      // Find the opening brace
      const braceMatch = content.slice(funcStart).match(/\)\s*=>\s*{|{\s*$/m);
      if (braceMatch) {
        const insertPos = funcStart + braceMatch.index + braceMatch[0].length;
        content = content.slice(0, insertPos) +
                  "\n  const { t } = useLanguage();" +
                  content.slice(insertPos);
        modified = true;
      }
    }
  }
  
  // Replace each finding
  for (const finding of sortedFindings) {
    const replacement = generateReplacement(finding, true);
    if (replacement !== finding.fullMatch) {
      content = content.replace(finding.fullMatch, replacement);
      modified = true;
    }
  }
  
  if (modified && !dryRun) {
    fs.writeFileSync(fileResult.filePath, content, 'utf-8');
  }
  
  return { modified, newContent: content };
}

// Generate SQL for translations
function generateSQL(scanResults) {
  const translations = new Map();
  
  for (const result of scanResults) {
    for (const finding of result.findings) {
      const key = finding.translationKey;
      
      if (!translations.has(key)) {
        translations.set(key, {
          key,
          vi: finding.isVietnamese ? finding.text : '',
          en: finding.isEnglish ? finding.text : '',
          category: finding.type,
        });
      }
    }
  }
  
  const sqlStatements = [];
  
  for (const [key, trans] of translations) {
    if (trans.vi) {
      sqlStatements.push(
        `INSERT INTO translations (translation_key, language, translation_value, category) ` +
        `VALUES ('${key}', 'vi', '${trans.vi.replace(/'/g, "''")}', '${trans.category}') ` +
        `ON CONFLICT (translation_key, language) DO UPDATE SET translation_value = EXCLUDED.translation_value;`
      );
    }
    
    if (trans.en) {
      sqlStatements.push(
        `INSERT INTO translations (translation_key, language, translation_value, category) ` +
        `VALUES ('${key}', 'en', '${trans.en.replace(/'/g, "''")}', '${trans.category}') ` +
        `ON CONFLICT (translation_key, language) DO UPDATE SET translation_value = EXCLUDED.translation_value;`
      );
    }
  }
  
  return sqlStatements.join('\n\n');
}

// Main execution
function main() {
  const args = process.argv.slice(2);
  const mode = args[0] || '--scan';
  const targetFile = args.find(arg => arg.startsWith('--file='))?.split('=')[1];
  
  console.log('🔍 Auto-Translation Script Starting...\n');
  
  // Scan files
  const scanResults = targetFile 
    ? [scanFile(path.join(CONFIG.srcDir, targetFile))]
    : scanDirectory(CONFIG.srcDir);
  
  // Filter out files with no findings
  const resultsWithFindings = scanResults.filter(r => r.findings.length > 0);
  
  console.log(`📊 Scan Results:`);
  console.log(`   Total files scanned: ${scanResults.length}`);
  console.log(`   Files with hardcoded text: ${resultsWithFindings.length}`);
  console.log(`   Total hardcoded strings found: ${resultsWithFindings.reduce((sum, r) => sum + r.findings.length, 0)}\n`);
  
  if (mode === '--scan') {
    // Just display findings
    console.log('📋 Detailed Findings:\n');
    
    for (const result of resultsWithFindings) {
      const relativePath = path.relative(CONFIG.srcDir, result.filePath);
      console.log(`📄 ${relativePath} (${result.findings.length} findings)`);
      
      for (const finding of result.findings) {
        const lang = finding.isVietnamese ? '🇻🇳' : finding.isEnglish ? '🇬🇧' : '❓';
        console.log(`   ${lang} Line ${finding.line}: [${finding.type}] "${finding.text}"`);
        console.log(`      → Key: ${finding.translationKey}`);
      }
      console.log('');
    }
  } else if (mode === '--fix') {
    // Fix files
    console.log('🔧 Fixing files...\n');
    
    let fixedCount = 0;
    for (const result of resultsWithFindings) {
      const { modified } = fixFile(result, false);
      if (modified) {
        fixedCount++;
        const relativePath = path.relative(CONFIG.srcDir, result.filePath);
        console.log(`✅ Fixed: ${relativePath}`);
      }
    }
    
    console.log(`\n✨ Fixed ${fixedCount} files!`);
  } else if (mode === '--sql') {
    // Generate SQL
    console.log('📝 Generating SQL...\n');
    
    const sql = generateSQL(resultsWithFindings);
    
    // Create output directory if it doesn't exist
    if (!fs.existsSync(CONFIG.outputDir)) {
      fs.mkdirSync(CONFIG.outputDir, { recursive: true });
    }
    
    const sqlFilePath = path.join(CONFIG.outputDir, `translations-${Date.now()}.sql`);
    fs.writeFileSync(sqlFilePath, sql, 'utf-8');
    
    console.log(`✅ SQL generated: ${sqlFilePath}`);
    console.log(`   Total statements: ${sql.split('\n\n').length}`);
  }
  
  console.log('\n✨ Done!');
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { scanFile, scanDirectory, fixFile, generateSQL };
