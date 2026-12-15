const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;
const UPLOAD_DIR = path.join(__dirname, "uploads");

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

app.use(express.json());
app.use(express.static("public"));

// Konfigurasi Upload Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/\s+/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  },
});
const upload = multer({ storage });

// Helper untuk memisahkan timestamp dan nama asli file
function getOriginalName(storedName) {
  const dashIndex = storedName.indexOf("-");
  return dashIndex !== -1 ? storedName.slice(dashIndex + 1) : storedName;
}

// --- ENDPOINT MANAJEMEN FILE (TANPA LOGIN) ---

// 1. Unggah File
app.post("/api/upload", upload.single("cloudFile"), (req, res) => {
  if (!req.file)
    return res.status(400).json({ message: "File tidak ditemukan." });
  res.json({ message: "Berhasil diunggah!" });
});

// 2. Ambil Semua Daftar File
app.get("/api/files", (req, res) => {
  fs.readdir(UPLOAD_DIR, (err, files) => {
    if (err) return res.status(500).json({ message: "Gagal membaca folder." });

    const fileList = files
      .map((storedName) => {
        const fullPath = path.join(UPLOAD_DIR, storedName);
        const stats = fs.statSync(fullPath);
        if (!stats.isFile()) return null;

        return {
          storedName,
          name: getOriginalName(storedName),
          size: (stats.size / 1024).toFixed(2) + " KB",
          mtime: stats.mtimeMs,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.mtime - a.mtime); // Urutkan dari yang terbaru

    res.json(fileList);
  });
});

// 3. Pratinjau File Langsung di Browser (Inline)
app.get("/api/preview/:storedName", (req, res) => {
  const safeFile = path.basename(req.params.storedName);
  const filePath = path.join(UPLOAD_DIR, safeFile);
  if (!fs.existsSync(filePath))
    return res.status(404).send("File tidak ditemukan.");

  res.setHeader(
    "Content-Disposition",
    `inline; filename="${encodeURIComponent(getOriginalName(safeFile))}"`,
  );
  res.sendFile(filePath);
});

// 4. Unduh File (Bisa dibagikan langsung lewat URL)
app.get("/api/download/:storedName", (req, res) => {
  const safeFile = path.basename(req.params.storedName);
  const filePath = path.join(UPLOAD_DIR, safeFile);
  if (!fs.existsSync(filePath))
    return res.status(404).send("File tidak ditemukan.");

  res.download(filePath, getOriginalName(safeFile));
});

// 5. Hapus File
app.delete("/api/files/:storedName", (req, res) => {
  const safeFile = path.basename(req.params.storedName);
  const filePath = path.join(UPLOAD_DIR, safeFile);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  res.json({ message: "File dihapus." });
});

app.listen(PORT, () =>
  console.log(`Mini Drive berjalan di http://localhost:${PORT}`),
);
