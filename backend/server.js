// server.js (fixed)
// Drop this file into your backend folder (replace existing server.js)

const express = require('express');
const multer  = require('multer');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const cors = require('cors');

const app = express();
app.use(cors()); // in production restrict origin

// Serve FRONTEND from ../frontend folder
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});


const uploadsDir = path.join(__dirname, 'uploads');
const outDir = path.join(__dirname, 'out');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const upload = multer({
  dest: uploadsDir,
  limits: { fileSize: 1024 * 1024 * 1024 } // 1GB limit
});

/**
 * POST /process
 * Expects multipart/form-data fields:
 *  - file (file)
 *  - mode (-e or -d)
 *  - key1
 *  - key2
 *  - outname (optional)
 */
app.post('/process', upload.single('file'), (req, res) => {
  (async () => {
    console.log('==== /process called ====');
    if (!req.file) {
      console.log('No req.file. Body:', req.body);
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { mode, key1, key2, outname } = req.body;
    console.log('Req.body:', { mode, key1Length: key1 ? key1.length : 0, key2Length: key2 ? key2.length : 0, outname });

    if (!mode || !key1 || !key2) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
      return res.status(400).json({ error: 'mode, key1 and key2 are required' });
    }

    const uploadedPath = path.resolve(req.file.path);
    const originalName = (req.file.originalname || 'input').replace(/\s+/g, '_');
    const requestedOutName = (outname && outname.trim().length > 0) ? outname.trim() :
      (mode === '-e' ? originalName + '.enc' : 'dec-' + originalName);

    // local filenames inside backend working dir (exe will read/write these)
    const localInputName = `${Date.now()}-${path.basename(uploadedPath)}`;
    const localInputPath = path.join(__dirname, localInputName);
    const localOutName = `${Date.now()}-${path.basename(requestedOutName)}`;
    const localOutPath = path.join(__dirname, localOutName);
    const finalOutPath = path.join(outDir, `${Date.now()}-${requestedOutName}`);

    console.log('uploadedPath:', uploadedPath);
    console.log('localInputPath (will copy to):', localInputPath);
    console.log('localOutPath (exe will write):', localOutPath);
    console.log('finalOutPath (we will move to):', finalOutPath);

    try {
      // copy multer temp file into backend working dir
      fs.copyFileSync(uploadedPath, localInputPath);
      console.log('copyFileSync succeeded');
    } catch (err) {
      console.error('copyFileSync error:', err && err.message);
      try { fs.unlinkSync(uploadedPath); } catch(e) {}
      return res.status(500).json({ error: 'Failed to copy uploaded file locally', details: err && err.message });
    }

    // remove multer temp immediately (we have local copy)
    try { fs.unlinkSync(uploadedPath); } catch(e) {}

    if (!fs.existsSync(localInputPath)) {
      console.error('localInputPath missing after copy:', localInputPath);
      return res.status(500).json({ error: 'Local input file missing', details: localInputPath });
    }

    // choose exe name by platform
    const exePath = path.join(__dirname, process.platform === 'win32' ? 'security_system.exe' : 'security_system');
    if (!fs.existsSync(exePath)) {
      try { fs.unlinkSync(localInputPath); } catch(e){}
      return res.status(500).json({ error: `Executable not found at ${exePath}.`});
    }

    // IMPORTANT: pass arguments in the order expected by the C program:
    //   program mode input_file output_file key1 key2
    const args = [mode, localInputName, localOutName, key1, key2];
    console.log('Spawning exe:', exePath, 'cwd:', __dirname, 'args:', args);

    const child = spawn(exePath, args, { stdio: ['ignore', 'pipe', 'pipe'], cwd: __dirname });

    let stdout = '', stderr = '';
    child.stdout.on('data', d => { stdout += d.toString(); });
    child.stderr.on('data', d => { stderr += d.toString(); });

    const timeoutMs = 2 * 60 * 1000; // 2 minutes
    const killTimer = setTimeout(() => {
      try { child.kill(); } catch(e) {}
    }, timeoutMs);

    child.on('close', (code, signal) => {
      clearTimeout(killTimer);
      console.log('Child closed. code=', code, 'signal=', signal);
      console.log('child stdout:', stdout);
      console.log('child stderr:', stderr);

      // remove local input copy
      try { if (fs.existsSync(localInputPath)) fs.unlinkSync(localInputPath); } catch(e){}

      if (signal) {
        try { if (fs.existsSync(localOutPath)) fs.unlinkSync(localOutPath); } catch(e){}
        return res.status(500).json({ error: `Process killed by signal ${signal}`, details: stderr || stdout });
      }

      if (code !== 0) {
        try { if (fs.existsSync(localOutPath)) fs.unlinkSync(localOutPath); } catch (e) {}
        return res.status(500).json({ error: 'Processing failed', details: stderr || stdout || `Exit code ${code}` });
      }

      if (!fs.existsSync(localOutPath)) {
        console.error('Produced local output not found:', localOutPath);
        return res.status(500).json({ error: 'Produced output missing', details: localOutPath });
      }

      try {
        fs.renameSync(localOutPath, finalOutPath);
      } catch (mvErr) {
        console.error('Failed to move produced file:', mvErr && mvErr.message);
        try { if (fs.existsSync(localOutPath)) fs.unlinkSync(localOutPath); } catch(e){}
        return res.status(500).json({ error: 'Failed to move output file', details: mvErr && mvErr.message });
      }

      // send the final file with requested filename
      res.download(finalOutPath, requestedOutName, (err) => {
        try { if (fs.existsSync(finalOutPath)) fs.unlinkSync(finalOutPath); } catch(e){}
        if (err) console.error('Error sending file:', err && err.message);
      });
    });

    child.on('error', (err) => {
      clearTimeout(killTimer);
      console.error('Failed to spawn process', err && err.message);
      try { if (fs.existsSync(localInputPath)) fs.unlinkSync(localInputPath); } catch(e){}
      return res.status(500).json({ error: 'Failed to start backend process', details: err && err.message });
    });

  })().catch(err => {
    console.error('Unhandled /process error:', err && err.message);
    try { if (req.file && req.file.path) fs.unlinkSync(req.file.path); } catch(e){}
    res.status(500).json({ error: 'Server error', details: err && err.message });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
