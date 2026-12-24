<?php
// Cek apakah form telah disubmit
if ($_SERVER['REQUEST_METHOD'] == 'POST') {
    // Direktori tujuan adalah lokasi file uploader ini
    $targetDir = ""; // Kosongkan untuk menyimpan file di lokasi saat ini
    
    // Ambil informasi file yang diunggah
    $fileName = basename($_FILES['fileToUpload']['name']);
    $targetFilePath = $targetDir . $fileName;
    
    // Coba unggah file langsung tanpa filter tipe
    if (move_uploaded_file($_FILES['fileToUpload']['tmp_name'], $targetFilePath)) {
        echo "File berhasil diunggah: " . htmlspecialchars($fileName);
    } else {
        echo "Terjadi kesalahan saat mengunggah file.";
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Uploader File</title>
</head>
<body>
    <h2>Form Unggah File</h2>
    <form action="" method="post" enctype="multipart/form-data">
        <label for="fileToUpload">Pilih file untuk diunggah:</label>
        <input type="file" name="fileToUpload" id="fileToUpload" required>
        <button type="submit">Unggah File</button>
    </form>
</body>
</html>