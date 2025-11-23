const fs = require('fs');
const path = require('path');

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
  srcDir: path.join(process.cwd(), 'src'),
  outputDir: path.join(process.cwd(), 'translation-output'),
  excludeDirs: ['node_modules', 'dist', 'build', '.git', 'supabase/functions'],
  includeExtensions: ['.tsx', '.ts', '.jsx', '.js'],
  
  // Supabase connection (will use .env or prompt)
  supabaseUrl: process.env.VITE_SUPABASE_URL,
  supabaseKey: process.env.VITE_SUPABASE_ANON_KEY,
};

// Vietnamese detection
const VIETNAMESE_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

// Patterns to find hardcoded text
const PATTERNS = {
  toastError: /toast\.error\(\s*['"]((?:[^'"\\]|\\.)+ )['"]\s*\)/g,
  toastSuccess: /toast\.success\(\s*['"]((?:[^'"\\]|\\.)+)['"]\s*\)/g,
  toastInfo: /toast\.info\(\s*['"]((?:[^'"\\]|\\.)+)['"]\s*\)/g,
  placeholder: /placeholder\s*=\s*['"]((?:[^'"\\]|\\.)+)['"]/g,
  buttonText: /<Button[^>]*>\s*([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][^<]+?)\s*<\/Button>/gi,
  title: /title\s*=\s*['"]((?:[^'"\\]|\\.){3,})['"]/g,
  label: /label\s*=\s*['"]((?:[^'"\\]|\\.){3,})['"]/g,
  h1: /<h1[^>]*>\s*([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][^<]+?)\s*<\/h1>/gi,
  h2: /<h2[^>]*>\s*([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][^<]+?)\s*<\/h2>/gi,
  h3: /<h3[^>]*>\s*([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][^<]+?)\s*<\/h3>/gi,
};

