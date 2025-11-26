// frontend/script.js
const fileInput = document.getElementById('fileInput');
const modeSelect = document.getElementById('mode');
const key1Input = document.getElementById('key1');
const key2Input = document.getElementById('key2');
const runBtn = document.getElementById('runBtn');
const clearBtn = document.getElementById('clearBtn');
const outName = document.getElementById('outName');
const msgEl = document.getElementById('msg');
const resultSec = document.getElementById('result');
const resultText = document.getElementById('resultText');
const downloadLink = document.getElementById('downloadLink');

function showMsg(t, isError=true) {
  msgEl.textContent = t || '';
  msgEl.style.color = isError ? '#ff7b7b' : '#84f0a6';
}

runBtn.addEventListener('click', async () => {
  showMsg('');
  resultSec.classList.add('hidden');
  downloadLink.style.display = 'none';

  const file = fileInput.files && fileInput.files[0];
  const mode = modeSelect.value;
  const key1 = key1Input.value || '';
  const key2 = key2Input.value || '';

  if (!file) return showMsg('Select an input file first.');
  if (!key1 || !key2) return showMsg('Both Key 1 and Key 2 are required.');

  const fd = new FormData();
  fd.append('file', file);
  fd.append('mode', mode);
  fd.append('key1', key1);
  fd.append('key2', key2);
  if (outName.value.trim()) fd.append('outname', outName.value.trim());

  showMsg('Uploading and processing...', false);

  try {
    const resp = await fetch('http://localhost:3000/process', {
      method: 'POST',
      body: fd
    });

    if (!resp.ok) {
      const err = await resp.json().catch(()=>({error:'server error'}));
      return showMsg('Server error: ' + (err.error || resp.statusText));
    }

    const blob = await resp.blob();

    // try to infer filename from headers
    let filename = '';
    const disposition = resp.headers.get('content-disposition');
    if (disposition) {
      const match = disposition.match(/filename="?(.*?)"?$/);
      if (match) filename = match[1];
    }
    if (!filename) {
      filename = (mode === '-e') ? (file.name + '.enc') : ('dec-' + file.name);
    }

    const url = URL.createObjectURL(blob);
    downloadLink.href = url;
    downloadLink.download = filename;
    downloadLink.style.display = 'inline-block';
    resultText.textContent = `Processing complete — click Download to save "${filename}"`;
    resultSec.classList.remove('hidden');
    showMsg('Done ✔', false);

  } catch (err) {
    console.error(err);
    showMsg('Network error: ' + (err.message || err));
  }
});

clearBtn.addEventListener('click', () => {
  fileInput.value = '';
  key1Input.value = '';
  key2Input.value = '';
  outName.value = '';
  msgEl.textContent = '';
  resultSec.classList.add('hidden');
  downloadLink.style.display = 'none';
});
