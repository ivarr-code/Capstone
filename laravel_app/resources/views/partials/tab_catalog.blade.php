<!-- TAB 1: FORMULIR PENGAMBILAN (+ Rincian Material + Kartu Stock Code) -->
<section id="view-formulir" class="tab-content active">
  <div class="sikat-page-header">
    <div>
      <h1 class="sikat-h1">Formulir Pengambilan</h1>
      <p class="sikat-subtitle">Catat pengambilan material emergency. Status awal setiap rincian adalah IR belum terbit.</p>
    </div>
  </div>

  <form id="formulir-pengambilan-form" onsubmit="window.handleFormulirSimpan(event)">
    <!-- Bagian Atas: Header Formulir -->
    <div class="wb-card wb-card-pad wb-form-grid-4" style="margin-bottom: 22px;">
      <div>
        <label for="fp-tanggal" class="wb-label">Tanggal Pengambilan</label>
        <input type="date" id="fp-tanggal" class="wb-input" required>
      </div>
      <div>
        <label for="fp-bidang" class="wb-label">Bidang</label>
        <select id="fp-bidang" class="wb-select" required>
          <option value="">Pilih bidang pengambil</option>
          <option value="Mesin 1">Mesin 1</option>
          <option value="Mesin 2">Mesin 2</option>
          <option value="Kontrol &amp; Instrumen">Kontrol &amp; Instrumen</option>
          <option value="Listrik">Listrik</option>
          <option value="Pemeliharaan Mekanik">Pemeliharaan Mekanik</option>
          <option value="Operasi &amp; Produksi">Operasi &amp; Produksi</option>
        </select>
      </div>
      <div>
        <label for="fp-nama-pengambil" class="wb-label">Nama Pengambil</label>
        <input type="text" id="fp-nama-pengambil" class="wb-input" list="listNamaUser" placeholder="Nama sesuai kartu gantung" autocomplete="off" required>
        <datalist id="listNamaUser"></datalist>
      </div>
      <div>
        <label for="fp-helper" class="wb-label">Helper Gudang</label>
        <select id="fp-helper" class="wb-select" required>
          <option value="Ahmad Fauzi (Helper Unit 1-2)">Ahmad Fauzi (Helper Unit 1-2)</option>
          <option value="Slamet Riyadi (Helper Unit 9)">Slamet Riyadi (Helper Unit 9)</option>
          <option value="Bambang Supriyanto (Helper Logistik)">Bambang Supriyanto (Helper Logistik)</option>
        </select>
      </div>
    </div>

    <!-- Bagian Tengah: Rincian Material (TANPA kolom Pick-to-Light & TANPA tombol Padamkan Lampu) -->
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 10px; flex-wrap: wrap;">
      <div>
        <h2 style="margin: 0; font-size: 17px; font-weight: 700; color: var(--pln-900);">Rincian Material</h2>
        <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Ketik stock code pada baris di bawah untuk menyaring Kartu Stock Code, atau klik <strong>Pilih Barang</strong> di katalog bawah.</div>
      </div>
      <button type="button" id="btn-fp-tambah-baris" class="wb-btn-outline-pln" onclick="window.addFormulirRow()">
        + Tambah
      </button>
    </div>

    <div class="wb-table-wrap">
      <table class="wb-table" id="tabel-rincian-material">
        <thead>
          <tr>
            <th style="width: 48px;">No</th>
            <th style="width: 210px;">Stock Code</th>
            <th>Deskripsi Material</th>
            <th style="width: 175px;">Lokasi</th>
            <th style="width: 130px; text-align: right;">Stok Tercatat</th>
            <th style="width: 135px;">Jumlah</th>
            <th style="width: 46px; text-align: center;"></th>
          </tr>
        </thead>
        <tbody id="tbody-fp-rincian"></tbody>
      </table>
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 14px; margin-bottom: 26px;">
      <p style="margin: 0; font-size: 12px; color: #64748b;">
        Klik <strong>Simpan</strong> untuk melanjutkan ke Tanda Tangan Digital, Denah Gudang, serta aktivasi LED &amp; Buzzer Pick-to-Light.
      </p>
      <div style="display: flex; gap: 10px;">
        <button type="button" class="wb-btn-outline" onclick="window.resetFormulirPengambilan()">Batal</button>
        <button type="submit" id="btn-fp-simpan" class="wb-btn-primary" style="padding: 9px 24px;">Simpan</button>
      </div>
    </div>
  </form>

  <!-- Bagian Bawah: Kartu Stock Code (Bersih tanpa search bar / dropdown redundan — tersaring dari Bidang & Stock Code di atas) -->
  <div style="border-top: 1px solid #cbd5e1; padding-top: 20px;">
    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px;">
      <div>
        <h2 style="margin: 0; font-size: 17px; font-weight: 700; color: var(--pln-900);">Katalog Kartu Stock Code (<span id="catalog-available-badge">0</span> SKU Tersedia)</h2>
        <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Menampilkan material dengan SOH &gt; 0. Tersaring otomatis dari pilihan <strong>Bidang</strong> dan input <strong>Stock Code</strong> di atas.</div>
      </div>
    </div>

    <div id="catalogGridContainer" class="catalog-grid"></div>

    <div id="catalogPaginationBar" class="pagination-container" style="display: none; justify-content: center; align-items: center; gap: 14px; margin-top: 1.25rem;">
      <button type="button" class="btn btn-outline btn-pagination" id="btnCatalogPrev" onclick="window.changeCatalogPage(-1)">
        <i class="fa-solid fa-chevron-left"></i> Prev
      </button>
      <span class="pagination-indicator" id="catalogPageIndicator">Halaman 1 dari 1</span>
      <button type="button" class="btn btn-outline btn-pagination" id="btnCatalogNext" onclick="window.changeCatalogPage(1)">
        Next <i class="fa-solid fa-chevron-right"></i>
      </button>
    </div>
  </div>
</section>