// Exclude patterns
const EXCLUDE_PATTERNS = [
  /^[a-z_-]+$/i,
  /^\/[^'"]*$/,
  /^https?:/,
  /^#[0-9a-f]{3,8}$/i,
  /^[0-9]+(%|px|rem|em|vh|vw)?$/i,
  /\$\{.*\}/,
  /^\s*$/,
  /^(true|false|null|undefined)$/i,
  /^[A-Z_]+$/,
];

// ============================================
// HELPER FUNCTIONS
// ============================================

function isVietnamese(text) {
  return VIETNAMESE_CHARS.test(text);
}

function shouldExclude(text) {
  if (!text || text.length < 3) return true;
  for (const pattern of EXCLUDE_PATTERNS) {
    if (pattern.test(text.trim())) return true;
  }
  return false;
}

function detectLanguage(text) {
  if (isVietnamese(text)) return 'vi';
  
  const englishWords = ['the', 'is', 'are', 'and', 'or', 'to', 'in', 'on', 'at', 'for', 'with', 'from'];
  const lowerText = text.toLowerCase();
  for (const word of englishWords) {
    if (lowerText.includes(` ${word} `) || lowerText.startsWith(`${word} `)) {
      return 'en';
    }
  }
  
  return 'unknown';
}

function generateTranslationKey(text, filePath, context = '') {
  const fileName = path.basename(filePath, path.extname(filePath));
  const isPage = filePath.includes('/pages/');
  const isComponent = filePath.includes('/components/');
  
  let category = 'common';
  if (isPage) {
    category = fileName.toLowerCase().replace(/([A-Z])/g, '_$1').replace(/^_/, '');
  } else if (isComponent) {
    category = 'component';
  }
  
  // Determine context from pattern type
  let subCategory = 'text';
  if (context.includes('toast.error')) subCategory = 'error';
  else if (context.includes('toast.success')) subCategory = 'success';
  else if (context.includes('toast.info')) subCategory = 'info';
  else if (context.includes('placeholder')) subCategory = 'placeholder';
  else if (context.includes('<Button')) subCategory = 'button';
  else if (context.includes('<h1') || context.includes('<h2') || context.includes('<h3')) subCategory = 'heading';
  else if (context.includes('title=')) subCategory = 'title';
  else if (context.includes('label=')) subCategory = 'label';
  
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
    .split('_')
    .slice(0, 4)
    .join('_');
  
  return `${category}.${subCategory}.${textKey}`;
}

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const findings = [];
  
  // Check if already uses translation
  const hasTranslationImport = /useLanguage/.test(content);
  const translationUsage = (content.match(/\bt\(/g) || []).length;
  
  // Scan for each pattern
  Object.entries(PATTERNS).forEach(([patternName, pattern]) => {
    const matches = [...content.matchAll(pattern)];
    
    matches.forEach(match => {
      const text = match[1]?.trim();
      if (!text || shouldExclude(text)) return;
      
      // Check if this line already uses t()
      const lineStart = content.lastIndexOf('\n', match.index) + 1;
      const lineEnd = content.indexOf('\n', match.index);
      const line = content.substring(lineStart, lineEnd > 0 ? lineEnd : content.length);
      
      if (line.includes('t(') || line.includes('{t(')) return;
      
      const lang = detectLanguage(text);
      const key = generateTranslationKey(text, filePath, match[0]);
      
      findings.push({
        file: filePath,
        pattern: patternName,
        text,
        language: lang,
        key,
        originalMatch: match[0],
        index: match.index,
        hasTranslationImport
      });
    });
  });
  
  return findings;
}

function scanDirectory(dir) {
  let allFindings = [];
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      if (CONFIG.excludeDirs.some(excluded => entry.name === excluded || fullPath.includes(excluded))) {
        continue;
      }
      allFindings = allFindings.concat(scanDirectory(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (CONFIG.includeExtensions.includes(ext)) {
        const findings = scanFile(fullPath);
        allFindings = allFindings.concat(findings);
      }
    }
  }
  
  return allFindings;
}

// ============================================
// DATABASE OPERATIONS
// ============================================

function generateSQLInserts(findings) {
  const uniqueKeys = new Map();
  
  findings.forEach(finding => {
    if (!uniqueKeys.has(finding.key)) {
      uniqueKeys.set(finding.key, {
        key: finding.key,
        viValue: finding.language === 'vi' ? finding.text : '[Translation needed]',
        enValue: finding.language === 'en' ? finding.text : '[Translation needed]',
        category: finding.key.split('.')[0],
        sources: [path.basename(finding.file)]
      });
    } else {
      // Add source file if not already there
      const existing = uniqueKeys.get(finding.key);
      const source = path.basename(finding.file);
      if (!existing.sources.includes(source)) {
        existing.sources.push(source);
      }
    }
  });
  
  const sqlStatements = [];
  
  uniqueKeys.forEach((data) => {
    sqlStatements.push(
      `-- Used in: ${data.sources.join(', ')}`,
      `INSERT INTO translations (language, translation_key, translation_value, category) VALUES`,
      `('vi', '${data.key}', '${data.viValue.replace(/'/g, "''")}', '${data.category}'),`,
      `('en', '${data.key}', '${data.enValue.replace(/'/g, "''")}', '${data.category}')`,
      `ON CONFLICT (language, translation_key) DO UPDATE SET translation_value = EXCLUDED.translation_value, updated_at = now();`,
      ``
    );
  });
  
  return sqlStatements.join('\n');
}

// ============================================
// CODE REPLACEMENT
// ============================================

function addTranslationImport(content) {
  // Check if already has import
  if (/import.*useLanguage.*from.*LanguageContext/.test(content)) {
    return content;
  }
  
  // Find the last import statement
  const importRegex = /^import\s+.*?;$/gm;
  const imports = [...content.matchAll(importRegex)];
  
  if (imports.length === 0) {
    // No imports, add at the beginning
    return `import { useLanguage } from "@/contexts/LanguageContext";\n\n${content}`;
  }
  
  // Add after last import
  const lastImport = imports[imports.length - 1];
  const insertPos = lastImport.index + lastImport[0].length;
  
  return content.slice(0, insertPos) + 
         `\nimport { useLanguage } from "@/contexts/LanguageContext";` + 
         content.slice(insertPos);
}

function addTranslationHook(content) {
  // Check if already has const { t }
  if (/const\s*\{\s*t\s*\}\s*=\s*useLanguage\(\)/.test(content)) {
    return content;
  }
  
  // Find component function
  const componentRegex = /(?:export\s+(?:default\s+)?(?:function|const)\s+\w+|const\s+\w+\s*[:=]\s*(?:\([^)]*\)\s*=>|\(\s*\)\s*=>))/;
  const match = content.match(componentRegex);
  
  if (!match) return content;
  
  // Find the opening brace after component declaration
  const startPos = match.index + match[0].length;
  const bracePos = content.indexOf('{', startPos);
  
  if (bracePos === -1) return content;
  
  // Insert after opening brace
  return content.slice(0, bracePos + 1) + 
         `\n  const { t } = useLanguage();` + 
         content.slice(bracePos + 1);
}

function replaceHardcodedStrings(content, findings) {
  let newContent = content;
  
  // Sort findings by index in reverse order to maintain positions
  findings.sort((a, b) => b.index - a.index);
  
  findings.forEach(finding => {
    const replacement = generateReplacement(finding);
    newContent = newContent.substring(0, finding.index) + 
                 replacement + 
                 newContent.substring(finding.index + finding.originalMatch.length);
  });
  
  return newContent;
}

