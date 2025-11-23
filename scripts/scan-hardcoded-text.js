const fs = require('fs');
const path = require('path');

// Patterns to identify hardcoded text that should be translated
const TEXT_PATTERNS = [
  // JSX text content: >text< or >text</
  />\s*([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][^<>{}\n]*?)\s*</gi,
  
  // Text in quotes (single or double) that looks like UI text
  /['"]([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][^'"]*?)['"]/g,
  
  // toast/alert messages
  /toast\.(success|error|info|warning)\s*\(\s*['"]([^'"]+)['"]/gi,
  
  // Placeholder text
  /placeholder\s*=\s*['"]([^'"]+)['"]/gi,
  
  // Title/label props
  /(title|label|message|description|text)\s*=\s*['"]([^'"]+)['"]/gi,
];

// Patterns to EXCLUDE (technical strings, not UI text)
const EXCLUDE_PATTERNS = [
  /^[a-z_-]+$/i, // CSS classes, kebab-case, snake_case
  /^\/[^'"]*$/, // Paths
  /^https?:/, // URLs
  /^#[0-9a-f]{3,8}$/i, // Color codes
  /^[0-9]+(%|px|rem|em|vh|vw)?$/i, // Numbers/dimensions
  /^[a-z]+:[a-z]+$/i, // Key-value pairs like "user:admin"
  /^icon|Icon$/, // Icon names
  /^on[A-Z]/, // Event handlers
  /^use[A-Z]/, // React hooks
  /^className|class$/, // Class attributes
  /^data-/, // Data attributes
  /^aria-/, // ARIA attributes
  /^(true|false|null|undefined)$/i, // Literals
  /^[A-Z_]+$/, // CONSTANTS
  /^\.[a-z-]+$/, // File extensions
  /^[a-z]+\.[a-z]+$/, // Object properties
  /\$\{.*\}/, // Template literals
  /^\s*$/, // Empty or whitespace only
];

// File patterns to scan
const INCLUDE_EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js'];
const EXCLUDE_DIRS = ['node_modules', 'dist', 'build', '.git', 'supabase/functions'];

// Vietnamese characters for detection
const VIETNAMESE_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function isVietnamese(text) {
  return VIETNAMESE_CHARS.test(text);
}

function shouldExclude(text) {
  // Check if text matches any exclude pattern
  for (const pattern of EXCLUDE_PATTERNS) {
    if (pattern.test(text)) {
      return true;
    }
  }
  
  // Exclude very short strings (likely not UI text)
  if (text.length < 3) {
    return true;
  }
  
  // Exclude if it's a single word with no spaces (likely a variable/key)
  if (!/\s/.test(text) && text.length < 15 && !/[ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/.test(text)) {
    return true;
  }
  
  return false;
}

function generateTranslationKey(text, filePath) {
  // Extract component/page name from file path
  const fileName = path.basename(filePath, path.extname(filePath));
  const dirName = path.basename(path.dirname(filePath));
  
  // Determine category based on directory
  let category = 'common';
  if (dirName === 'components') {
    category = fileName.toLowerCase().replace(/([A-Z])/g, '_$1').replace(/^_/, '');
  } else if (dirName === 'pages') {
    category = fileName.toLowerCase();
  }
  
  // Generate key from text
  const textKey = text
    .toLowerCase()
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .substring(0, 40);
  
  return `${category}.${textKey}`;
}

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const findings = [];
  const lines = content.split('\n');
  
  // Skip if file already uses translation system extensively
  const hasTranslationImport = /import.*useLanguage.*from/.test(content) || /from '@\/contexts\/LanguageContext'/.test(content);
  const translationUsage = (content.match(/\bt\(/g) || []).length;
  
  lines.forEach((line, lineIndex) => {
    // Skip comments
    if (line.trim().startsWith('//') || line.trim().startsWith('*') || line.trim().startsWith('/*')) {
      return;
    }
    
    // Skip import statements
    if (line.trim().startsWith('import ') || line.trim().startsWith('export ')) {
      return;
    }
    
    // Find potential hardcoded text
    for (const pattern of TEXT_PATTERNS) {
      const matches = [...line.matchAll(pattern)];
      
      matches.forEach(match => {
        // Get the text (could be in different capture groups depending on pattern)
        const text = match[1] || match[2];
        if (!text || shouldExclude(text.trim())) {
          return;
        }
        
        const cleanText = text.trim();
        
        // Check if this line already uses translation function
        if (line.includes(`t('`) || line.includes('t("') || line.includes('{t(')) {
          return;
        }
        
        findings.push({
          file: filePath,
          line: lineIndex + 1,
          text: cleanText,
          context: line.trim(),
          isVietnamese: isVietnamese(cleanText),
          suggestedKey: generateTranslationKey(cleanText, filePath),
          hasTranslationImport
        });
      });
    }
  });
  
  return { findings, translationUsage, hasTranslationImport };
}

function scanDirectory(dir, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      // Skip excluded directories
      if (EXCLUDE_DIRS.some(excluded => entry.name === excluded || fullPath.includes(excluded))) {
        continue;
      }
      scanDirectory(fullPath, results);
    } else if (entry.isFile()) {
      // Check if file should be scanned
      const ext = path.extname(entry.name);
      if (INCLUDE_EXTENSIONS.includes(ext)) {
        const scanResult = scanFile(fullPath);
        if (scanResult.findings.length > 0) {
          results.push(scanResult);
        }
      }
    }
  }
  
  return results;
}

function generateReport(results) {
  console.log('\n=== HARDCODED TEXT SCAN REPORT ===\n');
  
  let totalFindings = 0;
  let vietnameseCount = 0;
  let englishCount = 0;
  let filesWithIssues = 0;
  
  const groupedByFile = {};
  
  results.forEach(result => {
    result.findings.forEach(finding => {
      totalFindings++;
      if (finding.isVietnamese) {
        vietnameseCount++;
      } else {
        englishCount++;
      }
      
      if (!groupedByFile[finding.file]) {
        groupedByFile[finding.file] = {
          findings: [],
          hasTranslationImport: finding.hasTranslationImport
        };
        filesWithIssues++;
      }
      
      groupedByFile[finding.file].findings.push(finding);
    });
  });
  
  console.log(`📊 Summary:`);
  console.log(`   Total hardcoded strings found: ${totalFindings}`);
  console.log(`   Vietnamese strings: ${vietnameseCount}`);
  console.log(`   English strings: ${englishCount}`);
  console.log(`   Files with issues: ${filesWithIssues}`);
  console.log(`\n${'='.repeat(80)}\n`);
  
  // Sort files by priority (most findings first, no translation import first)
  const sortedFiles = Object.entries(groupedByFile).sort((a, b) => {
    const aPriority = (!a[1].hasTranslationImport ? 1000 : 0) + a[1].findings.length;
    const bPriority = (!b[1].hasTranslationImport ? 1000 : 0) + b[1].findings.length;
    return bPriority - aPriority;
  });
  
  sortedFiles.forEach(([file, data]) => {
    console.log(`\n📁 ${file}`);
    if (!data.hasTranslationImport) {
      console.log(`   ⚠️  Missing translation import: import { useLanguage } from "@/contexts/LanguageContext";`);
      console.log(`   ⚠️  Add: const { t } = useLanguage();`);
    }
    console.log(`   ${data.findings.length} hardcoded string(s) found:\n`);
    
    data.findings.forEach((finding, idx) => {
      console.log(`   ${idx + 1}. Line ${finding.line}:`);
      console.log(`      Text: "${finding.text}"`);
      console.log(`      Language: ${finding.isVietnamese ? '🇻🇳 Vietnamese' : '🇬🇧 English'}`);
      console.log(`      Suggested key: ${finding.suggestedKey}`);
      console.log(`      Context: ${finding.context.substring(0, 100)}${finding.context.length > 100 ? '...' : ''}`);
      console.log();
    });
  });
  
  console.log('\n' + '='.repeat(80));
  console.log('\n💡 Recommended Actions:\n');
  console.log('1. Add translation imports to files missing them');
  console.log('2. Replace hardcoded strings with t() function calls');
  console.log('3. Add corresponding translation keys to database via Admin Translations');
  console.log('4. Test both Vietnamese and English versions\n');
  
  // Generate SQL insert statements for suggested keys
  console.log('\n📝 Suggested SQL for new translation keys:\n');
  console.log('-- Copy these INSERT statements to Admin SQL or use Admin Translations UI\n');
  
  const uniqueKeys = new Set();
  const sqlStatements = [];
  
  sortedFiles.forEach(([file, data]) => {
    data.findings.forEach(finding => {
      if (!uniqueKeys.has(finding.suggestedKey)) {
        uniqueKeys.add(finding.suggestedKey);
        
        const viValue = finding.isVietnamese ? finding.text : '[Translation needed]';
        const enValue = finding.isVietnamese ? '[Translation needed]' : finding.text;
        
        sqlStatements.push(`-- From ${path.basename(file)}:${finding.line}`);
        sqlStatements.push(`INSERT INTO translations (language, translation_key, translation_value, category) VALUES`);
        sqlStatements.push(`('vi', '${finding.suggestedKey}', '${viValue.replace(/'/g, "''")}', 'ui'),`);
        sqlStatements.push(`('en', '${finding.suggestedKey}', '${enValue.replace(/'/g, "''")}', 'ui')`);
        sqlStatements.push(`ON CONFLICT (language, translation_key) DO UPDATE SET translation_value = EXCLUDED.translation_value;\n`);
      }
    });
  });
  
  console.log(sqlStatements.slice(0, 50).join('\n')); // Show first 50 lines
  if (sqlStatements.length > 50) {
    console.log(`\n... and ${sqlStatements.length - 50} more lines`);
  }
}

// Main execution
console.log('🔍 Starting hardcoded text scan...\n');

const srcDir = path.join(process.cwd(), 'src');
const results = scanDirectory(srcDir);

if (results.length === 0) {
  console.log('✅ No hardcoded text found! All text is properly using the translation system.');
} else {
  generateReport(results);
}

console.log('\n✅ Scan complete!\n');
