const { spawn } = require('child_process');
const proc = spawn('npm', ['test'], { cwd: 'D:\\Projetos\\KAOS-Atlas', stdio: 'pipe', shell: true });
let output = '';
proc.stdout.on('data', (data) => { output += data.toString(); });
proc.stderr.on('data', (data) => { output += data.toString(); });
proc.on('close', (code) => {
  console.log('Exit code:', code);
  console.log('Output (first 3000 chars):', output.substring(0, 3000));
});
