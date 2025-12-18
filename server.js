
const express = require('express');
const YoutubeMp3Downloader = require('youtube-mp3-downloader');
const path = require('path');
const fs = require('fs');

const app = express();
const port = 3000;

// Configuración de YoutubeMp3Downloader
const DOWNLOAD_OPTIONS = {
    "ffmpegPath": "/usr/bin/ffmpeg",             // !! Cambia esto a la ruta de FFmpeg en tu servidor !!
    "outputPath": path.join(__dirname, "downloads"), // Carpeta donde se guardarán los MP3
    "youtubeVideoQuality": "highestaudio",
    "queueParallelism": 2,
    "progressTimeout": 2000,
    "allowWebm": false
};

// Crear la carpeta de descargas si no existe
if (!fs.existsSync(DOWNLOAD_OPTIONS.outputPath)) {
    fs.mkdirSync(DOWNLOAD_OPTIONS.outputPath);
}

// Habilitar el parsing de JSON para peticiones POST
app.use(express.json());

// Permitir que el frontend acceda a los archivos estáticos (index.html, script.js, style.css)
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Ruta de la API para iniciar la descarga del MP3.
 * Recibe el videoId y opcionalmente el nombre de archivo.
 */
app.post('/api/download-mp3', (req, res) => {
    const { videoId, fileName } = req.body;

    if (!videoId) {
        return res.status(400).json({ error: 'Missing videoId' });
    }

    const YD = new YoutubeMp3Downloader(DOWNLOAD_OPTIONS);

    // Iniciar la descarga
    YD.download(videoId, fileName);

    // Manejar evento de finalización
    YD.on('finished', function(err, data) {
        if (err) {
            console.error('Download error:', err);
            // Enviar un error al cliente
            return res.status(500).json({ error: 'Download failed', details: err.message });
        }
        
        console.log('Download finished:', data.file);
        
        // 1. Enviar el archivo MP3 al cliente.
        // Después de que el archivo se ha creado, lo enviamos de vuelta como una descarga.
        res.download(data.file, data.file.split(path.sep).pop(), (err) => {
            if (err) {
                console.error('Error sending file:', err);
            }
            // 2. Limpiar: opcionalmente, elimina el archivo MP3 después de enviarlo.
            fs.unlink(data.file, (err) => {
                if (err) console.error('Error deleting file:', err);
            });
        });
    });

    // Manejar evento de error
    YD.on('error', function(error) {
        console.error('API Error:', error);
        res.status(500).json({ error: 'Download module error', details: error.message });
    });
});

app.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`);
});