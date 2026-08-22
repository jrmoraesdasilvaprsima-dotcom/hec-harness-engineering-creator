/**
 * Tests for cli.js
 * Tests CLI command routing, help output, dry-run integration,
 * harness creation, and error handling via subprocess execution.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CLI_PATH = path.join(__dirname, '..', 'cli.js');
const HARNESS_DIR = path.join(__dirname, '..', 'harness');
const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');

// Helper: run CLI as subprocess, return { stdout, stderr, all, status }
// options.env: extra env vars (merged over process.env) — para forçar estado determinístico
function runCLI(...args) {
  const opts = (args.length > 0 && typeof args[args.length - 1] === 'object' && args[args.length - 1] !== null && 'env' in args[args.length - 1]) ? args.pop() : {};
  // Quote arguments with spaces so multi-word descriptions aren't split
  const quoted = args.map(a => a.includes(' ') ? `"${a}"` : a).join(' ');
  const cmd = `node "${CLI_PATH}" ${quoted}`;
  const execEnv = opts.env ? { ...process.env, ...opts.env } : process.env;
  try {
    const stdout = execSync(cmd, { encoding: 'utf-8', timeout: 15000, env: execEnv });
    return { stdout, stderr: '', all: stdout, status: 0 };
  } catch (err) {
    const stdout = err.stdout || '';
    const stderr = err.stderr || '';
    return { stdout, stderr, all: stdout + stderr, status: err.status };
  }
}

// Backup original state
let originalHarness = false;
let originalMetrics = null;

describe('cli.js', () => {
  before(() => {
    // Backup harness dir
    if (fs.existsSync(HARNESS_DIR)) {
      originalHarness = true;
    }
    // Backup metrics
    if (fs.existsSync(METRICS_FILE)) {
      originalMetrics = fs.readFileSync(METRICS_FILE, 'utf-8');
    }
  });

  after(() => {
    // Clean up test harnesses created during tests
    if (fs.existsSync(HARNESS_DIR)) {
      try {
        const items = fs.readdirSync(HARNESS_DIR);
        for (const item of items) {
          if (item.startsWith('test-') || item.startsWith('hec-test-')) {
            fs.rmSync(path.join(HARNESS_DIR, item), { recursive: true, force: true });
          }
        }
      } catch { /* ignore cleanup errors */ }
    }
    // Restore metrics
    if (originalMetrics !== null) {
      fs.writeFileSync(METRICS_FILE, originalMetrics);
    }
  });

  // -----------------------------------------------------------------------
  // HELP
  // -----------------------------------------------------------------------
  it('should print help when no command is given', () => {
    const { stdout, status } = runCLI();
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('HEC'), 'should contain HEC header');
    assert.ok(stdout.includes('USO') || stdout.includes('COMANDOS'), 'should list commands');
    assert.ok(stdout.includes('init'), 'should mention init');
    assert.ok(stdout.includes('run'), 'should mention run');
    assert.ok(stdout.includes('metrics'), 'should mention metrics');
  });

  it('should print help with "help" command', () => {
    const { stdout, status } = runCLI('help');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('HEC'));
    assert.ok(stdout.includes('USO'));
  });

  // -----------------------------------------------------------------------
  // INIT
  // -----------------------------------------------------------------------
  it('init should create project structure', () => {
    const { stdout, status } = runCLI('init');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('HEC inicializado') || stdout.includes('Nada a criar'),
      'should init or indicate already initialized');
  });

  it('init should be idempotent (second call says "Nada a criar")', () => {
    const { stdout, status } = runCLI('init');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('Nada a criar'),
      'second init should say nothing to create');
  });

  // -----------------------------------------------------------------------
  // DASHBOARD --generate
  // -----------------------------------------------------------------------
  it('dashboard --generate should produce HTML file', () => {
    const dashboardDir = path.join(__dirname, '..', 'dashboard');
    const filesBefore = fs.existsSync(dashboardDir) ? fs.readdirSync(dashboardDir) : [];

    const { stdout, status } = runCLI('dashboard', '--generate');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('Dashboard regenerado'), 'should confirm regeneration');

    const filesAfter = fs.readdirSync(dashboardDir);
    const htmlFiles = filesAfter.filter(f => f.endsWith('.html'));
    assert.ok(htmlFiles.length > 0, 'should have at least one HTML file');
    assert.ok(filesAfter.length >= filesBefore.length, 'should not remove existing files');
  });

  // -----------------------------------------------------------------------
  // RUN — error handling
  // -----------------------------------------------------------------------
  it('run without description should exit with error', () => {
    const { all, status } = runCLI('run');
    assert.notStrictEqual(status, 0, 'should exit with non-zero status');
    assert.ok(all.includes('Uso:'), 'should show usage hint');
  });

  it('run --dry-run should show routing decision', () => {
    const { stdout, status } = runCLI('run', 'Refatorar funcao de login', '--dry-run');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('DRY RUN'), 'should indicate dry run');
    assert.ok(stdout.includes('Tarefa:'), 'should show task description');
    assert.ok(stdout.includes('Modelo selecionado:'), 'should show selected model');
    assert.ok(stdout.includes('Candidatos:') || stdout.includes('candidatos'), 'should show candidates');
    assert.ok(stdout.includes('Refatorar funcao de login'), 'should include task');
  });

  it('run --dry-run should classify code tasks as code category', () => {
    const { stdout } = runCLI('run', 'Implementar endpoint REST', '--dry-run');
    assert.ok(stdout.includes('Categoria:'), 'should show category');
    assert.ok(stdout.includes('code'), 'code task should be code category');
  });

  it('run --dry-run should classify reasoning tasks', () => {
    const { stdout } = runCLI('run', 'Calcular complexidade do algoritmo', '--dry-run');
    assert.ok(stdout.includes('Categoria:'));
    assert.ok(stdout.includes('reasoning'), 'reasoning task should be reasoning category');
  });

  it('run --dry-run should classify analysis tasks', () => {
    const { stdout } = runCLI('run', 'Analisar logs do servidor', '--dry-run');
    assert.ok(stdout.includes('Categoria:'));
    assert.ok(stdout.includes('analysis'), 'analysis task should be analysis category');
  });

  it('run --dry-run should classify creative tasks', () => {
    const { stdout } = runCLI('run', 'Design UI para dashboard', '--dry-run');
    assert.ok(stdout.includes('Categoria:'));
    assert.ok(stdout.includes('creative'), 'creative task should be creative category');
  });

  it('run --dry-run should show score percentage', () => {
    const { stdout } = runCLI('run', 'Refatorar funcao de login', '--dry-run');
    assert.ok(stdout.includes('Score:'), 'should show score');
    assert.ok(stdout.includes('%'), 'score should be percentage');
  });

  // -----------------------------------------------------------------------
  // RUN with --model flag
  // -----------------------------------------------------------------------
  it('run --dry-run --model should force specific model', () => {
    const { stdout } = runCLI('run', 'Teste simples', '--dry-run', '--model=gemini-2.5-flash');
    assert.ok(stdout.includes('gemini-2.5-flash'), 'should use forced model');
  });

  // -----------------------------------------------------------------------
  // METRICS
  // -----------------------------------------------------------------------
  it('metrics should display summary data', () => {
    const { stdout, status } = runCLI('metrics');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('METRICAS') || stdout.includes('Metricas'), 'should show metrics header');
    // Should either show data or "Nenhum dado"
    assert.ok(
      stdout.includes('Total de tasks') || stdout.includes('Nenhum dado'),
      'should show task count or empty message'
    );
  });

  // -----------------------------------------------------------------------
  // NEW HARNESS
  // -----------------------------------------------------------------------
  it('new without name should exit with error', () => {
    const { all, status } = runCLI('new');
    assert.notStrictEqual(status, 0, 'should exit with non-zero');
    assert.ok(all.includes('Uso:'), 'should show usage');
  });

  it('new <name> should create harness structure', () => {
    const harnessName = `test-cli-${Date.now()}`;
    const harnessPath = path.join(HARNESS_DIR, harnessName);

    try {
      const { stdout, status } = runCLI('new', harnessName);
      assert.strictEqual(status, 0);
      assert.ok(stdout.includes('Harness'), 'should confirm creation');
      assert.ok(stdout.includes(harnessName), 'should include harness name');

      // Verify files were created
      assert.ok(fs.existsSync(harnessPath), 'harness directory should exist');
      assert.ok(fs.existsSync(path.join(harnessPath, 'opencode.json')), 'opencode.json should exist');
      assert.ok(fs.existsSync(path.join(harnessPath, 'AGENTS.md')), 'AGENTS.md should exist');

      // Verify opencode.json has valid JSON
      const cfg = JSON.parse(fs.readFileSync(path.join(harnessPath, 'opencode.json'), 'utf-8'));
      assert.strictEqual(cfg.name, harnessName);
      assert.ok(cfg.version);
      assert.ok(cfg.tools);

      // Verify AGENTS.md content
      const agents = fs.readFileSync(path.join(harnessPath, 'AGENTS.md'), 'utf-8');
      assert.ok(agents.includes(harnessName), 'AGENTS.md should contain harness name');
      assert.ok(agents.includes('HEC'), 'AGENTS.md should reference HEC');
    } finally {
      // Clean up
      if (fs.existsSync(harnessPath)) {
        fs.rmSync(harnessPath, { recursive: true, force: true });
      }
    }
  });

  it('new <name> should fail if harness already exists', () => {
    const harnessName = `test-cli-dup-${Date.now()}`;
    const harnessPath = path.join(HARNESS_DIR, harnessName);

    try {
      // Create first
      fs.mkdirSync(harnessPath, { recursive: true });
      fs.writeFileSync(path.join(harnessPath, 'opencode.json'), '{}');

      // Try to create again
      const { all, status } = runCLI('new', harnessName);
      assert.notStrictEqual(status, 0, 'should exit with non-zero for duplicate');
      assert.ok(all.includes('ja existe'), 'should say harness exists');
    } finally {
      if (fs.existsSync(harnessPath)) {
        fs.rmSync(harnessPath, { recursive: true, force: true });
      }
    }
  });

  // -----------------------------------------------------------------------
  // LIST
  // -----------------------------------------------------------------------
  it('list should show harnesses or empty message', () => {
    const { stdout, status } = runCLI('list');
    assert.strictEqual(status, 0);
    assert.ok(
      stdout.includes('HARNESSES') || stdout.includes('Nenhum harness'),
      'should list harnesses or show empty message'
    );
  });

  // -----------------------------------------------------------------------
  // MODEL LIST
  // -----------------------------------------------------------------------
  it('model list should show catalog when ProxyPal is offline', () => {
    // Força executor offline (porta morta) — determinístico, independe do .env
    const { stdout, status } = runCLI('model', 'list', { env: { HEC_EXECUTOR_URL: 'http://127.0.0.1:1/v1' } });
    assert.strictEqual(status, 0);
    // Executor offline → deve mostrar o catálogo de modelos conhecidos
    assert.ok(
      stdout.includes('Catalogo') || stdout.includes('catalog'),
      'should show model catalog when executor is offline'
    );
  });

  // -----------------------------------------------------------------------
  // MODEL TEST — error
  // -----------------------------------------------------------------------
  it('model test without id should exit with error', () => {
    const { all, status } = runCLI('model', 'test');
    assert.notStrictEqual(status, 0, 'should exit with non-zero');
    assert.ok(all.includes('Uso:'), 'should show usage');
  });

  // -----------------------------------------------------------------------
  // OPTIMIZE
  // -----------------------------------------------------------------------
  it('optimize should show recommendations or not-ready status', () => {
    const { stdout, status } = runCLI('optimize');
    assert.strictEqual(status, 0);
    assert.ok(
      stdout.includes('RECOMENDACOES') || stdout.includes('Otimizacao'),
      'should show optimize header'
    );
  });

  // -----------------------------------------------------------------------
  // REPORT
  // -----------------------------------------------------------------------
  it('report should show full report or no-data message', () => {
    const { stdout, status } = runCLI('report');
    assert.strictEqual(status, 0);
    assert.ok(
      stdout.includes('RELATORIO') || stdout.includes('Relatorio'),
      'should show report header'
    );
    // Should either show data or no-data message
    assert.ok(
      stdout.includes('Total tasks') || stdout.includes('Nenhum dado') || stdout.includes('status'),
      'should show data or empty message'
    );
  });

  // -----------------------------------------------------------------------
  // UNKNOWN COMMAND
  // -----------------------------------------------------------------------
  it('unknown command should show help', () => {
    const { stdout, status } = runCLI('invalid-command-xyz');
    assert.strictEqual(status, 0);
    assert.ok(stdout.includes('HEC'), 'should print help for unknown command');
  });
});