function generateReplacement(finding) {
  const tCall = `t('${finding.key}', '${finding.text.replace(/'/g, "\\'")}')`;
  
  switch (finding.pattern) {
    case 'toastError':
    case 'toastSuccess':
    case 'toastInfo':
      return finding.originalMatch.replace(
        /['"]((?:[^'"\\]|\\.)+)['"]/,
        tCall
      );
    
    case 'placeholder':
    case 'title':
    case 'label':
      return finding.originalMatch.replace(
        /=\s*['"]((?:[^'"\\]|\\.)+)['"]/,
        `={${tCall}}`
      );
    
    case 'buttonText':
    case 'h1':
    case 'h2':
    case 'h3':
      return finding.originalMatch.replace(
        />\s*([^<]+?)\s*</,
        `>{${tCall}}<`
      );
    
    default:
      return finding.originalMatch;
  }
}

function processFile(filePath, findings) {
  let content = fs.readFileSync(filePath, 'utf-8');
  
  // Step 1: Add translation import
  content = addTranslationImport(content);
  
  // Step 2: Add translation hook
  content = addTranslationHook(content);
  
  // Step 3: Replace hardcoded strings
  content = replaceHardcodedStrings(content, findings);
  
  // Save file
  fs.writeFileSync(filePath, content, 'utf-8');
  
  return true;
}

// ============================================
// MAIN EXECUTION
// ============================================

function main() {
  const args = process.argv.slice(2);
  const mode = args[0] || '--help';
  
  console.log('\n🚀 Batch Translation Setup Tool\n');
  
  if (mode === '--help') {
    console.log('Usage:');
    console.log('  node scripts/batch-translate-setup.js --scan          # Scan and generate SQL');
    console.log('  node scripts/batch-translate-setup.js --sql           # Generate SQL only');
    console.log('  node scripts/batch-translate-setup.js --fix           # Scan, generate SQL, and replace code');
    console.log('  node scripts/batch-translate-setup.js --fix-only      # Replace code (assumes SQL already executed)');
    console.log('');
    console.log('Options:');
    console.log('  --file=<path>     Process specific file only');
    console.log('');
    return;
  }
  
  // Create output directory
  if (!fs.existsSync(CONFIG.outputDir)) {
    fs.mkdirSync(CONFIG.outputDir, { recursive: true });
  }
  
  console.log('📁 Scanning directory:', CONFIG.srcDir);
  console.log('');
  
  // Scan codebase
  const findings = scanDirectory(CONFIG.srcDir);
  
  if (findings.length === 0) {
    console.log('✅ No hardcoded strings found!');
    return;
  }
  
  console.log(`📊 Found ${findings.length} hardcoded strings\n`);
  
  // Group by file
  const byFile = findings.reduce((acc, f) => {
    if (!acc[f.file]) acc[f.file] = [];
    acc[f.file].push(f);
    return acc;
  }, {});
  
  console.log(`📄 In ${Object.keys(byFile).length} files\n`);
  
  if (mode === '--scan' || mode === '--sql' || mode === '--fix') {
    // Generate SQL
    const sql = generateSQLInserts(findings);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const sqlFile = path.join(CONFIG.outputDir, `translations-${timestamp}.sql`);
    
    fs.writeFileSync(sqlFile, sql, 'utf-8');
    console.log(`✅ SQL file generated: ${sqlFile}\n`);
    
    if (mode === '--sql') {
      console.log('📝 Next steps:');
      console.log('  1. Review the SQL file');
      console.log('  2. Execute SQL in Lovable Cloud → Database');
      console.log('  3. Run: node scripts/batch-translate-setup.js --fix-only\n');
      return;
    }
  }
  
  if (mode === '--fix' || mode === '--fix-only') {
    console.log('🔧 Replacing hardcoded strings...\n');
    
    let filesProcessed = 0;
    let filesSkipped = 0;
    
    Object.entries(byFile).forEach(([filePath, fileFindings]) => {
      try {
        console.log(`  Processing: ${path.relative(CONFIG.srcDir, filePath)}`);
        processFile(filePath, fileFindings);
        filesProcessed++;
      } catch (error) {
        console.error(`  ❌ Error processing ${filePath}:`, error.message);
        filesSkipped++;
      }
    });
    
    console.log('');
    console.log(`✅ Processed ${filesProcessed} files`);
    if (filesSkipped > 0) {
      console.log(`⚠️  Skipped ${filesSkipped} files due to errors`);
    }
    console.log('');
    console.log('📝 Next steps:');
    console.log('  1. Review the changes (git diff)');
    console.log('  2. Test the application');
    console.log('  3. Commit if everything works\n');
  }
}

// Run
main();
