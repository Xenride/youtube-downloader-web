const express = require('express');
const cors = require('cors');
const YoutubeMp3Downloader = require('youtube-mp3-downloader');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

const app = express();
const port = 3000;

function detectFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const p = execSync('which ffmpeg').toString().trim();
    if (p) return p;
  } catch (e) {}
  const candidates = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return null;
}

const ffmpegDetected = detectFfmpeg();
if (!ffmpegDetected) {
  console.warn('ffmpeg no encontrado. Instala con `brew install ffmpeg` o exporta FFMPEG_PATH.');
}

const DOWNLOAD_OPTIONS = {
  ffmpegPath: process.env.FFMPEG_PATH || ffmpegDetected || '/opt/homebrew/bin/ffmpeg',
  outputPath: path.join(__dirname, "downloads"),
  youtubeVideoQuality: "highestaudio",
  queueParallelism: 2,
  progressTimeout: 2000,
  allowWebm: false
};

if (!fs.existsSync(DOWNLOAD_OPTIONS.outputPath)) {
  fs.mkdirSync(DOWNLOAD_OPTIONS.outputPath);
}

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

app.post('/api/download-mp3', (req, res) => {
  const { videoId, fileName } = req.body;

  if (!videoId || typeof videoId !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid videoId' });
  }

  const YD = new YoutubeMp3Downloader(DOWNLOAD_OPTIONS);
  let responded = false;

  const cleanupAndRespondError = (status, payload) => {
    if (responded) return;
    responded = true;
    try { YD.removeAllListeners(); } catch (e) {}
    res.status(status).json(payload);
  };

  YD.on('error', (error) => {
    console.error('Downloader error:', error);
    cleanupAndRespondError(500, { error: 'Download module error', details: error && error.message });
  });

  YD.on('finished', (err, data) => {
    if (responded) return;
    if (err) {
      console.error('Download finished with error:', err);
      return cleanupAndRespondError(500, { error: 'Download failed', details: err.message });
    }

    const filePath = data && data.file;
    if (!filePath || !fs.existsSync(filePath)) {
      return cleanupAndRespondError(500, { error: 'File not found after conversion' });
    }

    const filename = path.basename(filePath);
    res.setHeader('x-filename', filename);
    res.setHeader('Content-Type', 'audio/mpeg');

    const stream = fs.createReadStream(filePath);
    stream.on('error', (streamErr) => {
      console.error('Stream error:', streamErr);
      if (!responded) {
        responded = true;
        res.end();
      }
    });

    stream.on('end', () => {
      fs.unlink(filePath, (unlinkErr) => {
        if (unlinkErr) console.error('Error deleting file:', unlinkErr);
      });
    });

    stream.pipe(res);
    responded = true;
  });

  try {
    YD.download(videoId, fileName);
  } catch (e) {
    console.error('Error starting download:', e);
    cleanupAndRespondError(500, { error: 'Failed to start download', details: e.message });
  }
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});