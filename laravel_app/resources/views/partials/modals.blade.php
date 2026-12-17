<!-- MODAL TTD PEMOHON (#sigUserModal) -->
<div id="sigUserModal" class="modal-overlay" style="display: none;">
  <div class="modal-box">
    <div class="modal-header" style="background: var(--pln-700);">
      <h3><i class="fa-solid fa-signature"></i> Tanda Tangan Digital Pemohon / Teknisi</h3>
      <button type="button" class="close-btn" onclick="window.closeUserSignatureModal()">&times;</button>
    </div>
    <div class="modal-body">
      <p style="font-size: 0.875rem; color: #64748b; margin-bottom: 1rem; font-weight: 500;">
        Silakan bubuhkan tanda tangan digital pemohon pada kotak di bawah ini:
      </p>
      <div class="signature-container" style="border: 2px dashed var(--pln-700); border-radius: 8px; background: #f8fafc;">
        <canvas id="userSigCanvas" class="signature-canvas" style="width: 100%; height: 180px; cursor: crosshair;"></canvas>
      </div>
      <div class="sig-tools" style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="window.clearUserSignature()">
          <i class="fa-solid fa-rotate-left"></i> Bersihkan TTD
        </button>
        <span style="font-size: 0.775rem; color: var(--pln-700); font-weight: 600;">Mouse / Touchscreen Support</span>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="wb-btn-outline" onclick="window.closeUserSignatureModal()">Batal</button>
      <button type="button" class="wb-btn-primary" onclick="window.submitUserSignature()">
        Lanjutkan ke TTD Helper <i class="fa-solid fa-arrow-right"></i>
      </button>
    </div>
  </div>
</div>

<!-- MODAL TTD HELPER GUDANG (#sigHelperModal) -->
<div id="sigHelperModal" class="modal-overlay" style="display: none;">
  <div class="modal-box">
    <div class="modal-header" style="background: var(--pln-700);">
      <h3><i class="fa-solid fa-signature"></i> Tanda Tangan Digital Helper Gudang</h3>
      <button type="button" class="close-btn" onclick="window.closeHelperSignatureModal()">&times;</button>
    </div>
    <div class="modal-body">
      <p style="font-size: 0.875rem; color: #64748b; margin-bottom: 1rem; font-weight: 500;">
        Silakan petugas helper gudang membubuhkan tanda tangan verifikasi penyerahan barang:
      </p>
      <div class="signature-container" style="border: 2px dashed #059669; border-radius: 8px; background: #f8fafc;">
        <canvas id="helperSigCanvas" class="signature-canvas" style="width: 100%; height: 180px; cursor: crosshair;"></canvas>
      </div>
      <div class="sig-tools" style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="window.clearHelperSignature()">
          <i class="fa-solid fa-rotate-left"></i> Bersihkan TTD
        </button>
        <span style="font-size: 0.775rem; color: #059669; font-weight: 600;">Verifikasi Petugas Gudang</span>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="wb-btn-outline" onclick="window.closeHelperSignatureModal()">Batal</button>
      <button id="btn-submit-signature" type="button" class="wb-btn-primary" style="background: #059669;" onclick="window.submitHelperSignature(event)">
        <i class="fa-solid fa-check-double"></i> Simpan &amp; Selesaikan Transaksi
      </button>
    </div>
  </div>
</div>

<!-- MODAL SLIP BUKTI TRANSAKSI A4 (#slipModal) -->
<div id="slipModal" class="modal-overlay" style="display: none;">
  <div class="modal-box" style="max-width: 680px;">
    <div class="modal-header" style="background: var(--pln-700);">
      <h3><i class="fa-solid fa-receipt"></i> Slip Bukti Serah Terima Material</h3>
      <button type="button" class="close-btn" onclick="window.closeSlipModal()">&times;</button>
    </div>
    <div class="modal-body" style="background: #f8fafc; padding: 1.25rem;">
      <div id="preview-loading" style="text-align: center; padding: 2rem; display: none;">
        <div class="spinner" style="margin: 0 auto 1rem auto; width: 40px; height: 40px;"></div>
        <p style="color: var(--pln-700); font-weight: 700;">Sedang menyiapkan dokumen...</p>
      </div>
      <div id="slipContainer" class="slip-container"></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="wb-btn-outline" onclick="window.closeSlipModal()">Tutup &amp; Selesai</button>
      <button id="btn-print-slip" type="button" class="wb-btn-kuning" onclick="window.printSlip()">
        <i class="fa-solid fa-print"></i> Cetak Slip Pengambilan
      </button>
    </div>
  </div>
</div>

<!-- MODAL DETAIL PENGELUARAN & RIWAYAT PERUBAHAN STATUS (#modal-tx-detail) -->
<div id="modal-tx-detail" class="modal-overlay" style="display: none;">
  <div class="modal-box" style="max-width: 780px; width: 95%;">
    <div class="modal-header" style="background: var(--pln-700);">
      <h3><i class="fa-solid fa-file-lines"></i> Detail Pengeluaran</h3>
      <button type="button" class="close-btn" onclick="window.closeTxDetailModal()">&times;</button>
    </div>
    <div class="modal-body" id="tx-detail-body"></div>
    <div class="modal-footer" id="tx-detail-footer"></div>
  </div>
</div>

<!-- MODAL KONFIRMASI ISSUE SELESAI (#modal-confirm-issue) -->
<div id="modal-confirm-issue" class="modal-overlay" style="display: none;">
  <div class="modal-box" style="max-width: 440px; text-align: center;">
    <div class="modal-body" style="padding: 28px 24px 20px 24px;">
      <div style="margin: 0 auto; width: 48px; height: 48px; border-radius: 999px; background: #fef3c7; color: #d97706; display: grid; place-items: center; font-size: 22px; font-weight: 800;">!</div>
      <h3 style="margin: 14px 0 8px 0; font-size: 18px; font-weight: 700; color: #1e293b;">Konfirmasi Issue selesai?</h3>
      <p id="confirm-issue-summary" style="font-size: 13.5px; color: #475569; margin: 0 0 20px 0; line-height: 1.5;"></p>
      <div style="display: flex; gap: 10px; justify-content: center;">
        <button type="button" class="wb-btn-outline" onclick="window.closeConfirmIssueModal()">Batal</button>
        <button type="button" id="btn-confirm-issue-yes" class="wb-btn-primary" onclick="window.executeConfirmIssue()">Ya, Closed</button>
      </div>
    </div>
  </div>
</div>

<!-- MODAL TAMBAH / EDIT AKUN & UBAH PASSWORD (#modal-account-form) -->
<div id="modal-account-form" class="modal-overlay" style="display: none;">
  <div class="modal-box" style="max-width: 480px;">
    <div class="modal-header" style="background: var(--pln-700);">
      <h3 id="account-modal-title"><i class="fa-solid fa-user-plus"></i> Tambah Akun</h3>
      <button type="button" class="close-btn" onclick="window.closeAccountFormModal()">&times;</button>
    </div>
    <form id="rbac-account-form" onsubmit="window.handleAccountFormSubmit(event)">
      <div class="modal-body">
        <input type="hidden" id="acc-edit-username-orig" value="">
        <div class="form-group">
          <label for="acc-nama">Nama Pengguna *</label>
          <input type="text" id="acc-nama" class="form-control" required placeholder="Contoh: Operator Mesin 1">
        </div>
        <div class="form-group">
          <label for="acc-username">Username *</label>
          <input type="text" id="acc-username" class="form-control" required placeholder="Contoh: mesin1">
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div class="form-group">
            <label for="acc-role">Peran *</label>
            <select id="acc-role" class="form-control" required>
              <option value="ikg">Inventori Kontrol &amp; Gudang</option>
              <option value="rendal">Rendal</option>
              <option value="user">User</option>
            </select>
          </div>
          <div class="form-group">
            <label for="acc-bidang">Bidang *</label>
            <input type="text" id="acc-bidang" class="form-control" required placeholder="Contoh: Mesin 1">
          </div>
        </div>
        <div class="form-group">
          <label for="acc-password">Kata Sandi <span id="acc-pass-hint" style="font-weight: 500; color: #64748b;">*</span></label>
          <input type="password" id="acc-password" class="form-control" placeholder="Masukkan kata sandi baru">
        </div>
        <div style="display: flex; align-items: center; gap: 8px; margin-top: 6px;">
          <input type="checkbox" id="acc-active" checked style="width: 16px; height: 16px; accent-color: var(--pln-700);">
          <label for="acc-active" style="margin: 0; font-size: 13px; font-weight: 600; color: #334155;">Akun Aktif</label>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="wb-btn-outline" onclick="window.closeAccountFormModal()">Batal</button>
        <button type="submit" class="wb-btn-primary">Simpan Akun</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL UPLOAD DATABASE MASTER EXCEL (#modal-upload-dual — Website A Core Preserved) -->
<div id="modal-upload-dual" class="modal-overlay" style="display: none;">
  <div class="modal-card" style="background: #fff; width: 90%; max-width: 580px; border-radius: 12px; padding: 1.5rem; box-shadow: 0 10px 30px rgba(0,0,0,0.3); position: relative;">
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 0.75rem; margin-bottom: 1.25rem;">
      <h4 style="margin: 0; font-weight: 800; color: #1e293b; font-size: 1.15rem; display: flex; align-items: center; gap: 8px;">
        <i class="fa-solid fa-file-excel" style="color: #059669;"></i> Upload Database Baru (.xlsx / .xls / .csv)
      </h4>
      <button id="btn-tutup-modal-upload" style="background: none; border: none; font-size: 1.5rem; color: #64748b; cursor: pointer; line-height: 1;">&times;</button>
    </div>
    <div style="margin-bottom: 1rem; font-size: 0.86rem; color: #92400e; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; padding: 10px 12px; line-height: 1.5;">
      <i class="fa-solid fa-triangle-exclamation" style="color: #d97706;"></i> <strong>Mode Full Reset &amp; Replace:</strong> Mengunggah database baru akan menghapus seluruh data stok dan riwayat transaksi sebelumnya (Tanpa IR, Administrasi IR, Riwayat, Notifikasi) lalu menggantinya 100% dengan isi file baru. Akun pengguna &amp; konfigurasi Rak Maket tetap dipertahankan.
    </div>
    <div style="background: #f0f9fb; border: 1.5px dashed var(--pln-600); border-radius: 10px; padding: 1.25rem; margin-bottom: 1.25rem; text-align: center;">
      <i class="fa-solid fa-file-excel" style="font-size: 2.3rem; color: #059669; margin-bottom: 0.65rem; display: inline-block;"></i>
      <label for="file-master-excel" style="font-weight: 700; color: var(--pln-900); display: block; margin-bottom: 0.5rem; font-size: 0.95rem;">
        Pilih File Database Master (.xlsx / .xls / .csv)
      </label>
      <input type="file" id="file-master-excel" accept=".xlsx, .xls, .csv" style="width: 100%; max-width: 380px; margin: 0 auto; font-size: 0.85rem; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; cursor: pointer;">
      <small style="color: #475569; display: block; margin-top: 8px; font-size: 0.78rem;">
        * Format Kolom: No, Stock Code, Nama Material, Deskripsi, Mnemonic, Part No, Kondisi, Satuan, Gudang, Lokasi Rak, Stok SOH, Bidang
      </small>
    </div>
    <div id="upload-status-msg" style="font-size: 0.85rem; font-weight: 700; margin-bottom: 1rem; min-height: 1.2rem; text-align: center;"></div>
    <div style="display: flex; justify-content: flex-end; gap: 0.75rem;">
      <button id="btn-batal-modal-upload" type="button" class="wb-btn-outline">Batal</button>
      <button id="btn-proses-dual" type="button" class="wb-btn-primary">
        <i class="fa-solid fa-cloud-arrow-up"></i> Proses &amp; Muat Data Master
      </button>
    </div>
  </div>
</div>

<!-- PICK-TO-LIGHT FLOATING BANNER CONTAINER -->
<div id="pick-to-light-banner-container" style="position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 1500; display: flex; flex-direction: column; gap: 8px; width: 92%; max-width: 650px; pointer-events: auto;"></div>

<!-- MODAL DENAH GUDANG PICK-TO-LIGHT (#modal-digital-twin-rack — LIGHT THEME) -->
<div id="modal-digital-twin-rack" class="modal-overlay ptl-modal-overlay" style="display: none;">
  <div class="modal-card ptl-modal-card">
    <div class="ptl-modal-header">
      <div>
        <h3 class="ptl-modal-title">
          <i class="fa-solid fa-route"></i> Denah Penunjuk Arah Rak (Pick-to-Light Floor Map)
        </h3>
        <p class="ptl-modal-subtitle">
          Aliran Penunjuk Jalan dari Komputer ke Rak Tujuan &amp; Indikator Lampu LED + Buzzer ESP32 (Sinkron 1150ms)
        </p>
      </div>
      <button type="button" class="ptl-modal-close" onclick="window.closeDigitalTwinModal()" aria-label="Tutup">&times;</button>
    </div>

    <div id="digital-twin-meta" class="ptl-meta-grid"></div>

    <div class="ptl-map-frame">
      <div class="ptl-map-frame-head">
        <div class="ptl-map-frame-title">
          <i class="fa-solid fa-map-location-dot"></i> DENAH INTERAKTIF KORIDOR &amp; POSISI RAK MAKET
        </div>
        <div id="digital-twin-rack-title" class="ptl-map-frame-target">
          Denah Alir Komputer &rarr; Rak Target
        </div>
      </div>
      <div id="digital-twin-rack-grid" style="display: flex; flex-direction: column; gap: 8px;"></div>
    </div>

    <div class="ptl-hw-strip">
      <div>
        <span class="ptl-hw-label"><i class="fa-solid fa-microchip"></i> Hardware Link:</span>
        ESP32 30-Pin (COM7 &bull; LED 5mm &amp; Active Buzzer 5V 10mm &bull; Kedip &amp; Bunyi Sinkron)
      </div>
      <div class="ptl-hw-endpoint-wrap">
        Endpoint: <code class="ptl-hw-endpoint">/api/pick-to-light/status</code>
      </div>
    </div>

    <div class="ptl-modal-footer">
      <div id="digital-twin-footer-status" class="ptl-footer-status">
        <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #059669;"></span>
        Indikator lampu rak menyala aktif
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button type="button" class="wb-btn-primary" style="font-size: 0.82rem; padding: 7px 12px;" onclick="window.openLastSlipFromFloorMap()">
          <i class="fa-solid fa-receipt"></i> Lihat / Cetak Slip Bukti
        </button>
        <button id="btn-dt-turn-off" type="button" class="btn" onclick="window.dismissPickToLightCurrent()" style="background: #ef4444; color: #ffffff; border: none; font-weight: 700; font-size: 0.82rem; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px;">
          <i class="fa-solid fa-power-off"></i> Selesai Ambil / Matikan Lampu &amp; Buzzer
        </button>
        <button type="button" class="btn btn-secondary ptl-btn-close" onclick="window.closeDigitalTwinModal()">
          Tutup
        </button>
      </div>
    </div>
  </div>
</div>
